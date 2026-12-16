import { storageKey } from './config.ts'

/** Colours a palette sets; the rest of the shadcn tokens follow from these. */
export type PaletteColors = {
  sidebar: string
  background: string
  card: string
  raised: string
  selected: string
  border: string
  text: string
  sidebarText: string
  dim: string
  ring: string
  primary: string
  onPrimary: string
}

export type Palette = {
  id: string
  label: string
  /** Which colour mode the palette paints; `null` keeps the built-in light and dark. */
  mode: 'dark' | 'light' | null
  colors: PaletteColors
}

const NEUTRAL_DARK: PaletteColors = {
  sidebar: '#0f0f11', background: '#161618', card: '#1c1c1f', raised: '#242427', selected: '#28282c',
  border: '#2b2b2f', text: '#ececee', sidebarText: '#c9c9ce', dim: '#9d9da4', ring: '#6b6b72',
  primary: '#ececee', onPrimary: '#161618',
}

/** The built-in light colours, for previewing Neutral in light mode. */
export const NEUTRAL_LIGHT: PaletteColors = {
  sidebar: '#eeeeef', background: '#f9f9f9', card: '#ffffff', raised: '#f0f0f1', selected: '#ececee',
  border: '#e5e5e8', text: '#18181b', sidebarText: '#3f3f46', dim: '#68686f', ring: '#a1a1aa',
  primary: '#1c1c1f', onPrimary: '#fafafa',
}

export const PALETTES = [
  { id: 'neutral', label: 'Neutral', mode: null, colors: NEUTRAL_DARK },
  {
    id: 'midnight', label: 'Midnight', mode: 'dark', colors: {
      sidebar: '#10131a', background: '#14181f', card: '#1a1f28', raised: '#202632', selected: '#23314a',
      border: '#262c38', text: '#d9dee7', sidebarText: '#bfc5d0', dim: '#8a93a3', ring: '#6aa7f8',
      primary: '#f0b254', onPrimary: '#221806',
    },
  },
  {
    id: 'graphite', label: 'Graphite', mode: 'dark', colors: {
      sidebar: '#111113', background: '#18181b', card: '#1e1e22', raised: '#27272c', selected: '#2e3340',
      border: '#2c2c32', text: '#e4e4e7', sidebarText: '#c4c4ca', dim: '#9a9aa3', ring: '#8ab4f8',
      primary: '#f0b254', onPrimary: '#221806',
    },
  },
  {
    id: 'nord', label: 'Nord', mode: 'dark', colors: {
      sidebar: '#272c36', background: '#2e3440', card: '#323946', raised: '#3b4252', selected: '#434c5e',
      border: '#3b4252', text: '#eceff4', sidebarText: '#d8dee9', dim: '#a3abb9', ring: '#88c0d0',
      primary: '#ebcb8b', onPrimary: '#2e3440',
    },
  },
  {
    id: 'dusk', label: 'Dusk', mode: 'dark', colors: {
      sidebar: '#13111b', background: '#1a1724', card: '#201c2c', raised: '#2a2438', selected: '#3a3058',
      border: '#2e2840', text: '#e6e1f0', sidebarText: '#c9c2d8', dim: '#9a92ad', ring: '#b39cf5',
      primary: '#f2b866', onPrimary: '#241a08',
    },
  },
  {
    id: 'forest', label: 'Forest', mode: 'dark', colors: {
      sidebar: '#0f1512', background: '#141b17', card: '#19221d', raised: '#1f2a24', selected: '#24402f',
      border: '#25322b', text: '#dce6df', sidebarText: '#bfcbc3', dim: '#8a9a90', ring: '#6fcf97',
      primary: '#e8b85a', onPrimary: '#201806',
    },
  },
  {
    id: 'daylight', label: 'Daylight', mode: 'light', colors: {
      sidebar: '#e9ecf0', background: '#ffffff', card: '#f6f8fa', raised: '#eef1f5', selected: '#dbe7fb',
      border: '#d0d7de', text: '#1f2328', sidebarText: '#3a424c', dim: '#57606a', ring: '#0969da',
      primary: '#bf6a02', onPrimary: '#ffffff',
    },
  },
] as const satisfies readonly Palette[]

