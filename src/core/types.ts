export type GameMode = 'classic' | 'zen' | 'arcade';
export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';
export type DojoThemeId = 'hinoki' | 'kyoto' | 'cyber' | 'ink';
export type BladeStyleId = 'steel' | 'dragon' | 'plasma' | 'inkbrush';

export type FruitKind =
  | 'watermelon'
  | 'pineapple'
  | 'starfruit'
  | 'avocado'
  | 'peach'
  | 'mango'
  | 'apple'
  | 'pear'
  | 'orange'
  | 'lime'
  | 'kiwi'
  | 'dragonfruit'
  | 'mangosteen'
  | 'coconut'
  | 'strawberry'
  | 'grapes'
  | 'pomegranate'
  | 'banana_freeze'
  | 'banana_double'
  | 'banana_frenzy'
  | 'bomb';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface BladeHsl {
  h: number; // 0 - 360
  s: number; // 0 - 100
  l: number; // 20 - 85
}

export interface FruitSpec {
  kind: FruitKind;
  nameVi: string;
  radius: number;
  points: number;
  rindColor: string;
  fleshColor: string;
  juiceColor: string;
  seedColor: string;
  sliceStyle?: 'heavy' | 'juicy' | 'cluster' | 'pit';
  isBomb?: boolean;
  isPomegranate?: boolean;
  isBanana?: boolean;
  bananaEffect?: 'freeze' | 'double' | 'frenzy';
}

