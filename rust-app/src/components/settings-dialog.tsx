import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { BookOpen, Check, Folder, FolderOpen, Keyboard, Monitor, Moon, Palette, RefreshCw, Search, Shapes, SlidersHorizontal, Sun, Trash2, TypeIcon } from '@/components/icons'

import { GithubMark } from '@/components/github-mark.tsx'
import { Button } from '@/components/ui/button'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Switch } from '@/components/ui/switch'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { isDesktop } from '@/lib/desktop'
import {
  addGithubRemote,
  clearLibraryGithubToken,
  loadGithubLibrary,
  removeGithubRemote,
  saveLibraryGithubToken,
  type GithubLibraryState,
} from '@/lib/github-client.ts'
import type { GithubRemote } from '@/lib/github-notes.ts'
import { FontSizePicker, TypefacePicker } from '@/components/appearance-controls.tsx'
import { useAppearance } from '@/lib/appearance-provider.tsx'
import { HIGHLIGHT_COLORS } from '@/lib/highlight.ts'
import { useHighlight } from '@/lib/highlight-provider.tsx'
import { useTheme, type Theme } from '@/lib/theme'
import { ShortcutsList } from '@/components/shortcuts-list.tsx'
import {
  ACCENTS,
  MAX_RADIUS,
  MAX_UI_SCALE,
  MIN_UI_SCALE,
  NEUTRAL_LIGHT,
  PALETTES,
  RADIUS_PRESETS,
  UI_FONTS,
  UI_SCALE_PRESETS,
  paletteEntry,
  type Layout,
  type Palette as PaletteDef,
} from '@/lib/shell-style.ts'
import { cn } from '@/lib/utils'


export type SectionId = 'theme' | 'shape' | 'typography' | 'reading' | 'library' | 'shortcuts'

const SECTIONS: {
  id: SectionId
  label: string
  icon: typeof SlidersHorizontal
  keywords: string[]
}[] = [
  { id: 'theme', label: 'Theme', icon: Palette, keywords: ['appearance', 'theme', 'palette', 'color', 'colour', 'primary', 'accent', 'dark', 'light', 'system', 'midnight', 'graphite', 'nord', 'dusk', 'forest', 'daylight'] },
  { id: 'shape', label: 'Shape', icon: Shapes, keywords: ['shape', 'corner', 'radius', 'round', 'square', 'floating', 'boxed', 'layout', 'panel', 'gap', 'shadow'] },
  { id: 'typography', label: 'Typography', icon: TypeIcon, keywords: ['typography', 'interface', 'font', 'size', 'scale', 'zoom', 'jetbrains', 'plex', 'grotesk', 'mono'] },
  { id: 'reading', label: 'Reading', icon: BookOpen, keywords: ['font', 'typeface', 'size', 'text', 'highlight', 'reading', 'outline', 'contents', 'on this page', 'toc', 'literata', 'merriweather', 'source', 'newsreader'] },
  {
    id: 'library',
    label: 'Library',
    icon: FolderOpen,
    keywords: ['folder', 'notes', 'path', 'root', 'default', 'markdown', 'html', 'css', 'javascript', 'files', 'github', 'repo', 'token', 'sync'],
  },
  { id: 'shortcuts', label: 'Shortcuts', icon: Keyboard, keywords: ['shortcuts', 'keyboard', 'keys', 'hotkeys', 'bindings'] },
]

const APPEARANCE: { value: Theme; label: string; icon: typeof Sun }[] = [
  { value: 'system', label: 'System', icon: Monitor },
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
]

function matchesQuery(section: (typeof SECTIONS)[number], query: string) {
  const haystack = [section.label, ...section.keywords].join(' ').toLowerCase()
  return haystack.includes(query)
}

