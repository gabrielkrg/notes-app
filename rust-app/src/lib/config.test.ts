import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { storageKey } from './config.ts'

describe('storageKey', () => {
  it('prefixes localStorage keys', () => {
    assert.equal(storageKey('theme', 'notes'), 'notes.theme')
  })
})
