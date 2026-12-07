import { useCallback, useEffect, useRef, useState } from 'react';
import { CodexJournalModal } from './components/CodexJournalModal';
import { CommandCenterModal, CommandTabId } from './components/CommandCenterModal';
import { GameHud } from './components/GameHud';
import { InventoryModal } from './components/InventoryModal';
import { PauseAndOutcomeModal } from './components/PauseAndOutcomeModal';
import { OfflineIndicator } from './components/PWAInstallButton';
import { SkillTreeModal } from './components/SkillTreeModal';
import { TitleOverlay } from './components/TitleOverlay';
import { soundEngine } from './game/soundEngine';
import { HudSnapshot, VoxelFuryEngine } from './game/voxelWorldScene';

type ActiveModal = 'none' | 'inventory' | 'skills' | 'journal' | 'command';

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<VoxelFuryEngine | null>(null);
  const resumeAfterModalRef = useRef(false);

  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [activeModal, setActiveModal] = useState<ActiveModal>('none');
  const [commandTab, setCommandTab] = useState<CommandTabId>('genie');
  const [muted, setMuted] = useState(false);

  const hudPhaseRef = useRef<HudSnapshot['phase']>('title');
  const activeModalRef = useRef<ActiveModal>('none');

  useEffect(() => {
    if (hud) hudPhaseRef.current = hud.phase;
  }, [hud]);

  useEffect(() => {
    activeModalRef.current = activeModal;
  }, [activeModal]);

  // Mount Three.js VoxelFuryEngine once in an isolated sibling container
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new VoxelFuryEngine(mount, (snap) => {
      setHud(snap);
    });
    engineRef.current = engine;

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      engine.startGame(params.get('skipintro') === '1');
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const openOverlay = useCallback((modal: Exclude<ActiveModal, 'none'>, tab?: CommandTabId) => {
    const engine = engineRef.current;
    if (tab) setCommandTab(tab);
    if (hudPhaseRef.current === 'playing' && engine) {
      resumeAfterModalRef.current = true;
      engine.pauseGame();
    }
    setActiveModal(modal);
  }, []);

  const closeOverlay = useCallback(() => {
    setActiveModal('none');
    if (resumeAfterModalRef.current && engineRef.current) {
      resumeAfterModalRef.current = false;
      engineRef.current.resumeGame();
    }
  }, []);

  const toggleMute = useCallback(() => {
    const nextMuted = soundEngine.toggleMute();
    setMuted(nextMuted);
  }, []);

  // Global keyboard shortcuts (Tab, K, C, M, Esc/P)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }

      const engine = engineRef.current;
      if (!engine) return;

      if (e.code === 'Tab') {
        if (activeModalRef.current === 'inventory') {
          e.preventDefault();
          closeOverlay();
        } else if (hudPhaseRef.current === 'playing' && activeModalRef.current === 'none') {
          e.preventDefault();
          openOverlay('inventory');
        }
        return;
      }

      if (e.code === 'KeyK') {
        if (activeModalRef.current === 'skills') {
          e.preventDefault();
          closeOverlay();
        } else if (hudPhaseRef.current === 'playing' && activeModalRef.current === 'none') {
          e.preventDefault();
          openOverlay('skills');
        }
        return;
      }

      if (e.code === 'KeyJ') {
        if (activeModalRef.current === 'journal') {
          e.preventDefault();
          closeOverlay();
        } else if (hudPhaseRef.current === 'playing' && activeModalRef.current === 'none') {
          e.preventDefault();
          openOverlay('journal');
        }
        return;
      }

      if (e.code === 'KeyC' && !e.shiftKey && !e.ctrlKey && !e.metaKey) {
        if (activeModalRef.current === 'command') {
          e.preventDefault();
          closeOverlay();
        } else if (activeModalRef.current === 'none' && hudPhaseRef.current !== 'gameover') {
          e.preventDefault();
          openOverlay('command', 'genie');
        }
        return;
      }

      if (e.code === 'KeyM') {
        toggleMute();
        return;
      }

      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (activeModalRef.current !== 'none') {
          e.preventDefault();
          closeOverlay();
        } else if (hudPhaseRef.current === 'playing') {
          e.preventDefault();
          engine.pauseGame();
        } else if (hudPhaseRef.current === 'paused') {
          e.preventDefault();
          engine.resumeGame();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [openOverlay, closeOverlay, toggleMute]);

  const engine = engineRef.current;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#0b1018]">
      {/* Isolated WebGL2 Voxel Canvas Mount */}
      <div
        ref={canvasMountRef}
        data-testid="voxel-canvas"
        className="fixed inset-0 w-full h-full"
      />

      {/* Title Screen Overlay over Live 3D Voxel World */}
      {hud && hud.phase === 'title' && activeModal === 'none' && (
        <TitleOverlay
          bestScore={hud.bestScore}
          onStart={() => engine?.startGame()}
          onOpenGenie={() => openOverlay('command', 'genie')}
          onOpenCommandCenter={() => openOverlay('command', 'voice')}
        />
      )}

      {/* Active Gameplay HUD */}
      {hud && hud.phase === 'playing' && activeModal === 'none' && (
        <GameHud
          hud={hud}
          muted={muted}
          onToggleMute={toggleMute}
          onToggleFlashlight={() => engine?.toggleFlashlight()}
          onToggleLang={() => engine?.setLanguage(hud.lang === 'ar' ? 'en' : 'ar')}
          onPause={() => engine?.pauseGame()}
          onOpenInventory={() => openOverlay('inventory')}
          onOpenSkills={() => openOverlay('skills')}
          onOpenJournal={() => openOverlay('journal')}
          onOpenCommand={() => openOverlay('command', 'genie')}
          onSelectSlot={(idx) => engine?.selectHotbarSlot(idx)}
          onTouchMove={(dx, dz) => engine?.setTouchMove(dx, dz)}
          onTouchLook={(dx, dy) => engine?.applyTouchLook(dx, dy)}
          onPrimaryAction={() => engine?.triggerPrimaryAction()}
          onSecondaryAction={() => engine?.triggerSecondaryAction()}
          onQuickMelee={() => engine?.triggerQuickMelee()}
          onInteract={() => engine?.triggerInteractOrLoot()}
          onReload={() => engine?.triggerReload()}
          onDodge={() => engine?.triggerDodge()}
          onFury={() => engine?.triggerUnleashedFury()}
          onJump={() => engine?.triggerJump()}
          onDismissLoreNote={() => engine?.dismissLoreNote()}
          onChooseDialogue={(idx) => engine?.chooseDialogueOption(idx)}
          onSkipCinematic={() => engine?.skipActiveCinematic()}
        />
      )}

      {/* Pause, Campaign Victory & Game Over Modal (suppressed while Inventory/Skills/Command Center is open) */}
      {hud &&
        activeModal === 'none' &&
        (hud.phase === 'paused' || hud.phase === 'gameover' || hud.phase === 'victory') && (
          <PauseAndOutcomeModal
            hud={hud}
            onResume={() => engine?.resumeGame()}
            onContinueEndless={() => engine?.continueEndlessAfterVictory()}
            onRestart={() => engine?.restartGame()}
            onTitle={() => engine?.returnToTitle()}
            onSave={() => {
              engine?.saveWorldProgress();
            }}
            onChangeQuality={(q) => engine?.setQuality(q)}
            onChangeSensitivity={(mult) => engine?.setMouseSensitivity(mult)}
          />
        )}

      {/* Tactical Inventory & Killbox Crafting Modal */}
      {hud && activeModal === 'inventory' && engine && (
        <InventoryModal
          inventory={engine.getInventoryState()}
          craftCostMult={engine.getCraftCostMult()}
          onInventoryChanged={() => engine.notifyInventoryMutated()}
          onSaveWorld={() => engine.saveWorldProgress()}
          onLoadWorld={() => engine.loadWorldProgress()}
          onTriggerLootDrop={() => {
            closeOverlay();
            engine.spawnSupplyDropWaveNow();
          }}
          onClose={closeOverlay}
        />
      )}

      {/* Combat Fury Skill Tree Modal */}
      {hud && activeModal === 'skills' && engine && (
        <SkillTreeModal
          level={hud.level}
          skillPoints={hud.skillPoints}
          unlockedSkills={hud.unlockedSkills}
          onUnlock={(skillId, cost) => engine.unlockSkill(skillId, cost)}
          onClose={closeOverlay}
        />
      )}

      {/* Campaign Journal, Zombie Bestiary & Lore Codex Modal */}
      {hud && activeModal === 'journal' && engine && (
        <CodexJournalModal
          hud={hud}
          onClose={closeOverlay}
          onToggleLang={() => engine.setLanguage(hud.lang === 'ar' ? 'en' : 'ar')}
          onStartDialogue={(treeId) => engine.startDialogueTree(treeId)}
          onReadNote={(noteId) => engine.unlockQuestNote(noteId)}
          onRechargeBattery={() => engine.rechargeFlashlightBattery(45)}
          onPreviewCinematic={(seqId) => engine.triggerCinematicPreview(seqId)}
        />
      )}

      {/* OVERWATCH AI Command Center & Genie 4 Modal */}
      {activeModal === 'command' && (
        <CommandCenterModal initialTab={commandTab} onClose={closeOverlay} />
      )}

      <OfflineIndicator />
    </div>
  );
}
