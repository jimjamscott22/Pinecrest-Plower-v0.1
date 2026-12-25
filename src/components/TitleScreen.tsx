import React, { useEffect } from 'react';
import { Volume2, VolumeX, RotateCcw } from 'lucide-react';
import { CareerState, getNightConfig } from '../game/types';

interface TitleScreenProps {
  career: CareerState;
  muted: boolean;
  onStart: () => void;
  onOpenShop: () => void;
  onResetCareer: () => void;
  onToggleMute: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  career,
  muted,
  onStart,
  onOpenShop,
  onResetCareer,
  onToggleMute,
}) => {
  const nightCfg = getNightConfig(career.night);
  const hasProgress = career.hasStarted && (career.night > 1 || career.coins > 0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        onStart();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onStart]);

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-6 md:p-10 pointer-events-none">
      {/* Subtle dark vignette scrim along bottom/left for crisp readability over the live 3D village */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 52% 45%, rgba(11,20,38,0.06) 0%, rgba(11,20,38,0.68) 100%)',
        }}
      />

      {/* Top Bar: Quiet alpine metadata + Sound Toggle */}
      <div className="relative z-10 flex items-center justify-between">
        <div className="flex items-center gap-2.5 text-xs font-medium text-[#c3d5ec]">
          <span>Pinecrest Village</span>
          <span aria-hidden="true" className="text-[#f5a524]">
            ·
          </span>
          <span>
            Night {nightCfg.night}: {nightCfg.title}
          </span>
          {career.records.highestNight > 0 && (
            <>
              <span aria-hidden="true" className="text-[#f5a524]">
                ·
              </span>
              <span className="font-mono tabular-nums">
                Best Night {career.records.highestNight}
              </span>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          className="pointer-events-auto flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#0c1526]/88 border border-[#dbe7f6]/15 text-xs font-medium text-[#e2eefb] hover:bg-[#16233d] transition-colors cursor-pointer"
        >
          {muted ? <VolumeX className="w-4 h-4 text-[#94a3b8]" /> : <Volume2 className="w-4 h-4 text-[#f5a524]" />}
          <span>{muted ? 'Sound Off' : 'Sound On'}</span>
        </button>
      </div>

      {/* Left-Anchored Calm Title Lockup & Single Primary CTA (leaves right/center 3D diorama wide open) */}
      <div className="relative z-10 max-w-lg my-auto">
        {/* Bespoke inline SVG Alpine Plow Lockup */}
        <div className="mb-5">
          <svg
            viewBox="0 0 380 112"
            className="w-full max-w-[360px] h-auto overflow-visible"
            role="img"
            aria-label="Pinecrest Plow"
          >
            {/* Starry mountain crest emblem */}
            <g transform="translate(2, 4)">
              <circle cx="12" cy="10" r="2" fill="#fde68a" />
              <circle cx="34" cy="6" r="1.4" fill="#dbeafe" />
              <circle cx="52" cy="14" r="1.8" fill="#fef3c7" />
              <path
                d="M4 42 L22 14 L34 29 L46 10 L66 42 Z"
                fill="#1d3557"
                stroke="#7ea3cf"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
              <path d="M22 14 L27 22 L22 20 L17 22 Z" fill="#eef5ff" />
              <path d="M46 10 L52 20 L46 18 L40 20 Z" fill="#eef5ff" />
              {/* Stylized red plow silhouette accent */}
              <path
                d="M8 45 L18 39 L24 45 L58 45"
                stroke="#f5a524"
                strokeWidth="3.2"
                strokeLinecap="round"
                fill="none"
              />
              <rect x="25" y="34" width="22" height="9" rx="2" fill="#dc3535" />
              <rect x="33" y="30" width="9" height="4" rx="1" fill="#fde68a" />
            </g>

            {/* Wordmark */}
            <text
              x="78"
              y="47"
              fill="#f4f8ff"
              fontFamily="Bricolage Grotesque, sans-serif"
              fontWeight="800"
              fontSize="40"
              letterSpacing="-0.03em"
            >
              PINECREST
            </text>
            <text
              x="78"
              y="88"
              fill="#f5a524"
              fontFamily="Bricolage Grotesque, sans-serif"
              fontWeight="800"
              fontSize="38"
              letterSpacing="0.04em"
            >
              PLOW
            </text>
            <line x1="78" y1="100" x2="290" y2="100" stroke="#dbe7f6" strokeOpacity="0.22" strokeWidth="1.2" />
            <text
              x="78"
              y="112"
              fill="#b7cbe4"
              fontFamily="Plus Jakarta Sans, sans-serif"
              fontWeight="500"
              fontSize="12.5"
              letterSpacing="0.06em"
            >
              STARRY NIGHT SNOW CLEARING
            </text>
          </svg>
        </div>

        <p className="text-[15px] leading-relaxed text-[#cfdef0] max-w-md mb-7">
          Clear Pinecrest&apos;s snowy roads before dawn. Chain spacebar power-drifts for bonus coins, smash heavy drifts, and tune your classic red plow in the town garage.
        </p>

        {/* Action Row: Single Dominant Primary CTA + quiet secondary garage/reset links */}
        <div className="flex flex-wrap items-center gap-3 pointer-events-auto">
          <button
            type="button"
            onClick={onStart}
            className="px-7 py-3.5 rounded-xl bg-[#dc3535] hover:bg-[#e74444] active:scale-[0.99] text-white font-semibold text-base tracking-tight shadow-lg shadow-black/40 transition-all cursor-pointer whitespace-nowrap"
          >
            {hasProgress ? `Start Night ${career.night}` : 'Start Night Shift'}
          </button>

          {hasProgress && (
            <button
              type="button"
              onClick={onOpenShop}
              className="px-5 py-3.5 rounded-xl bg-[#0c1526]/90 hover:bg-[#172642] border border-[#dbe7f6]/18 text-[#eef4fc] font-medium text-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              Garage Shop ({career.coins} coins)
            </button>
          )}

          {hasProgress && (
            <button
              type="button"
              onClick={onResetCareer}
              title="Start a fresh winter season from Night 1"
              className="flex items-center gap-1.5 px-3.5 py-3.5 rounded-xl bg-[#0c1526]/75 hover:bg-[#172642] border border-[#dbe7f6]/12 text-[#9eb6d4] hover:text-white text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>New Season</span>
            </button>
          )}
        </div>
      </div>

      {/* Bottom Single Flat Control-Hint Line */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 text-xs text-[#b7cbe4]">
        <div className="px-4 py-2 rounded-lg bg-[#0c1526]/86 border border-[#dbe7f6]/14">
          <span className="font-mono text-[#f5a524]">WASD / Arrows</span> Drive
          <span className="mx-2 text-[#647b9c]">·</span>
          <span className="font-mono text-[#f5a524]">Space</span> Drift
          <span className="mx-2 text-[#647b9c]">·</span>
          <span className="font-mono text-[#38bdf8]">Shift</span> Turbo
          <span className="mx-2 text-[#647b9c]">·</span>
          <span className="font-mono text-[#f5a524]">H</span> Horn
          <span className="mx-2 text-[#647b9c]">·</span>
          <span className="font-mono text-[#eef4fc]">Esc</span> Pause
        </div>

        <span className="text-[#91a9c9]">Press Enter or Space to roll out</span>
      </div>
    </div>
  );
};
