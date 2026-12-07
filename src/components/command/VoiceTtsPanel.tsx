import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Send, Volume2 } from 'lucide-react';

interface TranscriptEntry {
  id: number;
  role: 'player' | 'overwatch' | 'system';
  text: string;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToInt16Array(base64: string): Int16Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Int16Array(bytes.buffer);
}

export const VoiceTtsPanel: React.FC = () => {
  // --- Live Voice Conversation state (/ws/live -> gemini-4-live) ---
  const [liveState, setLiveState] = useState<'idle' | 'connecting' | 'live'>('idle');
  const [liveError, setLiveError] = useState<string | null>(null);
  const [liveInputText, setLiveInputText] = useState('');
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([
    {
      id: 1,
      role: 'system',
      text: 'Connect to OVERWATCH Live Voice (gemini-4-live) for real-time tactical combat & Killbox coaching.',
    },
  ]);

  const wsRef = useRef<WebSocket | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const micCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const playCtxRef = useRef<AudioContext | null>(null);
  const nextPlayTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const entryIdRef = useRef(2);

  // --- Gemini TTS Briefing state (/api/ai/tts) ---
  const [ttsMode, setTtsMode] = useState<'single' | 'dialogue'>('single');
  const [ttsVoice, setTtsVoice] = useState('Charon');
  const [ttsSecondVoice, setTtsSecondVoice] = useState('Kore');
  const [ttsStyle, setTtsStyle] = useState('Calm, authoritative tactical field commander');
  const [ttsText, setTtsText] = useState(
    'Perimeter breach detected near the Pinewood Gas Station. Reinforce the chokepoint with Shock Wire and hold your parry timing against the Breaker.',
  );
  const [ttsSecondText, setTtsSecondText] = useState(
    'Copy Commander. Menace Gauge is climbing past seventy-five. Deploying proximity mines at the doorway now.',
  );
  const [ttsLoading, setTtsLoading] = useState(false);
  const [ttsError, setTtsError] = useState<string | null>(null);
  const [ttsAudioUrl, setTtsAudioUrl] = useState<string | null>(null);

  const appendLog = useCallback((role: TranscriptEntry['role'], text: string) => {
    setTranscript((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.role === role && role !== 'system') {
        return [
          ...prev.slice(0, -1),
          { ...last, text: `${last.text}${text}` },
        ];
      }
      return [...prev.slice(-24), { id: entryIdRef.current++, role, text }];
    });
  }, []);

  const stopPlaybackQueue = useCallback(() => {
    for (const src of activeSourcesRef.current) {
      try {
        src.stop();
      } catch {
        // Ignore already stopped sources
      }
    }
    activeSourcesRef.current = [];
    if (playCtxRef.current) {
      nextPlayTimeRef.current = playCtxRef.current.currentTime;
    }
  }, []);

  const enqueuePcm24k = useCallback((base64Pcm: string) => {
    if (!playCtxRef.current) {
      playCtxRef.current = new AudioContext({ sampleRate: 24000 });
    }
    const ctx = playCtxRef.current;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    const int16 = base64ToInt16Array(base64Pcm);
    const float32 = new Float32Array(int16.length);
    for (let i = 0; i < int16.length; i++) {
      float32[i] = int16[i] / 32768;
    }
    const buffer = ctx.createBuffer(1, float32.length, 24000);
    buffer.copyToChannel(float32, 0);

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(ctx.destination);

    const startAt = Math.max(ctx.currentTime + 0.01, nextPlayTimeRef.current);
    src.start(startAt);
    nextPlayTimeRef.current = startAt + buffer.duration;
    activeSourcesRef.current.push(src);
    src.onended = () => {
      activeSourcesRef.current = activeSourcesRef.current.filter((s) => s !== src);
    };
  }, []);

  const stopLiveVoice = useCallback(() => {
    stopPlaybackQueue();
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current = null;
    }
    if (micCtxRef.current) {
      void micCtxRef.current.close().catch(() => {});
      micCtxRef.current = null;
    }
    if (mediaStreamRef.current) {
      for (const track of mediaStreamRef.current.getTracks()) {
        track.stop();
      }
      mediaStreamRef.current = null;
    }
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setLiveState('idle');
  }, [stopPlaybackQueue]);

  useEffect(() => {
    return () => {
      stopLiveVoice();
      if (playCtxRef.current) {
        void playCtxRef.current.close().catch(() => {});
      }
    };
  }, [stopLiveVoice]);

  const startLiveVoice = async () => {
    if (liveState !== 'idle') return;
    setLiveError(null);
    setLiveState('connecting');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          sampleRate: 16000,
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
        },
      });
      mediaStreamRef.current = stream;

      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws/live`);
      wsRef.current = ws;

      ws.onopen = () => {
        const micCtx = new AudioContext({ sampleRate: 16000 });
        micCtxRef.current = micCtx;
        const source = micCtx.createMediaStreamSource(stream);
        const processor = micCtx.createScriptProcessor(2048, 1, 1);
        processorRef.current = processor;

        processor.onaudioprocess = (ev) => {
          if (ws.readyState !== WebSocket.OPEN) return;
          const input = ev.inputBuffer.getChannelData(0);
          const int16 = new Int16Array(input.length);
          for (let i = 0; i < input.length; i++) {
            const s = Math.max(-1, Math.min(1, input[i]));
            int16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
          }
          ws.send(JSON.stringify({ audio: arrayBufferToBase64(int16.buffer) }));
        };

        source.connect(processor);
        processor.connect(micCtx.destination);
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(String(event.data)) as {
            status?: string;
            audio?: string;
            inputTranscript?: string;
            outputTranscript?: string;
            interrupted?: boolean;
            error?: string;
          };
          if (data.status === 'connected') {
            setLiveState('live');
            appendLog('system', 'OVERWATCH voice uplink live. Speak now or type a tactical cue.');
          }
          if (data.interrupted) {
            stopPlaybackQueue();
          }
          if (data.audio) {
            enqueuePcm24k(data.audio);
          }
          if (data.inputTranscript) {
            appendLog('player', data.inputTranscript);
          }
          if (data.outputTranscript) {
            appendLog('overwatch', data.outputTranscript);
          }
          if (data.error) {
            setLiveError(data.error);
          }
        } catch {
          // Ignore malformed message
        }
      };

      ws.onerror = () => {
        setLiveError('Live WebSocket connection error.');
        stopLiveVoice();
      };

      ws.onclose = () => {
        stopLiveVoice();
      };
    } catch (err) {
      setLiveError(
        err instanceof Error
          ? err.message
          : 'Microphone access or Live API connection failed.',
      );
      stopLiveVoice();
    }
  };

  const sendLiveText = () => {
    const clean = liveInputText.trim();
    if (!clean || wsRef.current?.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(JSON.stringify({ text: clean }));
    appendLog('player', clean);
    setLiveInputText('');
  };

  const generateTts = async () => {
    if (!ttsText.trim() || ttsLoading) return;
    setTtsLoading(true);
    setTtsError(null);
    setTtsAudioUrl(null);
    try {
      const resp = await fetch('/api/ai/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: ttsText.trim(),
          voiceName: ttsVoice,
          style: ttsStyle,
          mode: ttsMode,
          secondSpeakerText: ttsMode === 'dialogue' ? ttsSecondText.trim() : undefined,
          secondVoiceName: ttsSecondVoice,
        }),
      });
      const data = (await resp.json()) as {
        audioBase64?: string;
        mimeType?: string;
        error?: string;
      };
      if (!resp.ok || !data.audioBase64) {
        throw new Error(data.error || 'TTS generation failed.');
      }
      // Unary WAV already includes the RIFF header — play directly without adding a header
      const url = `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`;
      setTtsAudioUrl(url);
    } catch (err) {
      setTtsError(err instanceof Error ? err.message : 'TTS request failed.');
    } finally {
      setTtsLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Left: Real-Time Gemini 4 Live Voice */}
      <div className="bg-[#0b1019] border border-slate-800 p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-black uppercase tracking-wider text-sky-400">
              OVERWATCH Live Voice (gemini-4-live)
            </div>
            <div className="text-[11px] text-slate-400">
              Full-duplex 16kHz mic input · 24kHz gapless voice reply
            </div>
          </div>
          {liveState === 'live' ? (
            <button
              type="button"
              onClick={stopLiveVoice}
              className="px-3.5 py-2 bg-red-600 hover:bg-red-500 text-white font-black uppercase text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <MicOff className="w-4 h-4" /> Disconnect
            </button>
          ) : (
            <button
              type="button"
              disabled={liveState === 'connecting'}
              onClick={() => void startLiveVoice()}
              className="px-3.5 py-2 bg-sky-500 hover:bg-sky-400 disabled:bg-slate-800 text-slate-950 font-black uppercase text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Mic className="w-4 h-4" />
              {liveState === 'connecting' ? 'Connecting...' : 'Start Live Voice'}
            </button>
          )}
        </div>

        {liveError && (
          <div className="px-3 py-2 bg-red-950/60 border border-red-500/60 text-xs text-red-200">
            {liveError}
          </div>
        )}

        <div className="flex-1 min-h-[220px] max-h-[290px] overflow-y-auto bg-[#070b12] border border-slate-800 p-3 flex flex-col gap-2">
          {transcript.map((item) => (
            <div
              key={item.id}
              className={`text-xs leading-relaxed px-2.5 py-1.5 ${
                item.role === 'player'
                  ? 'bg-sky-950/50 border-l-2 border-sky-400 text-sky-100'
                  : item.role === 'overwatch'
                    ? 'bg-amber-950/40 border-l-2 border-amber-400 text-amber-100'
                    : 'text-slate-400 italic'
              }`}
            >
              {item.role !== 'system' && (
                <span className="font-black uppercase text-[10px] mr-1.5">
                  {item.role === 'player' ? 'YOU:' : 'OVERWATCH:'}
                </span>
              )}
              {item.text}
            </div>
          ))}
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            value={liveInputText}
            onChange={(e) => setLiveInputText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') sendLiveText();
            }}
            placeholder="Send text prompt over active live voice channel..."
            className="flex-1 px-3 py-1.5 bg-[#121926] border border-slate-700 text-xs text-white placeholder:text-slate-500"
          />
          <button
            type="button"
            disabled={liveState !== 'live' || !liveInputText.trim()}
            onClick={sendLiveText}
            className="px-3 py-1.5 bg-sky-500 hover:bg-sky-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-black uppercase text-xs flex items-center gap-1 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" /> Send
          </button>
        </div>
      </div>

      {/* Right: Gemini TTS Tactical Briefing */}
      <div className="bg-[#0b1019] border border-slate-800 p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-black uppercase tracking-wider text-amber-400">
              Gemini TTS Radio Briefing
            </div>
            <div className="text-[11px] text-slate-400">
              {ttsMode === 'single'
                ? 'gemini-3.8-flash-lite-tts · Single Commander'
                : 'gemini-3.8-flash-tts · Dual-Speaker Radio Dialogue'}
            </div>
          </div>
          <div className="flex gap-1">
            {(['single', 'dialogue'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setTtsMode(m)}
                className={`px-2.5 py-1 text-[11px] font-black uppercase cursor-pointer ${
                  ttsMode === m
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {m === 'single' ? 'Single' : 'Dialogue'}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <label className="flex flex-col gap-1 text-[10px] font-bold uppercase text-slate-400">
            Commander Voice
            <select
              value={ttsVoice}
              onChange={(e) => setTtsVoice(e.target.value)}
              className="px-2 py-1.5 bg-[#121926] border border-slate-700 text-xs text-white"
            >
              {['Charon', 'Orus', 'Fenrir', 'Kore', 'Puck', 'Aoede'].map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          {ttsMode === 'dialogue' ? (
            <label className="flex flex-col gap-1 text-[10px] font-bold uppercase text-slate-400">
              Recon Voice
              <select
                value={ttsSecondVoice}
                onChange={(e) => setTtsSecondVoice(e.target.value)}
                className="px-2 py-1.5 bg-[#121926] border border-slate-700 text-xs text-white"
              >
                {['Kore', 'Aoede', 'Puck', 'Orus', 'Charon'].map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <label className="flex flex-col gap-1 text-[10px] font-bold uppercase text-slate-400">
              Delivery Style
              <input
                type="text"
                value={ttsStyle}
                onChange={(e) => setTtsStyle(e.target.value)}
                className="px-2 py-1.5 bg-[#121926] border border-slate-700 text-xs text-white"
              />
            </label>
          )}
        </div>

        <textarea
          rows={3}
          value={ttsText}
          onChange={(e) => setTtsText(e.target.value)}
          placeholder="Commander radio briefing script..."
          className="w-full p-2.5 bg-[#121926] border border-slate-700 text-xs text-slate-100 leading-relaxed resize-none"
        />

        {ttsMode === 'dialogue' && (
          <textarea
            rows={2}
            value={ttsSecondText}
            onChange={(e) => setTtsSecondText(e.target.value)}
            placeholder="Recon scout response..."
            className="w-full p-2.5 bg-[#121926] border border-slate-700 text-xs text-slate-100 leading-relaxed resize-none"
          />
        )}

        <button
          type="button"
          disabled={ttsLoading || !ttsText.trim()}
          onClick={() => void generateTts()}
          className="w-full py-2.5 bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-black uppercase text-xs flex items-center justify-center gap-2 cursor-pointer"
        >
          <Volume2 className="w-4 h-4" />
          <span>{ttsLoading ? 'Synthesizing Audio...' : 'Generate Tactical Audio'}</span>
        </button>

        {ttsError && (
          <div className="px-3 py-2 bg-red-950/60 border border-red-500/60 text-xs text-red-200">
            {ttsError}
          </div>
        )}

        {ttsAudioUrl && (
          <div className="bg-[#070b12] border border-amber-500/40 p-2.5">
            <div className="text-[10px] font-bold uppercase text-amber-300 mb-1.5">
              Generated Unary WAV Ready
            </div>
            <audio controls autoPlay src={ttsAudioUrl} className="w-full h-9" />
          </div>
        )}
      </div>
    </div>
  );
};
