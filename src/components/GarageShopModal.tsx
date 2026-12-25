import React from 'react';
import { ArrowRight, Check, Volume2, Wrench } from 'lucide-react';
import {
  CareerState,
  getNightConfig,
  HORN_OPTIONS,
  HornStyle,
  UPGRADE_SPECS,
  UpgradeKey,
} from '../game/types';

interface GarageShopModalProps {
  career: CareerState;
  onBuyUpgrade: (key: UpgradeKey) => void;
  onSelectHorn: (style: HornStyle) => void;
  onPreviewHorn: (style: HornStyle) => void;
  onStartNextNight: () => void;
}

export const GarageShopModal: React.FC<GarageShopModalProps> = ({
  career,
  onBuyUpgrade,
  onSelectHorn,
  onPreviewHorn,
  onStartNextNight,
}) => {
  const nextNight = getNightConfig(career.night);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-end p-4 md:p-7 pointer-events-none">
      {/* Left side remains open so the player admires their live upgraded 3D truck outside the Pinecrest Garage! */}
      <div className="hidden lg:flex flex-col justify-between self-stretch mr-auto py-4 pl-2 max-w-xs">
        <div className="bg-[#0c1526]/88 border border-[#dbe7f6]/15 rounded-xl px-4 py-3">
          <div className="text-xs font-medium text-[#f5a524]">Pinecrest Depot</div>
          <div className="text-lg font-bold text-[#f4f8ff]" style={{ fontFamily: 'var(--font-display)' }}>
            Live Truck Preview
          </div>
          <p className="text-xs text-[#b7cbe4] mt-1 leading-relaxed">
            Upgrades mount straight onto your truck—watch the steel blade widen, the ember heater glow, and the chrome stacks grow.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onPreviewHorn(career.activeHorn)}
          className="pointer-events-auto self-start flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0c1526]/90 hover:bg-[#172642] border border-[#dbe7f6]/18 text-xs font-medium text-[#f5a524] transition-colors cursor-pointer"
        >
          <Volume2 className="w-4 h-4" />
          <span>Test Air Horn (H)</span>
        </button>
      </div>

      {/* Right-Hand Garage Panel */}
      <div className="pointer-events-auto animate-modal-settle w-full max-w-[540px] max-h-[92vh] flex flex-col bg-[#0c1526]/95 border border-[#dbe7f6]/18 rounded-2xl shadow-2xl shadow-black/60 overflow-hidden">
        {/* Header */}
        <div className="px-6 py-5 border-b border-[#dbe7f6]/12 flex items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-[#9cb4d4]">
              <Wrench className="w-3.5 h-3.5 text-[#f5a524]" />
              <span>Pinecrest Garage</span>
              <span aria-hidden="true">·</span>
              <span>Preparing for Night {nextNight.night}</span>
            </div>
            <h2
              className="text-2xl font-bold text-[#f4f8ff] mt-0.5"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Truck Upgrades
            </h2>
          </div>

          <div className="text-right">
            <div className="text-[11px] text-[#9cb4d4]">Available Balance</div>
            <div className="font-mono tabular-nums text-2xl font-bold text-[#fbbf24]">
              {career.coins} <span className="text-xs font-sans font-medium text-[#d8c499]">coins</span>
            </div>
          </div>
        </div>

        {/* Scrollable Upgrade Rows */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3">
          {UPGRADE_SPECS.map((spec) => {
            const level = career.upgrades[spec.key];
            const isMax = level >= spec.maxLevel;
            const cost = isMax ? 0 : spec.costs[level];
            const canAfford = !isMax && career.coins >= cost;

            return (
              <div
                key={spec.key}
                className="p-4 rounded-xl bg-[#132038]/90 border border-[#dbe7f6]/10 flex items-center justify-between gap-4"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2.5">
                    <h3 className="text-sm font-semibold text-[#f4f8ff] truncate">
                      {spec.name}
                    </h3>
                    <span className="font-mono tabular-nums text-xs text-[#9cb4d4]">
                      Lv {level}/{spec.maxLevel}
                    </span>
                  </div>
                  <p className="text-xs text-[#9eb6d4] mt-1 leading-relaxed">
                    {spec.shortDesc}
                  </p>

                  {/* Level segment bar */}
                  <div className="mt-2.5 flex items-center gap-3">
                    <div className="flex items-center gap-1">
                      {Array.from({ length: spec.maxLevel }).map((_, i) => (
                        <span
                          key={i}
                          className={`h-1.5 w-6 rounded-[2px] ${
                            i < level ? 'bg-[#f5a524]' : 'bg-[#223554]'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="text-[11px] font-mono text-[#c5d7ee]">
                      {isMax ? spec.effectLabel(level) : `${spec.effectLabel(level)} → ${spec.nextEffectLabel(level)}`}
                    </span>
                  </div>
                </div>

                <div className="shrink-0">
                  {isMax ? (
                    <div className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#18312b] border border-[#34d399]/30 text-xs font-semibold text-[#6ee7b7]">
                      <Check className="w-3.5 h-3.5" />
                      <span>Maxed</span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => onBuyUpgrade(spec.key)}
                      className={`px-4 py-2.5 rounded-lg text-xs font-semibold font-mono tabular-nums transition-colors whitespace-nowrap ${
                        canAfford
                          ? 'bg-[#f5a524] hover:bg-[#fbb73d] text-[#0c1526] cursor-pointer'
                          : 'bg-[#1a2942] text-[#6d82a3] border border-[#dbe7f6]/10 cursor-not-allowed'
                      }`}
                    >
                      {cost} coins
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          {/* Interactive Horn Tune Selector (functional segmented tabs) */}
          <div className="pt-2 border-t border-[#dbe7f6]/10">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-[#dce8f8]">Active Horn Tune (Press H)</span>
              <span className="text-[11px] text-[#8ea5c7]">Click to equip &amp; preview</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {HORN_OPTIONS.map((opt) => {
                const unlocked = career.upgrades.airHorn >= opt.requiredLevel;
                const active = career.activeHorn === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => onSelectHorn(opt.id)}
                    className={`px-3 py-2 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap truncate ${
                      active
                        ? 'bg-[#dc3535] border-[#f87171]/60 text-white cursor-pointer'
                        : unlocked
                          ? 'bg-[#132038] border-[#dbe7f6]/14 text-[#cfe0f5] hover:bg-[#1b2d4d] cursor-pointer'
                          : 'bg-[#0e192d] border-[#dbe7f6]/8 text-[#5d7394] cursor-not-allowed'
                    }`}
                  >
                    {unlocked ? opt.label : `Horn Lv ${opt.requiredLevel}`}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer Launch CTA */}
        <div className="px-6 py-4 border-t border-[#dbe7f6]/12 bg-[#0a1222] flex items-center justify-between gap-4">
          <div className="text-xs text-[#9cb4d4]">
            <div className="font-semibold text-[#eef4fc]">
              Night {nextNight.night}: {nextNight.title}
            </div>
            <div className="font-mono tabular-nums mt-0.5">
              Goal {Math.round(nextNight.quotaPercent)}% · {nextNight.driftCount} packed drifts
            </div>
          </div>

          <button
            type="button"
            onClick={onStartNextNight}
            className="flex items-center gap-2 px-6 py-3 rounded-xl bg-[#dc3535] hover:bg-[#e74444] text-white font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>Start Night {nextNight.night}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
