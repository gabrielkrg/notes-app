import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'

import {
  applyShellStyle,
  paletteStyleSheet,
  persistShellStyle,
  readShellStyle,
  type ShellStyle,
} from './shell-style.ts'

import {
  applyFontSize,
  applyTypeface,
  persistFontSize,
  persistShowToc,
  persistTypeface,
  readFontSize,
  readShowToc,
  readTypeface,
  syncDesktopTitleBar,
  type FontSize,
  type Typeface,
} from './appearance.ts'

const AppearanceContext = createContext<{
  fontSize: FontSize
  typeface: Typeface
  showToc: boolean
  setFontSize: (size: FontSize) => void
  setTypeface: (typeface: Typeface) => void
  setShowToc: (show: boolean) => void
  shell: ShellStyle
  setShell: (patch: Partial<ShellStyle>) => void
}>({
  fontSize: 'medium',
  typeface: 'grotesk-merriweather',
  showToc: true,
  setFontSize: () => {},
  setTypeface: () => {},
  setShowToc: () => {},
  shell: readShellStyle(),
  setShell: () => {},
})

function installPaletteSheet(): void {
  if (document.getElementById('palette-sheet')) return
  const sheet = document.createElement('style')
  sheet.id = 'palette-sheet'
  sheet.textContent = paletteStyleSheet()
  document.head.append(sheet)
}

export function AppearanceProvider({ children }: { children: ReactNode }) {
  const [fontSize, setFontSizeState] = useState<FontSize>(() => {
    const size = readFontSize()
    if (typeof document !== 'undefined') applyFontSize(size)
    return size
  })
  const [typeface, setTypefaceState] = useState<Typeface>(() => {
    const next = readTypeface()
    if (typeof document !== 'undefined') applyTypeface(next)
    return next
  })

  const [showToc, setShowTocState] = useState(readShowToc)
  const [shell, setShellState] = useState<ShellStyle>(() => {
    const next = readShellStyle()
    if (typeof document !== 'undefined') {
      installPaletteSheet()
      applyShellStyle(next)
    }
    return next
  })
  const setShell = useCallback((patch: Partial<ShellStyle>) => setShellState((s) => ({ ...s, ...patch })), [])

  useEffect(() => {
    applyShellStyle(shell)
    persistShellStyle(shell)
    syncDesktopTitleBar()
  }, [shell])

  useEffect(() => {
    void window.desktop?.setZoom?.(shell.uiScale / 100)
  }, [shell.uiScale])

  useEffect(() => {
    persistShowToc(showToc)
  }, [showToc])

  useEffect(() => {
    applyFontSize(fontSize)
    persistFontSize(fontSize)
  }, [fontSize])

  useEffect(() => {
    syncDesktopTitleBar()
  }, [])

  useEffect(() => {
    applyTypeface(typeface)
    persistTypeface(typeface)
  }, [typeface])

  return (
    <AppearanceContext.Provider
      value={{
        fontSize,
        typeface,
        showToc,
        setFontSize: setFontSizeState,
        setTypeface: setTypefaceState,
        setShowToc: setShowTocState,
        shell,
        setShell,
      }}
    >
      {children}
    </AppearanceContext.Provider>
  )
}

export function useAppearance() {
  return useContext(AppearanceContext)
}
