import * as THREE from 'three';

interface CloudCell {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  speed: number;
}

const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();

/**
 * Volumetric 3D Minecraft-Realistic Cloud Deck, Gradient Sky Dome, Sun/Blood Moon,
 * Twinkling Starfield, and Atmospheric Rain/Embers.
 */
export class VoxelSkyAndClouds {
  private root = new THREE.Group();
  private skyMat: THREE.ShaderMaterial;
  private skyDome: THREE.Mesh;
  private cloudMesh: THREE.InstancedMesh;
  private cloudMat: THREE.MeshStandardMaterial;
  private clouds: CloudCell[] = [];
  private sunDisc: THREE.Mesh;
  private moonDisc: THREE.Mesh;
  private stars: THREE.Points;
  private rainLines: THREE.LineSegments;
  private rainPositions: Float32Array;
  private rainCount = 420;

  constructor(scene: THREE.Scene) {
    // 1. Atmospheric Gradient Sky Dome (horizon <-> mid <-> zenith)
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uZenith: { value: new THREE.Color('#1d4b82') },
        uHorizon: { value: new THREE.Color('#9bc2dc') },
        uGround: { value: new THREE.Color('#35444d') },
      },
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uZenith;
        uniform vec3 uHorizon;
        uniform vec3 uGround;
        varying vec3 vWorldDir;
        void main() {
          float h = vWorldDir.y;
          vec3 col = h >= 0.0
            ? mix(uHorizon, uZenith, pow(clamp(h, 0.0, 1.0), 0.55))
            : mix(uHorizon, uGround, pow(clamp(-h, 0.0, 1.0), 0.5));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(165, 24, 16), this.skyMat);
    this.skyDome.frustumCulled = false;
    this.root.add(this.skyDome);

    // 2. Volumetric Layered 3D Minecraft-Style Clouds (InstancedMesh = 1 draw call!)
    const cloudGeo = new THREE.BoxGeometry(1, 1, 1);
    this.cloudMat = new THREE.MeshStandardMaterial({
      color: '#f4f7fb',
      roughness: 0.92,
      metalness: 0.0,
      transparent: true,
      opacity: 0.88,
      emissive: new THREE.Color('#3a4c66'),
      emissiveIntensity: 0.25,
      fog: true,
    });

