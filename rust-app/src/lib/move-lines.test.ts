import assert from 'node:assert/strict'
import { it } from 'node:test'
import { moveLines, moveLinesDirection } from './move-lines.ts'

function apply(text: string, start: number, end: number, direction: 'up' | 'down') {
  const move = moveLines(text, start, end, direction)
  if (!move) return null
  const next = text.slice(0, move.from) + move.insert + text.slice(move.to)
  return { text: next, selected: next.slice(move.selectionStart, move.selectionEnd), caret: move.selectionStart }
}

it('moves the caret line up and down', () => {
  const text = 'one\ntwo\nthree'
  assert.deepEqual(apply(text, 5, 5, 'up'), { text: 'two\none\nthree', selected: '', caret: 1 })
  assert.deepEqual(apply(text, 5, 5, 'down'), { text: 'one\nthree\ntwo', selected: '', caret: 11 })
})

it('stops at the first and last line', () => {
  assert.equal(moveLines('one\ntwo', 1, 1, 'up'), null)
  assert.equal(moveLines('one\ntwo', 5, 5, 'down'), null)
  assert.equal(moveLines('', 0, 0, 'down'), null)
})

it('moves every line the selection touches and keeps it selected', () => {
  const text = 'a\nbb\ncc\nd'
  assert.deepEqual(apply(text, 3, 6, 'up'), { text: 'bb\ncc\na\nd', selected: 'b\nc', caret: 1 })
  assert.deepEqual(apply(text, 3, 6, 'down'), { text: 'a\nd\nbb\ncc', selected: 'b\nc', caret: 5 })
})

it('leaves out a line the selection only reaches the start of', () => {
  const text = 'a\nb\nc'
  assert.deepEqual(apply(text, 2, 4, 'down'), { text: 'a\nc\nb', selected: 'b', caret: 4 })
})

it('handles empty lines', () => {
  assert.deepEqual(apply('a\n\nb', 2, 2, 'down'), { text: 'a\nb\n', selected: '', caret: 4 })
  assert.deepEqual(apply('a\n\nb', 2, 2, 'up'), { text: '\na\nb', selected: '', caret: 0 })
})

it('only reacts to Alt + arrow', () => {
  const base = { altKey: true, ctrlKey: false, metaKey: false, shiftKey: false }
  assert.equal(moveLinesDirection({ ...base, key: 'ArrowUp' }), 'up')
  assert.equal(moveLinesDirection({ ...base, key: 'ArrowDown' }), 'down')
  assert.equal(moveLinesDirection({ ...base, key: 'ArrowDown', shiftKey: true }), null)
  assert.equal(moveLinesDirection({ ...base, key: 'ArrowDown', altKey: false }), null)
  assert.equal(moveLinesDirection({ ...base, key: 'ArrowLeft' }), null)
})
