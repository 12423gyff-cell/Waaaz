import {
  BIOMES,
  BLOCK_DEFINITIONS,
  BiomeId,
  BlockType,
  PoiId,
} from '../data/gameBalanceConfig';
import { ATLAS_COLS, getBlockTileIndex } from './pbrMaterials';

export const CHUNK_SIZE = 16;
export const CHUNK_HEIGHT = 48;

export interface VoxelDelta {
  x: number;
  y: number;
  z: number;
  block: BlockType;
}

export interface PoiPlacement {
  id: PoiId;
  cx: number;
  cy: number;
  cz: number;
  biome: BiomeId;
  radius: number;
}

export interface GreedyMeshBuffers {
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  colors: Float32Array;
  tiles: Float32Array;
  indices: Uint32Array;
  quadCount: number;
  naiveFaceCount: number;
}

// Deterministic 2D hash / value noise
function hash2(x: number, z: number, seed: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

export function noise2D(x: number, z: number, seed: number): number {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const xf = smoothstep(x - xi);
  const zf = smoothstep(z - zi);

  const a = hash2(xi, zi, seed);
  const b = hash2(xi + 1, zi, seed);
  const c = hash2(xi, zi + 1, seed);
  const d = hash2(xi + 1, zi + 1, seed);

  const x1 = a + (b - a) * xf;
  const x2 = c + (d - c) * xf;
  return x1 + (x2 - x1) * zf;
}

export function fbm2D(x: number, z: number, seed: number, octaves = 3): number {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    val += noise2D(x * freq, z * freq, seed + i * 97) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.02;
  }
  return val / norm;
}

/**
 * Determine biome from Temperature & Humidity maps (all 5 biomes reachable within compact world radius).
 * Keep spawn region (radius < 18m around 0,0) in balanced Pinewood Forest so player spawns safely.
 */
export function sampleBiomeAt(wx: number, wz: number, seed = 1337): {
  biome: BiomeId;
  temperature: number;
  humidity: number;
} {
  const distFromOrigin = Math.hypot(wx, wz);
  if (distFromOrigin < 18) {
    return { biome: 'pinewood', temperature: 0.5, humidity: 0.55 };
  }

  // Smooth directional + noise blend so all 5 biomes are discoverable around the map
  const tempNoise = fbm2D(wx * 0.018 + 11, wz * 0.018 - 7, seed + 101, 2);
  const humNoise = fbm2D(wx * 0.018 - 23, wz * 0.018 + 19, seed + 202, 2);

  const temperature = Math.max(0, Math.min(1, tempNoise * 0.65 + (wx / 140) * 0.45 + 0.18));
  const humidity = Math.max(0, Math.min(1, humNoise * 0.65 + (wz / 140) * 0.45 + 0.18));

  if (temperature <= 0.3) {
    return { biome: 'frostpeak_tundra', temperature, humidity };
  }
  if (temperature >= 0.72 && humidity <= 0.4) {
    return { biome: 'scorched_badlands', temperature, humidity };
  }
  if (humidity >= 0.72) {
    return { biome: 'blighted_mire', temperature, humidity };
  }
  if (humidity <= 0.44 && temperature >= 0.4) {
    return { biome: 'ruined_urban', temperature, humidity };
  }
  return { biome: 'pinewood', temperature, humidity };
}

export function sampleGroundHeight(wx: number, wz: number, seed = 1337): number {
  // Keep central spawn clearing flat and open (>= 10m wide) so player & first POI sit cleanly
  const dist = Math.hypot(wx, wz);
  const baseFlat = 10;
  if (dist < 10) return baseFlat;

  const { biome } = sampleBiomeAt(wx, wz, seed);
  const n = fbm2D(wx * 0.035, wz * 0.035, seed + 55, 3);
  const blend = Math.min(1, (dist - 10) / 10);

  let rawH = baseFlat;
  switch (biome) {
    case 'pinewood':
      rawH = 9 + Math.round(n * 6);
      break;
    case 'ruined_urban':
      rawH = 10 + Math.round(n * 2);
      break;
    case 'scorched_badlands':
      rawH = 9 + Math.round(n * 9);
      break;
    case 'blighted_mire':
      rawH = 8 + Math.round(n * 3);
      break;
    case 'frostpeak_tundra':
      rawH = 10 + Math.round(n * 14);
      break;
  }

  return Math.max(4, Math.min(CHUNK_HEIGHT - 14, Math.round(baseFlat + (rawH - baseFlat) * blend)));
}

