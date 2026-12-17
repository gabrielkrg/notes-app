import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import {
  Bold,
  Code,
  Heading1,
  Heading2,
  Heading3,
  Italic,
  Link,
  List,
  ListOrdered,
  Minus,
  SquareCode,
  TextQuote,
} from '@/components/icons'

import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Textarea } from '@/components/ui/textarea'
import { EDITOR_SHORTCUT_LABELS, editorShortcut, type EditorAction } from '@/lib/editor-shortcuts.ts'
import { collectText, revealInElement, revealInTextarea, type RevealOptions } from '@/lib/find-dom.ts'
import type { TextMatch } from '@/lib/find-in-page.ts'
import { htmlToMd, joinNote, mdToHtml, splitFrontmatter } from '@/lib/md-wysiwyg.ts'
import { moveLinesDirection, moveTextareaLines } from '@/lib/move-lines.ts'
import { loadNoteEditorTab, saveNoteEditorTab, type NoteEditorTab } from '@/lib/note-editor-tab.ts'

export type NoteEditorHandle = {
  flush: () => string
  findText: () => string
  revealMatch: (match: TextMatch, options?: RevealOptions) => void
}

type NoteEditorProps = {
  value: string
  onChange?: (value: string) => void
  /** Put the caret in the editor as soon as it mounts. */
  autoFocus?: boolean
}

