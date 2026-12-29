import React from 'react';
import { motion } from 'framer-motion';
import { Play, Swords, Volume2, VolumeX } from 'lucide-react';
import {
  BLADE_STYLES,
  DOJO_THEMES,
  GameMode,
  MODE_CONFIGS,
  SavedProfile,
} from '../core/types';
import { hslToCss } from '../core/storage';
import { PWAInstallButton } from './PWAInstallButton';

interface TitleOverlayProps {
  profile: SavedProfile;
  selectedMode: GameMode;
  onSelectMode: (mode: GameMode) => void;
  onStart: (mode: GameMode) => void;
  onOpenArmory: () => void;
  onToggleMute: () => void;
}

const MODES: GameMode[] = ['classic', 'zen', 'arcade'];

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  profile,
  selectedMode,
  onSelectMode,
  onStart,
  onOpenArmory,
  onToggleMute,
}) => {
  const theme = DOJO_THEMES[profile.selectedDojo];
  const blade = BLADE_STYLES[profile.selectedBlade];
  const modeCfg = MODE_CONFIGS[selectedMode];
  const isLight = theme.isLightUi;

  const textMain = isLight ? 'text-[#181512]' : 'text-[#fff7ea]';
  const textSub = isLight ? 'text-[#443d34]' : 'text-[#dfd0ba]';
  const accentGold = isLight ? 'text-[#9e221b]' : 'text-[#f2be54]';
  const ruleLine = isLight ? 'border-[#1c1915]/22' : 'border-[#f2be54]/28';

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between safe-top safe-bottom safe-x">
      {/* Subtle atmospheric left-side legibility scrim (zero boxy panels, zero backdrop-blur) */}
      <div
        className="pointer-events-none fixed inset-y-0 left-0 z-0 w-full sm:w-[62%] md:w-[54%]"
        style={{
          background: isLight
            ? 'linear-gradient(90deg, rgba(242,235,220,0.88) 0%, rgba(242,235,220,0.62) 58%, rgba(242,235,220,0) 100%)'
            : 'linear-gradient(90deg, rgba(12,7,5,0.86) 0%, rgba(12,7,5,0.58) 58%, rgba(12,7,5,0) 100%)',
        }}
        aria-hidden="true"
      />

      {/* Top utility row — minimal borderless metadata + mute/install */}
      <div className="relative z-10 flex items-center justify-between gap-3">
        <div
          className={`flex items-center gap-2.5 text-xs font-semibold tracking-wider uppercase ${textSub}`}
        >
          <span
            className="inline-block h-2 w-2 rotate-45 border border-current/30"
            style={{ backgroundColor: theme.accentHex }}
            aria-hidden="true"
          />
          <span>{theme.nameVi}</span>
          <span className="opacity-45" aria-hidden="true">/</span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block h-2.5 w-2.5 rounded-full border border-white/40"
              style={{ backgroundColor: hslToCss(profile.bladeHsl) }}
              aria-hidden="true"
            />
            {blade.nameVi}
          </span>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <PWAInstallButton isLightUi={isLight} />
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={profile.muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
            className={`flex h-10 w-10 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
              isLight
                ? 'border-[#1c1915]/24 bg-[#f4ecd8]/92 text-[#181512] hover:bg-[#e7dcc5]'
                : 'border-[#f2be54]/28 bg-[#140d09]/84 text-[#fff5e4] hover:bg-[#261810]'
            }`}
          >
            {profile.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Open Editorial Martial-Arts Composition anchored over the calm left negative space */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 my-auto w-full max-w-[500px] pr-2"
      >
        {/* Bespoke Calligraphy & Katana Crest Title Lockup */}
        <div className="mb-6">
          <svg
            viewBox="0 0 520 166"
            className="h-auto w-full max-w-[475px] overflow-visible"
            role="img"
            aria-label="Dojo Fruit Blade 3D — Chém Hoa Quả Kiếm Đạo"
          >
            {/* Traditional Crimson Hanko Seal Stamp */}
            <rect
              x="2"
              y="10"
              width="38"
              height="38"
              rx="3"
              fill="#b81d18"
              stroke={isLight ? '#f4ecd8' : '#f2be54'}
              strokeWidth="1.8"
            />
            <rect
              x="6"
              y="14"
              width="30"
              height="30"
              rx="1.5"
              fill="none"
              stroke="#fdf4e3"
              strokeOpacity="0.65"
              strokeWidth="1.2"
            />
            <path
              d="M 13 38 L 29 20 M 14 21 L 28 37"
              stroke="#fff6e5"
              strokeWidth="2.6"
              strokeLinecap="round"
            />

            <text
              x="54"
              y="36"
              fill={isLight ? '#9e221b' : '#f2be54'}
              stroke={isLight ? 'rgba(242, 235, 220, 0.9)' : 'rgba(12, 7, 5, 0.85)'}
              strokeWidth="3.5"
              style={{ paintOrder: 'stroke fill' }}
              fontFamily="Be Vietnam Pro, sans-serif"
              fontSize="13.5"
              fontWeight="700"
              letterSpacing="3.8"
            >
              CHÉM HOA QUẢ KIẾM ĐẠO
            </text>

            <text
              x="0"
              y="102"
              fill={isLight ? '#181512' : '#fff9ee'}
              stroke={isLight ? 'rgba(242, 235, 220, 0.94)' : 'rgba(10, 6, 4, 0.9)'}
              strokeWidth="9"
              strokeLinejoin="round"
              style={{ paintOrder: 'stroke fill' }}
              fontFamily="Playfair Display, Georgia, serif"
              fontSize="54"
              fontWeight="800"
              letterSpacing="-0.6"
            >
              DOJO FRUIT
            </text>

            <text
              x="2"
              y="148"
              fill={isLight ? '#b81d18' : '#f4c14e'}
              stroke={isLight ? 'rgba(242, 235, 220, 0.94)' : 'rgba(10, 6, 4, 0.9)'}
              strokeWidth="9"
              strokeLinejoin="round"
              style={{ paintOrder: 'stroke fill' }}
              fontFamily="Playfair Display, Georgia, serif"
              fontSize="45"
              fontWeight="800"
              letterSpacing="2"
            >
              BLADE 3D
            </text>

            {/* Razor Katana Steel Slash Accent */}
            <path
              d="M 244 136 Q 368 128 514 104 Q 376 139 244 145 Z"
              fill={isLight ? '#181512' : '#fff7e0'}
            />
            <path
              d="M 252 140 Q 374 133 490 112"
              fill="none"
              stroke="#d93829"
              strokeWidth="1.6"
              strokeOpacity="0.85"
            />
          </svg>
        </div>

        {/* Hairline Editorial Mode Selector (Zero heavy SaaS box) */}
        <div className="pointer-events-auto">
          <div
            className={`flex items-center gap-6 border-b ${ruleLine}`}
            role="tablist"
            aria-label="Chọn chế độ chơi"
          >
            {MODES.map((m) => {
              const cfg = MODE_CONFIGS[m];
              const tabLabel =
                m === 'classic' ? 'Cổ Điển' : m === 'zen' ? 'Zen 90s' : 'Arcade 60s';
              const active = selectedMode === m;
              return (
                <button
                  key={m}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={cfg.nameVi}
                  onClick={() => onSelectMode(m)}
                  className={`relative pb-3 text-sm sm:text-base font-bold tracking-wide transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? isLight
                        ? 'text-[#181512]'
                        : 'text-[#fff7ea]'
                      : isLight
                        ? 'text-[#5b5247] hover:text-[#181512]'
                        : 'text-[#bfa98e] hover:text-[#fff7ea]'
                  }`}
                >
                  {tabLabel}
                  {active && (
                    <span
                      className={`absolute inset-x-0 -bottom-[1px] h-[3px] ${
                        isLight ? 'bg-[#b81d18]' : 'bg-[#f2be54]'
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Mode summary & Best Score inline ledger */}
          <div className="mt-4 flex items-end justify-between gap-6">
            <p className={`max-w-[330px] text-sm leading-relaxed font-medium ${textSub}`}>
              {modeCfg.summaryVi}
            </p>
            <div className="shrink-0 text-right">
              <div className={`text-[10px] font-bold uppercase tracking-[0.2em] ${accentGold}`}>
                Kỷ Lục
              </div>
              <div className={`font-mono-num text-3xl font-extrabold leading-none mt-1 ${textMain}`}>
                {profile.bestScores[selectedMode]}
              </div>
            </div>
          </div>

          {/* Primary Lacquered CTA + Hairline Gold Armory Trigger */}
          <div className="mt-6 flex flex-wrap items-center gap-3.5">
            <button
              type="button"
              data-start="true"
              onClick={(e) => {
                e.currentTarget.blur();
                onStart(selectedMode);
              }}
              className="group relative flex min-w-[210px] items-center justify-center gap-2.5 rounded-md border border-[#ffb48a]/40 bg-gradient-to-b from-[#d93626] to-[#a81c14] px-7 py-3.5 text-base font-bold tracking-wide text-[#fff8ee] shadow-[0_10px_28px_rgba(180,28,20,0.42)] transition-transform active:scale-[0.98] hover:from-[#e6402f] hover:to-[#bd2118] whitespace-nowrap cursor-pointer"
            >
              <Play className="h-5 w-5 fill-current" aria-hidden="true" />
              Bắt Đầu Chém
            </button>

            <button
              type="button"
              onClick={onOpenArmory}
              className={`flex items-center justify-center gap-2.5 rounded-md border px-5 py-3.5 text-sm font-bold tracking-wide transition-colors whitespace-nowrap cursor-pointer ${
                isLight
                  ? 'border-[#181512]/35 bg-[#f2e8d4]/88 text-[#181512] hover:bg-[#e5d8be]'
                  : 'border-[#f2be54]/45 bg-[#160f0b]/78 text-[#f7e7cb] hover:bg-[#2a1c13]'
              }`}
            >
              <Swords className={`h-4 w-4 ${accentGold}`} aria-hidden="true" />
              Kho Kiếm &amp; Võ Đường
            </button>
          </div>
        </div>
      </motion.div>

      {/* Clean single-line borderless control hint */}
      <div className={`relative z-10 text-left sm:text-center text-xs font-medium tracking-wide opacity-80 ${textSub}`}>
        Vuốt màn hình để chém đôi trái cây · Đa điểm 2–3 ngón · Enter Bắt đầu · P Tạm dừng
      </div>
    </div>
  );
};
