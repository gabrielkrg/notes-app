import { ChevronDown, ChevronUp, Search, X } from '@/components/icons'
import { useCallback, useLayoutEffect, useRef, type KeyboardEvent, type RefObject } from 'react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { FindResult } from '@/lib/find-in-page.ts'

export function FindBar({
  query,
  result,
  focusToken = 0,
  inputRef,
  onQueryChange,
  onNext,
  onPrev,
  onClose,
}: {
  query: string
  result: FindResult
  focusToken?: number
  inputRef?: RefObject<HTMLInputElement | null>
  onQueryChange: (query: string) => void
  onNext: () => void
  onPrev: () => void
  onClose: () => void
}) {
  const localRef = useRef<HTMLInputElement>(null)
  const setInput = useCallback(
    (el: HTMLInputElement | null) => {
      localRef.current = el
      if (inputRef) inputRef.current = el
    },
    [inputRef],
  )

  useLayoutEffect(() => {
    const el = localRef.current
    if (!el) return
    el.focus({ preventScroll: true })
    el.select()
  }, [focusToken])

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter') {
      event.preventDefault()
      event.stopPropagation()
      if (event.shiftKey) onPrev()
      else onNext()
      event.currentTarget.focus({ preventScroll: true })
      return
    }
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      onClose()
    }
  }

  const label = !query.trim() ? '' : result.count ? `${result.index + 1}/${result.count}` : 'No matches'

  return (
    <div className="sticky top-0 z-10 ml-auto flex w-fit max-w-full items-center gap-1 rounded-lg border bg-background p-1 shadow-sm">
      <Search className="ml-1 size-3.5 shrink-0 text-muted-foreground" />
      <Input
        ref={setInput}
        type="text"
        value={query}
        onChange={(event) => onQueryChange(event.target.value)}
        onKeyDown={onKeyDown}
        placeholder="Find in note"
        aria-label="Find in note"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        className="h-7 w-44 min-w-0 border-0 bg-transparent px-1.5 shadow-none focus-visible:ring-0 dark:bg-transparent"
      />
      <span className="shrink-0 px-1 text-xs tabular-nums whitespace-nowrap text-muted-foreground empty:hidden">{label}</span>
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        aria-label="Previous match"
        onMouseDown={(event) => event.preventDefault()}
        onClick={onPrev}
      >
        <ChevronUp />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        aria-label="Next match"
        onMouseDown={(event) => event.preventDefault()}
        onClick={onNext}
      >
        <ChevronDown />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        aria-label="Close find"
        onMouseDown={(event) => event.preventDefault()}
        onClick={onClose}
      >
        <X />
      </Button>
    </div>
  )
}
