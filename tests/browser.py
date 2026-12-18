"""Run against a local production preview with Python Playwright and Chromium."""
from argparse import ArgumentParser
from shutil import which
from pathlib import Path
from time import monotonic

from playwright.sync_api import sync_playwright


def test_touch(page, context):
    page.tap("#settings")
    page.locator("#swap").check()
    page.locator("#size").fill("1.1")
    page.locator("#sensitivity").fill("1.2")
    page.tap("#resume")
    assert page.locator("body").get_attribute("class") == "swap"
    session = context.new_cdp_session(page)

    def drag(selector, dx, dy, changed):
        box = page.locator(selector).bounding_box()
        x, y = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
        for kind, point in [("touchStart", (x, y)), ("touchMove", (x + dx, y + dy))]:
            session.send("Input.dispatchTouchEvent", {
                "type": kind, "touchPoints": [{"x": point[0], "y": point[1]}]
            })
        try:
            page.wait_for_function(changed)
        finally:
            session.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})

    drag("#walk", 0, -40, "document.querySelector('#marker span').textContent !== '16 m'")
    drag("#turn", 24, 0, "document.querySelector('#compass strong').textContent !== '347°'")
    print('Move and look sticks passed',flush=True)
    page.tap("#duck")
    page.wait_for_function("document.querySelector('#duck').classList.contains('active')")
    page.tap("#jump")
    page.wait_for_function("!document.querySelector('#duck').classList.contains('active')")
    page.tap("#fire")
    page.wait_for_function("document.querySelector('#ammo').textContent.startsWith('04')")
    print('Crouch, jump and fire passed',flush=True)
    page.tap("#aim")
    page.wait_for_function("document.querySelector('#reticle').hidden")
    page.tap("#settings")
    page.tap("#reset")
    page.wait_for_function("document.querySelector('#ammo').textContent.startsWith('05')")
    print("Aim and reset passed",flush=True)
    context.set_offline(True)
    page.reload()
    page.wait_for_selector("body[data-ready=true]", state="attached")


def test_preset_menu(page):
    for preset in ["Medium", "High", "Ultra", "Low"]:
        page.tap("#settings")
        page.select_option("#quality", label=preset)
        page.tap("#resume")
        page.wait_for_function("!document.querySelector('#panel').open")
        page.evaluate("() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done(true))))")
        assert page.locator("#quality").input_value() == preset
        print(preset, page.locator("#view").get_attribute("width"), flush=True)


def test_desktop(page):
    # Rotate towards the radio and move down the open lane using ordinary game controls.
    page.mouse.move(270, 211)
    page.mouse.down()
    page.mouse.move(357, 209)
    page.mouse.up()
    page.wait_for_function("document.querySelector('#compass strong').textContent !== '347°'")
    print("Mouse turn passed",flush=True)
    page.keyboard.down("Shift")
    page.keyboard.down("w")
    page.wait_for_function("!document.querySelector('#use').hidden", timeout=720000)
    page.keyboard.up("w")
    page.keyboard.up("Shift")
    page.keyboard.press("e")
    page.wait_for_function("document.querySelector('#objective div').textContent.includes('restored')")


def main():
    parser = ArgumentParser()
    parser.add_argument("mode", choices=["desktop", "touch", "presets"])
    parser.add_argument("--port", default=4173, type=int)
    parser.add_argument("--captures", type=Path, help="Directory for in-game PNG files")
    args = parser.parse_args()
    if args.captures:
        args.captures.mkdir(parents=True, exist_ok=True)
    mobile = args.mode != "desktop"
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=which("chromium"),
                                     args=["--enable-unsafe-swiftshader"])
        sizes = {"desktop": (860, 484), "touch": (896, 414), "presets": (650, 350)}
        width, height = sizes[args.mode]
        context = browser.new_context(viewport={"width": width, "height": height},
                                      has_touch=mobile, is_mobile=mobile)
        page = context.new_page()
        page.set_default_timeout(300000)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        if not mobile:
            page.add_init_script("""localStorage.setItem("relay.controls", JSON.stringify({quality:"Low"}))""")
        start = monotonic()
        page.goto(f"http://127.0.0.1:{args.port}/")
        page.wait_for_selector("body[data-ready=true]", state="attached")
        print("Seconds to initial scene", round(monotonic() - start, 2), flush=True)
        if args.mode == "touch":
            if args.captures:
                page.screenshot(path=args.captures / "mobile.png")
            test_touch(page, context)
            print("Touch inputs, aim, reset and offline reload passed", flush=True)
        elif args.mode == "desktop":
            test_desktop(page)
            if args.captures:
                page.screenshot(path=args.captures / "radio.png")
            print("Reached radio and restored uplink", flush=True)
        else:
            test_preset_menu(page)
        browser.close()
        assert not errors, errors


if __name__ == "__main__":
    main()
