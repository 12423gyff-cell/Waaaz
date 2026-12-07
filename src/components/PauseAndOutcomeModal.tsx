import React from 'react';
import { Award, Home, Play, RotateCcw, Save, Sliders } from 'lucide-react';
import { QualityPreset } from '../data/gameBalanceConfig';
import { HudSnapshot } from '../game/voxelWorldScene';
import { PWAInstallButton } from './PWAInstallButton';

interface PauseAndOutcomeModalProps {
  hud: HudSnapshot;
  onResume: () => void;
  onContinueEndless: () => void;
  onRestart: () => void;
  onTitle: () => void;
  onSave: () => void;
  onChangeQuality: (q: QualityPreset) => void;
  onChangeSensitivity: (mult: number) => void;
}

export const PauseAndOutcomeModal: React.FC<PauseAndOutcomeModalProps> = ({
  hud,
  onResume,
  onContinueEndless,
  onRestart,
  onTitle,
  onSave,
  onChangeQuality,
  onChangeSensitivity,
}) => {
  if (hud.phase !== 'paused' && hud.phase !== 'gameover' && hud.phase !== 'victory') return null;

  const isGameOver = hud.phase === 'gameover';
  const isVictory = hud.phase === 'victory';

  return (
    <div className="fixed inset-0 z-50 bg-[#06090f]/90 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#101622] border border-slate-700 shadow-2xl p-6">
        <div
          className={`text-xs font-bold uppercase tracking-[0.22em] ${
            isVictory ? 'text-emerald-400' : 'text-amber-400'
          }`}
        >
          {isVictory
            ? 'OPERATION RED DAWN COMPLETED · تم التختيم بنجاح'
            : isGameOver
              ? 'OPERATOR OVERRUN'
              : 'SIMULATION PAUSED'}
        </div>
        <h2 className="mt-1 text-3xl font-black uppercase tracking-wide text-white flex items-center gap-2">
          {isVictory && <Award className="w-8 h-8 text-amber-400 shrink-0" />}
          <span>
            {isVictory ? 'CAMPAIGN VICTORY!' : isGameOver ? 'GAME OVER' : 'TACTICAL PAUSE'}
          </span>
        </h2>

        {isVictory && (
          <p className="mt-2 text-xs font-semibold text-emerald-200/90 leading-relaxed" dir="rtl">
            تهانينا! لقد أتممت الفصول الخمسة لعملية «الفجر الأحمر»، قضيت على العملاق Apex Colossus، وأمّنت المصل المضاد عند نقطة الإخلاء. يمكنك الآن الاستمرار في طور البقاء اللانهائي أو إعادة القصة!
          </p>
        )}

        {/* 3 crisp tabular-nums metric tiles */}
        <div className="mt-5 grid grid-cols-3 gap-2.5">
          <div className="bg-[#0b1019] border border-slate-800 p-3 text-center">
            <div className="text-[10px] font-bold uppercase text-slate-400">CHAPTER</div>
            <div className="text-xl font-black text-sky-400 tabular-nums mt-0.5">
              {hud.campaignVictory ? '5/5' : `${hud.campaignChapter.index + 1}/5`}
            </div>
          </div>
          <div className="bg-[#0b1019] border border-slate-800 p-3 text-center">
            <div className="text-[10px] font-bold uppercase text-slate-400">KILLS</div>
            <div className="text-xl font-black text-amber-400 tabular-nums mt-0.5">{hud.kills}</div>
          </div>
          <div className="bg-[#0b1019] border border-slate-800 p-3 text-center">
            <div className="text-[10px] font-bold uppercase text-slate-400">SCORE</div>
            <div className="text-xl font-black text-emerald-400 tabular-nums mt-0.5">
              {hud.score.toLocaleString()}
            </div>
          </div>
        </div>

        {/* Real Graphics Quality Preset selector & Mouse Sensitivity Slider */}
        {!isGameOver && !isVictory && (
          <div className="mt-4 bg-[#0b1019] border border-slate-800 p-3 space-y-3">
            <div>
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-slate-300 mb-2">
                <Sliders className="w-3.5 h-3.5 text-amber-400" />
                <span>Render Quality & Horde Cap ({hud.fps} FPS)</span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {(['LOW', 'MEDIUM', 'HIGH', 'AUTO'] as QualityPreset[]).map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => onChangeQuality(q)}
                    className={`py-1.5 text-[11px] font-black uppercase cursor-pointer ${
                      hud.quality === q
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-[11px] font-bold uppercase text-slate-300 mb-1">
                <span>Look Sensitivity (حساسية التصويب)</span>
                <span className="text-amber-400 tabular-nums">
                  {hud.mouseSensitivity.toFixed(1)}x
                </span>
              </div>
              <input
                type="range"
                min="0.4"
                max="2.2"
                step="0.1"
                value={hud.mouseSensitivity}
                onChange={(e) => onChangeSensitivity(Number(e.target.value))}
                className="w-full accent-amber-500 cursor-pointer"
              />
            </div>
          </div>
        )}

        <div className="mt-6 flex flex-col gap-2.5">
          {isVictory ? (
            <>
              <button
                type="button"
                onClick={onContinueEndless}
                className="w-full py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-slate-950" /> Continue Endless Survival · طور البقاء
              </button>
              <button
                type="button"
                onClick={onRestart}
                className="w-full py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black uppercase tracking-wider text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" /> Replay Campaign · إعادة التختيم
              </button>
            </>
          ) : !isGameOver ? (
            <>
              <button
                type="button"
                onClick={onResume}
                className="w-full py-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-slate-950" /> Resume Mission
              </button>
              <button
                type="button"
                onClick={onSave}
                className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-emerald-300 font-bold uppercase tracking-wider text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Save className="w-4 h-4" /> Save World Delta
              </button>
              <PWAInstallButton />
            </>
          ) : (
            <button
              type="button"
              data-start="true"
              onClick={onRestart}
              className="w-full py-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" /> Try Again
            </button>
          )}

          <div className="grid grid-cols-2 gap-2">
            {!isGameOver && !isVictory && (
              <button
                type="button"
                onClick={onRestart}
                className="py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold uppercase text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Restart
              </button>
            )}
            <button
              type="button"
              onClick={onTitle}
              className={`${isGameOver || isVictory ? 'col-span-2' : ''} py-2.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 font-bold uppercase text-xs flex items-center justify-center gap-1.5 cursor-pointer`}
            >
              <Home className="w-3.5 h-3.5" /> Title Screen
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
