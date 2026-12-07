import React, { useEffect, useRef, useState } from 'react';
import {
  Backpack,
  BookOpen,
  Compass,
  FileText,
  Flame,
  Flashlight,
  Globe,
  KeyRound,
  Pause,
  Radio,
  Shield,
  Sparkles,
  Swords,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { HudSnapshot } from '../game/voxelWorldScene';
import { ITEM_CATALOG, getRarityColor } from '../game/inventorySystem';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  onToggleFlashlight: () => void;
  onToggleLang: () => void;
  onPause: () => void;
  onOpenInventory: () => void;
  onOpenSkills: () => void;
  onOpenJournal: () => void;
  onOpenCommand: () => void;
  onSelectSlot: (idx: number) => void;
  onTouchMove: (dx: number, dz: number) => void;
  onTouchLook: (dx: number, dy: number) => void;
  onPrimaryAction: () => void;
  onSecondaryAction: () => void;
  onQuickMelee: () => void;
  onInteract: () => void;
  onReload: () => void;
  onDodge: () => void;
  onFury: () => void;
  onJump: () => void;
  onDismissLoreNote: () => void;
  onChooseDialogue: (idx: number) => void;
  onSkipCinematic: () => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  muted,
  onToggleMute,
  onToggleFlashlight,
  onToggleLang,
  onPause,
  onOpenInventory,
  onOpenSkills,
  onOpenJournal,
  onOpenCommand,
  onSelectSlot,
  onTouchMove,
  onTouchLook,
  onPrimaryAction,
  onSecondaryAction,
  onQuickMelee,
  onInteract,
  onReload,
  onDodge,
  onFury,
  onJump,
  onDismissLoreNote,
  onChooseDialogue,
  onSkipCinematic,
}) => {
  // Trailing ghost HP bar for weight-scaled damage readability
  const [ghostHp, setGhostHp] = useState(hud.hp);
  const [showTouchPad, setShowTouchPad] = useState(() =>
    typeof window !== 'undefined' &&
    ('ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth < 768),
  );
  const lookTouchRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (hud.hp < ghostHp) {
      const id = window.setTimeout(() => setGhostHp(hud.hp), 380);
      return () => clearTimeout(id);
    }
    setGhostHp(hud.hp);
  }, [hud.hp, ghostHp]);

  const activeSlot = hud.hotbar[hud.activeHotbarIndex];
  const activeItem = activeSlot ? ITEM_CATALOG[activeSlot.itemId] : null;
  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const ghostPct = Math.max(0, Math.min(100, (ghostHp / Math.max(1, hud.maxHp)) * 100));
  const stamPct = Math.max(0, Math.min(100, (hud.stamina / Math.max(1, hud.maxStamina)) * 100));

  const hours = Math.floor(hud.timeOfDayHours);
  const mins = Math.floor((hud.timeOfDayHours - hours) * 60);
  const clockStr = `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;

  const directorColor =
    hud.directorState === 'Peak'
      ? '#ef4444'
      : hud.directorState === 'Relax'
        ? '#22c55e'
        : hud.directorState === 'PeakFade'
          ? '#f97316'
          : '#f59e0b';

  const ch = hud.campaignChapter;
  const batteryPct = Math.round(hud.horror.battery);
  const inCinematic = hud.cinematic.active;
  const isRtl = hud.lang === 'ar';

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none overflow-hidden">
      {/* Horror Sanity & Dread Vignette */}
      {hud.horror.vignetteAlpha > 0.04 && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: `inset 0 0 160px rgba(6, 9, 16, ${hud.horror.vignetteAlpha})`,
          }}
        />
      )}

      {/* Low HP / Damage / Perfect Parry peripheral screen vignette */}
      {(hud.damageFlash > 0.02 || hpPct < 30) && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: `inset 0 0 ${hpPct < 30 ? '130px' : '90px'} rgba(220, 38, 38, ${Math.max(
              hud.damageFlash * 0.55,
              hpPct < 30 ? 0.35 : 0,
            )})`,
          }}
        />
      )}
      {hud.parryFlash > 0.02 && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: `inset 0 0 110px rgba(56, 189, 248, ${hud.parryFlash * 0.5})`,
          }}
        />
      )}

      {/* REAL-TIME SEAMLESS CINEMATIC LETTERBOX & HOLD-TO-SKIP OVERLAY */}
      {inCinematic && (
        <div data-testid="cinematic-overlay" className="fixed inset-0 z-30 pointer-events-none">
          <div
            className="fixed top-0 inset-x-0 bg-black transition-[height] duration-150"
            style={{ height: `${Math.max(5, hud.cinematic.letterboxPct)}vh` }}
          />
          <div
            className="fixed bottom-0 inset-x-0 bg-black transition-[height] duration-150 flex items-center justify-between px-6"
            style={{ height: `${Math.max(5, hud.cinematic.letterboxPct)}vh` }}
          >
            <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-amber-400/90">
              VOXEL FURY · REAL-TIME SEQUENCE
            </div>
            {hud.cinematic.canSkip && (
              <button
                type="button"
                data-testid="skip-cinematic-btn"
                onClick={onSkipCinematic}
                className="pointer-events-auto relative overflow-hidden px-3 py-1 bg-slate-900 hover:bg-slate-800 border border-slate-600 text-xs font-black text-white uppercase cursor-pointer"
              >
                <div
                  className="absolute inset-y-0 left-0 bg-amber-500/40"
                  style={{ width: `${Math.round(hud.cinematic.skipProgress * 100)}%` }}
                />
                <span className="relative">
                  {hud.lang === 'ar' ? 'تخطي المشهد [SPACE]' : 'HOLD [SPACE] / SKIP'}
                </span>
              </button>
            )}
          </div>
          {hud.cinematic.subtitle && (
            <div
              dir={isRtl ? 'rtl' : 'ltr'}
              className="fixed left-1/2 -translate-x-1/2 bottom-[14vh] max-w-xl px-5 py-2 bg-black/82 border border-amber-500/60 text-center text-sm sm:text-base font-black text-amber-100 shadow-2xl"
            >
              {hud.cinematic.subtitle}
            </div>
          )}
        </div>
      )}

      {!inCinematic && (
        <>

      {/* TOP-LEFT CLUSTER: AI Director, Menace Gauge, Wave, Score & Campaign Objective Tracker */}
      <div className="fixed top-2 left-2 sm:top-4 sm:left-4 flex flex-col gap-1 w-[176px] sm:w-[292px]">
        <div className="bg-[#0d121a]/88 border-l-4 border-amber-500 px-2 py-1.5 sm:px-3 sm:py-2 shadow-lg">
          <div className="flex items-center justify-between gap-2 sm:gap-4">
            <div>
              <div className="text-[9px] sm:text-[10px] font-bold tracking-[0.14em] uppercase text-slate-400">
                {hud.isBloodMoon ? 'BLOOD MOON' : 'WAVE · DIR'}
              </div>
              <div className="flex items-baseline gap-1.5 sm:gap-2">
                <span className="text-lg sm:text-2xl font-black text-white tabular-nums hud-stroke leading-none">
                  W{hud.wave}
                </span>
                <span
                  className="text-[10px] sm:text-xs font-extrabold uppercase tracking-wider px-1 sm:px-1.5 py-0.5 rounded-xs"
                  style={{ backgroundColor: `${directorColor}28`, color: directorColor }}
                >
                  {hud.directorState}
                </span>
              </div>
            </div>
            <div className="text-right">
              <div className="text-[9px] sm:text-[10px] font-bold tracking-[0.12em] uppercase text-slate-400">
                SCORE
              </div>
              <div className="text-base sm:text-xl font-black text-amber-400 tabular-nums leading-none">
                {hud.score.toLocaleString()}
              </div>
            </div>
          </div>

          {/* Menace Gauge Bar */}
          <div className="mt-1.5 sm:mt-2">
            <div className="flex justify-between text-[9px] sm:text-[10px] font-bold tracking-wider uppercase mb-0.5">
              <span className="text-slate-300">MENACE</span>
              <span className="tabular-nums" style={{ color: directorColor }}>
                {hud.menace}% · {hud.activeEnemies}
              </span>
            </div>
            <div className="h-1.5 sm:h-2 bg-slate-900 border border-slate-700/80 overflow-hidden">
              <div
                className="h-full transition-[width] duration-150"
                style={{
                  width: `${hud.menace}%`,
                  backgroundColor: directorColor,
                }}
              />
            </div>
          </div>
        </div>

        {/* Compact tactical strip: Biome, Clock, Base Heat & Keycards */}
        <div className="bg-[#0d121a]/82 px-2 py-0.5 sm:px-2.5 sm:py-1 text-[10px] sm:text-[11px] font-semibold text-slate-200 flex items-center gap-1.5 sm:gap-2 border border-slate-800/90 tabular-nums">
          <span className="text-amber-300 truncate">{hud.biomeName}</span>
          <span className="text-slate-500">·</span>
          <span>{clockStr}</span>
          <span className="hidden sm:inline text-slate-500">·</span>
          <span className={`hidden sm:inline ${hud.baseHeat > 50 ? 'text-red-400' : 'text-slate-300'}`}>
            HEAT {hud.baseHeat}
          </span>
          {hud.horror.keysHeld.length > 0 && (
            <>
              <span className="text-slate-500">·</span>
              <span className="text-emerald-300 flex items-center gap-0.5" title="Facility Keycards Held">
                <KeyRound className="w-3 h-3" />
                {hud.horror.keysHeld.length}
              </span>
            </>
          )}
        </div>

        {/* CAMPAIGN MISSION TRACKER (5-Chapter Beatable Campaign) */}
        <div
          data-testid="campaign-tracker"
          className="bg-[#0b111b]/90 border-l-4 border-sky-400 px-2 py-1.5 sm:px-3 sm:py-2 shadow-lg"
        >
          <div className="flex items-center justify-between gap-1 text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-sky-400">
            <span className="flex items-center gap-1 truncate">
              <Compass className="w-3 h-3 shrink-0" />
              {hud.campaignVictory
                ? 'CAMPAIGN COMPLETED · تم التختيم'
                : `${ch.code}/${hud.campaignTotalChapters} · ${ch.titleAr}`}
            </span>
            {hud.campaignTarget && !hud.campaignVictory && (
              <span className="text-amber-300 tabular-nums shrink-0">
                {hud.campaignTarget.dist}m
              </span>
            )}
          </div>
          <div className="mt-0.5 text-[10px] sm:text-[11px] font-bold text-slate-100 leading-snug" dir={isRtl ? 'rtl' : 'ltr'}>
            {hud.campaignVictory
              ? hud.lang === 'ar'
                ? 'طور البقاء اللانهائي مفتوح — Endless Survival'
                : 'Endless Survival Mode Unlocked'
              : hud.lang === 'ar'
                ? ch.objectiveAr
                : ch.objectiveEn}
          </div>
        </div>
      </div>

      {/* TOP-RIGHT CLUSTER: Minimap + Utility Action Buttons */}
      <div className="fixed top-2 right-2 sm:top-4 sm:right-4 flex flex-col items-end gap-2">
        {/* Square Icon Utility Row */}
        <div className="flex items-center gap-1 sm:gap-1.5 pointer-events-auto">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Toggle Flashlight"
            title="Tactical Flashlight [L] (Battery & Stalker Repel)"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleFlashlight();
            }}
            className={`h-8 px-2 sm:h-9 sm:px-2.5 border flex items-center gap-1 text-xs font-bold uppercase cursor-pointer tabular-nums ${
              hud.horror.batteryDeadLock
                ? 'bg-red-950/90 border-red-500 text-red-300'
                : hud.flashlightOn
                  ? batteryPct < 25
                    ? 'bg-amber-950/90 border-amber-500 text-amber-300'
                    : 'bg-amber-500/20 border-amber-400 text-amber-300'
                  : 'bg-[#0d121a]/90 border-slate-700 text-slate-400'
            }`}
          >
            <Flashlight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            <span className="text-[10px] sm:text-xs">
              {hud.horror.batteryDeadLock ? 'CHRG' : `${batteryPct}%`}
            </span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Open Journal & Bestiary"
            title="Campaign Journal, Bestiary & Lore [J]"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenJournal();
            }}
            className="h-8 px-2 sm:h-9 sm:px-2.5 bg-[#0d121a]/90 hover:bg-[#192231] border border-amber-500/60 text-amber-200 flex items-center gap-1 text-xs font-bold uppercase cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-400" />
            <span className="hidden md:inline">{hud.lang === 'ar' ? 'السجل' : 'Codex'}</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Open Inventory"
            title="Inventory & Crafting [Tab]"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenInventory();
            }}
            className="h-8 px-2 sm:h-9 sm:px-2.5 bg-[#0d121a]/90 hover:bg-[#192231] border border-slate-700 text-slate-100 flex items-center gap-1.5 text-xs font-bold uppercase cursor-pointer"
          >
            <Backpack className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-400" />
            <span className="hidden sm:inline">Bag</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Open Skill Tree"
            title="Combat Fury Skills [K]"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenSkills();
            }}
            className="h-8 px-2 sm:h-9 sm:px-2.5 bg-[#0d121a]/90 hover:bg-[#192231] border border-slate-700 text-slate-100 flex items-center gap-1 sm:gap-1.5 text-xs font-bold uppercase cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-sky-400" />
            <span className="hidden sm:inline">Skills</span>
            {hud.skillPoints > 0 && (
              <span className="px-1 bg-amber-500 text-slate-950 font-black text-[10px] tabular-nums">
                {hud.skillPoints}
              </span>
            )}
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Open Command Center"
            title="AI Command Center & Genie 4 [C]"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenCommand();
            }}
            className="h-8 px-2 sm:h-9 sm:px-2.5 bg-[#0d121a]/90 hover:bg-[#192231] border border-sky-500/60 text-sky-300 flex items-center gap-1.5 text-xs font-bold uppercase cursor-pointer"
          >
            <Radio className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            <span className="hidden lg:inline">Command</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Switch Language"
            title="Switch Subtitles & Journal Language (AR / EN)"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleLang();
            }}
            className="h-8 px-1.5 sm:h-9 sm:px-2 bg-[#0d121a]/90 hover:bg-[#192231] border border-slate-700 text-sky-300 flex items-center gap-1 text-[10px] font-black uppercase cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>{hud.lang.toUpperCase()}</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label={muted ? 'Unmute Audio' : 'Mute Audio'}
            title="Toggle Audio [M]"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="w-8 h-8 sm:w-9 sm:h-9 bg-[#0d121a]/90 hover:bg-[#192231] border border-slate-700 text-slate-200 flex items-center justify-center cursor-pointer"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-red-400" /> : <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Pause Game"
            title="Pause [Esc / P]"
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            className="w-8 h-8 sm:w-9 sm:h-9 bg-[#0d121a]/90 hover:bg-[#192231] border border-slate-700 text-slate-200 flex items-center justify-center cursor-pointer"
          >
            <Pause className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>
        </div>

        {/* Tactical Radar Minimap (projects real world POIs, campaign target & active enemies) */}
        <div className="hidden sm:flex flex-col items-end gap-1">
          <div className="relative w-28 h-28 bg-[#0b1017]/88 border border-slate-700/90 overflow-hidden shadow-lg">
            <svg viewBox="-50 -50 100 100" className="w-full h-full">
              <circle cx="0" cy="0" r="44" fill="none" stroke="#1e293b" strokeWidth="1" />
              <circle cx="0" cy="0" r="24" fill="none" stroke="#1e293b" strokeWidth="1" />
              <line x1="-50" y1="0" x2="50" y2="0" stroke="#1e293b" strokeWidth="0.7" />
              <line x1="0" y1="-50" x2="0" y2="50" stroke="#1e293b" strokeWidth="0.7" />
              {/* POI markers rotated into player heading */}
              {hud.poiBlips.map((p) => {
                const cos = Math.cos(hud.playerYaw);
                const sin = Math.sin(hud.playerYaw);
                const rx = (p.dx * cos - p.dz * sin) * 1.1;
                const rz = (p.dx * sin + p.dz * cos) * 1.1;
                const cx = Math.max(-44, Math.min(44, rx));
                const cy = Math.max(-44, Math.min(44, rz));
                const isTarget = ch.targetPoi === p.id;
                return (
                  <g key={p.id}>
                    {isTarget && (
                      <circle cx={cx} cy={cy} r="6.5" fill="none" stroke="#facc15" strokeWidth="1.4" />
                    )}
                    <rect
                      x={cx - 2.5}
                      y={cy - 2.5}
                      width="5"
                      height="5"
                      fill={isTarget ? '#facc15' : p.id === 'supply_drop' ? '#f59e0b' : '#38bdf8'}
                    />
                  </g>
                );
              })}
              {/* Zombie blips */}
              {hud.enemyBlips.map((e, idx) => {
                const cos = Math.cos(hud.playerYaw);
                const sin = Math.sin(hud.playerYaw);
                const rx = (e.dx * cos - e.dz * sin) * 1.1;
                const rz = (e.dx * sin + e.dz * cos) * 1.1;
                if (Math.hypot(rx, rz) > 46) return null;
                return (
                  <circle
                    key={idx}
                    cx={rx}
                    cy={rz}
                    r={e.archetype === 'apex_colossus' ? 4 : 2.3}
                    fill={e.archetype === 'apex_colossus' ? '#f43f5e' : '#ef4444'}
                  />
                );
              })}
              {/* Player center triangle pointing forward (-Y) */}
              <polygon points="0,-5 4,4 -4,4" fill="#f8fafc" />
            </svg>
            <div className="absolute bottom-0.5 right-1 text-[9px] font-bold text-slate-400 tabular-nums">
              {hud.fps} FPS
            </div>
          </div>
          <div className="text-[10px] font-bold text-slate-300 bg-[#0d121a]/82 px-2 py-0.5 border border-slate-800 tabular-nums">
            PWR {hud.powerUsedW}/{hud.powerCapacityW}W · LVL {hud.level} · KILLS {hud.kills}
          </div>
        </div>
      </div>

      {/* UNIFIED BILINGUAL RADIO / CONTEXT BARK / ACCESSIBILITY CAPTION BANNER (Positioned cleanly below top utility row) */}
      {(hud.subtitle || hud.radioTransmission) && (
        <div
          data-testid="radio-transmission"
          dir={isRtl ? 'rtl' : 'ltr'}
          className="fixed top-[60px] left-1/2 -translate-x-1/2 w-[88vw] max-w-md bg-[#091019]/92 border border-sky-500/70 px-3 py-1.5 shadow-2xl hidden sm:block"
        >
          {hud.subtitle ? (
            <>
              {!hud.subtitle.isCaption && (
                <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-widest">
                  <span className="flex items-center gap-1.5 truncate" style={{ color: hud.subtitle.color }}>
                    <Radio className="w-3 h-3 shrink-0" />
                    {hud.subtitle.speakerName}
                  </span>
                  <span className="text-amber-300 shrink-0">COMMS</span>
                </div>
              )}
              <p
                className={`mt-0.5 text-xs font-bold leading-snug ${
                  hud.subtitle.isCaption ? 'text-amber-200 text-center italic' : 'text-slate-100'
                }`}
              >
                {hud.subtitle.text}
              </p>
            </>
          ) : hud.radioTransmission ? (
            <>
              <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-widest text-sky-400">
                <span className="flex items-center gap-1.5 truncate">
                  <Radio className="w-3 h-3 shrink-0" />
                  {hud.radioTransmission.speaker}
                </span>
                <span className="text-amber-300 shrink-0 ml-2">COMMS</span>
              </div>
              <p className="mt-0.5 text-[11px] font-bold text-slate-100 leading-snug">
                {hud.lang === 'ar' ? hud.radioTransmission.textAr : hud.radioTransmission.textEn}
              </p>
            </>
          ) : null}
        </div>
      )}

      {/* INTERACTIVE BRANCHING DIALOGUE CHOICE PANEL (NPC & Finale Decision) */}
      {hud.interactiveDialogue && (
        <div
          data-testid="interactive-dialogue"
          dir={isRtl ? 'rtl' : 'ltr'}
          className="fixed inset-x-4 bottom-28 sm:bottom-[110px] mx-auto max-w-xl bg-[#0c1320]/96 border-2 border-sky-500/80 p-4 shadow-2xl pointer-events-auto z-30"
        >
          <div
            className="text-xs font-black uppercase tracking-wider mb-1"
            style={{ color: hud.interactiveDialogue.color }}
          >
            {hud.interactiveDialogue.speakerName}
          </div>
          <p className="text-sm font-bold text-slate-100 leading-relaxed mb-3">
            {hud.interactiveDialogue.text}
          </p>
          <div className="flex flex-col gap-1.5">
            {hud.interactiveDialogue.choices.map((c) => (
              <button
                key={c.index}
                type="button"
                onClick={() => onChooseDialogue(c.index)}
                className="w-full text-start px-3 py-2 bg-[#142033] hover:bg-amber-500/20 border border-slate-700 hover:border-amber-400 text-xs font-bold text-slate-100 flex items-center gap-2 cursor-pointer"
              >
                <span className="px-1.5 py-0.5 bg-amber-500 text-slate-950 font-black text-[10px] tabular-nums shrink-0">
                  {c.index + 1}
                </span>
                <span>{c.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* HORROR LORE DOSSIER CARD (Opened when inspecting a POI with [E]) */}
      {hud.activeLoreNote && (
        <div className="fixed inset-x-4 top-28 sm:top-32 mx-auto max-w-md bg-[#0e1522]/96 border-2 border-amber-500/80 p-4 shadow-2xl pointer-events-auto z-30">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 text-amber-400">
              <FileText className="w-4 h-4 shrink-0" />
              <div>
                <div className="text-[10px] font-black uppercase tracking-widest">
                  CLASSIFIED FIELD DOSSIER · وثيقة سرية
                </div>
                <div className="text-sm font-black text-white">{hud.activeLoreNote.titleAr}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={onDismissLoreNote}
              className="p-1 bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
              aria-label="Close Note"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="mt-2.5 text-xs font-semibold text-amber-100/95 leading-relaxed" dir="rtl">
            {hud.activeLoreNote.bodyAr}
          </p>
          <p className="mt-1.5 text-[11px] text-slate-300 leading-relaxed">
            {hud.activeLoreNote.bodyEn}
          </p>
          <div className="mt-3 flex items-center justify-between text-[10px] font-bold text-slate-400 border-t border-slate-800 pt-2">
            <span>{hud.activeLoreNote.titleEn}</span>
            <button
              type="button"
              onClick={onDismissLoreNote}
              className="px-2.5 py-1 bg-amber-500 text-slate-950 font-black uppercase cursor-pointer"
            >
              إغلاق [E]
            </button>
          </div>
        </div>
      )}

      {/* CENTER CROSSHAIR & HITMARKER (exact 50%, 50%) */}
      <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none flex flex-col items-center">
        <svg width="36" height="36" viewBox="0 0 36 36">
          {/* Dynamic crosshair */}
          <line
            x1="18"
            y1={hud.isAds ? '9' : '6'}
            x2="18"
            y2="14"
            stroke={hud.parryActive ? '#38bdf8' : '#f8fafc'}
            strokeWidth="2"
          />
          <line
            x1="18"
            y1="22"
            x2="18"
            y2={hud.isAds ? '27' : '30'}
            stroke={hud.parryActive ? '#38bdf8' : '#f8fafc'}
            strokeWidth="2"
          />
          <line
            x1={hud.isAds ? '9' : '6'}
            y1="18"
            x2="14"
            y2="18"
            stroke={hud.parryActive ? '#38bdf8' : '#f8fafc'}
            strokeWidth="2"
          />
          <line
            x1="22"
            y1="18"
            x2={hud.isAds ? '27' : '30'}
            y2="18"
            stroke={hud.parryActive ? '#38bdf8' : '#f8fafc'}
            strokeWidth="2"
          />
          <circle cx="18" cy="18" r="1.6" fill="#f59e0b" />

          {/* Hitmarker X */}
          {hud.hitMarker !== 'none' && (
            <g
              stroke={
                hud.hitMarker === 'kill'
                  ? '#ef4444'
                  : hud.hitMarker === 'crit'
                    ? '#f59e0b'
                    : '#ffffff'
              }
              strokeWidth="2.4"
            >
              <line x1="10" y1="10" x2="14" y2="14" />
              <line x1="26" y1="10" x2="22" y2="14" />
              <line x1="10" y1="26" x2="14" y2="22" />
              <line x1="26" y1="26" x2="22" y2="22" />
            </g>
          )}
        </svg>

        {/* Proximity POI interaction prompt when within 9m of target */}
        {hud.campaignTarget && hud.campaignTarget.dist <= 9 && (
          <div className="mt-1 px-2.5 py-0.5 bg-amber-500 text-slate-950 text-[10px] font-black tracking-wider uppercase shadow">
            اضغط [E] للتفتيش والتفاعل · INSPECT {hud.campaignTarget.label}
          </div>
        )}

        {/* Targeted Voxel Block Readout */}
        {hud.targetBlockInfo && (
          <div className="mt-1 px-2 py-0.5 bg-[#0b1017]/80 text-[10px] font-bold tracking-wider uppercase text-amber-200 border border-amber-500/30">
            {hud.targetBlockInfo}
          </div>
        )}

        {/* Active Status Flash Banners (Parry / Riposte / Unleashed Fury) */}
        {hud.unleashedFurySec > 0 && (
          <div className="mt-2 px-2.5 py-0.5 bg-red-600/90 text-white text-xs font-black tracking-widest uppercase tabular-nums">
            UNLEASHED FURY · {hud.unleashedFurySec.toFixed(1)}s
          </div>
        )}
        {hud.riposteReady && (
          <div className="mt-1 px-2.5 py-0.5 bg-sky-500/90 text-slate-950 text-xs font-black tracking-widest uppercase">
            RIPOSTE CRIT READY (2.0x)
          </div>
        )}
      </div>

      {/* TOAST NOTIFICATION (Top-Center, positioned cleanly below Radio Transmission banner) */}
      {hud.toast && (
        <div
          className={`fixed ${
            hud.subtitle || hud.radioTransmission ? 'top-[146px] sm:top-[124px]' : 'top-[140px] sm:top-[64px]'
          } left-1/2 -translate-x-1/2 px-3 sm:px-4 py-1 bg-[#0d121a]/92 border border-amber-500/70 text-amber-200 text-[10px] sm:text-xs font-bold tracking-wider uppercase shadow-lg max-w-[88vw] truncate`}
        >
          {hud.toast}
        </div>
      )}

      {/* BOTTOM-LEFT CLUSTER: Vitality HP, Stamina, Combat Fury (compact strip above hotbar on mobile) */}
      <div className="fixed bottom-[66px] left-2 right-2 sm:right-auto sm:bottom-4 sm:left-4 sm:w-64 bg-[#0d121a]/88 border-l-4 border-emerald-500 px-2.5 py-1.5 sm:px-3 sm:py-2.5 shadow-lg">
        <div className="flex items-baseline justify-between mb-1">
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-bold tracking-[0.16em] uppercase text-slate-400">
              VITALITY
            </span>
            {hud.comboStep > 0 && (
              <span className="text-[10px] font-black text-amber-400 uppercase">
                COMBO x{hud.comboStep}
              </span>
            )}
          </div>
          <span className="text-base sm:text-xl font-black text-white tabular-nums leading-none">
            {hud.hp}
            <span className="text-[11px] sm:text-xs font-semibold text-slate-400">/{hud.maxHp}</span>
          </span>
        </div>

        {/* HP Bar with trailing damage ghost bar */}
        <div className="relative h-2.5 sm:h-3 bg-slate-900 border border-slate-700 overflow-hidden">
          <div
            className="absolute inset-y-0 left-0 bg-red-500/80 transition-[width] duration-300"
            style={{ width: `${ghostPct}%` }}
          />
          <div
            className="absolute inset-y-0 left-0 transition-[width] duration-100"
            style={{
              width: `${hpPct}%`,
              backgroundColor: hpPct < 30 ? '#ef4444' : '#10b981',
            }}
          />
        </div>

        {/* Stamina & Fury side-by-side on mobile, stacked on desktop */}
        <div className="mt-1.5 sm:mt-2 grid grid-cols-2 sm:grid-cols-1 gap-2 sm:gap-1.5">
          <div>
            <div className="flex justify-between text-[9px] sm:text-[10px] font-bold uppercase text-slate-400">
              <span>STAMINA</span>
              <span className="tabular-nums text-amber-300">{hud.stamina}</span>
            </div>
            <div className="h-1.5 bg-slate-900 border border-slate-800 overflow-hidden mt-0.5">
              <div
                className="h-full bg-amber-400 transition-[width] duration-75"
                style={{ width: `${stamPct}%` }}
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between items-center text-[9px] sm:text-[10px] font-bold uppercase">
              <span className="text-orange-400 flex items-center gap-1">
                <Flame className="w-3 h-3" />
                FURY {hud.furyMeter >= 100 ? '[F]' : ''}
              </span>
              <span className="tabular-nums text-orange-300">{hud.furyMeter}%</span>
            </div>
            <div className="h-1.5 bg-slate-900 border border-slate-800 overflow-hidden mt-0.5">
              <div
                className="h-full bg-orange-500 transition-[width] duration-100"
                style={{ width: `${hud.furyMeter}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* BOTTOM-CENTER: 8-Slot Tactical Hotbar + Active Weapon Role & Ammo */}
      <div className="fixed bottom-2 sm:bottom-3 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 max-w-[98vw]">
        {activeItem && (
          <div className="hidden sm:flex px-3 py-0.5 bg-[#0d121a]/88 border border-slate-700/80 text-[11px] font-bold text-slate-100 items-center gap-2.5 tabular-nums">
            <span style={{ color: getRarityColor(activeSlot?.rarity) }}>
              {activeSlot?.rarity ? `[${activeSlot.rarity}] ` : ''}
              {activeItem.name}
            </span>
            <span className="text-slate-500">·</span>
            <span className="text-slate-300 font-medium">{activeItem.role}</span>
            {hud.magSize > 0 && (
              <>
                <span className="text-slate-500">·</span>
                <span className="text-amber-400 font-black">
                  {hud.isReloading ? 'RELOADING...' : `${hud.ammoInMag}/${hud.magSize} (${hud.reserveAmmo})`}
                </span>
              </>
            )}
            <span className="text-slate-500">·</span>
            <span className="text-sky-300 text-[10px]">[G] Quick Melee · [E] Loot</span>
          </div>
        )}

        <div className="flex items-center gap-1 bg-[#0b1017]/90 p-1 border border-slate-700/90 shadow-xl pointer-events-auto">
          {hud.hotbar.map((slot, idx) => {
            const def = slot ? ITEM_CATALOG[slot.itemId] : null;
            const active = idx === hud.activeHotbarIndex;
            const rarityBorder = slot?.rarity ? getRarityColor(slot.rarity) : '#334155';
            return (
              <button
                key={idx}
                type="button"
                tabIndex={-1}
                aria-label={`Hotbar Slot ${idx + 1}: ${def ? def.name : 'Empty'}`}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSelectSlot(idx);
                }}
                className="relative w-[42px] h-11 sm:w-14 sm:h-14 flex flex-col items-center justify-center transition-transform cursor-pointer"
                style={{
                  backgroundColor: active ? '#1e293b' : '#0f1622',
                  border: active ? '2px solid #f59e0b' : `1px solid ${rarityBorder}`,
                  transform: active ? 'translateY(-2px)' : 'none',
                }}
              >
                <span className="absolute top-0.5 left-1 text-[8px] sm:text-[9px] font-bold text-slate-400 tabular-nums">
                  {idx + 1}
                </span>
                {def && (
                  <>
                    <div
                      className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-xs mb-0.5"
                      style={{ backgroundColor: def.accentColor }}
                    />
                    <span className="text-[8px] sm:text-[10px] font-black tracking-tight text-slate-100 leading-none truncate max-w-[92%]">
                      {def.shortName}
                    </span>
                    {slot && (slot.qty > 1 || def.category === 'block' || def.category === 'trap' || def.category === 'consumable') && (
                      <span className="hidden sm:inline absolute bottom-0.5 right-1 text-[9px] font-black text-amber-300 tabular-nums">
                        {slot.qty}
                      </span>
                    )}
                    {slot && def.category === 'firearm' && (
                      <span className="hidden sm:inline absolute bottom-0.5 right-1 text-[9px] font-black text-sky-300 tabular-nums">
                        {slot.ammoInMag ?? 0}
                      </span>
                    )}
                  </>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* MOBILE / TOUCH MULTITOUCH CONTROLS (positioned cleanly above Vitality strip & hotbar) */}
      {showTouchPad && (
        <div className="fixed inset-x-0 bottom-[148px] sm:bottom-24 px-3 sm:px-4 flex justify-between items-end pointer-events-none">
          {/* Left Virtual D-Pad */}
          <div className="grid grid-cols-3 gap-1 w-32 h-32 pointer-events-auto">
            <div />
            <button
              type="button"
              aria-label="Move Forward"
              onPointerDown={() => onTouchMove(0, 1)}
              onPointerUp={() => onTouchMove(0, 0)}
              onPointerLeave={() => onTouchMove(0, 0)}
              className="bg-[#0d121a]/80 border border-slate-600 text-white font-black text-xs"
            >
              W
            </button>
            <div />
            <button
              type="button"
              aria-label="Strafe Left"
              onPointerDown={() => onTouchMove(-1, 0)}
              onPointerUp={() => onTouchMove(0, 0)}
              onPointerLeave={() => onTouchMove(0, 0)}
              className="bg-[#0d121a]/80 border border-slate-600 text-white font-black text-xs"
            >
              A
            </button>
            <button
              type="button"
              aria-label="Move Backward"
              onPointerDown={() => onTouchMove(0, -1)}
              onPointerUp={() => onTouchMove(0, 0)}
              onPointerLeave={() => onTouchMove(0, 0)}
              className="bg-[#0d121a]/80 border border-slate-600 text-white font-black text-xs"
            >
              S
            </button>
            <button
              type="button"
              aria-label="Strafe Right"
              onPointerDown={() => onTouchMove(1, 0)}
              onPointerUp={() => onTouchMove(0, 0)}
              onPointerLeave={() => onTouchMove(0, 0)}
              className="bg-[#0d121a]/80 border border-slate-600 text-white font-black text-xs"
            >
              D
            </button>
          </div>

          {/* Right Look Pad + Combat Action Buttons */}
          <div className="flex flex-col items-end gap-2 pointer-events-auto">
            <div
              className="w-36 h-20 bg-[#0d121a]/55 border border-slate-600/70 flex items-center justify-center text-[10px] font-bold uppercase text-slate-300 touch-none"
              onPointerDown={(e) => {
                lookTouchRef.current = { x: e.clientX, y: e.clientY };
              }}
              onPointerMove={(e) => {
                if (!lookTouchRef.current) return;
                const dx = e.clientX - lookTouchRef.current.x;
                const dy = e.clientY - lookTouchRef.current.y;
                lookTouchRef.current = { x: e.clientX, y: e.clientY };
                onTouchLook(dx, dy);
              }}
              onPointerUp={() => {
                lookTouchRef.current = null;
              }}
            >
              DRAG LOOK
            </div>
            <div className="grid grid-cols-3 gap-1">
              <button
                type="button"
                aria-label="Fire or Strike"
                onClick={onPrimaryAction}
                className="px-2.5 py-2 bg-amber-500 text-slate-950 font-black text-[11px] uppercase"
              >
                FIRE
              </button>
              <button
                type="button"
                aria-label="ADS or Parry"
                onClick={onSecondaryAction}
                className="px-2.5 py-2 bg-sky-500 text-slate-950 font-black text-[11px] uppercase flex items-center justify-center gap-0.5"
              >
                <Shield className="w-3 h-3" /> ADS/PAR
              </button>
              <button
                type="button"
                aria-label="Quick Melee"
                onClick={onQuickMelee}
                className="px-2.5 py-2 bg-rose-600 text-white font-black text-[11px] uppercase flex items-center justify-center gap-0.5"
              >
                <Swords className="w-3 h-3" /> MELEE
              </button>
              <button
                type="button"
                aria-label="Reload Weapon"
                onClick={onReload}
                className="px-2.5 py-2 bg-slate-800 border border-slate-600 text-amber-300 font-bold text-[11px] uppercase"
              >
                RELOAD
              </button>
              <button
                type="button"
                aria-label="Interact or Loot"
                onClick={onInteract}
                className="px-2.5 py-2 bg-emerald-600 text-white font-black text-[11px] uppercase"
              >
                USE [E]
              </button>
              <button
                type="button"
                aria-label="Jump"
                onClick={onJump}
                className="px-2.5 py-2 bg-slate-800 border border-slate-600 text-white font-bold text-[11px] uppercase"
              >
                JUMP
              </button>
              <button
                type="button"
                aria-label="Dodge or Fury"
                onClick={hud.furyMeter >= 100 ? onFury : onDodge}
                className="col-span-3 py-1.5 bg-orange-600 text-white font-black text-[11px] uppercase"
              >
                {hud.furyMeter >= 100 ? 'UNLEASH FURY' : 'TACTICAL DODGE'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Subtle Touch Toggle on bottom-right corner */}
      <button
        type="button"
        tabIndex={-1}
        aria-label="Toggle Touch Controls"
        onClick={(e) => {
          e.currentTarget.blur();
          setShowTouchPad((v) => !v);
        }}
        className="fixed bottom-3 right-3 px-2 py-1 bg-[#0d121a]/82 border border-slate-700 text-[10px] font-bold uppercase text-slate-400 hover:text-white pointer-events-auto cursor-pointer hidden sm:block"
      >
        {showTouchPad ? 'Hide Touch' : 'Touch UI'}
      </button>
        </>
      )}
    </div>
  );
};
