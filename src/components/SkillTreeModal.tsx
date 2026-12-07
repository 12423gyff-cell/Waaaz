import React from 'react';
import { Check, Lock, Sparkles, X } from 'lucide-react';
import { SKILL_TREE, SkillBranch } from '../data/gameBalanceConfig';

interface SkillTreeModalProps {
  level: number;
  skillPoints: number;
  unlockedSkills: string[];
  onUnlock: (skillId: string, cost: number) => void;
  onClose: () => void;
}

const BRANCH_META: Record<SkillBranch, { title: string; color: string; border: string }> = {
  fury_melee: {
    title: 'Fury & Melee Timing',
    color: 'text-orange-400',
    border: 'border-orange-500/60',
  },
  fps_tactical: {
    title: 'FPS Tactical Ballistics',
    color: 'text-sky-400',
    border: 'border-sky-500/60',
  },
  parkour_voxel: {
    title: 'Parkour & Voxel Eng.',
    color: 'text-emerald-400',
    border: 'border-emerald-500/60',
  },
};

export const SkillTreeModal: React.FC<SkillTreeModalProps> = ({
  level,
  skillPoints,
  unlockedSkills,
  onUnlock,
  onClose,
}) => {
  const unlockedSet = new Set(unlockedSkills);
  const branches: SkillBranch[] = ['fury_melee', 'fps_tactical', 'parkour_voxel'];

  return (
    <div className="fixed inset-0 z-40 bg-[#070a10]/90 flex items-center justify-center p-3 sm:p-6">
      <div className="w-full max-w-5xl max-h-[90vh] bg-[#101622] border border-slate-700 shadow-2xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 bg-[#0b1019] border-b border-slate-700/80">
          <div className="flex items-center gap-3">
            <Sparkles className="w-5 h-5 text-amber-400" />
            <h2 className="text-base sm:text-lg font-black uppercase tracking-wider text-white">
              Combat Fury Skill Tree
            </h2>
            <span className="px-2.5 py-0.5 bg-amber-500/20 border border-amber-500/50 text-amber-300 text-xs font-black uppercase tabular-nums">
              LVL {level}/30 · {skillPoints} SP AVAILABLE
            </span>
          </div>
          <button
            type="button"
            aria-label="Close Skill Tree"
            onClick={onClose}
            className="p-1.5 bg-slate-800 hover:bg-red-600 text-slate-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 sm:p-5 overflow-y-auto">
          {branches.map((branch) => {
            const meta = BRANCH_META[branch];
            const nodes = SKILL_TREE.filter((n) => n.branch === branch);
            return (
              <div
                key={branch}
                className={`bg-[#0b1019] border-t-4 ${meta.border} border-x border-b border-slate-800 p-3.5 flex flex-col gap-2.5`}
              >
                <h3 className={`text-sm font-black uppercase tracking-wider ${meta.color}`}>
                  {meta.title}
                </h3>
                {nodes.map((node) => {
                  const isUnlocked = unlockedSet.has(node.id);
                  const prereqMet = !node.prereq || unlockedSet.has(node.prereq);
                  const canBuy = !isUnlocked && prereqMet && skillPoints >= node.cost;
                  return (
                    <div
                      key={node.id}
                      className={`p-3 border transition-colors ${
                        isUnlocked
                          ? 'bg-emerald-950/35 border-emerald-500/60'
                          : canBuy
                            ? 'bg-[#141d2c] border-amber-500/50'
                            : 'bg-[#0e1420] border-slate-800 opacity-80'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                            TIER {node.tier} {node.tier === 4 ? '· CAPSTONE' : ''}
                          </div>
                          <div className="text-xs sm:text-sm font-black text-white">
                            {node.name}
                          </div>
                        </div>
                        {isUnlocked ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-500/20 text-emerald-300 text-[10px] font-black uppercase">
                            <Check className="w-3 h-3" /> Active
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={!canBuy}
                            onClick={() => onUnlock(node.id, node.cost)}
                            className={`px-2.5 py-1 text-[10px] font-black uppercase flex items-center gap-1 ${
                              canBuy
                                ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                            }`}
                          >
                            {!prereqMet && <Lock className="w-3 h-3" />}
                            {node.cost} SP
                          </button>
                        )}
                      </div>
                      <p className="mt-1.5 text-[11px] text-slate-300 leading-relaxed">
                        {node.description}
                      </p>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
