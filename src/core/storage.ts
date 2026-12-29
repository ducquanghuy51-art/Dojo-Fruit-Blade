import {
  BLADE_STYLES,
  BladeHsl,
  BladeStyleId,
  DOJO_THEMES,
  DojoThemeId,
  GameMode,
  RunSummary,
  SavedProfile,
} from './types';

const STORAGE_KEY = 'dojo_fruit_blade_3d_profile_v1';

export const DEFAULT_PROFILE: SavedProfile = {
  bestScores: {
    classic: 0,
    zen: 0,
    arcade: 0,
  },
  totalFruitsSliced: 0,
  highestCombo: 0,
  gamesPlayed: 0,
  selectedDojo: 'hinoki',
  selectedBlade: 'steel',
  bladeHsl: { ...BLADE_STYLES.steel.defaultHsl },
  muted: false,
};

function isValidDojo(id: unknown): id is DojoThemeId {
  return typeof id === 'string' && id in DOJO_THEMES;
}

function isValidBlade(id: unknown): id is BladeStyleId {
  return typeof id === 'string' && id in BLADE_STYLES;
}

function sanitizeHsl(input: unknown, fallback: BladeHsl): BladeHsl {
  if (!input || typeof input !== 'object') return { ...fallback };
  const raw = input as Partial<BladeHsl>;
  const h = Number.isFinite(raw.h) ? ((Number(raw.h) % 360) + 360) % 360 : fallback.h;
  const s = Number.isFinite(raw.s) ? Math.max(0, Math.min(100, Number(raw.s))) : fallback.s;
  const l = Number.isFinite(raw.l) ? Math.max(12, Math.min(88, Number(raw.l))) : fallback.l;
  return { h, s, l };
}

export function loadProfile(): SavedProfile {
  if (typeof window === 'undefined' || !window.localStorage) {
    return structuredClone(DEFAULT_PROFILE);
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_PROFILE);
    const parsed = JSON.parse(raw) as Partial<SavedProfile>;
    const selectedDojo = isValidDojo(parsed.selectedDojo)
      ? parsed.selectedDojo
      : DEFAULT_PROFILE.selectedDojo;
    const selectedBlade = isValidBlade(parsed.selectedBlade)
      ? parsed.selectedBlade
      : DEFAULT_PROFILE.selectedBlade;

    return {
      bestScores: {
        classic: Math.max(0, Number(parsed.bestScores?.classic) || 0),
        zen: Math.max(0, Number(parsed.bestScores?.zen) || 0),
        arcade: Math.max(0, Number(parsed.bestScores?.arcade) || 0),
      },
      totalFruitsSliced: Math.max(0, Number(parsed.totalFruitsSliced) || 0),
      highestCombo: Math.max(0, Number(parsed.highestCombo) || 0),
      gamesPlayed: Math.max(0, Number(parsed.gamesPlayed) || 0),
      selectedDojo,
      selectedBlade,
      bladeHsl: sanitizeHsl(parsed.bladeHsl, BLADE_STYLES[selectedBlade].defaultHsl),
      muted: Boolean(parsed.muted),
    };
  } catch {
    return structuredClone(DEFAULT_PROFILE);
  }
}

export function saveProfile(profile: SavedProfile): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors in private browsing
  }
}

export function recordRunInProfile(
  current: SavedProfile,
  summary: RunSummary,
): SavedProfile {
  const mode: GameMode = summary.mode;
  const updated: SavedProfile = {
    ...current,
    bestScores: {
      ...current.bestScores,
      [mode]: Math.max(current.bestScores[mode], summary.score),
    },
    totalFruitsSliced: current.totalFruitsSliced + summary.fruitsSliced,
    highestCombo: Math.max(current.highestCombo, summary.maxCombo),
    gamesPlayed: current.gamesPlayed + 1,
  };
  saveProfile(updated);
  return updated;
}

export function hslToCss(hsl: BladeHsl, alpha = 1): string {
  if (alpha >= 1) {
    return `hsl(${Math.round(hsl.h)}, ${Math.round(hsl.s)}%, ${Math.round(hsl.l)}%)`;
  }
  return `hsla(${Math.round(hsl.h)}, ${Math.round(hsl.s)}%, ${Math.round(hsl.l)}%, ${alpha})`;
}
