# FLOOF: Forest Adventure

A colorful real-time 3D endless runner and forest camp management game featuring **Floof the baby red panda**, built with **Three.js**, **TypeScript**, and **Vite**.

## Features

- **3D Endless Runner Gameplay**: Three-lane woodland trails with smooth lane switching, jump buffering, fast-fall slide, dynamic speed ramp (`13.5` → `30.0 m/s`), and guaranteed-solvable obstacle waves.
- **Obstacle Categories & Health System** (starts at **3 HP** with `1.15s` invulnerability frames and single-hit collision guards):
  - **LIGHT** (`Small Mushroom`, `Forest Bush`, `Small Rock`): removes `3–5` collected items.
  - **MEDIUM** (`Fallen Log`, `Large Rock`, `Thorny Branch` — slide underneath!): removes `1 HP` and `10–15` collected items.
  - **HEAVY** (`Rolling Boulder`, `Deep Hole`, `Thorn Trap`): removes `2 HP` and `30%` of backpack contents.
- **Collectibles & Upgradeable Backpack**:
  - Core resources: Red Berries, Acorns, Mushrooms, Honey Jars, Rare Crystals.
  - Camp delivery bonus resources: Carrots, Wild Flowers, Forest Fruit.
  - Dynamic 3D backpack visibly inflates, updates its rear gauge bar, and reveals peeking loot as capacity fills.
  - Upgradeable capacities: **Lv1: 30** → **Lv2: 50** → **Lv3: 75** → **Lv4: 110**.
- **Interactive 3D Forest Camp**:
  - **Bunny** (near the Woodland Bakery) — requests Berries & Carrots.
  - **Nutty the Squirrel** (near the Squirrel House) — requests Acorns.
  - **Prickle the Hedgehog** (near the Mushroom Garden) — requests Mushrooms & Flowers.
  - **Honey the Bear** (near the Sunny Picnic Area) — requests Honey & Fruit.
  - Earn **Gold** and **Camp Points** to unlock/upgrade buildings (Lv0→Lv3 with reward multipliers), expand your backpack, unlock playable animals (`Floof`, `Bunny`, `Nutty`, `Prickle`, `Honey`), and unlock new biomes (`Whispering Woods`, `Amber Autumn Grove`, `Moonlit Crystal Glade`).
- **Procedural Audio**: Web Audio API pentatonic background music and 11 synthesized SFX with persistent mute toggle.
- **Persistence**: Versioned `localStorage` save system (`floof_forest_adventure_v1`) with corruption recovery.

## Controls

| Action | Desktop Keyboard | Mobile / Touch |
| --- | --- | --- |
| Move Left | `A` or `←` | Swipe Left or Tap `◀` |
| Move Right | `D` or `→` | Swipe Right or Tap `▶` |
| Jump | `Space`, `W`, or `↑` | Swipe Up or Tap `▲` |
| Slide | `S`, `↓`, or `Shift` | Swipe Down or Tap `▼` |
| Pause / Resume | `P` or `Escape` | Tap Pause button |

## Tech Stack (Actual Versions)

- **Three.js**: `0.172.0` (WebGL2)
- **TypeScript**: `5.9.3` (strict mode)
- **Vite**: `6.4.6`
- **Node.js / npm**: `22.23.5` / `12.2.2`
- **UI**: HTML5 & Vanilla CSS3
- **Audio**: Web Audio API (procedural)
- **Tests**: Node assertions bundled via `esbuild` + Playwright `1.65.2` (Chrome E2E)

*(Unity was not available in the development environment, so Three.js + TypeScript was chosen as the real-time 3D web stack.)*

## Installation & Running

```bash
# 1. Install dependencies
npm install

# 2. Start local development server
npm run dev
# Opens on http://localhost:5173

# 3. Type-check and build production bundle
npm run build

# 4. Preview production build locally
npm run preview
# Opens on http://localhost:4173

# 5. Run headless unit test suite
npm test

# 6. Run Playwright E2E checks & screenshot capture (requires Python + Playwright + Chrome)
python3 tests/e2e_verify.py
```

## Project Structure

```text
floof-forest-adventure/
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
├── src/
│   ├── main.ts
│   ├── styles.css
│   ├── core/
│   │   ├── EventBus.ts            # Strongly-typed Observer bus
│   │   ├── GameManager.ts         # Singleton orchestrator & GameState FSM
│   │   ├── ObjectPool.ts          # Generic pool with reuse instrumentation
│   │   ├── SceneManager.ts        # Three.js renderer, sky shader, shadows, particles
│   │   └── types.ts               # Shared enums, interfaces & balance tables
│   ├── systems/
│   │   ├── AudioManager.ts        # Procedural Web Audio BGM & SFX
│   │   ├── BackpackSystem.ts      # Capacity limits, loss math & banking
│   │   ├── CollectibleManager.ts  # Object-pooled resource spawning & pickup
│   │   ├── HealthSystem.ts        # 3 HP & invulnerability cooldowns
│   │   ├── InputManager.ts        # Keyboard & touch swipe controller
│   │   ├── ObstacleManager.ts     # Object-pooled hazards & AABB single-hit guard
│   │   ├── PlayerController.ts    # PlayerState FSM, physics & animation rig
│   │   ├── SaveSystem.ts          # Versioned localStorage persistence
│   │   └── ScoreManager.ts        # Distance, √-ramp speed, combos & gold math
│   ├── world/
│   │   └── LevelGenerator.ts      # Recycled 3D corridor & solvable wave spawner
│   ├── camp/
│   │   ├── AnimalDeliverySystem.ts # 4 animal order tracks & reward multipliers
│   │   └── CampManager.ts         # 3D campfire camp, buildings & economy
│   ├── entities/
│   │   ├── AssetFactory.ts        # Cached geometries/materials/textures & meshes
│   │   └── CharacterFactory.ts    # Floof & 4 woodland animal rigs + backpack
│   └── ui/
│       └── UIManager.ts           # Menu, HUD, Pause, Results & 6-tab Camp UI
├── tests/
│   ├── core-systems.ts            # Unit test suite (8/8 passing)
│   └── e2e_verify.py              # Playwright E2E + screenshot & perf sampler
└── docs/
    ├── FLOOF_Engineering_Report.docx
    ├── FLOOF_Engineering_Report.pdf
    ├── uml_class_diagram.svg / .png
    ├── gameplay_flowchart.svg / .png
    ├── difficulty_scaling.png
    ├── performance_chart.png
    ├── metrics.json
    └── screenshots/               # Actual running game captures
```

## Engineering Deliverables

- **Playable Game**: `npm run dev` or built static bundle in `dist/`
- **Editable Report (DOCX)**: `docs/FLOOF_Engineering_Report.docx`
- **Formatted Report (PDF)**: `docs/FLOOF_Engineering_Report.pdf`
- **UML Class Diagram**: `docs/uml_class_diagram.png` & `.svg`
- **Gameplay Flowchart**: `docs/gameplay_flowchart.png` & `.svg`
- **Screenshots**: `docs/screenshots/`
