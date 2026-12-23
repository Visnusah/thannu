import { Platform, type ColorSchemeName } from 'react-native'

/** Thannu: to put your things and your work away in order. */
export const APP_NAME = 'Thannu(थान्नु)'

export const lightColors = {
  background: '#F9F9F9',
  surface: '#FFFFFF',
  text: '#121212',
  secondary: '#666',
  tertiary: '#999',
  border: '#ddd',
  primary: '#000',
  accent: '#007aff',
  danger: '#ff3b30',
  warning: '#ff9500',
  success: '#34c759',
  onDanger: '#fff',
} as const

export const darkColors = {
  background: '#121212',
  surface: '#1F1F21',
  text: '#F7F7F7',
  secondary: '#A6A6A6',
  tertiary: '#666',
  border: '#333',
  primary: '#fff',
  accent: '#0a84ff',
  danger: '#ff453a',
  warning: '#ff9f0a',
  success: '#30d158',
  onDanger: '#fff',
} as const

export type Colors = {
  background: string
  surface: string
  text: string
  secondary: string
  tertiary: string
  border: string
  primary: string
  accent: string
  danger: string
  warning: string
  success: string
  onDanger: string
}

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const

export const fontSize = {
  xs: 12,
  sm: 14,
  base: 16,
  lg: 18,
  xl: 24,
  '2xl': 28,
  '3xl': 32,
} as const

export const fontWeight = {
  normal: '400' as const,
  medium: '500' as const,
  semibold: '600' as const,
  bold: '700' as const,
}

export const borderRadius = {
  sm: 8,
  md: 12,
  lg: 16,
  full: 9999,
} as const

export type ThemeMode = 'light' | 'dark' | 'system'

export function getColors(isDark: boolean): Colors {
  return isDark ? darkColors : lightColors
}

// Single source of truth for resolving the effective color scheme.
// Components should use the useIsDark()/useColors() hooks; this helper exists
// for non-hook contexts (e.g. class components like ErrorBoundary).
export function resolveIsDark(
  mode: ThemeMode,
  systemScheme: ColorSchemeName | null | undefined
): boolean {
  return mode === 'system' ? systemScheme === 'dark' : mode === 'dark'
}

// Sora ships one file per weight. Setting `fontWeight` next to a custom family
// makes Android fall back to Roboto, so pick the family by weight instead.
export const soraFont = {
  regular: 'Sora_400Regular',
  semibold: 'Sora_600SemiBold',
  bold: 'Sora_700Bold',
} as const

export function fontForWeight(weight: string | number | undefined): string {
  const value = weight === 'bold' ? 700 : Number(weight ?? 400) || 400
  if (value >= 700) return soraFont.bold
  return value >= 500 ? soraFont.semibold : soraFont.regular
}

/** Black or white, whichever is readable on the given hex colour. */
export function readableOn(hex: string): string {
  const match = /^#?([0-9a-f]{6})/i.exec(hex)
  if (!match) return thannuColors.ink
  const value = parseInt(match[1], 16)
  const luminance =
    (0.299 * (value >> 16) + 0.587 * ((value >> 8) & 255) + 0.114 * (value & 255)) / 255
  return luminance > 0.4 ? thannuColors.ink : thannuColors.white
}

// System font stacks per platform; the web values are CSS variables defined in src/global.css
export const Fonts = Platform.select({
  ios: {
    sans: 'system-ui',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
})

// Centered column width on tablets and the web.
export const MaxContentWidth = 800

// ─── Thannu design tokens ─────────────────────────────────────────────────────
// Full neo-brutalist palette from design.md §3.1
export const thannuColors = {
  ink: '#121212',
  paper: '#F9F9F9',
  cream: '#FFF7E6',
  white: '#FFFFFF',
  sun: '#FFD166',
  sunSoft: '#FFE29A',
  blue: '#3B7BE8',
  orange: '#FF6B1A',
  mint: '#01D6A1',
  mintSoft: '#E9FBF2',
  lime: '#A3E635',
  coral: '#FF5A5F',
  brand: '#FEC854', // mascot background: app icon, splash, sign-in
  violet: '#7C4DFF',
  violetSoft: '#ECE5FF',
  pink: '#FFB4CC',
  brown: '#8B5A2B',
  tan: '#EBD9A8',
  slate: '#5E7A9E',
  grey: '#999999',
  textMuted: '#5B5B5B',
  line: '#D9D7D0',
} as const

// Hard offset black drop-shadow (no blur) per design.md §3.3
export const hardShadow = {
  md: {
    shadowColor: '#121212',
    shadowOffset: { width: 4, height: 4 },
    shadowOpacity: 1 as const,
    shadowRadius: 0,
    elevation: 5,
  },
  sm: {
    shadowColor: '#121212',
    shadowOffset: { width: 2, height: 2 },
    shadowOpacity: 1 as const,
    shadowRadius: 0,
    elevation: 3,
  },
} as const

// Thick near-black border widths per design.md §3.3
export const strokeWidth = { card: 3, chip: 2 } as const

// Thannu extended radii — cards get larger rounding
export const thannuRadius = { sm: 10, md: 12, lg: 22, pill: 999 } as const

// Minimum tappable area per design.md §3.3
export const minTouchTarget = 44

// Responsive horizontal screen padding per device size
export const screenPaddingH = { xs: 16, sm: 18, md: 20, lg: 22 } as const

// Grid gap for 2-column collection grids
export const gridGap = 14
