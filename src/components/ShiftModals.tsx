import React from 'react';
import { ArrowRight, Play, RotateCcw, Volume2, VolumeX, Wrench } from 'lucide-react';
import { ShiftSummaryData } from '../game/types';

interface PauseModalProps {
  night: number;
  nightTitle: string;
  muted: boolean;
  onResume: () => void;
  onRestartShift: () => void;
  onToggleMute: () => void;
  onBackToTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  night,
  nightTitle,
  muted,
  onResume,
  onRestartShift,
  onToggleMute,
  onBackToTitle,
}) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#070e1c]/65">
      <div className="animate-modal-settle w-full max-w-sm bg-[#0c1526]/96 border border-[#dbe7f6]/18 rounded-2xl p-6 shadow-2xl shadow-black/60">
        <div className="text-xs text-[#9cb4d4]">
          Night {night} · {nightTitle}
        </div>
        <h2
          className="text-2xl font-bold text-[#f4f8ff] mt-0.5 mb-5"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Shift Paused
        </h2>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#dc3535] hover:bg-[#e74444] text-white font-semibold text-sm transition-colors cursor-pointer"
          >
            <Play className="w-4 h-4" />
            <span>Resume Shift</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            className="w-full flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#132038] hover:bg-[#1a2b4a] border border-[#dbe7f6]/14 text-[#e2eefb] font-medium text-sm transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4 text-[#94a3b8]" /> : <Volume2 className="w-4 h-4 text-[#f5a524]" />}
            <span>{muted ? 'Sound: Muted' : 'Sound: On'}</span>
          </button>

          <button
            type="button"
            onClick={onRestartShift}
            className="w-full flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#132038] hover:bg-[#1a2b4a] border border-[#dbe7f6]/14 text-[#e2eefb] font-medium text-sm transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 text-[#38bdf8]" />
            <span>Restart Night {night}</span>
          </button>

          <button
            type="button"
            onClick={onBackToTitle}
            className="w-full px-5 py-2.5 rounded-xl text-[#9cb4d4] hover:text-white text-xs font-medium transition-colors cursor-pointer"
          >
            Return to Title Screen
          </button>
        </div>
      </div>
    </div>
  );
};

interface ShiftResultModalProps {
  summary: ShiftSummaryData;
  totalCoins: number;
  onOpenGarage: () => void;
  onRetryNight: () => void;
  onQuickNextNight: () => void;
}

export const ShiftResultModal: React.FC<ShiftResultModalProps> = ({
  summary,
  totalCoins,
  onOpenGarage,
  onRetryNight,
  onQuickNextNight,
}) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#070e1c]/68">
      <div className="animate-modal-settle w-full max-w-md bg-[#0c1526]/96 border border-[#dbe7f6]/18 rounded-2xl p-6 shadow-2xl shadow-black/60">
        <div className="flex items-center justify-between text-xs text-[#9cb4d4]">
          <span>
            Night {summary.night} · {summary.nightTitle}
          </span>
          <span
            className={`font-semibold ${
              summary.passed ? 'text-[#4ade80]' : 'text-[#fca5a5]'
            }`}
          >
            {summary.perfectClear
              ? '100% Town Clear'
              : summary.passed
                ? 'Quota Cleared'
                : 'Quota Missed'}
          </span>
        </div>

        <h2
          className="text-3xl font-bold text-[#f4f8ff] mt-1"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          {summary.passed ? 'Pinecrest Is Open!' : 'Dawn Caught Up'}
        </h2>

        <p className="text-sm text-[#b7cbe4] mt-1.5 mb-5">
          {summary.passed
            ? 'The village streets are clear for the morning commuters. Spend your earnings in the garage before the next snowfall.'
            : `You cleared ${summary.clearedPercent.toFixed(1)}% of the ${summary.quotaPercent}% goal. Keep your coins and upgrades, tune up at the garage, or try Night ${summary.night} again.`}
        </p>

        {/* Crisp Tabular Breakdown */}
        <div className="rounded-xl bg-[#132038]/88 border border-[#dbe7f6]/10 p-4 space-y-2 text-sm mb-5">
          <div className="flex items-center justify-between">
            <span className="text-[#9cb4d4]">Roads Cleared</span>
            <span className="font-mono tabular-nums font-semibold text-[#f4f8ff]">
              {summary.clearedPercent.toFixed(1)}% / {summary.quotaPercent}%
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[#9cb4d4]">Peak Drift Combo</span>
            <span className="font-mono tabular-nums font-semibold text-[#fbbf24]">
              x{summary.highestCombo}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[#9cb4d4]">Packed Drifts Smashed</span>
            <span className="font-mono tabular-nums font-semibold text-[#7dd3fc]">
              {summary.driftsSmashed}
            </span>
          </div>

          <div className="border-t border-[#dbe7f6]/10 my-2 pt-2 space-y-1.5 text-xs">
            <div className="flex items-center justify-between text-[#b7cbe4]">
              <span>Plowing Pay</span>
              <span className="font-mono tabular-nums">+{summary.plowedCoins}</span>
            </div>
            <div className="flex items-center justify-between text-[#b7cbe4]">
              <span>Drift &amp; Smash Bonus</span>
              <span className="font-mono tabular-nums">+{summary.comboCoins}</span>
            </div>
            {summary.quotaBonusCoins > 0 && (
              <div className="flex items-center justify-between text-[#6ee7b7]">
                <span>Town Quota Bonus</span>
                <span className="font-mono tabular-nums">+{summary.quotaBonusCoins}</span>
              </div>
            )}
            {summary.timeBonusCoins > 0 && (
              <div className="flex items-center justify-between text-[#7dd3fc]">
                <span>Early Finish Speed Bonus</span>
                <span className="font-mono tabular-nums">+{summary.timeBonusCoins}</span>
              </div>
            )}
          </div>

          <div className="border-t border-[#dbe7f6]/14 pt-2.5 flex items-center justify-between">
            <span className="font-semibold text-[#eef4fc]">Shift Earnings</span>
            <span className="font-mono tabular-nums text-lg font-bold text-[#fbbf24]">
              +{summary.totalEarnedCoins} coins
            </span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenGarage}
            className="flex-1 flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#f5a524] hover:bg-[#fbb73d] text-[#0c1526] font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            <Wrench className="w-4 h-4" />
            <span>Garage ({totalCoins} coins)</span>
          </button>

          {summary.passed ? (
            <button
              type="button"
              onClick={onQuickNextNight}
              className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#dc3535] hover:bg-[#e74444] text-white font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Night {summary.night + 1}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onRetryNight}
              className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#dc3535] hover:bg-[#e74444] text-white font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Retry Night {summary.night}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
