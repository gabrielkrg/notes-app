import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  activeTab,
  closeTab,
  dropTabs,
  initialTabs,
  mapTabRoutes,
  moveTab,
  openTab,
  restoreTabs,
  serializeTabs,
  setActiveRoute,
  shiftActiveTab,
  stepTab,
  tabAt,
  tabShortcut,
  type TabsState,
} from './tabs.ts'

const routes = (state: TabsState) => state.tabs.map((tab) => tab.route)

function three(): TabsState {
  return {
    tabs: [
      { id: 'a', route: 'php/arrays' },
      { id: 'b', route: 'php/oop' },
      { id: 'c', route: '' },
    ],
    active: 'b',
  }
}

describe('tabs', () => {
  it('starts with one tab on the given route', () => {
    const state = initialTabs('php/arrays')
    assert.deepEqual(routes(state), ['php/arrays'])
    assert.equal(activeTab(state).route, 'php/arrays')
  })

  it('points the active tab at a new route', () => {
    assert.deepEqual(routes(setActiveRoute(three(), 'sql')), ['php/arrays', 'sql', ''])
  })

  it('opens a tab right after the active one and activates it', () => {
    const state = openTab(three(), 'sql', 'd')
    assert.deepEqual(routes(state), ['php/arrays', 'php/oop', 'sql', ''])
    assert.equal(state.active, 'd')
  })

  it('activates the right neighbour when the active tab closes', () => {
    const state = closeTab(three(), 'b')
    assert.deepEqual(routes(state), ['php/arrays', ''])
    assert.equal(state.active, 'c')
  })

  it('activates the left neighbour when the last tab in the row closes', () => {
    const state = closeTab({ ...three(), active: 'c' }, 'c')
    assert.equal(state.active, 'b')
  })

  it('keeps the active tab when another one closes', () => {
    assert.equal(closeTab(three(), 'a').active, 'b')
  })

  it('turns the only tab back into the dashboard instead of closing it', () => {
    const only = initialTabs('php/arrays')
    const closed = closeTab(only, only.active)
    assert.deepEqual(routes(closed), [''])
    assert.equal(closed.active, only.active)
  })

  it('steps through tabs and wraps around', () => {
    assert.equal(stepTab(three(), 1).id, 'c')
    assert.equal(stepTab(three(), 2).id, 'a')
    assert.equal(stepTab(three(), -2).id, 'c')
  })

  it('rewrites routes in every tab', () => {
    const state = mapTabRoutes(three(), (route) => route.replace(/^php\//, 'lang/php/'))
    assert.deepEqual(routes(state), ['lang/php/arrays', 'lang/php/oop', ''])
  })

  it('closes tabs whose note is gone', () => {
    const state = dropTabs(three(), (route) => route === 'php/oop')
    assert.deepEqual(routes(state), ['php/arrays', ''])
  })

  it('round-trips through storage, dropping routes that no longer exist', () => {
    const raw = serializeTabs(three())
    const restored = restoreTabs(raw, (route) => route !== 'php/arrays')
    assert.ok(restored)
    assert.deepEqual(routes(restored), ['php/oop', ''])
    assert.equal(activeTab(restored).route, 'php/oop')
  })

  it('moves the active tab on when the saved active one is gone', () => {
    const restored = restoreTabs(serializeTabs(three()), (route) => route !== 'php/oop')
    assert.ok(restored)
    assert.equal(activeTab(restored).route, '')
  })

  it('moves a tab to a new position and keeps the active one', () => {
    const moved = moveTab(three(), 'a', 2)
    assert.deepEqual(routes(moved), ['php/oop', '', 'php/arrays'])
    assert.equal(moved.active, 'b')
    assert.deepEqual(routes(moveTab(three(), 'c', -4)), ['', 'php/arrays', 'php/oop'])
    const same = three()
    assert.equal(moveTab(same, 'b', 1), same)
    assert.equal(moveTab(same, 'zz', 0), same)
  })

  it('shifts the active tab one place, stopping at the ends', () => {
    assert.deepEqual(routes(shiftActiveTab(three(), 1)), ['php/arrays', '', 'php/oop'])
    assert.deepEqual(routes(shiftActiveTab(three(), -1)), ['php/oop', 'php/arrays', ''])
    const first = { ...three(), active: 'a' }
    assert.equal(shiftActiveTab(first, -1), first)
  })

  it('ignores missing or broken saved tabs', () => {
    assert.equal(restoreTabs(null, () => true), null)
    assert.equal(restoreTabs('nope', () => true), null)
    assert.equal(restoreTabs('{"routes":["gone"]}', () => false), null)
  })
})

describe('tabShortcut', () => {
  const action = (event: Parameters<typeof tabShortcut>[0]) => tabShortcut(event)

  it('opens and closes tabs with Ctrl or Cmd', () => {
    for (const mod of ['ctrlKey', 'metaKey']) {
      assert.deepEqual(action({ key: 't', [mod]: true }), { action: 'new' })
      assert.deepEqual(action({ key: 'W', [mod]: true }), { action: 'close' })
    }
  })

  it('steps through tabs with Alt+PageDown / PageUp and Ctrl+Tab', () => {
    assert.deepEqual(action({ key: 'PageDown', altKey: true }), { action: 'next' })
    assert.deepEqual(action({ key: 'PageUp', altKey: true }), { action: 'prev' })
    assert.deepEqual(action({ key: 'Tab', ctrlKey: true }), { action: 'next' })
    assert.deepEqual(action({ key: 'Tab', ctrlKey: true, shiftKey: true }), { action: 'prev' })
  })

  it('moves the active tab with Alt+Shift+PageDown / PageUp', () => {
    assert.deepEqual(action({ key: 'PageDown', altKey: true, shiftKey: true }), { action: 'move', step: 1 })
    assert.deepEqual(action({ key: 'PageUp', altKey: true, shiftKey: true }), { action: 'move', step: -1 })
  })

  it('jumps to a tab with Alt and its number, 9 meaning the last tab', () => {
    assert.deepEqual(action({ key: '1', code: 'Digit1', altKey: true }), { action: 'goto', index: 0 })
    assert.deepEqual(action({ key: '8', code: 'Digit8', altKey: true }), { action: 'goto', index: 7 })
    assert.deepEqual(action({ key: '9', code: 'Digit9', altKey: true }), { action: 'goto', index: -1 })
    assert.deepEqual(action({ key: '3', code: 'Numpad3', altKey: true }), { action: 'goto', index: 2 })
  })

  it('reads the physical number key on layouts where digits need Shift', () => {
    assert.deepEqual(action({ key: '&', code: 'Digit1', altKey: true }), { action: 'goto', index: 0 })
  })

  it('no longer switches with Ctrl and a number or Ctrl+PageDown', () => {
    assert.equal(action({ key: '1', code: 'Digit1', ctrlKey: true }), null)
    assert.equal(action({ key: 'PageDown', ctrlKey: true }), null)
  })

  it('leaves Alt+0, Alt+Home and the editor digit shortcuts alone', () => {
    assert.equal(action({ key: '0', code: 'Digit0', altKey: true }), null)
    assert.equal(action({ key: 'Home', altKey: true }), null)
    assert.equal(action({ key: '1', code: 'Digit1', ctrlKey: true, altKey: true }), null)
    assert.equal(action({ key: '&', code: 'Digit7', ctrlKey: true, shiftKey: true }), null)
  })

  it('ignores plain keys and other modifiers', () => {
    assert.equal(action({ key: 't' }), null)
    assert.equal(action({ key: '1', code: 'Digit1' }), null)
    assert.equal(action({ key: 'Tab' }), null)
    assert.equal(action({ key: 't', ctrlKey: true, altKey: true }), null)
    assert.equal(action({ key: 'T', ctrlKey: true, shiftKey: true }), null)
    assert.equal(action({ key: '1', code: 'Digit1', altKey: true, shiftKey: true }), null)
  })
})

describe('tabAt', () => {
  it('finds a tab by position, or the last one for -1', () => {
    assert.equal(tabAt(three(), 0)?.id, 'a')
    assert.equal(tabAt(three(), -1)?.id, 'c')
    assert.equal(tabAt(three(), 5), null)
  })
})
