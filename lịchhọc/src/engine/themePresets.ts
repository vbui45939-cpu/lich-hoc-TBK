import type {
  AppTheme,
  CardStyle,
  EventColor,
  EventLayer,
  GlassConfig,
  ScheduleCategory,
  SubjectColorLockMap,
  ThemePreferences,
  ThemePresetGroup,
  ThemePresetId,
} from '../types/schedule';

export const PRESET_PREFS_STORAGE_KEY = 'lichhoc_preset_prefs_v1';
export const SUBJECT_COLOR_LOCKS_STORAGE_KEY = 'lichhoc_subject_colors_v1';

export interface CardStyleMeta {
  id: CardStyle;
  label: string;
  shortLabel: string;
  description: string;
  isDark?: boolean;
}

export const CARD_STYLE_ORDER: CardStyle[] = [
  'minimal-border',
  'glass',
  'brutalist',
  'ticket',
  'neon-dark',
  'sticky-note',
  'capsule',
  'aura',
];

export const CARD_STYLE_META: Record<CardStyle, CardStyleMeta> = {
  classic: {
    id: 'classic',
    label: 'Mặc định (Pastel)',
    shortLabel: 'Mặc định',
    description: 'Bo tròn mềm mại, nền dịu mắt',
  },
  'minimal-border': {
    id: 'minimal-border',
    label: 'Minimal Left-Border',
    shortLabel: 'Viền trái',
    description: 'Tối giản với thanh màu nổi bên trái',
  },
  glass: {
    id: 'glass',
    label: 'Glassmorphism',
    shortLabel: 'Kính mờ',
    description: 'Kính mờ xuyên thấu dịu nhẹ',
  },
  brutalist: {
    id: 'brutalist',
    label: 'Neo-Brutalist',
    shortLabel: 'Đậm nét',
    description: 'Viền đen dày & bóng đổ cứng cá tính',
  },
  ticket: {
    id: 'ticket',
    label: 'Retro Ticket-Stub',
    shortLabel: 'Vé học',
    description: 'Vé học tập đục lỗ & đường xé cổ điển',
  },
  'neon-dark': {
    id: 'neon-dark',
    label: 'Dark Neon Glow',
    shortLabel: 'Neon tối',
    description: 'Nền xanh đêm kèm viền phát sáng neon',
    isDark: true,
  },
  'sticky-note': {
    id: 'sticky-note',
    label: 'Notebook Sticky-Note',
    shortLabel: 'Giấy nhớ',
    description: 'Giấy nhớ pastel dán băng keo washi',
  },
  capsule: {
    id: 'capsule',
    label: 'Compact Capsule',
    shortLabel: 'Con nhộng',
    description: 'Bo tròn gọn kèm thanh tiến trình mảnh',
  },
  aura: {
    id: 'aura',
    label: 'Gradient Aura',
    shortLabel: 'Hào quang',
    description: 'Chuyển sắc mềm mại có hào quang nhẹ',
  },
};

export interface PresetSampleCard {
  time: string;
  title: string;
  badge: string;
  sticker: string;
  bg: string;
  border: string;
  text: string;
  badgeBg: string;
  badgeText: string;
  dashed?: boolean;
}

export interface ThemePresetConfig {
  id: ThemePresetId;
  name: string;
  tagline: string;
  group?: ThemePresetGroup;
  baseTheme: AppTheme;
  isDark: boolean;
  isFeatured?: boolean;
  previewBg: string;
  previewHeaderBg: string;
  previewBorder: string;
  previewText: string;
  previewMuted: string;
  accentHex: string;
  accentTextHex: string;
  swatchHexes: [string, string, string, string];
  suggestedStickers: string[];
  defaultCardStyle?: CardStyle;
  backgroundImage?: string;
  backgroundOpacity?: number; // 0.0 to 1.0 when scrim is applied
  patternStyle?: 'blueprint' | 'nautical' | 'spiderweb' | 'scroll' | 'clouds' | 'cyber' | 'forest';
  defaultColors: {
    official: EventColor;
    extra: EventColor;
    study_block: EventColor;
  };
  legendSwatches: {
    official: { bg: string; border: string };
    extra: { bg: string; border: string };
    self_study: { bg: string; border: string };
  };
  sampleCards: [PresetSampleCard, PresetSampleCard, PresetSampleCard];
}

export const PRESET_GROUP_LABELS: Record<ThemePresetGroup, string> = {
  featured: 'Nổi bật (6 mẫu)',
  fandom: 'Phiêu lưu & Fandom (4)',
  anime: 'Anime & Hoạt hình (4)',
  mascot: 'Linh vật đáng yêu (4)',
  classic: 'Cổ điển (4)',
};

export const PRESET_GROUP_ORDER: ThemePresetGroup[] = [
  'featured',
  'fandom',
  'anime',
  'mascot',
  'classic',
];

/** 6 Featured Presets */
export const FEATURED_PRESET_ORDER: ThemePresetId[] = [
  'matcha',
  'midnight',
  'sakura',
  'solar',
  'ocean',
  'berry',
];

/** 4 Fandom & Adventure Presets */
export const FANDOM_PRESET_ORDER: ThemePresetId[] = [
  'grand-line',
  'crimson-web',
  'stark-titan',
  'cozy-chibi',
];

/** 4 Anime & Cartoon Presets */
export const ANIME_PRESET_ORDER: ThemePresetId[] = [
  'spirit-ninja',
  'sky-castle',
  'cyber-mecha',
  'forest-cozy',
];

/** 4 Cute Mascot Presets */
export const MASCOT_PRESET_ORDER: ThemePresetId[] = [
  'mochi-cat',
  'cloud-shiba',
  'red-panda',
  'star-penguin',
];

/** 4 Classic Presets retained for backward compatibility */
export const CLASSIC_PRESET_ORDER: ThemePresetId[] = [
  'cafe',
  'stem',
  'garden',
  'night_owl',
];

export const PRESET_GROUPS: Record<ThemePresetGroup, ThemePresetId[]> = {
  featured: FEATURED_PRESET_ORDER,
  fandom: FANDOM_PRESET_ORDER,
  anime: ANIME_PRESET_ORDER,
  mascot: MASCOT_PRESET_ORDER,
  classic: CLASSIC_PRESET_ORDER,
};

/** All 22 presets */
export const THEME_PRESET_ORDER: ThemePresetId[] = [
  ...FEATURED_PRESET_ORDER,
  ...FANDOM_PRESET_ORDER,
  ...ANIME_PRESET_ORDER,
  ...MASCOT_PRESET_ORDER,
  ...CLASSIC_PRESET_ORDER,
];

