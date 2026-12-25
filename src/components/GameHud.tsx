import React from 'react';
import { Eye, Pause, Volume2, VolumeX, Flame } from 'lucide-react';
import { FloatingPopup, HudSnapshot } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  popups: FloatingPopup[];
  onPause: () => void;
  onToggleMute: () => void;
  onToggleZoom: () => void;
  onHonk: () => void;
}

function formatClock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  popups,
  onPause,
  onToggleMute,
  onToggleZoom,
  onHonk,
}) => {
  const quotaMet = hud.clearedPercent >= hud.quotaPercent;
  const urgent = hud.timeRemaining <= 15 && !quotaMet;
  const clearedDisplay = Math.min(100, hud.clearedPercent).toFixed(1);

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none overflow-hidden">
      {/* Floating World Coin & Drift Popups */}
      {popups.map((p) => (
        <div
          key={p.id}
          className="fixed pointer-events-none animate-coin-pop text-center"
          style={{ left: `${p.screenX}px`, top: `${p.screenY}px` }}
        >
          <div
            className={`font-mono tabular-nums font-bold text-lg drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)] ${
              p.tone === 'amber'
                ? 'text-[#fbbf24]'
                : p.tone === 'ember'
                  ? 'text-[#ff7a33]'
                  : 'text-[#7dd3fc]'
            }`}
          >
            {p.text}
          </div>
          {p.subtext && (
            <div className="text-[10px] font-semibold tracking-wider text-[#eef4fc] drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">
              {p.subtext}
            </div>
          )}
        </div>
      ))}

      {/* TOP PERIMETER CLUSTER */}
      <div className="flex items-start justify-between p-4 md:p-5 gap-4">
        {/* Top-Left: Night Status, Road Cleared Quota Bar & Coins */}
        <div className="bg-[#0c1526]/88 border border-[#dbe7f6]/15 rounded-xl px-4 py-3 min-w-[235px]">
          <div className="flex items-center justify-between gap-4 text-xs text-[#b7cbe4] mb-1.5">
            <span className="font-semibold text-[#eef4fc]">
              Night {hud.night} · {hud.nightTitle}
            </span>
            <span className="font-mono tabular-nums text-[#f5a524] font-semibold">
              {hud.coins} coins
            </span>
          </div>

          <div className="flex items-baseline justify-between gap-3 mb-1.5">
            <span className="text-xs text-[#9cb4d4]">Roads Cleared</span>
            <div className="flex items-baseline gap-1.5 font-mono tabular-nums">
              <span
                className={`text-base font-bold ${
                  quotaMet ? 'text-[#4ade80]' : 'text-[#eef4fc]'
                }`}
              >
                {clearedDisplay}%
              </span>
              <span className="text-xs text-[#7e96b8]">/ {hud.quotaPercent}% goal</span>
            </div>
          </div>

          {/* Progress Bar with Quota Tick Marker */}
          <div className="relative h-2 w-full rounded-sm bg-[#1a2942] overflow-hidden">
            <div
              className={`h-full transition-[width] duration-150 ${
                quotaMet ? 'bg-[#34d399]' : 'bg-[#f5a524]'
              }`}
              style={{ width: `${Math.min(100, hud.clearedPercent)}%` }}
            />
            <div
              className="absolute top-0 bottom-0 w-[2px] bg-[#eef4fc]"
              style={{ left: `${Math.min(99, hud.quotaPercent)}%` }}
              title={`Quota ${hud.quotaPercent}%`}
            />
          </div>

          <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#9cb4d4]">
            <span>
              {quotaMet ? 'Quota reached · keep plowing for bonus' : `Packed drifts left: ${hud.driftsRemaining}`}
            </span>
          </div>
        </div>

        {/* Top-Center: Shift Countdown Timer */}
        <div
          className={`px-5 py-2.5 rounded-xl border text-center ${
            urgent
              ? 'bg-[#3a161b]/92 border-[#f87171]/45'
              : 'bg-[#0c1526]/88 border-[#dbe7f6]/15'
          }`}
        >
          <div className="text-[11px] text-[#9cb4d4] font-medium">
            {urgent ? 'Dawn Approaching' : 'Until Dawn'}
          </div>
          <div
            className={`font-mono tabular-nums text-2xl font-bold leading-tight ${
              urgent ? 'text-[#fca5a5]' : 'text-[#f4f8ff]'
            }`}
          >
            {formatClock(hud.timeRemaining)}
          </div>
        </div>

        {/* Top-Right: Compact Utility Controls */}
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={onHonk}
            title="Play Air Horn (H)"
            className="px-3 py-2.5 rounded-lg bg-[#0c1526]/88 hover:bg-[#172642] border border-[#dbe7f6]/15 text-xs font-medium text-[#f5a524] transition-colors cursor-pointer"
          >
            Horn (H)
          </button>
          <button
            type="button"
            onClick={onToggleZoom}
            title="Toggle Camera Zoom (Z)"
            className="flex items-center gap-1.5 px-3 py-2.5 rounded-lg bg-[#0c1526]/88 hover:bg-[#172642] border border-[#dbe7f6]/15 text-xs font-medium text-[#dbe7f6] transition-colors cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5 text-[#38bdf8]" />
            <span>{hud.wideZoom ? 'Wide' : 'Close'}</span>
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
            title="Toggle Audio (M)"
            className="p-2.5 rounded-lg bg-[#0c1526]/88 hover:bg-[#172642] border border-[#dbe7f6]/15 text-[#dbe7f6] transition-colors cursor-pointer"
          >
            {hud.muted ? <VolumeX className="w-4 h-4 text-[#94a3b8]" /> : <Volume2 className="w-4 h-4 text-[#f5a524]" />}
          </button>
          <button
            type="button"
            onClick={onPause}
            aria-label="Pause shift"
            title="Pause (Esc)"
            className="p-2.5 rounded-lg bg-[#0c1526]/88 hover:bg-[#172642] border border-[#dbe7f6]/15 text-[#dbe7f6] transition-colors cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* BOTTOM PERIMETER CLUSTER */}
      <div className="fixed bottom-4 left-4 right-4 md:bottom-5 md:left-5 md:right-5 flex items-end justify-between gap-4">
        {/* Bottom-Left: Speedometer & Turbo Gauge */}
        <div className="bg-[#0c1526]/88 border border-[#dbe7f6]/15 rounded-xl px-4 py-3 min-w-[205px]">
          <div className="flex items-baseline justify-between gap-4 mb-2">
            <div className="flex items-baseline gap-1 font-mono tabular-nums">
              <span className="text-2xl font-bold text-[#f4f8ff]">{hud.speedKmh}</span>
              <span className="text-xs text-[#8ea5c7]">km/h</span>
            </div>
            {hud.heatedBladeActive && (
              <div className="flex items-center gap-1 text-[11px] font-medium text-[#ff8a4c]">
                <Flame className="w-3.5 h-3.5" />
                <span>Heated</span>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between text-[11px] text-[#9cb4d4] mb-1">
            <span>Turbo (Shift)</span>
            <span className="font-mono tabular-nums">
              {Math.round(hud.turboFuel * 100)}%
            </span>
          </div>
          <div className="h-1.5 w-full rounded-sm bg-[#1a2942] overflow-hidden">
            <div
              className={`h-full transition-[width] duration-75 ${
                hud.turboActive ? 'bg-[#7dd3fc]' : 'bg-[#38bdf8]'
              }`}
              style={{ width: `${Math.round(hud.turboFuel * 100)}%` }}
            />
          </div>
        </div>

        {/* Bottom-Right: Active Drift Combo Readout (clean quiet hint when idle, bright amber during drift combo) */}
        <div className="flex flex-col items-end gap-2">
          {(hud.comboMultiplier > 1 || hud.comboPoints > 8) && (
            <div className="bg-[#0c1526]/92 border border-[#f5a524]/45 rounded-xl px-4 py-2.5 min-w-[185px] text-right">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-xs font-semibold text-[#fbbf24]">
                  {hud.isDrifting ? 'Power Drift' : 'Combo Chain'}
                </span>
                <span className="font-mono tabular-nums text-2xl font-bold text-[#fbbf24]">
                  x{hud.comboMultiplier}
                </span>
              </div>
              <div className="font-mono tabular-nums text-xs text-[#eef4fc] mt-0.5">
                +{hud.comboPoints} bonus coins
              </div>
              <div className="mt-1.5 h-1 w-full rounded-sm bg-[#1e2d48] overflow-hidden">
                <div
                  className="h-full bg-[#f5a524]"
                  style={{ width: `${Math.round(hud.comboTimerRatio * 100)}%` }}
                />
              </div>
            </div>
          )}

          <div className="text-[11px] text-[#a7bdd9] bg-[#0c1526]/78 border border-[#dbe7f6]/12 rounded-lg px-3 py-1.5">
            <span className="font-mono text-[#eef4fc]">WASD</span> Drive ·{' '}
            <span className="font-mono text-[#f5a524]">Space</span> Drift ·{' '}
            <span className="font-mono text-[#38bdf8]">Shift</span> Turbo
          </div>
        </div>
      </div>
    </div>
  );
};
