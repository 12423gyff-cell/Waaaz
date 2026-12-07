// Ported & Enhanced Horror Survival Mechanics (from Facility 13 Godot Architecture) + PS5 Gamepad Dual-Zone & Haptics
import * as THREE from 'three';

export interface HorrorState {
  flashlightOn: boolean;
  battery: number;         // 0..100
  batteryDeadLock: boolean;
  flickerIntensity: number; // 0..1 multiplier for flashlight SpotLight
  sanity: number;          // 0..100 (drops in pitch darkness or Stalker proximity)
  heartbeatRate: number;   // beats per second
  vignetteAlpha: number;   // 0..0.75
  keysHeld: string[];
}

export class HorrorSurvivalSystem {
  state: HorrorState = {
    flashlightOn: true,
    battery: 100,
    batteryDeadLock: false,
    flickerIntensity: 1,
    sanity: 100,
    heartbeatRate: 0,
    vignetteAlpha: 0,
    keysHeld: [],
  };

  private flickerPhase = 0;

  toggleFlashlight(): boolean {
    if (this.state.batteryDeadLock) {
      this.state.flashlightOn = false;
      return false;
    }
    this.state.flashlightOn = !this.state.flashlightOn;
    return this.state.flashlightOn;
  }

  addBattery(amount = 45) {
    this.state.battery = Math.min(100, this.state.battery + amount);
    if (this.state.battery >= 15) this.state.batteryDeadLock = false;
  }

  addKey(keyId: string) {
    if (!this.state.keysHeld.includes(keyId)) this.state.keysHeld.push(keyId);
  }

  hasKey(keyId: string): boolean {
    return this.state.keysHeld.includes(keyId);
  }

  update(dt: number, menace: number, hpRatio: number, isDark: boolean, nearestStalkerDist: number) {
    const s = this.state;
    this.flickerPhase += dt * 19;

    // 1. Flashlight Battery Drain & Passive Crank Recharge
    if (s.flashlightOn) {
      s.battery = Math.max(0, s.battery - 1.4 * dt);
      if (s.battery <= 0) {
        s.flashlightOn = false;
        s.batteryDeadLock = true;
      }
    } else {
      s.battery = Math.min(100, s.battery + 0.9 * dt);
      if (s.batteryDeadLock && s.battery >= 15) {
        s.batteryDeadLock = false;
      }
    }

    // Flicker below 25% battery
    if (!s.flashlightOn) {
      s.flickerIntensity = 0;
    } else if (s.battery < 25) {
      const noise = Math.sin(this.flickerPhase) * Math.sin(this.flickerPhase * 2.7);
      s.flickerIntensity = noise > 0.35 ? 0.25 : 0.85;
    } else {
      s.flickerIntensity = 1;
    }

    // 2. Sanity & Dread Scaling (darkness + Stalker proximity + Menace)
    const stalkerFactor = nearestStalkerDist < 18 ? (1 - nearestStalkerDist / 18) * 6 : 0;
    const darkDrain = isDark && !s.flashlightOn ? 2.4 : 0;
    const menaceDrain = menace > 65 ? ((menace - 65) / 35) * 2.5 : 0;
    const drain = stalkerFactor + darkDrain + menaceDrain;

    if (drain > 0.1) {
      s.sanity = Math.max(0, s.sanity - drain * dt);
    } else {
      s.sanity = Math.min(100, s.sanity + 3.2 * dt);
    }

    const stress = Math.max(1 - s.sanity / 100, hpRatio < 0.35 ? (0.35 - hpRatio) / 0.35 : 0, menace > 65 ? (menace - 65) / 35 : 0);
    s.heartbeatRate = stress > 0.2 ? 0.9 + stress * 1.4 : 0;
    s.vignetteAlpha = Math.min(0.72, stress * 0.65);
  }

  /** Check if the player's active flashlight beam hits a Stalker within 16m (triggers flinch) */
  isBeamHittingTarget(camPos: THREE.Vector3, camForward: THREE.Vector3, targetPos: THREE.Vector3, maxRange = 16): boolean {
    if (!this.state.flashlightOn || this.state.flickerIntensity < 0.4) return false;
    const toTarget = targetPos.clone().sub(camPos);
    const dist = toTarget.length();
    if (dist > maxRange || dist < 0.5) return false;
    toTarget.divideScalar(dist);
    return camForward.dot(toTarget) > 0.92; // ~23-degree cone
  }
}

/** PS5-Grade Gamepad Controller: Dual-Zone Aim Curve + Deadzone + Haptic Feedback */
export class GamepadController {
  deadzone = 0.14;
  aimSpeed = 2.6;

  poll(dt: number): { moveX: number; moveY: number; lookX: number; lookY: number; fire: boolean; ads: boolean; jump: boolean; parry: boolean; sprint: boolean; interact: boolean; flashlight: boolean } | null {
    const pads = navigator.getGamepads?.();
    const gp = pads ? Array.from(pads).find((p) => p && p.connected) : null;
    if (!gp) return null;

    const applyCurve = (v: number) => {
      const abs = Math.abs(v);
      if (abs < this.deadzone) return 0;
      const norm = (abs - this.deadzone) / (1 - this.deadzone);
      // Dual-zone: smooth precision inner zone, fast outer turn boost
      const curved = norm < 0.78 ? Math.pow(norm / 0.78, 1.8) * 0.65 : 0.65 + ((norm - 0.78) / 0.22) * 0.85;
      return Math.sign(v) * curved;
    };

    return {
      moveX: applyCurve(gp.axes[0] ?? 0),
      moveY: applyCurve(gp.axes[1] ?? 0),
      lookX: applyCurve(gp.axes[2] ?? 0) * this.aimSpeed * dt,
      lookY: applyCurve(gp.axes[3] ?? 0) * this.aimSpeed * dt,
      ads: (gp.buttons[6]?.value ?? 0) > 0.25,       // L2
      fire: (gp.buttons[7]?.value ?? 0) > 0.25,      // R2
      jump: !!gp.buttons[0]?.pressed,                // Cross / A
      parry: !!gp.buttons[4]?.pressed,               // L1
      sprint: !!gp.buttons[10]?.pressed,             // L3
      interact: !!gp.buttons[2]?.pressed,            // Square / X
      flashlight: !!gp.buttons[12]?.pressed,         // D-pad Up
    };
  }

  rumble(strong = 0.5, weak = 0.3, durationMs = 120) {
    const pads = navigator.getGamepads?.();
    const gp = pads ? Array.from(pads).find((p) => p && p.connected) : null;
    const act = (gp as any)?.vibrationActuator;
    if (act?.playEffect) {
      act.playEffect('dual-rumble', {
        startDelay: 0,
        duration: durationMs,
        strongMagnitude: Math.min(1, Math.max(0, strong)),
        weakMagnitude: Math.min(1, Math.max(0, weak)),
      }).catch(() => {});
    }
  }
}
