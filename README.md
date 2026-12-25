# Pinecrest Plow

> **A cozy 3D isometric snow-plowing game set in a starry alpine village.**

Drive a classic red municipal snowplow through the snow-blanketed streets of Pinecrest under a starry winter sky. Carve glowing cobblestone lanes out of fresh powder, chain spacebar power-drifts into high-multiplier coin combos, smash through packed snowdrifts before dawn, and upgrade your truck live outside the Pinecrest Garage.

---

## Features

- **True 3D Isometric Starry Village**: Built with Three.js using a smoothly damped orthographic camera, `ACESFilmicToneMapping`, `RoomEnvironment` PBR reflections, cool moonlight directional shadows, warm glowing cabin windows, wrought-iron streetlamps, animated town snowmen, instanced snow-laden conifers, and rising chimney smoke.
- **Real-Time Plowable Snow & Packed Drifts**: Sweeping your angled curved steel moldboard clears a continuous snow layer off the cobblestone road network while pushing subtle snow berms along the blade edge and tracking exact road-cleared percentages. Multi-lobe 3D packed snowdrifts resist slow driving until you ram them with Turbo or melt straight through with the Heated Blade.
- **Tactile Driving & Drift Combos**: Arcade forward/lateral slip physics let you whip the truck sideways around Clock Tower Square, chaining corner drifts (`x2` up to `x8`) within a generous grace window to bank bonus coins.
- **Pinecrest Garage Upgrades (Live 3D Preview)**:
  - **Wide Steel Blade**: Visibly widens the curved steel moldboard and plow clearing swath.
  - **Heated Blade Edge**: Mounts a glowing ember heating bar that cuts through heavy snowdrifts with warm steam puffs.
  - **Turbo Boost Engine**: Upgrades top speed, turbo fuel tank, recharge speed, and twin chrome exhaust stacks.
  - **Studded Drift Tires**: Sharpens drift handling and unlocks higher Drift Combo multipliers.
  - **Playful Air Horn**: Unlocks selectable village horn tunes (**Brass Two-Tone**, **Alpine Chime**, **Sleigh Fanfare**) and boosts coin rewards on plowed snow.
- **100% Procedural Web Audio Synthesizer**: Real-time chugging engine purr, dynamic snow-scraping swoosh, drift crunch, ascending pentatonic winter glockenspiel combo chimes, drift-smash thumps, shop bells, and playful honks—zero external audio files.
- **Persistent Winter Career**: Progress, coins, upgrades, and shift records are automatically saved in `localStorage`.

---

## Controls

| Key | Action |
| --- | --- |
| `W / A / S / D` or `Arrow Keys` | Drive, brake/reverse, and steer |
| `Space` | Hold while turning to **Power-Drift** and charge Drift Combos |
| `Shift` | Hold to engage **Turbo Boost** |
| `H` | Honk your **Air Horn** (wobbles nearby snowmen!) |
| `Z` | Toggle Isometric Camera Zoom (**Close** / **Wide**) |
| `M` | Mute / Unmute Audio |
| `Esc` | Pause / Resume Shift |
| `Enter` / `Space` (Title Screen) | Start Night Shift |

---

## Local Setup & Run Instructions

### Prerequisites

- **Node.js** `v18+` (recommended `v20+`)
- **npm** `v9+`

### 1. Install Dependencies

```bash
npm install
```

### 2. Start the Development Server

```bash
npm run dev
```

Open your browser to `http://localhost:3000` (or the local URL printed by Vite).

### 3. Type-Check & Build for Production

```bash
npm run lint
npm run build
```

Preview the compiled production bundle locally:

```bash
npm run preview
```

---

## Tech Stack

- **React 19** + **TypeScript** + **Vite**
- **Three.js** (100% procedural PBR geometry, CanvasTexture snow grid, pooled `InstancedMesh` particles & foliage, `RoomEnvironment` IBL)
- **Tailwind CSS v4**
- **Web Audio API** (zero-dependency procedural sound engine)
- **Lucide React** icons & custom inline SVG emblem/favicon
