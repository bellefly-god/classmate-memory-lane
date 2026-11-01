"""Accounts, isolation and persistence — the launch-critical path.

Runs against the live Worker and proves four things:

1. A visitor with no account gets a read-only sample book and nothing else.
2. Signing up creates a real account with a password; signing in again works
   from a *fresh browser profile* (so the session really is server-side).
3. A class created by user A is invisible to an anonymous visitor and to a
   different signed-in user.
4. Memories and photos survive a brand-new context, and the sample book stays
   read-only even for a signed-in member.
"""

import re
import sys
import time
from playwright.sync_api import sync_playwright, expect

BASE = "https://ouryearbook.ariflim813.workers.dev"
STAMP = str(int(time.time()))[-6:]
EMAIL_A = f"qa.a.{STAMP}@example.com"
EMAIL_B = f"qa.b.{STAMP}@example.com"
PASSWORD = "correct horse battery staple"
CLASS_TITLE = f"QA run {STAMP}"
MEMORY_TITLE = f"QA memory {STAMP}"


def body_text(page):
    return page.inner_text("body")


def sign_up(page, email, name, password):
    page.goto(f"{BASE}/auth", wait_until="networkidle")
    page.get_by_role("button", name="Create account").first.click()
    page.get_by_label("Your name").fill(name)
    page.get_by_label("Email").fill(email)
    page.get_by_label("Password", exact=True).fill(password)
    page.get_by_label("Confirm password").fill(password)
    page.get_by_role("button", name="Create account").last.click()
    page.wait_for_url(re.compile(r"/classes$"), timeout=20000)


def sign_in(page, email, password):
    page.goto(f"{BASE}/auth", wait_until="networkidle")
    page.get_by_label("Email").fill(email)
    page.get_by_label("Password", exact=True).fill(password)
    page.get_by_role("button", name="Sign in").last.click()


