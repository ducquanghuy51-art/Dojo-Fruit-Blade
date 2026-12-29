import React from 'react';
import { motion } from 'framer-motion';
import { Check, RotateCcw, Swords, X } from 'lucide-react';
import {
  BLADE_STYLES,
  BladeHsl,
  BladeStyleId,
  DOJO_THEMES,
  DojoThemeId,
  SavedProfile,
} from '../core/types';
import { hslToCss } from '../core/storage';
import { PWAInstallButton } from './PWAInstallButton';

interface ArmoryModalProps {
  profile: SavedProfile;
  onSelectDojo: (dojo: DojoThemeId) => void;
  onSelectBlade: (blade: BladeStyleId) => void;
  onChangeBladeHsl: (hsl: BladeHsl) => void;
  onClose: () => void;
}

const DOJO_LIST: DojoThemeId[] = ['hinoki', 'kyoto', 'cyber', 'ink'];
const BLADE_LIST: BladeStyleId[] = ['steel', 'dragon', 'plasma', 'inkbrush'];

const BladeGlyph: React.FC<{ id: BladeStyleId; color: string }> = ({ id, color }) => {
  if (id === 'steel') {
    return (
      <svg viewBox="0 0 64 24" className="h-5 w-14" aria-hidden="true">
        <path d="M 4 19 Q 32 10 60 4 Q 35 16 4 21 Z" fill={color} />
        <path d="M 10 18 Q 34 11 58 5" fill="none" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'dragon') {
    return (
      <svg viewBox="0 0 64 24" className="h-5 w-14" aria-hidden="true">
        <path
          d="M 4 18 C 14 4, 24 20, 36 8 C 44 1, 52 14, 60 5 C 52 18, 40 20, 28 16 C 18 14, 12 22, 4 18 Z"
          fill={color}
        />
        <path d="M 12 16 Q 36 10 58 6" fill="none" stroke="#fff3b0" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'plasma') {
    return (
      <svg viewBox="0 0 64 24" className="h-5 w-14" aria-hidden="true">
        <path
          d="M 4 16 L 18 11 L 24 16 L 38 7 L 44 13 L 60 4"
          fill="none"
          stroke={color}
          strokeWidth="4.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.5"
        />
        <path
          d="M 4 16 L 18 11 L 24 16 L 38 7 L 44 13 L 60 4"
          fill="none"
          stroke="#ffffff"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 24" className="h-5 w-14" aria-hidden="true">
      <path
        d="M 4 19 C 18 11, 36 8, 59 5 C 46 13, 28 18, 10 21 C 7 21, 5 20, 4 19 Z"
        fill={color}
        stroke="rgba(245, 236, 220, 0.55)"
        strokeWidth="1.2"
      />
    </svg>
  );
};

export const ArmoryModal: React.FC<ArmoryModalProps> = ({
  profile,
  onSelectDojo,
  onSelectBlade,
  onChangeBladeHsl,
  onClose,
}) => {
  const activeDojo = DOJO_THEMES[profile.selectedDojo];
  const activeBlade = BLADE_STYLES[profile.selectedBlade];
  const isLight = activeDojo.isLightUi;

  const panelClasses = isLight
    ? 'bg-[#f5eee0] text-[#181512] border-[#1c1915]/25'
    : 'bg-[#140e0a] text-[#faf2e4] border-[#e6b34d]/38';
  const mutedText = isLight ? 'text-[#544c42]' : 'text-[#c9b79f]';
  const accentText = isLight ? 'text-[#b81d18]' : 'text-[#f2be54]';

  const bladeMainCss = hslToCss(profile.bladeHsl);
  const bladeCoreCss = hslToCss({
    h: profile.bladeHsl.h,
    s: Math.max(10, profile.bladeHsl.s * 0.35),
    l: activeBlade.inkStyle
      ? Math.max(8, profile.bladeHsl.l * 0.55)
      : Math.min(97, profile.bladeHsl.l + 32),
  });

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="armory-heading"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        className={`relative flex max-h-[90dvh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border shadow-[0_24px_64px_rgba(0,0,0,0.65)] ${panelClasses}`}
      >
        {/* Top lacquered scroll accent bar */}
        <div
          className={`h-1 w-full ${isLight ? 'bg-[#b81d18]' : 'bg-gradient-to-r from-[#8f1d16] via-[#f2be54] to-[#8f1d16]'}`}
          aria-hidden="true"
        />

        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-current/12 px-5 py-4">
          <div className="flex items-center gap-3">
            <Swords className={`h-5 w-5 ${accentText}`} aria-hidden="true" />
            <div>
              <h2 id="armory-heading" className="font-display text-xl font-bold leading-tight">
                Kho Lưỡi Kiếm &amp; Võ Đường
              </h2>
              <p className={`text-xs ${mutedText}`}>
                Tùy biến không gian 3D &amp; hiệu ứng kiếm khí thời gian thực
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <PWAInstallButton isLightUi={isLight} />
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng Kho Kiếm"
              className="flex h-9 w-9 items-center justify-center rounded-md border border-current/18 hover:bg-current/10 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto px-5 py-4 space-y-4">
          {/* 1. 4 Studio Panoramic Dojo Themes */}
          <section>
            <div className="mb-2.5 flex items-baseline justify-between">
              <h3 className="text-xs font-bold uppercase tracking-[0.16em]">4 Võ Đường Chủ Đề</h3>
              <span className={`text-xs ${mutedText}`}>Áp dụng tức thì trên sân khấu 3D</span>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {DOJO_LIST.map((id) => {
                const cfg = DOJO_THEMES[id];
                const selected = profile.selectedDojo === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onSelectDojo(id)}
                    className={`group relative overflow-hidden rounded-lg border text-left transition-all cursor-pointer ${
                      selected
                        ? isLight
                          ? 'border-[#b81d18] ring-1 ring-[#b81d18]'
                          : 'border-[#f2be54] ring-1 ring-[#f2be54]'
                        : isLight
                          ? 'border-[#1c1915]/18 hover:border-[#1c1915]/45'
                          : 'border-white/15 hover:border-[#f2be54]/50'
                    }`}
                  >
                    <div
                      className="relative h-20 w-full overflow-hidden"
                      style={{ background: cfg.previewGradient }}
                    >
                      <img
                        src={cfg.backdropUrl}
                        alt={cfg.nameVi}
                        referrerPolicy="no-referrer"
                        className={`h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 ${
                          id === 'ink' ? 'scale-115' : ''
                        }`}
                      />
                      <div
                        className="absolute inset-0"
                        style={{
                          background:
                            'linear-gradient(180deg, rgba(10,7,5,0.08) 0%, rgba(10,7,5,0.78) 100%)',
                        }}
                      />
                      {selected && (
                        <span className="absolute top-2 right-2 flex h-6 w-6 items-center justify-center rounded-sm bg-[#b81d18] text-[#fff8ee] shadow">
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        </span>
                      )}
                      <div className="absolute inset-x-3 bottom-2.5 text-[#fff8ee]">
                        <div className="text-sm font-bold leading-tight">{cfg.nameVi}</div>
                        <div className="mt-0.5 truncate text-[11px] text-[#e5d8c5]">
                          {cfg.subtitleVi}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 2. 4 Custom GLSL Blade Styles */}
          <section>
            <div className="mb-3 flex items-baseline justify-between gap-3">
              <h3 className="text-xs font-bold uppercase tracking-[0.16em]">4 Lưỡi Kiếm Đặc Hiệu</h3>
              <span className={`truncate text-xs ${mutedText}`}>{activeBlade.effectVi}</span>
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {BLADE_LIST.map((id) => {
                const cfg = BLADE_STYLES[id];
                const selected = profile.selectedBlade === id;
                const swatch = hslToCss(cfg.defaultHsl);
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onSelectBlade(id)}
                    className={`rounded-lg border p-3 text-left transition-colors cursor-pointer ${
                      selected
                        ? isLight
                          ? 'border-[#b81d18] bg-[#ebe2cf]'
                          : 'border-[#f2be54] bg-[#2a1c12]'
                        : isLight
                          ? 'border-[#1c1915]/14 hover:bg-[#ede4d1]'
                          : 'border-white/12 hover:bg-white/6'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <BladeGlyph id={id} color={swatch} />
                      {selected && <Check className={`h-3.5 w-3.5 shrink-0 ${accentText}`} aria-hidden="true" />}
                    </div>
                    <div className="mt-2 text-sm font-bold leading-snug">{cfg.nameVi}</div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 3. Full-Spectrum HSL Blade Color Customizer + Live Preview over Selected Dojo */}
          <section className="rounded-lg border border-current/14 p-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-xs font-bold uppercase tracking-[0.16em]">
                Màu Kiếm Toàn Phổ HSL
              </h3>
              <button
                type="button"
                onClick={() => onChangeBladeHsl({ ...activeBlade.defaultHsl })}
                className={`inline-flex items-center gap-1.5 text-xs font-semibold hover:underline cursor-pointer ${mutedText}`}
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Khôi phục màu gốc
              </button>
            </div>

            {/* Live Blade Ribbon Preview against the chosen Dojo Backdrop */}
            <div
              className="relative mt-3 h-16 overflow-hidden rounded-md border border-current/16"
              style={{ background: activeDojo.previewGradient }}
            >
              <img
                src={activeDojo.backdropUrl}
                alt=""
                referrerPolicy="no-referrer"
                className={`absolute inset-0 h-full w-full object-cover opacity-75 ${
                  activeDojo.id === 'ink' ? 'scale-115' : ''
                }`}
                aria-hidden="true"
              />
              <svg
                viewBox="0 0 460 72"
                className="relative z-10 h-full w-full"
                aria-label="Xem trước vệt kiếm"
              >
                <path
                  d="M 26 56 Q 165 12 294 36 T 436 16"
                  fill="none"
                  stroke={bladeMainCss}
                  strokeWidth={18 * activeBlade.widthScale}
                  strokeLinecap="round"
                  opacity={activeBlade.inkStyle ? 0.65 : 0.55}
                />
                <path
                  d="M 26 56 Q 165 12 294 36 T 436 16"
                  fill="none"
                  stroke={bladeCoreCss}
                  strokeWidth={6.5 * activeBlade.widthScale}
                  strokeLinecap="round"
                />
              </svg>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
              <label className="block text-xs font-semibold">
                <div className="mb-1.5 flex justify-between">
                  <span>Sắc độ (Hue)</span>
                  <span className="font-mono-num">{Math.round(profile.bladeHsl.h)}°</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={360}
                  value={Math.round(profile.bladeHsl.h)}
                  onChange={(e) =>
                    onChangeBladeHsl({ ...profile.bladeHsl, h: Number(e.target.value) })
                  }
                  className="h-2.5 w-full cursor-pointer appearance-none rounded-sm"
                  style={{
                    background:
                      'linear-gradient(90deg, #ff3b30, #ffcc00, #34c759, #00c7be, #007aff, #af52de, #ff2d55, #ff3b30)',
                  }}
                />
              </label>

              <label className="block text-xs font-semibold">
                <div className="mb-1.5 flex justify-between">
                  <span>Độ bão hòa (Sat)</span>
                  <span className="font-mono-num">{Math.round(profile.bladeHsl.s)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(profile.bladeHsl.s)}
                  onChange={(e) =>
                    onChangeBladeHsl({ ...profile.bladeHsl, s: Number(e.target.value) })
                  }
                  className="h-2.5 w-full cursor-pointer accent-[#d9a441]"
                />
              </label>

              <label className="block text-xs font-semibold">
                <div className="mb-1.5 flex justify-between">
                  <span>Độ sáng (Light)</span>
                  <span className="font-mono-num">{Math.round(profile.bladeHsl.l)}%</span>
                </div>
                <input
                  type="range"
                  min={14}
                  max={86}
                  value={Math.round(profile.bladeHsl.l)}
                  onChange={(e) =>
                    onChangeBladeHsl({ ...profile.bladeHsl, l: Number(e.target.value) })
                  }
                  className="h-2.5 w-full cursor-pointer accent-[#d9a441]"
                />
              </label>
            </div>
          </section>

          {/* 4. Lifetime Mastery Ledger */}
          <section className="grid grid-cols-3 gap-3 border-t border-current/12 pt-4 text-center">
            <div>
              <div className={`text-[11px] uppercase tracking-wider ${mutedText}`}>Quả đã chém</div>
              <div className="font-mono-num mt-0.5 text-lg font-bold">{profile.totalFruitsSliced}</div>
            </div>
            <div>
              <div className={`text-[11px] uppercase tracking-wider ${mutedText}`}>Combo kỷ lục</div>
              <div className="font-mono-num mt-0.5 text-lg font-bold">{profile.highestCombo}×</div>
            </div>
            <div>
              <div className={`text-[11px] uppercase tracking-wider ${mutedText}`}>Trận đã đấu</div>
              <div className="font-mono-num mt-0.5 text-lg font-bold">{profile.gamesPlayed}</div>
            </div>
          </section>
        </div>

        {/* Footer CTA */}
        <div className="flex justify-end border-t border-current/12 px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md bg-gradient-to-b from-[#d93626] to-[#a81c14] px-6 py-2.5 text-sm font-bold text-[#fff8ee] hover:from-[#e6402f] hover:to-[#bd2118] cursor-pointer"
          >
            Hoàn Tất &amp; Áp Dụng
          </button>
        </div>
      </motion.div>
    </div>
  );
};