export const THEME_PRESETS: Record<ThemePresetId, ThemePresetConfig> = {
  matcha: {
    id: 'matcha',
    name: 'Matcha Zen',
    tagline: 'Tĩnh tâm · Tập trung',
    baseTheme: 'focus',
    isDark: false,
    isFeatured: true,
    previewBg: '#FAF8F5',
    previewHeaderBg: '#E8F5E9',
    previewBorder: '#C8E6C9',
    previewText: '#1E4620',
    previewMuted: '#4A6E4C',
    accentHex: '#388E3C',
    accentTextHex: '#FFFFFF',
    swatchHexes: ['#C8E6C9', '#E8F5E9', '#388E3C', '#FAF8F5'],
    suggestedStickers: ['🍵', '🌱', '🪴', '📓', '✏️'],
    defaultCardStyle: 'minimal-border',
    backgroundImage: '/assets/aistudio/image_573e9cee.png',
    backgroundOpacity: 0.62,
    defaultColors: {
      official: 'mint',
      extra: 'teal',
      study_block: 'slate',
    },
    legendSwatches: {
      official: { bg: '#E8F5E9', border: '#66BB6A' },
      extra: { bg: '#DCF4EF', border: '#4DB6AC' },
      self_study: { bg: '#F4F1EA', border: '#A5B89E' },
    },
    sampleCards: [
      {
        time: '08:00',
        title: 'Toán 11 · Thầy Minh',
        badge: 'Chính khóa',
        sticker: '🍵',
        bg: '#E8F5E9',
        border: '#81C784',
        text: '#1B431E',
        badgeBg: '#C8E6C9',
        badgeText: '#1B431E',
      },
      {
        time: '10:30',
        title: 'Tiếng Anh học thuật',
        badge: 'Học thêm',
        sticker: '🌱',
        bg: '#E0F2F1',
        border: '#4DB6AC',
        text: '#124540',
        badgeBg: '#B2DFDB',
        badgeText: '#124540',
      },
      {
        time: '14:00',
        title: 'Ôn công thức & ghi chép',
        badge: 'Tự học',
        sticker: '📓',
        bg: '#F3F0E6',
        border: '#9FB399',
        text: '#364935',
        badgeBg: '#E1E7DC',
        badgeText: '#364935',
        dashed: true,
      },
    ],
  },
  midnight: {
    id: 'midnight',
    name: 'Midnight Code',
    tagline: 'Cú đêm · Hiệu suất',
    baseTheme: 'focus',
    isDark: true,
    isFeatured: true,
    previewBg: '#111827',
    previewHeaderBg: '#1F2937',
    previewBorder: '#374151',
    previewText: '#F3F4F6',
    previewMuted: '#9CA3AF',
    accentHex: '#06B6D4',
    accentTextHex: '#06212C',
    swatchHexes: ['#111827', '#06B6D4', '#8B5CF6', '#374151'],
    suggestedStickers: ['🎧', '💻', '🦉', '☕', '📈', '⏰'],
    defaultCardStyle: 'neon-dark',
    backgroundImage: '/assets/aistudio/image_75ba58cd.png',
    backgroundOpacity: 0.64,
    defaultColors: {
      official: 'teal',
      extra: 'lavender',
      study_block: 'slate',
    },
    legendSwatches: {
      official: { bg: '#0E4E65', border: '#22D3EE' },
      extra: { bg: '#3B2868', border: '#A78BFA' },
      self_study: { bg: '#1F2937', border: '#60A5FA' },
    },
    sampleCards: [
      {
        time: '19:00',
        title: 'Code & Đồ án',
        badge: 'Chính khóa',
        sticker: '💻',
        bg: '#0E445A',
        border: '#06B6D4',
        text: '#ECFEFF',
        badgeBg: '#0891B2',
        badgeText: '#ECFEFF',
      },
      {
        time: '20:45',
        title: 'Thuật toán nâng cao',
        badge: 'Học thêm',
        sticker: '🦉',
        bg: '#2E1F5E',
        border: '#8B5CF6',
        text: '#F5F3FF',
        badgeBg: '#7C3AED',
        badgeText: '#F5F3FF',
      },
      {
        time: '22:00',
        title: 'Debug & Refactor',
        badge: 'Tự học',
        sticker: '🎧',
        bg: '#1E293B',
        border: '#38BDF8',
        text: '#E2E8F0',
        badgeBg: '#334155',
        badgeText: '#BAE6FD',
        dashed: true,
      },
    ],
  },
  sakura: {
    id: 'sakura',
    name: 'Sakura Paper',
    tagline: 'Nhẹ nhàng · Sáng tạo',
    baseTheme: 'pastel',
    isDark: false,
    isFeatured: true,
    previewBg: '#FFF9FB',
    previewHeaderBg: '#FCE4EC',
    previewBorder: '#F8BBD0',
    previewText: '#6A1B3A',
    previewMuted: '#99536E',
    accentHex: '#EC407A',
    accentTextHex: '#FFFFFF',
    swatchHexes: ['#FCE4EC', '#F8BBD0', '#FF8A80', '#FFF9FB'],
    suggestedStickers: ['🌸', '📖', '☁️', '✏️', '🌷', '💌'],
    defaultCardStyle: 'sticky-note',
    backgroundImage: '/assets/aistudio/image_573e9cee.png',
    backgroundOpacity: 0.62,
    defaultColors: {
      official: 'pink',
      extra: 'peach',
      study_block: 'lavender',
    },
    legendSwatches: {
      official: { bg: '#FCE4EC', border: '#F48FB1' },
      extra: { bg: '#FFEBEE', border: '#FF8A80' },
      self_study: { bg: '#F6EAFE', border: '#CE93D8' },
    },
    sampleCards: [
      {
        time: '10:30',
        title: 'Văn 11 · Nghị luận',
        badge: 'Chính khóa',
        sticker: '🌸',
        bg: '#FCE4EC',
        border: '#F48FB1',
        text: '#6A1B3A',
        badgeBg: '#F8BBD0',
        badgeText: '#6A1B3A',
      },
      {
        time: '14:00',
        title: 'Mỹ thuật sáng tạo',
        badge: 'Học thêm',
        sticker: '🌷',
        bg: '#FFEAE6',
        border: '#FF8A80',
        text: '#7A271E',
        badgeBg: '#FFD0C7',
        badgeText: '#7A271E',
      },
      {
        time: '19:30',
        title: 'Đọc sách & phác thảo',
        badge: 'Tự học',
        sticker: '📖',
        bg: '#F8EFFC',
        border: '#CE93D8',
        text: '#512263',
        badgeBg: '#EBD3F5',
        badgeText: '#512263',
        dashed: true,
      },
    ],
  },
  solar: {
    id: 'solar',
    name: 'Solar Gold',
    tagline: 'Năng lượng · Mục tiêu',
    baseTheme: 'pastel',
    isDark: false,
    isFeatured: true,
    previewBg: '#FFFDE7',
    previewHeaderBg: '#FFF9C4',
    previewBorder: '#F6DC78',
    previewText: '#664102',
    previewMuted: '#8F6A14',
    accentHex: '#F57F17',
    accentTextHex: '#FFFFFF',
    swatchHexes: ['#FFF9C4', '#FBC02D', '#F57F17', '#FFFDE7'],
    suggestedStickers: ['☀️', '🏆', '🎯', '✏️', '⏰', '🎓'],
    defaultCardStyle: 'aura',
    backgroundImage: '/assets/aistudio/image_79829052.png',
    backgroundOpacity: 0.62,
    defaultColors: {
      official: 'butter',
      extra: 'peach',
      study_block: 'mint',
    },
    legendSwatches: {
      official: { bg: '#FFF9C4', border: '#FBC02D' },
      extra: { bg: '#FFE8CC', border: '#F57F17' },
      self_study: { bg: '#E8F7EE', border: '#81C784' },
    },
    sampleCards: [
      {
        time: '08:00',
        title: 'Ôn thi đại học',
        badge: 'Chính khóa',
        sticker: '🎓',
        bg: '#FFF9C4',
        border: '#FBC02D',
        text: '#5E3D03',
        badgeBg: '#FFEE93',
        badgeText: '#5E3D03',
      },
      {
        time: '14:00',
        title: 'Lý thuyết trọng tâm',
        badge: 'Tự học',
        sticker: '☀️',
        bg: '#FFEDD5',
        border: '#FB923C',
        text: '#7C2D12',
        badgeBg: '#FED7AA',
        badgeText: '#7C2D12',
        dashed: true,
      },
      {
        time: '16:30',
        title: 'Luyện đề bấm giờ',
        badge: 'Học thêm',
        sticker: '🎯',
        bg: '#FEF3C7',
        border: '#F59E0B',
        text: '#78350F',
        badgeBg: '#FDE68A',
        badgeText: '#78350F',
      },
    ],
  },
  ocean: {
    id: 'ocean',
    name: 'Ocean Blueprint',
    tagline: 'Logic · Khoa học',
    baseTheme: 'minimal',
    isDark: false,
    isFeatured: true,
    previewBg: '#E3F2FD',
    previewHeaderBg: '#BBDEFB',
    previewBorder: '#90CAF9',
    previewText: '#0D3B73',
    previewMuted: '#2C63A3',
    accentHex: '#1E88E5',
    accentTextHex: '#FFFFFF',
    swatchHexes: ['#BBDEFB', '#1E88E5', '#0D47A1', '#E3F2FD'],
    suggestedStickers: ['📏', '🧭', '🔭', '💡', '✈️', '📐'],
    defaultCardStyle: 'capsule',
    backgroundImage: '/assets/aistudio/image_79829052.png',
    backgroundOpacity: 0.62,
    defaultColors: {
      official: 'sky',
      extra: 'teal',
      study_block: 'lavender',
    },
    legendSwatches: {
      official: { bg: '#D6ECFE', border: '#42A5F5' },
      extra: { bg: '#D4F2F0', border: '#26A69A' },
      self_study: { bg: '#EAE4FC', border: '#7E57C2' },
    },
    sampleCards: [
      {
        time: '07:30',
        title: 'Toán 11 · Hình học',
        badge: 'Chính khóa',
        sticker: '📐',
        bg: '#D8EEFE',
        border: '#42A5F5',
        text: '#0D47A1',
        badgeBg: '#BBDEFB',
        badgeText: '#0D47A1',
      },
      {
        time: '15:45',
        title: 'Lý 11 · Quang học',
        badge: 'Học thêm',
        sticker: '🔭',
        bg: '#D6F5F3',
        border: '#26A69A',
        text: '#0E4E48',
        badgeBg: '#B2DFDB',
        badgeText: '#0E4E48',
      },
      {
        time: '19:00',
        title: 'Giải bài tập nâng cao',
        badge: 'Tự học',
        sticker: '💡',
        bg: '#EDE7F6',
        border: '#7E57C2',
        text: '#311B92',
        badgeBg: '#D1C4E9',
        badgeText: '#311B92',
        dashed: true,
      },
    ],
  },
  berry: {
    id: 'berry',
    name: 'Berry Desk',
    tagline: 'Cá tính · Thư giãn',
    baseTheme: 'pastel',
    isDark: false,
    isFeatured: true,
    previewBg: '#F9F2FA',
    previewHeaderBg: '#EEDAF2',
    previewBorder: '#E1BEE7',
    previewText: '#4A145D',
    previewMuted: '#7E4691',
    accentHex: '#8E24AA',
    accentTextHex: '#FFFFFF',
    swatchHexes: ['#E1BEE7', '#8E24AA', '#F3E5F5', '#D81B60'],
    suggestedStickers: ['🐱', '💬', '📼', '☕', '⭐', '📓'],
    defaultCardStyle: 'glass',
    backgroundImage: '/assets/aistudio/image_573e9cee.png',
    backgroundOpacity: 0.60,
    defaultColors: {
      official: 'lavender',
      extra: 'pink',
      study_block: 'peach',
    },
    legendSwatches: {
      official: { bg: '#F3E5F5', border: '#BA68C8' },
      extra: { bg: '#FCE4EC', border: '#D81B60' },
      self_study: { bg: '#FFF0E6', border: '#E89B74' },
    },
    sampleCards: [
      {
        time: '17:30',
        title: 'IELTS Speaking 1-1',
        badge: 'Học thêm',
        sticker: '🐱',
        bg: '#F3E5F5',
        border: '#BA68C8',
        text: '#4A148C',
        badgeBg: '#E1BEE7',
        badgeText: '#4A148C',
      },
      {
        time: '19:15',
        title: 'Thảo luận nhóm',
        badge: 'Chính khóa',
        sticker: '💬',
        bg: '#FCE4EC',
        border: '#EC407A',
        text: '#880E4F',
        badgeBg: '#F8BBD0',
        badgeText: '#880E4F',
      },
      {
        time: '20:45',
        title: 'Nghe Podcast tiếng Anh',
        badge: 'Tự học',
        sticker: '📼',
        bg: '#FFF0E6',
        border: '#E89B74',
        text: '#6E2D12',
        badgeBg: '#FBD9C6',
        badgeText: '#6E2D12',
        dashed: true,
      },
    ],
  },
  // Legacy 4 presets kept for full backward compatibility with saved preferences
  // --- 4 Fandom & Adventure Presets ---
  'grand-line': {
    id: 'grand-line',
    name: 'Đại Hành Trình',
    tagline: 'Hải đồ cổ điển · Phiêu lưu biển cả',
    group: 'fandom',
    baseTheme: 'pastel',
    isDark: false,
    previewBg: '#F8F4EB',
    previewHeaderBg: '#EFE7D6',
    previewBorder: '#D4C5A3',
    previewText: '#1D3557',
    previewMuted: '#536A84',
    accentHex: '#1D3557',
    accentTextHex: '#F8F4EB',
    swatchHexes: ['#1D3557', '#E9C46A', '#457B9D', '#F8F4EB'],
    suggestedStickers: ['🧭', '⚓', '🌊', '🗺️'],
    defaultCardStyle: 'ticket',
    backgroundImage: '/assets/aistudio/image_fb4b22c5.png',
    backgroundOpacity: 0.56,
    patternStyle: 'nautical',
    defaultColors: {
      official: 'blue',
      extra: 'amber',
      study_block: 'sky',
    },
    legendSwatches: {
      official: { bg: '#1D3557', border: '#122238' },
      extra: { bg: '#E9C46A', border: '#C9A23F' },
      self_study: { bg: '#D6E7F2', border: '#457B9D' },
    },
    sampleCards: [
      {
        time: '08:00',
        title: 'Toán 11 - Thầy Minh',
        badge: 'Chính khóa',
        sticker: '⚓',
        bg: '#1D3557',
        border: '#102035',
        text: '#F8F4EB',
        badgeBg: '#457B9D',
        badgeText: '#FFFFFF',
      },
      {
        time: '10:30',
        title: 'IELTS Speaking 1-1',
        badge: 'Học thêm',
        sticker: '🧭',
        bg: '#E9C46A',
        border: '#C8A03B',
        text: '#2B210B',
        badgeBg: '#D4AE4F',
        badgeText: '#1F1706',
      },
      {
        time: '14:00',
        title: 'Giải đề Tích phân',
        badge: 'Tự học',
        sticker: '🗺️',
        bg: '#EFE7D6',
        border: '#B8A57E',
        text: '#3A2E1A',
        badgeBg: '#E2D4B7',
        badgeText: '#3A2E1A',
        dashed: true,
      },
    ],
  },
  'crimson-web': {
    id: 'crimson-web',
    name: 'Tơ Nhện Đỏ',
    tagline: 'Anh hùng thành phố · Viền lưới mảnh',
    group: 'fandom',
    baseTheme: 'focus',
    isDark: true,
    previewBg: '#0F172A',
    previewHeaderBg: '#162036',
    previewBorder: '#334155',
    previewText: '#F1F5F9',
    previewMuted: '#94A3B8',
    accentHex: '#06B6D4',
    accentTextHex: '#042F2E',
    swatchHexes: ['#891C1C', '#0F172A', '#06B6D4', '#1E293B'],
    suggestedStickers: ['🕸️', '⚡', '🏙️', '🎯'],
    defaultCardStyle: 'neon-dark',
    backgroundImage: '/assets/aistudio/image_4f05357c.png',
    backgroundOpacity: 0.58,
    patternStyle: 'spiderweb',
    defaultColors: {
      official: 'pink',
      extra: 'slate',
      study_block: 'teal',
    },
    legendSwatches: {
      official: { bg: '#891C1C', border: '#EF4444' },
      extra: { bg: '#1E293B', border: '#06B6D4' },
      self_study: { bg: '#164E63', border: '#22D3EE' },
    },
    sampleCards: [
      {
        time: '08:00',
        title: 'Toán 11 - Thầy Minh',
        badge: 'Chính khóa',
        sticker: '🕸️',
        bg: '#891C1C',
        border: '#DC2626',
        text: '#FEF2F2',
        badgeBg: '#991B1B',
        badgeText: '#FECACA',
      },
      {
        time: '10:30',
        title: 'IELTS Speaking 1-1',
        badge: 'Học thêm',
        sticker: '🏙️',
        bg: '#1E293B',
        border: '#06B6D4',
        text: '#ECFEFF',
        badgeBg: '#0E7490',
        badgeText: '#ECFEFF',
      },
      {
        time: '14:00',
        title: 'Giải đề Tích phân',
        badge: 'Tự học',
        sticker: '🎯',
        bg: '#0E4E64',
        border: '#22D3EE',
        text: '#ECFEFF',
        badgeBg: '#0891B2',
        badgeText: '#ECFEFF',
        dashed: true,
      },
    ],
  },
  'stark-titan': {
    id: 'stark-titan',
    name: 'Giáp Titan',
    tagline: 'Cơ khí tương lai · Năng lượng hồ quang',
    group: 'fandom',
    baseTheme: 'minimal',
    isDark: false,
    previewBg: '#E2E8F0',
    previewHeaderBg: '#CBD5E1',
    previewBorder: '#94A3B8',
    previewText: '#0F172A',
    previewMuted: '#475569',
    accentHex: '#991B1B',
    accentTextHex: '#FFFFFF',
    swatchHexes: ['#991B1B', '#22D3EE', '#D97706', '#111827'],
    suggestedStickers: ['🛡️', '⚙️', '🔋', '🚀'],
    defaultCardStyle: 'minimal-border',
    backgroundImage: '/assets/aistudio/image_5bfc0f99.png',
    backgroundOpacity: 0.24,
    patternStyle: 'cyber',
    defaultColors: {
      official: 'slate',
      extra: 'peach',
      study_block: 'teal',
    },
    legendSwatches: {
      official: { bg: '#111827', border: '#22D3EE' },
      extra: { bg: '#991B1B', border: '#D97706' },
      self_study: { bg: '#CFFAFE', border: '#06B6D4' },
    },
    sampleCards: [
      {
        time: '08:00',
        title: 'Toán 11 - Thầy Minh',
        badge: 'Chính khóa',
        sticker: '🛡️',
        bg: '#1E293B',
        border: '#22D3EE',
        text: '#F8FAFC',
        badgeBg: '#0E7490',
        badgeText: '#ECFEFF',
      },
      {
        time: '10:30',
        title: 'IELTS Speaking 1-1',
        badge: 'Học thêm',
        sticker: '⚙️',
        bg: '#991B1B',
        border: '#D97706',
        text: '#FEF2F2',
        badgeBg: '#B45309',
        badgeText: '#FEF3C7',
      },
      {
        time: '14:00',
        title: 'Giải đề Tích phân',
        badge: 'Tự học',
        sticker: '🔋',
        bg: '#E0F2FE',
        border: '#0284C7',
        text: '#0C4A6E',
        badgeBg: '#BAE6FD',
        badgeText: '#0C4A6E',
        dashed: true,
      },
    ],
  },
  'cozy-chibi': {
    id: 'cozy-chibi',
    name: 'Cozy Chibi',
    tagline: 'Anime ấm áp · Pastel ngọt ngào',
    group: 'fandom',
    baseTheme: 'pastel',
    isDark: false,
    previewBg: '#FFFBF0',
    previewHeaderBg: '#FCEEF5',
    previewBorder: '#F3D1E0',
    previewText: '#4A2C40',
    previewMuted: '#88657A',
    accentHex: '#EC4899',
    accentTextHex: '#FFFFFF',
    swatchHexes: ['#EDE7F6', '#FCE4EC', '#FEF3C7', '#FFFBF0'],
    suggestedStickers: ['🌸', '🐰', '🍡', '✨'],
    defaultCardStyle: 'sticky-note',
    backgroundImage: '/assets/aistudio/image_bdd22d79.png',
    backgroundOpacity: 0.48,
    defaultColors: {
      official: 'lavender',
      extra: 'pink',
      study_block: 'butter',
    },
    legendSwatches: {
      official: { bg: '#EDE7F6', border: '#B39DDB' },
      extra: { bg: '#FCE4EC', border: '#F48FB1' },
      self_study: { bg: '#FEF3C7', border: '#FCD34D' },
    },
    sampleCards: [
      {
        time: '08:00',
        title: 'Toán 11 - Thầy Minh',
        badge: 'Chính khóa',
        sticker: '🌸',
        bg: '#EDE7F6',
        border: '#C4B5FD',
        text: '#3B2667',
        badgeBg: '#DDD6FE',
        badgeText: '#3B2667',
      },
      {
        time: '10:30',
        title: 'IELTS Speaking 1-1',
        badge: 'Học thêm',
        sticker: '🍡',
        bg: '#FCE4EC',
        border: '#F9A8D4',
        text: '#701A45',
        badgeBg: '#FBCFE8',
        badgeText: '#701A45',
      },
      {
        time: '14:00',
        title: 'Giải đề Tích phân',
        badge: 'Tự học',
        sticker: '🐰',
        bg: '#FEF3C7',
        border: '#F59E0B',
        text: '#713F12',
        badgeBg: '#FDE68A',
        badgeText: '#713F12',
        dashed: true,
      },
    ],
  },

  // --- 4 Anime & Cartoon Presets ---
  'spirit-ninja': {
    id: 'spirit-ninja',
    name: 'Nhẫn Giả Lá',
    tagline: 'Hăng hái · Kiên trì · Giấy cuộn mờ',
    group: 'anime',
    baseTheme: 'pastel',
    isDark: false,
    previewBg: '#F3F8F1',
    previewHeaderBg: '#E1F0DC',
    previewBorder: '#B7D4AE',
    previewText: '#1B3A1E',
    previewMuted: '#4C6F50',
    accentHex: '#EF6C00',
    accentTextHex: '#FFFFFF',
    swatchHexes: ['#2E7D32', '#EF6C00', '#F5EEDC', '#1E3A5F'],
    suggestedStickers: ['🍃', '🔥', '📜', '⚡'],
    defaultCardStyle: 'classic',
    patternStyle: 'scroll',
    defaultColors: {
      official: 'mint',
      extra: 'peach',
      study_block: 'butter',
    },
    legendSwatches: {
      official: { bg: '#2E7D32', border: '#1B5E20' },
      extra: { bg: '#EF6C00', border: '#E65100' },
      self_study: { bg: '#F5EEDC', border: '#C9A86A' },
    },
    sampleCards: [
      {
        time: '08:00',
        title: 'Toán 11 - Thầy Minh',
        badge: 'Chính khóa',
        sticker: '🍃',
        bg: '#2E7D32',
        border: '#1B5E20',
        text: '#FFFFFF',
        badgeBg: '#EF6C00',
        badgeText: '#FFFFFF',
      },
      {
        time: '10:30',
        title: 'IELTS Speaking 1-1',
        badge: 'Học thêm',
        sticker: '🔥',
        bg: '#EF6C00',
        border: '#C65100',
        text: '#FFFFFF',
        badgeBg: '#1E3A5F',
        badgeText: '#FFFFFF',
      },
      {
        time: '14:00',
        title: 'Giải đề Tích phân',
        badge: 'Tự học',
        sticker: '📜',
        bg: '#F8EFE0',
        border: '#D4A86A',
        text: '#4E3418',
        badgeBg: '#EAD9BE',
        badgeText: '#4E3418',
        dashed: true,
      },
    ],
  },
  'sky-castle': {
    id: 'sky-castle',
    name: 'Lâu Đài Trên Không',
    tagline: 'Bay bổng · Trắng mây · Viền vàng đồng',
    group: 'anime',
    baseTheme: 'focus',
    isDark: false,
    previewBg: '#EAF5FE',
    previewHeaderBg: '#D8ECFC',
    previewBorder: '#C7A955',
    previewText: '#0F365E',
    previewMuted: '#426B94',
    accentHex: '#1976D2',
    accentTextHex: '#FFFFFF',
    swatchHexes: ['#1976D2', '#FFFFFF', '#D4A017', '#DCEEFF'],
    suggestedStickers: ['☁️', '🧭', '⚙️', '🏰'],
    defaultCardStyle: 'glass',
    patternStyle: 'clouds',
    defaultColors: {
      official: 'sky',
      extra: 'slate',
      study_block: 'butter',
    },
    legendSwatches: {
      official: { bg: '#1976D2', border: '#D4A017' },
      extra: { bg: '#FFFFFF', border: '#B8CADE' },
      self_study: { bg: '#E3F2FD', border: '#90CAF9' },
    },
    sampleCards: [
      {
        time: '08:00',
        title: 'Toán 11 - Thầy Minh',
        badge: 'Chính khóa',
        sticker: '🏰',
        bg: '#1976D2',
        border: '#D4A017',
        text: '#FFFFFF',
        badgeBg: '#D4A017',
        badgeText: '#1F1600',
      },
      {
        time: '10:30',
        title: 'IELTS Speaking 1-1',
        badge: 'Học thêm',
        sticker: '⚙️',
        bg: '#FFFFFF',
        border: '#C7A955',
        text: '#163A5F',
        badgeBg: '#E6D39A',
        badgeText: '#3A2C00',
      },
      {
        time: '14:00',
        title: 'Giải đề Tích phân',
        badge: 'Tự học',
        sticker: '☁️',
        bg: '#E3F2FD',
        border: '#7CB3E8',
        text: '#123A63',
        badgeBg: '#CBE6FB',
        badgeText: '#123A63',
        dashed: true,
      },
    ],
  },
  'cyber-mecha': {
    id: 'cyber-mecha',
    name: 'Chiến Giáp Cyber',
    tagline: 'Than chì · Xanh điện · Tím neon',
    group: 'anime',
    baseTheme: 'focus',
    isDark: true,
    previewBg: '#0E131F',
    previewHeaderBg: '#171E2E',
    previewBorder: '#2D3A54',
    previewText: '#F0F9FF',
    previewMuted: '#94A3B8',
    accentHex: '#06B6D4',
    accentTextHex: '#042F2E',
    swatchHexes: ['#06B6D4', '#0F172A', '#A855F7', '#FACC15'],
    suggestedStickers: ['🤖', '🚀', '🔋', '✨'],
    defaultCardStyle: 'neon-dark',
    patternStyle: 'cyber',
    defaultColors: {
      official: 'teal',
      extra: 'lavender',
      study_block: 'sky',
    },
    legendSwatches: {
      official: { bg: '#0E4E65', border: '#06B6D4' },
      extra: { bg: '#3B1F68', border: '#A855F7' },
      self_study: { bg: '#1E293B', border: '#FACC15' },
    },
    sampleCards: [
      {
        time: '08:00',
        title: 'Toán 11 - Thầy Minh',
        badge: 'Chính khóa',
        sticker: '🤖',
        bg: '#132033',
        border: '#06B6D4',
        text: '#ECFEFF',
        badgeBg: '#0891B2',
        badgeText: '#ECFEFF',
      },
      {
        time: '10:30',
        title: 'IELTS Speaking 1-1',
        badge: 'Học thêm',
        sticker: '🚀',
        bg: '#0891B2',
        border: '#22D3EE',
        text: '#FFFFFF',
        badgeBg: '#0F172A',
        badgeText: '#67E8F9',
      },
      {
        time: '14:00',
        title: 'Giải đề Tích phân',
        badge: 'Tự học',
        sticker: '🔋',
        bg: '#2E1850',
        border: '#A855F7',
        text: '#FAF5FF',
        badgeBg: '#7E22CE',
        badgeText: '#F3E8FF',
        dashed: true,
      },
    ],
  },
  'forest-cozy': {
    id: 'forest-cozy',
    name: 'Khu Vườn Thân Thiện',
    tagline: 'Xanh rêu · Kem sương · Nâu hạt dẻ',
    group: 'anime',
    baseTheme: 'pastel',
    isDark: false,
    previewBg: '#F4F7F0',
    previewHeaderBg: '#E6EFE0',
    previewBorder: '#BDD0B4',
    previewText: '#263D29',
    previewMuted: '#5C725D',
    accentHex: '#3A7D44',
    accentTextHex: '#FFFFFF',
    swatchHexes: ['#3A7D44', '#F4F7F0', '#8D6E63', '#D9EAD3'],
    suggestedStickers: ['🌲', '🌰', '☔', '🌱'],
    defaultCardStyle: 'classic',
    patternStyle: 'forest',
    defaultColors: {
      official: 'mint',
      extra: 'peach',
      study_block: 'teal',
    },
    legendSwatches: {
      official: { bg: '#3A7D44', border: '#2A5C32' },
      extra: { bg: '#EFEBE9', border: '#8D6E63' },
      self_study: { bg: '#E4F0EB', border: '#81A89A' },
    },
    sampleCards: [
      {
        time: '08:00',
        title: 'Toán 11 - Thầy Minh',
        badge: 'Chính khóa',
        sticker: '🌲',
        bg: '#3A7D44',
        border: '#2B5F33',
        text: '#FFFFFF',
        badgeBg: '#27592F',
        badgeText: '#E2F5E4',
      },
      {
        time: '10:30',
        title: 'IELTS Speaking 1-1',
        badge: 'Học thêm',
        sticker: '🌰',
        bg: '#EFEBE6',
        border: '#A1887F',
        text: '#4E342E',
        badgeBg: '#D7CCC8',
        badgeText: '#3E2723',
      },
      {
        time: '14:00',
        title: 'Giải đề Tích phân',
        badge: 'Tự học',
        sticker: '☔',
        bg: '#E8F3F0',
        border: '#7FB0A3',
        text: '#244A40',
        badgeBg: '#CCE5DD',
        badgeText: '#244A40',
        dashed: true,
      },
    ],
  },

  // --- 4 Cute Mascot Presets ---
  'mochi-cat': {
    id: 'mochi-cat',
    name: 'Tiệm Bánh Mèo Mochi',
    tagline: 'Ấm áp · Ngọt ngào · Mochi Cat',
    group: 'mascot',
    baseTheme: 'pastel',
    isDark: false,
    previewBg: '#FFF8EB',
    previewHeaderBg: '#F9EBD4',
    previewBorder: '#E7CFAF',
    previewText: '#4F3224',
    previewMuted: '#8B6854',
    accentHex: '#D97762',
    accentTextHex: '#FFFFFF',
    swatchHexes: ['#FFF8EB', '#FBF7EE', '#D97762', '#E6A23C'],
    suggestedStickers: ['🐱', '🥐', '🧁', '✨'],
    defaultCardStyle: 'sticky-note',
    backgroundImage: '/assets/aistudio/image_20ae27ab.png',
    backgroundOpacity: 0.58,
    defaultColors: {
      official: 'butter',
      extra: 'peach',
      study_block: 'slate',
    },
    legendSwatches: {
      official: { bg: '#FBF7EE', border: '#E6A23C' },
      extra: { bg: '#D97762', border: '#B85A45' },
      self_study: { bg: '#FFF3E0', border: '#E5B278' },
    },
    sampleCards: [
      {
        time: '08:00',
        title: 'Toán 11 - Thầy Minh',
        badge: 'Chính khóa',
        sticker: '🐱',
        bg: '#FBF7EE',
        border: '#E6A23C',
        text: '#4F3224',
        badgeBg: '#F6E2BE',
        badgeText: '#5C3A16',
      },
      {
        time: '10:30',
        title: 'IELTS Speaking 1-1',
        badge: 'Học thêm',
        sticker: '🥐',
        bg: '#D97762',
        border: '#B85A45',
        text: '#FFFFFF',
        badgeBg: '#B85A45',
        badgeText: '#FFF8EB',
      },
      {
        time: '14:00',
        title: 'Giải đề Tích phân',
        badge: 'Tự học',
        sticker: '🧁',
        bg: '#FFF4E0',
        border: '#E0B27C',
        text: '#5A3A1E',
        badgeBg: '#F6E0BD',
        badgeText: '#5A3A1E',
        dashed: true,
      },
    ],
  },
  'cloud-shiba': {
    id: 'cloud-shiba',
    name: 'Cloud Shiba',
    tagline: 'Bình yên · Tươi vui · Mây trời',
    group: 'mascot',
    baseTheme: 'pastel',
    isDark: false,
    previewBg: '#E0F2FE',
    previewHeaderBg: '#CBE8FD',
    previewBorder: '#93C5FD',
    previewText: '#1E3A5F',
    previewMuted: '#4A6FA5',
    accentHex: '#0284C7',
    accentTextHex: '#FFFFFF',
    swatchHexes: ['#E0F2FE', '#FFFFFF', '#FDE8E8', '#FFD8A8'],
    suggestedStickers: ['🐶', '☁️', '🎧', '🦴'],
    defaultCardStyle: 'aura',
    backgroundImage: '/assets/aistudio/image_94457d16.png',
    backgroundOpacity: 0.58,
    defaultColors: {
      official: 'sky',
      extra: 'peach',
      study_block: 'pink',
    },
    legendSwatches: {
      official: { bg: '#FFFFFF', border: '#93C5FD' },
      extra: { bg: '#FFD8A8', border: '#FDBA74' },
      self_study: { bg: '#FDE8E8', border: '#FCA5A5' },
    },
    sampleCards: [
      {
        time: '08:00',
        title: 'Toán 11 - Thầy Minh',
        badge: 'Chính khóa',
        sticker: '🐶',
        bg: '#FFFFFF',
        border: '#93C5FD',
        text: '#1E3A5F',
        badgeBg: '#DBEAFE',
        badgeText: '#1D4ED8',
      },
      {
        time: '10:30',
        title: 'IELTS Speaking 1-1',
        badge: 'Học thêm',
        sticker: '🎧',
        bg: '#FFD8A8',
        border: '#F59E0B',
        text: '#5C3106',
        badgeBg: '#FDBA74',
        badgeText: '#4A2604',
      },
      {
        time: '14:00',
        title: 'Giải đề Tích phân',
        badge: 'Tự học',
        sticker: '☁️',
        bg: '#FDE8E8',
        border: '#F8A5A5',
        text: '#6B2228',
        badgeBg: '#FECACA',
        badgeText: '#6B2228',
        dashed: true,
      },
    ],
  },
  'red-panda': {
    id: 'red-panda',
    name: 'Bàn Học Gấu Trúc Đỏ',
    tagline: 'Mộc mạc · Tập trung · Red Panda',
    group: 'mascot',
    baseTheme: 'pastel',
    isDark: false,
    previewBg: '#FCF9F2',
    previewHeaderBg: '#F2EADE',
    previewBorder: '#DECBB5',
    previewText: '#3A281E',
    previewMuted: '#755B4A',
    accentHex: '#E05A47',
    accentTextHex: '#FFFFFF',
    swatchHexes: ['#E05A47', '#D2E3C8', '#4E7D52', '#FCF9F2'],
    suggestedStickers: ['🦊', '🍵', '🌰', '📖'],
    defaultCardStyle: 'classic',
    backgroundImage: '/assets/aistudio/image_43e6528a.png',
    backgroundOpacity: 0.58,
    defaultColors: {
      official: 'peach',
      extra: 'mint',
      study_block: 'butter',
    },
    legendSwatches: {
      official: { bg: '#E05A47', border: '#B94030' },
      extra: { bg: '#D2E3C8', border: '#4E7D52' },
      self_study: { bg: '#F7EFE1', border: '#C9AD82' },
    },
    sampleCards: [
      {
        time: '08:00',
        title: 'Toán 11 - Thầy Minh',
        badge: 'Chính khóa',
        sticker: '🦊',
        bg: '#E05A47',
        border: '#B94030',
        text: '#FFFFFF',
        badgeBg: '#A63324',
        badgeText: '#FFF3F0',
      },
      {
        time: '10:30',
        title: 'IELTS Speaking 1-1',
        badge: 'Học thêm',
        sticker: '🍵',
        bg: '#D2E3C8',
        border: '#4E7D52',
        text: '#234227',
        badgeBg: '#B8D4A9',
        badgeText: '#1F3A22',
      },
      {
        time: '14:00',
        title: 'Giải đề Tích phân',
        badge: 'Tự học',
        sticker: '📖',
        bg: '#F8F0E3',
        border: '#CBB187',
        text: '#4A3621',
        badgeBg: '#EBDCC5',
        badgeText: '#4A3621',
        dashed: true,
      },
    ],
  },
  'star-penguin': {
    id: 'star-penguin',
    name: 'Thư Viện Chim Cánh Cụt',
    tagline: 'Tĩnh lặng · Sáng tạo · Ngắm sao',
    group: 'mascot',
    baseTheme: 'focus',
    isDark: false,
    previewBg: '#E0F7FA',
    previewHeaderBg: '#CEEAF0',
    previewBorder: '#9EC5CE',
    previewText: '#1A237E',
    previewMuted: '#455A8A',
    accentHex: '#1A237E',
    accentTextHex: '#FFFFFF',
    swatchHexes: ['#E0F7FA', '#E8EAF6', '#FFF59D', '#1A237E'],
    suggestedStickers: ['🐧', '📚', '🔭', '⭐'],
    defaultCardStyle: 'capsule',
    backgroundImage: '/assets/aistudio/image_ab74b690.png',
    backgroundOpacity: 0.58,
    defaultColors: {
      official: 'lavender',
      extra: 'butter',
      study_block: 'sky',
    },
    legendSwatches: {
      official: { bg: '#E8EAF6', border: '#9FA8DA' },
      extra: { bg: '#FFF59D', border: '#E6CA3C' },
      self_study: { bg: '#E0F7FA', border: '#80DEEA' },
    },
    sampleCards: [
      {
        time: '08:00',
        title: 'Toán 11 - Thầy Minh',
        badge: 'Chính khóa',
        sticker: '🐧',
        bg: '#E8EAF6',
        border: '#9FA8DA',
        text: '#1A237E',
        badgeBg: '#C5CAE9',
        badgeText: '#1A237E',
      },
      {
        time: '10:30',
        title: 'IELTS Speaking 1-1',
        badge: 'Học thêm',
        sticker: '📚',
        bg: '#FFF59D',
        border: '#DEC038',
        text: '#4A3B00',
        badgeBg: '#FFEE58',
        badgeText: '#3E3200',
      },
      {
        time: '14:00',
        title: 'Giải đề Tích phân',
        badge: 'Tự học',
        sticker: '🔭',
        bg: '#E1F5FE',
        border: '#81D4FA',
        text: '#0D47A1',
        badgeBg: '#B3E5FC',
        badgeText: '#0D47A1',
        dashed: true,
      },
    ],
  },

  // --- 4 Classic Presets ---
  cafe: {
    id: 'cafe',
    name: 'Cà phê & Thư viện',
    tagline: 'Kem ấm · Nâu nhạt · Xanh xô thơm',
    group: 'classic',
    baseTheme: 'pastel',
    isDark: false,
    previewBg: '#FAF5EC',
    previewHeaderBg: '#EBDCCB',
    previewBorder: '#DEC8B1',
    previewText: '#3E2E22',
    previewMuted: '#7A6352',
    accentHex: '#8B5E3C',
    backgroundImage: '/assets/aistudio/image_ba81d839.png',
    backgroundOpacity: 0.58,
    accentTextHex: '#FFFFFF',
    swatchHexes: ['#FAF5EC', '#D6E2D1', '#ECC9AE', '#8B5E3C'],
    suggestedStickers: ['☕', '📓', '💡', '✍️'],
    defaultColors: {
      official: 'mint',
      extra: 'peach',
      study_block: 'butter',
    },
    legendSwatches: {
      official: { bg: '#D6E4D1', border: '#95B48B' },
      extra: { bg: '#F1D2B8', border: '#D49E72' },
      self_study: { bg: '#EFE3CF', border: '#C9AE84' },
    },
    sampleCards: [
      {
        time: '08:00',
        title: 'Toán 11 - Ôn thi',
        badge: 'Chính khóa',
        sticker: '☕',
        bg: '#DCE7D7',
        border: '#9CB893',
        text: '#2E4029',
        badgeBg: '#C6D8BE',
        badgeText: '#2A3D24',
      },
      {
        time: '10:30',
        title: 'IELTS Speaking 1-1',
        badge: 'Học thêm',
        sticker: '📓',
        bg: '#F3D6BE',
        border: '#D5A279',
        text: '#5A341A',
        badgeBg: '#E8C2A2',
        badgeText: '#5A341A',
      },
      {
        time: '14:00',
        title: 'Tự học: Giải đề',
        badge: 'Tự học',
        sticker: '✍️',
        bg: '#F1E5D3',
        border: '#C4A57B',
        text: '#523B24',
        badgeBg: '#E5D3B8',
        badgeText: '#523B24',
        dashed: true,
      },
    ],
  },
  stem: {
    id: 'stem',
    name: 'Bầu trời STEM',
    tagline: 'Xanh da trời · Trắng · Vàng nhạt',
    group: 'classic',
    baseTheme: 'minimal',
    isDark: false,
    previewBg: '#F4F9FE',
    previewHeaderBg: '#CFE6FC',
    previewBorder: '#BDD7F0',
    previewText: '#153457',
    previewMuted: '#4A6E94',
    accentHex: '#2563EB',
    backgroundImage: '/assets/aistudio/image_961d4ad0.png',
    backgroundOpacity: 0.56,
    accentTextHex: '#FFFFFF',
    swatchHexes: ['#DCEEFD', '#FFFFFF', '#E6E4FA', '#FCE8A6'],
    suggestedStickers: ['📐', '🧭', '📈', '⚡'],
    defaultColors: {
      official: 'sky',
      extra: 'lavender',
      study_block: 'butter',
    },
    legendSwatches: {
      official: { bg: '#CBE4FC', border: '#7CB3EE' },
      extra: { bg: '#E3DFFB', border: '#A89CEB' },
      self_study: { bg: '#FEF0B8', border: '#E4BF4D' },
    },
    sampleCards: [
      {
        time: '08:00',
        title: 'Toán 11 - Hình học',
        badge: 'Chính khóa',
        sticker: '📐',
        bg: '#D4E9FD',
        border: '#81B7EE',
        text: '#133A66',
        badgeBg: '#B7DAFB',
        badgeText: '#123862',
      },
      {
        time: '10:15',
        title: 'Lý 11 - Quang học',
        badge: 'Học thêm',
        sticker: '📈',
        bg: '#E8E4FC',
        border: '#B1A6EA',
        text: '#392A76',
        badgeBg: '#D8D1FA',
        badgeText: '#392A76',
      },
      {
        time: '13:30',
        title: 'Lý thuyết STEM',
        badge: 'Tự học',
        sticker: '⚡',
        bg: '#FFF2C0',
        border: '#E2BD4B',
        text: '#5D4408',
        badgeBg: '#FDE797',
        badgeText: '#5D4408',
        dashed: true,
      },
    ],
  },
  garden: {
    id: 'garden',
    name: 'Vườn Pastel',
    tagline: 'Bạc hà · Hồng phấn · Vàng bơ',
    group: 'classic',
    baseTheme: 'pastel',
    isDark: false,
    previewBg: '#F4FBF5',
    previewHeaderBg: '#E4F5E8',
    previewBorder: '#CDE7D2',
    previewText: '#1F4229',
    previewMuted: '#507259',
    accentHex: '#2E8B57',
    backgroundImage: '/assets/aistudio/image_24d25e8f.png',
    backgroundOpacity: 0.56,
    accentTextHex: '#FFFFFF',
    swatchHexes: ['#D4EDDA', '#FCE4EC', '#FFF3CD', '#E8F5E9'],
    suggestedStickers: ['🌱', '🪴', '☀️', '🌸'],
    defaultColors: {
      official: 'mint',
      extra: 'pink',
      study_block: 'butter',
    },
    legendSwatches: {
      official: { bg: '#D4EDDA', border: '#87CE99' },
      extra: { bg: '#FCE4EC', border: '#EC9CB7' },
      self_study: { bg: '#FFF3CD', border: '#E4C35E' },
    },
    sampleCards: [
      {
        time: '08:00',
        title: 'Toán 11 - Thầy Minh',
        badge: 'Chính khóa',
        sticker: '🌱',
        bg: '#DDF2E2',
        border: '#8BD09B',
        text: '#1D4B2B',
        badgeBg: '#C4E7CD',
        badgeText: '#1A4527',
      },
      {
        time: '10:30',
        title: 'IELTS Speaking 1-1',
        badge: 'Học thêm',
        sticker: '🌸',
        bg: '#FDE6EE',
        border: '#ECA0BB',
        text: '#6F2243',
        badgeBg: '#F8CEDE',
        badgeText: '#6F2243',
      },
      {
        time: '14:00',
        title: 'Giải đề Tích phân',
        badge: 'Tự học',
        sticker: '☀️',
        bg: '#FFF4CE',
        border: '#E4C158',
        text: '#604608',
        badgeBg: '#FDE7A2',
        badgeText: '#604608',
        dashed: true,
      },
    ],
  },
  night_owl: {
    id: 'night_owl',
    name: 'Cú Đêm Tập Trung',
    tagline: 'Xanh than · Tím nhạt · Ngọc lam',
    group: 'classic',
    baseTheme: 'focus',
    isDark: true,
    previewBg: '#161433',
    previewHeaderBg: '#211E49',
    previewBorder: '#3B3675',
    previewText: '#EEF0FF',
    previewMuted: '#ABA9D6',
    accentHex: '#06B6D4',
    backgroundImage: '/assets/aistudio/image_6eab4ecf.png',
    backgroundOpacity: 0.58,
    accentTextHex: '#071B24',
    swatchHexes: ['#1E1B4B', '#06B6D4', '#A855F7', '#312E81'],
    suggestedStickers: ['🎧', '⌨️', '🦉', '🔋'],
    defaultCardStyle: 'neon-dark',
    defaultColors: {
      official: 'lavender',
      extra: 'teal',
      study_block: 'slate',
    },
    legendSwatches: {
      official: { bg: '#312E81', border: '#818CF8' },
      extra: { bg: '#0E4E64', border: '#22D3EE' },
      self_study: { bg: '#3B2868', border: '#C084FC' },
    },
    sampleCards: [
      {
        time: '08:00',
        title: 'Toán 11 - Thầy Minh',
        badge: 'Chính khóa',
        sticker: '🦉',
        bg: '#2E2B69',
        border: '#818CF8',
        text: '#F5F3FF',
        badgeBg: '#4338CA',
        badgeText: '#E0E7FF',
      },
      {
        time: '10:30',
        title: 'IELTS Speaking 1-1',
        badge: 'Học thêm',
        sticker: '⌨️',
        bg: '#0E556B',
        border: '#22D3EE',
        text: '#ECFEFF',
        badgeBg: '#0891B2',
        badgeText: '#ECFEFF',
      },
      {
        time: '14:00',
        title: 'Giải đề Tích phân',
        badge: 'Tự học',
        sticker: '🎧',
        bg: '#3B256B',
        border: '#C084FC',
        text: '#FAF5FF',
        badgeBg: '#7E22CE',
        badgeText: '#F3E8FF',
        dashed: true,
      },
    ],
  },
};

