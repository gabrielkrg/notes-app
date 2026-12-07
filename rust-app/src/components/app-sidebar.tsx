import { createContext, useContext, useEffect, useRef, useState, type DragEvent, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react'
import {
  Bookmark,
  ChevronRight,
  FilePen,
  FileText,
  Folder,
  CollapseAll,
  FolderMinus,
  FolderOpen,
  FolderPlus,
  LayoutDashboard,
  Network,
  Paperclip,
  Pencil,
  Trash2,
} from '@/components/icons'

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from '@/components/ui/context-menu'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarRail,
  useSidebar,
} from '@/components/ui/sidebar'
import { ShortcutHint } from '@/components/search-command'
import { GithubMark } from '@/components/github-mark.tsx'
import { GRAPH_ROUTE, countTopicPages, hrefForNode, isGraphRoute, compareNavNodes, type NavDirNode, type NavNode, type NavPageNode } from '@/content.ts'
import { isGithubVirtualPath } from '@/lib/github-notes.ts'
import { attachedRootForDir } from '@/lib/notes-roots.ts'
import { centerScrollTop } from '@/lib/sidebar-scroll.ts'
import { focusNoteContent, isTypingTarget, navigationShortcut } from '@/lib/navigation-shortcuts.ts'
import { depthPad, dirOpenId, ensureOpenId, folderOpenChange, toggleOpenId, treeLine } from '@/lib/sidebar-tree.ts'
import type { BookmarkEntry } from '@/lib/bookmarks.ts'
import type { DeleteTarget } from '@/lib/note-delete.ts'
import type { NoteKind } from '@/lib/note-name.ts'
import type { RenameTarget } from '@/lib/note-rename.ts'
import { MOVE_MIME, canDropInto, parentPath, sourcePath, type MoveSource } from '@/lib/tree-move.ts'

type CreateRequest = { kind: NoteKind; parent: string }

function menuNodes(nodes: NavNode[]) {
  return [...nodes].sort(compareNavNodes)
}

const FolderCollapseContext = createContext({
  token: 0,
  collapseAll: () => {},
})

type TreeDrag = {
  /** Props that make a row draggable; empty when the item cannot move. */
  dragProps: (source: MoveSource | null) => Record<string, unknown>
  /** Props that make a row accept drops into folder `dir`. */
  dropProps: (dir: string, openFolder?: () => void) => Record<string, unknown>
  overDir: string | null
  dragging: string | null
}

const noDrag: TreeDrag = { dragProps: () => ({}), dropProps: () => ({}), overDir: null, dragging: null }
const TreeDragContext = createContext<TreeDrag>(noDrag)

const HOVER_OPEN_MS = 600

function useTreeDragState(
  onMove: ((source: MoveSource, to: string) => void) | undefined,
  githubLabels: string[],
): TreeDrag {
  const [source, setSource] = useState<MoveSource | null>(null)
  const [overDir, setOverDir] = useState<string | null>(null)
  const hover = useRef<{ dir: string; timer: number } | null>(null)

  function clearHover() {
    if (hover.current) window.clearTimeout(hover.current.timer)
    hover.current = null
  }

  function reset() {
    clearHover()
    setSource(null)
    setOverDir(null)
  }

  if (!onMove) return noDrag

  const locked = (path: string) => isGithubVirtualPath(path, githubLabels)

  return {
    overDir,
    dragging: source ? sourcePath(source) : null,
    dragProps(next) {
      if (!next || locked(sourcePath(next))) return { draggable: false }
      return {
        draggable: true,
        onDragStart(event: DragEvent) {
          event.stopPropagation()
          event.dataTransfer.effectAllowed = 'move'
          event.dataTransfer.setData(MOVE_MIME, sourcePath(next))
          event.dataTransfer.setData('text/plain', sourcePath(next))
          setSource(next)
        },
        onDragEnd: reset,
      }
    },
    dropProps(dir, openFolder) {
      if (!source || locked(dir) || !canDropInto(source, dir)) return {}
      return {
        onDragOver(event: DragEvent) {
          event.preventDefault()
          event.stopPropagation()
          event.dataTransfer.dropEffect = 'move'
          if (overDir !== dir) setOverDir(dir)
          if (openFolder && hover.current?.dir !== dir) {
            clearHover()
            hover.current = { dir, timer: window.setTimeout(openFolder, HOVER_OPEN_MS) }
          }
        },
        onDragLeave(event: DragEvent) {
          const next = event.relatedTarget as Node | null
          if (next && (event.currentTarget as Node).contains(next)) return
          if (hover.current?.dir === dir) clearHover()
          setOverDir((current) => (current === dir ? null : current))
        },
        onDrop(event: DragEvent) {
          event.preventDefault()
          event.stopPropagation()
          const moving = source
          reset()
          onMove(moving, dir)
        },
      }
    },
  }
}