export const FRUIT_SPECS: Record<FruitKind, FruitSpec> = {
  watermelon: {
    kind: 'watermelon',
    nameVi: 'Dưa Hấu',
    radius: 0.72,
    points: 1,
    rindColor: '#1d6836',
    fleshColor: '#ef2c44',
    juiceColor: '#ff2b4a',
    seedColor: '#1a1110',
    sliceStyle: 'heavy',
  },
  pineapple: {
    kind: 'pineapple',
    nameVi: 'Dứa Vàng',
    radius: 0.64,
    points: 2,
    rindColor: '#c98218',
    fleshColor: '#ffe04d',
    juiceColor: '#ffd426',
    seedColor: '#b36b00',
    sliceStyle: 'heavy',
  },
  starfruit: {
    kind: 'starfruit',
    nameVi: 'Khế Năm Cánh',
    radius: 0.54,
    points: 2,
    rindColor: '#b5d624',
    fleshColor: '#f7ec63',
    juiceColor: '#e2e82c',
    seedColor: '#6b4212',
    sliceStyle: 'juicy',
  },
  avocado: {
    kind: 'avocado',
    nameVi: 'Bơ Sáp',
    radius: 0.56,
    points: 2,
    rindColor: '#253b1c',
    fleshColor: '#c4df6b',
    juiceColor: '#a8cf45',
    seedColor: '#5c2e14',
    sliceStyle: 'pit',
  },
  peach: {
    kind: 'peach',
    nameVi: 'Đào Tiên',
    radius: 0.54,
    points: 2,
    rindColor: '#f07167',
    fleshColor: '#ffe5b8',
    juiceColor: '#ff9678',
    seedColor: '#7a3b1e',
    sliceStyle: 'pit',
  },
  mango: {
    kind: 'mango',
    nameVi: 'Xoài Cát',
    radius: 0.58,
    points: 2,
    rindColor: '#f29f18',
    fleshColor: '#ffb71c',
    juiceColor: '#ffaa00',
    seedColor: '#e8c47a',
    sliceStyle: 'pit',
  },
  apple: {
    kind: 'apple',
    nameVi: 'Táo Fuji',
    radius: 0.54,
    points: 1,
    rindColor: '#c41e2e',
    fleshColor: '#faf3dc',
    juiceColor: '#f5d882',
    seedColor: '#3b2112',
    sliceStyle: 'juicy',
  },
  pear: {
    kind: 'pear',
    nameVi: 'Lê Nhật',
    radius: 0.54,
    points: 2,
    rindColor: '#b8c443',
    fleshColor: '#f7f4e1',
    juiceColor: '#dbe87d',
    seedColor: '#3d2817',
    sliceStyle: 'juicy',
  },
  orange: {
    kind: 'orange',
    nameVi: 'Cam Vàng',
    radius: 0.54,
    points: 1,
    rindColor: '#f27c12',
    fleshColor: '#ffa324',
    juiceColor: '#ff9014',
    seedColor: '#fff2cf',
    sliceStyle: 'juicy',
  },
  lime: {
    kind: 'lime',
    nameVi: 'Chanh Xanh',
    radius: 0.46,
    points: 2,
    rindColor: '#2b8a2e',
    fleshColor: '#a8eb44',
    juiceColor: '#88e62e',
    seedColor: '#e8f5b0',
    sliceStyle: 'juicy',
  },
  kiwi: {
    kind: 'kiwi',
    nameVi: 'Kiwi Xanh',
    radius: 0.48,
    points: 2,
    rindColor: '#7a5a3a',
    fleshColor: '#74c938',
    juiceColor: '#84e038',
    seedColor: '#1b1d12',
    sliceStyle: 'juicy',
  },
  dragonfruit: {
    kind: 'dragonfruit',
    nameVi: 'Thanh Long',
    radius: 0.58,
    points: 2,
    rindColor: '#d91a68',
    fleshColor: '#f7f2f5',
    juiceColor: '#eb237c',
    seedColor: '#1e1620',
    sliceStyle: 'juicy',
  },
  mangosteen: {
    kind: 'mangosteen',
    nameVi: 'Măng Cụt',
    radius: 0.5,
    points: 3,
    rindColor: '#451238',
    fleshColor: '#fcf9f5',
    juiceColor: '#8f1d5c',
    seedColor: '#7a1c4b',
    sliceStyle: 'juicy',
  },
  coconut: {
    kind: 'coconut',
    nameVi: 'Dừa Xiêm',
    radius: 0.58,
    points: 2,
    rindColor: '#5c3b22',
    fleshColor: '#faf6ef',
    juiceColor: '#eef5f8',
    seedColor: '#3a2214',
    sliceStyle: 'heavy',
  },
  strawberry: {
    kind: 'strawberry',
    nameVi: 'Dâu Tây',
    radius: 0.46,
    points: 2,
    rindColor: '#d91934',
    fleshColor: '#ff596e',
    juiceColor: '#ee2244',
    seedColor: '#f8d868',
    sliceStyle: 'juicy',
  },
  grapes: {
    kind: 'grapes',
    nameVi: 'Chùm Nho Tím',
    radius: 0.6,
    points: 3,
    rindColor: '#521e78',
    fleshColor: '#a675d1',
    juiceColor: '#8b35cc',
    seedColor: '#3b1557',
    sliceStyle: 'cluster',
  },
  pomegranate: {
    kind: 'pomegranate',
    nameVi: 'Lựu Hoàng Kim',
    radius: 0.74,
    points: 3,
    rindColor: '#d99a1e',
    fleshColor: '#b31234',
    juiceColor: '#ffbe2e',
    seedColor: '#ff385c',
    isPomegranate: true,
  },
  banana_freeze: {
    kind: 'banana_freeze',
    nameVi: 'Chuối Đóng Băng',
    radius: 0.58,
    points: 2,
    rindColor: '#7be3ff',
    fleshColor: '#e0faff',
    juiceColor: '#4cd6ff',
    seedColor: '#ffffff',
    isBanana: true,
    bananaEffect: 'freeze',
  },
  banana_double: {
    kind: 'banana_double',
    nameVi: 'Chuối Nhân Đôi',
    radius: 0.58,
    points: 2,
    rindColor: '#ffd43b',
    fleshColor: '#fff5b8',
    juiceColor: '#ffc812',
    seedColor: '#d97706',
    isBanana: true,
    bananaEffect: 'double',
  },
  banana_frenzy: {
    kind: 'banana_frenzy',
    nameVi: 'Chuối Mưa Quả',
    radius: 0.58,
    points: 2,
    rindColor: '#ff5d47',
    fleshColor: '#ffd79a',
    juiceColor: '#ff4838',
    seedColor: '#ffae00',
    isBanana: true,
    bananaEffect: 'frenzy',
  },
  bomb: {
    kind: 'bomb',
    nameVi: 'Bom Hắc Ám',
    radius: 0.6,
    points: 0,
    rindColor: '#1e1f24',
    fleshColor: '#ff521b',
    juiceColor: '#ff6a00',
    seedColor: '#ffffff',
    isBomb: true,
  },
};

export const REGULAR_FRUITS: FruitKind[] = [
  'watermelon',
  'pineapple',
  'starfruit',
  'avocado',
  'peach',
  'mango',
  'apple',
  'pear',
  'orange',
  'lime',
  'kiwi',
  'dragonfruit',
  'mangosteen',
  'coconut',
  'strawberry',
  'grapes',
];

