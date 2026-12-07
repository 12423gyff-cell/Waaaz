// Real-Time Seamless Cutscene & Dynamic Finisher Camera Director (Zero Black-Screen Transitions)
import * as THREE from 'three';
import cinematicsData from '../data/cinematics_config.json';

export type Lang = 'ar' | 'en';

export interface CinematicState {
  active: boolean;
  id: string | null;
  letterboxPct: number;
  subtitle: string;
  canSkip: boolean;
  skipProgress: number; // 0..1 when holding skip
  playerInvulnerable: boolean;
  timeScale: number;
}

export class CinematicDirector {
  private seqId: string | null = null;
  private elapsed = 0;
  private duration = 0;
  private skipHold = 0;
  private focusPos: THREE.Vector3 | null = null;
  private finisherTimer = 0;
  private finisherTarget: THREE.Vector3 | null = null;
  private onComplete?: () => void;

  state: CinematicState = {
    active: false,
    id: null,
    letterboxPct: 0,
    subtitle: '',
    canSkip: false,
    skipProgress: 0,
    playerInvulnerable: false,
    timeScale: 1,
  };

  play(sequenceId: string, lang: Lang = 'ar', focusPos?: THREE.Vector3, onComplete?: () => void): boolean {
    const seq = (cinematicsData.sequences as Record<string, any>)[sequenceId];
    if (!seq) return false;
    this.seqId = sequenceId;
    this.elapsed = 0;
    this.duration = seq.durationSec ?? 3.5;
    this.skipHold = 0;
    this.focusPos = focusPos ? focusPos.clone() : null;
    this.onComplete = onComplete;
    this.state = {
      active: true,
      id: sequenceId,
      letterboxPct: seq.letterboxPct ?? 10,
      subtitle: seq.subtitle?.[lang] ?? seq.subtitle?.en ?? '',
      canSkip: !!seq.skippable,
      skipProgress: 0,
      playerInvulnerable: !!seq.playerInvulnerable,
      timeScale: seq.slowMo ?? 1,
    };
    return true;
  }

  /** Trigger a short PS5-style dynamic close-up camera pulse during melee Finishers */
  triggerFinisherCam(targetPos: THREE.Vector3, durationSec = 0.75) {
    this.finisherTarget = targetPos.clone();
    this.finisherTimer = durationSec;
  }

  /** Update cutscene or finisher camera smoothly from real player camera pose */
  update(
    realDt: number,
    camera: THREE.PerspectiveCamera,
    playerEyePos: THREE.Vector3,
    playerYaw: number,
    playerPitch: number,
    baseFov: number,
    holdingSkip: boolean
  ): boolean {
    // 1. Dynamic Finisher Cam (non-blocking micro-cinematic)
    if (!this.state.active && this.finisherTimer > 0 && this.finisherTarget) {
      this.finisherTimer = Math.max(0, this.finisherTimer - realDt);
      const pulse = Math.sin((this.finisherTimer / 0.75) * Math.PI);
      camera.fov = THREE.MathUtils.lerp(baseFov, baseFov - 14, pulse);
      camera.updateProjectionMatrix();
      const lookDir = this.finisherTarget.clone().sub(playerEyePos).normalize();
      const targetPos = playerEyePos.clone().addScaledVector(lookDir, 0.35 * pulse);
      camera.position.lerp(targetPos, Math.min(1, realDt * 14));
      camera.lookAt(this.finisherTarget);
      return false;
    }

    if (!this.state.active || !this.seqId) return false;

    const seq = (cinematicsData.sequences as Record<string, any>)[this.seqId];
    this.elapsed += realDt;

    if (this.state.canSkip && holdingSkip) {
      this.skipHold += realDt;
      this.state.skipProgress = Math.min(1, this.skipHold / 0.85);
      if (this.skipHold >= 0.85) {
        this.stop(camera, baseFov);
        return false;
      }
    } else {
      this.skipHold = Math.max(0, this.skipHold - realDt * 2);
      this.state.skipProgress = Math.min(1, this.skipHold / 0.85);
    }

    const tNorm = Math.min(1, this.elapsed / Math.max(0.01, this.duration));
    // Smooth blend back into player eye during final 22% of sequence
    const blendBack = tNorm > 0.78 ? (tNorm - 0.78) / 0.22 : 0;
    const smoothBack = blendBack * blendBack * (3 - 2 * blendBack);

    if (this.focusPos) {
      const angle = playerYaw + 0.45 * Math.sin(tNorm * Math.PI);
      const dist = THREE.MathUtils.lerp(5.8, 3.2, Math.sin(tNorm * Math.PI * 0.8));
      const desired = new THREE.Vector3(
        this.focusPos.x + Math.sin(angle) * dist,
        this.focusPos.y + 1.5 + 0.5 * tNorm,
        this.focusPos.z + Math.cos(angle) * dist
      );
      camera.position.lerpVectors(desired, playerEyePos, smoothBack);
      camera.lookAt(this.focusPos.x, this.focusPos.y + 1.1, this.focusPos.z);
    } else {
      const kfs = seq.keyframes ?? [];
      const first = kfs[0] ?? { offset: [0, 0, 0], fov: baseFov };
      const last = kfs[kfs.length - 1] ?? first;
      const off = new THREE.Vector3(
        THREE.MathUtils.lerp(first.offset?.[0] ?? 0, last.offset?.[0] ?? 0, tNorm),
        THREE.MathUtils.lerp(first.offset?.[1] ?? 0, last.offset?.[1] ?? 0, tNorm),
        THREE.MathUtils.lerp(first.offset?.[2] ?? 0, last.offset?.[2] ?? 0, tNorm)
      );
      const desired = playerEyePos.clone().add(off);
      camera.position.lerpVectors(desired, playerEyePos, smoothBack);
      camera.rotation.order = 'YXZ';
      camera.rotation.y = playerYaw + THREE.MathUtils.lerp(first.yawOffset ?? 0, 0, tNorm);
      camera.rotation.x = THREE.MathUtils.lerp(first.pitch ?? playerPitch, playerPitch, tNorm);
      camera.rotation.z = THREE.MathUtils.lerp(-0.08, 0, tNorm);
    }

    const targetFov = THREE.MathUtils.lerp(seq.keyframes?.[0]?.fov ?? baseFov - 10, baseFov, smoothBack);
    camera.fov = targetFov;
    camera.updateProjectionMatrix();
    this.state.letterboxPct = (seq.letterboxPct ?? 10) * (1 - smoothBack);

    if (this.elapsed >= this.duration) {
      this.stop(camera, baseFov);
      return false;
    }
    return true;
  }

  stop(camera: THREE.PerspectiveCamera, baseFov: number) {
    this.seqId = null;
    this.focusPos = null;
    this.state = {
      active: false,
      id: null,
      letterboxPct: 0,
      subtitle: '',
      canSkip: false,
      skipProgress: 0,
      playerInvulnerable: false,
      timeScale: 1,
    };
    camera.fov = baseFov;
    camera.updateProjectionMatrix();
    const cb = this.onComplete;
    this.onComplete = undefined;
    cb?.();
  }
}