export const DEFAULT_GLASS_ENABLED = true;
export const DEFAULT_GLASS_OPACITY = 48;
export const MIN_GLASS_OPACITY = 0;
export const MAX_GLASS_OPACITY = 95;

export function clampGlassOpacity(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_GLASS_OPACITY;
  return Math.min(MAX_GLASS_OPACITY, Math.max(MIN_GLASS_OPACITY, Math.round(value)));
}

export function getGlassPresetKey(presetId: ThemePresetId | null | undefined, baseTheme?: AppTheme): string {
  return presetId ? `preset:${presetId}` : `theme:${baseTheme ?? 'pastel'}`;
}

export function resolveGlassConfig(
  prefs: ThemePreferences,
  presetId: ThemePresetId | null | undefined,
  baseTheme?: AppTheme
): GlassConfig {
  const key = getGlassPresetKey(presetId, baseTheme);
  const perPreset = prefs.glassByPreset?.[key];
  if (perPreset && typeof perPreset === 'object') {
    return {
      enabled: typeof perPreset.enabled === 'boolean' ? perPreset.enabled : DEFAULT_GLASS_ENABLED,
      opacity: clampGlassOpacity(Number(perPreset.opacity)),
    };
  }
  return {
    enabled: typeof prefs.glassEnabled === 'boolean' ? prefs.glassEnabled : DEFAULT_GLASS_ENABLED,
    opacity: clampGlassOpacity(
      typeof prefs.glassOpacity === 'number' ? prefs.glassOpacity : DEFAULT_GLASS_OPACITY
    ),
  };
}

