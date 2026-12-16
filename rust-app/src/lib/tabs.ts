// Open tabs in the title bar. Each tab holds the route it shows ('' is the
// dashboard); the active tab's route is the app's current route.

export type Tab = { id: string; route: string }
export type TabsState = { tabs: Tab[]; active: string }

let counter = 0
export function newTabId(): string {
  counter += 1
  return `tab-${Date.now().toString(36)}-${counter}`
}

export function initialTabs(route = ''): TabsState {
  const tab = { id: newTabId(), route }
  return { tabs: [tab], active: tab.id }
}

export function activeTab(state: TabsState): Tab {
  return state.tabs.find((tab) => tab.id === state.active) || state.tabs[0]
}

/** Point the active tab at `route`. */
export function setActiveRoute(state: TabsState, route: string): TabsState {
  const current = activeTab(state)
  if (!current || current.route === route) return state
  return { ...state, tabs: state.tabs.map((tab) => (tab.id === current.id ? { ...tab, route } : tab)) }
}

/** Open `route` in a new tab right after the active one and make it active. */
export function openTab(state: TabsState, route: string, id = newTabId()): TabsState {
  const at = state.tabs.findIndex((tab) => tab.id === state.active)
  const tabs = [...state.tabs]
  tabs.splice(at < 0 ? tabs.length : at + 1, 0, { id, route })
  return { tabs, active: id }
}

/**
 * Close a tab. Closing the active tab activates its right neighbour (or the left
 * one at the end). The last tab never closes; it goes back to the dashboard.
 */
export function closeTab(state: TabsState, id: string): TabsState {
  const at = state.tabs.findIndex((tab) => tab.id === id)
  if (at < 0) return state
  if (state.tabs.length === 1) return { tabs: [{ ...state.tabs[0], route: '' }], active: state.tabs[0].id }
  const tabs = state.tabs.filter((tab) => tab.id !== id)
  if (state.active !== id) return { ...state, tabs }
  return { tabs, active: tabs[Math.min(at, tabs.length - 1)].id }
}

/** The tab `step` places from the active one, wrapping around. */
export function stepTab(state: TabsState, step: number): Tab {
  const at = Math.max(0, state.tabs.findIndex((tab) => tab.id === state.active))
  const n = state.tabs.length
  return state.tabs[(((at + step) % n) + n) % n]
}

/** Move tab `id` to position `to` (clamped), keeping the active tab. */
export function moveTab(state: TabsState, id: string, to: number): TabsState {
  const from = state.tabs.findIndex((tab) => tab.id === id)
  if (from < 0) return state
  const target = Math.max(0, Math.min(to, state.tabs.length - 1))
  if (target === from) return state
  const tabs = [...state.tabs]
  const [tab] = tabs.splice(from, 1)
  tabs.splice(target, 0, tab)
  return { ...state, tabs }
}

/** Move the active tab `step` places left or right, stopping at the ends. */
export function shiftActiveTab(state: TabsState, step: number): TabsState {
  const at = state.tabs.findIndex((tab) => tab.id === state.active)
  return at < 0 ? state : moveTab(state, state.active, at + step)
}

/** Rewrite every tab's route, e.g. after a note or folder is renamed or moved. */
export function mapTabRoutes(state: TabsState, fn: (route: string) => string): TabsState {
  let changed = false
  const tabs = state.tabs.map((tab) => {
    const route = fn(tab.route)
    if (route === tab.route) return tab
    changed = true
    return { ...tab, route }
  })
  return changed ? { ...state, tabs } : state
}

/** Close every tab whose route matches, e.g. after the note it shows is deleted. */
export function dropTabs(state: TabsState, gone: (route: string) => boolean): TabsState {
  let next = state
  for (const tab of state.tabs) {
    if (tab.route && gone(tab.route)) next = closeTab(next, tab.id)
  }
  return next
}

export function serializeTabs(state: TabsState): string {
  const at = Math.max(0, state.tabs.findIndex((tab) => tab.id === state.active))
  return JSON.stringify({ routes: state.tabs.map((tab) => tab.route), active: at })
}

/**
 * Tabs saved by serializeTabs, keeping only routes `exists` accepts ('' always
 * is). Null when nothing usable was saved.
 */
export function restoreTabs(raw: string | null, exists: (route: string) => boolean): TabsState | null {
  if (!raw) return null
  let saved: unknown
  try {
    saved = JSON.parse(raw)
  } catch {
    return null
  }
  const data = saved as { routes?: unknown; active?: unknown }
  if (!data || !Array.isArray(data.routes)) return null
  const activeAt = typeof data.active === 'number' ? data.active : 0
  const kept = data.routes
    .map((route, index) => ({ route, index }))
    .filter((item): item is { route: string; index: number } => typeof item.route === 'string')
    .filter((item) => item.route === '' || exists(item.route))
  if (!kept.length) return null
  const tabs = kept.map((item) => ({ id: newTabId(), route: item.route }))
  const pick = kept.findIndex((item) => item.index >= activeAt)
  const active = tabs[pick < 0 ? tabs.length - 1 : pick].id
  return { tabs, active }
}

export type TabShortcut =
  | { action: 'new' | 'close' | 'next' | 'prev' }
  /** Move the active tab one place right (1) or left (-1). */
  | { action: 'move'; step: 1 | -1 }
  /** Jump to the tab at `index` (0-based); -1 is the last tab. */
  | { action: 'goto'; index: number }

/** The digit of a number-row or keypad key, read from the physical key so layouts
 *  where digits need Shift (e.g. AZERTY) still match. */
function digitKey(event: { key: string; code?: string }): number | null {
  const match = /^(?:Digit|Numpad)(\d)$/.exec(event.code || '')
  if (match) return Number(match[1])
  return /^\d$/.test(event.key) ? Number(event.key) : null
}

/**
 * Ctrl+T new tab and Ctrl+W close. Switching uses Alt: Alt+1 to Alt+8 jump to
 * that tab, Alt+9 to the last one, Alt+PageDown / Alt+PageUp go to the next or
 * previous tab. Ctrl+Tab / Ctrl+Shift+Tab also step, since Alt+Tab belongs to
 * the system's window switcher. Alt+Shift+PageDown / Alt+Shift+PageUp move the
 * active tab right or left.
 */
export function tabShortcut(event: {
  key: string
  code?: string
  ctrlKey?: boolean
  metaKey?: boolean
  altKey?: boolean
  shiftKey?: boolean
}): TabShortcut | null {
  const key = event.key.toLowerCase()
  const mod = event.ctrlKey || event.metaKey
  if (event.altKey) {
    if (mod) return null
    if (event.shiftKey) {
      if (key === 'pagedown') return { action: 'move', step: 1 }
      if (key === 'pageup') return { action: 'move', step: -1 }
      return null
    }
    if (key === 'pagedown') return { action: 'next' }
    if (key === 'pageup') return { action: 'prev' }
    const n = digitKey(event)
    if (n === 9) return { action: 'goto', index: -1 }
    if (n !== null && n >= 1) return { action: 'goto', index: n - 1 }
    return null
  }
  if (!mod) return null
  if (key === 'tab') return { action: event.shiftKey ? 'prev' : 'next' }
  if (event.shiftKey) return null
  if (key === 't') return { action: 'new' }
  if (key === 'w') return { action: 'close' }
  return null
}

/** The tab at `index` (-1 for the last), or null when there are fewer tabs. */
export function tabAt(state: TabsState, index: number): Tab | null {
  if (index === -1) return state.tabs[state.tabs.length - 1] || null
  return state.tabs[index] || null
}
