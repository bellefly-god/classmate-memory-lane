"""Shared Playwright helpers for the OurYearbook regression scripts.

Every script now starts from a real account: the shared demo session is gone,
so nothing can be assumed about who is signed in.
"""

import re
import time

BASE = "https://ouryearbook.ariflim813.workers.dev"
PASSWORD = "correct horse battery staple"


def unique_email(tag="qa"):
    return f"{tag}.{str(int(time.time()))[-7:]}.{int(time.time() * 1000) % 1000}@example.com"


def sign_up(page, email, name="QA Tester", password=PASSWORD):
    page.goto(f"{BASE}/auth", wait_until="networkidle")
    page.get_by_role("button", name="Create account").first.click()
    page.get_by_label("Your name").fill(name)
    page.get_by_label("Email").fill(email)
    page.get_by_label("Password", exact=True).fill(password)
    page.get_by_label("Confirm password").fill(password)
    page.get_by_role("button", name="Create account").last.click()
    page.wait_for_url(re.compile(r"/classes$"), timeout=25000)


def sign_in(page, email, password=PASSWORD):
    page.goto(f"{BASE}/auth", wait_until="networkidle")
    page.get_by_label("Email").fill(email)
    page.get_by_label("Password", exact=True).fill(password)
    page.get_by_role("button", name="Sign in").last.click()
    page.wait_for_url(re.compile(r"/classes$"), timeout=25000)


def create_class(page, title, school="QA High School", year="2019"):
    page.goto(f"{BASE}/classes/new", wait_until="networkidle")
    page.get_by_label("School or university *").fill(school)
    page.locator("#classOf").fill(year)
    page.locator("#title").fill(title)
    page.get_by_role("button", name="Create the book").click()
    link = page.get_by_role("link", name=re.compile("Add the first memory"))
    link.wait_for(timeout=25000)
    link.click()
    page.wait_for_url(re.compile(r"/memories/new$"), timeout=25000)
    return re.search(r"/classes/([^/]+)/memories/new", page.url).group(1)


def add_memory(page, class_id, title, event_date="2018-06-15", story="", photo=None):
    page.goto(f"{BASE}/classes/{class_id}/memories/new", wait_until="networkidle")
    page.locator("#title").fill(title)
    page.locator("#eventDate").fill(event_date)
    if story:
        page.locator("#story").fill(story)
    uploaded = None
    if photo:
        page.locator("input[type=file]").first.set_input_files(photo)
        page.locator("img[src*='/media/uploads/']").first.wait_for(timeout=30000)
        uploaded = page.locator("img[src*='/media/uploads/']").first.get_attribute("src")
    page.get_by_role("button", name="Add this memory").click()
    page.wait_for_url(lambda u: "/memories/" in u and not u.endswith("/new"), timeout=25000)
    return page.url, uploaded


def first_memory_href(page, class_id="riverside-2023"):
    page.goto(f"{BASE}/classes/{class_id}", wait_until="networkidle")
    links = page.eval_on_selector_all(
        "a[href*='/memories/']",
        "els => els.map(e => e.getAttribute('href')).filter(h => h && !h.endsWith('/new'))",
    )
    assert links, "no memory links found"
    return links[0]


def body(page):
    return page.inner_text("body")
