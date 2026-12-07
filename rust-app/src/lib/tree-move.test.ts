import assert from 'node:assert/strict'
import { it } from 'node:test'
import { canDropInto, movedPath, parentPath } from './tree-move.ts'

it('finds the parent folder of a path', () => {
  assert.equal(parentPath('notes/a/b.md'), 'notes/a')
  assert.equal(parentPath('notes/a/'), 'notes')
  assert.equal(parentPath('notes'), '')
})

it('only allows drops that move the item somewhere valid', () => {
  const note = { kind: 'note', file: 'notes/a/hello.md' } as const
  assert.equal(canDropInto(note, 'notes/b'), true)
  assert.equal(canDropInto(note, 'notes'), true)
  assert.equal(canDropInto(note, 'notes/a'), false)
  const folder = { kind: 'folder', path: 'notes/a' } as const
  assert.equal(canDropInto(folder, 'notes/b'), true)
  assert.equal(canDropInto(folder, 'notes'), false)
  assert.equal(canDropInto(folder, 'notes/a'), false)
  assert.equal(canDropInto(folder, 'notes/a/sub'), false)
  assert.equal(canDropInto(folder, 'notes/ab'), true)
  assert.equal(canDropInto(null, 'notes/b'), false)
})

it('remaps routes under a moved folder', () => {
  assert.equal(movedPath('notes/a', 'notes/a', 'notes/b/a'), 'notes/b/a')
  assert.equal(movedPath('notes/a/x', 'notes/a', 'notes/b/a'), 'notes/b/a/x')
  assert.equal(movedPath('notes/ab', 'notes/a', 'notes/b/a'), 'notes/ab')
})
