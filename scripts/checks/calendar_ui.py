"""Exercise the calendar via a running UI. Requires Playwright with Chromium."""
import argparse

from playwright.sync_api import sync_playwright, expect


def verify(browser, url, width, offline):
    context = browser.new_context(
        viewport={"width": width, "height": 844},
        is_mobile=width < 600,
        has_touch=width < 600,
    )
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(url)
    if offline:
        page.evaluate("navigator.serviceWorker.ready")
        page.reload()
        page.wait_for_function("!!navigator.serviceWorker.controller")
        context.set_offline(True)
        page.reload()

    page.get_by_role("button", name="நாட்காட்டி", exact=True).click()
    date = page.get_by_label("தேதி", exact=True)
    date.fill("2027-01-01")
    for time in ("13:10", "17:29"):
        expect(page.get_by_text(time, exact=True).first).to_be_visible()
    page.get_by_role("button", name="தமிழ் மாதம்", exact=True).click()
    page.get_by_role("button", name="அடுத்த மாதம்").click()
    date.fill("2024-04-14")
    expect(page.get_by_text("குரோதி · சித்திரை 1")).to_be_visible()
    page.get_by_label("தமிழ் ஆண்டு", exact=True).select_option("2025")
    expect(date).to_have_value("2025-04-14")
    page.get_by_text("தாரா பலம்", exact=True).click()
    page.get_by_label("பிறந்த நட்சத்திரம்", exact=True).select_option("0")
    expect(page.locator("main")).to_contain_text("எண்ணிக்கை")
    page.get_by_text("தேதி இடைவெளி", exact=True).click()
    page.get_by_label("தொடக்கத் தேதி", exact=True).fill("2025-04-13")
    expect(page.locator("main")).to_contain_text("1 நாட்கள்")
    page.get_by_label("இடம்", exact=True).select_option("4")
    expect(page.locator("main")).to_contain_text("Europe/London")
    page.get_by_label("பஞ்சாங்க முறை").select_option("vakya")
    expect(page.get_by_role("heading", name="வாக்கியப் பஞ்சாங்கம்")).to_be_visible()
    expect(page.get_by_text("தினப் பஞ்சாங்கம்", exact=True)).to_have_count(0)
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.get_by_role("button", name="தனிநபர் ஜாதகம்", exact=True).click()
    expect(page.locator("input[type=time]")).to_be_visible()
    assert not errors, errors
    context.close()
    print(f"{width}px calendar UI passed")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("url")
    parser.add_argument("--chromium", default=None)
    parser.add_argument("--offline", action="store_true")
    args = parser.parse_args()
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=args.chromium)
        for width in (390, 1366):
            verify(browser, args.url, width, args.offline)
        browser.close()
