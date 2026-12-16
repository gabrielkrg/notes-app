import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  depthPad,
  dirOpenId,
  ensureOpenId,
  folderOpenChange,
  toggleOpenId,
  treeLine,
} from './sidebar-tree.ts'

function padUnits(className: string | undefined) {
  if (!className) return 2
  const match = className.match(/pl-(\d+)/)
  assert.ok(match, `expected padding class, got ${className}`)
  return Number(match[1])
}

function lineLeft(className: string) {
  const match = className.match(/before:left-(\d+)/)
  assert.ok(match, `expected tree line offset, got ${className}`)
  return Number(match[1])
}

describe('sidebar tree indent', () => {
  it('indents every nested level by the same 24px step', () => {
    assert.equal(depthPad(0), undefined)
    for (const depth of [1, 2, 3, 4]) {
      assert.equal(padUnits(depthPad(depth)) - padUnits(depthPad(depth - 1)), 6)
    }
  })

  it('runs each guide line under the parent row icon', () => {
    for (const depth of [0, 1, 2, 3]) {
      assert.equal(lineLeft(treeLine(depth)), padUnits(depthPad(depth)) + 2)
    }
  })
})

const folders = [
  { type: 'dir' as const, id: 'notes', path: 'notes' },
  { type: 'dir' as const, id: 'docs', path: 'documents' },
  { type: 'page' as const, id: 'readme', path: 'readme' },
]

describe('dirOpenId', () => {
  it('finds the folder that contains the current route', () => {
    assert.equal(dirOpenId(folders, 'notes/php/arrays'), 'notes')
    assert.equal(dirOpenId(folders, 'documents'), 'docs')
  })

  it('returns null when the route is not inside a folder', () => {
    assert.equal(dirOpenId(folders, ''), null)
    assert.equal(dirOpenId(folders, 'readme'), null)
  })
})

describe('toggleOpenId', () => {
  it('can keep more than one folder open', () => {
    const next = toggleOpenId(toggleOpenId([], 'notes', true), 'docs', true)
    assert.deepEqual(next, ['notes', 'docs'])
  })

  it('closes one folder without closing the others', () => {
    assert.deepEqual(toggleOpenId(['notes', 'docs'], 'notes', false), ['docs'])
  })
})

describe('ensureOpenId', () => {
  it('opens the route folder without dropping folders already open', () => {
    assert.deepEqual(ensureOpenId(['docs'], 'notes'), ['docs', 'notes'])
    assert.deepEqual(ensureOpenId(['notes'], 'notes'), ['notes'])
    assert.deepEqual(ensureOpenId(['docs'], null), ['docs'])
  })
})

describe('folderOpenChange', () => {
  it('navigates when a closed folder is opened', () => {
    assert.deepEqual(folderOpenChange(true, 'documents', 'notes/php'), {
      open: true,
      go: 'documents',
    })
  })

  it('can close a folder without navigating away', () => {
    assert.deepEqual(folderOpenChange(false, 'documents', 'notes/php'), { open: false })
  })
})
