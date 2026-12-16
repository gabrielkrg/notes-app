import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Folder, FolderOpen, Monitor, Moon, BookOpen, Palette, RefreshCw, Search, SlidersHorizontal, Sun, Trash2 } from '@/components/icons'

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
import { STYLES, type AppStyle } from '@/lib/appearance.ts'
import { HIGHLIGHT_COLORS } from '@/lib/highlight.ts'
import { useHighlight } from '@/lib/highlight-provider.tsx'
import { useTheme, type Theme } from '@/lib/theme'
import { cn } from '@/lib/utils'

type SectionId = 'general' | 'reading' | 'library'

const SECTIONS: {
  id: SectionId
  label: string
  icon: typeof SlidersHorizontal
  keywords: string[]
}[] = [
  {
    id: 'general',
    label: 'Appearance',
    icon: Palette,
    keywords: [
      'appearance',
      'theme',
      'style',
      'glass',
      'classic',
      'highlight',
      'color',
      'dark',
      'light',
      'system',
      'font',
      'typeface',
      'size',
      'plex',
      'source',
      'newsreader',
      'jetbrains',
      'mono',
    ],
  },
  { id: 'reading', label: 'Reading', icon: BookOpen, keywords: ['font', 'typeface', 'size', 'text', 'highlight', 'reading', 'outline', 'contents', 'on this page', 'toc'] },
  {
    id: 'library',
    label: 'Library',
    icon: FolderOpen,
    keywords: ['folder', 'notes', 'path', 'root', 'default', 'markdown', 'html', 'css', 'javascript', 'files', 'github', 'repo', 'token', 'sync'],
  },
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
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSaved?: (roots?: string[]) => void | Promise<void>
  githubError?: string
}) {
  const desktop = isDesktop()
  const [section, setSection] = useState<SectionId>('general')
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
      setSection('general')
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
  }, [filtered, section])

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
          Appearance, font size, color theme, highlight color, notes folders, and GitHub repositories.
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
              {filtered.length > 0 && section === 'general' && <GeneralPane />}
              {filtered.length > 0 && section === 'reading' && <GeneralPane reading />}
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

function GeneralPane({ reading = false }: { reading?: boolean }) {
  const { theme, setTheme } = useTheme()
  const { showToc, setShowToc, style, setStyle } = useAppearance()
  const { highlight, setHighlight } = useHighlight()

  return (
    <section className="grid gap-8">
      <header className="grid gap-1">
        <h2 className="settings-pane-title">{reading ? 'Reading' : 'Appearance'}</h2>
        <p className="text-sm text-muted-foreground">
          {reading ? 'Make every note comfortable to read. Changes are saved automatically.' : 'Make this space your own. Changes are saved automatically.'}
        </p>
      </header>

      <div className="grid gap-1">
        {!reading && <PreferenceRow label="Color mode">
          <ToggleGroup
            type="single"
            size="sm"
            spacing={0}
            aria-label="Appearance"
            value={theme}
            onValueChange={(value) => value && setTheme(value as Theme)}
            className="segmented"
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
        </PreferenceRow>}

        {!reading && <PreferenceRow label="Style">
          <ToggleGroup
            type="single"
            size="sm"
            spacing={0}
            aria-label="Style"
            value={style}
            onValueChange={(value) => value && setStyle(value as AppStyle)}
            className="segmented"
          >
            {STYLES.map((option) => (
              <ToggleGroupItem key={option.id} value={option.id} aria-label={option.label} title={option.label}>
                {option.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </PreferenceRow>}

        {reading && <PreferenceRow label="Text size">
          <FontSizePicker />
        </PreferenceRow>}

        {reading && <div className="grid gap-3 border-b py-5">
          <span className="text-sm font-medium">Reading typeface</span>
          <TypefacePicker />
        </div>}

        {reading && <PreferenceRow label="On this page menu">
          <Switch checked={showToc} onCheckedChange={setShowToc} aria-label="Show the On this page menu beside notes" />
        </PreferenceRow>}

        {reading && <PreferenceRow label="Highlight color">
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
        </PreferenceRow>}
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
