"""
Generates BOTH:
  1. docs/FLOOF_Engineering_Report.docx (editable Microsoft Word report via python-docx)
  2. docs/FLOOF_Engineering_Report.pdf  (formatted academic PDF via Playwright HTML->PDF)
All metrics, code excerpts, versions, test results, and screenshots are sourced
directly from the real implemented project and verified test runs.
"""
import base64
import html
import json
from pathlib import Path

from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn
from docx.shared import Inches, Pt, RGBColor
from playwright.sync_api import sync_playwright

ROOT = Path("/home/antigravity/floof-forest-adventure")
DOCS = ROOT / "docs"
SHOTS = DOCS / "screenshots"

# Read genuine code excerpts directly from source files
def read_lines(rel_path: str, start: int, end: int) -> str:
    lines = (ROOT / rel_path).read_text(encoding="utf-8").splitlines()
    return "\n".join(lines[start - 1 : end])

CODE_POOL = read_lines("src/core/ObjectPool.ts", 23, 47)
CODE_COLLISION = read_lines("src/systems/ObstacleManager.ts", 118, 141)
CODE_SPEED = read_lines("src/systems/ScoreManager.ts", 76, 92)
CODE_BACKPACK = read_lines("src/systems/BackpackSystem.ts", 131, 147)
CODE_DELIVERY = read_lines("src/camp/AnimalDeliverySystem.ts", 59, 100)

METRICS = json.loads((DOCS / "metrics.json").read_text(encoding="utf-8"))

TITLE = "FLOOF: FOREST ADVENTURE — GAME DEVELOPMENT AND SOFTWARE ENGINEERING REPORT"

# Shared factual tables
TECH_STACK_ROWS = [
    ("3D Rendering Engine", "Three.js", "0.172.0", "Real-time WebGL2 3D scene graph, PCF shadows, shaders"),
    ("Language", "TypeScript (strict)", "5.9.3", "Typed OOP modules, enums, interfaces, compile-time checks"),
    ("Build Tool / Dev Server", "Vite", "6.4.6", "ES module dev server, Rollup bundling, Three.js chunk split"),
    ("Runtime / Package Manager", "Node.js / npm", "22.23.5 / 12.2.2", "Build tooling, test bundling via esbuild"),
    ("UI Layer", "HTML5 + Vanilla CSS3", "Web Standard", "Responsive storybook HUD, menus, camp drawer"),
    ("Audio Engine", "Web Audio API", "Browser Native", "Procedural pentatonic BGM & 11 synthesized SFX"),
    ("Persistence", "localStorage JSON (v1)", "Browser Native", "Versioned save/load with corruption recovery"),
    ("Version Control", "Git", "System Git", "Source tracking inside project repository"),
    ("Automated Testing", "Node + esbuild / Playwright", "Playwright 1.65.2", "Headless unit tests & Chrome E2E + screenshot capture"),
    ("Documentation Tooling", "python-docx / matplotlib", "1.2.0 / 3.11.2", "Editable DOCX, charts, vector SVG/PNG diagrams, PDF"),
]

MODULE_ROWS = [
    ("GameManager", "src/core/GameManager.ts", "Singleton", "Orchestrates GameState FSM, loop, run lifecycle, diagnostics"),
    ("PlayerController", "src/systems/PlayerController.ts", "Singleton / FSM", "3-lane movement, jump/slide physics, animations, backpack sync"),
    ("InputManager", "src/systems/InputManager.ts", "Singleton / Observer", "Keyboard (WASD/Arrows/Space) & mobile touch swipe events"),
    ("ObstacleManager", "src/systems/ObstacleManager.ts", "Object Pool", "9 obstacle types (LIGHT/MEDIUM/HEAVY), rolling boulders, AABB"),
    ("CollectibleManager", "src/systems/CollectibleManager.ts", "Object Pool", "5 primary + 3 bonus resources, lines, jump arcs, bobbing"),
    ("BackpackSystem", "src/systems/BackpackSystem.ts", "Singleton", "Lv1–Lv4 caps (30/50/75/110), loss math, camp storage bank"),
    ("HealthSystem", "src/systems/HealthSystem.ts", "Singleton", "3 HP, 1.15s invulnerability frames, death event trigger"),
    ("ScoreManager", "src/systems/ScoreManager.ts", "Singleton", "Distance, √-ramp speed, combos, best distance, gold reward"),
    ("AudioManager", "src/systems/AudioManager.ts", "Singleton", "Web Audio API marimba BGM & SFX, persistent mute toggle"),
    ("UIManager", "src/ui/UIManager.ts", "Observer", "Menu, HUD, Pause, Results, and 6-tab Forest Camp screens"),
    ("LevelGenerator", "src/world/LevelGenerator.ts", "Segment Pool", "Recycles 9 corridor segments, 3 biomes, solvable wave spawner"),
    ("CampManager", "src/camp/CampManager.ts", "Singleton", "3D campfire camp, 4 tiered buildings, economy & unlocks"),
    ("AnimalDeliverySystem", "src/camp/AnimalDeliverySystem.ts", "Singleton", "Orders for Bunny, Nutty, Prickle, Honey + reward multipliers"),
    ("SaveSystem", "src/systems/SaveSystem.ts", "Singleton / Adapter", "Versioned JSON persistence + invalid-data fallback"),
]

PATTERN_ROWS = [
    ("Singleton", "GameManager, SceneManager, PlayerController, HealthSystem, BackpackSystem, ScoreManager, AudioManager, UIManager, CampManager, AnimalDeliverySystem, SaveSystem, InputManager, ObstacleManager, CollectibleManager, LevelGenerator", "Single authoritative runtime instance per subsystem; simplifies cross-module coordination in a single-player loop."),
    ("Observer / Pub-Sub", "EventBus (src/core/EventBus.ts)", "Strongly-typed GameEventMap decouples simulation systems from UIManager and AudioManager (zero direct DOM calls inside physics)."),
    ("Finite State Machine", "GameState (MENU, PLAYING, PAUSED, RESULTS, CAMP) & PlayerState (IDLE, RUNNING, JUMPING, SLIDING, HURT, DEAD, CAMP_IDLE)", "Guarantees legal transitions, isolates per-state update/animation branches, and prevents illegal actions during pause or death."),
    ("Object Pooling", "ObjectPool<T>, ObstacleManager, CollectibleManager, SceneManager particles", "Pre-allocates meshes and recycles released instances; eliminates runtime GC spikes and tracks real reuseHits vs totalAllocations."),
    ("Factory + Shared Cache", "AssetFactory & CharacterFactory", "Centralizes procedural mesh construction and caches BufferGeometry, Material, and CanvasTexture instances across repeated props."),
]

OBSTACLE_ROWS = [
    ("LIGHT", "Small Mushroom, Forest Bush, Small Rock", "0 HP", "3–5 items (uniform random)", "Jump over or lane switch"),
    ("MEDIUM", "Fallen Log, Large Rock, Thorny Branch", "-1 HP", "10–15 items (uniform random)", "Jump (log/rock) or Slide (branch)"),
    ("HEAVY", "Rolling Boulder, Deep Hole, Thorn Trap", "-2 HP", "30% of backpack (ceil)", "Lane switch or Jump"),
]

