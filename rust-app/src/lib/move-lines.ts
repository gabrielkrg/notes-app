export type LineMove = {
  /** Range of the text to replace. */
  from: number
  to: number
  insert: string
  /** Selection to restore after the replacement. */
  selectionStart: number
  selectionEnd: number
}

/**
 * Swaps the lines covered by the selection with the line above or below, like Alt + ↑ / ↓ in code editors.
 * A selection ending at the start of a line does not include that line. Returns null at the edge of the text.
 */
export function moveLines(text: string, start: number, end: number, direction: 'up' | 'down'): LineMove | null {
  const last = end > start && text[end - 1] === '\n' ? end - 1 : end
  const blockStart = text.lastIndexOf('\n', start - 1) + 1
  const newline = text.indexOf('\n', last)
  const blockEnd = newline === -1 ? text.length : newline
  const block = text.slice(blockStart, blockEnd)

  if (direction === 'up') {
    if (blockStart === 0) return null
    const prevStart = text.lastIndexOf('\n', blockStart - 2) + 1
    const prev = text.slice(prevStart, blockStart - 1)
    const shift = prev.length + 1
    return {
      from: prevStart,
      to: blockEnd,
      insert: `${block}\n${prev}`,
      selectionStart: start - shift,
      selectionEnd: end - shift,
    }
  }

  if (blockEnd === text.length) return null
  const nextEnd = text.indexOf('\n', blockEnd + 1)
  const next = text.slice(blockEnd + 1, nextEnd === -1 ? text.length : nextEnd)
  const shift = next.length + 1
  return {
    from: blockStart,
    to: blockEnd + 1 + next.length,
    insert: `${next}\n${block}`,
    selectionStart: start + shift,
    selectionEnd: Math.min(end + shift, text.length),
  }
}

/** Alt + ↑ / ↓ with no other modifier. */
export function moveLinesDirection(event: {
  key: string
  altKey: boolean
  ctrlKey: boolean
  metaKey: boolean
  shiftKey: boolean
}): 'up' | 'down' | null {
  if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return null
  if (event.key === 'ArrowUp') return 'up'
  if (event.key === 'ArrowDown') return 'down'
  return null
}

/** Applies a move to a textarea through the edit history, so Ctrl + Z undoes it and React sees an input event. */
export function moveTextareaLines(area: HTMLTextAreaElement, direction: 'up' | 'down') {
  const move = moveLines(area.value, area.selectionStart, area.selectionEnd, direction)
  if (!move) return
  area.focus()
  area.setSelectionRange(move.from, move.to)
  if (!document.execCommand('insertText', false, move.insert)) {
    area.setRangeText(move.insert, move.from, move.to)
    area.dispatchEvent(new Event('input', { bubbles: true }))
  }
  area.setSelectionRange(move.selectionStart, move.selectionEnd)
}
