"""Password reset, end to end.

Email delivery is not part of this test: the reset row is written straight into
D1 (exactly the row the request handler writes) so the link can be exercised
without a mail provider. Everything the user touches is real.

    /opt/homebrew/opt/python@3.14/bin/python3.14 scripts/e2e-reset.py
"""

import hashlib
import os
import secrets
import subprocess
import sys
from datetime import datetime, timedelta, timezone

from playwright.sync_api import sync_playwright, expect

from qa_lib import BASE, PASSWORD, body, sign_in, sign_up, unique_email

NEW_PASSWORD = "the lake was cold that morning"

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

passed = 0
failed = []


def check(label, condition, detail=""):
    global passed
    if condition:
        passed += 1
        print(f"  ok   {label}")
    else:
        failed.append(label)
        print(f"  FAIL {label} {detail}")


def d1(sql):
    """Run one statement against the remote database."""
    result = subprocess.run(
        [
            "bunx",
            "wrangler",
            "d1",
            "execute",
            "ouryearbook-db",
            "--remote",
            "--command",
            sql,
            "--json",
        ],
        cwd=REPO,
        capture_output=True,
        text=True,
    )
    if result.returncode != 0:
        print(result.stdout[-800:], result.stderr[-800:], file=sys.stderr)
        raise SystemExit("d1 execute failed")
    return result.stdout


def insert_reset(email, token, expires_in_minutes=60):
    token_hash = hashlib.sha256(token.encode()).hexdigest()
    expires = (datetime.now(timezone.utc) + timedelta(minutes=expires_in_minutes)).isoformat()
    d1(
        "INSERT INTO password_resets (token_hash, user_id, created_at, expires_at) "
        f"SELECT '{token_hash}', id, '{datetime.now(timezone.utc).isoformat()}', '{expires}' "
        f"FROM users WHERE email = '{email}'"
    )


def main():
    email = unique_email("reset")

    with sync_playwright() as p:
        browser = p.chromium.launch()
        context = browser.new_context(viewport={"width": 1280, "height": 900})
        page = context.new_page()

        print("setup")
        sign_up(page, email, name="Reset Tester")
        check("account created and signed in", "/classes" in page.url)

        print("a live link")
        token = secrets.token_hex(32)
        insert_reset(email, token)
        page.goto(f"{BASE}/reset-password?token={token}", wait_until="networkidle")
        expect(page.get_by_role("heading", name="Choose a new password")).to_be_visible()

        page.get_by_label("New password", exact=True).fill("short")
        page.get_by_label("Confirm new password").fill("short")
        page.get_by_role("button", name="Save new password").click()
        expect(page.get_by_role("alert")).to_contain_text("at least 10")

        page.get_by_label("New password", exact=True).fill(NEW_PASSWORD)
        page.get_by_label("Confirm new password").fill(NEW_PASSWORD + "!")
        page.get_by_role("button", name="Save new password").click()
        expect(page.get_by_role("alert")).to_contain_text("don't match")

        page.get_by_label("New password", exact=True).fill(NEW_PASSWORD)
        page.get_by_label("Confirm new password").fill(NEW_PASSWORD)
        page.get_by_role("button", name="Save new password").click()
        expect(page.get_by_role("heading", name="Password changed")).to_be_visible(timeout=20000)
        check("reset accepted", True)

        page.goto(f"{BASE}/classes", wait_until="networkidle")
        check(
            "every old session is gone",
            "Sign in to open your book" in body(page),
            body(page)[:120].replace("\n", " "),
        )

        print("the new password")
        sign_in(page, email, NEW_PASSWORD)
        check("new password signs in", "/classes" in page.url)

        context.clear_cookies()
        page.goto(f"{BASE}/auth", wait_until="networkidle")
        page.get_by_label("Email").fill(email)
        page.get_by_label("Password", exact=True).fill(PASSWORD)
        page.get_by_role("button", name="Sign in").last.click()
        expect(page.get_by_role("alert")).to_be_visible(timeout=15000)
        check("old password refused", "/auth" in page.url, page.url)

        print("a used link")
        page.goto(f"{BASE}/reset-password?token={token}", wait_until="networkidle")
        page.get_by_label("New password", exact=True).fill("another long password")
        page.get_by_label("Confirm new password").fill("another long password")
        page.get_by_role("button", name="Save new password").click()
        expect(page.get_by_role("alert")).to_contain_text("already been used")
        check("used link refused", True)

        print("an expired link")
        stale = secrets.token_hex(32)
        insert_reset(email, stale, expires_in_minutes=-5)
        page.goto(f"{BASE}/reset-password?token={stale}", wait_until="networkidle")
        page.get_by_label("New password", exact=True).fill("another long password")
        page.get_by_label("Confirm new password").fill("another long password")
        page.get_by_role("button", name="Save new password").click()
        expect(page.get_by_role("alert")).to_contain_text("expired")
        check("expired link refused", True)

        print("a link with no token")
        page.goto(f"{BASE}/reset-password", wait_until="networkidle")
        expect(page.get_by_role("heading", name="This link is incomplete")).to_be_visible()
        check("missing token handled", True)

        print("the request form without a mail provider")
        page.goto(f"{BASE}/forgot-password", wait_until="networkidle")
        page.get_by_label("Email").fill(email)
        page.get_by_role("button", name="Send reset link").click()
        expect(page.get_by_text("Email isn't switched on yet")).to_be_visible(timeout=15000)
        check("no-provider state is honest", True)

        browser.close()

    print(f"\n{passed} passed, {len(failed)} failed")
    if failed:
        for label in failed:
            print(f"  - {label}")
        raise SystemExit(1)


if __name__ == "__main__":
    main()
