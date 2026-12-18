import {
  Fragment,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from 'react'
import {
  ArrowRight,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  FileText,
  Folder,
  Pencil,
  Save,
  Trash2,
  Globe,
  List,
  Maximize2,
  Search,
  Minimize2,
  X,
} from '@/components/icons'

import { AppSidebar } from '@/components/app-sidebar'
import { GithubMark } from '@/components/github-mark.tsx'
import { FolderFileAccordion } from '@/components/folder-file-accordion'
import { CreateNoteDialog } from '@/components/create-note-dialog'
import { DeleteNoteDialog } from '@/components/delete-note-dialog'
import { RenameNoteDialog } from '@/components/rename-note-dialog'
import { BookmarksDialog } from '@/components/bookmarks-dialog'
import { SettingsDialog, type SectionId } from '@/components/settings-dialog'
import { QuickActions } from '@/components/quick-actions'
import { isTypingTarget, navigationShortcut } from '@/lib/navigation-shortcuts.ts'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'
import { Button } from '@/components/ui/button'
import { Toaster } from '@/components/ui/sonner'
import { toast } from 'sonner'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import {
  SidebarInset,
  SidebarProvider,
} from '@/components/ui/sidebar'
import { NoteEditor, type NoteEditorHandle } from '@/components/note-editor'
import { CodeEditor, type CodeEditorHandle } from '@/components/code-editor'
import { PlainText, type PlainTextHandle } from '@/components/plain-text'
import { FindBar } from '@/components/find-bar'
import { HtmlPreview, type HtmlPreviewHandle } from '@/components/html-preview'
import type { PreviewHeading } from '@/lib/html-preview.ts'
import { rewriteHtmlPreview } from '@/lib/html-preview.ts'
import { SearchCommand, ShortcutHint } from '@/components/search-command'
import { TabBar, TitleBarSidebarZone, type TabView } from '@/components/title-bar'
import { WindowControls } from '@/components/window-controls'
import {
  activeTab,
  closeTab,
  dropTabs,
  initialTabs,
  mapTabRoutes,
  moveTab,
  openTab,
  restoreTabs,
  serializeTabs,
  setActiveRoute,
  shiftActiveTab,
  stepTab,
  tabAt,
  tabShortcut,
  type TabsState,
} from '@/lib/tabs.ts'
import { Kbd } from '@/components/ui/kbd'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { HighlightProvider } from '@/lib/highlight-provider.tsx'
import { AppearanceProvider, useAppearance } from '@/lib/appearance-provider'
import { ThemeProvider } from '@/lib/theme'
import { movedPath, type MoveSource } from '@/lib/tree-move.ts'
import { bookmarkEntries, persistBookmarks, readBookmarks, toggleBookmark } from '@/lib/bookmarks.ts'
import { storageKey } from '@/lib/config.ts'
import { isDesktop } from '@/lib/desktop'
import type { CreatedNote } from '@/lib/desktop.ts'
import { fetchBrowserGithubNotes } from '@/lib/github-client.ts'
import { isGithubVirtualPath, topLevelLabels } from '@/lib/github-notes.ts'
import { CtrlKChord, isCancelEditShortcut, isEditNoteShortcut, isFullscreenShortcut, isNewNoteShortcut, isReloadFoldersShortcut, isSettingsShortcut } from '@/lib/key-chords'
import { isMobilePlatform } from '@/lib/title-bar.ts'
import { clearFindHighlight, collectText, revealInElement } from '@/lib/find-dom.ts'
import {
  isFindNextShortcut,
  isFindPrevShortcut,
  isFindShortcut,
  runFind,
  stepFindIndex,
  type FindResult,
} from '@/lib/find-in-page.ts'
import { attachedRootForDir, hoistedRootLabel, labelForRoot, labelNotesRoots } from '@/lib/notes-roots.ts'
import type { DeleteTarget } from '@/lib/note-delete.ts'
import type { NoteKind } from '@/lib/note-name.ts'
import type { RenameTarget } from '@/lib/note-rename.ts'
import { fileKind } from '@/lib/note-name.ts'
import { SplitPane } from '@/components/split-pane'
import { Toc, TocMobile, useToc, type TocItem } from '@/components/toc'
import {
  formatSplitWidth,
  loadSplitWidth,
  saveSplitWidth,
  splitWidthFromPointer,
} from '@/lib/split-width.ts'
import { toggleTaskInNote } from '@/lib/md-task.ts'
import { splitFrontmatter } from '@/lib/md-wysiwyg.ts'
import MarkdownView from './MarkdownView.tsx'
import {
  bundledContent,
  bundledRawPages,
  buildContent,
  countTopicPages,
  crumbsForRoute,
  dirForIndex,
  dirForRoute,
  hoistNavRoot,
  hrefForNode,
  neighbors,
  overviewNodes,
  pageByRoute,
  parseHash,
  routeFor,
  sectionForRoute,
  setHash,
  startupRoute,
  type Content,
  type NavDirNode,
  type NavNode,
  type NotePage,
  type Pages,
} from './content.ts'

type CreateState = { kind: NoteKind; parent: string }
// A new note being written before it has a name or a file.
type PendingNote = { parent: string }
// The save dialog for a pending note. `leaving` is set when it opened because
// the note is being left (it then offers Discard); `then` runs, unguarded, once
// the note is saved or discarded.
type SavePending = { leaving: boolean; then?: () => void }
// An unfinished edit parked in a tab the user stepped away from.
type TabSession = { pendingNote: PendingNote | null; editing: boolean; draft: string; dirty: boolean }

function sessionUnsaved(session: TabSession | undefined) {
  if (!session) return false
  return session.pendingNote ? Boolean(session.draft.trim()) : session.dirty
}

function pendingNotePage(parent: string): NotePage {
  return {
    file: parent ? `${parent}/untitled.md` : 'untitled.md',
    raw: '',
    route: '',
    title: 'New note',
    navLabel: 'New note',
    isIndex: false,
    order: 0,
    focus: '',
    cue: [],
    body: '',
    blurb: '',
  }
}

const PAGE_SHELL = 'mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-8'
const LAST_KEY = storageKey('last')
const TABS_KEY = storageKey('tabs')

function underPath(route: string, path: string) {
  return route === path || route.startsWith(`${path}/`)
}

function noteRelPath(file: string) {
  return file
}

function emptyContent(): Content {
  return { pages: {}, navTree: [], topicPages: [], topicCount: 0, githubLabels: [], githubNames: {} }
}

export default function App() {
  const desktop = isDesktop()
  const [content, setContent] = useState<Content>(() => (desktop ? emptyContent() : bundledContent))
  const [roots, setRoots] = useState<string[]>([])
  const [defaultRoot, setDefaultRoot] = useState('')
  const [loading, setLoading] = useState(desktop)
  const [loadError, setLoadError] = useState('')
  const [githubError, setGithubError] = useState('')
  const [refreshing, setRefreshing] = useState(false)
  const [routes, setRoutes] = useState(() => parseHash())
  const [searchOpen, setSearchOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [bookmarksOpen, setBookmarksOpen] = useState(false)
  const [settingsSection, setSettingsSection] = useState<SectionId>('theme')
  const [createState, setCreateState] = useState<CreateState | null>(null)
  const [pendingNote, setPendingNote] = useState<PendingNote | null>(null)
  const [savePending, setSavePending] = useState<SavePending | null>(null)
  const [tabState, setTabState] = useState<TabsState>(() => initialTabs(parseHash().route))
  const tabsRef = useRef(tabState)
  tabsRef.current = tabState
  const [tabSessions, setTabSessions] = useState<Record<string, TabSession>>({})
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null)
  const [renameTarget, setRenameTarget] = useState<RenameTarget | null>(null)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  const [bookmarks, setBookmarks] = useState<string[]>(readBookmarks)
  const [splitWidth, setSplitWidth] = useState(() => loadSplitWidth(localStorage))
  const contentRef = useRef<HTMLDivElement>(null)
  const splitRowRef = useRef<HTMLDivElement>(null)
  const editorRef = useRef<NoteEditorHandle | CodeEditorHandle | PlainTextHandle | null>(null)
  const chordRef = useRef<CtrlKChord | null>(null)
  const noteRawRef = useRef('')
  const taskWriteRef = useRef(Promise.resolve())
  if (!chordRef.current) chordRef.current = new CtrlKChord()

  const tree = content.navTree
  const defaultLabel = labelForRoot(roots, defaultRoot)
  const canCreateAtRoot = desktop && (Boolean(defaultLabel) || roots.length === 0)
  const route = routes.route
  const split = routes.split
  const page = pageByRoute(content.pages, route)
  const splitPage = split ? pageByRoute(content.pages, split) : null
  const showSplit = Boolean(split) && !loading && !loadError
  const folderOverview = !page ? dirForRoute(tree, route) : null
  const showingDashboard = !page && !folderOverview
  const section = sectionForRoute(tree, route)
  const crumbs = crumbsForRoute(tree, route)
  const { prev, next } = neighbors(tree, route)
  const last = localStorage.getItem(LAST_KEY)
  const previewFiles = useMemo(
    () => Object.fromEntries(Object.values(content.pages).map((item) => [item.file, item.raw])),
    [content.pages],
  )

  async function reloadNotes(refreshGithub = false) {
    setLoadError('')
    setGithubError('')
    try {
      if (window.desktop?.listNotes) {
        // List first: it can re-point or detach folders that moved on disk.
        const snapshot = await window.desktop.listNotes(refreshGithub)
        let currentRoots = roots
        if (window.desktop.getNotesRoots) {
          currentRoots = await window.desktop.getNotesRoots()
          setRoots(currentRoots)
        }
        let currentDefault = defaultRoot
        if (window.desktop.getDefaultNotesRoot) {
          currentDefault = await window.desktop.getDefaultNotesRoot()
          setDefaultRoot(currentDefault)
        }
        const built = buildContent(snapshot.files, {
          githubFiles: snapshot.githubFiles,
          githubNames: snapshot.githubNames,
          localRootLabels: labelNotesRoots(currentRoots).map((item) => item.label),
        })
        setContent({
          ...built,
          navTree: hoistNavRoot(
            built.navTree,
            hoistedRootLabel(currentRoots, currentDefault, built.githubLabels.length),
          ),
        })
        if (window.desktop.getGithubSyncErrors) {
          const errors = await window.desktop.getGithubSyncErrors()
          setGithubError(errors.map((item) => item.message).filter(Boolean).join(' '))
        }
        return
      }
      const github = await fetchBrowserGithubNotes(topLevelLabels(bundledRawPages))
      setContent(
        buildContent(
          { ...github.files, ...bundledRawPages },
          { githubFiles: github.githubFiles, githubNames: github.githubNames },
        ),
      )
      setGithubError(github.errors.map((item) => item.message).filter(Boolean).join(' '))
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Could not read notes')
      setContent(emptyContent())
    } finally {
      setLoading(false)
    }
  }

  async function refreshFolders() {
    if (refreshing) return
    setRefreshing(true)
    try {
      await reloadNotes(true)
    } finally {
      setRefreshing(false)
    }
  }

  useEffect(() => {
    reloadNotes()
  }, [desktop])

  useEffect(() => {
    const onHash = () => setRoutes(parseHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  useEffect(() => {
    contentRef.current?.scrollTo(0, 0)
  }, [route])

  // Remember the last note opened (not folders or the dashboard), to reopen it next time.
  useEffect(() => {
    if (page?.route) localStorage.setItem(LAST_KEY, page.route)
  }, [page?.route])

  // Once the notes have loaded, reopen the tabs from last time (dropping any whose
  // note is gone). With none saved, reopen the last note if the app started on the dashboard.
  const restoredRef = useRef(false)
  useEffect(() => {
    if (loading || loadError || restoredRef.current) return
    restoredRef.current = true
    const exists = (target: string) => Boolean(pageByRoute(content.pages, target) || dirForRoute(tree, target))
    const saved = restoreTabs(localStorage.getItem(TABS_KEY), exists)
    if (saved) {
      let next = saved
      if (route) {
        const open = saved.tabs.find((tab) => tab.route === route)
        next = open ? { ...saved, active: open.id } : openTab(saved, route)
      }
      setTabState(next)
      const target = activeTab(next).route
      if (target !== route) applyRoutes(target, split)
      return
    }
    const last = startupRoute(route, localStorage.getItem(LAST_KEY), content.pages)
    if (last) applyRoutes(last, split)
  }, [loading, loadError, content.pages])

  // The active tab follows the current route.
  useEffect(() => {
    setTabState((current) => setActiveRoute(current, route))
  }, [route])

  useEffect(() => {
    if (restoredRef.current) localStorage.setItem(TABS_KEY, serializeTabs(tabState))
  }, [tabState])

  // Forget parked edits of tabs that closed some other way (deleted notes, removed folders).
  useEffect(() => {
    setTabSessions((current) => {
      const ids = Object.keys(current).filter((id) => !tabState.tabs.some((tab) => tab.id === id))
      if (!ids.length) return current
      const next = { ...current }
      for (const id of ids) delete next[id]
      return next
    })
  }, [tabState])

  useEffect(() => {
    noteRawRef.current = page?.raw || ''
  }, [page?.file, page?.raw])

  useEffect(() => {
    if (!editing || dirty || pendingNote) return
    setDraft(page?.raw || '')
  }, [editing, dirty, pendingNote, page?.file, page?.raw])

  useEffect(() => {
    function onKey(event: globalThis.KeyboardEvent) {
      if (event.defaultPrevented) return
      const navigation = navigationShortcut(event, isTypingTarget(event.target))
      const inDialog = event.target instanceof Element && event.target.closest('[role="dialog"]')
      const tabKey = desktop ? tabShortcut(event) : null
      if (tabKey && !inDialog) {
        event.preventDefault()
        if (tabKey.action === 'new' && !event.repeat) newTab()
        if (tabKey.action === 'close' && !event.repeat) closeTabById(tabsRef.current.active)
        if (tabKey.action === 'next' || tabKey.action === 'prev') {
          selectTab(stepTab(tabsRef.current, tabKey.action === 'next' ? 1 : -1).id)
        }
        if (tabKey.action === 'move') updateTabs(shiftActiveTab(tabsRef.current, tabKey.step))
        if (tabKey.action === 'goto') {
          const tab = tabAt(tabsRef.current, tabKey.index)
          if (tab) selectTab(tab.id)
        }
        return
      }
      if (navigation === 'guide' && (!inDialog || settingsOpen)) {
        event.preventDefault()
        if (event.repeat) return
        if (settingsOpen && settingsSection === 'shortcuts') setSettingsOpen(false)
        else openSettings('shortcuts')
        return
      }
      if (navigation === 'bookmarks' && (!inDialog || bookmarksOpen)) {
        event.preventDefault()
        if (event.repeat || (!bookmarksOpen && !confirmLeave())) return
        setBookmarksOpen((open) => !open)
        return
      }
      if (!inDialog && ['dashboard', 'bookmark'].includes(navigation || '')) {
        event.preventDefault()
        if (event.repeat) return
        if (navigation === 'dashboard') go('')
        if (navigation === 'bookmark' && page) toggleBookmarked(page.file)
        return
      }
      if (isSettingsShortcut(event)) {
        event.preventDefault()
        if (settingsOpen) setSettingsOpen(false)
        else openSettings('theme')
        return
      }
      if (isReloadFoldersShortcut(event)) {
        event.preventDefault()
        void refreshFolders()
        return
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
        if (!editing) return
        event.preventDefault()
        saveDraft()
        return
      }
      if (isCancelEditShortcut(event) && editing) {
        if (searchOpen) return
        if (event.target instanceof Element && event.target.closest('[role="dialog"]')) return
        event.preventDefault()
        cancelEditing()
        return
      }
      if (desktop && canCreateAtRoot && isNewNoteShortcut(event)) {
        event.preventDefault()
        createQuickNote()
        return
      }
      if (desktop) {
        const handled = chordRef.current?.handle(event, {
          searchOpen,
          onSearch: () => setSearchOpen((open) => !open),
          onOpenFolder: () => {
            setSearchOpen(false)
            addNotesFolder().catch((err: unknown) => {
              toast.error(err instanceof Error ? err.message : 'Could not add that folder')
            })
          },
        })
        if (handled) return
      }
      if (!(event.target instanceof HTMLElement)) return
      if (inDialog || isTypingTarget(event.target)) return
      if (isEditNoteShortcut(event) && desktop && page && !page.readonly) {
        event.preventDefault()
        if (editing) cancelEditing()
        else startEditing()
        return
      }
      if (event.key === '/') {
        event.preventDefault()
        setSearchOpen((open) => !open)
      }
      if (event.key === '[' && prev) go(prev.route)
      if (event.key === ']' && next) go(next.route)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [prev, next, route, split, editing, dirty, draft, page, desktop, searchOpen, settingsOpen, settingsSection, bookmarksOpen, canCreateAtRoot, defaultLabel, refreshing, pendingNote])

  useEffect(() => {
    return () => chordRef.current?.dispose()
  }, [])

  useEffect(() => {
    function onLeave(event: BeforeUnloadEvent) {
      if (!dirty && !Object.values(tabSessions).some(sessionUnsaved)) return
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', onLeave)
    return () => window.removeEventListener('beforeunload', onLeave)
  }, [dirty, tabSessions])

  // Whether the current view may be left now. Leaving a new note that has text
  // in it opens the save dialog instead; `retry` runs after it is saved or discarded.
  function confirmLeave(retry?: () => void) {
    if (pendingNote) {
      const latest = editorRef.current?.flush?.() ?? draft
      if (!latest.trim()) {
        closePendingNote()
        return true
      }
      setDraft(latest)
      setSavePending({ leaving: true, then: retry })
      return false
    }
    if (!dirty) return true
    return window.confirm('Discard unsaved changes?')
  }

  function openSettings(section: SectionId) {
    if (!settingsOpen && !confirmLeave(() => openSettings(section))) return
    setSettingsSection(section)
    setSettingsOpen(true)
  }

  function closePendingNote() {
    setPendingNote(null)
    setSavePending(null)
    setEditing(false)
    setDirty(false)
    setDraft('')
  }

  function startPendingNote(parent: string, force = false) {
    if (!force && !confirmLeave(() => startPendingNote(parent, true))) return
    setPendingNote({ parent })
    setDraft('')
    setDirty(false)
    setEditing(true)
  }

  function applyRoutes(nextRoute: string, nextSplit = split) {
    const cleanSplit = nextSplit === nextRoute ? '' : nextSplit
    setHash(nextRoute, cleanSplit)
    setRoutes({ route: nextRoute, split: cleanSplit })
  }

  function go(nextRoute: string) {
    if (!confirmLeave(() => goNow(nextRoute))) return
    goNow(nextRoute)
  }

  function goNow(nextRoute: string) {
    setPendingNote(null)
    setEditing(false)
    setDirty(false)
    applyRoutes(nextRoute)
  }

  function updateTabs(next: TabsState) {
    tabsRef.current = next
    setTabState(next)
  }

  // Park the active tab's unfinished edit (a new note, or changes to a note) so
  // the user can work in another tab and come back to it later.
  function stashActiveSession() {
    const id = tabsRef.current.active
    const latest = editing ? (editorRef.current?.flush?.() ?? draft) : draft
    const session: TabSession = { pendingNote, editing, draft: latest, dirty }
    setTabSessions((current) => {
      const next = { ...current }
      if (pendingNote || editing) next[id] = session
      else delete next[id]
      return next
    })
    setSavePending(null)
  }

  function restoreSession(id: string) {
    const session = tabSessions[id]
    if (!session) return
    setTabSessions((current) => {
      const next = { ...current }
      delete next[id]
      return next
    })
    setPendingNote(session.pendingNote)
    setEditing(session.editing)
    setDraft(session.draft)
    setDirty(session.dirty)
  }

  function selectTab(id: string) {
    if (id === tabsRef.current.active) return
    const tab = tabsRef.current.tabs.find((item) => item.id === id)
    if (!tab) return
    stashActiveSession()
    updateTabs({ ...tabsRef.current, active: id })
    goNow(tab.route)
    restoreSession(id)
  }

  function newTab(nextRoute = '') {
    stashActiveSession()
    updateTabs(openTab(tabsRef.current, nextRoute))
    goNow(nextRoute)
  }

  function closeTabById(id: string) {
    if (id !== tabsRef.current.active) {
      // A tab holding unsaved work comes to the front first, so closing it asks to save.
      if (sessionUnsaved(tabSessions[id])) {
        selectTab(id)
        return
      }
      dropSession(id)
      updateTabs(closeTab(tabsRef.current, id))
      return
    }
    if (!confirmLeave(() => closeTabNow(id))) return
    closeTabNow(id)
  }

  function closeTabNow(id: string) {
    const next = closeTab(tabsRef.current, id)
    updateTabs(next)
    goNow(activeTab(next).route)
    if (next.active !== id) restoreSession(next.active)
  }

  function dropSession(id: string) {
    setTabSessions((current) => {
      if (!(id in current)) return current
      const next = { ...current }
      delete next[id]
      return next
    })
  }

  function openSplit(nextSplit: string) {
    if (nextSplit === route) return
    applyRoutes(route, nextSplit)
  }

  function closeSplit() {
    applyRoutes(route, '')
  }

  function startSplitDrag(event: ReactPointerEvent<HTMLDivElement>) {
    const row = splitRowRef.current
    if (!row) return
    event.preventDefault()
    const startX = event.clientX
    const startWidth = splitWidth
    const containerPx = row.getBoundingClientRect().width
    const widthAt = (clientX: number) =>
      splitWidthFromPointer(startWidth, clientX - startX, containerPx)
    const onMove = (moved: globalThis.PointerEvent) => setSplitWidth(widthAt(moved.clientX))
    const onUp = (up: globalThis.PointerEvent) => {
      const next = widthAt(up.clientX)
      setSplitWidth(next)
      saveSplitWidth(localStorage, next)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }

  function swapPanes() {
    if (!split) return
    if (!confirmLeave()) return
    setEditing(false)
    setDirty(false)
    applyRoutes(split, route)
  }

function startEditing() {
    if (page?.readonly) return
    setDraft(page?.raw || '')
    setDirty(false)
    setEditing(true)
  }

  function cancelEditing() {
    if (!editing) return
    if (pendingNote) {
      confirmLeave()
      return
    }
    if (!confirmLeave()) return
    setDraft(page?.raw || '')
    setDirty(false)
    setEditing(false)
  }

  async function saveDraft() {
    if (pendingNote) {
      const latest = editorRef.current?.flush?.() ?? draft
      setDraft(latest)
      if (latest.trim()) setSavePending({ leaving: false })
      return
    }
    if (!page || !window.desktop?.writeNote) return
    const latest = editorRef.current?.flush?.() ?? draft
    setDraft(latest)
    setSaving(true)
    try {
      await window.desktop.writeNote(page.file, latest)
      await reloadNotes()
      setDirty(false)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save the note')
    } finally {
      setSaving(false)
    }
  }

  function toggleTask(index: number) {
    if (!page || page.readonly || !window.desktop?.writeNote) return
    const nextRaw = toggleTaskInNote(noteRawRef.current, index)
    if (nextRaw === noteRawRef.current) return
    noteRawRef.current = nextRaw
    const { body } = splitFrontmatter(nextRaw)
    const file = page.file
    setContent((current) => {
      const currentPage = current.pages[file]
      if (!currentPage) return current
      return {
        ...current,
        pages: {
          ...current.pages,
          [file]: { ...currentPage, raw: nextRaw, body },
        },
      }
    })
    const write = window.desktop.writeNote
    taskWriteRef.current = taskWriteRef.current.then(async () => {
      try {
        await write(file, noteRawRef.current)
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Could not save the note')
        await reloadNotes()
      }
    })
  }

  function toggleBookmarked(file: string) {
    setBookmarks((current) => persistBookmarks(toggleBookmark(current, file)))
  }

  async function addNotesFolder() {
    if (!window.desktop?.pickNotesFolder || !window.desktop?.setNotesRoots) return
    const picked = await window.desktop.pickNotesFolder()
    if (!picked) return
    const current = window.desktop.getNotesRoots
      ? await window.desktop.getNotesRoots()
      : roots
    if (current.some((root) => root === picked)) return
    await window.desktop.setNotesRoots([...current, picked])
    await reloadNotes()
  }

  async function removeNotesFolder(dir: string) {
    if (!window.desktop?.setNotesRoots) return
    if (!confirmLeave()) return
    const labeled = labelNotesRoots(roots)
    const removed = labeled.find((item) => item.root === dir)
    const gone = (target: string) =>
      Boolean(removed) && Boolean(target) && underPath(target, removed!.label)
    const lastFolder = roots.length <= 1
    await window.desktop.setNotesRoots(roots.filter((root) => root !== dir))
    setEditing(false)
    setDirty(false)
    await reloadNotes()
    const nextTabs = dropTabs(tabsRef.current, (target) => lastFolder || gone(target))
    updateTabs(nextTabs)
    const nextRoute = activeTab(nextTabs).route
    const nextSplit = lastFolder || gone(split) ? '' : split
    if (nextRoute !== route || nextSplit !== split) applyRoutes(nextRoute, nextSplit)
  }

  async function handleCreated(created: CreatedNote) {
    await reloadNotes()
    const nextRoute = routeFor(created.file)
    applyRoutes(nextRoute)
    setDraft(created.raw)
    setDirty(false)
    setEditing(true)
  }

  function createQuickNote() {
    if (!window.desktop?.createNote) return
    startPendingNote(defaultLabel)
  }

  async function handlePendingSaved(created: CreatedNote) {
    const { leaving = false, then } = savePending || {}
    setPendingNote(null)
    setSavePending(null)
    if (then) {
      // Saved on the way to somewhere else: go on there.
      setEditing(false)
      setDirty(false)
      setDraft('')
      await reloadNotes()
      then()
      return
    }
    await handleCreated(created)
    if (leaving) setEditing(false)
  }

  function requestDelete(target: DeleteTarget) {
    if (!confirmLeave()) return
    setDeleteTarget(target)
  }

  function requestRename(target: RenameTarget) {
    if (!confirmLeave()) return
    setRenameTarget(target)
  }

  async function handleRenamed(target: RenameTarget, result: { file?: string; path?: string }) {
    setEditing(false)
    setDirty(false)
    await reloadNotes()
    const renamed = (current: string, currentFile: string | undefined) => {
      if (target.kind === 'note' && result.file && currentFile === target.file) {
        return routeFor(result.file)
      }
      if (target.kind === 'folder' && result.path && current && underPath(current, target.path)) {
        return `${result.path}${current.slice(target.path.length)}`
      }
      return current
    }
    // Other tabs showing the renamed note, or anything in the renamed folder, follow it.
    updateTabs(
      mapTabRoutes(tabsRef.current, (tabRoute) => {
        if (target.kind === 'note') {
          return result.file && tabRoute === routeFor(target.file) ? routeFor(result.file) : tabRoute
        }
        return result.path && tabRoute && underPath(tabRoute, target.path)
          ? `${result.path}${tabRoute.slice(target.path.length)}`
          : tabRoute
      }),
    )
    const nextRoute = renamed(route, page?.file)
    const nextSplit = renamed(split, splitPage?.file)
    if (nextRoute !== route || nextSplit !== split) applyRoutes(nextRoute, nextSplit)
    setRenameTarget(null)
  }

  async function moveItem(source: MoveSource, to: string) {
    if (!window.desktop || !confirmLeave()) return
    try {
      const from = source.kind === 'note' ? source.file : source.path
      const dest =
        source.kind === 'note'
          ? (await window.desktop.moveNote({ file: source.file, to })).file
          : (await window.desktop.moveFolder({ path: source.path, to })).path
      if (dest === from) return
      setEditing(false)
      setDirty(false)
      setBookmarks((current) => persistBookmarks(current.map((file) => movedPath(file, from, dest))))
      await reloadNotes()
      const moved = (current: string, currentFile: string | undefined) => {
        if (source.kind === 'note') return currentFile === source.file ? routeFor(dest) : current
        return current && underPath(current, source.path) ? movedPath(current, source.path, dest) : current
      }
      updateTabs(
        mapTabRoutes(tabsRef.current, (tabRoute) => {
          if (source.kind === 'note') return tabRoute === routeFor(source.file) ? routeFor(dest) : tabRoute
          return tabRoute && underPath(tabRoute, source.path) ? movedPath(tabRoute, source.path, dest) : tabRoute
        }),
      )
      const nextRoute = moved(route, page?.file)
      const nextSplit = moved(split, splitPage?.file)
      if (nextRoute !== route || nextSplit !== split) applyRoutes(nextRoute, nextSplit)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err || 'Could not move that item'))
    }
  }

  async function handleDeleted(target: DeleteTarget) {
    const folderPath = target?.kind === 'folder' ? target.path : ''
    const deletedFile = target?.kind === 'note' ? target.file : ''
    const dropped = (current: string, currentFile: string | undefined) =>
      Boolean(
        (folderPath && current && underPath(current, folderPath)) ||
          (deletedFile && currentFile === deletedFile),
      )
    setEditing(false)
    setDirty(false)
    await reloadNotes()
    // Tabs showing the deleted note, or anything in the deleted folder, close.
    const nextTabs = dropTabs(tabsRef.current, (tabRoute) =>
      Boolean((folderPath && underPath(tabRoute, folderPath)) || (deletedFile && tabRoute === routeFor(deletedFile))),
    )
    updateTabs(nextTabs)
    const nextRoute = dropped(route, page?.file) && activeTab(nextTabs).route === route ? '' : activeTab(nextTabs).route
    const nextSplit = dropped(split, splitPage?.file) ? '' : split
    if (nextRoute !== route || nextSplit !== split) applyRoutes(nextRoute, nextSplit)
    setDeleteTarget(null)
  }

  const tabViews: TabView[] = tabState.tabs.map((tab) => {
    const isActive = tab.id === tabState.active
    if (isActive && pendingNote) return { id: tab.id, title: 'New note', kind: 'note', dirty: Boolean(draft.trim()) }
    const parked = isActive ? undefined : tabSessions[tab.id]
    if (parked?.pendingNote) return { id: tab.id, title: 'New note', kind: 'note', dirty: sessionUnsaved(parked) }
    if (!tab.route) return { id: tab.id, title: 'Dashboard', kind: 'dashboard' }
    const tabPage = pageByRoute(content.pages, tab.route)
    if (tabPage) {
      return {
        id: tab.id,
        title: tabPage.navLabel || tabPage.title,
        kind: tabPage.isIndex ? 'folder' : 'note',
        dirty: isActive ? dirty : sessionUnsaved(parked),
      }
    }
    const dir = dirForRoute(tree, tab.route)
    return { id: tab.id, title: dir?.label || tab.route.split('/').pop() || tab.route, kind: 'folder' }
  })

  return (
    <ThemeProvider>
      <AppearanceProvider>
      <HighlightProvider>
        <TooltipProvider>
        <SidebarProvider className="h-svh flex-col overflow-hidden">
          <header className="titlebar relative z-20 flex shrink-0 items-stretch border-b bg-background">
            <div className="titlebar-inner flex min-w-0 flex-1 items-center">
              <TitleBarSidebarZone onSearch={() => setSearchOpen(true)} />
              <TabBar
                tabs={tabViews}
                active={tabState.active}
                onSelect={selectTab}
                onClose={closeTabById}
                onNew={() => newTab()}
                onMove={(id: string, to: number) => updateTabs(moveTab(tabsRef.current, id, to))}
              />
              <WindowControls />
            </div>
          </header>
          <div className="flex min-h-0 min-w-0 flex-1 overflow-hidden">
          <AppSidebar
            tree={tree}
            route={route}
            bookmarks={bookmarks}
            bookmarkItems={bookmarkEntries(bookmarks, content.pages)}
            onGo={go}
            onOpenSplit={openSplit}
            canCreate={desktop}
            canCreateAtRoot={canCreateAtRoot}
            roots={roots}
            githubLabels={content.githubLabels}
            onCreate={(next: CreateState) => {
              if (isGithubVirtualPath(next.parent, content.githubLabels)) return
              if (next.kind === 'note') {
                startPendingNote(next.parent || defaultLabel)
                return
              }
              if (!confirmLeave()) return
              setCreateState({
                ...next,
                parent: next.parent || defaultLabel,
              })
            }}
            onDelete={
              desktop
                ? (target: DeleteTarget) => {
                    const targetPath = target.kind === 'folder' ? target.path : target.file
                    if (isGithubVirtualPath(targetPath, content.githubLabels)) return
                    requestDelete(target)
                  }
                : undefined
            }
            onRename={
              desktop
                ? (target: RenameTarget) => {
                    const targetPath = target.kind === 'folder' ? target.path : target.file
                    if (isGithubVirtualPath(targetPath, content.githubLabels)) return
                    requestRename(target)
                  }
                : undefined
            }
            onRemoveRoot={desktop ? removeNotesFolder : undefined}
            onOpenBookmarks={() => {
              if (!confirmLeave()) return
              setBookmarksOpen(true)
            }}
            onMove={desktop ? moveItem : undefined}
            onOpenTab={(target: string) => newTab(target)}
          />
          <SidebarInset className="min-h-0 overflow-hidden">
            <div ref={splitRowRef} className="flex min-h-0 flex-1">
              <div
                ref={contentRef}
                data-note-content
                tabIndex={-1}
                role="region"
                aria-label="Note content"
                className={`relative min-h-0 min-w-0 ${
                  showSplit ? 'w-full flex-1 md:w-(--split-main) md:flex-none' : 'flex-1'
                } overflow-auto outline-none`}
                style={
                  showSplit
                    ? ({ '--split-main': formatSplitWidth(splitWidth) } as CSSProperties)
                    : undefined
                }
              >
                {!loading && !loadError && !pendingNote && crumbs.length > 0 ? (
                  <div className="workspace-crumbs mx-auto w-full max-w-5xl px-6 pt-4 xl:max-w-6xl">
                    <Breadcrumb>
                      <BreadcrumbList>
                        <BreadcrumbItem>
                          {showingDashboard ? (
                            <BreadcrumbPage>Dashboard</BreadcrumbPage>
                          ) : (
                            <BreadcrumbLink
                              href="#/"
                              onClick={(event) => {
                                event.preventDefault()
                                go('')
                              }}
                            >
                              Dashboard
                            </BreadcrumbLink>
                          )}
                        </BreadcrumbItem>
                        {crumbs.map((crumb, index) => {
                          const lastCrumb = index === crumbs.length - 1
                          const href = crumb.page?.route || crumb.path
                          return (
                            <Fragment key={crumb.id}>
                              <BreadcrumbSeparator />
                              <BreadcrumbItem>
                                {lastCrumb ? (
                                  <BreadcrumbPage className="truncate">{crumb.label}</BreadcrumbPage>
                                ) : (
                                  <BreadcrumbLink
                                    href={`#/${href}`}
                                    onClick={(event) => {
                                      event.preventDefault()
                                      go(href)
                                    }}
                                  >
                                    {crumb.label}
                                  </BreadcrumbLink>
                                )}
                              </BreadcrumbItem>
                            </Fragment>
                          )
                        })}
                      </BreadcrumbList>
                    </Breadcrumb>
                  </div>
                ) : null}
                {loading ? (
                  <div className={PAGE_SHELL}>
                    <p className="text-sm text-muted-foreground">Loading notes…</p>
                  </div>
                ) : loadError ? (
                  <div className={PAGE_SHELL}>
                    <p className="text-sm text-destructive">{loadError}</p>
                    <p className="text-sm text-muted-foreground">
                      Open Settings and point the app at a smaller folder of notes.
                    </p>
                  </div>
                ) : pendingNote ? (
                  <Article
                    key={tabState.active}
                    page={pendingNotePage(pendingNote.parent)}
                    files={previewFiles}
                    folder={null}
                    section={null}
                    prev={null}
                    next={null}
                    onGo={go}
                    desktop={desktop}
                    editing
                    autoFocus
                    draft={draft}
                    dirty={Boolean(draft.trim())}
                    saving={false}
                    onDraftChange={(value: string) => {
                      setDraft(value)
                      setDirty(Boolean(value.trim()))
                    }}
                    onEdit={() => {}}
                    onCancel={cancelEditing}
                    editorRef={editorRef}
                    onSave={saveDraft}
                  />
                ) : !page ? (
                  <Dashboard
                    key={route}
                    last={last}
                    onOpen={go}
                    tree={tree}
                    nodes={overviewNodes(tree, route)}
                    pages={content.pages}
                    topicCount={folderOverview ? countTopicPages(folderOverview) : content.topicCount}
                    folder={folderOverview}
                    githubLabels={content.githubLabels}
                  />
                ) : (
                  <Article
                    page={page}
                    files={previewFiles}
                    folder={page.isIndex ? dirForIndex(tree, page) : null}
                    section={section}
                    prev={prev}
                    next={next}
                    onGo={go}
                    onOpenSplit={openSplit}
                    desktop={desktop}
                    editing={editing}
                    readonly={Boolean(page.readonly)}
                    draft={draft}
                    dirty={dirty}
                    saving={saving}
                    onDraftChange={(value: string) => {
                      setDraft(value)
                      setDirty(value !== (page.raw || ''))
                    }}
                    onEdit={startEditing}
                    onCancel={cancelEditing}
                    editorRef={editorRef}
                    onSave={saveDraft}
                    onDelete={
                      desktop && !page.readonly
                        ? () => {
                            if (page.isIndex) {
                              const currentFolder = dirForIndex(tree, page)
                              requestDelete({
                                kind: 'folder',
                                name: currentFolder?.label || page.title,
                                path: currentFolder?.path || page.route,
                                expectedNames: [currentFolder?.label || page.title],
                              })
                              return
                            }
                            requestDelete({
                              kind: 'note',
                              name: page.navLabel || page.title,
                              file: page.file,
                            })
                          }
                        : undefined
                    }
                    bookmarked={!page.isIndex && bookmarks.includes(page.file)}
                    onToggleBookmark={
                      page.isIndex ? undefined : () => toggleBookmarked(page.file)
                    }
                    onToggleTask={
                      desktop && !page.readonly ? (index: number) => toggleTask(index) : undefined
                    }
                    onRename={
                      desktop &&
                      !page.readonly &&
                      !(
                        page.isIndex &&
                        attachedRootForDir(roots, dirForIndex(tree, page)?.path || page.route)
                      )
                        ? () => {
                            if (page.isIndex) {
                              const currentFolder = dirForIndex(tree, page)
                              requestRename({
                                kind: 'folder',
                                name: currentFolder?.label || page.title,
                                path: currentFolder?.path || page.route,
                              })
                              return
                            }
                            requestRename({
                              kind: 'note',
                              name: page.navLabel || page.title,
                              file: page.file,
                            })
                          }
                        : undefined
                    }
                  />
                )}
              </div>
              {showSplit ? (
                <>
                  <div
                    role="separator"
                    aria-orientation="vertical"
                    aria-label="Resize split view"
                    className="hidden w-1 shrink-0 cursor-col-resize bg-border transition-colors hover:bg-primary/40 md:block"
                    onPointerDown={startSplitDrag}
                  />
                  <div className="hidden min-h-0 min-w-0 flex-1 md:flex">
                    <SplitPane
                      page={splitPage}
                      route={split}
                      files={previewFiles}
                      onGo={go}
                      onOpenSplit={openSplit}
                      onSwap={swapPanes}
                      onClose={closeSplit}
                    />
                  </div>
                </>
              ) : null}
            </div>
          </SidebarInset>
          </div>
          <QuickActions
            refreshing={refreshing}
            onReload={() => void refreshFolders()}
            onOpenSettings={() => openSettings('theme')}
          />
          <SearchCommand
            open={searchOpen}
            onOpenChange={setSearchOpen}
            onGo={go}
            tree={tree}
            listenShortcut={!desktop}
          />
          <BookmarksDialog
            open={bookmarksOpen}
            onOpenChange={setBookmarksOpen}
            entries={bookmarkEntries(bookmarks, content.pages)}
            onOpen={go}
            onRemove={toggleBookmarked}
          />
          <SettingsDialog
            open={settingsOpen}
            onOpenChange={setSettingsOpen}
            section={settingsSection}
            onSectionChange={setSettingsSection}
            githubError={githubError}
            onSaved={async () => {
              setEditing(false)
              setDirty(false)
              await reloadNotes(true)
            }}
          />
          <CreateNoteDialog
            open={Boolean(createState)}
            onOpenChange={(open: boolean) => {
              if (!open) setCreateState(null)
            }}
            kind={createState?.kind}
            parent={createState?.parent || ''}
            rootParent={defaultLabel}
            onCreated={handleCreated}
          />
          <CreateNoteDialog
            open={Boolean(savePending && pendingNote)}
            onOpenChange={(open: boolean) => {
              if (!open) setSavePending(null)
            }}
            parent={pendingNote?.parent || ''}
            rootParent={defaultLabel}
            draft={draft}
            onCreated={(created: CreatedNote) => void handlePendingSaved(created)}
            onDiscard={
              savePending?.leaving
                ? () => {
                    const then = savePending.then
                    closePendingNote()
                    then?.()
                  }
                : undefined
            }
          />
          <DeleteNoteDialog
            open={Boolean(deleteTarget)}
            onOpenChange={(open: boolean) => {
              if (!open) setDeleteTarget(null)
            }}
            target={deleteTarget}
            onDeleted={handleDeleted}
          />
          <RenameNoteDialog
            open={Boolean(renameTarget)}
            onOpenChange={(open: boolean) => {
              if (!open) setRenameTarget(null)
            }}
            target={renameTarget}
            onRenamed={handleRenamed}
          />
        </SidebarProvider>
        </TooltipProvider>
        <Toaster position="bottom-center" />
      </HighlightProvider>
      </AppearanceProvider>
    </ThemeProvider>
  )
}

const LIBRARY_PAGE_SIZE = 12

function Dashboard({
  last,
  onOpen,
  tree,
  nodes,
  pages,
  topicCount,
  folder,
  githubLabels = [],
}: {
  last: string | null
  onOpen: (route: string) => void
  tree: NavNode[]
  nodes: NavNode[]
  pages: Pages
  topicCount: number
  folder: NavDirNode | null
  githubLabels?: string[]
}) {
  const lastPage = !folder && last ? pageByRoute(pages, last) : null
  const lastSection = !folder && last ? sectionForRoute(tree, last) : null
  const isGithubRepo = Boolean(folder && githubLabels.includes(folder.path))

  const recentPages = Object.values(pages).filter((item) => !item.isIndex).slice(0, 5)
  const [query, setQuery] = useState('')
  const [pageIndex, setPageIndex] = useState(0)
  const needle = query.trim().toLowerCase()
  const filteredNodes = needle
    ? nodes.filter((node) => `${node.label} ${node.type === 'dir' ? node.focus ?? '' : node.page.blurb ?? ''}`.toLowerCase().includes(needle))
    : nodes
  const pageCount = Math.max(1, Math.ceil(filteredNodes.length / LIBRARY_PAGE_SIZE))
  const currentPage = Math.min(pageIndex, pageCount - 1)
  const visibleNodes = filteredNodes.slice(currentPage * LIBRARY_PAGE_SIZE, (currentPage + 1) * LIBRARY_PAGE_SIZE)

  return (
    <div className={`${PAGE_SHELL} workspace-home`}>
      <header className="workspace-heading">
        <div>
          <h1>{folder ? folder.label : 'Your workspace'}{isGithubRepo && <GithubMark className="size-4" />}</h1>
          <p>{folder ? folder.focus || 'Browse the files in this folder.' : 'A little space for everything you’re thinking about.'}</p>
        </div>
        <span className="workspace-count">{topicCount} {topicCount === 1 ? 'file' : 'files'}</span>
      </header>

      {last && lastPage && (
        <button type="button" className="continue-note" onClick={() => onOpen(last)}>
          <span className="library-file-icon"><FileText aria-hidden className="size-4" /></span>
          <span className="flex min-w-0 flex-1 items-baseline gap-2">
            <strong className="truncate">{lastPage.title}</strong>
            {lastSection && <span className="shrink-0 text-muted-foreground">{lastSection.label}</span>}
          </span>
          <span className="continue-action">Continue reading <ArrowRight aria-hidden className="size-3.5" /></span>
        </button>
      )}

      <section aria-labelledby="workspace-library-title" className="workspace-library">
        <div className="workspace-section-heading">
          <h2 id="workspace-library-title">
            {folder ? 'In this folder' : 'Library'}
            <span className="section-count">{filteredNodes.length === nodes.length ? nodes.length : `${filteredNodes.length}/${nodes.length}`}</span>
          </h2>
          {nodes.length > 6 && (
            <InputGroup className="library-search">
              <InputGroupAddon><Search aria-hidden /></InputGroupAddon>
              <InputGroupInput
                type="search"
                value={query}
                onChange={(event) => { setQuery(event.target.value); setPageIndex(0) }}
                placeholder={folder ? 'Filter this folder' : 'Filter library'}
                aria-label="Filter library"
              />
            </InputGroup>
          )}
        </div>
        <div className="library-grid">
          {visibleNodes.map((node) => {
            const href = hrefForNode(node)
            const isDir = node.type === 'dir'
            const preview = isDir ? node.focus : node.page.blurb
            const count = isDir ? countTopicPages(node) : 0
            const subfolders = isDir ? node.children.filter((child) => child.type === 'dir').length : 0
            const Icon = isDir ? Folder : FileText
            return (
              <button key={node.id} type="button" className="library-card" onClick={() => href && onOpen(href)}>
                <span className="library-card-top">
                  <span className={`library-file-icon ${isDir ? 'is-folder' : ''}`}><Icon className="size-4" /></span>
                  <span className="min-w-0 flex-1">
                    <strong className="library-card-title">{node.label}</strong>
                    <span className="library-card-preview">{preview || (isDir ? 'No description yet.' : node.page.file)}</span>
                  </span>
                </span>
                <span className="library-card-footer">
                  <span className="library-card-badge">{isDir ? `${count} ${count === 1 ? 'file' : 'files'}` : fileKindLabel(node.page.file)}</span>
                  {isDir && subfolders > 0 && <span className="library-card-meta">{subfolders} {subfolders === 1 ? 'subfolder' : 'subfolders'}</span>}
                  <span className="library-card-open">Open <ArrowRight aria-hidden className="size-3" /></span>
                </span>
              </button>
            )
          })}
        </div>
        {!nodes.length && <p className="p-6 text-sm text-muted-foreground">Your library starts here. Add a folder or GitHub repository in Settings to bring in your notes.</p>}
        {nodes.length > 0 && !filteredNodes.length && <p className="library-empty">Nothing matches “{query}”.</p>}
        {pageCount > 1 && (
          <nav className="library-pagination" aria-label="Library pages">
            <span>{currentPage * LIBRARY_PAGE_SIZE + 1}–{Math.min((currentPage + 1) * LIBRARY_PAGE_SIZE, filteredNodes.length)} of {filteredNodes.length}</span>
            <span className="flex items-center gap-1">
              <Button variant="ghost" size="icon-sm" aria-label="Previous page" disabled={currentPage === 0} onClick={() => setPageIndex(currentPage - 1)}><ChevronLeft /></Button>
              {Array.from({ length: pageCount }, (_, index) => (
                <Button key={index} variant={index === currentPage ? 'outline' : 'ghost'} size="icon-sm" className="library-page" aria-current={index === currentPage ? 'page' : undefined} onClick={() => setPageIndex(index)}>{index + 1}</Button>
              ))}
              <Button variant="ghost" size="icon-sm" aria-label="Next page" disabled={currentPage === pageCount - 1} onClick={() => setPageIndex(currentPage + 1)}><ChevronRight /></Button>
            </span>
          </nav>
        )}
      </section>

      {!folder && recentPages.length > 0 && (
        <section aria-labelledby="workspace-notes-title">
          <div className="workspace-section-heading"><h2 id="workspace-notes-title">Explore your notes</h2></div>
          <div className="workspace-note-list">
            {recentPages.map((item) => <button key={item.route} type="button" onClick={() => onOpen(item.route)}><FileText className="size-4 shrink-0 text-muted-foreground" /><span className="min-w-0 flex-1 truncate">{item.title}</span><span className="text-xs text-muted-foreground">{fileKindLabel(item.file)}</span></button>)}
          </div>
        </section>
      )}
      <footer className="workspace-footer"><span>Notes stay files. Make yourself at home.</span><span>Search your library <ShortcutHint /></span></footer>
    </div>
  )
}

function fileKindLabel(file: string): string {
  if (/\.txt$/i.test(file)) return 'Text'
  if (/\.html$/i.test(file)) return 'HTML'
  if (/\.css$/i.test(file)) return 'CSS'
  if (/\.js$/i.test(file)) return 'JavaScript'
  if (/\.md$/i.test(file)) return 'Markdown'
  return 'File'
}

function CuePanel({ cues }: { cues: string[] }) {
  if (!cues?.length) return null
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>On this topic</CardTitle>
        <CardDescription>Key points on this file.</CardDescription>
      </CardHeader>
      <ul className="grid gap-2 px-4 pb-4">
        {cues.map((cue) => (
          <li
            key={cue}
            className="border-l-2 border-primary/40 pl-3 text-sm leading-snug"
          >
            {cue}
          </li>
        ))}
      </ul>
    </Card>
  )
}

function Article({
  page,
  files,
  folder,
  section,
  prev,
  next,
  onGo,
  onOpenSplit,
  desktop,
  editing,
  autoFocus = false,
  readonly = false,
  draft,
  dirty,
  saving,
  onDraftChange,
  onEdit,
  onCancel,
  editorRef,
  onSave,
  onDelete,
  onRename,
  onToggleTask,
  bookmarked = false,
  onToggleBookmark,
}: {
  page: NotePage
  files: Record<string, string>
  folder: NavDirNode | null
  section: { id: string; label: string; path: string } | null
  prev: NotePage | null
  next: NotePage | null
  onGo: (route: string) => void
  onOpenSplit?: (route: string) => void
  desktop: boolean
  editing: boolean
  /** Focus the editor when it opens, for a note that was just created. */
  autoFocus?: boolean
  readonly?: boolean
  draft: string
  dirty: boolean
  saving: boolean
  onDraftChange: (value: string) => void
  onEdit: () => void
  onCancel: () => void
  editorRef: RefObject<NoteEditorHandle | CodeEditorHandle | PlainTextHandle | null>
  onSave: () => void
  onDelete?: () => void
  onRename?: () => void
  onToggleTask?: (index: number) => void
  bookmarked?: boolean
  onToggleBookmark?: () => void
}) {
  const kind = fileKind(page.file)
  const markdown = kind === 'markdown'
  const htmlPreviewRef = useRef<HtmlPreviewHandle>(null)
  const previewStageRef = useRef<HTMLDivElement>(null)
  const [fullscreen, setFullscreen] = useState(false)
  const viewFindRef = useRef<CodeEditorHandle | PlainTextHandle | null>(null)
  const viewRootRef = useRef<HTMLDivElement>(null)
  const [findOpen, setFindOpen] = useState(false)
  const [findQuery, setFindQuery] = useState('')
  const [findFocus, setFindFocus] = useState(0)
  const [findResult, setFindResult] = useState<FindResult>({ count: 0, index: -1 })
  const findQueryRef = useRef(findQuery)
  const findResultRef = useRef(findResult)
  const findInputRef = useRef<HTMLInputElement>(null)
  const findRevealedRef = useRef(false)
  findQueryRef.current = findQuery
  findResultRef.current = findResult

  useEffect(() => {
    setFullscreen(false)
  }, [page.file, editing])

  useEffect(() => {
    function onChange() {
      if (!document.fullscreenElement) setFullscreen(false)
    }
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  useEffect(() => {
    const el = previewStageRef.current
    // On a phone the app already fills the screen, and the native fullscreen
    // path draws to the raw display, where the safe-area insets that keep the
    // preview clear of the status bar resolve to zero. The `fixed inset-0`
    // overlay alone looks the same and keeps normal layout.
    if (isMobilePlatform(window.desktop?.platform)) return
    if (fullscreen) {
      if (el && document.fullscreenElement !== el) void el.requestFullscreen?.().catch(() => {})
      return
    }
    if (document.fullscreenElement === el) void document.exitFullscreen?.().catch(() => {})
  }, [fullscreen])

  async function openHtmlInBrowser() {
    try {
      if (window.desktop?.openInBrowser && !readonly) {
        await window.desktop.openInBrowser(page.file)
        return
      }
      const html = rewriteHtmlPreview(page.file, page.raw, files)
      const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }))
      const opened = window.open(url, '_blank', 'noopener,noreferrer')
      if (!opened) URL.revokeObjectURL(url)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not open in the browser')
    }
  }

  function restoreFindFocus(input: HTMLInputElement | null, start?: number | null, end?: number | null) {
    if (!input?.isConnected) return
    const apply = () => {
      if (!input.isConnected) return
      input.focus({ preventScroll: true })
      if (start != null && end != null) input.setSelectionRange(start, end)
    }
    apply()
    requestAnimationFrame(apply)
  }

  function closeFind() {
    setFindOpen(false)
    findRevealedRef.current = false
    clearFindHighlight()
  }

  async function performFind(query: string, index: number, reveal = true) {
    const input = findInputRef.current
    const caretStart = input?.selectionStart
    const caretEnd = input?.selectionEnd
    try {
      if (!editing && kind === 'html') {
        const result = await htmlPreviewRef.current?.search(query, index, { reveal, focus: false })
        setFindResult(result || { count: 0, index: -1 })
        if (reveal) findRevealedRef.current = true
        return
      }
      const handle = editing ? editorRef.current : viewFindRef.current
      const text = handle?.findText() || (viewRootRef.current ? collectText(viewRootRef.current) : '')
      const { matches, count, index: active } = runFind(text, query, index)
      if (!count || active < 0) clearFindHighlight()
      if (reveal && active >= 0 && matches[active]) {
        if (handle) handle.revealMatch(matches[active], { focus: false })
        else if (viewRootRef.current) revealInElement(viewRootRef.current, matches[active], { focus: false })
        findRevealedRef.current = true
      }
      setFindResult({ count, index: active })
    } finally {
      if (reveal) restoreFindFocus(input, caretStart, caretEnd)
    }
  }

  function stepFind(direction: 1 | -1) {
    const index = stepFindIndex(findResultRef.current.index, direction, findRevealedRef.current)
    void performFind(findQueryRef.current, index, true)
  }

  useEffect(() => {
    if (!findOpen) return
    findRevealedRef.current = false
    void performFind(findQuery, 0, false)
  }, [findOpen, findQuery, page.file, editing, kind])

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.target instanceof Element && event.target.closest('[role="dialog"]')) return
      if (isFindShortcut(event)) {
        event.preventDefault()
        event.stopPropagation()
        if (findOpen) closeFind()
        else {
          setFindOpen(true)
          setFindFocus((token) => token + 1)
        }
        return
      }
      if (fullscreen && event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        setFullscreen(false)
        return
      }
      if (
        isFullscreenShortcut(event) &&
        !editing &&
        !findOpen
      ) {
        if (event.target instanceof HTMLElement && (event.target.matches('input, textarea') || event.target.isContentEditable)) {
          return
        }
        event.preventDefault()
        event.stopPropagation()
        setFullscreen((fullscreen) => !fullscreen)
        return
      }
      if (!findOpen) return
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        closeFind()
        return
      }
      if (isFindNextShortcut(event)) {
        event.preventDefault()
        stepFind(1)
        return
      }
      if (isFindPrevShortcut(event)) {
        event.preventDefault()
        stepFind(-1)
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [findOpen, fullscreen, page.file, editing, kind])

  const { items: tocItems, active: tocActive } = useToc(viewRootRef, `${page.file}:${editing}:${kind}:${page.body.length}`)
  const { showToc, setShowToc } = useAppearance()
  const [htmlHeads, setHtmlHeads] = useState<PreviewHeading[]>([])
  const [htmlActive, setHtmlActive] = useState(0)
  // HTML headings come from the preview frame; the shallowest level present becomes the top of the outline.
  const htmlToc = useMemo<TocItem[]>(() => {
    const top = Math.min(...htmlHeads.map((head) => head.level))
    return htmlHeads.map((head, index) => ({ id: `html-heading-${index}`, text: head.text, level: Math.min(4, 2 + head.level - top) }))
  }, [htmlHeads])
  const htmlOutline = kind === 'html' && !fullscreen
  const outline = editing ? [] : htmlOutline ? htmlToc : tocItems
  const outlineActive = htmlOutline ? `html-heading-${htmlActive}` : tocActive
  const jumpToHeading = htmlOutline
    ? (item: TocItem) => htmlPreviewRef.current?.scrollToHeading(Number(item.id.slice('html-heading-'.length)))
    : undefined
  const showOutline = showToc && outline.length > 1 && !fullscreen
  const findBar = findOpen ? (
    <FindBar
      query={findQuery}
      result={findResult}
      focusToken={findFocus}
      inputRef={findInputRef}
      onQueryChange={setFindQuery}
      onNext={() => stepFind(1)}
      onPrev={() => stepFind(-1)}
      onClose={closeFind}
    />
  ) : null
  const exitFullscreen = fullscreen ? (
    <div className="note-fullscreen-exit fixed top-3 right-3 z-20">
      <Button variant="outline" size="sm" onClick={() => setFullscreen(false)}>
        <Minimize2 />
        Exit fullscreen
        <Kbd>Esc</Kbd>
      </Button>
    </div>
  ) : null

  return (
    <div
      className={`mx-auto flex w-full max-w-5xl gap-8 px-6 py-8 xl:max-w-6xl ${
        showOutline ? 'max-xl:pt-16' : ''
      }`}
    >
    <article className="flex min-w-0 flex-1 flex-col gap-6">
      {fullscreen ? null : findBar}
      {showOutline ? <TocMobile items={outline} active={outlineActive} onJump={jumpToHeading} /> : null}
      <header className="grid gap-2">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h1 className="font-heading text-3xl font-medium tracking-tight">
            {onRename ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={onRename}
                    className="text-left underline-offset-4 hover:underline"
                    aria-label={`Rename ${page.title}`}
                  >
                    {page.title}
                  </button>
                </TooltipTrigger>
                <TooltipContent>Rename</TooltipContent>
              </Tooltip>
            ) : (
              page.title
            )}
            {dirty ? <span className="ml-2 text-base text-muted-foreground">edited</span> : null}
          </h1>
          <div className="flex flex-wrap gap-2">
          {onToggleBookmark ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={bookmarked ? 'Remove bookmark' : 'Bookmark'}
                  aria-pressed={bookmarked}
                  onClick={onToggleBookmark}
                  className="-ml-1.5 text-muted-foreground hover:text-foreground"
                >
                  <Bookmark className={bookmarked ? 'fill-current text-foreground' : undefined} />
                </Button>
              </TooltipTrigger>
              <TooltipContent>{bookmarked ? 'Bookmarked' : 'Bookmark'}</TooltipContent>
            </Tooltip>
          ) : null}

            {desktop && editing && (
              <>
                <Button variant="outline" size="sm" onClick={onCancel}>
                  <X />
                  Cancel
                  <Kbd>Esc</Kbd>
                </Button>
                <Button size="sm" onClick={onSave} disabled={saving || !dirty}>
                  <Save />
                  {saving ? 'Saving…' : 'Save'}
                </Button>
              </>
            )}
            {desktop && !editing && !readonly && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="outline" size="sm" onClick={onEdit}>
                    <Pencil />
                    Edit
                    <Kbd>E</Kbd>
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Edit this note</TooltipContent>
              </Tooltip>
            )}
            {!editing && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setFullscreen(true)}
                    aria-pressed={fullscreen}
                  >
                    <Maximize2 />
                    Fullscreen
                    <Kbd>F</Kbd>
                  </Button>
                </TooltipTrigger>
                <TooltipContent>View this file fullscreen</TooltipContent>
              </Tooltip>
            )}
            {!editing && kind === 'html' && (
              <>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button variant="outline" size="sm" onClick={() => void openHtmlInBrowser()}>
                      <Globe />
                      Open in browser
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Open this HTML file in your browser</TooltipContent>
                </Tooltip>
              </>
            )}
            {!showToc && outline.length > 1 && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="outline" size="sm" onClick={() => setShowToc(true)} aria-label="Show On this page">
                    <List />
                    Outline
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Show On this page</TooltipContent>
              </Tooltip>
            )}
            {onDelete && !editing && (
              <Button variant="destructive" size="sm" onClick={onDelete}>
                <Trash2 />
                Delete
              </Button>
            )}
          </div>
        </div>
        <p className="w-fit font-mono text-sm text-muted-foreground">{noteRelPath(page.file)}</p>
        {readonly && !editing && (
          <p className="text-sm text-muted-foreground">This file is from GitHub and is read-only.</p>
        )}
        {!editing && markdown && (
          <p className="text-sm text-muted-foreground">
            Select a phrase, then right-click to highlight it or attach a note.
          </p>
        )}
      </header>

      {!editing && markdown && <CuePanel cues={page.cue} />}

      {editing ? (
        kind === 'markdown' ? (
          <NoteEditor
            key={page.file}
            ref={editorRef}
            value={draft}
            onChange={onDraftChange}
            autoFocus={autoFocus}
          />
        ) : kind === 'text' ? (
          <PlainText
            key={page.file}
            ref={editorRef}
            value={draft}
            onChange={onDraftChange}
          />
        ) : (
          <CodeEditor
            key={page.file}
            ref={editorRef}
            kind={kind}
            value={draft}
            onChange={onDraftChange}
          />
        )
      ) : kind === 'html' ? (
        <div
          ref={previewStageRef}
          className={
            fullscreen ? 'note-fullscreen fixed inset-0 z-50 flex flex-col bg-background' : undefined
          }
        >
          {exitFullscreen}
          {fullscreen && findBar ? <div className="mx-auto w-full max-w-3xl px-6 pt-14">{findBar}</div> : null}
          <div className={fullscreen ? 'min-h-0 flex-1' : undefined}>
            <HtmlPreview
              ref={htmlPreviewRef}
              file={page.file}
              html={page.raw}
              files={files}
              title={page.title}
              fill={fullscreen}
              onHeadings={setHtmlHeads}
              onActiveHeading={setHtmlActive}
            />
          </div>
        </div>
      ) : (
        <div
          ref={previewStageRef}
          className={fullscreen ? 'note-fullscreen fixed inset-0 z-50 overflow-y-auto bg-background' : undefined}
        >
          {exitFullscreen}
          <div className={fullscreen ? 'mx-auto flex w-full max-w-3xl flex-col gap-6 px-6 pt-14 pb-16' : undefined}>
            {fullscreen ? (
              <>
                {findBar}
                <h1 className="font-heading text-3xl font-medium tracking-tight">{page.title}</h1>
              </>
            ) : null}
            {kind === 'css' || kind === 'js' ? (
              <CodeEditor key={page.file} ref={viewFindRef} kind={kind} value={page.raw} readOnly />
            ) : (
              <div ref={viewRootRef} className="typeset typeset-docs w-full">
                {kind === 'text' ? (
                  <PlainText key={page.file} ref={viewFindRef} value={page.body} readOnly />
                ) : (
                  <MarkdownView
                    key={page.file}
                    page={page}
                    onNavigate={onGo}
                    onOpenSplit={onOpenSplit}
                    onToggleTask={onToggleTask}
                  />
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {!editing && page.isIndex && (
        <FolderFileAccordion folder={folder} onGo={onGo} />
      )}

      {!editing && (
        <>
          <Separator />
          <nav className="grid grid-cols-2 gap-3" aria-label="Adjacent topics">
            {prev ? (
              <Button variant="outline" className="h-auto justify-start py-3 whitespace-normal" onClick={() => onGo(prev.route)}>
                <ChevronLeft />
                <span className="grid min-w-0 text-left">
                  <span className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">Previous</span>
                  <span className="truncate">{prev.navLabel || prev.title}</span>
                </span>
              </Button>
            ) : (
              <span />
            )}
            {next ? (
              <Button variant="outline" className="h-auto justify-end py-3 whitespace-normal" onClick={() => onGo(next.route)}>
                <span className="grid min-w-0 text-right">
                  <span className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">Next</span>
                  <span className="truncate">{next.navLabel || next.title}</span>
                </span>
                <ChevronRight />
              </Button>
            ) : (
              <span />
            )}
          </nav>
        </>
      )}
    </article>
      {showOutline ? <Toc items={outline} active={outlineActive} onJump={jumpToHeading} onHide={() => setShowToc(false)} /> : null}
    </div>
  )
}
