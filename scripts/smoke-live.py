"""Live smoke: every route, both widths, real images, no runtime errors."""

from playwright.sync_api import sync_playwright

BASE = "https://ouryearbook.pagecleans.com"
ROUTES = [
    "/",
    "/auth",
    "/classes",
    "/classes/new",
    "/classes/riverside-2023",
    "/classes/riverside-2023/years/2022",
    "/classes/riverside-2023/memories/last-summer",
    "/classes/riverside-2023/memories/new",
    "/classes/riverside-2023/classmates",
    "/members/alex",
    "/letters",
    "/letters/new",
    "/settings",
    "/forgot-password",
    "/reset-password",
    "/privacy",
    "/terms",
    "/join/riverside-2023-invite",
    "/api/health",
]


def run(browser, width, height):
    ctx = browser.new_context(viewport={"width": width, "height": height})
    page = ctx.new_page()
    errors: list[str] = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    failures = []

    for route in ROUTES:
        response = page.goto(f"{BASE}{route}", wait_until="networkidle")
        page.wait_for_timeout(250)
        status = response.status if response else 0
        if route == "/api/health":
            body = page.evaluate("() => document.body.innerText")
            if '"ok":true' not in body.replace(" ", ""):
                failures.append(f"{route} health payload {body[:80]}")
            continue
        overflow = page.evaluate(
            "() => document.documentElement.scrollWidth - document.documentElement.clientWidth"
        )
        broken = page.evaluate(
            "() => [...document.images].filter(i => i.complete && i.naturalWidth === 0).map(i => i.currentSrc || i.src)"
        )
        if status != 200:
            failures.append(f"{route} status {status}")
        if overflow > 1:
            failures.append(f"{route} overflow {overflow}px")
        if broken:
            failures.append(f"{route} broken images {broken[:3]}")
        if page.locator("h1").count() == 0:
            failures.append(f"{route} no h1")

    ctx.close()
    return failures, errors


with sync_playwright() as p:
    browser = p.chromium.launch()
    for width, height in [(1440, 900), (390, 844)]:
        failures, errors = run(browser, width, height)
        print(f"--- {width}px: {len(ROUTES) - 1} routes ---")
        print("failures:", failures if failures else "none")
        print("page errors:", errors[:5] if errors else "none")
    browser.close()
