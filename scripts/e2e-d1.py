"""Proof that comments, stories and photos live in D1/R2, not localStorage.

Account A signs up, creates a class, posts a comment and a photo-backed story.
A second browser profile signs in as the *same* account — empty localStorage,
fresh cookies — and must see all of it.
"""

import sys
from playwright.sync_api import sync_playwright

from qa_lib import BASE, add_memory, body, create_class, sign_in, sign_up, unique_email

MARK = "D1 round-trip check"


def main():
    email = unique_email("d1")
    with sync_playwright() as p:
        browser = p.chromium.launch()
        errors = []

        ctx_a = browser.new_context(viewport={"width": 1440, "height": 900})
        page_a = ctx_a.new_page()
        page_a.on("pageerror", lambda e: errors.append(str(e)))

        sign_up(page_a, email, "D1 Tester")
        class_id = create_class(page_a, "D1 round trip")
        memory_url, uploaded = add_memory(
            page_a,
            class_id,
            "Campfire night",
            story="A paragraph written by the first browser profile.",
            photo="public/media/demo/campfire.jpg",
        )
        print("class:", class_id)
        print("memory:", memory_url)
        print("uploaded:", uploaded)

        # --- comment on the memory ---
        box = page_a.get_by_label("Write a comment")
        box.fill(f"{MARK} 7731")
        page_a.get_by_role("button", name="Post").click()
        page_a.get_by_text(f"{MARK} 7731", exact=False).first.wait_for(timeout=10000)
        print("comment appeared in context A: ok")

        # --- a second story with a photo ---
        page_a.get_by_role("button", name="Add your side of the story").first.click()
        form = page_a.locator("form", has=page_a.get_by_label("Your side of the story"))
        form.wait_for(timeout=10000)
        form.locator("textarea").fill("Photo round-trip check.")
        form.locator("input[type=file]").set_input_files("public/media/demo/picnic.jpg")
        form.locator("img[src*='/media/uploads/']").first.wait_for(timeout=30000)
        thumb = form.locator("img[src*='/media/uploads/']").first.get_attribute("src")
        print("second upload:", thumb)
        r = page_a.request.get(f"{BASE}{thumb}")
        print("r2 object status:", r.status, r.headers.get("content-type"))
        form.get_by_role("button", name="Add to the story").click()
        page_a.wait_for_timeout(2000)

        # --- context B: same account, brand-new profile ---
        ctx_b = browser.new_context(viewport={"width": 1440, "height": 900})
        page_b = ctx_b.new_page()
        page_b.on("pageerror", lambda e: errors.append(str(e)))
        sign_in(page_b, email)
        page_b.goto(memory_url, wait_until="networkidle")
        text = body(page_b)

        seen_comment = f"{MARK} 7731" in text
        seen_story = "Photo round-trip check." in text
        photos = page_b.locator("img[src*='/media/uploads/']").count()
        ls = page_b.evaluate("() => Object.keys(localStorage)")

        print("context B sees the comment:", seen_comment)
        print("context B sees the story:", seen_story)
        print("context B sees uploaded photos:", photos)
        print("context B localStorage keys:", ls)
        print("page errors:", errors[:3])
        browser.close()

        if not (seen_comment and seen_story and photos >= 2):
            sys.exit("FAIL: content did not survive a fresh browser profile")
        if errors:
            sys.exit("FAIL: page errors")
        print("D1/R2 persistence confirmed")


main()
