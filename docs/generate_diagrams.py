"""
Generates crisp vector-rendered UML Class Diagram, Gameplay Flowchart,
Difficulty & Speed Scaling Chart, and Before/After Optimization Chart
for FLOOF: Forest Adventure using matplotlib and Playwright SVG rendering.
"""
import math
from pathlib import Path
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
from playwright.sync_api import sync_playwright

OUT = Path("/home/antigravity/floof-forest-adventure/docs")
OUT.mkdir(parents=True, exist_ok=True)


def render_svg_to_png(svg_code: str, name: str, width: int, height: int):
    svg_path = OUT / f"{name}.svg"
    png_path = OUT / f"{name}.png"
    svg_path.write_text(svg_code, encoding="utf-8")
    html = f"""<!doctype html><html><body style="margin:0;padding:0;background:#ffffff;">{svg_code}</body></html>"""
    with sync_playwright() as p:
        b = p.chromium.launch(headless=True, executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        page = b.new_page(viewport={"width": width, "height": height}, device_scale_factor=2)
        page.set_content(html)
        page.screenshot(path=str(png_path))
        b.close()
    print(f"Generated {svg_path.name} & {png_path.name}")


def make_uml_svg() -> str:
    return """<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="900" viewBox="0 0 1440 900" font-family="Segoe UI, Arial, sans-serif">
  <defs>
    <marker id="arrow" markerWidth="10" markerHeight="10" refX="8" refY="3" orient="auto">
      <path d="M0,0 L0,6 L9,3 z" fill="#47301e"/>
    </marker>
    <marker id="openArrow" markerWidth="10" markerHeight="10" refX="8" refY="3" orient="auto">
      <path d="M0,0 L8,3 L0,6" fill="none" stroke="#3d7d44" stroke-width="1.8"/>
    </marker>
    <filter id="shadow" x="-3%" y="-3%" width="106%" height="108%">
      <feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#2c1d11" flood-opacity="0.14"/>
    </filter>
  </defs>
  <rect width="1440" height="900" fill="#fbf8f1"/>
  <rect x="0" y="0" width="1440" height="62" fill="#3d7d44"/>
  <text x="720" y="39" text-anchor="middle" fill="#fffaf0" font-size="22" font-weight="700">FLOOF: Forest Adventure — UML Class Architecture Diagram</text>

  <!-- Helper styling for UML boxes -->
  <!-- GameManager (center top) -->
  <g filter="url(#shadow)">
    <rect x="570" y="92" width="300" height="162" rx="8" fill="#ffffff" stroke="#3d7d44" stroke-width="2.5"/>
    <rect x="570" y="92" width="300" height="44" rx="8" fill="#e6f4e6"/>
    <rect x="570" y="120" width="300" height="16" fill="#e6f4e6"/>
    <text x="720" y="110" text-anchor="middle" font-size="11" fill="#2c5e31" font-style="italic">&lt;&lt;Singleton / Orchestrator&gt;&gt;</text>
    <text x="720" y="129" text-anchor="middle" font-size="15" font-weight="700" fill="#2c1d11">GameManager</text>
    <line x1="570" y1="136" x2="870" y2="136" stroke="#3d7d44" stroke-width="1.2"/>
    <text x="582" y="155" font-size="11.5" fill="#333">- state: GameState (FSM)</text>
    <text x="582" y="172" font-size="11.5" fill="#333">- rafId: number | null</text>
    <text x="582" y="189" font-size="11.5" fill="#333">- frameTimes: number[]</text>
    <line x1="570" y1="199" x2="870" y2="199" stroke="#d5c8b5" stroke-width="1"/>
    <text x="582" y="216" font-size="11.5" fill="#333">+ init(canvas), setState(next)</text>
    <text x="582" y="233" font-size="11.5" fill="#333">+ startRun(), finishRun(), goToCamp()</text>
    <text x="582" y="248" font-size="11.5" fill="#333">+ getPerformanceSnapshot()</text>
  </g>

  <!-- EventBus -->
  <g filter="url(#shadow)">
    <rect x="970" y="92" width="230" height="122" rx="8" fill="#ffffff" stroke="#c97a12" stroke-width="2.2"/>
    <rect x="970" y="92" width="230" height="40" rx="8" fill="#fdf0d5"/>
    <rect x="970" y="118" width="230" height="14" fill="#fdf0d5"/>
    <text x="1085" y="109" text-anchor="middle" font-size="11" fill="#8f5407" font-style="italic">&lt;&lt;Observer Bus&gt;&gt;</text>
    <text x="1085" y="126" text-anchor="middle" font-size="14" font-weight="700" fill="#2c1d11">EventBus</text>
    <line x1="970" y1="132" x2="1200" y2="132" stroke="#c97a12" stroke-width="1.2"/>
    <text x="982" y="152" font-size="11.5" fill="#333">- listeners: Map&lt;EventKey, Set&gt;</text>
    <text x="982" y="171" font-size="11.5" fill="#333">+ on(event, cb): UnsubFn</text>
    <text x="982" y="188" font-size="11.5" fill="#333">+ off(event, cb)</text>
    <text x="982" y="205" font-size="11.5" fill="#333">+ emit(event, payload)</text>
  </g>

  <!-- SceneManager -->
  <g filter="url(#shadow)">
    <rect x="1225" y="92" width="190" height="128" rx="8" fill="#ffffff" stroke="#3fa6cf" stroke-width="2"/>
    <rect x="1225" y="92" width="190" height="36" rx="8" fill="#e1f3fa"/>
    <rect x="1225" y="116" width="190" height="12" fill="#e1f3fa"/>
    <text x="1320" y="115" text-anchor="middle" font-size="14" font-weight="700" fill="#1e4d63">SceneManager</text>
    <line x1="1225" y1="128" x2="1415" y2="128" stroke="#3fa6cf" stroke-width="1.2"/>
    <text x="1235" y="148" font-size="11" fill="#333">+ scene, camera, renderer</text>
    <text x="1235" y="165" font-size="11" fill="#333">+ applyEnvironment(id)</text>
    <text x="1235" y="182" font-size="11" fill="#333">+ spawnBurst(pos, col)</text>
    <text x="1235" y="199" font-size="11" fill="#333">+ render(), getRenderStats()</text>
  </g>

  <!-- ObjectPool -->
  <g filter="url(#shadow)">
    <rect x="28" y="92" width="225" height="126" rx="8" fill="#ffffff" stroke="#8d75b8" stroke-width="2.2"/>
    <rect x="28" y="92" width="225" height="40" rx="8" fill="#eee9f7"/>
    <rect x="28" y="118" width="225" height="14" fill="#eee9f7"/>
    <text x="140" y="109" text-anchor="middle" font-size="11" fill="#543f7d" font-style="italic">&lt;&lt;Generic Pattern&gt;&gt;</text>
    <text x="140" y="126" text-anchor="middle" font-size="14" font-weight="700" fill="#2c1d11">ObjectPool&lt;T&gt;</text>
    <line x1="28" y1="132" x2="253" y2="132" stroke="#8d75b8" stroke-width="1.2"/>
    <text x="40" y="152" font-size="11.5" fill="#333">+ reuseHits: number</text>
    <text x="40" y="169" font-size="11.5" fill="#333">+ totalAllocations: number</text>
    <text x="40" y="188" font-size="11.5" fill="#333">+ acquire(): T</text>
    <text x="40" y="205" font-size="11.5" fill="#333">+ release(item), releaseAll()</text>
  </g>

  <!-- InputManager -->
  <g filter="url(#shadow)">
    <rect x="290" y="92" width="225" height="122" rx="8" fill="#ffffff" stroke="#6e472b" stroke-width="2"/>
    <rect x="290" y="92" width="225" height="36" rx="8" fill="#f3e6cc"/>
    <rect x="290" y="116" width="225" height="12" fill="#f3e6cc"/>
    <text x="402" y="115" text-anchor="middle" font-size="14" font-weight="700" fill="#472d1c">InputManager</text>
    <line x1="290" y1="128" x2="515" y2="128" stroke="#6e472b" stroke-width="1.2"/>
    <text x="302" y="148" font-size="11.5" fill="#333">- swipeThresholdPx = 28</text>
    <text x="302" y="167" font-size="11.5" fill="#333">+ attach(), detach()</text>
    <text x="302" y="184" font-size="11.5" fill="#333">+ triggerAction(action)</text>
    <text x="302" y="201" font-size="11.5" fill="#333">Keyboard + Touch Swipes</text>
  </g>

  <!-- MIDDLE ROW: Gameplay Systems -->
  <!-- PlayerController -->
  <g filter="url(#shadow)">
    <rect x="28" y="320" width="260" height="154" rx="8" fill="#ffffff" stroke="#d45b28" stroke-width="2.2"/>
    <rect x="28" y="320" width="260" height="40" rx="8" fill="#fbe7dc"/>
    <rect x="28" y="346" width="260" height="14" fill="#fbe7dc"/>
    <text x="158" y="337" text-anchor="middle" font-size="11" fill="#8f3612" font-style="italic">&lt;&lt;PlayerState FSM&gt;&gt;</text>
    <text x="158" y="354" text-anchor="middle" font-size="14" font-weight="700" fill="#2c1d11">PlayerController</text>
    <line x1="28" y1="360" x2="288" y2="360" stroke="#d45b28" stroke-width="1.2"/>
    <text x="40" y="379" font-size="11.3" fill="#333">- state: PlayerState</text>
    <text x="40" y="396" font-size="11.3" fill="#333">- lane: 0 | 1 | 2, posY, velY</text>
    <text x="40" y="413" font-size="11.3" fill="#333">- rig: CharacterRig</text>
    <line x1="28" y1="422" x2="288" y2="422" stroke="#d5c8b5" stroke-width="1"/>
    <text x="40" y="439" font-size="11.3" fill="#333">+ moveLeft(), moveRight()</text>
    <text x="40" y="456" font-size="11.3" fill="#333">+ jump(), slide(), getColliderAABB()</text>
    <text x="40" y="470" font-size="11.3" fill="#333">+ updateBackpackVisual(ratio, lv)</text>
  </g>

  <!-- ObstacleManager -->
  <g filter="url(#shadow)">
    <rect x="316" y="320" width="248" height="150" rx="8" fill="#ffffff" stroke="#d9414d" stroke-width="2"/>
    <rect x="316" y="320" width="248" height="36" rx="8" fill="#fae2e4"/>
    <rect x="316" y="344" width="248" height="12" fill="#fae2e4"/>
    <text x="440" y="343" text-anchor="middle" font-size="14" font-weight="700" fill="#7c1d24">ObstacleManager</text>
    <line x1="316" y1="356" x2="564" y2="356" stroke="#d9414d" stroke-width="1.2"/>
    <text x="328" y="376" font-size="11.3" fill="#333">- pools: Map&lt;Kind, ObjectPool&gt;</text>
    <text x="328" y="393" font-size="11.3" fill="#333">- active: ActiveObstacle[]</text>
    <text x="328" y="412" font-size="11.3" fill="#333">+ spawn(kind, lane, z)</text>
    <text x="328" y="429" font-size="11.3" fill="#333">+ checkCollision(aabb)</text>
    <text x="328" y="446" font-size="11.3" fill="#333">LIGHT / MEDIUM / HEAVY</text>
    <text x="328" y="462" font-size="11.3" fill="#333">hitProcessed single-guard</text>
  </g>

  <!-- CollectibleManager -->
  <g filter="url(#shadow)">
    <rect x="592" y="320" width="252" height="150" rx="8" fill="#ffffff" stroke="#4ca64d" stroke-width="2"/>
    <rect x="592" y="320" width="252" height="36" rx="8" fill="#e5f5e5"/>
    <rect x="592" y="344" width="252" height="12" fill="#e5f5e5"/>
    <text x="718" y="343" text-anchor="middle" font-size="14" font-weight="700" fill="#255c26">CollectibleManager</text>
    <line x1="592" y1="356" x2="844" y2="356" stroke="#4ca64d" stroke-width="1.2"/>
    <text x="604" y="376" font-size="11.3" fill="#333">- pools: Map&lt;Resource, ObjectPool&gt;</text>
    <text x="604" y="393" font-size="11.3" fill="#333">- active: ActiveCollectible[]</text>
    <text x="604" y="412" font-size="11.3" fill="#333">+ spawnLine(), spawnJumpArc()</text>
    <text x="604" y="429" font-size="11.3" fill="#333">+ checkCollection(aabb, cb)</text>
    <text x="604" y="446" font-size="11.3" fill="#333">5 Core + 3 Delivery Bonus</text>
  </g>

  <!-- LevelGenerator -->
  <g filter="url(#shadow)">
    <rect x="872" y="320" width="256" height="150" rx="8" fill="#ffffff" stroke="#3d7d44" stroke-width="2"/>
    <rect x="872" y="320" width="256" height="36" rx="8" fill="#e6f4e6"/>
    <rect x="872" y="344" width="256" height="12" fill="#e6f4e6"/>
    <text x="1000" y="343" text-anchor="middle" font-size="14" font-weight="700" fill="#2c5e31">LevelGenerator</text>
    <line x1="872" y1="356" x2="1128" y2="356" stroke="#3d7d44" stroke-width="1.2"/>
    <text x="884" y="376" font-size="11.3" fill="#333">- segments: THREE.Group[] (9)</text>
    <text x="884" y="393" font-size="11.3" fill="#333">- currentEnv: EnvironmentId</text>
    <text x="884" y="412" font-size="11.3" fill="#333">+ setEnvironment(envId)</text>
    <text x="884" y="429" font-size="11.3" fill="#333">+ spawnWave(difficulty)</text>
    <text x="884" y="446" font-size="11.3" fill="#333">Recycles corridor + 3 biomes</text>
  </g>

  <!-- HealthSystem + ScoreManager -->
  <g filter="url(#shadow)">
    <rect x="1156" y="320" width="258" height="150" rx="8" fill="#ffffff" stroke="#c94b3b" stroke-width="2"/>
    <rect x="1156" y="320" width="258" height="36" rx="8" fill="#fce8e5"/>
    <rect x="1156" y="344" width="258" height="12" fill="#fce8e5"/>
    <text x="1285" y="343" text-anchor="middle" font-size="14" font-weight="700" fill="#7c281c">HealthSystem &amp; ScoreManager</text>
    <line x1="1156" y1="356" x2="1414" y2="356" stroke="#c94b3b" stroke-width="1.2"/>
    <text x="1168" y="376" font-size="11.3" fill="#333">Health: 3 HP, invulnTimer (1.15s)</text>
    <text x="1168" y="394" font-size="11.3" fill="#333">+ applyDamage(), triggerGrace()</text>
    <line x1="1156" y1="405" x2="1414" y2="405" stroke="#d5c8b5" stroke-width="1"/>
    <text x="1168" y="424" font-size="11.3" fill="#333">Score: distance, combo, best</text>
    <text x="1168" y="441" font-size="11.3" fill="#333">+ computeSpeed(d): √-ramp</text>
    <text x="1168" y="458" font-size="11.3" fill="#333">+ calculateRunGold(inv, env)</text>
  </g>

  <!-- BOTTOM ROW: Economy, Camp, Audio, Save, UI, Factories -->
  <!-- BackpackSystem -->
  <g filter="url(#shadow)">
    <rect x="28" y="545" width="250" height="145" rx="8" fill="#ffffff" stroke="#b07234" stroke-width="2"/>
    <rect x="28" y="545" width="250" height="36" rx="8" fill="#f7ebd9"/>
    <rect x="28" y="569" width="250" height="12" fill="#f7ebd9"/>
    <text x="153" y="568" text-anchor="middle" font-size="14" font-weight="700" fill="#633c18">BackpackSystem</text>
    <line x1="28" y1="581" x2="278" y2="581" stroke="#b07234" stroke-width="1.2"/>
    <text x="40" y="601" font-size="11.3" fill="#333">- level: 1..4 (30/50/75/110)</text>
    <text x="40" y="618" font-size="11.3" fill="#333">- runItems, storageItems</text>
    <text x="40" y="637" font-size="11.3" fill="#333">+ addItem(), bankRunItems()</text>
    <text x="40" y="654" font-size="11.3" fill="#333">+ removeRandomRange(min, max)</text>
    <text x="40" y="671" font-size="11.3" fill="#333">+ removePercentage(0.30)</text>
  </g>

  <!-- CampManager -->
  <g filter="url(#shadow)">
    <rect x="308" y="545" width="275" height="145" rx="8" fill="#ffffff" stroke="#e0911b" stroke-width="2.2"/>
    <rect x="308" y="545" width="275" height="36" rx="8" fill="#fdf0d5"/>
    <rect x="308" y="569" width="275" height="12" fill="#fdf0d5"/>
    <text x="445" y="568" text-anchor="middle" font-size="14" font-weight="700" fill="#7c4c07">CampManager</text>
    <line x1="308" y1="581" x2="583" y2="581" stroke="#e0911b" stroke-width="1.2"/>
    <text x="320" y="601" font-size="11.3" fill="#333">- gold, campPoints, buildingLevels</text>
    <text x="320" y="618" font-size="11.3" fill="#333">- unlockedChars / Environments</text>
    <text x="320" y="637" font-size="11.3" fill="#333">+ deliverToAnimal(id)</text>
    <text x="320" y="654" font-size="11.3" fill="#333">+ upgradeBackpack(), upgradeBuilding()</text>
    <text x="320" y="671" font-size="11.3" fill="#333">+ unlockOrSelectChar/Env()</text>
  </g>

  <!-- AnimalDeliverySystem -->
  <g filter="url(#shadow)">
    <rect x="613" y="545" width="250" height="145" rx="8" fill="#ffffff" stroke="#e08899" stroke-width="2"/>
    <rect x="613" y="545" width="250" height="36" rx="8" fill="#fce8ec"/>
    <rect x="613" y="569" width="250" height="12" fill="#fce8ec"/>
    <text x="738" y="568" text-anchor="middle" font-size="14" font-weight="700" fill="#782a39">AnimalDeliverySystem</text>
    <line x1="613" y1="581" x2="863" y2="581" stroke="#e08899" stroke-width="1.2"/>
    <text x="625" y="601" font-size="11.3" fill="#333">- orders: Record&lt;AnimalId, Order&gt;</text>
    <text x="625" y="618" font-size="11.3" fill="#333">Bunny, Nutty, Prickle, Honey</text>
    <text x="625" y="637" font-size="11.3" fill="#333">+ canFulfill(id, backpack)</text>
    <text x="625" y="654" font-size="11.3" fill="#333">+ completeDelivery(id, bp, lv)</text>
    <text x="625" y="671" font-size="11.3" fill="#333">+ computeBuildingMultiplier(lv)</text>
  </g>

  <!-- SaveSystem -->
  <g filter="url(#shadow)">
    <rect x="893" y="545" width="215" height="145" rx="8" fill="#ffffff" stroke="#5b6e82" stroke-width="2"/>
    <rect x="893" y="545" width="215" height="36" rx="8" fill="#e6ecf2"/>
    <rect x="893" y="569" width="215" height="12" fill="#e6ecf2"/>
    <text x="1000" y="568" text-anchor="middle" font-size="14" font-weight="700" fill="#2c3e50">SaveSystem</text>
    <line x1="893" y1="581" x2="1108" y2="581" stroke="#5b6e82" stroke-width="1.2"/>
    <text x="905" y="601" font-size="11.3" fill="#333">localStorage (JSON v1)</text>
    <text x="905" y="618" font-size="11.3" fill="#333">Corruption recovery</text>
    <text x="905" y="637" font-size="11.3" fill="#333">+ load(): SaveData</text>
    <text x="905" y="654" font-size="11.3" fill="#333">+ save(data): boolean</text>
    <text x="905" y="671" font-size="11.3" fill="#333">+ clear(): void</text>
  </g>

  <!-- UIManager + AudioManager -->
  <g filter="url(#shadow)">
    <rect x="1138" y="545" width="276" height="145" rx="8" fill="#ffffff" stroke="#3fa6cf" stroke-width="2"/>
    <rect x="1138" y="545" width="276" height="36" rx="8" fill="#e1f3fa"/>
    <rect x="1138" y="569" width="276" height="12" fill="#e1f3fa"/>
    <text x="1276" y="568" text-anchor="middle" font-size="14" font-weight="700" fill="#1e4d63">UIManager &amp; AudioManager</text>
    <line x1="1138" y1="581" x2="1414" y2="581" stroke="#3fa6cf" stroke-width="1.2"/>
    <text x="1150" y="601" font-size="11.3" fill="#333">UI: Menu, HUD, Pause, Results, Camp</text>
    <text x="1150" y="618" font-size="11.3" fill="#333">Subscribes to EventBus events</text>
    <line x1="1138" y1="629" x2="1414" y2="629" stroke="#d5c8b5" stroke-width="1"/>
    <text x="1150" y="648" font-size="11.3" fill="#333">Audio: Procedural Web Audio API</text>
    <text x="1150" y="665" font-size="11.3" fill="#333">Pentatonic BGM + 11 distinct SFX</text>
  </g>

  <!-- Bottom Asset/Character Factories bar -->
  <g filter="url(#shadow)">
    <rect x="308" y="742" width="800" height="82" rx="8" fill="#ffffff" stroke="#6e472b" stroke-width="2"/>
    <rect x="308" y="742" width="800" height="30" rx="8" fill="#f3e6cc"/>
    <rect x="308" y="760" width="800" height="12" fill="#f3e6cc"/>
    <text x="708" y="762" text-anchor="middle" font-size="13.5" font-weight="700" fill="#472d1c">3D Presentation Factories  (Shared Geometry / Material / CanvasTexture Cache)</text>
    <text x="495" y="794" text-anchor="middle" font-size="12" font-weight="700" fill="#333">AssetFactory</text>
    <text x="495" y="812" text-anchor="middle" font-size="10.8" fill="#555">8 Collectibles • 9 Obstacles • Trees • Lanterns • 4 Tiered Buildings</text>
    <line x1="708" y1="774" x2="708" y2="820" stroke="#d5c8b5" stroke-width="1.2"/>
    <text x="915" y="794" text-anchor="middle" font-size="12" font-weight="700" fill="#333">CharacterFactory</text>
    <text x="915" y="812" text-anchor="middle" font-size="10.8" fill="#555">Floof (Red Panda) + Bunny, Nutty, Prickle, Honey Rigs &amp; Backpack</text>
  </g>

  <!-- Relationship lines (routed cleanly outside box interiors) -->
  <line x1="570" y1="155" x2="518" y2="155" stroke="#47301e" stroke-width="1.8" marker-end="url(#arrow)"/>
  <line x1="870" y1="155" x2="966" y2="155" stroke="#c97a12" stroke-width="1.8" stroke-dasharray="6,4" marker-end="url(#arrow)"/>
  <path d="M 870 106 L 910 106 L 910 74 L 1320 74 L 1320 88" fill="none" stroke="#47301e" stroke-width="1.6" marker-end="url(#arrow)"/>

  <!-- GameManager down to middle row -->
  <line x1="720" y1="254" x2="720" y2="290" stroke="#47301e" stroke-width="1.8"/>
  <line x1="158" y1="290" x2="1285" y2="290" stroke="#47301e" stroke-width="1.8"/>
  <line x1="158" y1="290" x2="158" y2="316" stroke="#47301e" stroke-width="1.8" marker-end="url(#arrow)"/>
  <line x1="440" y1="290" x2="440" y2="316" stroke="#47301e" stroke-width="1.8" marker-end="url(#arrow)"/>
  <line x1="718" y1="290" x2="718" y2="316" stroke="#47301e" stroke-width="1.8" marker-end="url(#arrow)"/>
  <line x1="1000" y1="290" x2="1000" y2="316" stroke="#47301e" stroke-width="1.8" marker-end="url(#arrow)"/>
  <line x1="1285" y1="290" x2="1285" y2="316" stroke="#47301e" stroke-width="1.8" marker-end="url(#arrow)"/>

  <!-- ObjectPool connections -->
  <path d="M 140 218 L 140 264 L 400 264 L 400 316" fill="none" stroke="#8d75b8" stroke-width="1.6" stroke-dasharray="5,4" marker-end="url(#arrow)"/>
  <path d="M 400 264 L 665 264 L 665 316" fill="none" stroke="#8d75b8" stroke-width="1.6" stroke-dasharray="5,4" marker-end="url(#arrow)"/>

  <!-- Middle to bottom connections -->
  <line x1="445" y1="470" x2="445" y2="541" stroke="#47301e" stroke-width="1.4" stroke-dasharray="4,3"/>
  <line x1="583" y1="617" x2="609" y2="617" stroke="#47301e" stroke-width="1.8" marker-end="url(#arrow)"/>
  <path d="M 738 690 L 738 714 L 180 714 L 180 694" fill="none" stroke="#b07234" stroke-width="1.6" stroke-dasharray="5,3" marker-end="url(#arrow)"/>
  <path d="M 1085 214 L 1085 240 L 1426 240 L 1426 510 L 1276 510 L 1276 541" fill="none" stroke="#c97a12" stroke-width="1.5" stroke-dasharray="6,4" marker-end="url(#arrow)"/>

  <!-- Factories links -->
  <path d="M 28 396 L 12 396 L 12 783 L 304 783" fill="none" stroke="#6e472b" stroke-width="1.5" marker-end="url(#arrow)"/>
  <line x1="445" y1="690" x2="445" y2="738" stroke="#6e472b" stroke-width="1.4" marker-end="url(#arrow)"/>
  <line x1="820" y1="690" x2="820" y2="738" stroke="#6e472b" stroke-width="1.4" marker-end="url(#arrow)"/>

  <!-- Legend -->
  <rect x="28" y="846" width="1386" height="38" rx="8" fill="#efe7d6" stroke="#c9b089"/>
  <text x="50" y="870" font-size="11.5" font-weight="700" fill="#472d1c">Legend:</text>
  <line x1="115" y1="866" x2="155" y2="866" stroke="#47301e" stroke-width="2" marker-end="url(#arrow)"/>
  <text x="163" y="870" font-size="11.5" fill="#333">Direct ownership / call</text>
  <line x1="315" y1="866" x2="355" y2="866" stroke="#c97a12" stroke-width="2" stroke-dasharray="6,4" marker-end="url(#arrow)"/>
  <text x="363" y="870" font-size="11.5" fill="#333">Observer EventBus pub/sub</text>
  <line x1="538" y1="866" x2="578" y2="866" stroke="#8d75b8" stroke-width="2" stroke-dasharray="5,4" marker-end="url(#arrow)"/>
  <text x="586" y="870" font-size="11.5" fill="#333">ObjectPool&lt;T&gt; allocation reuse</text>
  <line x1="795" y1="866" x2="835" y2="866" stroke="#6e472b" stroke-width="2" marker-end="url(#arrow)"/>
  <text x="843" y="870" font-size="11.5" fill="#333">3D mesh / texture factory</text>
  <text x="1030" y="870" font-size="11.5" fill="#555">All 14 required modules mapped in TypeScript strict mode</text>
</svg>"""


def make_flowchart_svg() -> str:
    return """<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="860" viewBox="0 0 1280 860" font-family="Segoe UI, Arial, sans-serif">
  <defs>
    <marker id="arr" markerWidth="9" markerHeight="9" refX="7" refY="3" orient="auto">
      <path d="M0,0 L0,6 L8,3 z" fill="#47301e"/>
    </marker>
    <filter id="sh" x="-4%" y="-4%" width="108%" height="110%">
      <feDropShadow dx="0" dy="2" stdDeviation="2.5" flood-color="#2c1d11" flood-opacity="0.14"/>
    </filter>
  </defs>
  <rect width="1280" height="860" fill="#fbf8f1"/>
  <rect x="0" y="0" width="1280" height="58" fill="#3d7d44"/>
  <text x="640" y="37" text-anchor="middle" fill="#fffaf0" font-size="21" font-weight="700">FLOOF: Forest Adventure — End-to-End Gameplay Loop Flowchart</text>

  <!-- Start / Main Menu -->
  <g filter="url(#sh)">
    <rect x="515" y="80" width="250" height="54" rx="27" fill="#53a655" stroke="#2c5e31" stroke-width="2.2"/>
    <text x="640" y="103" text-anchor="middle" fill="#fff" font-size="14" font-weight="700">Launch &amp; Main Menu</text>
    <text x="640" y="121" text-anchor="middle" fill="#eefbe9" font-size="11">Load SaveSystem JSON (v1)</text>
  </g>

  <!-- Play / Camp branch -->
  <g filter="url(#sh)">
    <rect x="515" y="164" width="250" height="54" rx="8" fill="#fff" stroke="#3d7d44" stroke-width="2"/>
    <text x="640" y="187" text-anchor="middle" font-size="13.5" font-weight="700" fill="#2c1d11">Start Run (PLAYING)</text>
    <text x="640" y="205" text-anchor="middle" font-size="11" fill="#555">HP=3 • Reset Backpack • Seed Track</text>
  </g>

  <!-- Core Tick Loop Box -->
  <rect x="195" y="246" width="890" height="296" rx="14" fill="#f3ede0" stroke="#c9b089" stroke-width="2" stroke-dasharray="7,5"/>
  <text x="215" y="269" font-size="12" font-weight="700" fill="#6e472b">REAL-TIME RUN LOOP (requestAnimationFrame, clamped dt ≤ 0.05s)</text>

  <!-- Update Physics & Spawning -->
  <g filter="url(#sh)">
    <rect x="225" y="286" width="250" height="62" rx="8" fill="#fff" stroke="#47301e" stroke-width="1.8"/>
    <text x="350" y="309" text-anchor="middle" font-size="12.5" font-weight="700" fill="#2c1d11">Update World &amp; Speed</text>
    <text x="350" y="326" text-anchor="middle" font-size="10.8" fill="#555">v(d) = 13.5 + 16.5√(d/850)</text>
    <text x="350" y="340" text-anchor="middle" font-size="10.5" fill="#555">Recycle 9 Segments • Spawn Waves</text>
  </g>

  <!-- Player Input -->
  <g filter="url(#sh)">
    <rect x="515" y="286" width="250" height="62" rx="8" fill="#fff" stroke="#d45b28" stroke-width="1.8"/>
    <text x="640" y="309" text-anchor="middle" font-size="12.5" font-weight="700" fill="#2c1d11">Process Input &amp; Player FSM</text>
    <text x="640" y="326" text-anchor="middle" font-size="10.8" fill="#555">Left/Right Lane • Jump • Slide</text>
    <text x="640" y="340" text-anchor="middle" font-size="10.5" fill="#555">Keyboard or Mobile Touch Swipe</text>
  </g>

  <!-- Collectible Check -->
  <g filter="url(#sh)">
    <rect x="805" y="286" width="255" height="62" rx="8" fill="#e5f5e5" stroke="#3d7d44" stroke-width="1.8"/>
    <text x="932" y="309" text-anchor="middle" font-size="12.5" font-weight="700" fill="#255c26">Collectible Overlap?</text>
    <text x="932" y="326" text-anchor="middle" font-size="10.8" fill="#333">If total &lt; capacity (30/50/75/110):</text>
    <text x="932" y="340" text-anchor="middle" font-size="10.5" fill="#333">Add item • Update 3D Pack &amp; HUD</text>
  </g>

  <!-- Obstacle Collision Diamond -->
  <g filter="url(#sh)">
    <polygon points="640,378 785,420 640,462 495,420" fill="#fff7e2" stroke="#c97a12" stroke-width="2.2"/>
    <text x="640" y="416" text-anchor="middle" font-size="12.5" font-weight="700" fill="#5c3807">Obstacle Hit?</text>
    <text x="640" y="432" text-anchor="middle" font-size="10.3" fill="#7c5316">!hitProcessed &amp;&amp; AABB</text>
  </g>

  <!-- LIGHT -->
  <g filter="url(#sh)">
    <rect x="225" y="476" width="185" height="50" rx="7" fill="#fff3d6" stroke="#d99126" stroke-width="1.8"/>
    <text x="317" y="497" text-anchor="middle" font-size="12" font-weight="700" fill="#7c4c07">LIGHT Obstacle</text>
    <text x="317" y="514" text-anchor="middle" font-size="10.6" fill="#444">0 HP • Lose 3–5 items</text>
  </g>
  <!-- MEDIUM -->
  <g filter="url(#sh)">
    <rect x="547" y="476" width="186" height="50" rx="7" fill="#fde5dc" stroke="#d9534f" stroke-width="1.8"/>
    <text x="640" y="497" text-anchor="middle" font-size="12" font-weight="700" fill="#7c201d">MEDIUM Obstacle</text>
    <text x="640" y="514" text-anchor="middle" font-size="10.6" fill="#444">-1 HP • Lose 10–15 items</text>
  </g>
  <!-- HEAVY -->
  <g filter="url(#sh)">
    <rect x="870" y="476" width="190" height="50" rx="7" fill="#fad4da" stroke="#b52338" stroke-width="1.8"/>
    <text x="965" y="497" text-anchor="middle" font-size="12" font-weight="700" fill="#6b1020">HEAVY Obstacle</text>
    <text x="965" y="514" text-anchor="middle" font-size="10.6" fill="#444">-2 HP • Lose 30% pack</text>
  </g>

  <!-- Pause Box on left -->
  <g filter="url(#sh)">
    <rect x="46" y="348" width="122" height="62" rx="8" fill="#e6ecf2" stroke="#5b6e82" stroke-width="1.8"/>
    <text x="107" y="373" text-anchor="middle" font-size="12" font-weight="700" fill="#2c3e50">PAUSED</text>
    <text x="107" y="391" text-anchor="middle" font-size="10.2" fill="#444">Resume / Restart</text>
    <text x="107" y="404" text-anchor="middle" font-size="10.2" fill="#444">Bank &amp; Camp</text>
  </g>

  <!-- Health Check Diamond -->
  <g filter="url(#sh)">
    <polygon points="640,564 768,598 640,632 512,598" fill="#fde8e8" stroke="#c93844" stroke-width="2"/>
    <text x="640" y="602" text-anchor="middle" font-size="12.5" font-weight="700" fill="#7c1d24">HP == 0?</text>
  </g>

  <!-- Results Screen -->
  <g filter="url(#sh)">
    <rect x="495" y="662" width="290" height="58" rx="8" fill="#fff" stroke="#c97a12" stroke-width="2.2"/>
    <text x="640" y="685" text-anchor="middle" font-size="13.5" font-weight="700" fill="#2c1d11">Run Results (RESULTS)</text>
    <text x="640" y="704" text-anchor="middle" font-size="10.8" fill="#555">Bank remaining items • Award Gold • Save</text>
  </g>

  <!-- Forest Camp -->
  <g filter="url(#sh)">
    <rect x="275" y="756" width="730" height="68" rx="12" fill="#fdf0d5" stroke="#c97a12" stroke-width="2.4"/>
    <text x="640" y="782" text-anchor="middle" font-size="14.5" font-weight="700" fill="#472d1c">Forest Camp Hub (CAMP) — Interactive 3D Clearing</text>
    <text x="640" y="803" text-anchor="middle" font-size="11.2" fill="#5c3d1e">Deliver to Bunny, Nutty, Prickle, Honey → Earn Gold &amp; CP → Upgrade Backpack / Buildings / Animals / Worlds → Auto-Save</text>
  </g>

  <!-- Connectors -->
  <line x1="640" y1="134" x2="640" y2="160" stroke="#47301e" stroke-width="2" marker-end="url(#arr)"/>
  <!-- Menu direct to Camp -->
  <path d="M 765 107 L 1180 107 L 1180 790 L 1009 790" fill="none" stroke="#c97a12" stroke-width="2" marker-end="url(#arr)"/>
  <text x="1165" y="100" text-anchor="end" font-size="11" font-weight="700" fill="#8f5407">Visit Camp</text>
  <!-- Start Run into Loop -->
  <line x1="640" y1="218" x2="640" y2="282" stroke="#47301e" stroke-width="2" marker-end="url(#arr)"/>
  <!-- Inside loop -->
  <line x1="475" y1="317" x2="511" y2="317" stroke="#47301e" stroke-width="1.8" marker-end="url(#arr)"/>
  <line x1="765" y1="317" x2="801" y2="317" stroke="#47301e" stroke-width="1.8" marker-end="url(#arr)"/>
  <line x1="640" y1="348" x2="640" y2="374" stroke="#47301e" stroke-width="1.8" marker-end="url(#arr)"/>
  <!-- Obstacle branches -->
  <path d="M 495 420 L 317 420 L 317 472" fill="none" stroke="#d99126" stroke-width="1.8" marker-end="url(#arr)"/>
  <line x1="640" y1="462" x2="640" y2="472" stroke="#d9534f" stroke-width="1.8" marker-end="url(#arr)"/>
  <path d="M 785 420 L 965 420 L 965 472" fill="none" stroke="#b52338" stroke-width="1.8" marker-end="url(#arr)"/>
  <!-- Branches to HP check -->
  <path d="M 317 526 L 317 550 L 640 550 L 640 560" fill="none" stroke="#47301e" stroke-width="1.6" marker-end="url(#arr)"/>
  <line x1="640" y1="526" x2="640" y2="560" stroke="#47301e" stroke-width="1.6" marker-end="url(#arr)"/>
  <path d="M 965 526 L 965 550 L 640 550" fill="none" stroke="#47301e" stroke-width="1.6"/>
  <!-- HP == 0 No -> loop back -->
  <path d="M 512 598 L 180 598 L 180 317 L 221 317" fill="none" stroke="#3d7d44" stroke-width="2" marker-end="url(#arr)"/>
  <text x="355" y="590" text-anchor="middle" font-size="11" font-weight="700" fill="#2c5e31">No (Keep Running)</text>
  <!-- HP == 0 Yes -> Results -->
  <line x1="640" y1="632" x2="640" y2="658" stroke="#c93844" stroke-width="2" marker-end="url(#arr)"/>
  <text x="652" y="650" font-size="11" font-weight="700" fill="#a8202c">Yes</text>
  <!-- Pause toggle -->
  <line x1="168" y1="379" x2="195" y2="379" stroke="#5b6e82" stroke-width="1.8" stroke-dasharray="4,3"/>
  <!-- Results -> Camp -->
  <line x1="640" y1="720" x2="640" y2="752" stroke="#47301e" stroke-width="2" marker-end="url(#arr)"/>
  <!-- Camp -> Start Run again (routed cleanly outside PAUSED box!) -->
  <path d="M 275 790 L 22 790 L 22 191 L 511 191" fill="none" stroke="#53a655" stroke-width="2.2" marker-end="url(#arr)"/>
  <text x="40" y="778" font-size="11" font-weight="700" fill="#2c5e31">Next Run</text>
</svg>"""


def make_difficulty_chart():
    d = np.linspace(0, 1000, 300)
    speed = 13.5 + (30.0 - 13.5) * np.sqrt(np.clip(d / 850.0, 0, 1))
    diff = np.clip(d / 900.0, 0, 1)
    p_heavy = 0.08 + diff * 0.24
    p_med = 0.32 + diff * 0.20
    p_light = 1.0 - p_heavy - p_med

    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(11.2, 4.3), dpi=180)
    fig.patch.set_facecolor("#fbf8f1")

    ax1.set_facecolor("#ffffff")
    ax1.plot(d, speed, color="#3d7d44", linewidth=2.8, label="Run Speed v(d)")
    ax1.axhline(30.0, color="#c93844", linestyle="--", linewidth=1.2, label="Max Speed (30.0 m/s)")
    ax1.fill_between(d, 13.5, speed, color="#53a655", alpha=0.14)
    ax1.set_title("Speed Scaling Curve (√-Ease Saturation)", fontweight="bold", color="#2c1d11", fontsize=11.5)
    ax1.set_xlabel("Distance Traveled (m)")
    ax1.set_ylabel("Forward Speed (m/s)")
    ax1.grid(True, linestyle=":", alpha=0.55)
    ax1.set_ylim(12, 33)
    ax1.legend(loc="lower right", frameon=True)

    ax2.set_facecolor("#ffffff")
    ax2.stackplot(
        d,
        p_light * 100,
        p_med * 100,
        p_heavy * 100,
        labels=["LIGHT (0 HP, -3–5 items)", "MEDIUM (-1 HP, -10–15 items)", "HEAVY (-2 HP, -30% pack)"],
        colors=["#f2be54", "#e67b57", "#c94156"],
        alpha=0.86,
    )
    ax2.set_title("Obstacle Category Spawn Probabilities", fontweight="bold", color="#2c1d11", fontsize=11.5)
    ax2.set_xlabel("Distance Traveled (m)")
    ax2.set_ylabel("Spawn Share (%)")
    ax2.set_ylim(0, 100)
    ax2.grid(True, linestyle=":", alpha=0.45)
    ax2.legend(loc="upper right", fontsize=8.4, frameon=True)

    fig.tight_layout(pad=2.0)
    path = OUT / "difficulty_scaling.png"
    fig.savefig(path, dpi=180)
    plt.close(fig)
    print(f"Generated {path.name}")