function useOpenFolders(nodes: NavNode[], route: string, token: number) {
  const activeId = dirOpenId(nodes, route)
  const [openIds, setOpenIds] = useState<string[]>(() => (activeId ? [activeId] : []))
  const lastActiveId = useRef(activeId)

  useEffect(() => {
    if (token === 0) return
    setOpenIds([])
  }, [token])

  useEffect(() => {
    if (lastActiveId.current === activeId) return
    lastActiveId.current = activeId
    setOpenIds((current) => ensureOpenId(current, activeId))
  }, [activeId])

  function setOpen(id: string, next: boolean) {
    setOpenIds((current) => toggleOpenId(current, id, next))
  }

  function closeAll() {
    setOpenIds([])
  }

  return [openIds, setOpen, closeAll] as const
}

// Keep the active note or folder near the middle of the sidebar so it never
// scrolls out of sight when the route changes from search, links or shortcuts.
function useCenterActive(active: boolean) {
  const ref = useRef<HTMLLIElement>(null)

  useEffect(() => {
    if (!active) return
    const item = ref.current
    if (!item) return
    const view = item.closest('[data-sidebar="content"]') as HTMLElement | null
    if (!view) return

    function center() {
      if (!item || !view) return
      const row = (item.querySelector('[data-sidebar="menu-button"]') as HTMLElement | null) || item
      const itemTop = row.getBoundingClientRect().top - view.getBoundingClientRect().top + view.scrollTop
      const next = centerScrollTop({
        itemTop,
        itemHeight: row.offsetHeight,
        viewHeight: view.clientHeight,
        scrollHeight: view.scrollHeight,
        scrollTop: view.scrollTop,
      })
      if (next !== null) view.scrollTo({ top: next, behavior: 'smooth' })
    }

    const frame = requestAnimationFrame(center)
    // Folders animate open, so measure again once the tree has settled.
    const settled = setTimeout(center, 250)
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(settled)
    }
  }, [active])

  return ref
}

function stopMenuBubble(event: { stopPropagation(): void }) {
  event.stopPropagation()
}

function TreeTwist({
  open = false,
  expandable,
  onToggle,
}: {
  open?: boolean
  expandable: boolean
  onToggle?: (event: MouseEvent) => void
}) {
  if (!expandable) {
    return <span className="size-4 shrink-0 group-data-[collapsible=icon]:hidden" aria-hidden />
  }

  const chevron = (
    <ChevronRight
      className={`shrink-0 transition-transform duration-200 group-data-[collapsible=icon]:hidden ${open ? 'rotate-90' : ''}`}
    />
  )

  if (!onToggle) return chevron

  return (
    <span
      className="-m-1 flex shrink-0 items-center p-1 group-data-[collapsible=icon]:hidden"
      onClick={onToggle}
    >
      {chevron}
    </span>
  )
}

