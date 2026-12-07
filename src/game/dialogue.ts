// Dialogue, Live Walk-and-Talk Radio Comms (Combat Pause/Resume), Context Barks & Bilingual Subtitles
import loreData from '../data/dialogue_lore_config.json';
import type { Lang } from './cinematics';

export interface SubtitleCue {
  speakerId: string;
  speakerName: string;
  color: string;
  text: string;
  isCaption?: boolean; // Accessibility caption like [Heavy footsteps behind wall]
  remainingSec: number;
}

export interface ActiveChoice {
  index: number;
  label: string;
  next: string | null;
  effect?: Record<string, any>;
}

export interface InteractiveDialogueState {
  treeId: string;
  nodeId: string;
  speakerName: string;
  color: string;
  text: string;
  choices: ActiveChoice[];
}

export class DialogueManager {
  lang: Lang = 'ar';
  subtitle: SubtitleCue | null = null;
  interactive: InteractiveDialogueState | null = null;

  private radioQueue: { speaker: string; text: string; duration: number }[] = [];
  private radioPaused = false;
  private radioResumeText: string | null = null;
  private barkCooldowns = new Map<string, number>();
  private nowSec = 0;

  onEffect?: (effect: Record<string, any>) => void;

  setLanguage(lang: Lang) {
    this.lang = lang;
  }

  /** Play a live radio transmission that pauses gracefully during intense combat and resumes naturally */
  playRadio(commId: string) {
    const comm = (loreData.radioComms as Record<string, any>)[commId];
    if (!comm) return;
    this.radioQueue = comm.lines.map((l: any) => ({
      speaker: l.speaker,
      text: l[this.lang] ?? l.en,
      duration: l.duration ?? 3.8,
    }));
    this.radioResumeText = comm.resumeLine?.[this.lang] ?? comm.resumeLine?.en ?? null;
    this.radioPaused = false;
    this.popNextRadio();
  }

  /** Context-aware combat/exploration bark with anti-spam cooldown */
  triggerBark(key: keyof typeof loreData.barks, cooldownSec = 14) {
    const last = this.barkCooldowns.get(key) ?? -999;
    if (this.nowSec - last < cooldownSec) return;
    const pool = (loreData.barks as Record<string, any[]>)[key];
    if (!pool?.length) return;
    this.barkCooldowns.set(key, this.nowSec);
    const line = pool[Math.floor(Math.random() * pool.length)];
    this.showSubtitle('player', line[this.lang] ?? line.en, 3.0);
  }

  /** Accessibility caption for key spatial sounds */
  showSoundCaption(arText: string, enText: string, duration = 2.2) {
    this.subtitle = {
      speakerId: 'system',
      speakerName: '',
      color: '#CBD5E1',
      text: this.lang === 'ar' ? `[${arText}]` : `[${enText}]`,
      isCaption: true,
      remainingSec: duration,
    };
  }

  /** Open branching dialogue with an NPC or Finale choice */
  startDialogueTree(treeId: string) {
    const tree = (loreData.dialogueTrees as Record<string, any>)[treeId];
    if (!tree) return;
    this.loadNode(treeId, tree.startNode);
  }

  chooseOption(choiceIndex: number) {
    if (!this.interactive) return;
    const choice = this.interactive.choices[choiceIndex];
    if (!choice) return;
    if (choice.effect) this.onEffect?.(choice.effect);
    if (choice.next) {
      this.loadNode(this.interactive.treeId, choice.next);
    } else {
      this.interactive = null;
    }
  }

  update(dt: number, inHeavyCombat: boolean) {
    this.nowSec += dt;

    // Pause live radio if combat flares up, resume once calm
    if (inHeavyCombat && this.radioQueue.length > 0 && !this.radioPaused) {
      this.radioPaused = true;
    } else if (!inHeavyCombat && this.radioPaused && !this.subtitle) {
      this.radioPaused = false;
      if (this.radioResumeText) {
        this.radioQueue.unshift({ speaker: 'layla', text: this.radioResumeText, duration: 2.6 });
        this.radioResumeText = null;
      }
      this.popNextRadio();
    }

    if (this.subtitle) {
      this.subtitle.remainingSec -= dt;
      if (this.subtitle.remainingSec <= 0) {
        this.subtitle = null;
        if (!this.radioPaused && this.radioQueue.length > 0) {
          this.popNextRadio();
        }
      }
    }
  }

  private popNextRadio() {
    const next = this.radioQueue.shift();
    if (!next) return;
    this.showSubtitle(next.speaker, next.text, next.duration);
  }

  private showSubtitle(speakerId: string, text: string, duration: number) {
    const sp = (loreData.speakers as Record<string, any>)[speakerId] ?? { name: { ar: speakerId, en: speakerId }, color: '#FFF' };
    this.subtitle = {
      speakerId,
      speakerName: sp.name[this.lang] ?? sp.name.en,
      color: sp.color,
      text,
      remainingSec: duration,
    };
  }

  private loadNode(treeId: string, nodeId: string) {
    const tree = (loreData.dialogueTrees as Record<string, any>)[treeId];
    const node = tree?.nodes?.[nodeId];
    if (!node) {
      this.interactive = null;
      return;
    }
    const sp = (loreData.speakers as Record<string, any>)[node.speaker] ?? { name: { ar: node.speaker, en: node.speaker }, color: '#FFF' };
    this.interactive = {
      treeId,
      nodeId,
      speakerName: sp.name[this.lang] ?? sp.name.en,
      color: sp.color,
      text: node.text[this.lang] ?? node.text.en,
      choices: (node.choices ?? []).map((c: any, idx: number) => ({
        index: idx,
        label: c.label[this.lang] ?? c.label.en,
        next: c.next ?? null,
        effect: c.effect,
      })),
    };
  }
}
