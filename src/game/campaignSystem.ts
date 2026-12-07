/**
 * 5-Chapter Playable Story Campaign ("Operation Red Dawn / عملية الفجر الأحمر")
 * Pure testable state machine combining Voxel Fury's POIs with godot-fps-horror's
 * narrative notes, keycards, horror escalation, character voices, and Campaign Victory!
 */
import { PoiId } from '../data/gameBalanceConfig';

export interface CharacterDialogue {
  id: string;
  speakerAr: string;
  speakerEn: string;
  roleColor: string;
  voiceName: string;
  style: string;
  textAr: string;
  textEn: string;
}

export interface HorrorLoreNote {
  id: string;
  poiId: PoiId;
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
}

export interface CampaignChapter {
  index: number; // 0..4
  code: string;
  titleAr: string;
  titleEn: string;
  objectiveAr: string;
  objectiveEn: string;
  targetPoi: PoiId;
  requiredKills: number;
  requiresInteract: boolean;
  requiresBossKill?: boolean;
  introDialogue: CharacterDialogue;
  completeDialogue?: CharacterDialogue;
}

export const HORROR_LORE_NOTES: Record<string, HorrorLoreNote> = {
  note_gas_station: {
    id: 'note_gas_station',
    poiId: 'gas_station',
    titleAr: 'سجل الاستقبال — اليوم ٤١',
    titleEn: 'Intake Ledger — Day 41',
    bodyAr:
      'توقف الصراخ من الجناح الغربي الليلة الماضية. الدكتورة ليلى أخفت المصل في مستشفى الحجر الصحي قبل انهيار البوابات. إذا كنت تقرأ هذا: خذ بطاقة الترسانة من مركز الشرطة أولاً، ولا تطفئ مصباحك أبداً في الظلام.',
    bodyEn:
      'The screaming from the west ward stopped last night. Dr. Layla sealed the serum inside the Quarantine Clinic before the gates collapsed. Take the Armory Keycard from the Police Outpost first—and never turn off your flashlight in the dark.',
  },
  note_police_outpost: {
    id: 'note_police_outpost',
    poiId: 'police_outpost',
    titleAr: 'بلاغ الملازم طارق — الترسانة',
    titleEn: 'Lt. Tariq — Armory Dispatch',
    bodyAr:
      'الزومبي السريع (Sprinters) اخترقوا السياج الشرقي. تركت لك بندقية الصيد التكتيكية وبطاقة الإخلاء داخل البرج. شغّل الكشافات وتوجه فوراً إلى مستشفى الحجر لإنقاذ المصل قبل حلول القمر الدموي.',
    bodyEn:
      'Sprinters breached the east fence. I left the Tactical Shotgun and Extraction Keycard in the watchtower. Keep moving toward the Quarantine Clinic to recover the serum before Blood Moon rises.',
  },
  note_quarantine_clinic: {
    id: 'note_quarantine_clinic',
    poiId: 'quarantine_clinic',
    titleAr: 'آخر صفحة — مذكرات الدكتورة ليلى',
    titleEn: 'Dr. Layla — Last Research Page',
    bodyAr:
      'المصل جاهز! لكن وحش القمر الدموي (Apex Colossus) سمع صفارات الطوارئ وهو يتجه نحوك الآن. جهّز فخاخك الدفاعية، اسحقه بالكامل، ثم أطلق إشارة الإخلاء من صندوق الإمداد الجوي للهروب حياً.',
    bodyEn:
      'The serum is stabilized! But the Apex Colossus heard the sirens and is hunting you now. Fortify your killbox traps, bring the beast down, then trigger the Extraction Flare at the Supply Drop to escape.',
  },
};

