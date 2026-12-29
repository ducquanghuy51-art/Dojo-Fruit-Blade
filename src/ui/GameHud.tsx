import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Pause, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { DOJO_THEMES, DojoThemeId, HudSnapshot, MODE_CONFIGS } from '../core/types';

interface GameHudProps {
  hud: HudSnapshot;
  dojoTheme: DojoThemeId;
  muted: boolean;
  onPause: () => void;
  onRestart: () => void;
  onToggleMute: () => void;
}

function formatClock(sec: number): string {
  const clamped = Math.max(0, Math.ceil(sec));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  dojoTheme,
  muted,
  onPause,
  onRestart,
  onToggleMute,
}) => {
  const isLight = DOJO_THEMES[dojoTheme].isLightUi;
  const strokeClass = isLight ? 'hud-text-stroke-ink' : 'hud-text-stroke';
  const primaryText = isLight ? 'text-[#181512]' : 'text-[#fff7e6]';
  const secondaryText = isLight ? 'text-[#4e453b]' : 'text-[#e3d2bc]';
  const btnClass = isLight
    ? 'border-[#181512]/22 bg-[#f5eee0]/90 text-[#181512] hover:bg-[#e7dcc5]'
    : 'border-[#f2be54]/28 bg-[#140d09]/84 text-[#fff5e4] hover:bg-[#2a1c13]';

  const modeCfg = MODE_CONFIGS[hud.mode];
  const isLowTime = modeCfg.durationSec !== null && hud.timeRemaining <= 10;
  const { buffs } = hud;
  const hasBuffs =
    buffs.freezeRemaining > 0 ||
    buffs.doubleRemaining > 0 ||
    buffs.frenzyRemaining > 0 ||
    buffs.pomegranateRemaining > 0;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between safe-top safe-bottom safe-x">
      {/* Freeze Vignette Frame */}
      {buffs.freezeRemaining > 0 && (
        <div
          className="pointer-events-none fixed inset-0 z-10 border-[5px] border-cyan-300/60"
          style={{ boxShadow: 'inset 0 0 85px rgba(34, 211, 238, 0.36)' }}
          aria-hidden="true"
        />
      )}

      {/* Golden Pomegranate Slow-Mo Vignette */}
      {buffs.pomegranateRemaining > 0 && (
        <div
          className="pointer-events-none fixed inset-0 z-10 border-[5px] border-amber-400/70"
          style={{ boxShadow: 'inset 0 0 95px rgba(245, 158, 11, 0.4)' }}
          aria-hidden="true"
        />
      )}

      {/* White Bomb Explosion Flash */}
      {hud.bombFlashAlpha > 0.01 && (
        <div
          className="pointer-events-none fixed inset-0 z-30 bg-white"
          style={{ opacity: Math.min(0.95, hud.bombFlashAlpha) }}
          aria-hidden="true"
        />
      )}

      {/* Top Perimeter Clusters (>= 86% Viewport Unobstructed) */}
      <div className="relative z-20 flex items-start justify-between gap-3">
        {/* Top-Left: Hero Score & Best Kicker */}
        <div className="min-w-[115px]">
          <div className={`text-[10px] font-bold uppercase tracking-[0.22em] ${secondaryText}`}>
            {modeCfg.nameVi}
          </div>
          <div
            data-testid="hud-score"
            className={`font-mono-num text-4xl sm:text-5xl font-extrabold leading-none tracking-tight ${primaryText} ${strokeClass}`}
          >
            {Math.round(hud.score)}
          </div>
          <div className={`mt-1 text-xs font-semibold ${secondaryText}`}>
            Kỷ lục <span className="font-mono-num font-bold">{Math.round(hud.bestScore)}</span>
            {hud.blitzStreak > 0 && (
              <>
                <span className="mx-1.5 opacity-45" aria-hidden="true">·</span>
                <span className="font-bold text-amber-400">Blitz ×{hud.blitzStreak}</span>
              </>
            )}
          </div>
        </div>

        {/* Top-Center: Classic Lives (3 Japanese Crest Seals) OR Zen/Arcade Timer */}
        <div className="flex flex-col items-center">
          {hud.maxLives > 0 ? (
            <div
              className="flex items-center gap-2"
              aria-label={`Mạng còn lại: ${hud.lives} trên ${hud.maxLives}`}
            >
              {Array.from({ length: hud.maxLives }).map((_, idx) => {
                const alive = idx < hud.lives;
                return (
                  <svg
                    key={idx}
                    viewBox="0 0 34 34"
                    className="h-8 w-8 sm:h-9 sm:w-9 drop-shadow"
                    aria-hidden="true"
                  >
                    <circle
                      cx="17"
                      cy="17"
                      r="14"
                      fill={alive ? '#c42419' : 'rgba(18, 12, 8, 0.55)'}
                      stroke={alive ? '#f5cb66' : '#ef4444'}
                      strokeWidth="2.2"
                    />
                    {alive ? (
                      <path
                        d="M 10 20 Q 17 10 24 15"
                        fill="none"
                        stroke="#fff4d6"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                      />
                    ) : (
                      <path
                        d="M 11.5 11.5 L 22.5 22.5 M 22.5 11.5 L 11.5 22.5"
                        stroke="#ef4444"
                        strokeWidth="2.8"
                        strokeLinecap="round"
                      />
                    )}
                  </svg>
                );
              })}
            </div>
          ) : (
            <div className="text-center">
              <div className={`text-[10px] font-bold uppercase tracking-[0.2em] ${secondaryText}`}>
                {buffs.freezeRemaining > 0 ? 'Đang Đóng Băng' : 'Thời Gian'}
              </div>
              <div
                data-testid="hud-timer"
                className={`font-mono-num text-3xl sm:text-4xl font-extrabold leading-none ${strokeClass} ${
                  buffs.freezeRemaining > 0
                    ? 'text-cyan-300'
                    : isLowTime
                      ? 'text-red-400'
                      : primaryText
                }`}
              >
                {formatClock(hud.timeRemaining)}
              </div>
            </div>
          )}
        </div>

        {/* Top-Right: Compact Utility Icon Controls (Mute [M], Restart [R], Pause [P]) */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={muted ? 'Bật âm thanh (M)' : 'Tắt âm thanh (M)'}
            className={`flex h-10 w-10 items-center justify-center rounded-md border transition-colors cursor-pointer ${btnClass}`}
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onRestart();
            }}
            aria-label="Chơi lại (R)"
            className={`flex h-10 w-10 items-center justify-center rounded-md border transition-colors cursor-pointer ${btnClass}`}
          >
            <RotateCcw className="h-4 w-4" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            aria-label="Tạm dừng (P)"
            className={`flex h-10 w-10 items-center justify-center rounded-md border transition-colors cursor-pointer ${btnClass}`}
          >
            <Pause className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Floating 3D-Projected Combo / Critical / Pomegranate Callouts with Calligraphic Slash Ribbon */}
      <div className="pointer-events-none fixed inset-0 z-20 overflow-hidden">
        <AnimatePresence>
          {hud.callouts.map((c) => (
            <motion.div
              key={c.id}
              initial={{ opacity: 0, scale: 0.68, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: -18 }}
              exit={{ opacity: 0, scale: 1.08, y: -42 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="absolute -translate-x-1/2 -translate-y-1/2 text-center"
              style={{ left: `${c.xPercent}%`, top: `${c.yPercent}%` }}
            >
              {(c.kind === 'combo' || c.kind === 'crit' || c.kind === 'pomegranate') && (
                <svg
                  viewBox="0 0 220 44"
                  className="pointer-events-none absolute left-1/2 top-1/2 -z-10 h-11 w-56 -translate-x-1/2 -translate-y-1/2"
                  aria-hidden="true"
                >
                  <path
                    d="M 6 30 Q 110 8 214 14 Q 118 34 6 38 Z"
                    fill={isLight ? 'rgba(24,21,18,0.78)' : 'rgba(14,8,5,0.78)'}
                  />
                  <path
                    d="M 14 27 Q 112 12 204 16"
                    fill="none"
                    stroke={c.color}
                    strokeWidth="2"
                    strokeOpacity="0.85"
                  />
                </svg>
              )}
              <div
                className={`font-display text-2xl sm:text-3xl font-extrabold tracking-tight whitespace-nowrap ${strokeClass}`}
                style={{ color: c.color }}
              >
                {c.text}
              </div>
              {c.subtext && (
                <div
                  className={`text-xs sm:text-sm font-bold whitespace-nowrap ${primaryText} ${strokeClass}`}
                >
                  {c.subtext}
                </div>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Bottom Active Buff Timers (mounted only when active) */}
      <div className="relative z-20 flex justify-center">
        {hasBuffs && (
          <div className="flex flex-wrap items-center justify-center gap-3">
            {buffs.pomegranateRemaining > 0 && (
              <div className="w-52 rounded-md border border-amber-400/65 bg-[#1b1106]/92 px-3.5 py-2 text-amber-200">
                <div className="flex justify-between text-xs font-bold">
                  <span>Lựu Hoàng Kim · {buffs.pomegranateHits} nhát</span>
                  <span className="font-mono-num">{buffs.pomegranateRemaining.toFixed(1)}s</span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                  <div
                    className="h-full origin-left bg-amber-400"
                    style={{ transform: `scaleX(${Math.min(1, buffs.pomegranateRemaining / 2)})` }}
                  />
                </div>
              </div>
            )}

            {buffs.freezeRemaining > 0 && (
              <div className="w-40 rounded-md border border-cyan-400/65 bg-[#071822]/92 px-3 py-1.5 text-cyan-200">
                <div className="flex justify-between text-xs font-bold">
                  <span>Đóng Băng</span>
                  <span className="font-mono-num">{buffs.freezeRemaining.toFixed(1)}s</span>
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                  <div
                    className="h-full origin-left bg-cyan-300"
                    style={{ transform: `scaleX(${Math.min(1, buffs.freezeRemaining / 6)})` }}
                  />
                </div>
              </div>
            )}

            {buffs.doubleRemaining > 0 && (
              <div className="w-40 rounded-md border border-yellow-400/65 bg-[#201706]/92 px-3 py-1.5 text-yellow-200">
                <div className="flex justify-between text-xs font-bold">
                  <span>Nhân Đôi ×2</span>
                  <span className="font-mono-num">{buffs.doubleRemaining.toFixed(1)}s</span>
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                  <div
                    className="h-full origin-left bg-yellow-400"
                    style={{ transform: `scaleX(${Math.min(1, buffs.doubleRemaining / 8)})` }}
                  />
                </div>
              </div>
            )}

            {buffs.frenzyRemaining > 0 && (
              <div className="w-40 rounded-md border border-rose-400/65 bg-[#240b10]/92 px-3 py-1.5 text-rose-200">
                <div className="flex justify-between text-xs font-bold">
                  <span>Mưa Trái Cây</span>
                  <span className="font-mono-num">{buffs.frenzyRemaining.toFixed(1)}s</span>
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                  <div
                    className="h-full origin-left bg-rose-400"
                    style={{ transform: `scaleX(${Math.min(1, buffs.frenzyRemaining / 6)})` }}
                  />
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