export type PaletteId = (typeof PALETTES)[number]['id']

export function parsePalette(value: unknown): PaletteId {
  return PALETTES.some((p) => p.id === value) ? (value as PaletteId) : 'neutral'
}

export function paletteEntry(id: PaletteId): Palette {
  return PALETTES.find((p) => p.id === id) ?? PALETTES[0]
}

function paletteVars(c: PaletteColors): string {
  const vars: Record<string, string> = {
    '--background': c.background,
    '--foreground': c.text,
    '--card': c.card,
    '--card-foreground': c.text,
    '--popover': c.card,
    '--popover-foreground': c.text,
    '--primary': c.primary,
    '--primary-foreground': c.onPrimary,
    '--secondary': c.raised,
    '--secondary-foreground': c.text,
    '--muted': c.raised,
    '--muted-foreground': c.dim,
    '--accent': c.selected,
    '--accent-foreground': c.text,
    '--border': c.border,
    '--input': c.border,
    '--ring': c.ring,
    '--sidebar': c.sidebar,
    '--sidebar-foreground': c.sidebarText,
    '--sidebar-primary': c.primary,
    '--sidebar-primary-foreground': c.onPrimary,
    '--sidebar-accent': c.raised,
    '--sidebar-accent-foreground': c.text,
    '--sidebar-border': c.border,
    '--sidebar-ring': c.ring,
  }
  return Object.entries(vars).map(([k, v]) => `${k}: ${v};`).join(' ')
}

/** CSS for the named palettes. Each paints only its own mode, so System still switches. */
export function paletteStyleSheet(): string {
  return PALETTES.filter((p) => p.mode)
    .map((p) => {
      const mode = p.mode === 'dark' ? '.dark' : ':not(.dark)'
      return `:root${mode}[data-palette='${p.id}'] { ${paletteVars(p.colors)} }`
    })
    .join('\n')
}

/** Primary colours offered besides the palette's own. */
export const ACCENTS = [
  { id: 'amber', label: 'Amber', value: '#f0b254' },
  { id: 'clay', label: 'Clay', value: '#d97757' },
  { id: 'rose', label: 'Rose', value: '#ef7d8f' },
  { id: 'violet', label: 'Violet', value: '#c58af0' },
  { id: 'blue', label: 'Blue', value: '#6aa7f8' },
  { id: 'teal', label: 'Teal', value: '#5cc6c9' },
  { id: 'green', label: 'Green', value: '#79c38a' },
] as const

export type AccentId = 'theme' | (typeof ACCENTS)[number]['id']

export function parseAccent(value: unknown): AccentId {
  return ACCENTS.some((a) => a.id === value) ? (value as AccentId) : 'theme'
}

/** Text on a coloured fill: a deep shade of it on a light colour, white on a dark one. */
export function onColor(hex: string): string {
  const n = Number.parseInt(hex.slice(1), 16)
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  if (0.299 * r + 0.587 * g + 0.114 * b <= 140) return '#ffffff'
  const shade = (v: number) => Math.round(v * 0.14).toString(16).padStart(2, '0')
  return `#${shade(r)}${shade(g)}${shade(b)}`
}

export const DEFAULT_RADIUS = 14
export const MAX_RADIUS = 24
export const RADIUS_PRESETS = [
  { label: 'Square', value: 0 },
  { label: 'Subtle', value: 6 },
  { label: 'Rounded', value: DEFAULT_RADIUS },
  { label: 'Round', value: 20 },
] as const

export function parseRadius(value: unknown): number {
  const n = Number(value)
  if (value === null || value === '' || !Number.isFinite(n)) return DEFAULT_RADIUS
  return Math.max(0, Math.min(MAX_RADIUS, Math.round(n)))
}

export type Layout = 'floating' | 'boxed'

export function parseLayout(value: unknown): Layout {
  return value === 'boxed' ? 'boxed' : 'floating'
}

