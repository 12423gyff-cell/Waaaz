// 5-Act Campaign Quest Tracker, Side Contracts & Lore Codex (Serializable to Save System)
import campaignData from '../data/campaign_quests_config.json';
import loreData from '../data/dialogue_lore_config.json';
import type { Lang } from './cinematics';

export interface QuestProgressState {
  currentActId: string;
  objectiveCounts: Record<string, number>;
  completedActs: string[];
  activeSideContracts: string[];
  completedSideContracts: string[];
  discoveredNotes: string[];
  discoveredBestiary: string[];
  endingReached: string | null;
}

export class QuestManager {
  state: QuestProgressState = {
    currentActId: 'act_1',
    objectiveCounts: {},
    completedActs: [],
    activeSideContracts: ['side_supply_intercept'],
    completedSideContracts: [],
    discoveredNotes: [],
    discoveredBestiary: ['walker'],
    endingReached: null,
  };

  onActStarted?: (act: any) => void;
  onActCompleted?: (act: any) => void;
  onObjectiveUpdated?: (label: string) => void;

  getCurrentAct(): any {
    return campaignData.acts.find((a) => a.id === this.state.currentActId) ?? campaignData.acts[0];
  }

  getActiveObjectives(lang: Lang = 'ar') {
    const act = this.getCurrentAct();
    if (!act) return [];
    return act.objectives.map((o: any) => {
      const targetCount = o.count ?? o.durationSec ?? 1;
      const cur = Math.min(targetCount, this.state.objectiveCounts[o.id] ?? 0);
      return {
        id: o.id,
        label: o.label[lang] ?? o.label.en,
        current: cur,
        required: targetCount,
        done: cur >= targetCount,
      };
    });
  }

  /** Emit gameplay events from engine.ts / interact.ts / enemies.ts */
  recordEvent(type: string, target: string, amount = 1, lang: Lang = 'ar') {
    const act = this.getCurrentAct();
    if (!act) return;

    let anyUpdated = false;
    for (const obj of act.objectives) {
      if (obj.type === type && (obj.target === target || obj.target === 'any_solid' || obj.target === 'any_trap')) {
        const req = obj.count ?? obj.durationSec ?? 1;
        const prev = this.state.objectiveCounts[obj.id] ?? 0;
        if (prev < req) {
          this.state.objectiveCounts[obj.id] = Math.min(req, prev + amount);
          anyUpdated = true;
          this.onObjectiveUpdated?.(obj.label[lang] ?? obj.label.en);
        }
      }
    }

    if (anyUpdated) {
      const allDone = act.objectives.every((o: any) => (this.state.objectiveCounts[o.id] ?? 0) >= (o.count ?? o.durationSec ?? 1));
      if (allDone && !this.state.completedActs.includes(act.id)) {
        this.state.completedActs.push(act.id);
        this.onActCompleted?.(act);
        if (act.nextAct) {
          this.state.currentActId = act.nextAct;
          const next = this.getCurrentAct();
          if (next) this.onActStarted?.(next);
        }
      }
    }
  }

  unlockNote(noteId: string) {
    if (!this.state.discoveredNotes.includes(noteId)) {
      this.state.discoveredNotes.push(noteId);
    }
    return loreData.loreNotes.find((n) => n.id === noteId) ?? null;
  }

  unlockBestiary(archetype: string) {
    if (!this.state.discoveredBestiary.includes(archetype)) {
      this.state.discoveredBestiary.push(archetype);
    }
  }

  serialize(): QuestProgressState {
    return JSON.parse(JSON.stringify(this.state));
  }

  hydrate(saved: Partial<QuestProgressState> | null | undefined) {
    if (!saved) return;
    this.state = { ...this.state, ...saved };
  }
}