export const CAMPAIGN_CHAPTERS: CampaignChapter[] = [
  {
    index: 0,
    code: 'CH 01',
    titleAr: 'نداء الاستغاثة',
    titleEn: 'Distress Signal',
    objectiveAr: 'صفّي المصابين (٢) وافحص محطة الوقود [E]',
    objectiveEn: 'Eliminate 2 infected & inspect Highway Gas Station [E]',
    targetPoi: 'gas_station',
    requiredKills: 2,
    requiresInteract: true,
    introDialogue: {
      id: 'ch1_intro',
      speakerAr: 'القائد راشد — OVERWATCH',
      speakerEn: 'Commander Rashid',
      roleColor: '#f59e0b',
      voiceName: 'Charon',
      style: 'Deep, calm, authoritative military commander over tactical radio',
      textAr:
        'استيقظ يا بطل! الفيروس ابتلع الغابة. امسك سلاحك، صفّي الزومبي أمامك وتوجه إلى محطة الوقود لفحص رسالة الدكتورة ليلى.',
      textEn:
        'Wake up! The outbreak has overrun Pinewood. Raise your carbine, clear the infected ahead, and inspect the Gas Station for Dr. Layla’s signal.',
    },
  },
  {
    index: 1,
    code: 'CH 02',
    titleAr: 'ترسانة الشرطة',
    titleEn: 'The Precinct Armory',
    objectiveAr: 'تقدم إلى مركز الشرطة واجمع بطاقة الإخلاء [E]',
    objectiveEn: 'Reach Police Outpost & recover the Armory Keycard [E]',
    targetPoi: 'police_outpost',
    requiredKills: 5,
    requiresInteract: true,
    introDialogue: {
      id: 'ch2_intro',
      speakerAr: 'الملازم طارق — الاستطلاع',
      speakerEn: 'Lt. Tariq — Recon',
      roleColor: '#38bdf8',
      voiceName: 'Orus',
      style: 'Urgent, tense field scout speaking quietly on radio',
      textAr:
        'هنا طارق! الزومبي يحاصرون مركز الشرطة. تعال للبرج بسرعة، تركت لك بطاقة الإخلاء وذخيرة ثقيلة قبل أن ينقطع الإرسال!',
      textEn:
        'This is Tariq! Infected are swarming the Police Outpost. Get to the watchtower—I stashed the Extraction Keycard and heavy shotgun shells for you!',
    },
  },
  {
    index: 2,
    code: 'CH 03',
    titleAr: 'جناح الحجر الملعون',
    titleEn: 'Quarantine Ward',
    objectiveAr: 'اقتحم مستشفى الحجر واستعد عينة المصل [E]',
    objectiveEn: 'Breach Quarantine Clinic & recover Dr. Layla’s Serum [E]',
    targetPoi: 'quarantine_clinic',
    requiredKills: 8,
    requiresInteract: true,
    introDialogue: {
      id: 'ch3_intro',
      speakerAr: 'الدكتورة ليلى — المختبر',
      speakerEn: 'Dr. Layla — BioLab',
      roleColor: '#34d399',
      voiceName: 'Kore',
      style: 'Urgent, worried scientist whispering over static radio',
      textAr:
        'أرجوك أسرع! شغّل الكشاف الضوئي [L]. المصل ما زال داخل مستشفى الحجر الصحي، وهناك مخلوقات تتربص في الظلام!',
      textEn:
        'Please hurry! Turn on your flashlight [L]. The serum is still locked inside the Quarantine Clinic, and stalkers are hunting in the dark!',
    },
  },
  {
    index: 3,
    code: 'CH 04',
    titleAr: 'ليلة القمر الدموي',
    titleEn: 'Blood Moon Siege',
    objectiveAr: 'اهزم زعيم القمر الدموي (Apex Colossus)',
    objectiveEn: 'Defeat the Blood Moon Boss (Apex Colossus)',
    targetPoi: 'supply_drop',
    requiredKills: 10,
    requiresInteract: false,
    requiresBossKill: true,
    introDialogue: {
      id: 'ch4_intro',
      speakerAr: 'القائد راشد — OVERWATCH',
      speakerEn: 'Commander Rashid',
      roleColor: '#ef4444',
      voiceName: 'Charon',
      style: 'Intense urgent emergency broadcast',
      textAr:
        'تحذير أحمر! القمر الدموي ارتفع وزعيم العملاق المدرع يتقدم نحو موقعك! ازرع الفخاخ واسحقه بكل قوتك!',
      textEn:
        'Red alert! Blood Moon is rising and the Apex Colossus boss is charging your position! Deploy killbox traps and take that monster down!',
    },
  },
  {
    index: 4,
    code: 'CH 05',
    titleAr: 'الإخلاء النهائي',
    titleEn: 'Final Extraction',
    objectiveAr: 'اركض إلى شعلة الإمداد الجوي وأطلق إشارة الإخلاء [E]',
    objectiveEn: 'Sprint to the Supply Drop Flare & trigger Extraction [E]',
    targetPoi: 'supply_drop',
    requiredKills: 10,
    requiresInteract: true,
    introDialogue: {
      id: 'ch5_intro',
      speakerAr: 'الدكتورة ليلى — المختبر',
      speakerEn: 'Dr. Layla — BioLab',
      roleColor: '#f59e0b',
      voiceName: 'Kore',
      style: 'Relieved, triumphant urgent voice over helicopter radio',
      textAr:
        'العملاق سقط! مروحية الإنقاذ فوق شعلة الإمداد الجوي الآن! اركض إلى الشعلة واضغط [E] لإتمام التختيم والهروب بالمصل!',
      textEn:
        'The Colossus is down! Rescue chopper is hovering over the Supply Drop flare! Sprint to the beacon and press [E] to extract with the serum!',
    },
    completeDialogue: {
      id: 'ch5_victory',
      speakerAr: 'القائد راشد — OVERWATCH',
      speakerEn: 'Commander Rashid',
      roleColor: '#22c55e',
      voiceName: 'Charon',
      style: 'Proud, heroic triumphant commander',
      textAr:
        'أحسنت يا بطل! المصل بأمان والمروحية تغادر المنطقة. لقد أتممت تختيم عملية الفجر الأحمر بنجاح أسطوري!',
      textEn:
        'Outstanding work! The serum is secure and extraction is complete. You conquered Operation Red Dawn!',
    },
  },
];

