import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GoogleGenAI } from '@google/genai';
import { Compass, Globe, Play, Send, Square } from 'lucide-react';

const PRESET_WORLDS = [
  {
    id: 'pinewood_outpost',
    label: 'Pinewood Fortified Gas Station',
    prompt:
      'First-person realistic voxel survival world in a misty pinewood forest at golden sunrise. Ahead stands a weathered concrete gas station fortified with timber barricades, barbed shock wire, and flickering amber work lights. Crisp PBR stone, moss, and wet asphalt textures.',
  },
  {
    id: 'ruined_urban',
    label: 'Ruined Urban Chokepoint',
    prompt:
      'First-person realistic voxel city avenue after collapse, wet reflective asphalt with rusted buses, shattered storefront glass, rooftop fire escapes for vertical parkour, and drifting amber dust under overcast skies.',
  },
  {
    id: 'frostpeak_bunker',
    label: 'Frostpeak Tundra Bunker',
    prompt:
      'First-person realistic voxel arctic tundra outpost with deep snow drifts, exposed volcanic stone ridges, a reinforced concrete bunker blast door, and northern aurora light over frozen pines.',
  },
  {
    id: 'blighted_mire',
    label: 'Blighted Mire Boardwalk',
    prompt:
      'First-person realistic voxel misty swamp with elevated timber boardwalks, murky reflective water, twisted dark roots, glowing toxic spores in dense atmospheric fog, and distant supply flare smoke.',
  },
];

const VALID_KEYS = new Map<string, string>([
  ['KeyW', 'key_w'],
  ['KeyA', 'key_a'],
  ['KeyS', 'key_s'],
  ['KeyD', 'key_d'],
  ['ArrowUp', 'arrow_up'],
  ['ArrowDown', 'arrow_down'],
  ['ArrowLeft', 'arrow_left'],
  ['ArrowRight', 'arrow_right'],
]);

const MAX_SESSION_SEC = 120;

interface GenieSessionHandle {
  send: (payload: Record<string, unknown>) => Promise<void> | void;
  receive: () => AsyncIterable<{ event_type?: string; status?: string; error?: string }>;
  complete: () => Promise<void>;
  getRemoteMediaStream?: () => MediaStream | null;
  remoteStream?: MediaStream | null;
}

