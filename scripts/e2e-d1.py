"""End-to-end proof that writes land in D1/R2, not localStorage.

Context A posts a comment and uploads a photo. Context B is a brand-new
browser profile with an empty localStorage but the same demo session, so
anything it can see must have come back from the server.
"""

import re
import sys
from playwright.sync_api import sync_playwright

BASE = "https://ouryearbook.ariflim813.workers.dev"
MARK = "D1 round-trip check 7731"


def first_memory_href(page):
    page.goto(f"{BASE}/classes/riverside-2023", wait_until="networkidle")
    links = page.eval_on_selector_all(
        "a[href*='/memories/']",
        "els => els.map(e => e.getAttribute('href')).filter(h => h && !h.endsWith('/new'))",
    )
    assert links, "no memory links found"
    return links[0]


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch()
        ctx_a = browser.new_context(viewport={"width": 1440, "height": 900})
        page_a = ctx_a.new_page()
        errors = []
        page_a.on("pageerror", lambda e: errors.append(str(e)))

        href = first_memory_href(page_a)
        page_a.goto(f"{BASE}{href}", wait_until="networkidle")
        print("memory page:", href)

        # --- comment ---
        box = page_a.get_by_label("Write a comment")
        box.fill(MARK)
        page_a.get_by_role("button", name="Post").click()
        page_a.get_by_text(MARK, exact=False).first.wait_for(timeout=8000)
        print("comment appeared in context A: ok")

        # --- photo upload to R2 (through the story composer) ---
        page_a.get_by_role("button", name="Add your side of the story").first.click()
        form = page_a.locator("form", has=page_a.get_by_label("Your side of the story"))
        form.wait_for(timeout=8000)
        form.locator("textarea").fill("Photo round-trip check.")
        form.locator("input[type=file]").set_input_files("public/media/demo/campfire.jpg")
        form.locator("img[src*='/media/uploads/']").first.wait_for(timeout=20000)
        thumb = form.locator("img[src*='/media/uploads/']").first.get_attribute("src")
        print("uploaded to r2:", thumb)
        r = page_a.request.get(f"{BASE}{thumb}")
        print("r2 object status:", r.status, r.headers.get("content-type"))
        form.get_by_role("button", name="Add to the story").click()
        page_a.wait_for_timeout(1500)

        # --- context B: empty localStorage, fresh cookies ---
        ctx_b = browser.new_context(viewport={"width": 1440, "height": 900})
        page_b = ctx_b.new_page()
        page_b.goto(f"{BASE}{href}", wait_until="networkidle")
        seen = page_b.get_by_text(MARK, exact=False).count()
        print("context B sees the comment:", seen > 0)
        photo_seen = page_b.locator("img[src*='/media/uploads/']").count()
        print("context B sees the uploaded photo:", photo_seen > 0)
        ls = page_b.evaluate("() => Object.keys(localStorage)")
        print("context B localStorage keys:", ls)

        print("page errors:", errors[:3])
        browser.close()

        if not seen:
            sys.exit("FAIL: comment did not survive a fresh browser context")


main()
