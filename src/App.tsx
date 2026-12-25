import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { GarageShopModal } from './components/GarageShopModal';
import { PauseModal, ShiftResultModal } from './components/ShiftModals';
import { TitleScreen } from './components/TitleScreen';
import { SnowPlowEngine } from './game/SnowPlowEngine';
import {
  CareerState,
  FloatingPopup,
  GamePhase,
  getNightConfig,
  HornStyle,
  HudSnapshot,
  loadCareerState,
  resetCareerState,
  saveCareerState,
  ShiftSummaryData,
  UPGRADE_SPECS,
  UpgradeKey,
} from './game/types';

function createInitialHud(career: CareerState): HudSnapshot {
  const cfg = getNightConfig(career.night);
  return {
    phase: 'title',
    night: cfg.night,
    nightTitle: cfg.title,
    timeRemaining: cfg.durationSec,
    durationSec: cfg.durationSec,
    clearedPercent: 0,
    quotaPercent: Math.round(cfg.quotaPercent),
    coins: career.coins,
    shiftCoins: 0,
    speedKmh: 0,
    turboFuel: 1,
    turboActive: false,
    isDrifting: false,
    comboMultiplier: 1,
    comboPoints: 0,
    comboTimerRatio: 0,
    driftsRemaining: cfg.driftCount,
    driftsTotal: cfg.driftCount,
    wideZoom: false,
    muted: false,
    heatedBladeActive: career.upgrades.heatedBlade > 0,
    activeHorn: career.activeHorn,
    hornLevel: career.upgrades.airHorn,
  };
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SnowPlowEngine | null>(null);

  const [career, setCareer] = useState<CareerState>(() => loadCareerState());
  const careerRef = useRef<CareerState>(career);
  careerRef.current = career;

  const [phase, setPhase] = useState<GamePhase>('title');
  const [hud, setHud] = useState<HudSnapshot>(() => createInitialHud(career));
  const [summary, setSummary] = useState<ShiftSummaryData | null>(null);
  const [popups, setPopups] = useState<FloatingPopup[]>([]);
  const [webglError, setWebglError] = useState(false);

  // Mount isolated Three.js canvas once (zero re-mounts across React UI updates)
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let engine: SnowPlowEngine | null = null;
    try {
      engine = new SnowPlowEngine(container, careerRef.current, {
        onHudUpdate: (snapshot) => {
          setHud(snapshot);
        },
        onPhaseChange: (nextPhase) => {
          setPhase(nextPhase);
        },
        onPopup: (popup) => {
          setPopups((prev) => [...prev.slice(-7), popup]);
          window.setTimeout(() => {
            setPopups((prev) => prev.filter((item) => item.id !== popup.id));
          }, 1100);
        },
        onShiftComplete: (data) => {
          setSummary(data);
          setCareer((prev) => {
            const updated: CareerState = {
              ...prev,
              hasStarted: true,
              coins: prev.coins + data.totalEarnedCoins,
              night: data.passed ? prev.night + 1 : prev.night,
              records: {
                highestNight: data.passed
                  ? Math.max(prev.records.highestNight, data.night)
                  : prev.records.highestNight,
                bestShiftScore: Math.max(
                  prev.records.bestShiftScore,
                  data.totalEarnedCoins
                ),
                bestCombo: Math.max(prev.records.bestCombo, data.highestCombo),
                totalDriftsSmashed:
                  prev.records.totalDriftsSmashed + data.driftsSmashed,
              },
            };
            saveCareerState(updated);
            engineRef.current?.syncCareer(updated);
            return updated;
          });
        },
        onWebglFallback: () => {
          setWebglError(true);
        },
      });
      engineRef.current = engine;
    } catch {
      setWebglError(true);
    }

    return () => {
      engine?.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleStartShift = useCallback(() => {
    const nextCareer: CareerState = {
      ...careerRef.current,
      hasStarted: true,
    };
    setCareer(nextCareer);
    saveCareerState(nextCareer);
    setSummary(null);
    engineRef.current?.startNight(nextCareer);
  }, []);

  const handleResetCareer = useCallback(() => {
    const fresh = resetCareerState();
    setCareer(fresh);
    setSummary(null);
    engineRef.current?.syncCareer(fresh);
    engineRef.current?.startNight(fresh);
  }, []);

  const handleOpenShop = useCallback(() => {
    engineRef.current?.audio.unlock();
    engineRef.current?.setPhase('shop');
  }, []);

  const handleBuyUpgrade = useCallback((key: UpgradeKey) => {
    const spec = UPGRADE_SPECS.find((s) => s.key === key);
    if (!spec) return;

    const current = careerRef.current;
    const lv = current.upgrades[key];
    if (lv >= spec.maxLevel) return;
    const cost = spec.costs[lv];
    if (current.coins < cost) return;

    const nextLevel = lv + 1;
    let nextHorn = current.activeHorn;
    if (key === 'airHorn') {
      if (nextLevel === 1) nextHorn = 'alpine';
      if (nextLevel >= 2) nextHorn = 'sleigh';
    }

    const updated: CareerState = {
      ...current,
      coins: current.coins - cost,
      upgrades: {
        ...current.upgrades,
        [key]: nextLevel,
      },
      activeHorn: nextHorn,
    };
    setCareer(updated);
    saveCareerState(updated);
    engineRef.current?.syncCareer(updated);
    engineRef.current?.audio.playShopPurchase();
    if (key === 'airHorn') {
      window.setTimeout(() => engineRef.current?.previewHorn(nextHorn), 220);
    }
  }, []);

  const handleSelectHorn = useCallback((style: HornStyle) => {
    const updated: CareerState = {
      ...careerRef.current,
      activeHorn: style,
    };
    setCareer(updated);
    saveCareerState(updated);
    engineRef.current?.syncCareer(updated);
    engineRef.current?.previewHorn(style);
  }, []);

  const handlePreviewHorn = useCallback((style: HornStyle) => {
    engineRef.current?.previewHorn(style);
  }, []);

  const handleToggleMute = useCallback(() => {
    engineRef.current?.toggleMute();
  }, []);

  const handleToggleZoom = useCallback(() => {
    engineRef.current?.toggleZoom();
  }, []);

  const handlePause = useCallback(() => {
    engineRef.current?.setPhase('paused');
  }, []);

  const handleResume = useCallback(() => {
    engineRef.current?.setPhase('playing');
  }, []);

  const handleBackToTitle = useCallback(() => {
    setSummary(null);
    engineRef.current?.setPhase('title');
  }, []);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#0b1426]">
      {/* Isolated Full-Bleed WebGL Canvas Container */}
      <div
        ref={mountRef}
        className="w-full h-full"
        aria-label="Pinecrest Plow 3D game viewport"
      />

      {/* Graceful WebGL Fallback Surface */}
      {webglError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b1426] p-6">
          <div className="max-w-md rounded-2xl bg-[#132038] border border-[#dbe7f6]/18 p-6 text-center">
            <h1
              className="text-2xl font-bold text-[#f4f8ff]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              WebGL Context Unavailable
            </h1>
            <p className="text-sm text-[#b7cbe4] mt-2">
              Pinecrest Plow needs WebGL graphics enabled to render the 3D snowy mountain town. Try refreshing or enabling hardware acceleration in your browser.
            </p>
          </div>
        </div>
      )}

      {/* Title Screen */}
      {phase === 'title' && !webglError && (
        <TitleScreen
          career={career}
          muted={hud.muted}
          onStart={handleStartShift}
          onOpenShop={handleOpenShop}
          onResetCareer={handleResetCareer}
          onToggleMute={handleToggleMute}
        />
      )}

      {/* Active Gameplay HUD */}
      {(phase === 'playing' || phase === 'paused') && !webglError && (
        <GameHud
          hud={hud}
          popups={popups}
          onPause={handlePause}
          onToggleMute={handleToggleMute}
          onToggleZoom={handleToggleZoom}
          onHonk={() => handlePreviewHorn(career.activeHorn)}
        />
      )}

      {/* Pause Modal */}
      {phase === 'paused' && !webglError && (
        <PauseModal
          night={hud.night}
          nightTitle={hud.nightTitle}
          muted={hud.muted}
          onResume={handleResume}
          onRestartShift={handleStartShift}
          onToggleMute={handleToggleMute}
          onBackToTitle={handleBackToTitle}
        />
      )}

      {/* Shift Summary / Missed Quota Modal */}
      {(phase === 'summary' || phase === 'gameover') && summary && !webglError && (
        <ShiftResultModal
          summary={summary}
          totalCoins={career.coins}
          onOpenGarage={handleOpenShop}
          onRetryNight={handleStartShift}
          onQuickNextNight={handleStartShift}
        />
      )}

      {/* Pinecrest Garage Shop Overlay with Live 3D Truck Preview */}
      {phase === 'shop' && !webglError && (
        <GarageShopModal
          career={career}
          onBuyUpgrade={handleBuyUpgrade}
          onSelectHorn={handleSelectHorn}
          onPreviewHorn={handlePreviewHorn}
          onStartNextNight={handleStartShift}
        />
      )}
    </div>
  );
}