export const NoteEditor = forwardRef<NoteEditorHandle, NoteEditorProps>(function NoteEditor({ value, onChange, autoFocus = false }, ref) {
  const [tab, setTab] = useState<NoteEditorTab>(() => loadNoteEditorTab(window.localStorage))
  const visualRef = useRef<HTMLDivElement>(null)
  const textRef = useRef<HTMLTextAreaElement>(null)
  const prefixRef = useRef('')
  const lastEmittedRef = useRef(value)
  const tabRef = useRef(tab)
  const syncedTabRef = useRef<NoteEditorTab | null>(null)
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange
  tabRef.current = tab

  function emitMarkdown(next: string) {
    lastEmittedRef.current = next
    onChangeRef.current?.(next)
    return next
  }

  function emitFromVisual() {
    const html = visualRef.current?.innerHTML || ''
    return emitMarkdown(joinNote(prefixRef.current, htmlToMd(html)))
  }

  useLayoutEffect(() => {
    const tabChanged = syncedTabRef.current !== tab
    const external = value !== lastEmittedRef.current
    syncedTabRef.current = tab
    if (external) {
      lastEmittedRef.current = value
      prefixRef.current = splitFrontmatter(value).prefix
    }
    if (tab !== 'editor' || !visualRef.current) return
    if (!external && !tabChanged && visualRef.current.childNodes.length) return
    const { prefix, body } = splitFrontmatter(lastEmittedRef.current)
    prefixRef.current = prefix
    visualRef.current.innerHTML = mdToHtml(body) || '<p><br></p>'
  }, [value, tab])

  useEffect(() => {
    if (!autoFocus) return
    // Next frame, so a closing menu that hands focus back to its trigger doesn't take it away.
    const frame = requestAnimationFrame(() => {
      const el = tabRef.current === 'editor' ? visualRef.current : textRef.current
      el?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(frame)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useImperativeHandle(ref, () => ({
    flush() {
      if (tabRef.current === 'editor' && visualRef.current) return emitFromVisual()
      return lastEmittedRef.current
    },
    findText() {
      if (tabRef.current === 'editor' && visualRef.current) return collectText(visualRef.current)
      return lastEmittedRef.current
    },
    revealMatch(match: TextMatch, options?: RevealOptions) {
      if (tabRef.current === 'editor' && visualRef.current) {
        revealInElement(visualRef.current, match, options)
        return
      }
      if (textRef.current) revealInTextarea(textRef.current, match, undefined, options)
    },
  }))

  function selectTab(next: NoteEditorTab) {
    if (next === tab) return
    if (tab === 'editor') emitFromVisual()
    saveNoteEditorTab(window.localStorage, next)
    setTab(next)
  }

  function onTextChange(event: React.ChangeEvent<HTMLTextAreaElement>) {
    const next = event.target.value
    prefixRef.current = splitFrontmatter(next).prefix
    emitMarkdown(next)
  }

  function onTextKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    const direction = moveLinesDirection(event)
    if (!direction) return
    event.preventDefault()
    event.stopPropagation()
    moveTextareaLines(event.currentTarget, direction)
  }

  function run(command: string, argument?: string) {
    visualRef.current?.focus()
    document.execCommand(command, false, argument)
    if (command === 'insertOrderedList' || command === 'insertUnorderedList') unwrapListsFromParagraphs(visualRef.current)
    emitFromVisual()
  }

  function insertLink() {
    const url = window.prompt('Link URL')
    if (!url) return
    run('createLink', url)
  }

  function wrapInline(tagName: string) {
    visualRef.current?.focus()
    const ctx = selectionIn(visualRef.current)
    if (!ctx) return
    const el = document.createElement(tagName)
    try {
      if (ctx.range.collapsed) {
        el.appendChild(document.createTextNode('\u200b'))
        ctx.range.insertNode(el)
      } else {
        ctx.range.surroundContents(el)
      }
    } catch {
      el.appendChild(ctx.range.extractContents())
      ctx.range.insertNode(el)
    }
    ctx.sel.selectAllChildren(el)
    emitFromVisual()
  }

  function wrapCodeBlock() {
    visualRef.current?.focus()
    const ctx = selectionIn(visualRef.current)
    if (!ctx) return
    const lang = window.prompt('Language (optional)', '')
    if (lang == null) return
    const pre = document.createElement('pre')
    pre.setAttribute('data-md-code', lang.trim())
    const code = document.createElement('code')
    if (ctx.range.collapsed) {
      code.appendChild(document.createElement('br'))
    } else {
      code.appendChild(ctx.range.extractContents())
    }
    pre.appendChild(code)
    ctx.range.insertNode(pre)
    emitFromVisual()
  }

  const actions: Record<EditorAction, () => void> = {
    bold: () => run('bold'),
    italic: () => run('italic'),
    link: insertLink,
    paragraph: () => run('formatBlock', '<p>'),
    h1: () => run('formatBlock', '<h1>'),
    h2: () => run('formatBlock', '<h2>'),
    h3: () => run('formatBlock', '<h3>'),
    orderedList: () => run('insertOrderedList'),
    bulletList: () => run('insertUnorderedList'),
    quote: () => run('formatBlock', '<blockquote>'),
    inlineCode: () => wrapInline('code'),
    codeBlock: wrapCodeBlock,
  }

  function onVisualKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    const direction = moveLinesDirection(event)
    if (direction) {
      event.preventDefault()
      event.stopPropagation()
      if (moveVisualBlocks(visualRef.current, direction)) emitFromVisual()
      return
    }
    const action = editorShortcut({
      key: event.key,
      code: event.code,
      ctrlKey: event.ctrlKey,
      metaKey: event.metaKey,
      altKey: event.altKey,
      shiftKey: event.shiftKey,
      altGraph: event.getModifierState('AltGraph'),
    })
    if (!action) return
    event.preventDefault()
    event.stopPropagation()
    actions[action]()
  }

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-lg border p-0.5">
          <Button
            type="button"
            variant={tab === 'editor' ? 'secondary' : 'ghost'}
            size="sm"
            aria-pressed={tab === 'editor'}
            onClick={() => selectTab('editor')}
          >
            Editor
          </Button>
          <Button
            type="button"
            variant={tab === 'text' ? 'secondary' : 'ghost'}
            size="sm"
            aria-pressed={tab === 'text'}
            onClick={() => selectTab('text')}
          >
            Text
          </Button>
        </div>
      </div>

      {tab === 'editor' ? (
        <>
          <div className="flex flex-wrap items-center gap-0.5 rounded-lg border p-1">
            <ToolButton label="Bold" action="bold" onClick={actions.bold}>
              <Bold />
            </ToolButton>
            <ToolButton label="Italic" action="italic" onClick={actions.italic}>
              <Italic />
            </ToolButton>
            <ToolSep />
            <ToolButton label="Heading 1" action="h1" onClick={actions.h1}>
              <Heading1 />
            </ToolButton>
            <ToolButton label="Heading 2" action="h2" onClick={actions.h2}>
              <Heading2 />
            </ToolButton>
            <ToolButton label="Heading 3" action="h3" onClick={actions.h3}>
              <Heading3 />
            </ToolButton>
            <ToolSep />
            <ToolButton label="Bullet list" action="bulletList" onClick={actions.bulletList}>
              <List />
            </ToolButton>
            <ToolButton label="Numbered list" action="orderedList" onClick={actions.orderedList}>
              <ListOrdered />
            </ToolButton>
            <ToolSep />
            <ToolButton label="Link" action="link" onClick={actions.link}>
              <Link />
            </ToolButton>
            <ToolButton label="Inline code" action="inlineCode" onClick={actions.inlineCode}>
              <Code />
            </ToolButton>
            <ToolButton label="Code block" action="codeBlock" onClick={actions.codeBlock}>
              <SquareCode />
            </ToolButton>
            <ToolButton label="Quote" action="quote" onClick={actions.quote}>
              <TextQuote />
            </ToolButton>
            <ToolButton label="Horizontal rule" onClick={() => run('insertHorizontalRule')}>
              <Minus />
            </ToolButton>
          </div>
          <div
            ref={visualRef}
            contentEditable
            suppressContentEditableWarning
            spellCheck={false}
            role="textbox"
            aria-multiline="true"
            aria-label="Note editor"
            className="typeset typeset-docs min-h-128 max-w-none overflow-auto rounded-lg border border-input bg-transparent px-4 py-3 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 [&>:first-child]:mt-0 [&_[data-md-raw]]:whitespace-pre-wrap dark:bg-input/30"
            onInput={emitFromVisual}
            onKeyDown={onVisualKeyDown}
          />
        </>
      ) : (
        <Textarea
          ref={textRef}
          value={value}
          onChange={onTextChange}
          onKeyDown={onTextKeyDown}
          spellCheck={false}
          aria-label="Note source"
          className="min-h-128 resize-y font-mono text-[13px] leading-relaxed field-sizing-fixed"
        />
      )}
    </div>
  )
})

const IS_MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

function shortcutLabel(action: EditorAction) {
  const label = EDITOR_SHORTCUT_LABELS[action]
  return IS_MAC ? label.replace('Ctrl', '⌘').replace('Alt', '⌥') : label
}

function ToolButton({
  label,
  action,
  onClick,
  children,
}: {
  label: string
  action?: EditorAction
  onClick: () => void
  children: ReactNode
}) {
  const title = action ? `${label} (${shortcutLabel(action)})` : label
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      aria-label={label}
      aria-keyshortcuts={action ? EDITOR_SHORTCUT_LABELS[action].replaceAll(' + ', '+').replace('Ctrl', 'Control') : undefined}
      title={title}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
    >
      {children}
    </Button>
  )
}