    // Build 26 rich multi-block cloud clusters (~76 instanced cloud volumes)
    let seed = 9001;
    const rand = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967295;
    };

    for (let c = 0; c < 26; c++) {
      const cx = (rand() - 0.5) * 190;
      const cz = (rand() - 0.5) * 190;
      const cy = 36 + rand() * 14;
      const spd = 0.65 + rand() * 0.55;
      const mainW = 10 + rand() * 14;
      const mainD = 7 + rand() * 10;
      const mainH = 2.2 + rand() * 1.4;

      // Primary slab
      this.clouds.push({ x: cx, y: cy, z: cz, sx: mainW, sy: mainH, sz: mainD, speed: spd });
      // Upper puff
      this.clouds.push({
        x: cx + (rand() - 0.5) * 4,
        y: cy + mainH * 0.72,
        z: cz + (rand() - 0.5) * 3,
        sx: mainW * 0.62,
        sy: mainH * 0.85,
        sz: mainD * 0.68,
        speed: spd,
      });
      // Trailing flank slab
      this.clouds.push({
        x: cx + (rand() > 0.5 ? 1 : -1) * mainW * 0.42,
        y: cy - 0.3,
        z: cz + (rand() - 0.5) * 4,
        sx: mainW * 0.55,
        sy: mainH * 0.65,
        sz: mainD * 0.6,
        speed: spd,
      });
    }

    this.cloudMesh = new THREE.InstancedMesh(cloudGeo, this.cloudMat, this.clouds.length);
    this.cloudMesh.frustumCulled = false;
    this.root.add(this.cloudMesh);

    // 3. Glowing Sun & Blood Moon Celestial Discs
    this.sunDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 18),
      new THREE.MeshBasicMaterial({
        color: '#fff4c2',
        fog: false,
        depthWrite: false,
      }),
    );
    this.sunDisc.frustumCulled = false;
    this.root.add(this.sunDisc);

    this.moonDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 14),
      new THREE.MeshBasicMaterial({
        color: '#dce8ff',
        fog: false,
        depthWrite: false,
      }),
    );
    this.moonDisc.frustumCulled = false;
    this.root.add(this.moonDisc);

    // 4. Twinkling Night Starfield
    const starPositions = new Float32Array(500 * 3);
    for (let i = 0; i < 500; i++) {
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(0.12 + rand() * 0.88);
      const r = 148;
      starPositions[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
      starPositions[i * 3 + 1] = Math.cos(phi) * r;
      starPositions[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    this.stars = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({
        color: '#eef6ff',
        size: 1.15,
        transparent: true,
        opacity: 0.0,
        fog: false,
        depthWrite: false,
      }),
    );
    this.stars.frustumCulled = false;
    this.root.add(this.stars);

    // 5. Atmospheric Rain Streaks (activates during overcast/mire/Blood Moon storm)
    this.rainPositions = new Float32Array(this.rainCount * 6);
    for (let i = 0; i < this.rainCount; i++) {
      const rx = (rand() - 0.5) * 34;
      const ry = rand() * 22;
      const rz = (rand() - 0.5) * 34;
      this.rainPositions[i * 6] = rx;
      this.rainPositions[i * 6 + 1] = ry;
      this.rainPositions[i * 6 + 2] = rz;
      this.rainPositions[i * 6 + 3] = rx - 0.06;
      this.rainPositions[i * 6 + 4] = ry + 0.85;
      this.rainPositions[i * 6 + 5] = rz;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    this.rainLines = new THREE.LineSegments(
      rainGeo,
      new THREE.LineBasicMaterial({
        color: '#9db8d4',
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      }),
    );
    this.rainLines.frustumCulled = false;
    this.rainLines.visible = false;
    this.root.add(this.rainLines);

    scene.add(this.root);
  }

  public update(
    dt: number,
    camPos: THREE.Vector3,
    sunAngle: number,
    dayFactor: number,
    isBloodMoon: boolean,
    isRaining: boolean,
    biomeFogHex: string,
    biomeSkyHex: string,
  ): { horizonColor: THREE.Color } {
    this.skyDome.position.copy(camPos);
    this.stars.position.copy(camPos);

    const sunDir = new THREE.Vector3(
      Math.cos(sunAngle) * 0.72,
      Math.sin(sunAngle),
      0.52,
    ).normalize();

    // Sun & Moon positions
    this.sunDisc.position.copy(camPos).addScaledVector(sunDir, 138);
    this.sunDisc.lookAt(camPos);
    this.sunDisc.visible = sunDir.y > -0.15;

    this.moonDisc.position.copy(camPos).addScaledVector(sunDir, -138);
    this.moonDisc.lookAt(camPos);
    this.moonDisc.visible = sunDir.y < 0.25 || isBloodMoon;
    (this.moonDisc.material as THREE.MeshBasicMaterial).color.set(
      isBloodMoon ? '#ff331f' : '#dce8ff',
    );

    // Rich Sky Zenith & Horizon Gradient
    const dusk = Math.max(0, 1 - Math.abs(sunDir.y) * 3.2);
    const zenith = new THREE.Color('#1c5594').lerp(new THREE.Color('#09101d'), 1 - dayFactor);
    const horizon = new THREE.Color(biomeSkyHex)
      .lerp(new THREE.Color('#e08a52'), dusk * 0.55)
      .lerp(new THREE.Color(biomeFogHex), 0.35)
      .multiplyScalar(0.22 + dayFactor * 0.78);

    if (isBloodMoon) {
      zenith.lerp(new THREE.Color('#2a0507'), 0.85);
      horizon.lerp(new THREE.Color('#6b1111'), 0.82);
    }

    this.skyMat.uniforms.uZenith.value.copy(zenith);
    this.skyMat.uniforms.uHorizon.value.copy(horizon);
    this.skyMat.uniforms.uGround.value.copy(horizon).multiplyScalar(0.38);

    // Stars fade in cleanly at night
    (this.stars.material as THREE.PointsMaterial).opacity = Math.max(0, (1 - dayFactor) * 0.9);

    // Volumetric 3D Cloud Drift & Dynamic Lighting Tint
    if (isBloodMoon) {
      this.cloudMat.color.set('#5a2626');
      this.cloudMat.emissive.set('#8f1d1d');
      this.cloudMat.emissiveIntensity = 0.45;
    } else if (dusk > 0.35) {
      this.cloudMat.color.set('#ffdfc2');
      this.cloudMat.emissive.set('#a85934');
      this.cloudMat.emissiveIntensity = 0.32;
    } else if (dayFactor > 0.4) {
      this.cloudMat.color.set('#f5f9ff');
      this.cloudMat.emissive.set('#7a9ec2');
      this.cloudMat.emissiveIntensity = 0.22;
    } else {
      this.cloudMat.color.set('#37465c');
      this.cloudMat.emissive.set('#141c2b');
      this.cloudMat.emissiveIntensity = 0.18;
    }

    for (let i = 0; i < this.clouds.length; i++) {
      const c = this.clouds[i];
      c.x += c.speed * dt;
      if (c.x > 105) c.x = -105;
      _pos.set(c.x, c.y, c.z);
      _scale.set(c.sx, c.sy, c.sz);
      _mat4.compose(_pos, _quat.identity(), _scale);
      this.cloudMesh.setMatrixAt(i, _mat4);
    }
    this.cloudMesh.instanceMatrix.needsUpdate = true;

    // Rain / Storm streaks
    this.rainLines.visible = isRaining || isBloodMoon;
    if (this.rainLines.visible) {
      (this.rainLines.material as THREE.LineBasicMaterial).color.set(
        isBloodMoon ? '#ff7c5c' : '#a8c4de',
      );
      const attr = this.rainLines.geometry.attributes.position as THREE.BufferAttribute;
      const fallSpeed = isBloodMoon ? 8 : 26;
      for (let i = 0; i < this.rainCount; i++) {
        const o = i * 6;
        let y = this.rainPositions[o + 1] - fallSpeed * dt;
        if (y < 0) y += 22;
        this.rainPositions[o + 1] = y;
        this.rainPositions[o + 4] = y + (isBloodMoon ? 0.25 : 0.85);
      }
      this.rainLines.position.set(camPos.x, camPos.y - 6, camPos.z);
      attr.needsUpdate = true;
    }

    return { horizonColor: horizon };
  }

  public dispose(): void {
    this.skyDome.geometry.dispose();
    this.skyMat.dispose();
    this.cloudMesh.geometry.dispose();
    this.cloudMat.dispose();
    this.sunDisc.geometry.dispose();
    (this.sunDisc.material as THREE.Material).dispose();
    this.moonDisc.geometry.dispose();
    (this.moonDisc.material as THREE.Material).dispose();
    this.stars.geometry.dispose();
    (this.stars.material as THREE.Material).dispose();
    this.rainLines.geometry.dispose();
    (this.rainLines.material as THREE.Material).dispose();
  }
}