export const ARCADE_BANANAS: FruitKind[] = [
  'banana_freeze',
  'banana_double',
  'banana_frenzy',
];

export interface DojoThemeConfig {
  id: DojoThemeId;
  nameVi: string;
  subtitleVi: string;
  isLightUi: boolean;
  bgHex: string;
  fogHex: string;
  accentHex: string;
  defaultBlade: BladeStyleId;
  previewGradient: string;
  backdropUrl: string;
}

export const DOJO_THEMES: Record<DojoThemeId, DojoThemeConfig> = {
  hinoki: {
    id: 'hinoki',
    nameVi: 'Võ Đường Gỗ Hinoki',
    subtitleVi: 'Nắng sớm Nhật Bản · Hoa anh đào bay nhẹ',
    isLightUi: false,
    bgHex: '#24160e',
    fogHex: '#24160e',
    accentHex: '#e6a545',
    defaultBlade: 'steel',
    previewGradient: 'linear-gradient(135deg, #5c3a21 0%, #2d1b10 60%, #8a562d 100%)',
    backdropUrl: '/src/assets/images/dojo_hinoki_garden_1798532785087.jpg',
  },
  kyoto: {
    id: 'kyoto',
    nameVi: 'Đêm Đèn Lồng Kyoto',
    subtitleVi: 'Màn đêm sơn mài · Đèn lồng đỏ ấm áp',
    isLightUi: false,
    bgHex: '#0f080b',
    fogHex: '#0f080b',
    accentHex: '#ef4444',
    defaultBlade: 'dragon',
    previewGradient: 'linear-gradient(135deg, #2b0f16 0%, #10070a 55%, #7f1d1d 100%)',
    backdropUrl: '/src/assets/images/dojo_kyoto_night_1798532786389.jpg',
  },
  cyber: {
    id: 'cyber',
    nameVi: 'Cyber Dojo Neon',
    subtitleVi: 'Đền điện tử Neo-Tokyo · Trái cây huỳnh quang',
    isLightUi: false,
    bgHex: '#060a14',
    fogHex: '#060a14',
    accentHex: '#22d3ee',
    defaultBlade: 'plasma',
    previewGradient: 'linear-gradient(135deg, #0b1e36 0%, #060914 55%, #0891b2 100%)',
    backdropUrl: '/src/assets/images/dojo_cyber_neon_1798532788118.jpg',
  },
  ink: {
    id: 'ink',
    nameVi: 'Tranh Thủy Mặc',
    subtitleVi: 'Giấy dó cổ điển · Nước ép hóa mực màu',
    isLightUi: true,
    bgHex: '#ebe2cf',
    fogHex: '#ebe2cf',
    accentHex: '#b91c1c',
    defaultBlade: 'inkbrush',
    previewGradient: 'linear-gradient(135deg, #f5efe2 0%, #ded5c0 60%, #2c2824 100%)',
    backdropUrl: '/src/assets/images/dojo_ink_scroll_1798532787598.jpg',
  },
};

export interface BladeStyleConfig {
  id: BladeStyleId;
  nameVi: string;
  effectVi: string;
  defaultHsl: BladeHsl;
  widthScale: number;
  sparkDensity: number;
  inkStyle?: boolean;
  electricJitter?: boolean;
  fireEmbers?: boolean;
}

export const BLADE_STYLES: Record<BladeStyleId, BladeStyleConfig> = {
  steel: {
    id: 'steel',
    nameVi: 'Thép Ánh Bạc',
    effectVi: 'Đường kiếm katana sắc lạnh, ánh thép thuần khiết',
    defaultHsl: { h: 205, s: 32, l: 82 },
    widthScale: 1.0,
    sparkDensity: 1.0,
  },
  dragon: {
    id: 'dragon',
    nameVi: 'Lửa Rồng',
    effectVi: 'Dải lửa rực cháy, tung tàn lửa vàng đỏ theo nhát chém',
    defaultHsl: { h: 18, s: 96, l: 56 },
    widthScale: 1.24,
    sparkDensity: 1.7,
    fireEmbers: true,
  },
  plasma: {
    id: 'plasma',
    nameVi: 'Plasma Cyan',
    effectVi: 'Lưỡi quang năng phát tia điện giật dọc đường vuốt',
    defaultHsl: { h: 188, s: 96, l: 58 },
    widthScale: 1.12,
    sparkDensity: 1.5,
    electricJitter: true,
  },
  inkbrush: {
    id: 'inkbrush',
    nameVi: 'Bút Lông Thư Pháp',
    effectVi: 'Nét mực thủy mặc thanh đậm mềm mại như tranh họa',
    defaultHsl: { h: 25, s: 12, l: 16 },
    widthScale: 1.32,
    sparkDensity: 1.1,
    inkStyle: true,
  },
};