function ItemMenu({
  onCreate,
  onRename,
  onDelete,
  onRemove,
  deleteLabel,
  children,
}: {
  onCreate?: (kind: NoteKind) => void
  onRename?: () => void
  onDelete?: () => void
  onRemove?: () => void
  deleteLabel?: string
  children: ReactNode
}) {
  const hasMenu = onCreate || onRename || onDelete || onRemove
  if (!hasMenu) return children

  return (
    <ContextMenu>
      <ContextMenuTrigger className="contents" onContextMenu={stopMenuBubble}>
        {children}
      </ContextMenuTrigger>
      <ContextMenuContent className="w-auto min-w-40">
        {onCreate && (
          <>
            <ContextMenuItem onSelect={() => onCreate('note')}>
              <FilePen />
              New note
            </ContextMenuItem>
            <ContextMenuItem onSelect={() => onCreate('folder')}>
              <FolderPlus />
              New folder
            </ContextMenuItem>
          </>
        )}
        {onRename && (
          <ContextMenuItem onSelect={onRename}>
            <Pencil />
            Rename
          </ContextMenuItem>
        )}
        {(onCreate || onRename) && (onRemove || onDelete) && <ContextMenuSeparator />}
        {onRemove && (
          <ContextMenuItem onSelect={onRemove}>
            <FolderMinus />
            Remove from directory
          </ContextMenuItem>
        )}
        {onRemove && onDelete && <ContextMenuSeparator />}
        {onDelete && (
          <ContextMenuItem variant="destructive" onSelect={onDelete}>
            <Trash2 />
            {deleteLabel}
          </ContextMenuItem>
        )}
      </ContextMenuContent>
    </ContextMenu>
  )
}

type AppSidebarProps = {
  tree: NavNode[]
  route: string
  bookmarks: string[]
  bookmarkItems?: BookmarkEntry[]
  onGo: (route: string) => void
  onOpenSplit?: (route: string) => void
  canCreate?: boolean
  canCreateAtRoot?: boolean
  roots?: string[]
  githubLabels?: string[]
  onCreate?: (next: CreateRequest) => void
  onDelete?: (target: DeleteTarget) => void
  onRename?: (target: RenameTarget) => void
  onRemoveRoot?: (dir: string) => void
  onOpenBookmarks?: () => void
  onMove?: (source: MoveSource, to: string) => void
}

