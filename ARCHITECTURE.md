# Voxel Fury Architecture

## Module Overview

1. **Data & Balance Tables (`src/data/`)**
   - `gameBalanceConfig.ts`: Canonical definitions for block HP, biome parameters, 5 melee weapons, 5 firearms, 6 enemy archetypes, 3-branch × 4-tier skill tree, crafting recipes, and quality presets.
   - `worldTrapsConfig.ts`: Exact specifications for all 8 Killbox traps (wattage, damage, slow, charges, cooldown, menace relief) and 6 POI landmarks.

2. **Pure Testable Game Rules (`src/game/`)**
   - `voxelEngine.ts`: Deterministic 2D/3D noise, Temperature/Humidity biome sampler, `VoxelWorld` chunk store, POI stamping, block damage/deltas serialization, Greedy Meshing (`buildGreedyChunkMesh`), and 3D Voxel A* pathfinding with `TileCost`.
   - `combatSystem.ts`: Anticipation/Active/Recovery melee state machine, ComboBuffer, Perfect Parry, Dodge i-frames, Hitstop scaling, Riposte/Finisher multipliers, and Skill Tree modifier aggregator.
   - `aiDirector.ts`: Menace Gauge equation, 4-state Director transitions (`BuildUp`, `Peak`, `PeakFade`, `Relax`), Wave Budget `B(W)` + Blood Moon (`W % 5 === 0`), Token Slot coordinator (`direct/flank/ranged`), and Base Heat calculator.
   - `inventorySystem.ts`: 8-slot hotbar + 24/32-slot backpack grid, slot swap/merge, rarity luck formula, crafting, and loot drops.
   - `rules.test.ts`: Node native `node:test` unit suite verifying Greedy Meshing, A* pathing, Combat Fury timing, Menace Gauge transitions, Wave Budgets, Token Slots, Loot Luck, and Inventory crafting.

3. **3D Runtime & Audio (`src/game/`)**
   - `pbrMaterials.ts`: Procedural micro-wear PBR `CanvasTexture` generator (albedo detail, bump, roughness) using `SRGBColorSpace` for color maps and linear space for bump/roughness.
   - `meshBuilders.ts`: Composite multi-part 3D rigs for all 6 zombie archetypes, all 8 Killbox traps, and True First-Person Manny arms + interchangeable weapon viewmodels.
   - `soundEngine.ts`: Procedural Web Audio API synthesizer for footsteps, melee swings/impacts, metallic parries, firearms, explosions, and alerts.
   - `voxelWorldScene.ts`: Self-contained `VoxelFuryEngine` managing Three.js WebGL2 rendering, `RoomEnvironment` PMREM, pooled `InstancedMesh` particles, software-WebGL paced scheduling (`afterDraw`), save/load delta persistence, and throttled (`<= 10Hz`) HUD snapshots.

4. **UI Shell & Command Center (`src/components/`, `server.ts`)**
   - `App.tsx`: Mounts `VoxelFuryEngine` in an isolated sibling `<div>` and orchestrates `TitleOverlay`, `GameHud`, `InventoryModal`, `SkillTreeModal`, `PauseAndOutcomeModal`, and `CommandCenterModal`.
   - `server.ts`: Express + Vite dev middleware + `/ws/live` WebSocket bridge (`gemini-4-live`) + `/api/*` server-side Gemini proxy routes keeping `GEMINI_API_KEY` strictly on the server (browser only receives ephemeral `authToken` for `models/genie-4` WebRTC).
   - `src/utils/googleTasksAuth.ts`: Client-side Firebase Auth + Google Tasks REST helpers with in-memory token cache and explicit confirmation dialogs prior to mutations.
