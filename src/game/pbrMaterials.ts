import * as THREE from 'three';
import { BlockType } from '../data/gameBalanceConfig';

export const ATLAS_COLS = 8;
export const ATLAS_ROWS = 4;
const TILE_PX = 64;

export interface VoxelPbrMaterials {
  terrainMaterial: THREE.MeshStandardMaterial;
  contactShadowMaterial: THREE.MeshBasicMaterial;
  dispose: () => void;
}

export type TileIndex = number;

// Atlas layout (8x4 = 32 high-res 64x64 Minecraft-Realistic PBR tiles)
export const TILES = {
  GRASS_TOP: 0,
  GRASS_SIDE: 1,
  DIRT: 2,
  STONE: 3,
  WOOD_SIDE: 4,
  WOOD_TOP: 5,
  CONCRETE: 6,
  ASPHALT: 7,
  SAND: 8,
  SANDSTONE: 9,
  MUD: 10,
  SNOW: 11,
  ICE: 12,
  LEAVES: 13,
  RUSTED_METAL: 14,
  GLASS: 15,
  SULPHUR_ORE: 16,
  CRYSTAL: 17,
  WATER: 18,
  BRICK: 19,
  CRATE: 20,
} as const;

/**
 * Returns the exact atlas tile index for any block type and face normal direction.
 * Top faces (ny > 0) get grass turf or pine rings; side faces get grass-overhang soil or bark!
 */
export function getBlockTileIndex(block: BlockType, ny: number): TileIndex {
  switch (block) {
    case 1: // Pine Grass
      return ny > 0 ? TILES.GRASS_TOP : ny < 0 ? TILES.DIRT : TILES.GRASS_SIDE;
    case 2: // Dirt
      return TILES.DIRT;
    case 3: // Limestone / Cobblestone
      return TILES.STONE;
    case 4: // Pine Wood
      return ny !== 0 ? TILES.WOOD_TOP : TILES.WOOD_SIDE;
    case 5: // Reinforced Concrete
      return TILES.CONCRETE;
    case 6: // Wet Asphalt
      return TILES.ASPHALT;
    case 7: // Scorched Sand
      return TILES.SAND;
    case 8: // Sandstone
      return TILES.SANDSTONE;
    case 9: // Mire Mud
      return TILES.MUD;
    case 10: // Tundra Snow
      return ny > 0 ? TILES.SNOW : ny < 0 ? TILES.DIRT : TILES.SNOW;
    case 11: // Glacial Ice
      return TILES.ICE;
    case 12: // Pine Canopy Leaves
      return TILES.LEAVES;
    case 13: // Rusted Steel
      return TILES.RUSTED_METAL;
    case 14: // Hazard Glass
      return TILES.GLASS;
    case 15: // Sulphur Vein
      return TILES.SULPHUR_ORE;
    case 16: // Rare Crystal
      return TILES.CRYSTAL;
    case 17: // Murky Water
      return TILES.WATER;
    default:
      return TILES.STONE;
  }
}

