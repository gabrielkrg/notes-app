import type { TextMatch } from './find-in-page.ts'

export const FIND_HIGHLIGHT = 'notes-find'

export type RevealOptions = {
  focus?: boolean
}

type HighlightStore = {
  set: (name: string, value: object) => void
  delete: (name: string) => void
}

function highlightStore(doc?: Document): HighlightStore | null {
  const view = (doc || globalThis.document)?.defaultView
  const css = view?.CSS as { highlights?: HighlightStore } | undefined
  return css?.highlights || null
}

function HighlightCtor(doc?: Document): (new (range: Range) => object) | null {
  const view = (doc || globalThis.document)?.defaultView as { Highlight?: new (range: Range) => object } | null
  return view?.Highlight || null
}

export function clearFindHighlight(doc: Document = document): void {
  highlightStore(doc)?.delete(FIND_HIGHLIGHT)
}

// Injected at runtime rather than written in styles.css: the CSS minifier
// (Lightning CSS) does not know the ::highlight() pseudo-element yet and warns
// on every build.
const FIND_STYLE_ID = 'notes-find-highlight-style'
const FIND_STYLE = `::highlight(${FIND_HIGHLIGHT}){color:inherit;background-color:color-mix(in oklch, var(--highlight, rgb(249 226 175)) 72%, transparent)}`

function ensureHighlightStyle(doc: Document): void {
  if (doc.getElementById(FIND_STYLE_ID)) return
  const style = doc.createElement('style')
  style.id = FIND_STYLE_ID
  style.textContent = FIND_STYLE
  ;(doc.head || doc.documentElement).appendChild(style)
}

export function highlightRange(range: Range): boolean {
  const doc = range.startContainer.ownerDocument || document
  const Highlight = HighlightCtor(doc)
  const store = highlightStore(doc)
  if (!Highlight || !store) return false
  ensureHighlightStyle(doc)
  store.set(FIND_HIGHLIGHT, new Highlight(range))
  return true
}

export function collectText(root: HTMLElement): string {
  const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  let out = ''
  let node: Node | null
  while ((node = walker.nextNode())) out += node.nodeValue || ''
  return out
}

export function rangeFromOffsets(root: HTMLElement, start: number, end: number): Range | null {
  const doc = root.ownerDocument
  const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  let offset = 0
  let startNode: Text | null = null
  let startOff = 0
  let endNode: Text | null = null
  let endOff = 0
  let node: Text | null
  while ((node = walker.nextNode() as Text | null)) {
    const len = node.data.length
    if (!startNode && start <= offset + len) {
      startNode = node
      startOff = Math.max(0, start - offset)
    }
    if (end <= offset + len) {
      endNode = node
      endOff = Math.max(0, end - offset)
      break
    }
    offset += len
  }
  if (!startNode || !endNode) return null
  const range = doc.createRange()
  range.setStart(startNode, Math.min(startOff, startNode.data.length))
  range.setEnd(endNode, Math.min(endOff, endNode.data.length))
  return range
}

function isScroller(el: Element): boolean {
  const style = el.ownerDocument.defaultView?.getComputedStyle(el)
  if (!style) return false
  return /(auto|scroll|overlay)/.test(style.overflowY) && el.scrollHeight > el.clientHeight
}

// Center a viewport-relative y coordinate in every scrollable ancestor of
// `from`, innermost first, so the point lands mid-screen even when scrollers
// are nested (code block inside the note pane, note pane inside the page).
function centerPoint(from: Element, getY: () => number | null): void {
  const doc = from.ownerDocument
  let el: Element | null = from.parentElement
  while (el) {
    if (isScroller(el)) {
      const y = getY()
      if (y === null) return
      const box = el.getBoundingClientRect()
      el.scrollTop += y - (box.top + el.clientHeight / 2)
    }
    el = el.parentElement
  }
  const page = doc.scrollingElement
  const view = doc.defaultView
  const y = getY()
  if (page && view && y !== null) page.scrollTop += y - view.innerHeight / 2
}

function rangeMidY(range: Range): number | null {
  const rect = range.getBoundingClientRect()
  if (!rect.width && !rect.height) return null
  return rect.top + rect.height / 2
}

export function revealInElement(root: HTMLElement, match: TextMatch, options: RevealOptions = {}): void {
  const range = rangeFromOffsets(root, match.start, match.end)
  if (!range) return
  highlightRange(range)
  if (options.focus) {
    const sel = root.ownerDocument.getSelection()
    sel?.removeAllRanges()
    sel?.addRange(range)
  }
  const mark = range.startContainer instanceof Element ? range.startContainer : range.startContainer.parentElement
  if (!mark) return
  if (rangeMidY(range) === null) {
    mark.scrollIntoView({ block: 'center', inline: 'nearest' })
    return
  }
  centerPoint(mark, () => rangeMidY(range))
}

const MIRROR_PROPS = [
  'boxSizing', 'width', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft',
  'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth',
  'fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'letterSpacing', 'lineHeight',
  'tabSize', 'textIndent', 'textTransform', 'wordSpacing', 'whiteSpace', 'overflowWrap', 'wordBreak',
] as const

// Measures the y offset (inside the textarea's content) of a character, with
// soft-wrapped lines accounted for, using an off-screen mirror element.
function textareaOffsetY(el: HTMLTextAreaElement, index: number): { top: number; height: number } {
  const doc = el.ownerDocument
  const cs = doc.defaultView?.getComputedStyle(el)
  const mirror = doc.createElement('div')
  const ms = mirror.style
  if (cs) for (const prop of MIRROR_PROPS) ms[prop] = cs[prop]
  if (cs) ms.width = `${el.clientWidth + Number.parseFloat(cs.borderLeftWidth || '0') + Number.parseFloat(cs.borderRightWidth || '0')}px`
  if (el.getAttribute('wrap') === 'off') ms.whiteSpace = 'pre'
  else if (!cs || cs.whiteSpace === 'normal') ms.whiteSpace = 'pre-wrap'
  ms.position = 'absolute'
  ms.visibility = 'hidden'
  ms.top = '0'
  ms.left = '-99999px'
  ms.overflow = 'hidden'
  mirror.textContent = el.value.slice(0, index)
  const marker = doc.createElement('span')
  marker.textContent = el.value.slice(index, index + 1) || '.'
  mirror.appendChild(marker)
  doc.body.appendChild(mirror)
  const top = marker.offsetTop
  const height = marker.offsetHeight
  mirror.remove()
  return { top, height }
}

export function revealInTextarea(
  el: HTMLTextAreaElement,
  match: TextMatch,
  scroller?: HTMLElement,
  options: RevealOptions = {},
): void {
  if (options.focus) el.setSelectionRange(match.start, match.end)
  const { top, height } = textareaOffsetY(el, match.start)
  const host = scroller || el
  if (host === el && el.scrollHeight > el.clientHeight) {
    el.scrollTop = Math.max(0, top + height / 2 - el.clientHeight / 2)
  }
  centerPoint(el, () => {
    const box = el.getBoundingClientRect()
    return box.top + el.clientTop + top - el.scrollTop + height / 2
  })
}

export function clearElementSelection(root: HTMLElement | null): void {
  if (!root) return
  root.ownerDocument.getSelection()?.removeAllRanges()
}