UNIT_TEST_ROWS = [
    ("TC-01", "HealthSystem 3 HP & i-frame guard", "PASS", "3→2 (double-damage blocked during 1.15s window)→0 HP, health:depleted emitted"),
    ("TC-02", "Backpack capacities Lv1–Lv4", "PASS", "Hard caps strictly enforced: 30, 50, 75, 110; extra adds return 0"),
    ("TC-03", "Obstacle loss calculations", "PASS", "LIGHT=3/5, MEDIUM=13 (within 10–15), HEAVY=9 (ceil(29 × 0.30))"),
    ("TC-04", "Speed scaling & biome gold multipliers", "PASS", "Speed 13.5→22.4→27.4→30.0 m/s; Gold 53 / 66 / 80 across 3 biomes"),
    ("TC-05", "Animal delivery validation & scaling", "PASS", "Insufficient rejected; Lv3 Bunny order awarded 141g & 51 CP, scaled to #2"),
    ("TC-06", "SaveSystem round-trip & corruption recovery", "PASS", "Valid JSON restored accurately; malformed JSON safely reverted to defaults"),
    ("TC-07", "ObjectPool reuse efficiency", "PASS", "10 acquires from 5 total allocations (66.7% reuse ratio; resetFn cleared flags)"),
    ("TC-08", "EventBus unsub & core resources", "PASS", "Unsubscribed listener not invoked; all 5 primary resources verified"),
]

E2E_ROWS = [
    ("E2E-01", "Main Menu loads with 3D WebGL scene", "PASS", "state=MENU, drawCalls=354, geometries=99"),
    ("E2E-02", "Play button starts run & advances distance", "PASS", "state=PLAYING, distance > 0 m"),
    ("E2E-03", "Keyboard Left/Right/Jump controls", "PASS", "lane 1→0→2, jumpState=JUMPING"),
    ("E2E-04", "Slide input transitions PlayerState", "PASS", "slideState=SLIDING"),
    ("E2E-05", "Pause menu freezes simulation & resumes", "PASS", "PLAYING→PAUSED→PLAYING cleanly"),
    ("E2E-06", "Run Results banks items & shows summary", "PASS", "state=RESULTS, 26 m, 4 collected banked"),
    ("E2E-07", "Forest Camp 3D clearing & Deliveries render", "PASS", "state=CAMP, drawCalls=279, tris=36,266"),
    ("E2E-08", "Camp tabs (Deliveries, Buildings, Backpack, Worlds)", "PASS", "All tabs rendered with zero console/page errors"),
    ("E2E-09", "localStorage persistence after completed run", "PASS", "totalRuns ≥ 1, gold persisted across states"),
]

PERF_COMPARE_ROWS = [
    ("Main Menu", "402", "99 (−75.4%)", "18.25 MB", "15.05 MB (−17.5%)", "408.25 ms", "216.65 ms (−46.9%)"),
    ("Active Gameplay", "541", "219 (−59.5%)", "19.16 MB", "15.07 MB (−21.3%)", "261.62 ms", "232.64 ms (−11.1%)"),
    ("Forest Camp", "813", "399 (−50.9%)", "20.08 MB", "20.58 MB (+2.5%)", "279.71 ms", "254.16 ms (−9.1%)"),
]


# ============================================================
# 1. BUILD EDITABLE DOCX REPORT
# ============================================================
def set_cell_shading(cell, fill_hex: str):
    shading = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{fill_hex}"/>')
    cell._tc.get_or_add_tcPr().append(shading)

def set_table_borders(table, color="C9B89D"):
    tblPr = table._tbl.tblPr
    borders = parse_xml(
        f'<w:tblBorders {nsdecls("w")}>'
        f'<w:top w:val="single" w:sz="4" w:space="0" w:color="{color}"/>'
        f'<w:bottom w:val="single" w:sz="6" w:space="0" w:color="3D7D44"/>'
        f'<w:left w:val="none"/><w:right w:val="none"/>'
        f'<w:insideH w:val="single" w:sz="4" w:space="0" w:color="{color}"/>'
        f'<w:insideV w:val="single" w:sz="4" w:space="0" w:color="E6DDD0"/>'
        f'</w:tblBorders>'
    )
    tblPr.append(borders)

def add_page_number_field(run):
    fldChar1 = OxmlElement('w:fldChar')
    fldChar1.set(qn('w:fldCharType'), 'begin')
    instrText = OxmlElement('w:instrText')
    instrText.set(qn('xml:space'), 'preserve')
    instrText.text = "PAGE"
    fldChar2 = OxmlElement('w:fldChar')
    fldChar2.set(qn('w:fldCharType'), 'end')
    run._r.append(fldChar1)
    run._r.append(instrText)
    run._r.append(fldChar2)

def add_styled_table(doc, headers, rows, font_size=8.5):
    tbl = doc.add_table(rows=1 + len(rows), cols=len(headers))
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    set_table_borders(tbl)
    for c, h in enumerate(headers):
        cell = tbl.rows[0].cells[c]
        set_cell_shading(cell, "3D7D44")
        p = cell.paragraphs[0]
        p.paragraph_format.space_before = Pt(3)
        p.paragraph_format.space_after = Pt(3)
        r = p.add_run(h)
        r.bold = True
        r.font.name = "Calibri"
        r.font.size = Pt(font_size)
        r.font.color.rgb = RGBColor(255, 250, 240)
    for r_idx, row in enumerate(rows):
        bg = "FBF8F1" if r_idx % 2 == 1 else "FFFFFF"
        for c, val in enumerate(row):
            cell = tbl.rows[r_idx + 1].cells[c]
            set_cell_shading(cell, bg)
            p = cell.paragraphs[0]
            p.paragraph_format.space_before = Pt(2.5)
            p.paragraph_format.space_after = Pt(2.5)
            run = p.add_run(str(val))
            run.font.name = "Calibri"
            run.font.size = Pt(font_size)
            run.font.color.rgb = RGBColor(44, 29, 17)
            if val == "PASS":
                run.bold = True
                run.font.color.rgb = RGBColor(44, 117, 52)
    doc.add_paragraph()

def add_code_block(doc, title: str, code: str):
    cap = doc.add_paragraph()
    cap.paragraph_format.space_before = Pt(6)
    cap.paragraph_format.space_after = Pt(2)
    r = cap.add_run(title)
    r.bold = True
    r.font.size = Pt(9)
    r.font.color.rgb = RGBColor(61, 125, 68)

    tbl = doc.add_table(rows=1, cols=1)
    cell = tbl.rows[0].cells[0]
    set_cell_shading(cell, "F3EFE6")
    tcPr = cell._tc.get_or_add_tcPr()
    tcPr.append(parse_xml(f'<w:tcBorders {nsdecls("w")}><w:left w:val="single" w:sz="18" w:space="0" w:color="3D7D44"/><w:top w:val="single" w:sz="4" w:space="0" w:color="DDD3C2"/><w:right w:val="single" w:sz="4" w:space="0" w:color="DDD3C2"/><w:bottom w:val="single" w:sz="4" w:space="0" w:color="DDD3C2"/></w:tcBorders>'))
    p = cell.paragraphs[0]
    p.paragraph_format.space_before = Pt(4)
    p.paragraph_format.space_after = Pt(4)
    p.paragraph_format.line_spacing = 1.08
    run = p.add_run(code)
    run.font.name = "Consolas"
    run.font.size = Pt(7.6)
    run.font.color.rgb = RGBColor(42, 34, 28)
    doc.add_paragraph()

