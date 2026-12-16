import { useEffect, useRef, useState, type KeyboardEvent } from 'react'

import { Bookmark, FileText } from '@/components/icons'

import { ShortcutHint } from '@/components/search-command'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { filterBookmarks, type BookmarkEntry } from '@/lib/bookmarks.ts'

export function BookmarksDialog({
  open,
  onOpenChange,
  entries,
  onOpen,
  onRemove,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  entries: BookmarkEntry[]
  onOpen: (route: string) => void
  onRemove: (file: string) => void
}) {
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const listRef = useRef<HTMLUListElement>(null)
  const shown = filterBookmarks(entries, query)
  const current = Math.min(active, shown.length - 1)

  useEffect(() => {
    if (!open) return
    setQuery('')
    setActive(0)
  }, [open])

  useEffect(() => {
    listRef.current
      ?.querySelector<HTMLElement>(`[data-index="${current}"]`)
      ?.scrollIntoView({ block: 'nearest' })
  }, [current])

  function openEntry(entry: BookmarkEntry | undefined) {
    if (!entry?.route) return
    onOpen(entry.route)
    onOpenChange(false)
  }

  function onSearchKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (!shown.length) return
      const step = event.key === 'ArrowDown' ? 1 : -1
      setActive((current + step + shown.length) % shown.length)
      return
    }
    if (event.key === 'Enter') {
      event.preventDefault()
      openEntry(shown[current])
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[min(32rem,calc(100vh-2rem))] flex-col gap-0 overflow-hidden p-0 sm:max-w-md">
        <div className="grid gap-1 border-b px-4 py-3 pr-12">
          <div className="flex items-center gap-2">
            <DialogTitle>Bookmarks</DialogTitle>
            <ShortcutHint shift keyLabel="B" className="ml-auto" />
          </div>
          <DialogDescription>
            Notes you have marked to come back to.
          </DialogDescription>
          {entries.length ? (
            <Input
              autoFocus
              value={query}
              onChange={(event) => {
                setQuery(event.target.value)
                setActive(0)
              }}
              onKeyDown={onSearchKey}
              placeholder="Search bookmarks…"
              aria-label="Search bookmarks"
              className="mt-2"
            />
          ) : null}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-2">
          {shown.length ? (
            <ul ref={listRef} className="grid gap-1">
              {shown.map((entry, index) => (
                <li key={entry.file} data-index={index} className="flex items-center gap-1">
                  <button
                    type="button"
                    className={`flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2 py-2 text-left text-sm outline-none transition-colors hover:bg-muted/70 focus-visible:ring-3 focus-visible:ring-ring/50 ${
                      index === current ? 'bg-muted/70' : ''
                    }`}
                    onClick={() => openEntry(entry)}
                    onMouseMove={() => {
                      if (index !== current) setActive(index)
                    }}
                    disabled={!entry.route}
                  >
                    <FileText className="size-4 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 flex-1 truncate">{entry.title}</span>
                  </button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Remove bookmark ${entry.title}`}
                    onClick={() => onRemove(entry.file)}
                  >
                    <Bookmark className="fill-current" />
                  </Button>
                </li>
              ))}
            </ul>
          ) : entries.length ? (
            <p className="px-2 py-6 text-sm text-muted-foreground">No bookmarks match “{query.trim()}”.</p>
          ) : (
            <p className="px-2 py-6 text-sm text-muted-foreground">
              No bookmarks yet. Open a note and bookmark it to see it here.
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
