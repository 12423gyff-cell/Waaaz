import React from 'react';
import { Globe, Play, Radio } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';

interface TitleOverlayProps {
  bestScore: number;
  onStart: () => void;
  onOpenGenie: () => void;
  onOpenCommandCenter: () => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  bestScore,
  onStart,
  onOpenGenie,
  onOpenCommandCenter,
}) => {
  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between p-6 sm:p-10 pointer-events-none"
      style={{
        background:
          'linear-gradient(105deg, rgba(8,12,18,0.82) 0%, rgba(8,12,18,0.44) 42%, rgba(8,12,18,0.08) 72%, rgba(8,12,18,0.52) 100%)',
      }}
    >
      {/* Compact top-right Mobile / Android APK Install action */}
      <div className="fixed top-4 right-4 sm:top-6 sm:right-6 pointer-events-auto z-30">
        <PWAInstallButton compact />
      </div>

      {/* Left-third asymmetric tactical title lockup over calm negative space */}
      <div className="max-w-lg mt-6 sm:mt-12 pointer-events-auto">
        {/* Custom inline SVG VOXEL FURY Emblem */}
        <svg
          viewBox="0 0 420 132"
          className="w-full max-w-[390px] h-auto drop-shadow-[0_6px_18px_rgba(0,0,0,0.85)]"
          role="img"
          aria-label="Voxel Fury"
        >
          {/* Voxel tactical crest icon */}
          <g transform="translate(8, 14)">
            <polygon
              points="44,4 82,24 82,70 44,92 6,70 6,24"
              fill="#111824"
              stroke="#f59e0b"
              strokeWidth="4"
            />
            <polygon points="44,16 70,30 44,44 18,30" fill="#f59e0b" />
            <polygon points="18,34 42,48 42,78 18,64" fill="#d97706" />
            <polygon points="70,34 46,48 46,78 70,64" fill="#ef4444" />
            {/* Crosshair notch */}
            <rect x="42" y="0" width="4" height="10" fill="#fef3c7" />
            <rect x="42" y="86" width="4" height="10" fill="#fef3c7" />
          </g>
          {/* Display lettering */}
          <text
            x="104"
            y="62"
            fill="#f8fafc"
            fontSize="50"
            fontWeight="900"
            letterSpacing="3"
            fontFamily="system-ui, -apple-system, sans-serif"
            stroke="#090d14"
            strokeWidth="4"
            paintOrder="stroke fill"
          >
            VOXEL
          </text>
          <text
            x="104"
            y="112"
            fill="#f59e0b"
            fontSize="52"
            fontWeight="900"
            letterSpacing="6"
            fontFamily="system-ui, -apple-system, sans-serif"
            stroke="#090d14"
            strokeWidth="4"
            paintOrder="stroke fill"
          >
            FURY
          </text>
          <rect x="106" y="122" width="162" height="4" fill="#ef4444" />
          <rect x="274" y="122" width="44" height="4" fill="#f59e0b" />
        </svg>

        <p className="mt-3 text-sm sm:text-base text-slate-200/90 font-medium tracking-wide hud-text-shadow max-w-md">
          True First-Person Voxel Survival · Combat Fury Hit Timing · Menace Gauge Horde Defense
        </p>

        {bestScore > 0 && (
          <div className="mt-3 inline-flex items-center gap-2 px-3 py-1 bg-[#111824]/90 border border-amber-500/40 text-xs font-bold tracking-widest uppercase text-amber-300 tabular-nums">
            <span>BEST SCORE</span>
            <span className="text-white text-sm">{bestScore.toLocaleString()}</span>
          </div>
        )}

        {/* Primary Menu Actions (strictly <= 3 focused CTAs) */}
        <div className="mt-7 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStart();
            }}
            className="flex items-center justify-center gap-2.5 px-7 py-3.5 bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-slate-950 font-black tracking-wider uppercase text-base rounded-sm shadow-[0_6px_24px_rgba(245,158,11,0.38)] transition-transform active:scale-[0.98] cursor-pointer"
          >
            <Play className="w-5 h-5 fill-slate-950" />
            <span>Deploy Now</span>
          </button>

          <button
            type="button"
            onClick={onOpenGenie}
            className="flex items-center justify-center gap-2 px-5 py-3.5 bg-[#121926]/95 hover:bg-[#1a2436] text-sky-300 border border-sky-400/50 font-bold tracking-wider uppercase text-sm rounded-sm transition-colors cursor-pointer"
          >
            <Globe className="w-4 h-4" />
            <span>Genie 4 World</span>
          </button>

          <button
            type="button"
            onClick={onOpenCommandCenter}
            className="flex items-center justify-center gap-2 px-5 py-3.5 bg-[#121926]/95 hover:bg-[#1a2436] text-slate-100 border border-slate-600/80 font-bold tracking-wider uppercase text-sm rounded-sm transition-colors cursor-pointer"
          >
            <Radio className="w-4 h-4 text-amber-400" />
            <span>Command Center</span>
          </button>
        </div>
      </div>

      {/* Single flat borderless control-hint line in bottom safe margin */}
      <div className="w-full text-center text-xs sm:text-[13px] font-semibold tracking-wide text-slate-200/85 hud-text-shadow">
        WASD Move · LMB Attack / Mine · RMB Parry / ADS / Place · Q Dodge · F Fury · 1–8 Hotbar · Tab Bag · K Skills · C Command · Esc Pause
      </div>
    </div>
  );
};
