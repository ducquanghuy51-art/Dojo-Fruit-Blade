/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BLADE_STYLES,
  BladeHsl,
  BladeStyleId,
  DojoThemeId,
  GameMode,
  HudSnapshot,
  RunSummary,
  SavedProfile,
} from './core/types';
import { loadProfile, recordRunInProfile, saveProfile } from './core/storage';
import { DojoGameEngine } from './renderers/gameEngine';
import { ArmoryModal } from './ui/ArmoryModal';
import { GameHud } from './ui/GameHud';
import { GameOverModal } from './ui/GameOverModal';
import { PauseModal } from './ui/PauseModal';
import { OfflineIndicator } from './ui/PWAInstallButton';
import { TitleOverlay } from './ui/TitleOverlay';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  mode: 'classic',
  score: 0,
  bestScore: 0,
  lives: 3,
  maxLives: 3,
  timeRemaining: 0,
  blitzStreak: 0,
  maxCombo: 0,
  fruitsSliced: 0,
  criticalHits: 0,
  buffs: {
    freezeRemaining: 0,
    doubleRemaining: 0,
    frenzyRemaining: 0,
    pomegranateRemaining: 0,
    pomegranateHits: 0,
  },
  callouts: [],
  bombFlashAlpha: 0,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<DojoGameEngine | null>(null);

  const [profile, setProfile] = useState<SavedProfile>(() => loadProfile());
  const [selectedMode, setSelectedMode] = useState<GameMode>('classic');
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [summary, setSummary] = useState<RunSummary | null>(null);
  const [armoryOpen, setArmoryOpen] = useState(false);

  // Refs for stable single-mount WebGL engine callbacks
  const profileRef = useRef(profile);
  profileRef.current = profile;
  const selectedModeRef = useRef(selectedMode);
  selectedModeRef.current = selectedMode;
  const armoryOpenRef = useRef(armoryOpen);
  armoryOpenRef.current = armoryOpen;

  // Mount Three.js engine ONCE inside isolated sibling canvas container
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const initial = profileRef.current;
    const engine = new DojoGameEngine(
      mount,
      {
        onHudUpdate: (snapshot) => {
          setHud(snapshot);
        },
        onGameOver: (runSummary) => {
          setSummary(runSummary);
          setProfile((prev) => {
            const next = recordRunInProfile(prev, runSummary);
            engine.setBestScores(next.bestScores);
            return next;
          });
        },
      },
      {
        dojo: initial.selectedDojo,
        blade: initial.selectedBlade,
        bladeHsl: initial.bladeHsl,
        muted: initial.muted,
        bestScores: initial.bestScores,
      },
    );
    engineRef.current = engine;

    // Support ?autostart=1 query param (and optional ?mode=zen|arcade|classic)
    const params = new URLSearchParams(window.location.search);
    const paramMode = params.get('mode');
    const bootMode: GameMode =
      paramMode === 'zen' || paramMode === 'arcade' || paramMode === 'classic'
        ? paramMode
        : 'classic';
    if (bootMode !== 'classic') {
      setSelectedMode(bootMode);
    }
    if (params.get('autostart') === '1') {
      engine.startGame(bootMode);
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleStart = useCallback((mode: GameMode) => {
    setSummary(null);
    setArmoryOpen(false);
    setSelectedMode(mode);
    engineRef.current?.startGame(mode);
  }, []);

  const handlePause = useCallback(() => {
    engineRef.current?.pause();
  }, []);

  const handleResume = useCallback(() => {
    engineRef.current?.resume();
  }, []);

  const handleReturnTitle = useCallback(() => {
    setSummary(null);
    setArmoryOpen(false);
    engineRef.current?.returnToTitle();
  }, []);

  const handleToggleMute = useCallback(() => {
    setProfile((prev) => {
      const next: SavedProfile = { ...prev, muted: !prev.muted };
      saveProfile(next);
      engineRef.current?.setMuted(next.muted);
      return next;
    });
  }, []);

  const handleSelectDojo = useCallback((dojo: DojoThemeId) => {
    setProfile((prev) => {
      const next: SavedProfile = { ...prev, selectedDojo: dojo };
      saveProfile(next);
      engineRef.current?.setDojoTheme(dojo);
      return next;
    });
  }, []);

  const handleSelectBlade = useCallback((blade: BladeStyleId) => {
    const defaultHsl = { ...BLADE_STYLES[blade].defaultHsl };
    setProfile((prev) => {
      const next: SavedProfile = {
        ...prev,
        selectedBlade: blade,
        bladeHsl: defaultHsl,
      };
      saveProfile(next);
      engineRef.current?.setBladeStyle(blade, defaultHsl);
      return next;
    });
  }, []);

  const handleChangeBladeHsl = useCallback((hsl: BladeHsl) => {
    setProfile((prev) => {
      const next: SavedProfile = { ...prev, bladeHsl: hsl };
      saveProfile(next);
      engineRef.current?.setBladeStyle(next.selectedBlade, hsl);
      return next;
    });
  }, []);

  // Keyboard shortcuts: Enter/Space to start on title, P/Escape to pause/resume, M mute, R restart
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const engine = engineRef.current;
      if (!engine) return;
      const phase = engine.getPhase();

      if (armoryOpenRef.current) {
        if (e.key === 'Escape') {
          setArmoryOpen(false);
        }
        return;
      }

      if (phase === 'title' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        handleStart(selectedModeRef.current);
      } else if (phase === 'playing' && (e.key === 'Escape' || e.key === 'p' || e.key === 'P')) {
        e.preventDefault();
        handlePause();
      } else if (phase === 'paused' && (e.key === 'Escape' || e.key === 'p' || e.key === 'P')) {
        e.preventDefault();
        handleResume();
      } else if ((phase === 'playing' || phase === 'paused') && (e.key === 'r' || e.key === 'R')) {
        e.preventDefault();
        handleStart(selectedModeRef.current);
      } else if (e.key === 'm' || e.key === 'M') {
        handleToggleMute();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlePause, handleResume, handleStart, handleToggleMute]);

  return (
    <main className="relative h-[100dvh] w-full overflow-hidden">
      {/* Isolated WebGL 3D Canvas Container */}
      <div ref={canvasMountRef} className="fixed inset-0 z-0 h-full w-full" />

      {/* Title Screen */}
      {hud.phase === 'title' && !armoryOpen && (
        <TitleOverlay
          profile={profile}
          selectedMode={selectedMode}
          onSelectMode={setSelectedMode}
          onStart={handleStart}
          onOpenArmory={() => setArmoryOpen(true)}
          onToggleMute={handleToggleMute}
        />
      )}

      {/* Live Minimal Gameplay HUD */}
      {(hud.phase === 'playing' || hud.phase === 'paused') && (
        <GameHud
          hud={hud}
          dojoTheme={profile.selectedDojo}
          muted={profile.muted}
          onPause={handlePause}
          onRestart={() => handleStart(selectedMode)}
          onToggleMute={handleToggleMute}
        />
      )}

      {/* Pause Modal */}
      {hud.phase === 'paused' && (
        <PauseModal
          dojoTheme={profile.selectedDojo}
          score={hud.score}
          onResume={handleResume}
          onRestart={() => handleStart(selectedMode)}
          onReturnTitle={handleReturnTitle}
        />
      )}

      {/* Artful Game Over Summary */}
      {hud.phase === 'gameover' && summary && !armoryOpen && (
        <GameOverModal
          summary={summary}
          dojoTheme={profile.selectedDojo}
          onPlayAgain={() => handleStart(selectedMode)}
          onOpenArmory={() => setArmoryOpen(true)}
          onReturnTitle={handleReturnTitle}
        />
      )}

      {/* Blade Armory & 4 Dojo Themes Modal */}
      {armoryOpen && (
        <ArmoryModal
          profile={profile}
          onSelectDojo={handleSelectDojo}
          onSelectBlade={handleSelectBlade}
          onChangeBladeHsl={handleChangeBladeHsl}
          onClose={() => setArmoryOpen(false)}
        />
      )}

      <OfflineIndicator />
    </main>
  );
}