export interface CampaignState {
  chapterIndex: number; // 0..4
  completed: boolean;
  endlessMode: boolean;
  hasKeycard: boolean;
  hasSerum: boolean;
  bossSpawned: boolean;
  bossDefeated: boolean;
  interactedPois: Set<PoiId>;
  collectedNotes: string[];
  activeDialogue: CharacterDialogue | null;
  dialogueTimerSec: number;
  activeNote: HorrorLoreNote | null;
}

export function createCampaignState(): CampaignState {
  return {
    chapterIndex: 0,
    completed: false,
    endlessMode: false,
    hasKeycard: false,
    hasSerum: false,
    bossSpawned: false,
    bossDefeated: false,
    interactedPois: new Set(),
    collectedNotes: [],
    activeDialogue: CAMPAIGN_CHAPTERS[0].introDialogue,
    dialogueTimerSec: 11,
    activeNote: null,
  };
}

export function getCurrentChapter(state: CampaignState): CampaignChapter {
  return CAMPAIGN_CHAPTERS[Math.min(state.chapterIndex, CAMPAIGN_CHAPTERS.length - 1)];
}

export interface CampaignAdvanceResult {
  advanced: boolean;
  chapterCompletedIndex?: number;
  triggerBloodMoonBoss?: boolean;
  campaignVictory?: boolean;
  newDialogue?: CharacterDialogue;
  unlockedNote?: HorrorLoreNote;
}

/**
 * Evaluates campaign progress whenever the player gets a kill, defeats the boss, or interacts with a POI.
 */
export function evaluateCampaignProgress(
  state: CampaignState,
  totalKills: number,
  interactedPoi?: PoiId,
  killedBoss = false,
): CampaignAdvanceResult {
  if (state.completed) return { advanced: false };

  const ch = getCurrentChapter(state);
  let unlockedNote: HorrorLoreNote | undefined;

  if (interactedPoi) {
    state.interactedPois.add(interactedPoi);
    if (interactedPoi === 'gas_station' && !state.collectedNotes.includes('note_gas_station')) {
      state.collectedNotes.push('note_gas_station');
      unlockedNote = HORROR_LORE_NOTES.note_gas_station;
    } else if (interactedPoi === 'police_outpost') {
      state.hasKeycard = true;
      if (!state.collectedNotes.includes('note_police_outpost')) {
        state.collectedNotes.push('note_police_outpost');
        unlockedNote = HORROR_LORE_NOTES.note_police_outpost;
      }
    } else if (interactedPoi === 'quarantine_clinic') {
      state.hasSerum = true;
      if (!state.collectedNotes.includes('note_quarantine_clinic')) {
        state.collectedNotes.push('note_quarantine_clinic');
        unlockedNote = HORROR_LORE_NOTES.note_quarantine_clinic;
      }
    }
  }

  if (killedBoss) {
    state.bossDefeated = true;
  }

  const killsMet = totalKills >= ch.requiredKills;
  const interactMet = !ch.requiresInteract || state.interactedPois.has(ch.targetPoi);
  const bossMet = !ch.requiresBossKill || state.bossDefeated;

  // Special guard for Final Extraction: allow extracting once player reached Ch 5 & interacts with supply_drop
  const extractionReady = ch.index < 4 || interactedPoi === 'supply_drop';

  if (killsMet && interactMet && bossMet && extractionReady) {
    const completedIdx = ch.index;
    if (ch.index >= CAMPAIGN_CHAPTERS.length - 1) {
      state.completed = true;
      state.activeDialogue = ch.completeDialogue ?? null;
      state.dialogueTimerSec = 12;
      return {
        advanced: true,
        chapterCompletedIndex: completedIdx,
        campaignVictory: true,
        newDialogue: ch.completeDialogue,
        unlockedNote,
      };
    }

    state.chapterIndex += 1;
    const nextCh = getCurrentChapter(state);
    state.activeDialogue = nextCh.introDialogue;
    state.dialogueTimerSec = 11;
    const triggerBloodMoonBoss = nextCh.requiresBossKill === true && !state.bossSpawned;
    if (triggerBloodMoonBoss) {
      state.bossSpawned = true;
    }
    return {
      advanced: true,
      chapterCompletedIndex: completedIdx,
      triggerBloodMoonBoss,
      newDialogue: nextCh.introDialogue,
      unlockedNote,
    };
  }

  return { advanced: false, unlockedNote };
}
