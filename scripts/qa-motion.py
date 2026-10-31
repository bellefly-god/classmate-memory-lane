"""Motion QA: does the reveal actually run, and does it degrade cleanly?"""

from playwright.sync_api import sync_playwright

BASE = "https://ouryearbook.ariflim813.workers.dev"
PAGES = ["/", "/classes/riverside-2023", "/letters"]


def settle(page):
    """Walk the page so every reveal has fired, then return to the top."""
    height = page.evaluate("() => document.body.scrollHeight")
    y = 0
    while y < height:
        y += 600
        page.evaluate(f"window.scrollTo(0, {y})")
        page.wait_for_timeout(120)
    page.wait_for_timeout(500)
    page.evaluate("window.scrollTo(0, 0)")
    page.wait_for_timeout(400)


def probe(page):
    return page.evaluate(
        """() => {
            const all = [...document.querySelectorAll('[data-reveal]')];
            return {
                total: all.length,
                hidden: all.filter(e => getComputedStyle(e).opacity === '0').length,
                willAnimate: all.filter(e => e.classList.contains('will-animate')).length,
                visible: all.filter(e => e.classList.contains('is-visible')).length,
            };
        }"""
    )


with sync_playwright() as p:
    browser = p.chromium.launch()

    # ---- 1. normal motion ----
    ctx = browser.new_context(viewport={"width": 1440, "height": 900})
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))

    for path in PAGES:
        page.goto(f"{BASE}{path}", wait_until="networkidle")
        page.wait_for_timeout(700)
        before = probe(page)
        page.mouse.wheel(0, 4000)
        page.wait_for_timeout(1400)
        after = probe(page)
        print(f"{path:32} before={before}")
        print(f"{'':32} after ={after}")

    # nothing may remain invisible at the very bottom
    page.goto(f"{BASE}/classes/riverside-2023", wait_until="networkidle")
    settle(page)
    stuck = page.evaluate(
        """() => [...document.querySelectorAll('[data-reveal]')]
             .filter(e => getComputedStyle(e).opacity === '0').length"""
    )
    print("stuck invisible after full scroll:", stuck)
    page.screenshot(path="/tmp/qa-class-1440.png", full_page=True)

    page.goto(f"{BASE}/", wait_until="networkidle")
    settle(page)
    page.screenshot(path="/tmp/qa-home-1440.png", full_page=True)

    # ---- 2. reduced motion ----
    rm = browser.new_context(
        viewport={"width": 1440, "height": 900},
        reduced_motion="reduce",
    )
    rm_page = rm.new_page()
    rm_page.goto(f"{BASE}/classes/riverside-2023", wait_until="networkidle")
    rm_page.wait_for_timeout(600)
    print("reduced-motion probe:", probe(rm_page))
    drift = rm_page.evaluate(
        """() => { const el = document.querySelector('.cover-drift');
                   return el ? getComputedStyle(el).animationName : 'none'; }"""
    )
    print("reduced-motion cover animation:", drift)

    # ---- 3. mobile ----
    m = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
    m_page = m.new_page()
    m_page.goto(f"{BASE}/", wait_until="networkidle")
    m_page.wait_for_timeout(600)
    settle(m_page)
    overflow = m_page.evaluate(
        "() => document.documentElement.scrollWidth - document.documentElement.clientWidth"
    )
    print("mobile horizontal overflow:", overflow)
    m_page.screenshot(path="/tmp/qa-home-390.png", full_page=True)

    print("page errors:", errors[:3])
    browser.close()
