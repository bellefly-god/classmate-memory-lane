"""Full journey on a real account: sign up, create a class, add a memory with a
photo, edit it, write a sealed letter, flip a preference — then reload and
confirm D1 kept all of it.
"""

import re
import sys
import time
from playwright.sync_api import sync_playwright

from qa_lib import BASE, PASSWORD, body, create_class, sign_up, unique_email

STAMP = f"QA run {str(int(time.time()))[-6:]}"


def main():
    failures = []

    def check(label, ok, detail=""):
        print(f"{'ok  ' if ok else 'FAIL'} {label}{(' — ' + detail) if detail and not ok else ''}")
        if not ok:
            failures.append(label)

    email = unique_email("journey")
    email_b = unique_email("journey.b")

    with sync_playwright() as p:
        browser = p.chromium.launch()
        ctx = browser.new_context(viewport={"width": 1440, "height": 900})
        page = ctx.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))

        # ---- account + class ----
        sign_up(page, email, "Journey Tester")
        check("account created", page.url.endswith("/classes"))

        class_id = create_class(page, f"{STAMP} book")
        class_url = f"{BASE}/classes/{class_id}"
        print("class:", class_id)

        page.goto(f"{BASE}/classes", wait_until="networkidle")
        check("new class is listed", f"{STAMP} book" in body(page))

        # ---- memory with a photo ----
        page.goto(f"{class_url}/memories/new", wait_until="networkidle")
        page.locator("#title").fill(f"{STAMP} first memory")
        page.locator("#eventDate").fill("2019-06-01")
        page.locator("#story").fill("We wrote this on the last day.")
        page.locator("input[type=file]").first.set_input_files("public/media/demo/picnic.jpg")
        page.locator("img[src*='/media/uploads/']").first.wait_for(timeout=30000)
        page.get_by_role("button", name="Add this memory").click()
        page.wait_for_url(lambda u: "/memories/" in u and not u.endswith("/new"), timeout=25000)
        memory_url = page.url
        print("memory:", memory_url)

        # ---- edit the memory ----
        page.get_by_role("button", name="Edit", exact=True).first.click()
        page.wait_for_timeout(600)
        page.locator("input[value*='first memory']").first.fill(f"{STAMP} edited title")
        page.get_by_role("button", name="Save details").first.click()
        page.get_by_text(f"{STAMP} edited title").first.wait_for(timeout=20000)
        check("memory edit saved", True)

        # ---- a second account joins through the invite link ----
        page.goto(class_url, wait_until="networkidle")
        page.get_by_role("button", name=re.compile("Invite Classmates")).click()
        dialog = page.get_by_role("dialog")
        dialog.wait_for(timeout=10000)
        invite_url = dialog.locator("p.break-all").inner_text().strip()
        print("invite:", invite_url)
        page.keyboard.press("Escape")

        ctx_b = browser.new_context(viewport={"width": 1440, "height": 900})
        page_b = ctx_b.new_page()
        page_b.on("pageerror", lambda e: errors.append(str(e)))
        sign_up(page_b, email_b, "Journey Beta")
        page_b.goto(invite_url, wait_until="networkidle")
        check("invitee sees the invite card", f"{STAMP} book" in body(page_b))
        page_b.get_by_role("button", name=re.compile("Join the class")).click()
        page_b.wait_for_url(re.compile(r"/classes/class-"), timeout=25000)
        check("invitee joined the class", class_id in page_b.url)

        page.goto(class_url, wait_until="networkidle")
        check("class now shows two classmates", "2 classmates" in body(page))

        # ---- write a sealed letter ----
        page.goto(f"{BASE}/letters/new?classId={class_id}", wait_until="networkidle")
        recipient = page.locator("button", has_text="Journey Beta").first
        check("letter composer lists the new classmate", recipient.count() > 0)
        if recipient.count():
            recipient.click()
            page.locator("#body").fill("See you at the reunion in ten years.")
            page.get_by_role("button", name="Seal and send").click()
            page.wait_for_url("**/letters", timeout=20000)
            check("letter sealed", "See you at the reunion" not in body(page))

        # ---- flip a preference ----
        page.goto(f"{BASE}/settings", wait_until="networkidle")
        toggle = page.get_by_role("switch", name="Anniversary look-back emails")
        before = toggle.get_attribute("aria-checked")
        toggle.click()
        page.wait_for_timeout(1500)

        # ---- reload everything ----
        page.goto(memory_url, wait_until="networkidle")
        page.wait_for_timeout(800)
        check("edited memory survived reload", page.get_by_text(f"{STAMP} edited title").count() > 0)
        check("photo survived reload", page.locator("img[src*='/media/uploads/']").count() > 0)

        page.goto(f"{BASE}/settings", wait_until="networkidle")
        page.wait_for_timeout(600)
        after = page.get_by_role("switch", name="Anniversary look-back emails").get_attribute(
            "aria-checked"
        )
        check("preference persisted", before != after, f"{before} -> {after}")

        page.goto(class_url, wait_until="networkidle")
        page.wait_for_timeout(700)
        check("class page shows the edited memory", f"{STAMP} edited title" in body(page))

        print("page errors:", errors[:3])
        if errors:
            failures.append("page errors")
        browser.close()

    print()
    if failures:
        print("FAILURES:", failures)
        sys.exit(1)
    print("journey complete")


main()
