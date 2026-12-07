/**
 * Hybrid Real Horror WAV + Procedural Web Audio + Character Voice Engine for Voxel Fury.
 * Uses real horror WAV samples installed in /public/audio/horror/ plus punchy Web Audio gunfire/melee
 * synthesis and Gemini TTS + Web Speech character voiceovers.
 */

export type HorrorSfxName =
  | 'ambient_drone'
  | 'blip'
  | 'door_creak'
  | 'door_locked'
  | 'enemy_growl'
  | 'enemy_step'
  | 'escape_sting'
  | 'flicker'
  | 'footstep_1'
  | 'footstep_2'
  | 'footstep_3'
  | 'footstep_4'
  | 'heartbeat'
  | 'jumpscare'
  | 'note_rustle'
  | 'pickup';

const HORROR_SFX_LIST: HorrorSfxName[] = [
  'ambient_drone',
  'blip',
  'door_creak',
  'door_locked',
  'enemy_growl',
  'enemy_step',
  'escape_sting',
  'flicker',
  'footstep_1',
  'footstep_2',
  'footstep_3',
  'footstep_4',
  'heartbeat',
  'jumpscare',
  'note_rustle',
  'pickup',
];

class VoxelSoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private noiseBuffer: AudioBuffer | null = null;
  private buffers = new Map<HorrorSfxName, AudioBuffer>();
  private loadingStarted = false;

  // Looping horror ambience + danger heartbeat nodes
  private droneGain: GainNode | null = null;
  private droneStarted = false;
  private heartbeatGain: GainNode | null = null;
  private heartbeatStarted = false;
  private footstepIdx = 0;

  // Character voice playback & TTS cache
  private voiceCache = new Map<string, string>();
  private currentVoiceAudio: HTMLAudioElement | null = null;
  private voiceEnabled = true;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.buildNoiseBuffer();
      void this.preloadHorrorAssets();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private async preloadHorrorAssets(): Promise<void> {
    if (this.loadingStarted || !this.ctx) return;
    this.loadingStarted = true;
    const ctx = this.ctx;
    await Promise.all(
      HORROR_SFX_LIST.map(async (name) => {
        try {
          const resp = await fetch(`/audio/horror/${name}.wav`);
          if (!resp.ok) return;
          const arr = await resp.arrayBuffer();
          const decoded = await ctx.decodeAudioData(arr);
          this.buffers.set(name, decoded);
        } catch {
          // Graceful fallback to procedural synth if audio decoding fails
        }
      }),
    );
  }

  private buildNoiseBuffer(): void {
    if (!this.ctx) return;
    const len = this.ctx.sampleRate * 1.0;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
  }

  setMuted(mute: boolean): void {
    this.muted = mute;
    if (mute) {
      if (this.droneGain && this.ctx) {
        this.droneGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1);
      }
      if (this.heartbeatGain && this.ctx) {
        this.heartbeatGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1);
      }
      this.stopVoice();
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  setVoiceEnabled(enabled: boolean): void {
    this.voiceEnabled = enabled;
    if (!enabled) this.stopVoice();
  }

  private pitchJitter(base: number, pct = 0.08): number {
    return base * (1 + (Math.random() * 2 - 1) * pct);
  }

  public playHorrorSfx(name: HorrorSfxName, volume = 0.55, pitch = 1.0): boolean {
    const ctx = this.ensureContext();
    if (!ctx) return false;
    const buf = this.buffers.get(name);
    if (!buf) return false;

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = this.pitchJitter(pitch, 0.06);

    const gain = ctx.createGain();
    gain.gain.value = volume;

    src.connect(gain).connect(ctx.destination);
    src.start(ctx.currentTime);
    return true;
  }

  /**
   * Drives ambient horror drone & proximity/low-HP heartbeat cleanly during active gameplay.
   * dangerLevel: 0 (calm) .. 1 (extreme horror / zombie right behind you or low HP)
   */
  public updateHorrorAmbience(dangerLevel: number, active: boolean): void {
    if (this.muted || !active) {
      if (this.ctx) {
        if (this.droneGain) this.droneGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.25);
        if (this.heartbeatGain) this.heartbeatGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2);
      }
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx) return;

    // Ambient dark horror drone loop
    if (!this.droneStarted && this.buffers.has('ambient_drone')) {
      this.droneStarted = true;
      const src = ctx.createBufferSource();
      src.buffer = this.buffers.get('ambient_drone')!;
      src.loop = true;
      const g = ctx.createGain();
      g.gain.value = 0.0;
      src.connect(g).connect(ctx.destination);
      src.start(ctx.currentTime);
      this.droneGain = g;
    }
    if (this.droneGain) {
      const targetDrone = 0.09 + dangerLevel * 0.14;
      this.droneGain.gain.setTargetAtTime(targetDrone, ctx.currentTime, 0.4);
    }

    // Proximity / low HP horror heartbeat loop
    if (!this.heartbeatStarted && this.buffers.has('heartbeat')) {
      this.heartbeatStarted = true;
      const src = ctx.createBufferSource();
      src.buffer = this.buffers.get('heartbeat')!;
      src.loop = true;
      const g = ctx.createGain();
      g.gain.value = 0.0;
      src.connect(g).connect(ctx.destination);
      src.start(ctx.currentTime);
      this.heartbeatGain = g;
    }
    if (this.heartbeatGain) {
      const targetBeat = dangerLevel > 0.25 ? Math.min(0.55, (dangerLevel - 0.25) * 0.72) : 0;
      this.heartbeatGain.gain.setTargetAtTime(targetBeat, ctx.currentTime, 0.2);
    }
  }

  public stopVoice(): void {
    if (this.currentVoiceAudio) {
      this.currentVoiceAudio.pause();
      this.currentVoiceAudio = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore speech synth cancel errors
      }
    }
  }

  /**
   * Speaks a story character radio transmission using Gemini TTS (/api/ai/tts) with caching,
   * falling back seamlessly to browser Arabic SpeechSynthesis so voices work immediately.
   */
  public speakCharacterLine(opts: {
    id: string;
    textAr: string;
    voiceName: string;
    style: string;
  }): void {
    if (this.muted || !this.voiceEnabled || typeof window === 'undefined') return;
    this.stopVoice();
    this.playHorrorSfx('blip', 0.35, 1.05);

    const cached = this.voiceCache.get(opts.id);
    if (cached) {
      const audio = new Audio(cached);
      audio.volume = 0.85;
      this.currentVoiceAudio = audio;
      void audio.play().catch(() => {});
      return;
    }

    // Attempt high-quality Gemini TTS voiceover; fallback to native Arabic SpeechSynthesis on failure
    void (async () => {
      try {
        const controller = new AbortController();
        const timeout = window.setTimeout(() => controller.abort(), 6500);
        const resp = await fetch('/api/ai/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: opts.textAr,
            voiceName: opts.voiceName,
            style: opts.style,
            mode: 'single',
          }),
          signal: controller.signal,
        });
        window.clearTimeout(timeout);
        if (!resp.ok) throw new Error('TTS unavailable');
        const data = (await resp.json()) as { audioBase64?: string; mimeType?: string };
        if (!data.audioBase64) throw new Error('No audio');
        const url = `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`;
        this.voiceCache.set(opts.id, url);
        if (this.muted || !this.voiceEnabled) return;
        const audio = new Audio(url);
        audio.volume = 0.88;
        this.currentVoiceAudio = audio;
        await audio.play();
      } catch {
        // Instant Arabic SpeechSynthesis fallback
        if (this.muted || !this.voiceEnabled) return;
        if ('speechSynthesis' in window) {
          try {
            const utter = new SpeechSynthesisUtterance(opts.textAr);
            utter.lang = 'ar-SA';
            utter.rate = 1.02;
            utter.pitch = opts.voiceName === 'Kore' ? 1.15 : 0.88;
            utter.volume = 0.85;
            window.speechSynthesis.speak(utter);
          } catch {
            // Ignore headless browsers without TTS voices
          }
        }
      }
    })();
  }

  playFootstep(surface: 'dirt' | 'stone' | 'mud' | 'snow' = 'dirt'): void {
    const names: HorrorSfxName[] = ['footstep_1', 'footstep_2', 'footstep_3', 'footstep_4'];
    const name = names[this.footstepIdx++ % names.length];
    const pitchMap = { dirt: 0.95, stone: 1.18, mud: 0.72, snow: 1.28 };
    if (this.playHorrorSfx(name, 0.34, pitchMap[surface])) return;

    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const freqMap = { dirt: 320, stone: 740, mud: 210, snow: 950 };
    filter.frequency.setValueAtTime(this.pitchJitter(freqMap[surface], 0.12), t);
    filter.Q.value = 1.4;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.08, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);

    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(t);
    src.stop(t + 0.08);
  }

  playZombieGrowl(intensity = 0.45): void {
    if (this.playHorrorSfx('enemy_growl', intensity, 0.92)) return;
    this.playAlertCue('telegraph');
  }

  playJumpscare(): void {
    if (this.playHorrorSfx('jumpscare', 0.65, 1.0)) return;
    this.playAlertCue('blood_moon');
  }

  playMeleeSwing(heavy = false): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(heavy ? 320 : 620, t);
    filter.frequency.exponentialRampToValueAtTime(heavy ? 120 : 240, t + (heavy ? 0.24 : 0.14));
    filter.Q.value = 2.0;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(heavy ? 0.24 : 0.17, t + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, t + (heavy ? 0.25 : 0.15));

    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(t);
    src.stop(t + 0.26);
  }

  playMeleeHit(heavy = false, isFinisher = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = isFinisher ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(this.pitchJitter(isFinisher ? 210 : heavy ? 160 : 240), t);
    osc.frequency.exponentialRampToValueAtTime(42, t + (isFinisher ? 0.24 : 0.12));

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(isFinisher ? 0.34 : heavy ? 0.26 : 0.19, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + (isFinisher ? 0.26 : 0.13));

    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.27);
  }

  playPerfectParry(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;

    for (const freq of [1180, 1770, 2650]) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(this.pitchJitter(freq, 0.03), t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.92, t + 0.32);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.15, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.34);

      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.35);
    }
  }

  playFirearm(weaponId: string): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const t = ctx.currentTime;

    if (weaponId === 'compound_bow') {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(280, t);
      osc.frequency.exponentialRampToValueAtTime(95, t + 0.12);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.16, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      osc.connect(g).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.14);
      return;
    }

    const isShotgun = weaponId === 'pump_shotgun';
    const isSniper = weaponId === 'dmr_sniper';

    // High-energy ballistic crack
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(isShotgun ? 1900 : isSniper ? 3200 : 2500, t);
    filter.frequency.exponentialRampToValueAtTime(140, t + (isShotgun ? 0.32 : 0.17));

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(isShotgun ? 0.42 : isSniper ? 0.38 : 0.28, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + (isShotgun ? 0.34 : 0.19));

    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(t);
    src.stop(t + 0.35);

    // Metallic bolt snap
    const snap = ctx.createOscillator();
    snap.type = 'square';
    snap.frequency.setValueAtTime(this.pitchJitter(isShotgun ? 620 : 1240, 0.08), t);
    snap.frequency.exponentialRampToValueAtTime(180, t + 0.045);
    const snapG = ctx.createGain();
    snapG.gain.setValueAtTime(0.09, t);
    snapG.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    snap.connect(snapG).connect(ctx.destination);
    snap.start(t);
    snap.stop(t + 0.055);

    // Deep sub-bass punch
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(this.pitchJitter(isShotgun ? 115 : 155), t);
    sub.frequency.exponentialRampToValueAtTime(32, t + 0.14);
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(isShotgun ? 0.36 : 0.28, t);
    subGain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    sub.connect(subGain).connect(ctx.destination);
    sub.start(t);
    sub.stop(t + 0.16);
  }

  playBlockBreak(isPlace = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(this.pitchJitter(isPlace ? 260 : 140), t);
    osc.frequency.exponentialRampToValueAtTime(isPlace ? 180 : 65, t + 0.08);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);

    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.1);
  }

  playExplosion(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(800, t);
    filter.frequency.exponentialRampToValueAtTime(48, t + 0.58);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.44, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.62);

    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(t);
    src.stop(t + 0.64);
  }

  playAlertCue(kind: 'telegraph' | 'fury' | 'hurt' | 'heal' | 'blood_moon' | 'victory'): void {
    if (kind === 'heal' && this.playHorrorSfx('pickup', 0.48, 1.0)) return;
    if (kind === 'victory' && this.playHorrorSfx('escape_sting', 0.68, 1.0)) return;
    if (kind === 'blood_moon') {
      this.playHorrorSfx('jumpscare', 0.5, 0.82);
    }

    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();

    if (kind === 'telegraph') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, t);
      osc.frequency.linearRampToValueAtTime(420, t + 0.18);
      g.gain.setValueAtTime(0.08, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    } else if (kind === 'fury') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(120, t);
      osc.frequency.exponentialRampToValueAtTime(480, t + 0.35);
      g.gain.setValueAtTime(0.22, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
    } else if (kind === 'hurt') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(160, t);
      osc.frequency.exponentialRampToValueAtTime(55, t + 0.18);
      g.gain.setValueAtTime(0.28, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    } else if (kind === 'heal' || kind === 'victory') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, t);
      osc.frequency.exponentialRampToValueAtTime(880, t + 0.26);
      g.gain.setValueAtTime(0.16, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    } else {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(92, t);
      osc.frequency.linearRampToValueAtTime(74, t + 0.85);
      g.gain.setValueAtTime(0.26, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
    }

    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.92);
  }
}

export const soundEngine = new VoxelSoundEngine();
