import React, { useState } from 'react';
import {
  BatteryCharging,
  BookOpen,
  CheckCircle2,
  FileText,
  Film,
  Globe,
  MessageSquare,
  ShieldAlert,
  Skull,
  X,
} from 'lucide-react';
import campaignData from '../data/campaign_quests_config.json';
import loreData from '../data/dialogue_lore_config.json';
import { Lang } from '../game/cinematics';
import { HudSnapshot } from '../game/voxelWorldScene';

type JournalTab = 'quests' | 'bestiary' | 'lore';

interface CodexJournalModalProps {
  hud: HudSnapshot;
  onClose: () => void;
  onToggleLang: () => void;
  onStartDialogue: (treeId: string) => void;
  onReadNote: (noteId: string) => void;
  onRechargeBattery: () => void;
  onPreviewCinematic: (seqId: string) => void;
}

export const CodexJournalModal: React.FC<CodexJournalModalProps> = ({
  hud,
  onClose,
  onToggleLang,
  onStartDialogue,
  onReadNote,
  onRechargeBattery,
  onPreviewCinematic,
}) => {
  const [tab, setTab] = useState<JournalTab>('quests');
  const lang: Lang = hud.lang;
  const isRtl = lang === 'ar';

  const bestiaryEntries = Object.entries(
    loreData.bestiary as Record<
      string,
      {
        name: { ar: string; en: string };
        title: { ar: string; en: string };
        lore: { ar: string; en: string };
        tactics: { ar: string; en: string };
        animationProfile?: { gait: string; lungeTelegraphSec: number; canCrawl: boolean };
      }
    >,
  );

  const sideContracts = campaignData.sideContracts as Array<{
    id: string;
    title: { ar: string; en: string };
    biome: string;
    objective: { type: string; count: number; label: { ar: string; en: string } };
    reward: { xp: number };
  }>;

  const loreNotes = loreData.loreNotes as Array<{
    id: string;
    poi: string;
    title: { ar: string; en: string };
    body: { ar: string; en: string };
  }>;

  return (
    <div
      data-testid="codex-journal-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#06090f]/86 p-3 sm:p-6"
    >
      <div
        dir={isRtl ? 'rtl' : 'ltr'}
        className="w-full max-w-4xl max-h-[88vh] flex flex-col bg-[#0d121a] border border-slate-700 shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 bg-[#111827] border-b border-slate-700">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-5 h-5 text-amber-400 shrink-0" />
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-amber-400">
                {lang === 'ar' ? 'سجل الحملة والمعرفة الميدانية' : 'CAMPAIGN JOURNAL & CODEX'}
              </div>
              <h2 className="text-base sm:text-lg font-black text-white leading-tight">
                {hud.questActTitle}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleLang}
              className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-sky-300 flex items-center gap-1.5 cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'English' : 'العربية'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Journal"
              className="w-8 h-8 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Tab Bar */}
        <div className="flex border-b border-slate-800 bg-[#0b1018]">
          <button
            type="button"
            onClick={() => setTab('quests')}
            className={`flex-1 py-2.5 px-3 text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 border-b-2 cursor-pointer ${
              tab === 'quests'
                ? 'border-amber-400 text-amber-300 bg-[#131b29]'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <ShieldAlert className="w-4 h-4" />
            <span>{lang === 'ar' ? 'الحملة والمهام (5 فصول)' : '5-Act Quests & Contracts'}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('bestiary')}
            className={`flex-1 py-2.5 px-3 text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 border-b-2 cursor-pointer ${
              tab === 'bestiary'
                ? 'border-rose-400 text-rose-300 bg-[#131b29]'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Skull className="w-4 h-4" />
            <span>{lang === 'ar' ? 'تشريح الزومبي والزعماء' : 'Zombie Bestiary & Anatomy'}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('lore')}
            className={`flex-1 py-2.5 px-3 text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 border-b-2 cursor-pointer ${
              tab === 'lore'
                ? 'border-sky-400 text-sky-300 bg-[#131b29]'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>{lang === 'ar' ? 'المذكرات والحوارات' : 'Lore Notes & Comms'}</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {tab === 'quests' && (
            <>
              {/* Current Act Card */}
              <div className="bg-[#121a27] border border-slate-700 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-black uppercase tracking-wider text-amber-400">
                    {lang === 'ar' ? 'الفصل النشط' : 'ACTIVE ACT'} · {hud.questActId.toUpperCase()}
                  </div>
                  <div className="text-[11px] font-bold text-slate-400 tabular-nums">
                    {hud.completedActs.length} / {campaignData.acts.length}{' '}
                    {lang === 'ar' ? 'فصول مكتملة' : 'Acts Completed'}
                  </div>
                </div>
                <p className="mt-1.5 text-sm text-slate-200 leading-relaxed">
                  {hud.questActSummary}
                </p>

                <div className="mt-3 space-y-2">
                  {hud.questObjectives.map((obj) => (
                    <div
                      key={obj.id}
                      className="flex items-center justify-between gap-3 bg-[#0b1018] border border-slate-800 px-3 py-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <CheckCircle2
                          className={`w-4 h-4 shrink-0 ${
                            obj.done ? 'text-emerald-400' : 'text-slate-600'
                          }`}
                        />
                        <span
                          className={`text-xs font-semibold ${
                            obj.done ? 'text-emerald-300 line-through' : 'text-slate-100'
                          }`}
                        >
                          {obj.label}
                        </span>
                      </div>
                      <span className="text-xs font-black tabular-nums text-amber-300 shrink-0">
                        {obj.current}/{obj.required}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* 5-Act Campaign Roadmap */}
              <div>
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-400 mb-2">
                  {lang === 'ar' ? 'مسار الحملة (5 فصول)' : '5-ACT CAMPAIGN ROADMAP'}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                  {campaignData.acts.map((act) => {
                    const isCurrent = act.id === hud.questActId;
                    const isDone = hud.completedActs.includes(act.id);
                    return (
                      <div
                        key={act.id}
                        className={`p-2.5 border text-xs ${
                          isCurrent
                            ? 'bg-amber-500/15 border-amber-400 text-white'
                            : isDone
                              ? 'bg-emerald-950/40 border-emerald-600/70 text-emerald-200'
                              : 'bg-[#0b1018] border-slate-800 text-slate-400'
                        }`}
                      >
                        <div className="text-[10px] font-black uppercase opacity-75">
                          {act.biome.replace('_', ' ')}
                        </div>
                        <div className="font-bold mt-0.5 leading-snug">
                          {act.title[lang] ?? act.title.en}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Side Contracts */}
              <div>
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-400 mb-2">
                  {lang === 'ar' ? 'العقود الجانبية' : 'SIDE CONTRACTS'}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {sideContracts.map((c) => {
                    const active = hud.activeSideContracts.includes(c.id);
                    return (
                      <div
                        key={c.id}
                        className={`p-3 border ${
                          active
                            ? 'bg-[#121c2c] border-sky-500/60'
                            : 'bg-[#0b1018] border-slate-800 opacity-80'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-black text-sky-300">
                            {c.title[lang] ?? c.title.en}
                          </span>
                          <span className="text-[10px] font-bold text-amber-400">
                            +{c.reward.xp} XP
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-300">
                          {c.objective.label[lang] ?? c.objective.label.en}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {tab === 'bestiary' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {bestiaryEntries.map(([id, entry]) => {
                const discovered = hud.discoveredBestiary.includes(id);
                return (
                  <div
                    key={id}
                    className="bg-[#111824] border border-slate-700/90 p-3.5 flex flex-col gap-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-black text-white">
                          {entry.name[lang] ?? entry.name.en}
                        </div>
                        <div className="text-[11px] font-bold text-rose-400">
                          {entry.title[lang] ?? entry.title.en}
                        </div>
                      </div>
                      <span
                        className={`px-1.5 py-0.5 text-[10px] font-bold uppercase border ${
                          discovered
                            ? 'border-emerald-500/60 text-emerald-300 bg-emerald-950/50'
                            : 'border-slate-700 text-slate-400 bg-slate-900'
                        }`}
                      >
                        {discovered
                          ? lang === 'ar'
                            ? 'مُوثّق'
                            : 'LOGGED'
                          : lang === 'ar'
                            ? 'ملف استخباري'
                            : 'INTEL'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {entry.lore[lang] ?? entry.lore.en}
                    </p>
                    <div className="mt-1 pt-2 border-t border-slate-800 text-[11px] text-amber-200/95">
                      <span className="font-black text-amber-400">
                        {lang === 'ar' ? 'نقطة الضعف والتكتيك: ' : 'Tactics & Anatomy: '}
                      </span>
                      {entry.tactics[lang] ?? entry.tactics.en}
                    </div>
                    {entry.animationProfile && (
                      <div className="flex flex-wrap gap-2 text-[10px] font-bold text-slate-400">
                        <span>
                          {lang === 'ar' ? 'التمهيد:' : 'Telegraph:'}{' '}
                          {entry.animationProfile.lungeTelegraphSec}s
                        </span>
                        <span>·</span>
                        <span>
                          {entry.animationProfile.canCrawl
                            ? lang === 'ar'
                              ? 'قابل للتحول لزاحف (إصابة ساق)'
                              : 'Crippleable to Crawler (Leg Hit)'
                            : lang === 'ar'
                              ? 'ثقيل / مقاوم للزحف'
                              : 'Heavy / Non-Crawler'}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'lore' && (
            <div className="space-y-4">
              {/* Interactive NPC Dialogue & Survival Tools */}
              <div className="bg-[#111a28] border border-sky-500/50 p-3.5">
                <div className="text-xs font-black uppercase tracking-wider text-sky-400 mb-2.5 flex items-center gap-1.5">
                  <MessageSquare className="w-4 h-4" />
                  <span>
                    {lang === 'ar'
                      ? 'الاتصالات التفاعلية والمشاهد والبطارية'
                      : 'INTERACTIVE COMMS, CINEMATICS & GEAR'}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onStartDialogue('tariq_camp_talk');
                    }}
                    className="px-3 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs uppercase cursor-pointer"
                  >
                    {lang === 'ar'
                      ? 'التحدث مع المهندس طارق (حوار متفرع)'
                      : 'Talk to Tariq (Branching Dialogue)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onPreviewCinematic('cold_open_intro');
                    }}
                    className="px-3 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 font-bold text-xs uppercase flex items-center gap-1.5 cursor-pointer"
                  >
                    <Film className="w-3.5 h-3.5 text-sky-400" />
                    <span>
                      {lang === 'ar' ? 'إعادة مشهد الافتتاح' : 'Replay Cold Open Cutscene'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={onRechargeBattery}
                    className="px-3 py-2 bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-xs uppercase flex items-center gap-1.5 cursor-pointer"
                  >
                    <BatteryCharging className="w-3.5 h-3.5" />
                    <span>
                      {lang === 'ar'
                        ? `شحن الكشاف (${Math.round(hud.horror.battery)}%)`
                        : `Crank Battery (${Math.round(hud.horror.battery)}%)`}
                    </span>
                  </button>
                </div>
              </div>

              {/* Lore Notes */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {loreNotes.map((note) => {
                  const found = hud.discoveredNotes.includes(note.id);
                  return (
                    <div
                      key={note.id}
                      className={`p-3.5 border ${
                        found
                          ? 'bg-[#121a26] border-amber-500/60'
                          : 'bg-[#0b1018] border-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-xs font-black text-amber-300">
                          {note.title[lang] ?? note.title.en}
                        </div>
                        {!found && (
                          <button
                            type="button"
                            onClick={() => onReadNote(note.id)}
                            className="px-2 py-0.5 bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/60 text-[10px] font-black text-amber-200 cursor-pointer"
                          >
                            {lang === 'ar' ? 'قراءة وتوثيق' : 'READ & LOG'}
                          </button>
                        )}
                      </div>
                      <p className="mt-1.5 text-xs text-slate-300 leading-relaxed">
                        {note.body[lang] ?? note.body.en}
                      </p>
                      <div className="mt-2 text-[10px] font-bold uppercase text-slate-500">
                        POI: {note.poi.replace('_', ' ')}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