export const DEFAULT_THEME_PREFS: ThemePreferences = {
  presetId: 'matcha',
  cardStyle: 'classic',
  showPresetBackground: true,
  glassEnabled: DEFAULT_GLASS_ENABLED,
  glassOpacity: DEFAULT_GLASS_OPACITY,
  glassByPreset: {},
};

export function isValidCardStyle(value: unknown): value is CardStyle {
  return (
    value === 'classic' ||
    (typeof value === 'string' && CARD_STYLE_ORDER.includes(value as CardStyle))
  );
}

export function loadThemePreferences(): ThemePreferences {
  if (typeof window === 'undefined') return { ...DEFAULT_THEME_PREFS };
  try {
    const raw = window.localStorage.getItem(PRESET_PREFS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_THEME_PREFS };
    const parsed = JSON.parse(raw) as Partial<ThemePreferences>;
    const validPreset =
      parsed.presetId === null ||
      (typeof parsed.presetId === 'string' &&
        THEME_PRESET_ORDER.includes(parsed.presetId as ThemePresetId))
        ? (parsed.presetId as ThemePresetId | null)
        : DEFAULT_THEME_PREFS.presetId;
    const validCardStyle = isValidCardStyle(parsed.cardStyle)
      ? parsed.cardStyle
      : DEFAULT_THEME_PREFS.cardStyle;
    const glassByPreset: Partial<Record<string, GlassConfig>> = {};
    if (parsed.glassByPreset && typeof parsed.glassByPreset === 'object') {
      for (const [key, val] of Object.entries(parsed.glassByPreset)) {
        if (val && typeof val === 'object') {
          const entry = val as Partial<GlassConfig>;
          glassByPreset[key] = {
            enabled: typeof entry.enabled === 'boolean' ? entry.enabled : DEFAULT_GLASS_ENABLED,
            opacity: clampGlassOpacity(Number(entry.opacity)),
          };
        }
      }
    }
    return {
      presetId: validPreset,
      cardStyle: validCardStyle,
      showPresetBackground:
        typeof parsed.showPresetBackground === 'boolean' ? parsed.showPresetBackground : true,
      glassEnabled:
        typeof parsed.glassEnabled === 'boolean' ? parsed.glassEnabled : DEFAULT_GLASS_ENABLED,
      glassOpacity: clampGlassOpacity(
        typeof parsed.glassOpacity === 'number' ? parsed.glassOpacity : DEFAULT_GLASS_OPACITY
      ),
      glassByPreset,
    };
  } catch {
    return { ...DEFAULT_THEME_PREFS };
  }
}

