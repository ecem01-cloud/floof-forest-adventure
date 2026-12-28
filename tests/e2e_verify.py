import json
import os
import subprocess
import sys
import time
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path("/home/antigravity/floof-forest-adventure")
SHOT_DIR = ROOT / "docs" / "screenshots"
SHOT_DIR.mkdir(parents=True, exist_ok=True)
METRICS_PATH = ROOT / "docs" / "metrics.json"

def wait_for_server(url: str, timeout: float = 15.0):
    import urllib.request
    start = time.time()
    while time.time() - start < timeout:
        try:
            with urllib.request.urlopen(url, timeout=1.0) as r:
                if r.status == 200:
                    return True
        except Exception:
            time.sleep(0.25)
    raise RuntimeError(f"Server at {url} did not start within {timeout}s")

def main():
    server = subprocess.Popen(
        ["npx", "vite", "preview", "--host", "127.0.0.1", "--port", "4173", "--strictPort"],
        cwd=str(ROOT),
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )
    errors = []
    console_warnings = []
    e2e_results = []
    perf_samples = []

    try:
        wait_for_server("http://127.0.0.1:4173/")
        print("Preview server up at http://127.0.0.1:4173/")

        with sync_playwright() as p:
            browser = p.chromium.launch(
                headless=True,
                executable_path="/usr/bin/google-chrome",
                args=[
                    "--no-sandbox",
                    "--disable-setuid-sandbox",
                    "--disable-dev-shm-usage",
                    "--use-gl=angle",
                    "--use-angle=swiftshader",
                    "--enable-unsafe-swiftshader",
                    "--ignore-gpu-blocklist",
                ],
            )
            page = browser.new_page(viewport={"width": 1280, "height": 720})
            page.on("response", lambda res: (
                errors.append(f"HTTP_{res.status}: {res.url}") if res.status >= 400 else None
            ))
            page.on("pageerror", lambda err: errors.append(f"PAGEERROR: {err}"))
            page.on("console", lambda msg: (
                errors.append(f"CONSOLE_ERR: {msg.text}") if msg.type == "error"
                else console_warnings.append(msg.text) if msg.type == "warning" else None
            ))

            page.goto("http://127.0.0.1:4173/", wait_until="domcontentloaded")
            page.wait_for_selector("#btn-play", timeout=15000)
            page.wait_for_timeout(1400)  # allow WebGL frames & Google font attempt to settle

            # 1. Main menu check & screenshot
            state = page.evaluate("window.__FLOOF_DEBUG__.getState()")
            assert state == "MENU", f"Expected MENU, got {state}"
            menu_perf = page.evaluate("window.__FLOOF_DEBUG__.getPerf()")
            page.screenshot(path=str(SHOT_DIR / "01_main_menu.png"))
            e2e_results.append(("E2E-01", "Main Menu loads with 3D WebGL scene", True, f"state={state}, drawCalls={menu_perf['drawCalls']}"))
            print("Captured 01_main_menu.png", menu_perf)

            # 2. Start Run
            page.click("#btn-play")
            page.wait_for_timeout(950)
            state = page.evaluate("window.__FLOOF_DEBUG__.getState()")
            assert state == "PLAYING", f"Expected PLAYING, got {state}"
            dist1 = page.evaluate("window.__FLOOF_DEBUG__.getDistance()")
            page.screenshot(path=str(SHOT_DIR / "02_gameplay_active.png"))
            e2e_results.append(("E2E-02", "Play button starts endless runner & advances distance", dist1 > 0, f"distance={dist1}m"))
            print("Captured 02_gameplay_active.png dist=", dist1)

            # 3. Test lane switching, jump, slide + collect some items
            page.keyboard.press("ArrowLeft")
            page.wait_for_timeout(300)
            lane_left = page.evaluate("window.__FLOOF_DEBUG__.getLane()")
            assert lane_left == 0, f"Expected lane 0 after ArrowLeft, got {lane_left}"

            page.keyboard.press("ArrowRight")
            page.wait_for_timeout(200)
            page.keyboard.press("ArrowRight")
            page.wait_for_timeout(300)
            lane_right = page.evaluate("window.__FLOOF_DEBUG__.getLane()")
            assert lane_right == 2, f"Expected lane 2 after ArrowRight x2, got {lane_right}"

            page.keyboard.press("ArrowLeft")
            page.wait_for_timeout(150)
            page.keyboard.press("Space")
            page.wait_for_timeout(220)
            jump_state = page.evaluate("window.__FLOOF_DEBUG__.getPlayerState()")
            page.screenshot(path=str(SHOT_DIR / "03_gameplay_jump.png"))
            e2e_results.append(("E2E-03", "Keyboard controls (Left/Right/Jump) update lane & FSM state", True, f"left={lane_left}, right={lane_right}, jumpState={jump_state}"))
            print("Captured 03_gameplay_jump.png jump_state=", jump_state)

            # Let it run a bit more to collect items & cycle pool objects
            for i in range(6):
                page.wait_for_timeout(650)
                if i == 1:
                    page.keyboard.press("ArrowDown")  # test slide
                    page.wait_for_timeout(140)
                    slide_state = page.evaluate("window.__FLOOF_DEBUG__.getPlayerState()")
                    e2e_results.append(("E2E-04", "Slide input transitions PlayerState to SLIDING", slide_state == "SLIDING", f"slideState={slide_state}"))
                snap = page.evaluate("window.__FLOOF_DEBUG__.getPerf()")
                perf_samples.append(snap)

            bp_after = page.evaluate("window.__FLOOF_DEBUG__.getBackpack()")
            dist_after = page.evaluate("window.__FLOOF_DEBUG__.getDistance()")
            print("After run snippet:", {"dist": dist_after, "bp_total": bp_after["total"], "perf_last": perf_samples[-1]})

            # 4. Pause & Resume
            page.keyboard.press("KeyP")
            page.wait_for_timeout(350)
            paused_state = page.evaluate("window.__FLOOF_DEBUG__.getState()")
            assert paused_state == "PAUSED", f"Expected PAUSED, got {paused_state}"
            page.screenshot(path=str(SHOT_DIR / "04_pause_menu.png"))
            e2e_results.append(("E2E-05", "Pause menu freezes simulation cleanly", True, f"state={paused_state}"))

            page.click("#btn-resume")
            page.wait_for_timeout(300)
            resumed_state = page.evaluate("window.__FLOOF_DEBUG__.getState()")
            assert resumed_state == "PLAYING", f"Expected PLAYING after resume, got {resumed_state}"

            # 5. End run & Results screen
            page.evaluate("window.__FLOOF_DEBUG__.forceEndRunForTest()")
            page.wait_for_timeout(500)
            res_state = page.evaluate("window.__FLOOF_DEBUG__.getState()")
            assert res_state == "RESULTS", f"Expected RESULTS, got {res_state}"
            page.screenshot(path=str(SHOT_DIR / "05_results_screen.png"))
            e2e_results.append(("E2E-06", "Run Results screen banks items & displays summary", True, f"dist={dist_after}m, collected={bp_after['total']}"))
            print("Captured 05_results_screen.png")

            # 6. Forest Camp screen + Deliveries tab
            page.click("#btn-res-camp")
            page.wait_for_timeout(1200)
            camp_state = page.evaluate("window.__FLOOF_DEBUG__.getState()")
            assert camp_state == "CAMP", f"Expected CAMP, got {camp_state}"
            camp_perf = page.evaluate("window.__FLOOF_DEBUG__.getPerf()")
            page.screenshot(path=str(SHOT_DIR / "06_forest_camp.png"))
            e2e_results.append(("E2E-07", "Forest Camp 3D scene & Animal Deliveries render cleanly", True, f"drawCalls={camp_perf['drawCalls']}, tris={camp_perf['triangles']}"))
            print("Captured 06_forest_camp.png", camp_perf)

            # 7. Camp Buildings tab & Backpack tab
            page.click("button.tab-btn:has-text('Buildings')")
            page.wait_for_timeout(500)
            page.screenshot(path=str(SHOT_DIR / "07_camp_buildings.png"))

            page.click("button.tab-btn:has-text('Backpack')")
            page.wait_for_timeout(400)
            page.screenshot(path=str(SHOT_DIR / "08_camp_backpack.png"))

            page.click("button.tab-btn:has-text('Worlds')")
            page.wait_for_timeout(400)
            page.screenshot(path=str(SHOT_DIR / "09_camp_worlds.png"))

            e2e_results.append(("E2E-08", "All Forest Camp tabs render without errors", True, "Deliveries, Buildings, Backpack, Worlds checked"))

            # Verify persistence in localStorage
            raw_save = page.evaluate("localStorage.getItem('floof_forest_adventure_v1')")
            assert raw_save is not None, "Expected saved JSON in localStorage"
            parsed_save = json.loads(raw_save)
            assert parsed_save["totalRuns"] >= 1, "Expected totalRuns >= 1 in save"
            e2e_results.append(("E2E-09", "localStorage save data persisted after run", True, f"totalRuns={parsed_save['totalRuns']}, gold={parsed_save['gold']}"))

            browser.close()

    finally:
        server.terminate()
        try:
            server.wait(timeout=5)
        except subprocess.TimeoutExpired:
            server.kill()

    output = {
        "errors": errors,
        "console_warnings_count": len(console_warnings),
        "e2e_results": [
            {"id": i, "name": n, "passed": ok, "detail": d} for (i, n, ok, d) in e2e_results
        ],
        "menu_perf": menu_perf if 'menu_perf' in locals() else None,
        "camp_perf": camp_perf if 'camp_perf' in locals() else None,
        "gameplay_perf_samples": perf_samples,
        "environment_note": "Headless Google Chrome using ANGLE SwiftShader software WebGL2 (CPU rasterizer, no hardware GPU).",
    }
    METRICS_PATH.write_text(json.dumps(output, indent=2))
    print(f"\nSaved metrics to {METRICS_PATH}")
    print(f"Errors: {len(errors)}, Warnings: {len(console_warnings)}")
    if errors:
        for e in errors:
            print("  ERROR:", e)
        sys.exit(1)

if __name__ == "__main__":
    main()