export function AppSidebar({
  tree,
  route,
  bookmarks,
  bookmarkItems = [],
  onGo,
  onOpenSplit,
  canCreate = false,
  canCreateAtRoot = canCreate,
  roots = [],
  githubLabels = [],
  onCreate,
  onDelete,
  onRename,
  onRemoveRoot,
  onOpenBookmarks,
  onMove,
}: AppSidebarProps) {
  const treeDrag = useTreeDragState(onMove, githubLabels)
  const { isMobile: sidebarIsMobile, setOpen, openMobile, setOpenMobile } = useSidebar()
  const menuRef = useRef<HTMLElement>(null)
  const [focusRequest, setFocusRequest] = useState(0)
  const [token, setToken] = useState(0)
  const [openIds, setFolderOpen, closeAll] = useOpenFolders(tree, route, token)

  function menuItems() {
    return Array.from(menuRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled), a[href]') || [])
      .filter((item) => item.tabIndex >= 0 && item.getClientRects().length > 0 && !item.closest('[data-slot="collapsible-content"][data-state="closed"]'))
  }

  useEffect(() => {
    function onKey(event: globalThis.KeyboardEvent) {
      if (event.defaultPrevented || event.repeat || navigationShortcut(event) !== 'menu') return
      const dialog = event.target instanceof Element && event.target.closest('[role="dialog"]')
      if (dialog && !menuRef.current?.contains(event.target as Node)) return
      event.preventDefault()
      if (menuRef.current?.contains(document.activeElement)) {
        if (sidebarIsMobile) setOpenMobile(false)
        focusNoteContent()
      } else {
        if (sidebarIsMobile) setOpenMobile(true)
        else setOpen(true)
        setFocusRequest((request) => request + 1)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [sidebarIsMobile, setOpen, setOpenMobile])

  useEffect(() => {
    if (!focusRequest || (sidebarIsMobile && !openMobile)) return
    const frame = requestAnimationFrame(() => {
      const items = menuItems()
      const target = items.find((item) => item.dataset.active === 'true') || items[0]
      target?.focus()
    })
    return () => cancelAnimationFrame(frame)
  }, [focusRequest, sidebarIsMobile, openMobile])

  function onMenuKey(event: KeyboardEvent<HTMLElement>) {
    if (event.defaultPrevented || isTypingTarget(event.target)) return
    const items = menuItems()
    const current = items.find((item) => item === event.target)
    if (!current) return
    if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key === 'Enter') {
      event.preventDefault()
      event.stopPropagation()
      current.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: event.ctrlKey, metaKey: event.metaKey }))
      return
    }
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return
    const index = items.indexOf(current)
    let next: HTMLElement | undefined
    if (event.key === 'ArrowDown') next = items[Math.min(index + 1, items.length - 1)]
    else if (event.key === 'ArrowUp') next = items[Math.max(index - 1, 0)]
    else if (event.key === 'Home') next = items[0]
    else if (event.key === 'End') next = items[items.length - 1]
    else if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      if (sidebarIsMobile) setOpenMobile(false)
      focusNoteContent()
      return
    } else if (event.key === 'ArrowRight') {
      if (current.getAttribute('aria-expanded') === 'false') current.click()
      else if (current.getAttribute('aria-expanded') === 'true') next = items[index + 1]
    } else if (event.key === 'ArrowLeft') {
      if (current.getAttribute('aria-expanded') === 'true') current.click()
      else {
        const folder = current.closest('[data-slot="collapsible"]')
        const parent = current.tagName === 'A' ? folder : folder?.parentElement?.closest('[data-slot="collapsible"]')
        next = parent?.querySelector<HTMLElement>('button[aria-expanded]') || undefined
      }
    } else return
    event.preventDefault()
    event.stopPropagation()
    next?.focus()
  }
  const collapseAll = () => {
    closeAll()
    setToken((n) => n + 1)
  }
  const singleRoot = roots.length === 1 ? roots[0] : null
  // With one notes folder its contents sit at the top level, so the group itself
  // stands in for that folder as a drop target.
  const rootLabel = singleRoot ? tree[0]?.path.split('/')[0] || '' : ''
  const notesGroup = (
    <SidebarGroup
      className={`rounded-md ${treeDrag.overDir && treeDrag.overDir === rootLabel ? 'bg-sidebar-accent/60 ring-1 ring-sidebar-ring/70' : ''}`}
      {...(rootLabel ? treeDrag.dropProps(rootLabel) : {})}
    >
      <div className="group/folders-label relative">
        <SidebarGroupLabel>Folders</SidebarGroupLabel>
        <Tooltip>
          <TooltipTrigger asChild>
            <SidebarGroupAction
              aria-label="Collapse folders"
              onClick={collapseAll}
              className="top-1.5 right-1 opacity-0 transition-opacity group-hover/folders-label:opacity-100 group-focus-within/folders-label:opacity-100 focus-visible:opacity-100"
            >
              <CollapseAll />
            </SidebarGroupAction>
          </TooltipTrigger>
          <TooltipContent>Collapse folders</TooltipContent>
        </Tooltip>
      </div>
      <SidebarGroupContent>
        <SidebarMenu className="gap-0.5">
          {menuNodes(tree).map((node) => (
            <NavNode
              key={node.id}
              node={node}
              depth={0}
              route={route}
              bookmarks={bookmarks}
              onGo={onGo}
              onOpenSplit={onOpenSplit}
              canCreate={canCreate}
              onCreate={onCreate}
              onDelete={onDelete}
              onRename={onRename}
              onRemoveRoot={onRemoveRoot}
              roots={roots}
              githubLabels={githubLabels}
              open={openIds.includes(node.id)}
              onOpenChange={(next: boolean) => setFolderOpen(node.id, next)}
            />
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  )

  return (
    <FolderCollapseContext.Provider value={{ token, collapseAll }}>
    <TreeDragContext.Provider value={treeDrag}>
    <Sidebar variant="inset" collapsible="offcanvas" side={sidebarIsMobile ? 'right' : 'left'}>
      <nav ref={menuRef} aria-label="Main menu" className="contents" onKeyDown={onMenuKey}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              tooltip="Dashboard"
              className="hover:bg-transparent hover:text-sidebar-foreground active:bg-transparent active:text-sidebar-foreground data-[active=true]:bg-transparent"
              onClick={() => onGo('')}
            >
              <span className="flex aspect-square size-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-sidebar-primary text-sidebar-primary-foreground [&_svg]:size-[80%]!">
                <Paperclip strokeWidth={2.25} />
              </span>
              <span className="grid min-w-0 flex-1 text-left text-sm leading-tight group-data-[collapsible=icon]:hidden">
                <span className="sidebar-brand-name truncate">Notes</span>
                <span className="truncate text-xs text-muted-foreground">Personal notes</span>
              </span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
        {canCreate ? (
          <div className="flex items-center gap-2 px-2 pb-1 group-data-[collapsible=icon]:flex-col group-data-[collapsible=icon]:px-0">
            <CreateRootButton
              label="New note"
              disabled={!canCreateAtRoot}
              onClick={() => onCreate?.({ kind: 'note', parent: '' })}
            >
              <FilePen />
            </CreateRootButton>
            <CreateRootButton
              label="New folder"
              disabled={!canCreateAtRoot}
              onClick={() => onCreate?.({ kind: 'folder', parent: '' })}
            >
              <FolderPlus />
            </CreateRootButton>
          </div>
        ) : null}
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu className="gap-0.5">
              <SidebarMenuItem>
                <SidebarMenuButton
                  tooltip="Dashboard"
                  isActive={!route}
                  onClick={() => onGo('')}
                >
                  <LayoutDashboard />
                  <span>Dashboard</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton
                  tooltip="Graph"
                  isActive={isGraphRoute(route)}
                  onClick={() => onGo(GRAPH_ROUTE)}
                >
                  <Network />
                  <span>Graph</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <BookmarksMenu
                items={bookmarkItems}
                route={route}
                onGo={onGo}
                onOpenSplit={onOpenSplit}
                onOpenSearch={onOpenBookmarks}
              />
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <ItemMenu
          onCreate={canCreateAtRoot ? (kind: NoteKind) => onCreate?.({ kind, parent: '' }) : undefined}
          onRemove={singleRoot && onRemoveRoot ? () => onRemoveRoot(singleRoot) : undefined}
        >
          {notesGroup}
        </ItemMenu>
      </SidebarContent>

      <SidebarRail />
      </nav>
    </Sidebar>
    </TreeDragContext.Provider>
    </FolderCollapseContext.Provider>
  )
}

function BookmarksMenu({
  items,
  route,
  onGo,
  onOpenSplit,
  onOpenSearch,
}: {
  items: BookmarkEntry[]
  route: string
  onGo: (route: string) => void
  onOpenSplit?: (route: string) => void
  onOpenSearch?: () => void
}) {
  const [open, setOpen] = useState(false)
  const { isMobile, setOpenMobile } = useSidebar()

  return (
    <Collapsible asChild open={open} onOpenChange={setOpen}>
      <SidebarMenuItem>
        <SidebarMenuButton tooltip="Bookmarks" onClick={onOpenSearch}>
          <Bookmark />
          <span>Bookmarks</span>
        </SidebarMenuButton>
        <CollapsibleTrigger asChild>
          <SidebarMenuAction
            aria-label={open ? 'Hide bookmarks' : 'Show bookmarks'}
            className="data-[state=open]:rotate-90"
          >
            <ChevronRight />
          </SidebarMenuAction>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <SidebarMenuSub>
            {items.length ? (
              items.map((entry) => (
                <SidebarMenuSubItem key={entry.file}>
                  <SidebarMenuSubButton
                    href={entry.route ? `#/${entry.route}` : undefined}
                    aria-disabled={!entry.route}
                    isActive={!!entry.route && entry.route === route}
                    onClick={(event: MouseEvent) => {
                      event.preventDefault()
                      if (!entry.route) return
                      if (onOpenSplit && wantsSplit(event)) {
                        onOpenSplit(entry.route)
                        return
                      }
                      onGo(entry.route)
                      if (isMobile) setOpenMobile(false)
                    }}
                  >
                    <FileText />
                    <span>{entry.title}</span>
                  </SidebarMenuSubButton>
                </SidebarMenuSubItem>
              ))
            ) : (
              <li className="px-2 py-1.5 text-xs text-muted-foreground">No bookmarks yet</li>
            )}
          </SidebarMenuSub>
        </CollapsibleContent>
      </SidebarMenuItem>
    </Collapsible>
  )
}

function CreateRootButton({
  label,
  disabled,
  onClick,
  shortcut,
  children,
}: {
  label: string
  disabled: boolean
  onClick: () => void
  shortcut?: string
  children: ReactNode
}) {
  const button = (
    <Button
      type="button"
      variant="outline"
      size="icon"
      aria-label={label}
      disabled={disabled}
      className="cursor-pointer text-sidebar-foreground hover:text-sidebar-foreground"
      onClick={(event) => {
        event.stopPropagation()
        onClick()
      }}
    >
      {children}
    </Button>
  )

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {disabled ? <span className="inline-flex">{button}</span> : button}
      </TooltipTrigger>
      <TooltipContent>
        {disabled ? (
          'Set a default notes folder in Settings'
        ) : (
          <>
            {label}
            {shortcut ? <ShortcutHint keyLabel={shortcut} /> : null}
          </>
        )}
      </TooltipContent>
    </Tooltip>
  )
}

const DROP_TARGET_CLASS =
  'data-[drop-target]:bg-sidebar-accent data-[drop-target]:ring-1 data-[drop-target]:ring-sidebar-ring/70 data-[dragging]:opacity-50'

/** Ctrl/Cmd-click (on its own) means "open this over in the split pane". */
function wantsSplit(event: MouseEvent) {
  return (event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey
}

function NavNode({
  node,
  depth,
  route,
  bookmarks,
  onGo,
  onOpenSplit,
  open,
  onOpenChange,
  canCreate,
  onCreate,
  onDelete,
  onRename,
  onRemoveRoot,
  roots = [],
  githubLabels = [],
}: {
  node: NavNode
  depth: number
  route: string
  bookmarks: string[]
  onGo: (route: string) => void
  onOpenSplit?: (route: string) => void
  open: boolean
  onOpenChange: (open: boolean) => void
  canCreate?: boolean
  onCreate?: (next: CreateRequest) => void
  onDelete?: (target: DeleteTarget) => void
  onRename?: (target: RenameTarget) => void
  onRemoveRoot?: (dir: string) => void
  roots?: string[]
  githubLabels?: string[]
}) {
  if (node.type === 'page') {
    return (
      <PageLink
        node={node}
        depth={depth}
        route={route}
        bookmarks={bookmarks}
        onGo={onGo}
        onOpenSplit={onOpenSplit}
        onDelete={onDelete}
        onRename={onRename}
      />
    )
  }

  return (
    <FolderNode
      node={node}
      depth={depth}
      route={route}
      bookmarks={bookmarks}
      onGo={onGo}
      onOpenSplit={onOpenSplit}
      open={open}
      onOpenChange={onOpenChange}
      canCreate={canCreate}
      onCreate={onCreate}
      onDelete={onDelete}
      onRename={onRename}
      onRemoveRoot={onRemoveRoot}
      roots={roots}
      githubLabels={githubLabels}
    />
  )
}

function FolderNode({
  node,
  depth,
  route,
  bookmarks,
  onGo,
  onOpenSplit,
  open,
  onOpenChange,
  canCreate,
  onCreate,
  onDelete,
  onRename,
  onRemoveRoot,
  roots = [],
  githubLabels = [],
}: {
  node: NavDirNode
  depth: number
  route: string
  bookmarks: string[]
  onGo: (route: string) => void
  onOpenSplit?: (route: string) => void
  open: boolean
  onOpenChange: (open: boolean) => void
  canCreate?: boolean
  onCreate?: (next: CreateRequest) => void
  onDelete?: (target: DeleteTarget) => void
  onRename?: (target: RenameTarget) => void
  onRemoveRoot?: (dir: string) => void
  roots?: string[]
  githubLabels?: string[]
}) {
  const active = route === node.path
  const githubLocked = isGithubVirtualPath(node.path, githubLabels)
  const isGithubRoot = depth === 0 && githubLabels.includes(node.path)
  const Icon = open ? FolderOpen : Folder
  const children = node.children || []
  const { token } = useContext(FolderCollapseContext)
  const [childOpenIds, setChildOpen] = useOpenFolders(children, route, token)
  const attachedRoot = depth === 0 ? attachedRootForDir(roots, node.path) : null
  const canDeleteFolder = Boolean(onDelete) && !githubLocked && !attachedRoot
  const canRenameFolder = Boolean(onRename) && !githubLocked && !attachedRoot
  const canRemoveRoot = Boolean(onRemoveRoot && attachedRoot)
  const { isMobile, setOpenMobile } = useSidebar()
  const itemRef = useCenterActive(active)
  const drag = useContext(TreeDragContext)
  const dropTarget = drag.overDir === node.path

  function handleOpenChange(next: boolean) {
    const change = folderOpenChange(next, hrefForNode(node), route)
    onOpenChange(change.open)
    if (change.go) onGo(change.go)
  }

  // On mobile the twist and the folder name do different things: the twist only
  // expands/collapses the tree, the name navigates and dismisses the drawer.
  function handleTwist(event: MouseEvent) {
    event.preventDefault()
    event.stopPropagation()
    onOpenChange(!open)
  }

  // Ctrl/Cmd-click sends the folder's page to the split pane and leaves the
  // twist alone; preventDefault keeps the Collapsible from toggling.
  function handleTriggerClick(event: MouseEvent) {
    if (onOpenSplit && wantsSplit(event)) {
      event.preventDefault()
      event.stopPropagation()
      onOpenSplit(hrefForNode(node))
      return
    }
    if (isMobile) handleName(event)
  }

  function handleName(event: MouseEvent) {
    event.preventDefault()
    event.stopPropagation()
    const href = hrefForNode(node)
    onOpenChange(true)
    if (href !== route) onGo(href)
    setOpenMobile(false)
  }

  const fileCount = countTopicPages(node)
  const label = (
    <>
      <TreeTwist
        open={open}
        expandable={children.length > 0}
        onToggle={isMobile && children.length > 0 ? handleTwist : undefined}
      />
      <Icon />
      <span className="min-w-0 truncate group-data-[collapsible=icon]:hidden">{node.label}</span>
      {isGithubRoot && (
        <GithubMark className="ml-auto size-3.5 shrink-0 text-muted-foreground group-data-[collapsible=icon]:hidden" />
      )}
      <span className={`nav-count group-data-[collapsible=icon]:hidden ${isGithubRoot ? '' : 'ml-auto'}`} aria-label={`${fileCount} files`}>{fileCount}</span>
    </>
  )

  const nested = children.length > 0 && (
    <CollapsibleContent className={treeLine(depth)}>
      <SidebarMenu className="mt-0.5 gap-0.5 group-data-[collapsible=icon]:hidden">
        {menuNodes(children).map((child) => (
          <NavNode
            key={child.id}
            node={child}
            depth={depth + 1}
            route={route}
            bookmarks={bookmarks}
            onGo={onGo}
            onOpenSplit={onOpenSplit}
            canCreate={canCreate}
            onCreate={onCreate}
            onDelete={onDelete}
            onRename={onRename}
            onRemoveRoot={onRemoveRoot}
            roots={roots}
            githubLabels={githubLabels}
            open={childOpenIds.includes(child.id)}
            onOpenChange={(next: boolean) => setChildOpen(child.id, next)}
          />
        ))}
      </SidebarMenu>
    </CollapsibleContent>
  )

  return (
    <Collapsible asChild open={open} onOpenChange={handleOpenChange}>
      <SidebarMenuItem ref={itemRef} className="group/collapsible">
        <ItemMenu
          onCreate={
            canCreate && !githubLocked ? (kind: NoteKind) => onCreate?.({ kind, parent: node.path }) : undefined
          }
          onRename={
            canRenameFolder && onRename
              ? () =>
                  onRename({
                    kind: 'folder',
                    name: node.label,
                    path: node.path,
                  })
              : undefined
          }
          onRemove={attachedRoot && onRemoveRoot ? () => onRemoveRoot(attachedRoot) : undefined}
          onDelete={
            canDeleteFolder && onDelete
              ? () =>
                  onDelete({
                    kind: 'folder',
                    name: node.label,
                    path: node.path,
                    expectedNames: [node.label],
                  })
              : undefined
          }
          deleteLabel="Delete folder"
        >
          <SidebarMenuButton
            asChild
            isActive={active}
            tooltip={depth === 0 ? node.label : undefined}
            className={`${depthPad(depth)} ${DROP_TARGET_CLASS}`}
          >
            <CollapsibleTrigger
              onClick={handleTriggerClick}
              data-drop-target={dropTarget || undefined}
              data-dragging={drag.dragging === node.path || undefined}
              {...drag.dragProps(attachedRoot || isGithubRoot ? null : { kind: 'folder', path: node.path })}
              {...drag.dropProps(node.path, () => onOpenChange(true))}
            >
              {label}
            </CollapsibleTrigger>
          </SidebarMenuButton>
        </ItemMenu>
        {nested}
      </SidebarMenuItem>
    </Collapsible>
  )
}

function PageLink({
  node,
  depth,
  route,
  bookmarks,
  onGo,
  onOpenSplit,
  onDelete,
  onRename,
}: {
  node: NavPageNode
  depth: number
  route: string
  bookmarks: string[]
  onGo: (route: string) => void
  onOpenSplit?: (route: string) => void
  onDelete?: (target: DeleteTarget) => void
  onRename?: (target: RenameTarget) => void
}) {
  const page = node.page
  const active = route === page.route
  const label = (
    <>
      <TreeTwist expandable={false} />
      <FileText />
      <span className="min-w-0 truncate">{node.label}</span>
      {bookmarks.includes(page.file) && (
        <Bookmark className="ml-auto size-3.5 shrink-0 fill-current text-muted-foreground group-data-[collapsible=icon]:hidden" />
      )}
    </>
  )

  const { isMobile, setOpenMobile } = useSidebar()
  const itemRef = useCenterActive(active)
  const drag = useContext(TreeDragContext)

  const goToNote = (event: MouseEvent) => {
    event.preventDefault()
    if (onOpenSplit && wantsSplit(event)) {
      onOpenSplit(page.route)
      return
    }
    onGo(page.route)
    if (isMobile) setOpenMobile(false)
  }

  return (
    <SidebarMenuItem ref={itemRef}>
      <ItemMenu
        onRename={
          onRename && !page.readonly
            ? () => onRename({ kind: 'note', name: node.label, file: page.file })
            : undefined
        }
        onDelete={
          onDelete && !page.readonly
            ? () => onDelete({ kind: 'note', name: node.label, file: page.file })
            : undefined
        }
        deleteLabel="Delete"
      >
        <SidebarMenuButton
          asChild
          isActive={active}
          tooltip={depth === 0 ? node.label : undefined}
          className={`${depthPad(depth)} ${DROP_TARGET_CLASS}`}
        >
          <a
            href={`#/${page.route}`}
            onClick={goToNote}
            data-dragging={drag.dragging === page.file || undefined}
            {...drag.dragProps(page.readonly ? null : { kind: 'note', file: page.file })}
            {...drag.dropProps(parentPath(page.file))}
          >
            {label}
          </a>
        </SidebarMenuButton>
      </ItemMenu>
    </SidebarMenuItem>
  )
}
