import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  activeTab,
  closeTab,
  dropTabs,
  initialTabs,
  mapTabRoutes,
  openTab,
  restoreTabs,
  serializeTabs,
  setActiveRoute,
  stepTab,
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

  it('ignores missing or broken saved tabs', () => {
    assert.equal(restoreTabs(null, () => true), null)
    assert.equal(restoreTabs('nope', () => true), null)
    assert.equal(restoreTabs('{"routes":["gone"]}', () => false), null)
  })
})

describe('tabShortcut', () => {
  it('maps the tab shortcuts with Ctrl or Cmd', () => {
    for (const mod of ['ctrlKey', 'metaKey']) {
      assert.equal(tabShortcut({ key: 't', [mod]: true }), 'new')
      assert.equal(tabShortcut({ key: 'W', [mod]: true }), 'close')
      assert.equal(tabShortcut({ key: 'Tab', [mod]: true }), 'next')
      assert.equal(tabShortcut({ key: 'Tab', [mod]: true, shiftKey: true }), 'prev')
      assert.equal(tabShortcut({ key: 'PageDown', [mod]: true }), 'next')
      assert.equal(tabShortcut({ key: 'PageUp', [mod]: true }), 'prev')
    }
  })

  it('ignores plain keys and other modifiers', () => {
    assert.equal(tabShortcut({ key: 't' }), null)
    assert.equal(tabShortcut({ key: 'Tab' }), null)
    assert.equal(tabShortcut({ key: 't', ctrlKey: true, altKey: true }), null)
    assert.equal(tabShortcut({ key: 'T', ctrlKey: true, shiftKey: true }), null)
  })
})
