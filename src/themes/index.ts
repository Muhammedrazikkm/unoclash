import type { CardColor } from '@/game-engine/types';
import type { CardBackId, CardThemeId, TableThemeId } from '@/types/app';

export interface TableThemeConfig {
  id: TableThemeId;
  name: string;
  bgGradient: string;
  feltClass: string;
  borderColor: string;
  accentColor: string;
  isLight?: boolean;
}

export const TABLE_THEMES: Record<TableThemeId, TableThemeConfig> = {
  classic_green: {
    id: 'classic_green',
    name: 'Classic Green',
    bgGradient: 'radial-gradient(circle at 50% 45%, #166534 0%, #14532D 45%, #0B1020 100%)',
    feltClass: 'from-emerald-800/80 via-green-900/90 to-slate-950',
    borderColor: 'border-emerald-500/30',
    accentColor: '#FACC15',
  },
  midnight: {
    id: 'midnight',
    name: 'Midnight',
    bgGradient: 'radial-gradient(circle at 50% 45%, #1E293B 0%, #0F172A 55%, #050814 100%)',
    feltClass: 'from-slate-800 via-slate-900 to-slate-950',
    borderColor: 'border-sky-400/25',
    accentColor: '#38BDF8',
  },
  neon_arcade: {
    id: 'neon_arcade',
    name: 'Neon Arcade',
    bgGradient: 'radial-gradient(circle at 50% 45%, #3B0764 0%, #1E1B4B 50%, #090514 100%)',
    feltClass: 'from-fuchsia-950 via-indigo-950 to-slate-950',
    borderColor: 'border-fuchsia-400/40',
    accentColor: '#22D3EE',
  },
  royal_purple: {
    id: 'royal_purple',
    name: 'Royal Purple',
    bgGradient: 'radial-gradient(circle at 50% 45%, #581C87 0%, #3B0764 55%, #0B1020 100%)',
    feltClass: 'from-purple-900 via-purple-950 to-slate-950',
    borderColor: 'border-amber-400/35',
    accentColor: '#FBBF24',
  },
  ocean_blue: {
    id: 'ocean_blue',
    name: 'Ocean Blue',
    bgGradient: 'radial-gradient(circle at 50% 45%, #0E7490 0%, #164E63 50%, #082F49 100%)',
    feltClass: 'from-cyan-800 via-sky-900 to-slate-950',
    borderColor: 'border-cyan-300/30',
    accentColor: '#FACC15',
  },
  retro: {
    id: 'retro',
    name: 'Retro Lounge',
    bgGradient: 'radial-gradient(circle at 50% 45%, #78350F 0%, #451A03 55%, #1C1917 100%)',
    feltClass: 'from-amber-900 via-stone-900 to-stone-950',
    borderColor: 'border-orange-400/30',
    accentColor: '#FB923C',
  },
  minimal_light: {
    id: 'minimal_light',
    name: 'Minimal Light',
    bgGradient: 'radial-gradient(circle at 50% 45%, #F1F5F9 0%, #E2E8F0 60%, #CBD5E1 100%)',
    feltClass: 'from-slate-100 via-slate-200 to-slate-300',
    borderColor: 'border-slate-400/40',
    accentColor: '#2563EB',
    isLight: true,
  },
  sunset: {
    id: 'sunset',
    name: 'Sunset Horizon',
    bgGradient: 'radial-gradient(circle at 50% 45%, #9A3412 0%, #701A75 55%, #0F172A 100%)',
    feltClass: 'from-orange-900 via-rose-950 to-slate-950',
    borderColor: 'border-rose-400/30',
    accentColor: '#FDE047',
  },
  space: {
    id: 'space',
    name: 'Deep Space',
    bgGradient: 'radial-gradient(circle at 50% 45%, #1E1B4B 0%, #090D16 65%, #020617 100%)',
    feltClass: 'from-indigo-950 via-slate-950 to-black',
    borderColor: 'border-indigo-400/30',
    accentColor: '#A78BFA',
  },
};

export interface CardColorPalette {
  bg: string;
  bgDark: string;
  border: string;
  text: string;
  badgeText: string;
  symbol: string; // Accessible shape per Section 30: Circle, Diamond, Triangle, Square
}