export const GenieWorldPanel: React.FC = () => {
  const [prompt, setPrompt] = useState(PRESET_WORLDS[0].prompt);
  const [steerInput, setSteerInput] = useState('');
  const [status, setStatus] = useState<'idle' | 'connecting' | 'live' | 'stopping'>('idle');
  const [statusNote, setStatusNote] = useState('Ready to launch an interactive Genie 4 WebRTC world.');
  const [error, setError] = useState<string | null>(null);
  const [remainingSec, setRemainingSec] = useState(MAX_SESSION_SEC);
  const [steerCooldown, setSteerCooldown] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const sessionRef = useRef<GenieSessionHandle | null>(null);
  const pressedKeysRef = useRef<Set<string>>(new Set());
  const steerTimerRef = useRef<number | null>(null);
  const countdownRef = useRef<number | null>(null);

  const stopSession = useCallback(async () => {
    const active = sessionRef.current;
    sessionRef.current = null;
    if (countdownRef.current !== null) {
      window.clearInterval(countdownRef.current);
      countdownRef.current = null;
    }
    if (steerTimerRef.current !== null) {
      window.clearInterval(steerTimerRef.current);
      steerTimerRef.current = null;
    }
    pressedKeysRef.current.clear();

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }

    if (active) {
      setStatus('stopping');
      setStatusNote('Closing Genie 4 session cleanly...');
      try {
        await active.complete();
      } catch {
        // Ensure UI always settles back to idle
      }
    }
    setStatus('idle');
    setRemainingSec(MAX_SESSION_SEC);
    setStatusNote('Session ended cleanly. Select a biome prompt or launch again.');
  }, []);

  // Mandatory billing safety: always call session.complete() on unmount
  useEffect(() => {
    return () => {
      if (countdownRef.current !== null) window.clearInterval(countdownRef.current);
      if (steerTimerRef.current !== null) window.clearInterval(steerTimerRef.current);
      const active = sessionRef.current;
      sessionRef.current = null;
      if (active) {
        void active.complete().catch(() => {});
      }
    };
  }, []);

  const sendKeyEvent = useCallback((actionType: 'key_down' | 'key_up', keyName: string) => {
    const active = sessionRef.current;
    if (!active) return;
    try {
      void active.send({
        event_type: 'user_action',
        action: {
          [actionType]: { key: keyName },
        },
      });
    } catch {
      // Ignore transient send errors during disconnect
    }
  }, []);

  // Bind WASD / Arrow movement strictly when live + release all keys on window blur
  useEffect(() => {
    if (status !== 'live') return;

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      const mapped = VALID_KEYS.get(e.code);
      if (!mapped) return;
      e.preventDefault();
      if (e.repeat || pressedKeysRef.current.has(mapped)) return;
      pressedKeysRef.current.add(mapped);
      sendKeyEvent('key_down', mapped);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const mapped = VALID_KEYS.get(e.code);
      if (!mapped) return;
      if (!pressedKeysRef.current.has(mapped)) return;
      pressedKeysRef.current.delete(mapped);
      sendKeyEvent('key_up', mapped);
    };

    const onBlur = () => {
      for (const k of pressedKeysRef.current) {
        sendKeyEvent('key_up', k);
      }
      pressedKeysRef.current.clear();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      onBlur();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [status, sendKeyEvent]);

  const startSession = async () => {
    if (status !== 'idle') return;
    setError(null);
    setStatus('connecting');
    setStatusNote('Minting ephemeral Genie 4 WebRTC session on server...');

    try {
      const resp = await fetch('/api/genie/session', { method: 'POST' });
      const data = (await resp.json()) as {
        interactionId?: string;
        authToken?: string;
        error?: string;
      };
      if (!resp.ok || !data.interactionId || !data.authToken) {
        throw new Error(data.error || 'Failed to mint Genie 4 session.');
      }

      setStatusNote('Establishing WebRTC video stream to models/genie-4...');
      const browserClient = new GoogleGenAI({
        apiKey: data.authToken,
        apiVersion: 'v1beta',
      });

      const interactionsApi = browserClient.interactions as unknown as {
        connect: (
          id: string,
          opts: { transport: 'webrtc'; onTrack?: (e: RTCTrackEvent) => void },
        ) => Promise<GenieSessionHandle>;
      };

      const session = await interactionsApi.connect(data.interactionId, {
        transport: 'webrtc',
        onTrack: (ev: RTCTrackEvent) => {
          if (videoRef.current && ev.streams[0]) {
            videoRef.current.srcObject = ev.streams[0];
            void videoRef.current.play().catch(() => {});
          }
        },
      });

      sessionRef.current = session;

      const stream = session.getRemoteMediaStream?.() ?? session.remoteStream ?? null;
      if (videoRef.current && stream) {
        videoRef.current.srcObject = stream;
        void videoRef.current.play().catch(() => {});
      }

      // Send world_setup — strictly NO "type" field inside world_prompt
      await session.send({
        event_type: 'world_setup',
        world_prompt: {
          text: prompt.trim(),
        },
      });

      setStatus('live');
      setRemainingSec(MAX_SESSION_SEC);
      setStatusNote('Live WebRTC world active. Use WASD or Arrow keys to explore.');

      countdownRef.current = window.setInterval(() => {
        setRemainingSec((prev) => {
          if (prev <= 1) {
            void stopSession();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

      // Continuously drain session.receive() until close/error
      void (async () => {
        try {
          for await (const ev of session.receive()) {
            if (ev?.error) {
              setError(ev.error);
            }
          }
        } catch (err) {
          if (sessionRef.current === session) {
            setError(err instanceof Error ? err.message : 'Genie 4 stream interrupted.');
          }
        } finally {
          if (sessionRef.current === session) {
            await stopSession();
          }
        }
      })();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start Genie 4 world.');
      setStatus('idle');
      setStatusNote('Unable to connect to Genie 4.');
    }
  };

  // Mid-session world steering: 10x at 150ms interval with 2s cooldown
  const triggerSteer = (instruction: string) => {
    const clean = instruction.trim();
    if (!clean || status !== 'live' || steerCooldown || !sessionRef.current) return;
    setSteerCooldown(true);
    setStatusNote(`Steering world: "${clean}"`);

    let sentCount = 0;
    steerTimerRef.current = window.setInterval(() => {
      if (!sessionRef.current || sentCount >= 10) {
        if (steerTimerRef.current !== null) {
          window.clearInterval(steerTimerRef.current);
          steerTimerRef.current = null;
        }
        window.setTimeout(() => setSteerCooldown(false), 2000);
        return;
      }
      sentCount += 1;
      void sessionRef.current.send({
        event_type: 'user_action',
        action: { text: clean },
      });
    }, 150);
  };

  const holdPadKey = (keyName: string, down: boolean) => {
    if (status !== 'live') return;
    if (down) {
      if (!pressedKeysRef.current.has(keyName)) {
        pressedKeysRef.current.add(keyName);
        sendKeyEvent('key_down', keyName);
      }
    } else if (pressedKeysRef.current.has(keyName)) {
      pressedKeysRef.current.delete(keyName);
      sendKeyEvent('key_up', keyName);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* Left 8 cols: WebRTC Interactive Video Viewport */}
      <div className="lg:col-span-8 flex flex-col gap-3">
        <div className="relative aspect-video bg-[#070a10] border border-slate-700 overflow-hidden flex items-center justify-center">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className={`w-full h-full object-cover ${status === 'live' ? 'block' : 'hidden'}`}
          />
          {status !== 'live' && (
            <div className="text-center px-6 max-w-md">
              <Globe className="w-10 h-10 text-sky-400 mx-auto mb-2.5" />
              <div className="text-sm font-black uppercase tracking-wider text-white">
                Genie 4 Real-Time Interactive World
              </div>
              <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
                Stream a real-time playable voxel world via WebRTC (models/genie-4). Control
                movement live with WASD/Arrows or steer weather and events mid-session.
              </p>
            </div>
          )}
          <div className="absolute top-2.5 left-2.5 px-2.5 py-1 bg-[#0b1019]/92 border border-slate-700 text-[11px] font-bold uppercase text-slate-200 tabular-nums">
            {status === 'live' ? `LIVE WEBRTC · ${remainingSec}s` : status.toUpperCase()}
          </div>
        </div>

        {/* Status & Error */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#0b1019] border border-slate-800 text-xs">
          <span className="text-slate-300 font-medium">{statusNote}</span>
          {status === 'live' && (
            <button
              type="button"
              onClick={() => void stopSession()}
              className="px-3 py-1 bg-red-600 hover:bg-red-500 text-white font-black uppercase text-[11px] flex items-center gap-1.5 cursor-pointer"
            >
              <Square className="w-3 h-3 fill-white" /> End World Session
            </button>
          )}
        </div>

        {error && (
          <div className="px-3 py-2 bg-red-950/60 border border-red-500/60 text-xs text-red-200">
            {error}
          </div>
        )}

        {/* Mid-session Steering Bar */}
        <div className="bg-[#0b1019] border border-slate-800 p-3 flex flex-col gap-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
            <Compass className="w-3.5 h-3.5" />
            <span>Mid-Session World Steering</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {['Blood Moon storm rolls in', 'Trigger supply flare drop', 'Dawn fog clears to bright sun'].map(
              (quick) => (
                <button
                  key={quick}
                  type="button"
                  disabled={status !== 'live' || steerCooldown}
                  onClick={() => triggerSteer(quick)}
                  className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 disabled:opacity-45 text-[11px] font-bold text-slate-200 cursor-pointer disabled:cursor-not-allowed"
                >
                  {quick}
                </button>
              ),
            )}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={steerInput}
              onChange={(e) => setSteerInput(e.target.value)}
              placeholder="Steer active world (e.g., Heavy rain starts falling over the barricades)..."
              className="flex-1 px-3 py-1.5 bg-[#121926] border border-slate-700 text-xs text-white placeholder:text-slate-500"
            />
            <button
              type="button"
              disabled={status !== 'live' || steerCooldown || !steerInput.trim()}
              onClick={() => {
                triggerSteer(steerInput);
                setSteerInput('');
              }}
              className="px-3 py-1.5 bg-sky-500 hover:bg-sky-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-black uppercase text-xs flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
            >
              <Send className="w-3.5 h-3.5" /> Steer
            </button>
          </div>
        </div>
      </div>

      {/* Right 4 cols: Biome Presets, Prompt & Touch Movement Pad */}
      <div className="lg:col-span-4 flex flex-col gap-3 bg-[#0b1019] border border-slate-800 p-3.5">
        <div className="text-xs font-black uppercase tracking-wider text-amber-400">
          World Setup Prompt
        </div>
        <div className="grid grid-cols-1 gap-1.5">
          {PRESET_WORLDS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              disabled={status !== 'idle'}
              onClick={() => setPrompt(preset.prompt)}
              className="text-left px-2.5 py-2 bg-[#121926] hover:bg-[#1a2436] disabled:opacity-50 border border-slate-800 text-xs font-bold text-slate-200 cursor-pointer"
            >
              {preset.label}
            </button>
          ))}
        </div>

        <textarea
          rows={5}
          value={prompt}
          disabled={status !== 'idle'}
          onChange={(e) => setPrompt(e.target.value)}
          className="w-full p-2.5 bg-[#121926] border border-slate-700 text-xs text-slate-100 leading-relaxed resize-none"
        />

        <button
          type="button"
          disabled={status !== 'idle' || !prompt.trim()}
          onClick={() => void startSession()}
          className="w-full py-2.5 bg-sky-500 hover:bg-sky-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-black uppercase tracking-wider text-xs flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
        >
          <Play className="w-4 h-4 fill-current" />
          <span>{status === 'connecting' ? 'Connecting WebRTC...' : 'Launch Genie 4 World'}</span>
        </button>

        {/* On-screen WASD / Look controls for touch or mouse users */}
        <div className="mt-1 pt-3 border-t border-slate-800">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">
            Direct Movement & Camera Controls (WASD + Arrows)
          </div>
          <div className="grid grid-cols-3 gap-1 max-w-[168px] mx-auto">
            <div />
            <button
              type="button"
              disabled={status !== 'live'}
              onPointerDown={() => holdPadKey('key_w', true)}
              onPointerUp={() => holdPadKey('key_w', false)}
              onPointerLeave={() => holdPadKey('key_w', false)}
              className="py-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-white font-black text-xs"
            >
              W
            </button>
            <div />
            <button
              type="button"
              disabled={status !== 'live'}
              onPointerDown={() => holdPadKey('key_a', true)}
              onPointerUp={() => holdPadKey('key_a', false)}
              onPointerLeave={() => holdPadKey('key_a', false)}
              className="py-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-white font-black text-xs"
            >
              A
            </button>
            <button
              type="button"
              disabled={status !== 'live'}
              onPointerDown={() => holdPadKey('key_s', true)}
              onPointerUp={() => holdPadKey('key_s', false)}
              onPointerLeave={() => holdPadKey('key_s', false)}
              className="py-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-white font-black text-xs"
            >
              S
            </button>
            <button
              type="button"
              disabled={status !== 'live'}
              onPointerDown={() => holdPadKey('key_d', true)}
              onPointerUp={() => holdPadKey('key_d', false)}
              onPointerLeave={() => holdPadKey('key_d', false)}
              className="py-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-white font-black text-xs"
            >
              D
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
