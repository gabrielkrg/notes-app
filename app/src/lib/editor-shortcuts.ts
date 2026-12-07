export type EditorAction =
  | 'bold'
  | 'italic'
  | 'link'
  | 'paragraph'
  | 'h1'
  | 'h2'
  | 'h3'
  | 'orderedList'
  | 'bulletList'
  | 'quote'
  | 'inlineCode'
  | 'codeBlock'

export type EditorKeyEvent = {
  key: string
  code?: string
  ctrlKey?: boolean
  metaKey?: boolean
  altKey?: boolean
  shiftKey?: boolean
  altGraph?: boolean
}

/** Labels shown in toolbar tooltips and the shortcut guide (Cmd replaces Ctrl on macOS). */
export const EDITOR_SHORTCUT_LABELS: Record<EditorAction, string> = {
  bold: 'Ctrl + B',
  italic: 'Ctrl + I',
  link: 'Ctrl + K',
  paragraph: 'Ctrl + Alt + 0',
  h1: 'Ctrl + Alt + 1',
  h2: 'Ctrl + Alt + 2',
  h3: 'Ctrl + Alt + 3',
  orderedList: 'Ctrl + Shift + 7',
  bulletList: 'Ctrl + Shift + 8',
  quote: 'Ctrl + Shift + 9',
  inlineCode: 'Ctrl + `',
  codeBlock: 'Ctrl + Alt + C',
}

/** Digit from the physical key, so Shift/Alt layouts (e.g. Shift+7 = "&") still match. */
function digit(event: EditorKeyEvent) {
  const match = /^(?:Digit|Numpad)(\d)$/.exec(event.code || '')
  if (match) return match[1]
  return /^\d$/.test(event.key) ? event.key : null
}

export function editorShortcut(event: EditorKeyEvent): EditorAction | null {
  if (!(event.ctrlKey || event.metaKey) || event.altGraph) return null
  const key = event.key.toLowerCase()
  const n = digit(event)
  if (event.altKey && event.shiftKey) return null
  if (event.altKey) {
    if (n === '0') return 'paragraph'
    if (n === '1') return 'h1'
    if (n === '2') return 'h2'
    if (n === '3') return 'h3'
    if (event.code === 'KeyC' || key === 'c') return 'codeBlock'
    return null
  }
  if (event.shiftKey) {
    if (n === '7') return 'orderedList'
    if (n === '8') return 'bulletList'
    if (n === '9') return 'quote'
    return null
  }
  if (key === 'b') return 'bold'
  if (key === 'i') return 'italic'
  if (key === 'k') return 'link'
  if (key === '`' || event.code === 'Backquote') return 'inlineCode'
  return null
}
