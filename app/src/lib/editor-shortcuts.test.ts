import assert from 'node:assert/strict'
import { it } from 'node:test'
import { editorShortcut } from './editor-shortcuts.ts'

it('maps editor formatting shortcuts with Ctrl and Cmd', () => {
  for (const modifier of ['ctrlKey', 'metaKey']) {
    for (const [event, action] of [
      [{ key: 'b' }, 'bold'],
      [{ key: 'I' }, 'italic'],
      [{ key: 'k' }, 'link'],
      [{ key: '`', code: 'Backquote' }, 'inlineCode'],
      [{ key: '0', code: 'Digit0', altKey: true }, 'paragraph'],
      [{ key: '1', code: 'Digit1', altKey: true }, 'h1'],
      [{ key: '¡', code: 'Digit1', altKey: true }, 'h1'],
      [{ key: '2', code: 'Numpad2', altKey: true }, 'h2'],
      [{ key: '3', code: 'Digit3', altKey: true }, 'h3'],
      [{ key: 'c', code: 'KeyC', altKey: true }, 'codeBlock'],
      [{ key: '&', code: 'Digit7', shiftKey: true }, 'orderedList'],
      [{ key: '*', code: 'Digit8', shiftKey: true }, 'bulletList'],
      [{ key: '(', code: 'Digit9', shiftKey: true }, 'quote'],
    ] as const) {
      assert.equal(editorShortcut({ ...event, [modifier]: true }), action)
    }
  }
})

it('ignores plain keys, AltGr, and unrelated combinations', () => {
  assert.equal(editorShortcut({ key: 'b' }), null)
  assert.equal(editorShortcut({ key: '1', code: 'Digit1', altKey: true }), null)
  assert.equal(editorShortcut({ key: '¹', code: 'Digit1', ctrlKey: true, altKey: true, altGraph: true }), null)
  assert.equal(editorShortcut({ key: 'B', ctrlKey: true, shiftKey: true }), null)
  assert.equal(editorShortcut({ key: '1', code: 'Digit1', ctrlKey: true }), null)
  assert.equal(editorShortcut({ key: 'e', ctrlKey: true }), null)
  assert.equal(editorShortcut({ key: '!', code: 'Digit1', ctrlKey: true, altKey: true, shiftKey: true }), null)
})