def make_perf_chart():
    labels = ["Main Menu", "Active Gameplay", "Forest Camp"]
    geo_before = [402, 541, 813]
    geo_after = [99, 219, 399]
    ft_before = [408.25, 261.62, 279.71]
    ft_after = [216.65, 232.64, 254.16]

    x = np.arange(len(labels))
    w = 0.34

    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(11.2, 4.3), dpi=180)
    fig.patch.set_facecolor("#fbf8f1")

    ax1.set_facecolor("#ffffff")
    b1 = ax1.bar(x - w / 2, geo_before, w, label="Before Geometry Cache", color="#d97b59")
    b2 = ax1.bar(x + w / 2, geo_after, w, label="After Geometry Cache", color="#3d7d44")
    ax1.set_title("GPU Geometry Count (Lower is Better)", fontweight="bold", color="#2c1d11", fontsize=11.5)
    ax1.set_xticks(x)
    ax1.set_xticklabels(labels)
    ax1.set_ylabel("Live WebGL Geometries")
    ax1.grid(axis="y", linestyle=":", alpha=0.55)
    ax1.legend(loc="upper left", frameon=True, fontsize=8.8)
    for bar in list(b1) + list(b2):
        ax1.text(bar.get_x() + bar.get_width() / 2, bar.get_height() + 14, f"{int(bar.get_height())}", ha="center", fontsize=8.5, fontweight="bold")

    ax2.set_facecolor("#ffffff")
    f1 = ax2.bar(x - w / 2, ft_before, w, label="Before Optimization", color="#e0a943")
    f2 = ax2.bar(x + w / 2, ft_after, w, label="After Optimization", color="#3fa6cf")
    ax2.set_title("Frame Time — SwiftShader CPU WebGL2", fontweight="bold", color="#2c1d11", fontsize=11.5)
    ax2.set_xticks(x)
    ax2.set_xticklabels(labels)
    ax2.set_ylabel("Average Frame Time (ms)")
    ax2.grid(axis="y", linestyle=":", alpha=0.55)
    ax2.legend(loc="upper right", frameon=True, fontsize=8.8)
    for bar in list(f1) + list(f2):
        ax2.text(bar.get_x() + bar.get_width() / 2, bar.get_height() + 6, f"{bar.get_height():.0f}", ha="center", fontsize=8.5, fontweight="bold")

    fig.tight_layout(pad=2.0)
    path = OUT / "performance_chart.png"
    fig.savefig(path, dpi=180)
    plt.close(fig)
    print(f"Generated {path.name}")


if __name__ == "__main__":
    render_svg_to_png(make_uml_svg(), "uml_class_diagram", 1440, 900)
    render_svg_to_png(make_flowchart_svg(), "gameplay_flowchart", 1280, 860)
    make_difficulty_chart()
    make_perf_chart()