export function saveThemePreferences(prefs: ThemePreferences): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PRESET_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function getPresetConfig(
  presetId: ThemePresetId | null | undefined
): ThemePresetConfig | null {
  if (!presetId) return null;
  return THEME_PRESETS[presetId] ?? null;
}

export function isPresetDark(presetId: ThemePresetId | null | undefined): boolean {
  return Boolean(presetId && THEME_PRESETS[presetId]?.isDark);
}

export function getPresetDefaultColor(
  presetId: ThemePresetId | null | undefined,
  layer: EventLayer,
  category: ScheduleCategory
): EventColor {
  const preset = getPresetConfig(presetId);
  if (preset) {
    if (layer === 'study_block') return preset.defaultColors.study_block;
    if (category === 'extra') return preset.defaultColors.extra;
    return preset.defaultColors.official;
  }
  if (layer === 'study_block') return 'butter';
  if (category === 'extra') return 'sky';
  return 'mint';
}

export function getPresetSuggestedStickers(
  presetId: ThemePresetId | null | undefined
): string[] {
  const preset = getPresetConfig(presetId);
  return preset ? [...preset.suggestedStickers] : [];
}

// --- Subject Color Locks (persistent cross-preset subject identification) ---

export const DEFAULT_SUBJECT_LOCK_SWATCHES: Array<{ hex: string; label: string }> = [
  { hex: '#2563EB', label: 'Xanh dương' },
  { hex: '#059669', label: 'Xanh lá' },
  { hex: '#D97706', label: 'Hổ phách' },
  { hex: '#DC2626', label: 'Đỏ đô' },
  { hex: '#7C3AED', label: 'Tím' },
  { hex: '#0891B2', label: 'Xanh ngọc' },
  { hex: '#DB2777', label: 'Hồng đậm' },
  { hex: '#475569', label: 'Xám đá' },
];

export function normalizeSubjectKey(subject: string): string {
  return subject
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function loadSubjectColorLocks(): SubjectColorLockMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(SUBJECT_COLOR_LOCKS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    const out: SubjectColorLockMap = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      const nk = normalizeSubjectKey(k);
      if (nk && typeof v === 'string' && HEX_COLOR_RE.test(v.trim())) {
        out[nk] = v.trim();
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function saveSubjectColorLocks(locks: SubjectColorLockMap): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SUBJECT_COLOR_LOCKS_STORAGE_KEY, JSON.stringify(locks));
  } catch {
    // Ignore storage quota errors
  }
}

export function resolveSubjectLockedColor(
  subject: string | undefined,
  locks: SubjectColorLockMap | undefined
): string | undefined {
  if (!subject || !locks) return undefined;
  const key = normalizeSubjectKey(subject);
  if (!key) return undefined;
  return locks[key];
}