export function SettingsDialog({
  open,
  onOpenChange,
  onSaved,
  githubError = '',
  section,
  onSectionChange: setSection,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  section: SectionId
  onSectionChange: (section: SectionId) => void
  onSaved?: (roots?: string[]) => void | Promise<void>
  githubError?: string
}) {
  const desktop = isDesktop()
  const [query, setQuery] = useState('')
  const [roots, setRoots] = useState<string[]>([])
  const [defaultRoot, setDefaultRoot] = useState('')
  const [remotes, setRemotes] = useState<GithubRemote[]>([])
  const [hasToken, setHasToken] = useState(false)
  const [tokenPersisted, setTokenPersisted] = useState(true)
  const [tokenDraft, setTokenDraft] = useState('')
  const [repoDraft, setRepoDraft] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return SECTIONS
    return SECTIONS.filter((item) => matchesQuery(item, q))
  }, [query])

  useEffect(() => {
    if (!open) {
      setQuery('')
      setError('')
      setTokenDraft('')
      setRepoDraft('')
      return
    }
    if (window.desktop?.getNotesRoots) {
      window.desktop.getNotesRoots().then(async (next) => {
        setRoots(next)
        if (window.desktop?.getDefaultNotesRoot) {
          setDefaultRoot(await window.desktop.getDefaultNotesRoot())
        }
      }).catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'Could not load settings')
      })
    }
    loadGithubLibrary()
      .then((state: GithubLibraryState) => {
        setRemotes(state.remotes)
        setHasToken(state.hasToken)
        setTokenPersisted(state.tokenPersisted)
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'Could not load GitHub settings')
      })
  }, [open])

  useEffect(() => {
    if (filtered.some((item) => item.id === section)) return
    if (filtered[0]) setSection(filtered[0].id)
  }, [filtered, section, setSection])

  async function persist(next: string[]) {
    if (!window.desktop?.setNotesRoots) return
    setBusy(true)
    setError('')
    try {
      const saved = await window.desktop.setNotesRoots(next)
      const effective = window.desktop.getNotesRoots
        ? await window.desktop.getNotesRoots()
        : saved
      setRoots(effective)
      if (window.desktop.getDefaultNotesRoot) {
        setDefaultRoot(await window.desktop.getDefaultNotesRoot())
      }
      onSaved?.(effective)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save those folders')
    } finally {
      setBusy(false)
    }
  }

  async function addRepo() {
    const url = repoDraft.trim()
    if (!url) return
    setBusy(true)
    setError('')
    try {
      await addGithubRemote(url)
      const state = await loadGithubLibrary()
      setRemotes(state.remotes)
      setRepoDraft('')
      await onSaved?.(roots)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add that GitHub repository')
    } finally {
      setBusy(false)
    }
  }

  async function removeRepo(id: string) {
    setBusy(true)
    setError('')
    try {
      const next = await removeGithubRemote(id)
      setRemotes(next)
      await onSaved?.(roots)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove that repository')
    } finally {
      setBusy(false)
    }
  }

  async function saveToken() {
    setBusy(true)
    setError('')
    try {
      const result = await saveLibraryGithubToken(tokenDraft)
      setHasToken(Boolean(tokenDraft.trim()) || result.persisted)
      setTokenPersisted(result.persisted)
      setTokenDraft('')
      const state = await loadGithubLibrary()
      setHasToken(state.hasToken)
      setTokenPersisted(state.tokenPersisted)
      await onSaved?.(roots)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save that token')
    } finally {
      setBusy(false)
    }
  }

  async function clearToken() {
    setBusy(true)
    setError('')
    try {
      await clearLibraryGithubToken()
      setHasToken(false)
      setTokenPersisted(true)
      setTokenDraft('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not clear the token')
    } finally {
      setBusy(false)
    }
  }

  async function syncRepos() {
    setBusy(true)
    setError('')
    try {
      await onSaved?.(roots)
      const state = await loadGithubLibrary()
      setRemotes(state.remotes)
      setHasToken(state.hasToken)
      setTokenPersisted(state.tokenPersisted)
      if (state.errors[0]) setError(state.errors.map((item) => item.message).join(' '))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sync GitHub repositories')
    } finally {
      setBusy(false)
    }
  }

  async function setDefault(dir: string) {
    if (!window.desktop?.setDefaultNotesRoot) return
    setBusy(true)
    setError('')
    try {
      const saved = await window.desktop.setDefaultNotesRoot(dir)
      setDefaultRoot(saved)
      onSaved?.(roots)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not set the default folder')
    } finally {
      setBusy(false)
    }
  }

  async function addFolder() {
    if (!window.desktop?.pickNotesFolder) return
    const picked = await window.desktop.pickNotesFolder()
    if (!picked) return
    if (roots.some((root) => root === picked)) return
    await persist([...roots, picked])
  }

  async function removeFolder(dir: string) {
    await persist(roots.filter((root) => root !== dir))
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="settings-dialog flex h-[min(44rem,calc(100dvh-2rem))] flex-col gap-0 overflow-hidden p-0 sm:max-w-4xl"
      >
        <DialogTitle className="sr-only">Settings</DialogTitle>
        <DialogDescription className="sr-only">
          Theme, shape, typography, reading, notes folders, GitHub repositories, and keyboard shortcuts.
        </DialogDescription>
        <div className="flex h-full min-h-0 flex-1 max-sm:flex-col">
          <aside className="settings-navigation flex w-full shrink-0 flex-col gap-5 border-b bg-sidebar p-5 sm:w-52 sm:border-r sm:border-b-0">
            <h2 className="settings-title">Settings</h2>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Find a setting…"
                className="h-8 bg-background/80 pl-8 text-[13px]"
                aria-label="Search settings"
              />
            </div>
            <div className="grid gap-1">

              <nav className="flex gap-1 overflow-x-auto sm:flex-col sm:overflow-visible">
                {filtered.length ? (
                  filtered.map((item) => {
                    const Icon = item.icon
                    const active = section === item.id
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-current={active ? 'page' : undefined}
                        onClick={() => setSection(item.id)}
                  className={cn(
                    'settings-nav-item inline-flex h-8 shrink-0 items-center gap-2 rounded-lg px-2.5 text-[13px] outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50',
                          active
                            ? 'is-active font-semibold text-foreground'
                            : 'text-muted-foreground hover:bg-background/70 hover:text-foreground',
                        )}
                      >
                        <Icon className="size-3.5" />
                        {item.label}
                      </button>
                    )
                  })
                ) : (
                  <p className="px-2 py-1 text-xs text-muted-foreground">No matching settings</p>
                )}
              </nav>
            </div>
          </aside>

          <div className="min-h-0 min-w-0 flex-1 overflow-y-auto">
            <div className="settings-pane grid gap-8 p-8 pt-10">
              {!filtered.length && <p className="text-sm text-muted-foreground">No settings found. Try “theme”, “font”, or “folder”.</p>}
              {filtered.length > 0 && section === 'theme' && <ThemePane />}
              {filtered.length > 0 && section === 'shape' && <ShapePane />}
              {filtered.length > 0 && section === 'typography' && <TypographyPane />}
              {filtered.length > 0 && section === 'reading' && <ReadingPane />}
              {filtered.length > 0 && section === 'shortcuts' && <ShortcutsPane />}
              {filtered.length > 0 && section === 'library' && (
                <LibraryPane
                  desktop={desktop}
                  roots={roots}
                  defaultRoot={defaultRoot}
                  remotes={remotes}
                  hasToken={hasToken}
                  tokenPersisted={tokenPersisted}
                  tokenDraft={tokenDraft}
                  repoDraft={repoDraft}
                  busy={busy}
                  error={error || githubError}
                  onAdd={addFolder}
                  onRemove={removeFolder}
                  onDefault={setDefault}
                  onRepoDraftChange={setRepoDraft}
                  onTokenDraftChange={setTokenDraft}
                  onAddRepo={addRepo}
                  onRemoveRepo={removeRepo}
                  onSaveToken={saveToken}
                  onClearToken={clearToken}
                  onSync={syncRepos}
                />
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function resolvedDark(theme: Theme): boolean {
  if (theme !== 'system') return theme === 'dark'
  return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches
}

function PaneHeader({ title, children }: { title: string; children: ReactNode }) {
  return (
    <header className="grid gap-1">
      <h2 className="settings-pane-title">{title}</h2>
      <p className="text-sm text-muted-foreground">{children}</p>
    </header>
  )
}

function SettingBlock({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <div className="grid gap-3">
      <div className="grid gap-0.5">
        <h3 className="settings-block-title text-sm font-semibold">{title}</h3>
        {hint && <p className="text-[12.5px] text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </div>
  )
}

function ActiveMark() {
  return (
    <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-primary">
      <Check className="size-3" />
      Active
    </span>
  )
}

function PalettePreview({ palette, dark }: { palette: PaletteDef; dark: boolean }) {
  const c = palette.mode === null && !dark ? NEUTRAL_LIGHT : palette.colors
  return (
    <div className="palette-preview" style={{ background: c.sidebar }}>
      <div className="grid content-start gap-1.5 pt-1">
        {[c.primary, c.ring, c.dim].map((dot, i) => (
          <span key={i} className="size-1.5 rounded-full" style={{ background: dot }} />
        ))}
      </div>
      <div className="palette-preview-panel" style={{ background: c.background, borderColor: c.border }}>
        <span className="h-1.5 w-2/5 rounded-full" style={{ background: c.text }} />
        <span className="h-1 w-3/5 rounded-full" style={{ background: c.dim }} />
        <span className="mt-auto ml-auto h-2.5 w-1/4 rounded-full" style={{ background: c.primary }} />
      </div>
    </div>
  )
}

function ThemePane() {
  const { theme, setTheme } = useTheme()
  const { shell, setShell } = useAppearance()
  const dark = resolvedDark(theme)
  const active = paletteEntry(shell.palette)
  const hidden = active.mode !== null && (active.mode === 'dark') !== dark
  const themePrimary = active.mode === null && !dark ? NEUTRAL_LIGHT.primary : active.colors.primary

  return (
    <section className="grid gap-8">
      <PaneHeader title="Theme">Colours for the whole app. Changes are saved automatically.</PaneHeader>

      <SettingBlock title="Color mode" hint="System follows your desktop's light or dark setting.">
        <ToggleGroup
          type="single"
          size="sm"
          spacing={0}
          aria-label="Color mode"
          value={theme}
          onValueChange={(value) => value && setTheme(value as Theme)}
          className="segmented justify-self-start"
        >
          {APPEARANCE.map((option) => {
            const Icon = option.icon
            return (
              <ToggleGroupItem key={option.value} value={option.value} aria-label={option.label} title={option.label}>
                <Icon />
                <span>{option.label}</span>
              </ToggleGroupItem>
            )
          })}
        </ToggleGroup>
      </SettingBlock>

      <SettingBlock title="Palette" hint="Neutral has a light and a dark look; the others are made for one mode and switch to it.">
        <div role="radiogroup" aria-label="Palette" className="choice-grid">
          {PALETTES.map((palette) => {
            const selected = shell.palette === palette.id
            return (
              <button
                key={palette.id}
                type="button"
                role="radio"
                aria-checked={selected}
                className="choice-card"
                onClick={() => {
                  setShell({ palette: palette.id })
                  if (palette.mode) setTheme(palette.mode)
                }}
              >
                <PalettePreview palette={palette} dark={dark} />
                <span className="choice-card-label">
                  <span>{palette.label}</span>
                  {selected ? <ActiveMark /> : (
                    <span className="text-[11.5px] text-muted-foreground">
                      {palette.mode === 'dark' ? 'Dark' : palette.mode === 'light' ? 'Light' : 'Light & dark'}
                    </span>
                  )}
                </span>
              </button>
            )
          })}
        </div>
        {hidden && (
          <p className="text-[12.5px] text-muted-foreground">
            {active.label} is a {active.mode} palette, so it shows once Color mode is {active.mode === 'dark' ? 'Dark' : 'Light'}.
          </p>
        )}
      </SettingBlock>

      <SettingBlock title="Primary colour" hint="Fills buttons, marks the active tab and the cursor, and tints selections.">
        <div role="radiogroup" aria-label="Primary colour" className="flex flex-wrap gap-2">
          {[{ id: 'theme' as const, label: `Palette default`, value: themePrimary }, ...ACCENTS.filter((a) => a.value !== themePrimary || shell.accent === a.id)].map((accent) => {
            const selected = shell.accent === accent.id
            return (
              <button
                key={accent.id}
                type="button"
                role="radio"
                aria-checked={selected}
                aria-label={accent.label}
                title={accent.label}
                onClick={() => setShell({ accent: accent.id })}
                className={cn('accent-swatch', accent.id === 'theme' && 'is-theme')}
                style={{ background: accent.value }}
              />
            )
          })}
        </div>
      </SettingBlock>
    </section>
  )
}

function LayoutPreview({ layout }: { layout: Layout }) {
  return (
    <div className="palette-preview" data-preview-layout={layout}>
      <div className="grid content-start gap-1.5 pt-1">
        {[0, 1, 2].map((i) => <span key={i} className="h-1 w-5 rounded-full bg-muted-foreground/40" />)}
      </div>
      <div className="palette-preview-panel layout-preview-panel">
        <span className="h-1.5 w-2/5 rounded-full bg-foreground/70" />
        <span className="h-1 w-3/5 rounded-full bg-muted-foreground/50" />
      </div>
    </div>
  )
}

function RangeWithPresets({
  label,
  presets,
  value,
  min,
  max,
  unit,
  onChange,
}: {
  label: string
  presets: readonly { label: string; value: number }[]
  value: number
  min: number
  max: number
  unit: string
  onChange: (value: number) => void
}) {
  return (
    <div className="grid justify-items-start gap-3">
      <ToggleGroup
        type="single"
        size="sm"
        spacing={0}
        aria-label={`${label} presets`}
        value={presets.find((p) => p.value === value) ? String(value) : ''}
        onValueChange={(next) => next && onChange(Number(next))}
        className="segmented"
      >
        {presets.map((preset) => (
          <ToggleGroupItem key={preset.label} value={String(preset.value)}>
            {preset.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <div className="flex items-center gap-3">
        <input
          type="range"
          className="settings-range"
          aria-label={label}
          min={min}
          max={max}
          value={value}
          onChange={(event) => onChange(Number(event.target.value))}
        />
        <output className="settings-range-value">{value} {unit}</output>
      </div>
    </div>
  )
}

function ShapePane() {
  const { shell, setShell } = useAppearance()
  const layouts: { id: Layout; label: string; hint: string }[] = [
    { id: 'floating', label: 'Floating', hint: 'A rounded card above the sidebar, with a small gap and shadow' },
    { id: 'boxed', label: 'Boxed', hint: 'Edge to edge, set apart from the sidebar by a hairline' },
  ]

  return (
    <section className="grid gap-8">
      <PaneHeader title="Shape">How panels sit in the window and how round their corners are.</PaneHeader>

      <SettingBlock title="Panels">
        <div role="radiogroup" aria-label="Panels" className="choice-grid is-two">
          {layouts.map((layout) => {
            const selected = shell.layout === layout.id
            return (
              <button
                key={layout.id}
                type="button"
                role="radio"
                aria-checked={selected}
                className="choice-card"
                onClick={() => setShell({ layout: layout.id })}
              >
                <LayoutPreview layout={layout.id} />
                <span className="choice-card-label">
                  <span>{layout.label}</span>
                  {selected && <ActiveMark />}
                </span>
                <span className="choice-card-hint">{layout.hint}</span>
              </button>
            )
          })}
        </div>
      </SettingBlock>

      <SettingBlock title="Corner roundness" hint="Rounds panels, buttons, cards and menus across the app.">
        <RangeWithPresets
          label="Corner radius"
          presets={RADIUS_PRESETS}
          value={shell.radius}
          min={0}
          max={MAX_RADIUS}
          unit="px"
          onChange={(radius) => setShell({ radius })}
        />
      </SettingBlock>
    </section>
  )
}

function TypographyPane() {
  const { shell, setShell } = useAppearance()
  const zoom = Boolean(window.desktop?.setZoom)

  return (
    <section className="grid gap-8">
      <PaneHeader title="Typography">The font and size of the app around your notes. Note text has its own settings under Reading.</PaneHeader>

      <SettingBlock title="Interface font" hint="Used for the menu, tabs, dialogs and labels. Code stays in JetBrains Mono.">
        <div role="radiogroup" aria-label="Interface font" className="choice-grid">
          {UI_FONTS.map((font) => {
            const selected = shell.uiFont === font.id
            return (
              <button
                key={font.id}
                type="button"
                role="radio"
                aria-checked={selected}
                className="choice-card"
                style={{ fontFamily: font.family }}
                onClick={() => setShell({ uiFont: font.id })}
              >
                <span className="flex items-center gap-3 px-1 pt-1">
                  <span className="text-3xl leading-none">Aa</span>
                  <span className="grid min-w-0 text-[12.5px] leading-snug">
                    <span className="truncate">Weekly review</span>
                    <span className="truncate text-muted-foreground">notes / journal</span>
                  </span>
                </span>
                <span className="choice-card-label">
                  <span>{font.label}</span>
                  {selected && <ActiveMark />}
                </span>
                <span className="choice-card-hint">{font.hint}</span>
              </button>
            )
          })}
        </div>
      </SettingBlock>

      {zoom && (
        <SettingBlock title="Interface size" hint="Scales the whole window, notes included. Larger sizes may truncate long names in narrow panels.">
          <RangeWithPresets
            label="Interface size"
            presets={UI_SCALE_PRESETS}
            value={shell.uiScale}
            min={MIN_UI_SCALE}
            max={MAX_UI_SCALE}
            unit="%"
            onChange={(uiScale) => setShell({ uiScale })}
          />
        </SettingBlock>
      )}
    </section>
  )
}

function ReadingPane() {
  const { showToc, setShowToc } = useAppearance()
  const { highlight, setHighlight } = useHighlight()

  return (
    <section className="grid gap-8">
      <PaneHeader title="Reading">Make every note comfortable to read. Changes are saved automatically.</PaneHeader>

      <div className="grid gap-1">
        <PreferenceRow label="Text size">
          <FontSizePicker />
        </PreferenceRow>

        <div className="grid gap-3 border-b py-5">
          <span className="text-sm font-medium">Reading typeface</span>
          <TypefacePicker />
        </div>

        <PreferenceRow label="On this page menu">
          <Switch checked={showToc} onCheckedChange={setShowToc} aria-label="Show the On this page menu beside notes" />
        </PreferenceRow>

        <PreferenceRow label="Highlight color">
          <div role="radiogroup" aria-label="Highlight color" className="flex flex-wrap gap-1.5">
            {HIGHLIGHT_COLORS.map((color) => {
              const selected = highlight === color.id
              return (
                <button
                  key={color.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  aria-label={color.label}
                  title={color.label}
                  onClick={() => setHighlight(color.id)}
                  className={cn(
                    'size-7 rounded-full outline-none ring-2 ring-offset-2 ring-offset-background transition-shadow focus-visible:ring-ring',
                    selected ? 'ring-foreground' : 'ring-transparent hover:ring-foreground/30',
                  )}
                  style={{ background: color.value }}
                />
              )
            })}
          </div>
        </PreferenceRow>
      </div>

      <div className="reading-preview typeset typeset-docs rounded-xl bg-muted/40 px-6 py-5">
        <h3>A space for your ideas</h3>
        <p>
          A thought worth keeping, a detail worth remembering. Select a phrase to leave{' '}
          <span className="ann-mark">a little highlight</span>.
        </p>
      </div>
    </section>
  )
}

function ShortcutsPane() {
  return (
    <section className="grid gap-8">
      <PaneHeader title="Shortcuts">On macOS, use ⌘ instead of Ctrl. Plain-letter shortcuts are paused while typing.</PaneHeader>
      <ShortcutsList />
    </section>
  )
}

function PreferenceRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="preference-row flex items-center justify-between gap-4 border-b py-3 last:border-b-0">
      <span className="text-sm">{label}</span>
      {children}
    </div>
  )
}

function LibraryPane({
  desktop,
  roots,
  defaultRoot,
  remotes,
  hasToken,
  tokenPersisted,
  tokenDraft,
  repoDraft,
  busy,
  error,
  onAdd,
  onRemove,
  onDefault,
  onRepoDraftChange,
  onTokenDraftChange,
  onAddRepo,
  onRemoveRepo,
  onSaveToken,
  onClearToken,
  onSync,
}: {
  desktop: boolean
  roots: string[]
  defaultRoot: string
  remotes: GithubRemote[]
  hasToken: boolean
  tokenPersisted: boolean
  tokenDraft: string
  repoDraft: string
  busy: boolean
  error: string
  onAdd: () => void
  onRemove: (dir: string) => void
  onDefault: (dir: string) => void
  onRepoDraftChange: (value: string) => void
  onTokenDraftChange: (value: string) => void
  onAddRepo: () => void
  onRemoveRepo: (id: string) => void
  onSaveToken: () => void
  onClearToken: () => void
  onSync: () => void
}) {
  return (
    <section className="grid gap-8">
      <div className="grid gap-4">
        <header className="grid gap-1">
          <h2 className="settings-pane-title">Notes folders</h2>
          <p className="text-sm text-muted-foreground">
            Attach one or more folders of `.md`, `.txt`, `.html`, `.css`, and `.js` files. Mark one as default for new notes
            and folders; that folder’s name is hidden in the sidebar and its contents show at the top.
          </p>
        </header>

        {!desktop ? (
          <p className="rounded-lg border bg-muted/30 px-3 py-3 text-sm text-muted-foreground">
            Folder attachments are available in the desktop app.
          </p>
        ) : (
          <div className="grid gap-2">
            {roots.length ? (
              <RadioGroup asChild value={defaultRoot} onValueChange={onDefault} disabled={busy} aria-label="Default folder for new notes">
              <ul className="grid gap-2">
                {[...roots]
                  .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }))
                  .map((root) => (
                  <li
                    key={root}
                    className="flex items-center gap-2 rounded-lg border bg-muted/20 px-2.5 py-1.5"
                  >
                    <label className="flex min-w-0 flex-1 items-center gap-2">
                      <RadioGroupItem value={root} aria-label={`Default for new notes: ${root}`} className="size-3.5 [&_[data-slot=radio-group-indicator]]:size-3.5" />
                      <span className="min-w-0 flex-1 truncate font-mono text-xs" title={root}>
                        {root}
                      </span>
                      {defaultRoot === root ? (
                        <span className="shrink-0 text-[11px] text-muted-foreground">Default</span>
                      ) : null}
                    </label>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Remove ${root}`}
                      disabled={busy}
                      onClick={() => onRemove(root)}
                    >
                      <Trash2 />
                    </Button>
                  </li>
                ))}
              </ul>
              </RadioGroup>
            ) : (
              <p className="text-sm text-muted-foreground">No folders yet.</p>
            )}
            <Button type="button" variant="outline" className="justify-self-start" disabled={busy} onClick={onAdd}>
              Add folder
            </Button>
          </div>
        )}
      </div>

      <div className="grid gap-4">
        <header className="grid gap-1">
          <h2 className="settings-pane-title">GitHub repositories</h2>
          <p className="text-sm text-muted-foreground">
            Paste a repo URL to map its `.md`, `.txt`, `.html`, `.css`, and `.js` files into the sidebar. Private repos need
            a fine-grained token that lists this repository, with Contents: Read. The token stays on
            this machine and is only sent to api.github.com.
          </p>
        </header>

        <div className="grid gap-2">
          {remotes.length ? (
            <ul className="grid gap-2">
              {remotes.map((remote) => (
                <li
                  key={remote.id}
                  className="flex items-center gap-2 rounded-lg border bg-muted/20 px-2.5 py-1.5"
                >
                  <Folder className="size-3.5 shrink-0 text-muted-foreground" />
                  <span className="min-w-0 flex-1 truncate font-mono text-xs" title={remote.url}>
                    {remote.owner}/{remote.repo}
                    {remote.subpath ? `/${remote.subpath}` : ''}
                  </span>
                  <GithubMark className="size-3.5 shrink-0 text-muted-foreground" />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Remove ${remote.owner}/${remote.repo}`}
                    disabled={busy}
                    onClick={() => onRemoveRepo(remote.id)}
                  >
                    <Trash2 />
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">No GitHub repositories yet.</p>
          )}
          <div className="flex flex-wrap gap-2">
            <Input
              value={repoDraft}
              onChange={(event) => onRepoDraftChange(event.target.value)}
              placeholder="https://github.com/owner/repo"
              aria-label="GitHub repository URL"
              className="min-w-48 flex-1"
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  onAddRepo()
                }
              }}
            />
            <Button type="button" variant="outline" disabled={busy || !repoDraft.trim()} onClick={onAddRepo}>
              Add repo
            </Button>
            <Button type="button" variant="outline" disabled={busy || !remotes.length} onClick={onSync}>
              <RefreshCw />
              Sync
            </Button>
          </div>
        </div>

        <div className="grid gap-2">
          <p className="text-sm">
            Personal access token
            {hasToken ? (
              <span className="text-muted-foreground">
                {' '}
                · {tokenPersisted ? 'saved on this device' : 'kept for this session only'}
              </span>
            ) : null}
          </p>
          <div className="flex flex-wrap gap-2">
            <Input
              type="password"
              value={tokenDraft}
              onChange={(event) => onTokenDraftChange(event.target.value)}
              placeholder={hasToken ? 'Replace saved token' : 'ghp_… or github_pat_…'}
              aria-label="GitHub personal access token"
              autoComplete="off"
              className="min-w-48 flex-1"
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  onSaveToken()
                }
              }}
            />
            <Button type="button" variant="outline" disabled={busy || !tokenDraft.trim()} onClick={onSaveToken}>
              Save token
            </Button>
            {hasToken ? (
              <Button type="button" variant="ghost" disabled={busy} onClick={onClearToken}>
                Clear
              </Button>
            ) : null}
          </div>
        </div>
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}
    </section>
  )
}
