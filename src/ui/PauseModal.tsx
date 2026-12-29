import React from 'react';
import { motion } from 'framer-motion';
import { Home, Play, RotateCcw } from 'lucide-react';
import { DOJO_THEMES, DojoThemeId } from '../core/types';

interface PauseModalProps {
  dojoTheme: DojoThemeId;
  score: number;
  onResume: () => void;
  onRestart: () => void;
  onReturnTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  dojoTheme,
  score,
  onResume,
  onRestart,
  onReturnTitle,
}) => {
  const isLight = DOJO_THEMES[dojoTheme].isLightUi;
  const cardCls = isLight
    ? 'bg-[#f5eee0] text-[#181512] border-[#1c1915]/25'
    : 'bg-[#140e0a] text-[#faf2e4] border-[#f2be54]/38';

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-black/68 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.18 }}
        className={`w-full max-w-sm overflow-hidden rounded-xl border text-center shadow-2xl ${cardCls}`}
      >
        <div
          className={`h-1 w-full ${isLight ? 'bg-[#b81d18]' : 'bg-gradient-to-r from-[#8f1d16] via-[#f2be54] to-[#8f1d16]'}`}
          aria-hidden="true"
        />
        <div className="p-6">
          <div className="text-[10px] font-bold uppercase tracking-[0.22em] opacity-65">
            Nghỉ Nhịp Kiếm
          </div>
          <h2 id="pause-title" className="font-display mt-1 text-2xl font-bold">
            Tạm Dừng
          </h2>
          <p className="mt-1.5 text-sm opacity-80">
            Điểm hiện tại:{' '}
            <span className="font-mono-num text-base font-bold text-[#f2be54]">{score}</span>
          </p>

          <div className="mt-6 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onResume}
              className="flex w-full items-center justify-center gap-2 rounded-md bg-gradient-to-b from-[#d93626] to-[#a81c14] px-5 py-3 text-sm font-bold text-[#fff8ee] hover:from-[#e6402f] hover:to-[#bd2118] cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              Tiếp Tục Chém
            </button>

            <button
              type="button"
              onClick={onRestart}
              className={`flex w-full items-center justify-center gap-2 rounded-md border px-5 py-3 text-sm font-semibold cursor-pointer ${
                isLight
                  ? 'border-[#1c1915]/22 bg-[#ebe2cf] hover:bg-[#dfd3bb]'
                  : 'border-[#f2be54]/30 bg-white/5 hover:bg-white/10'
              }`}
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Chơi Lại
            </button>

            <button
              type="button"
              onClick={onReturnTitle}
              className={`flex w-full items-center justify-center gap-2 rounded-md border px-5 py-3 text-sm font-semibold cursor-pointer ${
                isLight
                  ? 'border-[#1c1915]/16 hover:bg-black/5'
                  : 'border-white/12 hover:bg-white/8'
              }`}
            >
              <Home className="h-4 w-4" aria-hidden="true" />
              Sảnh Võ Đường
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