export const UI_FONTS = [
  { id: 'jetbrains', label: 'JetBrains Mono', hint: 'Monospaced everywhere, the original look', family: '"JetBrains Mono Variable", ui-monospace, monospace' },
  { id: 'plex', label: 'IBM Plex Sans', hint: 'Sans-serif with a bit more character', family: '"IBM Plex Sans Variable", ui-sans-serif, sans-serif' },
  { id: 'grotesk', label: 'Space Grotesk', hint: 'Geometric sans-serif, wide and friendly', family: '"Space Grotesk Variable", ui-sans-serif, sans-serif' },
] as const

export type UiFont = (typeof UI_FONTS)[number]['id']

export function parseUiFont(value: unknown): UiFont {
  return UI_FONTS.some((f) => f.id === value) ? (value as UiFont) : 'jetbrains'
}

export const DEFAULT_UI_SCALE = 100
export const MIN_UI_SCALE = 80
export const MAX_UI_SCALE = 130
export const UI_SCALE_PRESETS = [
  { label: 'Small', value: 90 },
  { label: 'Default', value: DEFAULT_UI_SCALE },
  { label: 'Large', value: 110 },
  { label: 'Larger', value: 120 },
] as const

export function parseUiScale(value: unknown): number {
  const n = Number(value)
  if (value === null || value === '' || !Number.isFinite(n)) return DEFAULT_UI_SCALE
  return Math.max(MIN_UI_SCALE, Math.min(MAX_UI_SCALE, Math.round(n)))
}

export type ShellStyle = {
  palette: PaletteId
  accent: AccentId
  radius: number
  layout: Layout
  uiFont: UiFont
  uiScale: number
}

type StyleTarget = {
  style: { setProperty(name: string, value: string): void; removeProperty(name: string): void }
  dataset: Record<string, string | undefined>
}

const ACCENT_VARS = ['--primary', '--primary-foreground', '--sidebar-primary', '--sidebar-primary-foreground']

export function applyShellStyle(s: ShellStyle, target: StyleTarget = document.documentElement): void {
  target.dataset.palette = s.palette
  target.dataset.layout = s.layout
  const accent = ACCENTS.find((a) => a.id === s.accent)
  for (const name of ACCENT_VARS) target.style.removeProperty(name)
  if (accent) {
    const on = onColor(accent.value)
    target.style.setProperty('--primary', accent.value)
    target.style.setProperty('--primary-foreground', on)
    target.style.setProperty('--sidebar-primary', accent.value)
    target.style.setProperty('--sidebar-primary-foreground', on)
  }
  target.style.setProperty('--radius-scale', String(s.radius / DEFAULT_RADIUS))
  target.style.setProperty('--font-ui', (UI_FONTS.find((f) => f.id === s.uiFont) ?? UI_FONTS[0]).family)
}

const KEYS = {
  palette: storageKey('palette'),
  accent: storageKey('accent'),
  radius: storageKey('radius'),
  layout: storageKey('layout'),
  uiFont: storageKey('ui-font'),
  uiScale: storageKey('ui-scale'),
} as const

const PARSERS: { [K in keyof ShellStyle]: (value: unknown) => ShellStyle[K] } = {
  palette: parsePalette,
  accent: parseAccent,
  radius: parseRadius,
  layout: parseLayout,
  uiFont: parseUiFont,
  uiScale: parseUiScale,
}

function stored(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

export function readShellStyle(): ShellStyle {
  return {
    palette: PARSERS.palette(stored(KEYS.palette)),
    accent: PARSERS.accent(stored(KEYS.accent)),
    radius: PARSERS.radius(stored(KEYS.radius)),
    layout: PARSERS.layout(stored(KEYS.layout)),
    uiFont: PARSERS.uiFont(stored(KEYS.uiFont)),
    uiScale: PARSERS.uiScale(stored(KEYS.uiScale)),
  }
}

export function persistShellStyle(s: ShellStyle): void {
  try {
    for (const key of Object.keys(KEYS) as (keyof ShellStyle)[]) localStorage.setItem(KEYS[key], String(s[key]))
  } catch {
    /* ignore */
  }
}