def add_fig(doc, img_path: Path, caption: str, width_in: float = 6.2):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(6)
    p.paragraph_format.space_after = Pt(2)
    p.add_run().add_picture(str(img_path), width=Inches(width_in))
    cp = doc.add_paragraph()
    cp.alignment = WD_ALIGN_PARAGRAPH.CENTER
    cp.paragraph_format.space_after = Pt(8)
    cr = cp.add_run(caption)
    cr.italic = True
    cr.font.size = Pt(8.5)
    cr.font.color.rgb = RGBColor(102, 82, 66)

def build_docx():
    doc = Document()
    for section in doc.sections:
        section.top_margin = Inches(0.72)
        section.bottom_margin = Inches(0.7)
        section.left_margin = Inches(0.72)
        section.right_margin = Inches(0.72)
        section.different_first_page_header_footer = True
        hdr = section.header.paragraphs[0]
        hdr.alignment = WD_ALIGN_PARAGRAPH.RIGHT
        hr = hdr.add_run("FLOOF: Forest Adventure — Software Engineering Report")
        hr.font.size = Pt(8.5)
        hr.font.color.rgb = RGBColor(120, 100, 82)
        ftr = section.footer.paragraphs[0]
        ftr.alignment = WD_ALIGN_PARAGRAPH.CENTER
        fr1 = ftr.add_run("Page ")
        fr1.font.size = Pt(8.5)
        add_page_number_field(ftr.add_run())

    normal = doc.styles["Normal"]
    normal.font.name = "Calibri"
    normal.font.size = Pt(10)
    normal.font.color.rgb = RGBColor(44, 29, 17)

    # ---- COVER PAGE ----
    doc.add_paragraph("\n\n")
    badge = doc.add_paragraph()
    badge.alignment = WD_ALIGN_PARAGRAPH.CENTER
    br = badge.add_run("UNIVERSITY SOFTWARE ENGINEERING PROJECT REPORT")
    br.bold = True
    br.font.size = Pt(10)
    br.font.color.rgb = RGBColor(61, 125, 68)

    t = doc.add_paragraph()
    t.alignment = WD_ALIGN_PARAGRAPH.CENTER
    t.paragraph_format.space_before = Pt(14)
    t.paragraph_format.space_after = Pt(10)
    tr = t.add_run("FLOOF: FOREST ADVENTURE")
    tr.bold = True
    tr.font.size = Pt(30)
    tr.font.color.rgb = RGBColor(71, 45, 28)

    st = doc.add_paragraph()
    st.alignment = WD_ALIGN_PARAGRAPH.CENTER
    sr = st.add_run("GAME DEVELOPMENT AND SOFTWARE ENGINEERING REPORT")
    sr.bold = True
    sr.font.size = Pt(14)
    sr.font.color.rgb = RGBColor(196, 118, 28)

    doc.add_paragraph()
    cover_img = SHOTS / "01_main_menu.png"
    p_cov = doc.add_paragraph()
    p_cov.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_cov.add_run().add_picture(str(cover_img), width=Inches(5.9))

    doc.add_paragraph()
    meta = [
        ("Genre", "3D Casual Endless Runner & Forest Camp Management"),
        ("Target Platform", "Desktop & Mobile Web Browsers (WebGL2, Keyboard & Touch)"),
        ("Core Technologies", "Three.js 0.172.0, TypeScript 5.9.3, Vite 6.4.6, Web Audio API"),
        ("Persistence", "Client-side localStorage JSON Schema (v1)"),
        ("Report Date", "December 28, 2026"),
        ("Build Status", "Production Build Passing • 8/8 Unit Tests • 9/9 E2E Checks (0 Errors)"),
    ]
    add_styled_table(doc, ["Project Attribute", "Specification"], meta, font_size=9.5)
    doc.add_page_break()

    def h1(text):
        p = doc.add_heading(text, level=1)
        for run in p.runs:
            run.font.name = "Calibri"
            run.font.color.rgb = RGBColor(44, 94, 49)
            run.font.size = Pt(16)
        p.paragraph_format.space_before = Pt(10)
        p.paragraph_format.space_after = Pt(4)

    def h2(text):
        p = doc.add_heading(text, level=2)
        for run in p.runs:
            run.font.name = "Calibri"
            run.font.color.rgb = RGBColor(110, 71, 43)
            run.font.size = Pt(12)
        p.paragraph_format.space_before = Pt(8)
        p.paragraph_format.space_after = Pt(3)

    def body(text):
        p = doc.add_paragraph(text)
        p.paragraph_format.space_after = Pt(5)
        p.paragraph_format.line_spacing = 1.15
        return p

    # ---- SECTION 1 ----
    h1("1. Executive Summary & Tech Stack")
    body(
        "FLOOF: Forest Adventure is a real-time 3D endless runner paired with a cozy forest camp management loop, "
        "featuring a baby red panda named Floof. Designed for short, replayable casual sessions on both desktop and "
        "mobile browsers, the game integrates three-lane dodging, jumping, and sliding with backpack capacity management, "
        "tiered hazard penalties, resource delivery quests for four woodland animal characters, and persistent camp upgrades."
    )
    body(
        "The core gameplay loop operates as a self-reinforcing cycle: (1) Launch a run through Whispering Woods (or an "
        "unlocked biome: Amber Autumn Grove or Moonlit Crystal Glade); (2) Collect forest resources while avoiding LIGHT, "
        "MEDIUM, and HEAVY obstacles; (3) Respect the upgradeable backpack cap (30 / 50 / 75 / 110 items); (4) Bank "
        "surviving items and earn gold when a run concludes; and (5) Return to the interactive 3D Forest Camp to fulfill "
        "orders for Bunny (Bakery), Nutty (Squirrel House), Prickle (Garden), and Honey (Picnic Area), unlocking building "
        "tiers, larger backpacks, playable animals, and additional biomes."
    )
    h2("1.1 Technology Stack Selection")
    body(
        "Initial environment inspection confirmed that Unity was not installed on the target Linux VM, whereas Node.js "
        "22.23.5, npm 12.2.2, Git, and Chromium with WebGL2 were available. In accordance with the project specification, "
        "Three.js with TypeScript and Vite was selected to deliver a maintainable, real-time 3D browser application without "
        "external binary assets or plugin requirements. No claim is made regarding Unity or C# usage."
    )
    add_styled_table(doc, ["Layer", "Technology", "Version", "Role in Project"], TECH_STACK_ROWS)

    # ---- SECTION 2 ----
    h1("2. System Architecture & Design Patterns")
    body(
        "The codebase follows strict separation of concerns under src/, dividing core orchestration (src/core/), "
        "simulation managers (src/systems/), dynamic corridor generation (src/world/), camp progression (src/camp/), "
        "procedural 3D factories (src/entities/), and DOM presentation (src/ui/). Every one of the fourteen required "
        "modules exists as an independent, strongly typed TypeScript class."
    )
    add_styled_table(doc, ["Module", "Path", "Pattern", "Primary Responsibility"], MODULE_ROWS, font_size=8.0)
    add_fig(doc, DOCS / "uml_class_diagram.png", "Figure 1: UML class architecture diagram illustrating all 14 modules, EventBus pub/sub, ObjectPool<T>, and 3D factories.", 6.7)
    add_fig(doc, DOCS / "gameplay_flowchart.png", "Figure 2: End-to-end gameplay flowchart from Main Menu through active run physics, obstacle branches, results, and camp progression.", 6.4)

    h2("2.1 Implemented Design Patterns")
    add_styled_table(doc, ["Pattern", "Where Applied", "Engineering Rationale"], PATTERN_ROWS, font_size=8.3)
    add_code_block(doc, "Excerpt 1 — Generic ObjectPool with live instrumentation (src/core/ObjectPool.ts)", CODE_POOL)

    # ---- SECTION 3 ----
    h1("3. Core Mechanics & Algorithms")
    h2("3.1 Three-Lane Movement, Jump & Slide Physics")
    body(
        "Floof runs continuously along the negative Z axis while the environment moves toward the player at currentSpeed "
        "(keeping the player anchored near Z = 0 to avoid floating-point drift on long runs). Lanes occupy fixed X coordinates "
        "L = {-2.8, 0, +2.8} m. Lateral position interpolates smoothly via exponential approach: "
        "x(t + dt) = x(t) + (L_target - x(t)) · min(1, 14.5 · dt). Jumping applies an initial upward impulse "
        "v_0 = 12.6 m/s (with a +6% spring bonus when playing as Bunny) under gravity g = 32.0 m/s², producing an apex of "
        "h_max = v_0² / (2g) ≈ 2.48 m and total airtime T ≈ 0.79 s—comfortably clearing the tallest jumpable rock (1.55 m). "
        "Sliding runs for 0.68 s and drops collider height from 1.50 m to 0.72 m so the player passes cleanly under overhead "
        "Thorny Branches whose lower clearance sits at minY = 0.92 m. A 0.16 s jump input buffer improves responsiveness."
    )
    h2("3.2 Obstacle Classification, Collision Detection & Single-Processing Guard")
    body(
        "Collisions use axis-aligned bounding boxes (AABB) scaled by a forgiving 0.86× arcade factor on obstacles. "
        "Two layered protections guarantee a collision event never applies repeated damage across consecutive frames: "
        "(1) each spawned obstacle stores a boolean hitProcessed flag set immediately upon intersection, and (2) HealthSystem "
        "enforces a 1.15 s invulnerability window after MEDIUM or HEAVY hits (0.45 s grace after LIGHT hits)."
    )
    add_styled_table(doc, ["Category", "Obstacle Types", "HP Loss", "Backpack Loss", "Avoidance"], OBSTACLE_ROWS)
    add_code_block(doc, "Excerpt 2 — Single-processing AABB collision check (src/systems/ObstacleManager.ts)", CODE_COLLISION)

    h2("3.3 Collectibles, Backpack Capacity & Resource Loss Calculations")
    body(
        "All five core resources (Red Berries, Acorns, Mushrooms, Honey Jars, Rare Crystals) plus three camp-delivery "
        "bonus items (Carrots, Wild Flowers, Forest Fruit) can be collected during runs. Capacity scales across four "
        "upgradeable levels: Level 1 (30), Level 2 (50), Level 3 (75), and Level 4 (110). When totalItems ≥ capacity, "
        "addItem() returns 0 and emits backpack:full to trigger audio and toast feedback without mutating inventory. "
        "LIGHT and MEDIUM collisions remove uniform-random integers in [3, 5] and [10, 15] weighted by held counts, "
        "whereas HEAVY collisions remove ceil(N · 0.30) items so penalties remain proportional."
    )
    add_code_block(doc, "Excerpt 3 — Percentage loss calculation for HEAVY hits (src/systems/BackpackSystem.ts)", CODE_BACKPACK)

    h2("3.4 Speed Scaling, Difficulty Curve & Solvability Invariant")
    body(
        "Forward speed increases monotonically from BASE_SPEED = 13.5 m/s to MAX_SPEED = 30.0 m/s over 850 m using a "
        "saturating square-root ease so new players experience crisp progression early without runaway late-game speed: "
        "v(d) = 13.5 + 16.5 · sqrt(clamp(d / 850, 0, 1)). Difficulty scalar δ(d) = clamp(d / 900, 0, 1) drives wave "
        "spacing (interpolated from 22 m down to 13.5 m), double-lane chance (0.25 + 0.55δ), and HEAVY spawn probability "
        "(0.08 + 0.24δ). LevelGenerator enforces a strict solvability invariant: each 3-lane wave pops one guaranteed "
        "safeLane before placing at most 2 obstacles, ensuring an impossible 3-lane wall can never spawn."
    )
    add_code_block(doc, "Excerpt 4 — Non-linear speed & difficulty scaling (src/systems/ScoreManager.ts)", CODE_SPEED)
    add_fig(doc, DOCS / "difficulty_scaling.png", "Figure 3: Measured plots of forward speed scaling v(d) and obstacle category spawn shares as distance increases.", 6.5)

    h2("3.5 Camp Delivery System & AI Transparency")
    body(
        "Each camp animal maintains an active DeliveryOrder fulfilled from banked camp storage: Bunny (Bakery: berries & "
        "carrots), Nutty (Squirrel House: acorns), Prickle (Garden: mushrooms & flowers), and Honey (Picnic Area: honey "
        "& fruit). Completing an order deducts exact storage quantities, applies a building-tier reward multiplier "
        "(Lv0: 1.00×, Lv1: 1.15×, Lv2: 1.35×, Lv3: 1.60×), awards Gold and Camp Points, and generates a scaled follow-up "
        "order. Note on AI: this project does not implement A* pathfinding, behavior trees, or machine-learning agents. "
        "Animal NPCs use deterministic sinusoidal idle animation loops and rule-based order scaling, while the level "
        "spawner uses constrained weighted-random selection."
    )
    add_code_block(doc, "Excerpt 5 — Delivery validation & building-tier multiplier (src/camp/AnimalDeliverySystem.ts)", CODE_DELIVERY)

    # ---- SECTION 4 ----
    h1("4. Asset & Rendering Pipeline")
    body(
        "To eliminate external asset download failures and maintain a cohesive storybook aesthetic, every 3D character, "
        "collectible, obstacle, tree, lantern, and camp building is generated procedurally in TypeScript using Three.js "
        "primitives paired with HTML5 Canvas procedural textures (dirt trail with subtle 3-lane tracks and pebbles, "
        "wildflower meadow grass, checkered picnic blanket, and radial-gradient glowing firefly sprite)."
    )
    body(
        "Lighting uses a warm three-point daylight rig (HemisphereLight sky/ground bounce, shadow-casting DirectionalLight "
        "with 1024×1024 PCFSoftShadowMap, and subtle cool rim fill light), combined with ACESFilmicToneMapping (exposure "
        "1.08), SRGBColorSpace output, exponential distance fog (FogExp2), and a custom GLSL sky-gradient dome shader "
        "that seamlessly transitions between Whispering Woods, Amber Autumn Grove, and Moonlit Crystal Glade. Camp mode "
        "adds a flickering PointLight inside the central stone campfire."
    )
    body(
        "Character animation uses hierarchical THREE.Group pivot rigs (body, head, tail, arms, legs, explorer backpack) "
        "for Floof and all four unlockable animals. During gameplay, the explorer backpack visibly scales outward, shifts "
        "its rear fill-gauge bar from emerald to amber to coral-red, and reveals up to six peeking loot meshes as items "
        "accumulate. AudioManager synthesizes cozy C-major pentatonic background loops and 11 distinct SFX (jump, slide, "
        "lane switch, combo-pitched collect, crystal arpeggio, backpack full, three hit tiers, delivery fanfare, upgrade "
        "chime, click, and game over) purely via the Web Audio API."
    )
    add_fig(doc, SHOTS / "02_gameplay_active.png", "Figure 4: Active 3D runner scene showing Floof, three-lane trail markings, HUD hearts, backpack gauge, berries, acorns, bush, and fallen log.", 5.9)
    add_fig(doc, SHOTS / "03_gameplay_jump.png", "Figure 5: Mid-jump animation state showing parabolic arc, detached ground shadow scaling, and dust puff particles.", 5.9)
    add_fig(doc, SHOTS / "06_forest_camp.png", "Figure 6: Interactive 3D Forest Camp hub with campfire, Floof, Bunny (Bakery), Nutty (Squirrel House), Prickle (Garden plot), and Honey (Picnic plot).", 5.9)

    # ---- SECTION 5 ----
    h1("5. Testing, Debugging & Optimization")
    h2("5.1 Automated Unit & End-to-End Test Results")
    body(
        "Pure simulation logic was bundled via esbuild and verified with Node assertion tests (npm test). Live UI, "
        "WebGL2 rendering, keyboard controls, pause/resume, banking, camp tabs, and localStorage persistence were "
        "verified end-to-end in headless Google Chrome via Playwright (tests/e2e_verify.py). Production compilation "
        "(tsc --noEmit && vite build) completed in 2.40 s with zero errors and produced a 118.25 kB app bundle "
        "(33.85 kB gzip) plus a separately chunked 497.33 kB Three.js vendor chunk (124.94 kB gzip)."
    )
    add_styled_table(doc, ["ID", "Unit Test Case", "Result", "Observed Outcome"], UNIT_TEST_ROWS, font_size=8.1)
    add_styled_table(doc, ["ID", "End-to-End Check", "Result", "Observed Outcome"], E2E_ROWS, font_size=8.1)
    add_fig(doc, SHOTS / "04_pause_menu.png", "Figure 7: Pause overlay freezing simulation state over blurred live WebGL scene.", 5.3)
    add_fig(doc, SHOTS / "05_results_screen.png", "Figure 8: Run Results summary displaying distance, best score, gold earned, and safely banked items.", 5.3)

    h2("5.2 Real Technical Issues Encountered & Resolved")
    body(
        "Issue 1 — Relative Module Import Errors on First Build: Initial TypeScript compilation reported TS2307 errors "
        "in AnimalDeliverySystem.ts and LevelGenerator.ts where sibling imports referenced ./BackpackSystem instead of "
        "../systems/BackpackSystem. Updating the relative paths resolved all five errors immediately, and UIManager was "
        "refactored to read bestDistance from ScoreManager instead of accessing localStorage directly."
    )
    body(
        "Issue 2 — Console 404s, Square Particles & Camp Visual Framing: The first Playwright E2E run logged two HTTP "
        "404 console errors (missing favicon), revealed default square THREE.PointsMaterial sprites for fireflies, "
        "showed the Squirrel House trunk clipping the bottom edge of its glowing circular doorway, and framed Honey the "
        "Bear behind the camp UI drawer. Adding an inline SVG data-URI favicon eliminated all console errors (0 errors, "
        "0 warnings); generating a radial-gradient canvas texture softened floating motes; lowering the Squirrel House "
        "trunk from 3.6 m to 2.75 m fixed doorway clipping; and pulling the camp camera to (3.2, 9.2, 16.4) framed all "
        "five characters clearly above a sleeker drawer."
    )
    body(
        "Issue 3 — Redundant GPU Geometry Allocations: Live renderer.info inspection during the first E2E pass exposed "
        "402 geometries on the Main Menu, 541 during gameplay, and 813 in the Forest Camp because AssetFactory shared "
        "materials but instantiated fresh BufferGeometry objects for every tree and lantern. Introducing a shared "
        "AssetFactory.getGeo() cache cut live geometries by 50.9%–75.4% across all three scenes."
    )

    h2("5.3 Performance Measurements (Before vs. After Optimization)")
    body(
        "Measurement Disclosure: Automated browser tests ran inside a remote Linux VM without a hardware GPU, using "
        "headless Google Chrome with ANGLE SwiftShader (CPU software WebGL2 rasterizer). Absolute frame times therefore "
        "reflect CPU rasterization overhead (~217–254 ms/frame, or ~3.9–4.6 FPS under SwiftShader) rather than expected "
        "desktop/mobile GPU performance. Hardware GPU profiling was unavailable in this environment; all relative "
        "optimization metrics below come directly from Three.js renderer.info and Chrome performance.memory."
    )
    add_styled_table(
        doc,
        ["Scene", "Geo (Before)", "Geo (After)", "Heap (Before)", "Heap (After)", "Frame (Before)", "Frame (After)"],
        PERF_COMPARE_ROWS,
        font_size=7.9,
    )
    add_fig(doc, DOCS / "performance_chart.png", "Figure 9: Measured GPU geometry count and SwiftShader CPU frame time before and after AssetFactory geometry caching.", 6.5)

    # ---- SECTION 6 ----
    h1("6. Conclusion & Future Work")
    body(
        "FLOOF: Forest Adventure delivers a complete, playable, visually cohesive 3D endless runner and forest camp "
        "management experience built with strict TypeScript architecture and zero external binary dependencies. All 14 "
        "required modules, 3 obstacle categories, 5 primary + 3 delivery bonus resources, 4 backpack tiers, 4 animal "
        "characters with active delivery orders, 4 upgradable camp buildings, 3 unlockable environments, procedural "
        "audio, and versioned localStorage persistence are fully implemented and verified with zero console errors."
    )
    body(
        "Limitations observed during verification include software-rasterized profiling (SwiftShader rather than a "
        "physical GPU/mobile device), procedural box/sphere stylization rather than sculpted glTF rigs, and the absence "
        "of cloud-synced saves. Natural next engineering steps include: (1) migrating trees and lanterns to "
        "THREE.InstancedMesh to reduce draw calls from ~350–495 below 80; (2) authoring rigged glTF meshes with blended "
        "skeletal animations and baking ambient occlusion; (3) benchmarking on mid-range mobile devices targeting locked "
        "60 FPS; (4) adding a daily woodland challenge system and interactive touch-tap raycasting directly onto camp "
        "animals in 3D space; and (5) extending test coverage with deterministic collision replay tests."
    )

    out_docx = DOCS / "FLOOF_Engineering_Report.docx"
    doc.save(str(out_docx))
    print(f"Generated {out_docx}")


