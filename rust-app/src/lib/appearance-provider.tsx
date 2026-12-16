import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'

import {
  applyFontSize,
  applyStyle,
  applyTypeface,
  persistFontSize,
  persistShowToc,
  persistStyle,
  persistTypeface,
  readFontSize,
  readShowToc,
  readStyle,
  readTypeface,
  syncDesktopTitleBar,
  type AppStyle,
  type FontSize,
  type Typeface,
} from './appearance.ts'

const AppearanceContext = createContext<{
  fontSize: FontSize
  typeface: Typeface
  showToc: boolean
  style: AppStyle
  setFontSize: (size: FontSize) => void
  setTypeface: (typeface: Typeface) => void
  setShowToc: (show: boolean) => void
  setStyle: (style: AppStyle) => void
}>({
  fontSize: 'medium',
  typeface: 'grotesk-merriweather',
  showToc: true,
  style: 'classic',
  setFontSize: () => {},
  setTypeface: () => {},
  setShowToc: () => {},
  setStyle: () => {},
})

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
  const [style, setStyleState] = useState<AppStyle>(() => {
    const next = readStyle()
    if (typeof document !== 'undefined') applyStyle(next)
    return next
  })

  useEffect(() => {
    applyStyle(style)
    persistStyle(style)
  }, [style])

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
        style,
        setFontSize: setFontSizeState,
        setTypeface: setTypefaceState,
        setShowToc: setShowTocState,
        setStyle: setStyleState,
      }}
    >
      {children}
    </AppearanceContext.Provider>
  )
}

export function useAppearance() {
  return useContext(AppearanceContext)
}