export interface ModeConfig {
  id: GameMode;
  nameVi: string;
  shortVi: string;
  summaryVi: string;
  durationSec: number | null;
  maxLives: number | null;
  hasBombs: boolean;
  hasBananas: boolean;
}

export const MODE_CONFIGS: Record<GameMode, ModeConfig> = {
  classic: {
    id: 'classic',
    nameVi: 'Cổ Điển',
    shortVi: '3 Mạng · Né Bom',
    summaryVi: '3 mạng sống. Chém trúng bom kết thúc ngay lập tức.',
    durationSec: null,
    maxLives: 3,
    hasBombs: true,
    hasBananas: false,
  },
  zen: {
    id: 'zen',
    nameVi: 'Zen Thư Giãn',
    shortVi: '90 Giây · Không Bom',
    summaryVi: '90 giây không bom, tập trung tung chuỗi Blitz Combo mãn nhãn.',
    durationSec: 90,
    maxLives: null,
    hasBombs: false,
    hasBananas: false,
  },
  arcade: {
    id: 'arcade',
    nameVi: 'Arcade Điên Cuồng',
    shortVi: '60 Giây · 3 Chuối',
    summaryVi: '60 giây bùng nổ với Chuối Đóng Băng, Nhân Đôi Điểm và Mưa Trái Cây.',
    durationSec: 60,
    maxLives: null,
    hasBombs: true,
    hasBananas: true,
  },
};

export interface ActiveFruitBody {
  id: number;
  kind: FruitKind;
  position: Vec3;
  velocity: Vec3;
  rotation: Vec3;
  angularVelocity: Vec3;
  radius: number;
  sliced: boolean;
  spawnTime: number;
  age: number;
  /** Golden pomegranate multi-slice state */
  pomegranateHits: number;
  pomegranateActive: boolean;
  pomegranateTimer: number;
  pomegranateHitCooldown: number;
  /** Marked so dropping a pomegranate/banana/bomb never deducts a Classic life */
  penaltyOnMiss: boolean;
}

export interface SplitHalfBody {
  id: number;
  kind: FruitKind;
  side: -1 | 1;
  position: Vec3;
  velocity: Vec3;
  rotation: Vec3;
  angularVelocity: Vec3;
  cutAngle: number;
  age: number;
  maxAge: number;
}

export interface FloatingCallout {
  id: number;
  text: string;
  subtext?: string;
  color: string;
  xPercent: number;
  yPercent: number;
  kind: 'combo' | 'crit' | 'pomegranate' | 'banana' | 'bomb' | 'miss';
  createdAt: number;
}

export interface ActiveBuffs {
  freezeRemaining: number;
  doubleRemaining: number;
  frenzyRemaining: number;
  pomegranateRemaining: number;
  pomegranateHits: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  mode: GameMode;
  score: number;
  bestScore: number;
  lives: number;
  maxLives: number;
  timeRemaining: number;
  blitzStreak: number;
  maxCombo: number;
  fruitsSliced: number;
  criticalHits: number;
  buffs: ActiveBuffs;
  callouts: FloatingCallout[];
  bombFlashAlpha: number;
}

export interface RunSummary {
  mode: GameMode;
  score: number;
  bestScore: number;
  isNewRecord: boolean;
  fruitsSliced: number;
  maxCombo: number;
  blitzCount: number;
  criticalHits: number;
  pomegranateMaxHits: number;
  durationPlayed: number;
  endReason: 'bomb' | 'lives' | 'time';
  rankTitleVi: string;
}

export interface SavedProfile {
  bestScores: Record<GameMode, number>;
  totalFruitsSliced: number;
  highestCombo: number;
  gamesPlayed: number;
  selectedDojo: DojoThemeId;
  selectedBlade: BladeStyleId;
  bladeHsl: BladeHsl;
  muted: boolean;
}