// Fast deterministic integer hash for rich procedural micro-detail
function hash(x: number, y: number, seed: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function vnoise(x: number, y: number, scale: number, seed: number): number {
  const sx = x / scale;
  const sy = y / scale;
  const x0 = Math.floor(sx);
  const y0 = Math.floor(sy);
  const fx = sx - x0;
  const fy = sy - y0;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash(x0, y0, seed);
  const b = hash(x0 + 1, y0, seed);
  const c = hash(x0, y0 + 1, seed);
  const d = hash(x0 + 1, y0 + 1, seed);
  return (a + (b - a) * ux) * (1 - uy) + (c + (d - c) * ux) * uy;
}

type PixelFn = (x: number, y: number) => [number, number, number, number, number];
// returns [r, g, b, height(0..255), roughness(0..255)]

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

function drawTile(
  albedoData: Uint8ClampedArray,
  bumpData: Uint8ClampedArray,
  roughData: Uint8ClampedArray,
  atlasW: number,
  tileIndex: number,
  fn: PixelFn,
): void {
  const col = tileIndex % ATLAS_COLS;
  const row = Math.floor(tileIndex / ATLAS_COLS);
  const ox = col * TILE_PX;
  const oy = row * TILE_PX;

  for (let y = 0; y < TILE_PX; y++) {
    for (let x = 0; x < TILE_PX; x++) {
      const [r, g, b, h, rough] = fn(x, y);
      // Subtle crisp voxel edge bevel AO so blocks read cleanly up close & far away
      const edge = Math.min(x, y, TILE_PX - 1 - x, TILE_PX - 1 - y);
      const bevelMul = edge === 0 ? 0.78 : edge === 1 ? 0.92 : 1.0;
      const hMul = edge === 0 ? 0.55 : edge === 1 ? 0.82 : 1.0;

      const idx = ((oy + y) * atlasW + (ox + x)) * 4;
      albedoData[idx] = clampByte(r * bevelMul);
      albedoData[idx + 1] = clampByte(g * bevelMul);
      albedoData[idx + 2] = clampByte(b * bevelMul);
      albedoData[idx + 3] = 255;

      const hb = clampByte(h * hMul);
      bumpData[idx] = hb;
      bumpData[idx + 1] = hb;
      bumpData[idx + 2] = hb;
      bumpData[idx + 3] = 255;

      const rb = clampByte(rough);
      roughData[idx] = rb;
      roughData[idx + 1] = rb;
      roughData[idx + 2] = rb;
      roughData[idx + 3] = 255;
    }
  }
}

/**
 * Generates high-resolution 64x64-per-tile Minecraft-Realistic PBR Atlas (Albedo + Bump + Roughness)
 * and patches MeshStandardMaterial via onBeforeCompile so Greedy Meshed quads tile 1:1 with zero lag!
 */
export function createVoxelPbrMaterials(renderer: THREE.WebGLRenderer): VoxelPbrMaterials {
  const W = ATLAS_COLS * TILE_PX; // 512
  const H = ATLAS_ROWS * TILE_PX; // 256
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = W;
  albedoCanvas.height = H;
  const actx = albedoCanvas.getContext('2d')!;
  const albedoImg = actx.createImageData(W, H);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = W;
  bumpCanvas.height = H;
  const bctx = bumpCanvas.getContext('2d')!;
  const bumpImg = bctx.createImageData(W, H);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = W;
  roughCanvas.height = H;
  const rctx = roughCanvas.getContext('2d')!;
  const roughImg = rctx.createImageData(W, H);

  const dirtPixel: PixelFn = (x, y) => {
    const px = x >> 1;
    const py = y >> 1;
    const n = vnoise(px, py, 4, 11);
    const grit = hash(px, py, 19);
    const pebble = grit > 0.91 ? 26 : grit < 0.08 ? -20 : 0;
    const r = 104 + n * 34 + pebble;
    const g = 74 + n * 24 + pebble * 0.8;
    const b = 48 + n * 16 + pebble * 0.6;
    return [r, g, b, 110 + n * 75 + pebble * 1.6, 228];
  };

  // 0: Lush Realistic Minecraft Grass Top
  drawTile(albedoImg.data, bumpImg.data, roughImg.data, W, TILES.GRASS_TOP, (x, y) => {
    const px = x >> 1;
    const py = y >> 1;
    const n = vnoise(px, py, 5, 3);
    const blade = hash(px, py, 7);
    const darkTuft = blade < 0.22 ? -18 : blade > 0.85 ? 16 : 0;
    const r = 64 + n * 30 + darkTuft * 0.6;
    const g = 122 + n * 44 + darkTuft;
    const b = 46 + n * 20 + darkTuft * 0.4;
    return [r, g, b, 120 + blade * 85, 218];
  });

  // 1: Iconic Minecraft Grass Side (Lush Turf Overhang on top + Rich Pebbled Soil below)
  drawTile(albedoImg.data, bumpImg.data, roughImg.data, W, TILES.GRASS_SIDE, (x, y) => {
    const px = x >> 1;
    // Note: Canvas y=0 is top of image; Three.js flipY=true puts y=0 at v=1 (top of block!)
    const fringe = 12 + Math.floor(vnoise(px, 0, 3, 21) * 10);
    if (y < fringe) {
      const n = vnoise(px, y >> 1, 3, 22);
      const blade = hash(px, y >> 1, 23);
      return [
        58 + n * 28,
        118 + n * 42 + (blade > 0.7 ? 14 : 0),
        44 + n * 18,
        170 + blade * 55,
        215,
      ];
    }
    // Shadow line right beneath grass lip
    const dp = dirtPixel(x, y);
    if (y < fringe + 3) {
      return [dp[0] * 0.68, dp[1] * 0.68, dp[2] * 0.68, 70, 235];
    }
    return dp;
  });

  // 2: Dirt
  drawTile(albedoImg.data, bumpImg.data, roughImg.data, W, TILES.DIRT, dirtPixel);

  // 3: Stone / Cobblestone Blocks with Realistic Cracks & Mortar
  drawTile(albedoImg.data, bumpImg.data, roughImg.data, W, TILES.STONE, (x, y) => {
    const row = Math.floor(y / 16);
    const off = (row % 2) * 16;
    const bx = (x + off) % 32;
    const by = y % 16;
    const mortar = bx === 0 || bx === 1 || by === 0 || by === 1;
    const cellSeed = hash(Math.floor((x + off) / 32), row, 31);
    const n = vnoise(x >> 1, y >> 1, 4, 33);
    if (mortar) {
      return [62, 66, 72, 42, 240];
    }
    const base = 104 + cellSeed * 28 + n * 26;
    return [base, base + 2, base + 7, 130 + n * 85, 210];
  });

  // 4: Pine Wood Bark (Deep vertical ridges)
  drawTile(albedoImg.data, bumpImg.data, roughImg.data, W, TILES.WOOD_SIDE, (x, y) => {
    const ridge = vnoise(x, y * 0.22, 3.2, 41);
    const fine = hash(x >> 1, y >> 2, 43);
    const groove = ridge < 0.34 ? 0.66 : 1.0;
    const r = (108 + ridge * 38 + fine * 14) * groove;
    const g = (72 + ridge * 26 + fine * 10) * groove;
    const b = (44 + ridge * 16 + fine * 6) * groove;
    return [r, g, b, groove < 1 ? 65 : 165 + ridge * 70, 225];
  });

  // 5: Pine Wood Cut Top (Concentric tree rings)
  drawTile(albedoImg.data, bumpImg.data, roughImg.data, W, TILES.WOOD_TOP, (x, y) => {
    const dx = x - 31.5;
    const dy = y - 31.5;
    const dist = Math.hypot(dx, dy);
    if (dist > 26) {
      return [74, 48, 30, 120, 232];
    }
    const ring = Math.sin(dist * 0.9 + vnoise(x, y, 5, 47) * 2.2) * 0.5 + 0.5;
    return [154 + ring * 38, 114 + ring * 30, 72 + ring * 20, 135 + ring * 45, 200];
  });

  // 6: Reinforced Concrete (Industrial Bunker Slabs + Rivets + Rebar Seam)
  drawTile(albedoImg.data, bumpImg.data, roughImg.data, W, TILES.CONCRETE, (x, y) => {
    const seam = x === 31 || x === 32 || y === 31 || y === 32;
    const rivet =
      (x === 7 || x === 56 || x === 24 || x === 39) &&
      (y === 7 || y === 56 || y === 24 || y === 39);
    const n = vnoise(x >> 1, y >> 1, 5, 51);
    if (rivet) return [64, 70, 78, 225, 135];
    if (seam) return [52, 58, 66, 48, 235];
    const base = 96 + n * 28;
    return [base, base + 5, base + 12, 130 + n * 55, 195];
  });

  // 7: Wet Road Asphalt (Dark gritty tarmac with subtle aggregate glint)
  drawTile(albedoImg.data, bumpImg.data, roughImg.data, W, TILES.ASPHALT, (x, y) => {
    const grit = hash(x, y, 61);
    const puddle = vnoise(x, y, 12, 62);
    const wet = puddle > 0.62;
    const base = (wet ? 42 : 56) + grit * 22;
    return [base, base + 2, base + 6, 110 + grit * 60, wet ? 72 : 178];
  });

  // 8: Scorched Badlands Sand (Wind ripples)
  drawTile(albedoImg.data, bumpImg.data, roughImg.data, W, TILES.SAND, (x, y) => {
    const wave = Math.sin(y * 0.35 + vnoise(x, y, 8, 71) * 3.0) * 0.5 + 0.5;
    const grit = hash(x >> 1, y >> 1, 72);
    return [196 + wave * 26 + grit * 12, 152 + wave * 22 + grit * 10, 96 + wave * 14, 120 + wave * 65, 238];
  });

  // 9: Sandstone Strata
  drawTile(albedoImg.data, bumpImg.data, roughImg.data, W, TILES.SANDSTONE, (x, y) => {
    const band = Math.sin(y * 0.45) * 0.5 + 0.5;
    const n = vnoise(x >> 1, y >> 1, 4, 81);
    return [168 + band * 26 + n * 16, 122 + band * 20 + n * 14, 74 + band * 12, 115 + band * 60, 225];
  });

  // 10: Blighted Mire Mud (Dark glossy swamp silt)
  drawTile(albedoImg.data, bumpImg.data, roughImg.data, W, TILES.MUD, (x, y) => {
    const n = vnoise(x, y, 6, 91);
    return [56 + n * 24, 60 + n * 24, 44 + n * 16, 95 + n * 55, 88];
  });

  // 11: Tundra Snow
  drawTile(albedoImg.data, bumpImg.data, roughImg.data, W, TILES.SNOW, (x, y) => {
    const n = vnoise(x, y, 7, 101);
    const sparkle = hash(x, y, 102) > 0.96 ? 20 : 0;
    return [216 + n * 26 + sparkle, 228 + n * 22 + sparkle, 244 + n * 12, 145 + n * 45, 165];
  });

  // 12: Glacial Ice
  drawTile(albedoImg.data, bumpImg.data, roughImg.data, W, TILES.ICE, (x, y) => {
    const crack = Math.abs((x + y) % 24 - 12) < 1;
    const n = vnoise(x, y, 8, 111);
    if (crack) return [210, 240, 255, 195, 45];
    return [122 + n * 35, 188 + n * 35, 224 + n * 25, 140 + n * 30, 52];
  });

  // 13: Dense Pine Canopy Leaves (Deep evergreen needles + dark interior gaps)
  drawTile(albedoImg.data, bumpImg.data, roughImg.data, W, TILES.LEAVES, (x, y) => {
    const px = x >> 1;
    const py = y >> 1;
    const n = vnoise(px, py, 3, 121);
    const leaf = hash(px, py, 122);
    if (leaf < 0.18) return [24, 50, 28, 60, 235];
    return [34 + n * 28, 86 + n * 48 + (leaf > 0.8 ? 16 : 0), 40 + n * 22, 130 + leaf * 100, 220];
  });

  // 14: Rusted Steel Plating
  drawTile(albedoImg.data, bumpImg.data, roughImg.data, W, TILES.RUSTED_METAL, (x, y) => {
    const rust = vnoise(x, y, 6, 131);
    const plate = x % 32 === 0 || y % 32 === 0;
    if (plate) return [50, 34, 28, 60, 200];
    if (rust > 0.56) return [134 + rust * 35, 64 + rust * 18, 38, 150, 210];
    return [84 + rust * 20, 88 + rust * 20, 96 + rust * 22, 130, 125];
  });

  // 15: Hazard Glass
  drawTile(albedoImg.data, bumpImg.data, roughImg.data, W, TILES.GLASS, (x, y) => {
    const frame = x < 4 || x > 59 || y < 4 || y > 59;
    const sheen = Math.abs(x - y) < 5 && x > 10 && x < 52;
    if (frame) return [72, 86, 98, 190, 140];
    if (sheen) return [218, 242, 252, 150, 28];
    return [136, 186, 208, 135, 36];
  });

  // 16: Sulphur Vein Ore
  drawTile(albedoImg.data, bumpImg.data, roughImg.data, W, TILES.SULPHUR_ORE, (x, y) => {
    const vein = vnoise(x >> 1, y >> 1, 3.5, 141);
    if (vein > 0.68) return [230, 204, 52, 215, 110];
    const n = vnoise(x >> 1, y >> 1, 4, 142);
    return [94 + n * 28, 96 + n * 28, 102 + n * 28, 125 + n * 65, 215];
  });

  // 17: Rare Crystal Vein
  drawTile(albedoImg.data, bumpImg.data, roughImg.data, W, TILES.CRYSTAL, (x, y) => {
    const vein = vnoise(x >> 1, y >> 1, 3.2, 151);
    if (vein > 0.64) return [64, 224, 218, 230, 48];
    const n = vnoise(x >> 1, y >> 1, 4, 152);
    return [76 + n * 24, 84 + n * 26, 98 + n * 28, 120 + n * 55, 205];
  });

  // 18: Murky Water
  drawTile(albedoImg.data, bumpImg.data, roughImg.data, W, TILES.WATER, (x, y) => {
    const w = vnoise(x, y, 7, 161);
    return [34 + w * 26, 84 + w * 38, 104 + w * 36, 120 + w * 50, 38];
  });

  // 19: Brick
  drawTile(albedoImg.data, bumpImg.data, roughImg.data, W, TILES.BRICK, (x, y) => {
    const row = Math.floor(y / 16);
    const off = (row % 2) * 16;
    const mortar = y % 16 < 2 || (x + off) % 32 < 2;
    if (mortar) return [150, 146, 138, 65, 235];
    const n = hash(Math.floor((x + off) / 32), row, 171);
    return [142 + n * 35, 62 + n * 20, 50 + n * 16, 165, 210];
  });

  // 20: Tactical Supply Crate
  drawTile(albedoImg.data, bumpImg.data, roughImg.data, W, TILES.CRATE, (x, y) => {
    const frame = x < 7 || x > 56 || y < 7 || y > 56;
    const diag = Math.abs(x - y) < 4;
    if (frame || diag) return [110, 78, 42, 195, 210];
    const grain = vnoise(x, y * 0.25, 4, 181);
    return [148 + grain * 30, 108 + grain * 24, 60 + grain * 14, 135, 215];
  });

  actx.putImageData(albedoImg, 0, 0);
  bctx.putImageData(bumpImg, 0, 0);
  rctx.putImageData(roughImg, 0, 0);

  const albedoTex = new THREE.CanvasTexture(albedoCanvas);
  albedoTex.colorSpace = THREE.SRGBColorSpace;
  albedoTex.magFilter = THREE.NearestFilter;
  albedoTex.minFilter = THREE.LinearMipmapLinearFilter;
  albedoTex.generateMipmaps = true;
  albedoTex.anisotropy = maxAniso;
  albedoTex.needsUpdate = true;

  const bumpTex = new THREE.CanvasTexture(bumpCanvas);
  bumpTex.magFilter = THREE.LinearFilter;
  bumpTex.minFilter = THREE.LinearMipmapLinearFilter;
  bumpTex.anisotropy = maxAniso;
  bumpTex.needsUpdate = true;

  const roughTex = new THREE.CanvasTexture(roughCanvas);
  roughTex.magFilter = THREE.LinearFilter;
  roughTex.minFilter = THREE.LinearMipmapLinearFilter;
  roughTex.anisotropy = maxAniso;
  roughTex.needsUpdate = true;

  // Custom MeshStandardMaterial with Greedy-Mesh Atlas Tiling GLSL hook!
  // Keeps 100% of Three.js PBR lighting, shadows, fog, RoomEnvironment IBL, and bump/roughness maps!
  const terrainMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true, // Used purely for directional face AO shading (top=1.0, sides=0.82, bottom=0.62)
    map: albedoTex,
    bumpMap: bumpTex,
    bumpScale: 0.08,
    roughnessMap: roughTex,
    roughness: 0.92,
    metalness: 0.06,
    envMapIntensity: 0.42,
  });

  terrainMaterial.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec2 aTile;
        varying vec2 vAtlasTile;`,
      )
      .replace(
        '#include <uv_vertex>',
        `#include <uv_vertex>
        vAtlasTile = aTile;`,
      );

    // Map greedy-meshed repeating UVs cleanly into the 8x4 PBR tile cell with border inset to prevent bleed
    const atlasTileUvExpr = `vec2((vAtlasTile.x + mix(0.016, 0.984, fract(vMapUv.x))) / ${ATLAS_COLS}.0, 1.0 - (vAtlasTile.y + 1.0 - mix(0.016, 0.984, fract(vMapUv.y))) / ${ATLAS_ROWS}.0)`;

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec2 vAtlasTile;`,
      )
      .replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
          vec2 vTiledAtlasUv = ${atlasTileUvExpr};
          vec4 sampledDiffuseColor = texture2D( map, vTiledAtlasUv );
          diffuseColor *= sampledDiffuseColor;
        #endif`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `float roughnessFactor = roughness;
        #ifdef USE_ROUGHNESSMAP
          vec4 texelRoughness = texture2D( roughnessMap, ${atlasTileUvExpr} );
          roughnessFactor *= texelRoughness.g;
        #endif`,
      )
      .replace(
        '#include <bumpmap_pars_fragment>',
        `#ifdef USE_BUMPMAP
          uniform sampler2D bumpMap;
          uniform float bumpScale;
          vec2 dHdxy_fwd() {
            vec2 atlasUv = ${atlasTileUvExpr};
            vec2 dSTdx = dFdx( atlasUv );
            vec2 dSTdy = dFdy( atlasUv );
            float Hll = bumpScale * texture2D( bumpMap, atlasUv ).x;
            float dBx = bumpScale * texture2D( bumpMap, atlasUv + dSTdx ).x - Hll;
            float dBy = bumpScale * texture2D( bumpMap, atlasUv + dSTdy ).x - Hll;
            return vec2( dBx, dBy );
          }
          vec3 perturbNormalArb( vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection ) {
            vec3 vSigmaX = dFdx( surf_pos.xyz );
            vec3 vSigmaY = dFdy( surf_pos.xyz );
            vec3 vN = surf_norm;
            vec3 R1 = cross( vSigmaY, vN );
            vec3 R2 = cross( vN, vSigmaX );
            float fDet = dot( vSigmaX, R1 ) * faceDirection;
            vec3 vGrad = sign( fDet ) * ( dHdxy.x * R1 + dHdxy.y * R2 );
            return normalize( abs( fDet ) * surf_norm - vGrad );
          }
        #endif`,
      );
  };
  terrainMaterial.customProgramCacheKey = () => 'voxel-fury-pbr-atlas-v2';

  // Radial soft contact shadow texture for grounded actors & props
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const sctx = shadowCanvas.getContext('2d')!;
  const grad = sctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.62)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.3)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, 128, 128);
  const shadowTex = new THREE.CanvasTexture(shadowCanvas);

  const contactShadowMaterial = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.85,
  });

  return {
    terrainMaterial,
    contactShadowMaterial,
    dispose: () => {
      albedoTex.dispose();
      bumpTex.dispose();
      roughTex.dispose();
      shadowTex.dispose();
      terrainMaterial.dispose();
      contactShadowMaterial.dispose();
    },
  };
}