function ToolSep() {
  return <Separator orientation="vertical" className="mx-1 h-5" />
}

/** Chromium's list commands can leave a <ul>/<ol> inside a <p>, which the Markdown converter drops. */
function unwrapListsFromParagraphs(root: HTMLElement | null) {
  root?.querySelectorAll('p:has(> ul, > ol)').forEach((p) => {
    p.replaceWith(...Array.from(p.childNodes))
  })
}

function selectionIn(root: HTMLElement | null) {
  const sel = window.getSelection()
  if (!sel || sel.rangeCount === 0 || !root) return null
  const range = sel.getRangeAt(0)
  if (!root.contains(range.commonAncestorContainer)) return null
  return { sel, range }
}

/** Block that Alt + ↑ / ↓ moves: the list item holding the node, or else the editor's top-level child. */
function movableBlock(root: HTMLElement, node: Node): Element | null {
  let el: Node | null = node
  while (el && el !== root) {
    if (el instanceof HTMLLIElement || el.parentNode === root) return el as Element
    el = el.parentNode
  }
  return null
}

/** Swaps the blocks the selection covers with the sibling above or below, keeping the caret in place. */
function moveVisualBlocks(root: HTMLElement | null, direction: 'up' | 'down') {
  const ctx = selectionIn(root)
  if (!ctx || !root) return false
  const { startContainer, startOffset, endContainer, endOffset } = ctx.range
  const first = movableBlock(root, startContainer)
  if (!first) return false
  let last = movableBlock(root, endContainer)
  if (!last || last.parentNode !== first.parentNode) last = first
  const parent = first.parentNode!
  if (direction === 'up') {
    const prev = first.previousElementSibling
    if (!prev) return false
    parent.insertBefore(prev, last.nextSibling)
  } else {
    const next = last.nextElementSibling
    if (!next) return false
    parent.insertBefore(next, first)
  }
  const range = document.createRange()
  range.setStart(startContainer, startOffset)
  range.setEnd(endContainer, endOffset)
  ctx.sel.removeAllRanges()
  ctx.sel.addRange(range)
  ;(first as HTMLElement).scrollIntoView?.({ block: 'nearest' })
  return true
}
