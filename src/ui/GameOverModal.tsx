import React from 'react';
import { motion } from 'framer-motion';
import { Award, Home, RotateCcw, Swords } from 'lucide-react';
import { DOJO_THEMES, DojoThemeId, MODE_CONFIGS, RunSummary } from '../core/types';

interface GameOverModalProps {
  summary: RunSummary;
  dojoTheme: DojoThemeId;
  onPlayAgain: () => void;
  onOpenArmory: () => void;
  onReturnTitle: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  summary,
  dojoTheme,
  onPlayAgain,
  onOpenArmory,
  onReturnTitle,
}) => {
  const isLight = DOJO_THEMES[dojoTheme].isLightUi;
  const modeCfg = MODE_CONFIGS[summary.mode];

  const cardCls = isLight
    ? 'bg-[#f5eee0] text-[#181512] border-[#1c1915]/25'
    : 'bg-[#140e0a] text-[#faf2e4] border-[#f2be54]/42';
  const mutedCls = isLight ? 'text-[#544c42]' : 'text-[#c9b79f]';

  const endSubtitle =
    summary.endReason === 'bomb'
      ? 'Chém trúng Bom Hắc Ám'
      : summary.endReason === 'lives'
        ? 'Đã hết 3 mạng võ đường'
        : `Hoàn thành ${modeCfg.nameVi}`;

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-black/72 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gameover-title"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
        className={`w-full max-w-md overflow-hidden rounded-xl border shadow-[0_24px_64px_rgba(0,0,0,0.68)] ${cardCls}`}
      >
        {/* Top lacquered scroll bar */}
        <div
          className={`h-1.5 w-full ${isLight ? 'bg-[#b81d18]' : 'bg-gradient-to-r from-[#8f1d16] via-[#f2be54] to-[#8f1d16]'}`}
          aria-hidden="true"
        />

        <div className="p-6">
          {/* Artful Calligraphy Crest Header + Red Hanko Rank Stamp */}
          <div className="text-center">
            <div className={`text-[11px] font-bold uppercase tracking-[0.2em] ${mutedCls}`}>
              {modeCfg.nameVi} · {endSubtitle}
            </div>
            <div className="mt-2 inline-flex items-center justify-center gap-2.5">
              <span
                className="flex h-7 w-7 items-center justify-center rounded-sm bg-[#b81d18] text-xs font-extrabold text-[#fff7e6] shadow"
                aria-hidden="true"
              >
                道
              </span>
              <h2 id="gameover-title" className="font-display text-3xl font-extrabold">
                {summary.rankTitleVi}
              </h2>
            </div>

            <div className="mt-4">
              <div
                className={`font-mono-num text-5xl font-extrabold ${
                  isLight ? 'text-[#b81d18]' : 'text-[#f2be54]'
                }`}
              >
                {summary.score}
              </div>
              <div className={`mt-1 text-xs font-semibold ${mutedCls}`}>
                {summary.isNewRecord ? (
                  <span className="inline-flex items-center gap-1 font-bold text-[#e54435]">
                    <Award className="h-3.5 w-3.5" aria-hidden="true" />
                    Kỷ Lục Võ Đường Mới!
                  </span>
                ) : (
                  <span>
                    Kỷ lục cao nhất:{' '}
                    <span className="font-mono-num font-bold">{summary.bestScore}</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Clean Tabular Mastery Metrics Grid */}
          <div className="mt-5 grid grid-cols-2 gap-3 border-y border-current/14 py-4 text-center">
            <div>
              <div className={`text-[11px] uppercase tracking-wider ${mutedCls}`}>Quả Đã Chém</div>
              <div className="font-mono-num mt-0.5 text-xl font-bold">{summary.fruitsSliced}</div>
            </div>
            <div>
              <div className={`text-[11px] uppercase tracking-wider ${mutedCls}`}>Combo Cao Nhất</div>
              <div className="font-mono-num mt-0.5 text-xl font-bold">{summary.maxCombo}×</div>
            </div>
            <div>
              <div className={`text-[11px] uppercase tracking-wider ${mutedCls}`}>Đòn Chí Mạng</div>
              <div className="font-mono-num mt-0.5 text-xl font-bold">{summary.criticalHits}</div>
            </div>
            <div>
              <div className={`text-[11px] uppercase tracking-wider ${mutedCls}`}>Chuỗi Blitz</div>
              <div className="font-mono-num mt-0.5 text-xl font-bold">{summary.blitzCount}</div>
            </div>
          </div>

          {/* Actions */}
          <div className="mt-5 flex flex-col gap-2.5">
            <button
              type="button"
              data-start="true"
              onClick={(e) => {
                e.currentTarget.blur();
                onPlayAgain();
              }}
              className="flex w-full items-center justify-center gap-2 rounded-md bg-gradient-to-b from-[#d93626] to-[#a81c14] px-5 py-3.5 text-sm font-bold text-[#fff8ee] hover:from-[#e6402f] hover:to-[#bd2118] cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Chém Lại Ngay
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onOpenArmory}
                className={`flex items-center justify-center gap-1.5 rounded-md border px-3 py-2.5 text-xs sm:text-sm font-semibold cursor-pointer ${
                  isLight
                    ? 'border-[#1c1915]/22 bg-[#ebe2cf] hover:bg-[#dfd3bb]'
                    : 'border-[#f2be54]/35 bg-[#2a1c12] hover:bg-[#3a271a]'
                }`}
              >
                <Swords className="h-4 w-4" aria-hidden="true" />
                Kho Kiếm
              </button>

              <button
                type="button"
                onClick={onReturnTitle}
                className={`flex items-center justify-center gap-1.5 rounded-md border px-3 py-2.5 text-xs sm:text-sm font-semibold cursor-pointer ${
                  isLight
                    ? 'border-[#1c1915]/16 hover:bg-black/5'
                    : 'border-white/12 hover:bg-white/8'
                }`}
              >
                <Home className="h-4 w-4" aria-hidden="true" />
                Sảnh Chính
              </button>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