# ============================================================
# 2. BUILD MATCHING PDF REPORT VIA PLAYWRIGHT HTML -> PDF
# ============================================================
def img_data_uri(path: Path) -> str:
    b64 = base64.b64encode(path.read_bytes()).decode("ascii")
    return f"data:image/png;base64,{b64}"

def html_table(headers, rows):
    ths = "".join(f"<th>{html.escape(str(h))}</th>" for h in headers)
    trs = []
    for row in rows:
        tds = []
        for val in row:
            cls = ' class="pass"' if val == "PASS" else ""
            tds.append(f"<td{cls}>{html.escape(str(val))}</td>")
        trs.append(f"<tr>{''.join(tds)}</tr>")
    return f"<table><thead><tr>{ths}</tr></thead><tbody>{''.join(trs)}</tbody></table>"

def build_pdf():
    page_html = f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>{html.escape(TITLE)}</title>
<style>
  @page {{
    size: A4;
    margin: 16mm 14mm 16mm 14mm;
    @top-right {{
      content: "FLOOF: Forest Adventure — Software Engineering Report";
      font-family: Arial, sans-serif;
      font-size: 8pt;
      color: #786452;
    }}
    @bottom-center {{
      content: "Page " counter(page) " of " counter(pages);
      font-family: Arial, sans-serif;
      font-size: 8pt;
      color: #786452;
    }}
  }}
  @page :first {{
    @top-right {{ content: ""; }}
  }}
  body {{
    font-family: 'Segoe UI', Arial, sans-serif;
    color: #2c1d11;
    font-size: 9.6pt;
    line-height: 1.46;
    margin: 0;
  }}
  .cover {{
    page-break-after: always;
    text-align: center;
    padding-top: 26mm;
  }}
  .cover-badge {{
    font-size: 9.5pt;
    font-weight: 700;
    letter-spacing: 0.1em;
    color: #3d7d44;
    margin-bottom: 10px;
  }}
  .cover h1 {{
    font-size: 32pt;
    margin: 6px 0 4px 0;
    color: #472d1c;
    border: none;
  }}
  .cover-sub {{
    font-size: 13pt;
    font-weight: 700;
    color: #c4761c;
    margin-bottom: 22px;
  }}
  .cover img {{
    width: 92%;
    border-radius: 10px;
    border: 2px solid #d7c7ad;
    margin-bottom: 20px;
  }}
  h1 {{
    font-size: 15.5pt;
    color: #2c5e31;
    border-bottom: 2.5px solid #3d7d44;
    padding-bottom: 4px;
    margin: 18px 0 9px 0;
    page-break-after: avoid;
  }}
  h2 {{
    font-size: 11.2pt;
    color: #6e472b;
    margin: 12px 0 5px 0;
    page-break-after: avoid;
  }}
  p {{
    margin: 0 0 8px 0;
    text-align: justify;
  }}
  table {{
    width: 100%;
    border-collapse: collapse;
    margin: 8px 0 12px 0;
    font-size: 7.9pt;
    page-break-inside: avoid;
  }}
  th {{
    background: #3d7d44;
    color: #fffaf0;
    text-align: left;
    padding: 5px 6px;
    font-weight: 700;
  }}
  td {{
    padding: 4.5px 6px;
    border-bottom: 1px solid #e0d5c3;
    vertical-align: top;
  }}
  tbody tr:nth-child(even) {{ background: #fbf8f1; }}
  td.pass {{ color: #2c7534; font-weight: 700; }}
  .code-title {{
    font-size: 8.5pt;
    font-weight: 700;
    color: #3d7d44;
    margin: 8px 0 3px 0;
    page-break-after: avoid;
  }}
  pre {{
    background: #f3efe6;
    border-left: 4px solid #3d7d44;
    border-top: 1px solid #ddd3c2;
    border-right: 1px solid #ddd3c2;
    border-bottom: 1px solid #ddd3c2;
    padding: 8px 10px;
    font-family: 'Consolas', 'Courier New', monospace;
    font-size: 7.2pt;
    line-height: 1.32;
    white-space: pre-wrap;
    margin: 0 0 10px 0;
    page-break-inside: avoid;
  }}
  figure {{
    margin: 10px 0 12px 0;
    text-align: center;
    page-break-inside: avoid;
  }}
  figure img {{
    max-width: 100%;
    border: 1px solid #d7c7ad;
    border-radius: 6px;
  }}
  figcaption {{
    font-size: 8pt;
    color: #665242;
    font-style: italic;
    margin-top: 4px;
  }}
  .two-col {{
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
    page-break-inside: avoid;
  }}
  .callout {{
    background: #fdf6e7;
    border-left: 4px solid #c97a12;
    padding: 7px 10px;
    font-size: 8.6pt;
    margin: 8px 0 10px 0;
    page-break-inside: avoid;
  }}
</style>
</head>
<body>
  <div class="cover">
    <div class="cover-badge">UNIVERSITY SOFTWARE ENGINEERING PROJECT REPORT</div>
    <h1>FLOOF: FOREST ADVENTURE</h1>
    <div class="cover-sub">GAME DEVELOPMENT AND SOFTWARE ENGINEERING REPORT</div>
    <img src="{img_data_uri(SHOTS / '01_main_menu.png')}" alt="FLOOF Main Menu" />
    {html_table(["Project Attribute", "Specification"], [
        ("Genre", "3D Casual Endless Runner & Forest Camp Management"),
        ("Target Platform", "Desktop & Mobile Web Browsers (WebGL2, Keyboard & Touch)"),
        ("Core Technologies", "Three.js 0.172.0, TypeScript 5.9.3, Vite 6.4.6, Web Audio API"),
        ("Persistence", "Client-side localStorage JSON Schema (v1)"),
        ("Report Date", "December 28, 2026"),
        ("Verification Status", "Build Passing • 8/8 Unit Tests • 9/9 E2E Checks (0 Errors)"),
    ])}
  </div>

  <h1>1. Executive Summary &amp; Tech Stack</h1>
  <p>FLOOF: Forest Adventure is a real-time 3D endless runner paired with a cozy forest camp management loop, featuring a baby red panda named Floof. Designed for short, replayable casual sessions on both desktop and mobile browsers, the game combines three-lane dodging, jumping, and sliding with backpack capacity management, tiered hazard penalties, resource delivery quests for four woodland animal characters, and persistent camp upgrades.</p>
  <p>The core loop integrates five stages: (1) Launch a run in Whispering Woods or an unlocked biome (Amber Autumn Grove or Moonlit Crystal Glade); (2) Collect forest resources while avoiding LIGHT, MEDIUM, and HEAVY hazards; (3) Respect upgradeable backpack limits (30 / 50 / 75 / 110 items); (4) Bank surviving items and earn gold at run end; and (5) Return to the interactive 3D Forest Camp to fulfill orders for Bunny (Bakery), Nutty (Squirrel House), Prickle (Garden), and Honey (Picnic Area), unlocking building tiers, larger packs, playable animals, and new biomes.</p>
  <h2>1.1 Technology Stack Selection</h2>
  <p>Environment inspection confirmed Unity was not installed on the target Linux VM, while Node.js 22.23.5, npm 12.2.2, Git, and Chromium with WebGL2 were available. Three.js with TypeScript and Vite was selected for a maintainable, real-time 3D browser application with zero external asset dependencies. No claim is made regarding Unity or C# usage.</p>
  {html_table(["Layer", "Technology", "Version", "Role in Project"], TECH_STACK_ROWS)}

  <h1>2. System Architecture &amp; Design Patterns</h1>
  <p>The codebase applies strict separation of concerns across core orchestration (<code>src/core/</code>), simulation systems (<code>src/systems/</code>), dynamic level generation (<code>src/world/</code>), camp progression (<code>src/camp/</code>), procedural 3D factories (<code>src/entities/</code>), and UI (<code>src/ui/</code>). All 14 required modules are implemented as independent TypeScript classes.</p>
  {html_table(["Module", "Path", "Pattern", "Primary Responsibility"], MODULE_ROWS)}
  <figure><img src="{img_data_uri(DOCS / 'uml_class_diagram.png')}" /><figcaption>Figure 1: UML class architecture diagram showing all 14 modules, EventBus pub/sub, ObjectPool&lt;T&gt;, and 3D factories.</figcaption></figure>
  <figure><img src="{img_data_uri(DOCS / 'gameplay_flowchart.png')}" /><figcaption>Figure 2: End-to-end gameplay loop flowchart covering state transitions, obstacle categories, banking, and camp upgrades.</figcaption></figure>
  <h2>2.1 Implemented Design Patterns</h2>
  {html_table(["Pattern", "Where Applied", "Engineering Rationale"], PATTERN_ROWS)}
  <div class="code-title">Excerpt 1 — Generic ObjectPool with live instrumentation (src/core/ObjectPool.ts)</div>
  <pre>{html.escape(CODE_POOL)}</pre>

  <h1>3. Core Mechanics &amp; Algorithms</h1>
  <h2>3.1 Three-Lane Movement, Jump &amp; Slide Physics</h2>
  <p>Floof remains anchored near Z = 0 while corridor segments scroll toward the player along +Z to eliminate floating-point drift on long runs. Lanes occupy fixed positions X ∈ {{-2.8, 0, +2.8}} m with smooth exponential interpolation (gain 14.5). Jumping applies impulse v₀ = 12.6 m/s (+6% for Bunny) under gravity g = 32.0 m/s², yielding apex height h = v₀² / (2g) ≈ 2.48 m and airtime ≈ 0.79 s—clearing the tallest jumpable rock (1.55 m). Sliding lasts 0.68 s and lowers collider height from 1.50 m to 0.72 m to pass beneath overhead Thorny Branches (minY = 0.92 m). A 0.16 s jump buffer preserves crisp input timing.</p>
  <h2>3.2 Obstacle Categories &amp; Single-Processing Collisions</h2>
  <p>Collisions evaluate axis-aligned bounding boxes (AABB) with a forgiving 0.86× obstacle margin. A per-instance <code>hitProcessed</code> boolean combined with HealthSystem's 1.15 s invulnerability window (0.45 s grace for LIGHT hits) prevents duplicate damage across consecutive frames.</p>
  {html_table(["Category", "Obstacle Types", "HP Loss", "Backpack Loss", "Avoidance"], OBSTACLE_ROWS)}
  <div class="code-title">Excerpt 2 — Single-processing AABB collision check (src/systems/ObstacleManager.ts)</div>
  <pre>{html.escape(CODE_COLLISION)}</pre>

  <h2>3.3 Collectibles, Backpack Capacity &amp; Loss Formulas</h2>
  <p>All five primary resources (Red Berries, Acorns, Mushrooms, Honey Jars, Rare Crystals) plus three delivery bonus resources (Carrots, Wild Flowers, Forest Fruit) spawn along trails and jump arcs. Capacities scale strictly across four levels (30 / 50 / 75 / 110). Once full, further pickups return 0 and emit <code>backpack:full</code>. LIGHT and MEDIUM hits remove uniform-random integers in [3, 5] and [10, 15], while HEAVY hits remove <code>ceil(N × 0.30)</code> items.</p>
  <div class="code-title">Excerpt 3 — Percentage loss calculation for HEAVY hits (src/systems/BackpackSystem.ts)</div>
  <pre>{html.escape(CODE_BACKPACK)}</pre>

  <h2>3.4 Speed Scaling, Difficulty Curve &amp; Solvability</h2>
  <p>Forward speed rises monotonically from 13.5 m/s to 30.0 m/s over 850 m via a saturating square-root curve: <code>v(d) = 13.5 + 16.5 · sqrt(clamp(d/850, 0, 1))</code>. Difficulty scalar <code>δ(d) = clamp(d/900, 0, 1)</code> tightens wave spacing (22 m → 13.5 m) and shifts hazard weights. Every 3-lane wave pops one guaranteed <code>safeLane</code> first, mathematically preventing impossible 3-lane walls.</p>
  <div class="code-title">Excerpt 4 — Non-linear speed &amp; difficulty scaling (src/systems/ScoreManager.ts)</div>
  <pre>{html.escape(CODE_SPEED)}</pre>
  <figure><img src="{img_data_uri(DOCS / 'difficulty_scaling.png')}" /><figcaption>Figure 3: Forward speed scaling curve v(d) and obstacle category spawn shares across 0–1000 m.</figcaption></figure>

  <h2>3.5 Animal Deliveries &amp; AI Disclosure</h2>
  <p>Bunny (Bakery), Nutty (Squirrel House), Prickle (Garden), and Honey (Picnic Area) validate camp storage against active orders, apply building-tier multipliers (Lv0: 1.00×, Lv1: 1.15×, Lv2: 1.35×, Lv3: 1.60×), award Gold and Camp Points, and issue scaled follow-up orders. <strong>AI Disclosure:</strong> No A* pathfinding, behavior trees, or ML models are used. NPCs run deterministic sinusoidal idle animations and rule-based order scaling; wave spawning uses constrained weighted randomness.</p>
  <div class="code-title">Excerpt 5 — Delivery validation &amp; building multiplier (src/camp/AnimalDeliverySystem.ts)</div>
  <pre>{html.escape(CODE_DELIVERY)}</pre>

  <h1>4. Asset &amp; Rendering Pipeline</h1>
  <p>All 3D characters, collectibles, obstacles, trees, lanterns, and tiered camp buildings are generated procedurally in TypeScript with HTML5 Canvas textures (dirt trail with lane guides and pebbles, wildflower grass, checkered picnic blanket, and radial-gradient glowing firefly sprite). Lighting pairs a HemisphereLight with a shadow-casting DirectionalLight (1024×1024 PCFSoftShadowMap), cool rim fill light, ACESFilmicToneMapping (exposure 1.08), exponential fog (FogExp2), and a custom GLSL sky-gradient dome shader supporting all three unlockable biomes.</p>
  <p>Hierarchical pivot rigs drive run, jump, slide, hurt, death, and camp-idle animations. Floof's explorer backpack visibly inflates, updates its rear emerald→amber→coral fill bar, and reveals peeking collected loot meshes as capacity fills. AudioManager synthesizes pentatonic BGM and 11 distinct SFX natively through the Web Audio API.</p>
  <div class="two-col">
    <figure><img src="{img_data_uri(SHOTS / '02_gameplay_active.png')}" /><figcaption>Figure 4: Active gameplay HUD, 3-lane track &amp; collectibles.</figcaption></figure>
    <figure><img src="{img_data_uri(SHOTS / '03_gameplay_jump.png')}" /><figcaption>Figure 5: Mid-jump arc with shadow scaling &amp; dust burst.</figcaption></figure>
  </div>
  <figure><img src="{img_data_uri(SHOTS / '06_forest_camp.png')}" /><figcaption>Figure 6: Interactive 3D Forest Camp clearing with campfire, Floof, Bunny, Nutty, Prickle, Honey, and Delivery UI.</figcaption></figure>

  <h1>5. Testing, Debugging &amp; Optimization</h1>
  <h2>5.1 Automated Unit &amp; End-to-End Verification</h2>
  <p>Simulation tests run headless via esbuild + Node assertions (<code>npm test</code>), while full browser E2E checks run against the built Vite production bundle in headless Google Chrome via Playwright. Production build (<code>tsc --noEmit &amp;&amp; vite build</code>) completed in 2.40 s with zero errors (app chunk 118.25 kB / 33.85 kB gzip; Three.js chunk 497.33 kB / 124.94 kB gzip).</p>
  {html_table(["ID", "Unit Test Case", "Result", "Observed Outcome"], UNIT_TEST_ROWS)}
  {html_table(["ID", "End-to-End Check", "Result", "Observed Outcome"], E2E_ROWS)}
  <div class="two-col">
    <figure><img src="{img_data_uri(SHOTS / '04_pause_menu.png')}" /><figcaption>Figure 7: Pause overlay over blurred live WebGL scene.</figcaption></figure>
    <figure><img src="{img_data_uri(SHOTS / '05_results_screen.png')}" /><figcaption>Figure 8: Run Results screen showing banked loot &amp; gold.</figcaption></figure>
  </div>

  <h2>5.2 Genuine Debugging Issues &amp; Resolutions</h2>
  <p><strong>1. Relative Import Path Errors:</strong> Initial compilation threw TS2307 errors in <code>AnimalDeliverySystem.ts</code> and <code>LevelGenerator.ts</code> (using <code>./</code> instead of <code>../systems/</code>). Fixing the paths cleared all build errors; <code>UIManager</code> was also refactored to query <code>ScoreManager</code> instead of parsing <code>localStorage</code> directly.</p>
  <p><strong>2. Console 404s, Square Fireflies &amp; Camp Clipping:</strong> First E2E verification logged two HTTP 404 errors (missing favicon), rendered square firefly particles, showed Squirrel House's trunk clipping its circular doorway, and positioned Honey behind the camp drawer. An inline SVG favicon cleared all console errors (0 errors, 0 warnings); a radial canvas sprite softened motes; lowering Squirrel House's trunk from 3.6 m to 2.75 m removed clipping; and adjusting the camp camera to (3.2, 9.2, 16.4) cleanly framed all five characters.</p>
  <p><strong>3. Redundant Geometry Allocations:</strong> First profiling revealed 402 / 541 / 813 live GPU geometries because <code>AssetFactory</code> cached materials but recreated <code>BufferGeometry</code> per tree and lantern. Adding <code>AssetFactory.getGeo()</code> caching reduced live geometries by 50.9%–75.4%.</p>

  <h2>5.3 Performance Measurements (Before vs. After)</h2>
  <div class="callout"><strong>Measurement Environment Disclosure:</strong> Headless Google Chrome ran on a remote Linux VM without a hardware GPU using ANGLE SwiftShader (CPU software WebGL2 rasterizer). Absolute frame times reflect software rasterization overhead (~217–254 ms/frame, 3.9–4.6 FPS) rather than hardware GPU performance. Relative reductions in live WebGL geometries, JS heap, and frame time are genuine measurements from <code>renderer.info</code> and <code>performance.memory</code>.</div>
  {html_table(["Scene", "Geo (Before)", "Geo (After)", "Heap (Before)", "Heap (After)", "Frame (Before)", "Frame (After)"], PERF_COMPARE_ROWS)}
  <figure><img src="{img_data_uri(DOCS / 'performance_chart.png')}" /><figcaption>Figure 9: Measured GPU geometry count and SwiftShader CPU frame time before vs. after geometry caching.</figcaption></figure>

  <h1>6. Conclusion &amp; Future Work</h1>
  <p>FLOOF: Forest Adventure delivers a complete, tested, visually polished 3D endless runner and forest camp management game with strict TypeScript modularity and zero external binary asset failures. All 14 requested systems, 3 hazard tiers, 5 primary + 3 camp-delivery resources, 4 backpack capacities, 4 camp animals with delivery quests, 4 tiered buildings, 3 unlockable biomes, procedural audio, and persistent saves work end-to-end with zero console errors.</p>
  <p>Current limitations include software-only profiling in the remote VM, primitive-based procedural models rather than sculpted glTF rigs, and local-only storage. Future work includes: (1) converting trees and lanterns to <code>THREE.InstancedMesh</code> to reduce draw calls below 80; (2) authoring rigged glTF animal models with blended animations; (3) profiling on physical mobile hardware at locked 60 FPS; (4) adding raycasted direct 3D clicks on camp NPCs and daily woodland quests; and (5) expanding automated collision replay tests.</p>
</body>
</html>"""
    tmp_html = DOCS / "_report_render.html"
    tmp_html.write_text(page_html, encoding="utf-8")
    out_pdf = DOCS / "FLOOF_Engineering_Report.pdf"
    with sync_playwright() as p:
        b = p.chromium.launch(headless=True, executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        page = b.new_page()
        page.goto(f"file://{tmp_html}", wait_until="load")
        page.pdf(
            path=str(out_pdf),
            format="A4",
            print_background=True,
            display_header_footer=True,
            header_template="<div></div>",
            footer_template='<div style="width:100%;font-size:8px;color:#786452;text-align:center;font-family:Arial,sans-serif;">FLOOF: Forest Adventure — Page <span class="pageNumber"></span> / <span class="totalPages"></span></div>',
            margin={"top": "14mm", "bottom": "14mm", "left": "13mm", "right": "13mm"},
        )
        b.close()
    tmp_html.unlink(missing_ok=True)
    print(f"Generated {out_pdf}")


if __name__ == "__main__":
    build_docx()
    build_pdf()