def main():
    failures = []

    def check(label, ok, detail=""):
        print(f"{'ok  ' if ok else 'FAIL'} {label}{(' — ' + detail) if detail and not ok else ''}")
        if not ok:
            failures.append(label)

    with sync_playwright() as p:
        browser = p.chromium.launch()
        errors = []

        # ---------------------------------------------------------------- 1
        anon = browser.new_context(viewport={"width": 1440, "height": 900})
        page = anon.new_page()
        page.on("pageerror", lambda e: errors.append(str(e)))

        page.goto(BASE, wait_until="networkidle")
        check("home renders for a visitor", "keeps writing" in body_text(page))

        page.goto(f"{BASE}/classes", wait_until="networkidle")
        check("class list is behind a sign-in wall", "Sign in to open your book" in body_text(page))

        page.goto(f"{BASE}/classes/riverside-2023", wait_until="networkidle")
        sample = body_text(page)
        check("sample book is readable", "Riverside" in sample)
        check("sample book says it is read-only", "sample yearbook" in sample.lower())
        check(
            "sample book hides the write CTA",
            page.get_by_role("link", name=re.compile("Add a Memory")).count() == 0,
        )

        cookies = anon.cookies()
        check("no session cookie is minted for a visitor", all(c["name"] != "oy_session" for c in cookies))

        # ---------------------------------------------------------------- 2
        user_a = browser.new_context(viewport={"width": 1440, "height": 900})
        page_a = user_a.new_page()
        page_a.on("pageerror", lambda e: errors.append(str(e)))
        sign_up(page_a, EMAIL_A, "QA Alpha", PASSWORD)
        check("sign-up lands on the class list", page_a.url.endswith("/classes"))

        # ---------------------------------------------------------------- 3
        page_a.goto(f"{BASE}/classes/new", wait_until="networkidle")
        page_a.get_by_label("School or university *").fill("QA High School")
        page_a.locator("#classOf").fill("2019")
        page_a.locator("#title").fill(CLASS_TITLE)
        page_a.get_by_role("button", name="Create the book").click()
        page_a.get_by_role("link", name=re.compile("Add the first memory")).wait_for(timeout=20000)
        page_a.get_by_role("link", name=re.compile("Add the first memory")).click()
        page_a.wait_for_url(re.compile(r"/memories/new$"), timeout=20000)
        class_id = re.search(r"/classes/([^/]+)/memories/new", page_a.url).group(1)
        print("created class:", class_id)
        class_url = f"{BASE}/classes/{class_id}"

        page_a.locator("#title").fill(MEMORY_TITLE)
        page_a.locator("#eventDate").fill("2018-06-15")
        page_a.locator("#story").fill("A round-trip test memory written by QA Alpha.")
        page_a.locator("input[type=file]").first.set_input_files("public/media/demo/campfire.jpg")
        page_a.locator("img[src*='/media/uploads/']").first.wait_for(timeout=25000)
        uploaded = page_a.locator("img[src*='/media/uploads/']").first.get_attribute("src")
        page_a.get_by_role("button", name="Add this memory").click()
        page_a.wait_for_url(lambda u: "/memories/" in u and not u.endswith("/new"), timeout=20000)
        memory_url = page_a.url
        print("memory:", memory_url)

        # anonymous visitor must not see it
        page.goto(f"{BASE}/classes/{class_id}", wait_until="networkidle")
        check("anonymous visitor cannot open a private class", "isn't available" in body_text(page))
        page.goto(memory_url, wait_until="networkidle")
        check("anonymous visitor cannot open a private memory", MEMORY_TITLE not in body_text(page))

        # a second account must not see it either
        user_b = browser.new_context(viewport={"width": 1440, "height": 900})
        page_b = user_b.new_page()
        page_b.on("pageerror", lambda e: errors.append(str(e)))
        sign_up(page_b, EMAIL_B, "QA Beta", PASSWORD)
        page_b.goto(f"{BASE}/classes/{class_id}", wait_until="networkidle")
        check("another account cannot open the class", "isn't available" in body_text(page_b))

        # ---------------------------------------------------------------- 4
        fresh = browser.new_context(viewport={"width": 1440, "height": 900})
        page_f = fresh.new_page()
        page_f.on("pageerror", lambda e: errors.append(str(e)))
        sign_in(page_f, EMAIL_A, PASSWORD)
        page_f.wait_for_url(re.compile(r"/classes$"), timeout=20000)
        page_f.goto(memory_url, wait_until="networkidle")
        check("memory survived a fresh context", MEMORY_TITLE in body_text(page_f))
        photo_ok = page_f.locator(f"img[src='{uploaded}']").count() > 0
        check("photo survived a fresh context", photo_ok, uploaded)
        r = page_f.request.get(f"{BASE}{uploaded}")
        check("photo is served from R2", r.status == 200 and r.headers.get("content-type", "").startswith("image/"))

        # sample book stays read-only even when signed in
        page_f.goto(f"{BASE}/classes/riverside-2023", wait_until="networkidle")
        check(
            "signed-in member still cannot write to the sample book",
            page_f.get_by_role("link", name=re.compile("Add a Memory")).count() == 0,
        )

        # ---------------------------------------------------------------- 5
        page_f.goto(f"{BASE}/settings", wait_until="networkidle")
        check("settings shows the account email", EMAIL_A in body_text(page_f))
        page_f.get_by_role("button", name=re.compile("Sign out$")).click()
        page_f.wait_for_url(re.compile(r"/$|/auth"), timeout=15000)
        page_f.goto(f"{BASE}/classes", wait_until="networkidle")
        check("sign-out clears the session", "Sign in to open your book" in body_text(page_f))

        sign_in(page_f, EMAIL_A, "definitely-not-the-password")
        page_f.wait_for_timeout(2500)
        check("wrong password is rejected", "incorrect" in body_text(page_f).lower())

        sign_in(page_f, EMAIL_A, PASSWORD)
        page_f.wait_for_url(re.compile(r"/classes$"), timeout=20000)
        check("correct password signs back in", page_f.url.endswith("/classes"))

        # ---------------------------------------------------------------- 6
        page_f.goto(f"{BASE}/classes/{class_id}", wait_until="networkidle")
        page_f.get_by_role("button", name=re.compile("Invite Classmates")).click()
        dialog = page_f.get_by_role("dialog")
        dialog.wait_for(timeout=8000)
        old_link = dialog.locator("p.break-all").inner_text().strip()
        check("invite link shows an expiry", "Expires" in dialog.inner_text())
        dialog.get_by_role("button", name=re.compile("Issue a new link")).click()
        page_f.wait_for_timeout(2500)
        new_link = page_f.get_by_role("dialog").locator("p.break-all").inner_text().strip()
        check("rotating the invite changes the link", old_link != new_link, f"{old_link} vs {new_link}")

        page_b.goto(old_link, wait_until="networkidle")
        check("the old invite link no longer works", "doesn't work" in body_text(page_b))

        print("page errors:", errors[:3])
        if errors:
            failures.append("page errors")
        browser.close()

    print()
    if failures:
        print("FAILURES:", failures)
        sys.exit(1)
    print("all account/isolation checks passed")


main()
