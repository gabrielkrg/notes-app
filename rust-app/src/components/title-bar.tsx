import { useState, type DragEvent, type MouseEvent } from 'react'

import { FileText, Folder, LayoutDashboard, Plus, X } from '@/components/icons'
import { SearchTrigger, ShortcutHint } from '@/components/search-command'
import { SidebarTrigger, useSidebar } from '@/components/ui/sidebar'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { setDragChip } from '@/lib/drag-chip.ts'
import { cn } from '@/lib/utils'

export type TabView = {
  id: string
  title: string
  kind: 'dashboard' | 'note' | 'folder'
  dirty?: boolean
}

/**
 * The title bar's left end. While the sidebar is open it lines up with it and
 * holds the sidebar toggle and search; when the sidebar is hidden it shrinks to
 * two icon buttons.
 */
export function TitleBarSidebarZone({ onSearch }: { onSearch: () => void }) {
  const { state, isMobile } = useSidebar()
  const wide = state === 'expanded' && !isMobile
  return (
    <div className={cn('titlebar-zone flex shrink-0 items-center gap-1.5', wide && 'is-wide')}>
      <Tooltip>
        <TooltipTrigger asChild>
          <SidebarTrigger />
        </TooltipTrigger>
        <TooltipContent>
          {wide ? 'Hide sidebar' : 'Show sidebar'}
          <ShortcutHint keyLabel="B" />
        </TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger asChild>
          <SearchTrigger onOpen={onSearch} className={wide ? 'is-sidebar' : 'is-compact'} />
        </TooltipTrigger>
        <TooltipContent>
          Search notes
          <ShortcutHint />
        </TooltipContent>
      </Tooltip>
    </div>
  )
}

const KIND_ICON = { dashboard: LayoutDashboard, note: FileText, folder: Folder }
const TAB_MIME = 'application/x-notes-tab'

export function TabBar({
  tabs,
  active,
  onSelect,
  onClose,
  onNew,
  onMove,
}: {
  tabs: TabView[]
  active: string
  onSelect: (id: string) => void
  onClose: (id: string) => void
  onNew: () => void
  /** Move tab `id` to position `to`. */
  onMove: (id: string, to: number) => void
}) {
  const [dragging, setDragging] = useState<string | null>(null)

  // Reorder live while dragging: the dragged tab takes a neighbour's place once
  // the pointer crosses that neighbour's middle, so it never flips back and forth.
  function dragOver(event: DragEvent, index: number) {
    if (!dragging) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    const from = tabs.findIndex((tab) => tab.id === dragging)
    if (from < 0 || from === index) return
    const rect = event.currentTarget.getBoundingClientRect()
    const past = index > from ? event.clientX > rect.left + rect.width / 2 : event.clientX < rect.left + rect.width / 2
    if (past) onMove(dragging, index)
  }

  return (
    <div className="workspace-tabs flex min-w-0 flex-1 items-center gap-1">
      <div role="tablist" aria-label="Open notes" className="workspace-tablist flex min-w-0 items-center gap-1">
        {tabs.map((tab, index) => {
          const Icon = KIND_ICON[tab.kind]
          const selected = tab.id === active
          return (
            <div
              key={tab.id}
              data-tab
              data-active={selected || undefined}
              data-dragging={dragging === tab.id || undefined}
              className="workspace-tab group/tab"
              draggable
              onDragStart={(event) => {
                event.dataTransfer.effectAllowed = 'move'
                event.dataTransfer.setData(TAB_MIME, tab.id)
                setDragChip(event.dataTransfer, tab.title)
                setDragging(tab.id)
              }}
              onDragEnd={() => setDragging(null)}
              onDragOver={(event) => dragOver(event, index)}
              onDrop={(event) => {
                if (!dragging) return
                event.preventDefault()
                setDragging(null)
              }}
              onAuxClick={(event: MouseEvent) => {
                if (event.button !== 1) return
                event.preventDefault()
                onClose(tab.id)
              }}
            >
              <button
                type="button"
                role="tab"
                aria-selected={selected}
                className="workspace-tab-label"
                onClick={() => onSelect(tab.id)}
                title={tab.title}
              >
                <Icon />
                <span className="truncate">{tab.title}</span>
                {tab.dirty ? <span className="workspace-tab-dirty" aria-label="Unsaved changes" /> : null}
              </button>
              <button
                type="button"
                className="workspace-tab-close"
                aria-label={`Close ${tab.title}`}
                onClick={() => onClose(tab.id)}
              >
                <X />
              </button>
            </div>
          )
        })}
      </div>
      <Tooltip>
        <TooltipTrigger asChild>
          <button type="button" className="workspace-tab-new" aria-label="New tab" onClick={onNew}>
            <Plus />
          </button>
        </TooltipTrigger>
        <TooltipContent>
          New tab
          <ShortcutHint keyLabel="T" />
        </TooltipContent>
      </Tooltip>
    </div>
  )
}