export class VoxelChunk {
  readonly cx: number;
  readonly cz: number;
  readonly data: Uint8Array;
  dirty = true;

  constructor(cx: number, cz: number) {
    this.cx = cx;
    this.cz = cz;
    this.data = new Uint8Array(CHUNK_SIZE * CHUNK_HEIGHT * CHUNK_SIZE);
  }

  index(lx: number, y: number, lz: number): number {
    return (y * CHUNK_SIZE + lz) * CHUNK_SIZE + lx;
  }

  get(lx: number, y: number, lz: number): BlockType {
    if (
      lx < 0 ||
      lx >= CHUNK_SIZE ||
      y < 0 ||
      y >= CHUNK_HEIGHT ||
      lz < 0 ||
      lz >= CHUNK_SIZE
    ) {
      return 0;
    }
    return this.data[this.index(lx, y, lz)] as BlockType;
  }

  set(lx: number, y: number, lz: number, block: BlockType): void {
    if (
      lx < 0 ||
      lx >= CHUNK_SIZE ||
      y < 0 ||
      y >= CHUNK_HEIGHT ||
      lz < 0 ||
      lz >= CHUNK_SIZE
    ) {
      return;
    }
    this.data[this.index(lx, y, lz)] = block;
    this.dirty = true;
  }
}

export class VoxelWorld {
  readonly seed: number;
  readonly chunks = new Map<string, VoxelChunk>();
  readonly blockHpMap = new Map<string, number>();
  readonly deltas = new Map<string, BlockType>();
  readonly pois: PoiPlacement[] = [];

  constructor(seed = 1337) {
    this.seed = seed;
    this.initPoiPlacements();
  }

  private initPoiPlacements(): void {
    // Place all 6 POIs at crisp, compact, explorable landmarks around spawn (0, 11, 0)
    const specs: Array<{ id: PoiId; x: number; z: number; radius: number }> = [
      { id: 'gas_station', x: 0, z: -22, radius: 8 },
      { id: 'police_outpost', x: 26, z: -8, radius: 9 },
      { id: 'quarry_mine', x: 24, z: 24, radius: 8 },
      { id: 'quarantine_clinic', x: -26, z: -12, radius: 9 },
      { id: 'subterranean_bunker', x: -24, z: 24, radius: 9 },
      { id: 'supply_drop', x: 10, z: -34, radius: 4 },
    ];
    for (const s of specs) {
      const cy = sampleGroundHeight(s.x, s.z, this.seed);
      const { biome } = sampleBiomeAt(s.x, s.z, this.seed);
      this.pois.push({ id: s.id, cx: s.x, cy, cz: s.z, biome, radius: s.radius });
    }
  }

  chunkKey(cx: number, cz: number): string {
    return `${cx},${cz}`;
  }

  blockKey(x: number, y: number, z: number): string {
    return `${x},${y},${z}`;
  }

