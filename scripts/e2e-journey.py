"""Full journey: create a class, add a memory with a photo, edit it, write a
letter, flip a preference — then reload and confirm D1 kept all of it."""

from playwright.sync_api import sync_playwright

BASE = "https://ouryearbook.ariflim813.workers.dev"
STAMP = "QA run 10-31"


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch()
        ctx = browser.new_context(viewport={"width": 1440, "height": 900})
        page = ctx.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))

        # ---- create a class ----
        page.goto(f"{BASE}/classes/new", wait_until="networkidle")
        page.get_by_label("School or university").fill("Harborlight High")
        page.locator("#classOf").fill("2019")
        page.locator("#title").fill(f"{STAMP} book")
        page.get_by_role("button", name="Create the book").click()
        page.get_by_text("Invite link ready", exact=False).wait_for(timeout=15000)
        page.wait_for_timeout(1200)
        invite = page.evaluate("() => [...document.querySelectorAll('input,code,p')].map(e => e.value || e.innerText).find(t => t && t.includes('/join/'))")
        print("invite:", invite)

        # ---- add a memory with a photo ----
        page.goto(f"{BASE}/classes", wait_until="networkidle")
        page.get_by_role("link", name=f"{STAMP} book").first.click()
        page.wait_for_load_state("networkidle")
        class_url = page.url
        print("class url:", class_url)
        page.get_by_role("link", name="Add a Memory").first.click()
        page.wait_for_load_state("networkidle")
        page.locator("#title").fill(f"{STAMP} first memory")
        page.locator("#eventDate").fill("2019-06-01")
        page.locator("#story").fill("We wrote this on the last day.")
        page.locator("input[type=file]").first.set_input_files("public/media/demo/picnic.jpg")
        page.locator("img[src*='/media/uploads/']").first.wait_for(timeout=25000)
        page.get_by_role("button", name="Add this memory").click()
        page.wait_for_url(
            lambda url: "/memories/" in url and not url.endswith("/new"), timeout=20000
        )
        memory_url = page.url
        print("memory url:", memory_url)
        page.wait_for_timeout(800)

        # ---- edit the memory ----
        page.get_by_role("button", name="Edit", exact=True).first.click()
        page.wait_for_timeout(400)
        title = page.locator("input[value*='first memory']").first
        title.fill(f"{STAMP} edited title")
        page.get_by_role("button", name="Save details").first.click()
        page.get_by_text(f"{STAMP} edited title").first.wait_for(timeout=15000)
        print("memory edit: ok")

        # ---- write a letter ----
        page.goto(f"{BASE}/letters/new?classId=riverside-2023", wait_until="networkidle")
        page.locator("button", has_text="Emma").first.click()
        page.locator("#body").fill("See you at the reunion in ten years.")
        page.get_by_role("button", name="Seal and send").click()
        page.wait_for_url("**/letters", timeout=15000)
        print("letter: ok")

        # ---- flip a preference ----
        page.goto(f"{BASE}/settings", wait_until="networkidle")
        toggle = page.get_by_role("switch", name="Anniversary look-back emails")
        before = toggle.get_attribute("aria-checked")
        toggle.click()
        page.wait_for_timeout(1200)

        # ---- reload everything ----
        page.goto(memory_url, wait_until="networkidle")
        page.wait_for_timeout(700)
        kept_memory = page.get_by_text(f"{STAMP} edited title").count() > 0
        kept_photo = page.locator("img[src*='/media/uploads/']").count() > 0
        page.goto(f"{BASE}/settings", wait_until="networkidle")
        page.wait_for_timeout(500)
        after = page.get_by_role("switch", name="Anniversary look-back emails").get_attribute("aria-checked")
        page.goto(class_url, wait_until="networkidle")
        page.wait_for_timeout(600)
        kept_class = page.get_by_text(f"{STAMP} edited title").count() > 0

        print("after reload -> memory:", kept_memory, "photo:", kept_photo, "class page:", kept_class)
        print("preference toggled:", before, "->", after)
        print("page errors:", errors[:3])
        browser.close()


main()
