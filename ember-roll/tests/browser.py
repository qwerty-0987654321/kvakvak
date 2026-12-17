"""Plays Ember Roll in headless Chromium, served from a subdirectory like GitHub Pages.

Usage: pip install playwright && python -m playwright install chromium
       python tests/browser.py [screenshot-folder]
"""
import functools, http.server, pathlib, shutil, sys, tempfile, threading
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]
SHOTS = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def main():
    tmp = tempfile.mkdtemp()
    shutil.copytree(ROOT, pathlib.Path(tmp) / "some-repo", ignore=shutil.ignore_patterns(".git"))
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=tmp))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{server.server_port}/some-repo/"
    problems, requests = [], []

    def check(cond, label):
        print(("PASS " if cond else "FAIL ") + label)
        if not cond:
            problems.append(label)

    def shot(page, name):
        if SHOTS:
            SHOTS.mkdir(parents=True, exist_ok=True)
            page.screenshot(path=str(SHOTS / f"{name}.png"))

    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 1280, "height": 720})
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: m.type == "error" and errors.append(m.text))
        page.on("request", lambda r: requests.append(r.url))
        page.on("response", lambda r: r.status >= 400 and errors.append(f"{r.status} {r.url}"))
        state = lambda js: page.evaluate(js)
        screen = lambda: state("EG.debug.screen")

        page.goto(base)
        page.wait_for_timeout(800)
        check(screen() == "title", "title screen loads from a subdirectory")
        shot(page, "title")
        page.click('[data-action="levels"]')
        check(state("[...document.querySelectorAll('.card')].map(c => c.disabled)") == [False, True, True, True, True],
              "level select shows 5 levels with later ones locked")
        shot(page, "levels")
        page.locator(".card").first.click()
        page.wait_for_timeout(500)
        check(screen() == "play", "level 1 starts")

        x0 = state("EG.debug.world.player.x")
        page.keyboard.down("ArrowRight"); page.wait_for_timeout(500); page.keyboard.up("ArrowRight")
        x1 = state("EG.debug.world.player.x")
        check(x1 > x0 + 60, "arrow key rolls right")
        page.keyboard.down("a"); page.wait_for_timeout(700); page.keyboard.up("a")
        check(state("EG.debug.world.player.x") < x1, "A key rolls left")
        page.wait_for_timeout(500)
        y0 = state("EG.debug.world.player.y")
        page.keyboard.down("Space"); page.wait_for_timeout(250)
        y1 = state("EG.debug.world.player.y")
        page.keyboard.up("Space")
        check(y1 < y0 - 50, "space jumps")
        page.wait_for_timeout(800)

        page.keyboard.press("Escape")
        check(screen() == "pause", "Escape pauses")
        t = state("EG.debug.world.time"); page.wait_for_timeout(300)
        check(state("EG.debug.world.time") == t, "simulation is frozen while paused")
        shot(page, "pause")
        page.keyboard.press("p")
        check(screen() == "play", "P resumes")
        page.click('#hud [data-action="pause"]'); page.click('#screen-pause [data-action="restart"]')
        check(screen() == "play" and state("EG.debug.world.time") < 0.5, "restart from the pause menu")

        # Scenery check: visit a spot in every level and capture it.
        spots = [(1700, 480), (1500, 560), (600, 500), (1520, 560), (4150, 560)]
        for i, (x, y) in enumerate(spots):
            state(f"EG.debug.start({i}); Object.assign(EG.debug.world.player, {{x:{x}, y:{y}, inv: 30}})")
            page.wait_for_timeout(2600 if i == 4 else 3500)
            check(screen() == "play", f"level {i + 1} renders and runs")
            shot(page, f"level{i + 1}")

        state("EG.debug.start(0); Object.assign(EG.debug.world.player, {x: 4640, y: 570})")
        page.keyboard.down("ArrowRight"); page.wait_for_timeout(2200); page.keyboard.up("ArrowRight")
        check(screen() == "complete", "reaching the portal completes the level")
        shot(page, "complete")
        page.click('#screen-complete [data-action="next"]')
        check(state("EG.debug.world.index") == 1 and screen() == "play", "Next level goes to level 2")
        state("EG.debug.world.hearts = 1; EG.debug.world.player.y = 2000")
        page.wait_for_timeout(1600)
        check(screen() == "gameover", "losing the last heart shows game over")
        page.reload(); page.wait_for_timeout(500)
        page.click('[data-action="levels"]')
        check(state("document.querySelectorAll('.card:not(:disabled)').length") == 2, "progress survives a reload")

        phone = browser.new_page(viewport={"width": 844, "height": 390}, has_touch=True, is_mobile=True)
        phone.on("pageerror", lambda e: errors.append(str(e)))
        phone.goto(base); phone.wait_for_timeout(500)
        phone.tap('[data-action="play"]'); phone.wait_for_timeout(600)
        check(phone.is_visible('[data-touch="jump"]'), "touch buttons appear on phones")
        before = phone.evaluate("EG.debug.world.player.x")
        box = phone.locator('[data-touch="right"]').bounding_box()
        cdp = phone.context.new_cdp_session(phone)
        point = [{"x": box["x"] + 30, "y": box["y"] + 30}]
        cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": point})
        phone.wait_for_timeout(500)
        shot(phone, "phone")
        cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        check(phone.evaluate("EG.debug.world.player.x") > before + 40, "touch button rolls the ball")

        offline = browser.new_page()
        offline.on("pageerror", lambda e: errors.append(str(e)))
        offline.goto((ROOT / "index.html").as_uri()); offline.wait_for_timeout(500)
        check(offline.evaluate("window.EG && EG.debug.screen") == "title", "also runs from a double-clicked file")

        check(all(u.startswith(base) for u in requests), "every request stays inside the repository folder")
        check(not errors, "no console errors or missing files " + str(errors[:4]))
        browser.close()
    server.shutdown()
    shutil.rmtree(tmp)
    sys.exit(1 if problems else 0)


if __name__ == "__main__":
    main()
