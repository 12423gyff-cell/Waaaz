# Voxel Fury: Survival FPS

A True First-Person 3D Voxel Open-World Survival FPS powered by **Three.js / WebGL2**, **Greedy Meshing**, **Procedural PBR Micro-Wear Materials**, **Combat Fury Hit Timing**, **Menace Gauge AI Director**, **Killbox Base Defense**, and the **OVERWATCH Gemini & Workspace Command Center**.

## Core Gameplay Systems

- **1:1 Realistic Voxel Engine**: `16×48×16` chunks meshed via Greedy Meshing with procedural micro-wear albedo, bump, and roughness PBR textures, `ACESFilmicToneMapping`, `RoomEnvironment` IBL, 20-minute day/night cycle, and horizon-matched exponential fog.
- **5 Biomes & 6 POIs**: `pinewood`, `ruined_urban`, `scorched_badlands`, `blighted_mire`, and `frostpeak_tundra` generated from deterministic Temperature & Humidity maps, populated with Gas Station, Police Outpost, Quarry Mine, Quarantine Clinic, Subterranean Bunker, and Supply Drop landmarks.
- **True First-Person Manny & Combat Fury**: Full 3D composite weapon viewmodels (5 melee weapons, 5 firearms), Anticipation -> Active -> Recovery hit timing, Combo Buffering (`180ms` / `260ms`), Perfect Parry (`150ms` / `210ms`), Dodge i-frames (`200ms` / `280ms`), Hitstop (`30–75ms`), Posture Stagger & Finishers, and a 3-branch × 4-tier Skill Tree (up to Level 30).
- **AI Director, Menace Gauge & Killbox Traps**: 4-state AI Director (`BuildUp`, `Peak`, `PeakFade`, `Relax`), Blood Moon every 5th wave (`W % 5 === 0`), Token Slot attack coordinator, Base Heat tracking, 6 composite 3D zombie archetypes (`walker`, `sprinter`, `spitter`, `breaker`, `stalker`, `apex_colossus`), and all 8 craftable/deployable Killbox Traps.
- **OVERWATCH Command Center**:
  - **Genie 4 Playable Worlds** (`models/genie-4` WebRTC with server-minted ephemeral tokens & WASD/Arrow movement + mid-session steering).
  - **Live Voice (`gemini-4-live`) & Gemini TTS** (`gemini-3.8-flash-lite-tts` / `gemini-3.8-flash-tts` unary WAV).
  - **Media Studio**: Image Generation & Editing (`gemini-3-pro-image` / `gemini-nano-banana-2.1`, 1K/2K/4K, 8 aspect ratios) and Photo-to-Video Animation (`gemini-omni-1.2-flash`, 16:9 & 9:16).
  - **Docs, Grounded Search & Semantic Match**: Document analysis (`.pdf`, `.docx`, `.xlsx`, `.pptx`), Google Search Grounding (`gemini-4-hydrogen`), and Multimodal Embedding Match (`gemini-embedding-2`).
  - **Google Tasks Integration**: OAuth sign-in and confirmed survival mission board synchronization.

## Controls

| Input | Action |
| --- | --- |
| `W A S D` / Touch Pad | Move & Auto-Vault/Mantle |
| `Shift` / `Ctrl` / `Space` | Sprint / Crouch-Slide / Jump |
| `LMB` | Melee Combo / Fire Firearm / Mine Voxel |
| `RMB` / `V` | Perfect Parry / ADS / Place Block or Trap |
| `Q` / `F` / `R` / `E` | Dodge i-frames / Unleashed Fury / Reload / Loot POI |
| `1–8` / Mouse Wheel | Hotbar Slot Selection |
| `Tab` / `K` / `C` / `M` / `Esc` | Inventory / Skill Tree / Command Center / Mute / Pause |

## Development & Tests

```bash
npm install
npx tsx --test src/game/rules.test.ts
npm run dev
npm run build
```