export interface CardThemeConfig {
  id: CardThemeId;
  name: string;
  description: string;
  colors: Record<CardColor, CardColorPalette>;
  wildBg: string;
  cardFrame: string;
  alwaysShowColorSymbols: boolean;
}

export const COLOR_SYMBOLS: Record<CardColor, string> = {
  red: '●',
  blue: '◆',
  green: '▲',
  yellow: '■',
};

export const CARD_THEMES: Record<CardThemeId, CardThemeConfig> = {
  classic_inspired: {
    id: 'classic_inspired',
    name: 'Classic Inspired',
    description: 'Vibrant classic crimson, cobalt, emerald, and gold.',
    wildBg: '#0F172A',
    cardFrame: '#F8FAFC',
    alwaysShowColorSymbols: true,
    colors: {
      red: { bg: '#DC2626', bgDark: '#991B1B', border: '#FCA5A5', text: '#FFFFFF', badgeText: '#FFFFFF', symbol: '●' },
      blue: { bg: '#2563EB', bgDark: '#1E40AF', border: '#93C5FD', text: '#FFFFFF', badgeText: '#FFFFFF', symbol: '◆' },
      green: { bg: '#16A34A', bgDark: '#166534', border: '#86EFAC', text: '#FFFFFF', badgeText: '#FFFFFF', symbol: '▲' },
      yellow: { bg: '#EAB308', bgDark: '#A16207', border: '#FEF08A', text: '#0F172A', badgeText: '#0F172A', symbol: '■' },
    },
  },
  modern_minimal: {
    id: 'modern_minimal',
    name: 'Modern Minimal',
    description: 'Clean flat tones with crisp geometric contrast.',
    wildBg: '#18181B',
    cardFrame: '#FFFFFF',
    alwaysShowColorSymbols: true,
    colors: {
      red: { bg: '#E11D48', bgDark: '#9F1239', border: '#FDA4AF', text: '#FFFFFF', badgeText: '#FFFFFF', symbol: '●' },
      blue: { bg: '#0284C7', bgDark: '#075985', border: '#7DD3FC', text: '#FFFFFF', badgeText: '#FFFFFF', symbol: '◆' },
      green: { bg: '#059669', bgDark: '#065F46', border: '#6EE7B7', text: '#FFFFFF', badgeText: '#FFFFFF', symbol: '▲' },
      yellow: { bg: '#F59E0B', bgDark: '#B45309', border: '#FDE68A', text: '#0F172A', badgeText: '#0F172A', symbol: '■' },
    },
  },
  neon: {
    id: 'neon',
    name: 'Neon Pulse',
    description: 'High-energy dark cards with electric neon borders.',
    wildBg: '#09090B',
    cardFrame: '#22D3EE',
    alwaysShowColorSymbols: true,
    colors: {
      red: { bg: '#B91C1C', bgDark: '#450A0A', border: '#FB7185', text: '#FFF1F2', badgeText: '#FFFFFF', symbol: '●' },
      blue: { bg: '#1D4ED8', bgDark: '#172554', border: '#38BDF8', text: '#F0F9FF', badgeText: '#FFFFFF', symbol: '◆' },
      green: { bg: '#15803D', bgDark: '#052E16', border: '#4ADE80', text: '#F0FDF4', badgeText: '#FFFFFF', symbol: '▲' },
      yellow: { bg: '#CA8A04', bgDark: '#422006', border: '#FACC15', text: '#FEFCE8', badgeText: '#0F172A', symbol: '■' },
    },
  },
  retro: {
    id: 'retro',
    name: 'Retro Vintage',
    description: 'Warm 70s arcade hues with cream card frames.',
    wildBg: '#292524',
    cardFrame: '#FEF3C7',
    alwaysShowColorSymbols: true,
    colors: {
      red: { bg: '#C2410C', bgDark: '#7C2D12', border: '#FDBA74', text: '#FFF7ED', badgeText: '#FFFFFF', symbol: '●' },
      blue: { bg: '#0F766E', bgDark: '#134E4A', border: '#5EEAD4', text: '#F0FDFA', badgeText: '#FFFFFF', symbol: '◆' },
      green: { bg: '#4D7C0F', bgDark: '#365314', border: '#BEF264', text: '#F7FEE7', badgeText: '#FFFFFF', symbol: '▲' },
      yellow: { bg: '#D97706', bgDark: '#78350F', border: '#FDE68A', text: '#0F172A', badgeText: '#0F172A', symbol: '■' },
    },
  },
  premium_gold: {
    id: 'premium_gold',
    name: 'Premium Gold',
    description: 'Luxury gilded borders and jewel-toned faces.',
    wildBg: '#090D16',
    cardFrame: '#FACC15',
    alwaysShowColorSymbols: true,
    colors: {
      red: { bg: '#9F1239', bgDark: '#4C0519', border: '#FDE047', text: '#FFFFFF', badgeText: '#FFFFFF', symbol: '●' },
      blue: { bg: '#1E3A8A', bgDark: '#172554', border: '#FDE047', text: '#FFFFFF', badgeText: '#FFFFFF', symbol: '◆' },
      green: { bg: '#065F46', bgDark: '#022C22', border: '#FDE047', text: '#FFFFFF', badgeText: '#FFFFFF', symbol: '▲' },
      yellow: { bg: '#B45309', bgDark: '#78350F', border: '#FEF08A', text: '#FFFFFF', badgeText: '#FFFFFF', symbol: '■' },
    },
  },
  dark: {
    id: 'dark',
    name: 'Stealth Dark',
    description: 'Low-glare charcoal frames with vivid color accents.',
    wildBg: '#020617',
    cardFrame: '#334155',
    alwaysShowColorSymbols: true,
    colors: {
      red: { bg: '#991B1B', bgDark: '#450A0A', border: '#EF4444', text: '#F8FAFC', badgeText: '#FFFFFF', symbol: '●' },
      blue: { bg: '#1E40AF', bgDark: '#172554', border: '#3B82F6', text: '#F8FAFC', badgeText: '#FFFFFF', symbol: '◆' },
      green: { bg: '#166534', bgDark: '#052E16', border: '#22C55E', text: '#F8FAFC', badgeText: '#FFFFFF', symbol: '▲' },
      yellow: { bg: '#A16207', bgDark: '#422006', border: '#EAB308', text: '#FEFCE8', badgeText: '#FFFFFF', symbol: '■' },
    },
  },
  colorblind_friendly: {
    id: 'colorblind_friendly',
    name: 'Colorblind Friendly',
    description: 'Okabe-Ito safe high-contrast palette with prominent shape icons.',
    wildBg: '#0F172A',
    cardFrame: '#FFFFFF',
    alwaysShowColorSymbols: true,
    colors: {
      red: { bg: '#D55E00', bgDark: '#9A3412', border: '#FDBA74', text: '#FFFFFF', badgeText: '#FFFFFF', symbol: '●' },
      blue: { bg: '#0072B2', bgDark: '#075985', border: '#7DD3FC', text: '#FFFFFF', badgeText: '#FFFFFF', symbol: '◆' },
      green: { bg: '#009E73', bgDark: '#065F46', border: '#6EE7B7', text: '#FFFFFF', badgeText: '#FFFFFF', symbol: '▲' },
      yellow: { bg: '#F0E442', bgDark: '#A16207', border: '#FEF9C3', text: '#0F172A', badgeText: '#0F172A', symbol: '■' },
    },
  },
};

export const CARD_BACKS: Record<CardBackId, { id: CardBackId; name: string; primary: string; secondary: string }> = {
  geometric: { id: 'geometric', name: 'Geometric', primary: '#0F172A', secondary: '#FACC15' },
  gradient: { id: 'gradient', name: 'Gradient Prism', primary: '#1E1B4B', secondary: '#38BDF8' },
  galaxy: { id: 'galaxy', name: 'Galaxy', primary: '#090D16', secondary: '#C084FC' },
  minimal: { id: 'minimal', name: 'Minimal Slate', primary: '#1E293B', secondary: '#94A3B8' },
  retro: { id: 'retro', name: 'Retro Stripe', primary: '#451A03', secondary: '#FB923C' },
  abstract: { id: 'abstract', name: 'Abstract Wave', primary: '#064E3B', secondary: '#34D399' },
  premium: { id: 'premium', name: 'Royal Gold', primary: '#18181B', secondary: '#FDE047' },
};
