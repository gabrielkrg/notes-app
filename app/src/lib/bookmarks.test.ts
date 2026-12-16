import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { bookmarkEntries, filterBookmarks, parseBookmarks, toggleBookmark } from './bookmarks.ts'

describe('parseBookmarks', () => {
  it('defaults unknown values to an empty list', () => {
    assert.deepEqual(parseBookmarks(null), [])
    assert.deepEqual(parseBookmarks(''), [])
    assert.deepEqual(parseBookmarks({}), [])
  })

  it('keeps unique trimmed file paths in order', () => {
    assert.deepEqual(parseBookmarks([' php/arrays.md ', 'php/arrays.md', 'sql/joins.md', '']), [
      'php/arrays.md',
      'sql/joins.md',
    ])
  })
})

describe('toggleBookmark', () => {
  it('adds a missing file and removes one that is already bookmarked', () => {
    assert.deepEqual(toggleBookmark([], 'php/arrays.md'), ['php/arrays.md'])
    assert.deepEqual(toggleBookmark(['php/arrays.md', 'sql/joins.md'], 'php/arrays.md'), ['sql/joins.md'])
  })

  it('ignores a blank file path', () => {
    assert.deepEqual(toggleBookmark(['php/arrays.md'], '  '), ['php/arrays.md'])
  })
})

describe('bookmarkEntries', () => {
  it('resolves titles and routes from known pages', () => {
    const entries = bookmarkEntries(['php/arrays.md', 'missing.md'], {
      'php/arrays.md': { file: 'php/arrays.md', title: 'Arrays', route: 'php/arrays' },
    })
    assert.deepEqual(entries, [
      { file: 'php/arrays.md', title: 'Arrays', route: 'php/arrays' },
      { file: 'missing.md', title: 'missing.md', route: null },
    ])
  })
})

describe('filterBookmarks', () => {
  const entries = [
    { file: 'php/arrays.md', title: 'Arrays', route: 'php/arrays' },
    { file: 'laravel/queues.md', title: 'Queues and jobs', route: 'laravel/queues' },
  ]

  it('returns every bookmark for an empty query', () => {
    assert.deepEqual(filterBookmarks(entries, '  '), entries)
  })

  it('matches the title or the path, ignoring case', () => {
    assert.deepEqual(filterBookmarks(entries, 'ARR').map((e) => e.file), ['php/arrays.md'])
    assert.deepEqual(filterBookmarks(entries, 'laravel').map((e) => e.file), ['laravel/queues.md'])
  })

  it('needs every word to match', () => {
    assert.deepEqual(filterBookmarks(entries, 'queues jobs').map((e) => e.file), ['laravel/queues.md'])
    assert.deepEqual(filterBookmarks(entries, 'queues arrays'), [])
  })
})