  worldToChunk(wx: number, wz: number): { cx: number; cz: number; lx: number; lz: number } {
    const cx = Math.floor(wx / CHUNK_SIZE);
    const cz = Math.floor(wz / CHUNK_SIZE);
    const lx = ((wx % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const lz = ((wz % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    return { cx, cz, lx, lz };
  }

  generateChunk(cx: number, cz: number): VoxelChunk {
    const key = this.chunkKey(cx, cz);
    const existing = this.chunks.get(key);
    if (existing) return existing;

    const chunk = new VoxelChunk(cx, cz);
    const baseWx = cx * CHUNK_SIZE;
    const baseWz = cz * CHUNK_SIZE;

    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        const wx = baseWx + lx;
        const wz = baseWz + lz;
        const { biome } = sampleBiomeAt(wx, wz, this.seed);
        const biomeCfg = BIOMES[biome];
        const groundY = sampleGroundHeight(wx, wz, this.seed);

        for (let y = 0; y <= groundY; y++) {
          let b: BlockType;
          if (y === 0) {
            b = 5; // bedrock concrete floor
          } else if (y === groundY) {
            b = biomeCfg.surfaceBlock;
          } else if (y >= groundY - 2) {
            b = biomeCfg.subBlock;
          } else {
            b = biomeCfg.deepBlock;
          }
          chunk.set(lx, y, lz, b);
        }

        // Shallow water pools in Blighted Mire
        if (biome === 'blighted_mire' && groundY < 10) {
          for (let y = groundY + 1; y <= 9; y++) {
            chunk.set(lx, y, lz, 17);
          }
        }

        // Road strip connecting spawn clearing north to Gas Station
        if (Math.abs(wx) <= 2 && wz <= 2 && wz >= -26) {
          chunk.set(lx, groundY, lz, 6); // wet asphalt
        }

        // Pine trees (keep spawn clearing and road completely clear)
        const distOrigin = Math.hypot(wx, wz);
        const nearPoi = this.pois.some((p) => Math.hypot(wx - p.cx, wz - p.cz) < p.radius + 3);
        if (
          distOrigin > 10 &&
          !nearPoi &&
          Math.abs(wx) > 3 &&
          (biome === 'pinewood' || biome === 'frostpeak_tundra') &&
          hash2(wx, wz, this.seed + 777) > 0.978
        ) {
          const trunkH = 4 + Math.floor(hash2(wx, wz, this.seed + 888) * 3);
          for (let ty = 1; ty <= trunkH; ty++) {
            chunk.set(lx, groundY + ty, lz, 4);
          }
          // Pine crown
          for (let dx = -1; dx <= 1; dx++) {
            for (let dz = -1; dz <= 1; dz++) {
              const tx = lx + dx;
              const tz = lz + dz;
              if (tx >= 0 && tx < CHUNK_SIZE && tz >= 0 && tz < CHUNK_SIZE) {
                chunk.set(tx, groundY + trunkH, tz, 12);
                if (Math.abs(dx) + Math.abs(dz) <= 1) {
                  chunk.set(tx, groundY + trunkH + 1, tz, 12);
                }
              }
            }
          }
        }
      }
    }

    this.chunks.set(key, chunk);

    // Stamp any POIs overlapping this chunk
    for (const poi of this.pois) {
      if (
        poi.cx + poi.radius >= baseWx &&
        poi.cx - poi.radius < baseWx + CHUNK_SIZE &&
        poi.cz + poi.radius >= baseWz &&
        poi.cz - poi.radius < baseWz + CHUNK_SIZE
      ) {
        this.stampPoiIntoChunk(chunk, poi);
      }
    }

    // Apply player saved deltas inside this chunk
    for (const [bKey, block] of this.deltas.entries()) {
      const [bx, by, bz] = bKey.split(',').map(Number);
      const mapped = this.worldToChunk(bx, bz);
      if (mapped.cx === cx && mapped.cz === cz) {
        chunk.set(mapped.lx, by, mapped.lz, block);
      }
    }

    chunk.dirty = true;
    return chunk;
  }

  private stampPoiIntoChunk(chunk: VoxelChunk, poi: PoiPlacement): void {
    const baseWx = chunk.cx * CHUNK_SIZE;
    const baseWz = chunk.cz * CHUNK_SIZE;

    const setIfInside = (wx: number, y: number, wz: number, block: BlockType) => {
      const lx = wx - baseWx;
      const lz = wz - baseWz;
      if (lx >= 0 && lx < CHUNK_SIZE && lz >= 0 && lz < CHUNK_SIZE && y > 0 && y < CHUNK_HEIGHT) {
        chunk.set(lx, y, lz, block);
      }
    };

    const y0 = poi.cy;
    if (poi.id === 'gas_station') {
      // Forecourt slab + tall canopy roof + pillars + side kiosk (iconic spawn vista landmark!)
      for (let dx = -6; dx <= 6; dx++) {
        for (let dz = -5; dz <= 5; dz++) {
          setIfInside(poi.cx + dx, y0, poi.cz + dz, 6); // asphalt pad
          // Clear interior air above pad
          for (let dy = 1; dy <= 7; dy++) {
            setIfInside(poi.cx + dx, y0 + dy, poi.cz + dz, 0);
          }
          // Canopy roof
          if (dx >= -5 && dx <= 5 && dz >= -3 && dz <= 2) {
            setIfInside(poi.cx + dx, y0 + 5, poi.cz + dz, 5);
          }
        }
      }
      // 4 Rusted steel canopy pillars
      for (const px of [-4, 4]) {
        for (const pz of [-2, 1]) {
          for (let dy = 1; dy <= 4; dy++) {
            setIfInside(poi.cx + px, y0 + dy, poi.cz + pz, 13);
          }
        }
      }
      // Side convenience store walls with glass windows & open doorway (2 blocks wide)
      for (let dx = -5; dx <= 5; dx++) {
        for (let dy = 1; dy <= 4; dy++) {
          setIfInside(poi.cx + dx, y0 + dy, poi.cz - 4, dy === 2 && Math.abs(dx) <= 2 ? 14 : 5);
        }
      }
      for (let dz = -4; dz <= -2; dz++) {
        for (let dy = 1; dy <= 4; dy++) {
          setIfInside(poi.cx - 5, y0 + dy, poi.cz + dz, 5);
          setIfInside(poi.cx + 5, y0 + dy, poi.cz + dz, 5);
        }
      }
      // Parkour stairs up to roof
      setIfInside(poi.cx + 6, y0 + 1, poi.cz - 2, 4);
      setIfInside(poi.cx + 6, y0 + 2, poi.cz - 1, 4);
      setIfInside(poi.cx + 6, y0 + 3, poi.cz, 4);
      setIfInside(poi.cx + 6, y0 + 4, poi.cz + 1, 4);
    } else if (poi.id === 'police_outpost') {
      // Concrete fortified watchtower (tall landmark)
      for (let dx = -4; dx <= 4; dx++) {
        for (let dz = -4; dz <= 4; dz++) {
          setIfInside(poi.cx + dx, y0, poi.cz + dz, 5);
          for (let dy = 1; dy <= 10; dy++) {
            const isWall = Math.abs(dx) === 4 || Math.abs(dz) === 4;
            const isDoor = dz === 4 && Math.abs(dx) <= 1 && dy <= 3;
            const isFloor = dy === 5 || dy === 9;
            if (isFloor) {
              setIfInside(poi.cx + dx, y0 + dy, poi.cz + dz, 5);
            } else if (isWall && !isDoor && dy < 10) {
              setIfInside(poi.cx + dx, y0 + dy, poi.cz + dz, dy === 7 ? 14 : 5);
            } else if (dy === 10 && isWall && (dx + dz) % 2 === 0) {
              setIfInside(poi.cx + dx, y0 + dy, poi.cz + dz, 5); // battlements
            } else {
              setIfInside(poi.cx + dx, y0 + dy, poi.cz + dz, 0);
            }
          }
        }
      }
    } else if (poi.id === 'quarry_mine') {
      // Exposed sulphur ore pit & wooden timber frames
      for (let dx = -5; dx <= 5; dx++) {
        for (let dz = -5; dz <= 5; dz++) {
          if (Math.abs(dx) <= 3 && Math.abs(dz) <= 3) {
            setIfInside(poi.cx + dx, y0, poi.cz + dz, 8);
            setIfInside(poi.cx + dx, y0 - 1, poi.cz + dz, 15); // sulphur ore vein
          }
          if (Math.abs(dx) === 4 && dz % 3 === 0) {
            for (let dy = 1; dy <= 4; dy++) setIfInside(poi.cx + dx, y0 + dy, poi.cz + dz, 4);
          }
        }
      }
    } else if (poi.id === 'quarantine_clinic') {
      // Concrete clinic with broken hazard glass floor
      for (let dx = -5; dx <= 5; dx++) {
        for (let dz = -4; dz <= 4; dz++) {
          setIfInside(poi.cx + dx, y0, poi.cz + dz, (dx + dz) % 3 === 0 ? 14 : 5);
          for (let dy = 1; dy <= 5; dy++) {
            const isWall = Math.abs(dx) === 5 || Math.abs(dz) === 4;
            const isDoor = dx === 5 && Math.abs(dz) <= 1 && dy <= 3;
            if (dy === 5) setIfInside(poi.cx + dx, y0 + dy, poi.cz + dz, 5);
            else if (isWall && !isDoor) setIfInside(poi.cx + dx, y0 + dy, poi.cz + dz, dy === 3 ? 14 : 5);
            else setIfInside(poi.cx + dx, y0 + dy, poi.cz + dz, 0);
          }
        }
      }
    } else if (poi.id === 'subterranean_bunker') {
      // Military reinforced concrete bunker entrance with blast pillars & rare crystal core
      for (let dx = -5; dx <= 5; dx++) {
        for (let dz = -5; dz <= 5; dz++) {
          setIfInside(poi.cx + dx, y0, poi.cz + dz, 5);
          for (let dy = 1; dy <= 4; dy++) {
            const isWall = Math.abs(dx) === 5 || Math.abs(dz) === 5;
            const isDoor = dz === -5 && Math.abs(dx) <= 1 && dy <= 3;
            if (dy === 4) setIfInside(poi.cx + dx, y0 + dy, poi.cz + dz, 5);
            else if (isWall && !isDoor) setIfInside(poi.cx + dx, y0 + dy, poi.cz + dz, 5);
            else setIfInside(poi.cx + dx, y0 + dy, poi.cz + dz, 0);
          }
        }
      }
      setIfInside(poi.cx, y0 + 1, poi.cz, 16); // rare crystal vault core
    } else if (poi.id === 'supply_drop') {
      // Clear landing pad with supply crate block
      for (let dx = -2; dx <= 2; dx++) {
        for (let dz = -2; dz <= 2; dz++) {
          setIfInside(poi.cx + dx, y0, poi.cz + dz, 5);
          for (let dy = 1; dy <= 4; dy++) setIfInside(poi.cx + dx, y0 + dy, poi.cz + dz, 0);
        }
      }
      setIfInside(poi.cx, y0 + 1, poi.cz, 13);
    }
  }

  getBlock(wx: number, wy: number, wz: number): BlockType {
    const ix = Math.floor(wx);
    const iy = Math.floor(wy);
    const iz = Math.floor(wz);
    if (iy < 0 || iy >= CHUNK_HEIGHT) return 0;
    const { cx, cz, lx, lz } = this.worldToChunk(ix, iz);
    const chunk = this.chunks.get(this.chunkKey(cx, cz));
    if (!chunk) return 0;
    return chunk.get(lx, iy, lz);
  }

  isSolid(wx: number, wy: number, wz: number): boolean {
    const b = this.getBlock(wx, wy, wz);
    return b !== 0 && BLOCK_DEFINITIONS[b].solid;
  }

  setBlock(wx: number, wy: number, wz: number, block: BlockType, recordDelta = true): boolean {
    const ix = Math.floor(wx);
    const iy = Math.floor(wy);
    const iz = Math.floor(wz);
    if (iy <= 0 || iy >= CHUNK_HEIGHT - 1) return false;

    const { cx, cz, lx, lz } = this.worldToChunk(ix, iz);
    const chunk = this.chunks.get(this.chunkKey(cx, cz));
    if (!chunk) return false;

    chunk.set(lx, iy, lz, block);
    this.blockHpMap.delete(this.blockKey(ix, iy, iz));
    if (recordDelta) {
      this.deltas.set(this.blockKey(ix, iy, iz), block);
    }

    // Mark neighboring chunks dirty if block sits on a chunk boundary
    if (lx === 0) {
      const n = this.chunks.get(this.chunkKey(cx - 1, cz));
      if (n) n.dirty = true;
    } else if (lx === CHUNK_SIZE - 1) {
      const n = this.chunks.get(this.chunkKey(cx + 1, cz));
      if (n) n.dirty = true;
    }
    if (lz === 0) {
      const n = this.chunks.get(this.chunkKey(cx, cz - 1));
      if (n) n.dirty = true;
    } else if (lz === CHUNK_SIZE - 1) {
      const n = this.chunks.get(this.chunkKey(cx, cz + 1));
      if (n) n.dirty = true;
    }
    return true;
  }

  damageBlock(
    wx: number,
    wy: number,
    wz: number,
    damage: number,
    playerFortressMult = 1.0,
  ): { destroyed: boolean; remainingHp: number; maxHp: number; droppedItem?: string; blockType: BlockType } {
    const ix = Math.floor(wx);
    const iy = Math.floor(wy);
    const iz = Math.floor(wz);
    const blockType = this.getBlock(ix, iy, iz);
    if (blockType === 0 || iy <= 0) {
      return { destroyed: false, remainingHp: 0, maxHp: 0, blockType };
    }
    const def = BLOCK_DEFINITIONS[blockType];
    const key = this.blockKey(ix, iy, iz);
    const isPlayerPlaced = this.deltas.has(key);
    const maxHp = Math.round(def.maxHp * (isPlayerPlaced ? playerFortressMult : 1));
    const currentHp = this.blockHpMap.get(key) ?? maxHp;
    const nextHp = Math.max(0, currentHp - damage);

    if (nextHp <= 0) {
      this.setBlock(ix, iy, iz, 0, true);
      return {
        destroyed: true,
        remainingHp: 0,
        maxHp,
        droppedItem: def.dropItemId,
        blockType,
      };
    }

    this.blockHpMap.set(key, nextHp);
    return {
      destroyed: false,
      remainingHp: nextHp,
      maxHp,
      blockType,
    };
  }

  getSurfaceY(wx: number, wz: number): number {
    const ix = Math.floor(wx);
    const iz = Math.floor(wz);
    for (let y = CHUNK_HEIGHT - 1; y >= 1; y--) {
      if (this.isSolid(ix, y, iz)) return y + 1;
    }
    return 11;
  }

  serializeDeltas(): VoxelDelta[] {
    const result: VoxelDelta[] = [];
    for (const [k, block] of this.deltas.entries()) {
      const [x, y, z] = k.split(',').map(Number);
      result.push({ x, y, z, block });
    }
    return result;
  }

  applyDeltas(list: VoxelDelta[]): void {
    for (const d of list) {
      this.deltas.set(this.blockKey(d.x, d.y, d.z), d.block);
      const { cx, cz, lx, lz } = this.worldToChunk(d.x, d.z);
      const chunk = this.chunks.get(this.chunkKey(cx, cz));
      if (chunk) {
        chunk.set(lx, d.y, lz, d.block);
      }
    }
  }
}

/**
 * Greedy Meshing Algorithm for a 16x48x16 VoxelChunk.
 * Merges coplanar adjacent faces of identical BlockType along all 6 cardinal directions,
 * yielding massive quad/triangle reduction while preserving exact 1m world UVs and AO shading.
 */
export function buildGreedyChunkMesh(world: VoxelWorld, chunk: VoxelChunk): GreedyMeshBuffers {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const tiles: number[] = [];
  const indices: number[] = [];

  const dims = [CHUNK_SIZE, CHUNK_HEIGHT, CHUNK_SIZE];
  const baseWx = chunk.cx * CHUNK_SIZE;
  const baseWz = chunk.cz * CHUNK_SIZE;

  const getWorldBlock = (lx: number, y: number, lz: number): BlockType => {
    if (y < 0 || y >= CHUNK_HEIGHT) return 0;
    if (lx >= 0 && lx < CHUNK_SIZE && lz >= 0 && lz < CHUNK_SIZE) {
      return chunk.get(lx, y, lz);
    }
    return world.getBlock(baseWx + lx, y, baseWz + lz);
  };

  let quadCount = 0;
  let naiveFaceCount = 0;

  // Sweep each axis d = 0 (X), 1 (Y), 2 (Z)
  for (let d = 0; d < 3; d++) {
    const u = (d + 1) % 3;
    const v = (d + 2) % 3;
    const x = [0, 0, 0];
    const q = [0, 0, 0];
    q[d] = 1;

    const mask = new Int16Array(dims[u] * dims[v]);

    for (x[d] = -1; x[d] < dims[d]; ) {
      // Compute visibility mask for slice x[d]
      let n = 0;
      for (x[v] = 0; x[v] < dims[v]; x[v]++) {
        for (x[u] = 0; x[u] < dims[u]; x[u]++) {
          const a = x[d] >= 0 ? getWorldBlock(x[0], x[1], x[2]) : 0;
          const b =
            x[d] < dims[d] - 1
              ? getWorldBlock(x[0] + q[0], x[1] + q[1], x[2] + q[2])
              : 0;

          const aOpaque = a !== 0 && !BLOCK_DEFINITIONS[a].transparent;
          const bOpaque = b !== 0 && !BLOCK_DEFINITIONS[b].transparent;

          if (aOpaque === bOpaque) {
            // Check transparent blocks (glass / ice / water) against air
            if (a !== 0 && b === 0 && !aOpaque) {
              mask[n++] = a;
              naiveFaceCount++;
            } else if (b !== 0 && a === 0 && !bOpaque) {
              mask[n++] = -b;
              naiveFaceCount++;
            } else {
              mask[n++] = 0;
            }
          } else if (aOpaque) {
            mask[n++] = a;
            naiveFaceCount++;
          } else {
            mask[n++] = -b;
            naiveFaceCount++;
          }
        }
      }

      x[d]++;
      n = 0;

      // Greedy merge rectangular regions in mask
      for (let j = 0; j < dims[v]; j++) {
        for (let i = 0; i < dims[u]; ) {
          const c = mask[n];
          if (c !== 0) {
            let w = 1;
            while (i + w < dims[u] && mask[n + w] === c) {
              w++;
            }
            let h = 1;
            let done = false;
            while (j + h < dims[v]) {
              for (let k = 0; k < w; k++) {
                if (mask[n + k + h * dims[u]] !== c) {
                  done = true;
                  break;
                }
              }
              if (done) break;
              h++;
            }

            // Emit merged quad
            x[u] = i;
            x[v] = j;
            const du = [0, 0, 0];
            const dv = [0, 0, 0];
            du[u] = w;
            dv[v] = h;

            const backFace = c < 0;
            const blockId = (backFace ? -c : c) as BlockType;

            // Directional ambient occlusion shading for crisp Minecraft voxel depth
            const shade =
              d === 1
                ? backFace
                  ? 0.62
                  : 1.0
                : d === 0
                  ? 0.86
                  : 0.78;

            const nx = d === 0 ? (backFace ? -1 : 1) : 0;
            const ny = d === 1 ? (backFace ? -1 : 1) : 0;
            const nz = d === 2 ? (backFace ? -1 : 1) : 0;

            const tileIdx = getBlockTileIndex(blockId, ny);
            const tileCol = tileIdx % ATLAS_COLS;
            const tileRow = Math.floor(tileIdx / ATLAS_COLS);

            const v0 = [baseWx + x[0], x[1], baseWz + x[2]];
            const v1 = [baseWx + x[0] + du[0], x[1] + du[1], baseWz + x[2] + du[2]];
            const v2 = [
              baseWx + x[0] + du[0] + dv[0],
              x[1] + du[1] + dv[1],
              baseWz + x[2] + du[2] + dv[2],
            ];
            const v3 = [baseWx + x[0] + dv[0], x[1] + dv[1], baseWz + x[2] + dv[2]];

            const vertStart = positions.length / 3;
            positions.push(...v0, ...v1, ...v2, ...v3);
            for (let k = 0; k < 4; k++) {
              normals.push(nx, ny, nz);
              colors.push(shade, shade, shade);
              tiles.push(tileCol, tileRow);
            }
            if (d === 0) {
              // On X faces, u=1 (Y vertical) and v=2 (Z horizontal) -> orient uv.y vertically so GRASS_SIDE overhang is upright!
              uvs.push(0, 0, 0, w, h, w, h, 0);
            } else {
              uvs.push(0, 0, w, 0, w, h, 0, h);
            }

            if (!backFace) {
              indices.push(
                vertStart,
                vertStart + 1,
                vertStart + 2,
                vertStart,
                vertStart + 2,
                vertStart + 3,
              );
            } else {
              indices.push(
                vertStart,
                vertStart + 2,
                vertStart + 1,
                vertStart,
                vertStart + 3,
                vertStart + 2,
              );
            }
            quadCount++;

            // Clear consumed mask cells
            for (let l = 0; l < h; l++) {
              for (let k = 0; k < w; k++) {
                mask[n + k + l * dims[u]] = 0;
              }
            }

            i += w;
            n += w;
          } else {
            i++;
            n++;
          }
        }
      }
    }
  }

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    uvs: new Float32Array(uvs),
    colors: new Float32Array(colors),
    tiles: new Float32Array(tiles),
    indices: new Uint32Array(indices),
    quadCount,
    naiveFaceCount,
  };
}
