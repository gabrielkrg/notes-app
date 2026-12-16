import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  DEFAULT_RADIUS,
  DEFAULT_UI_SCALE,
  applyShellStyle,
  onColor,
  paletteStyleSheet,
  parseAccent,
  parseLayout,
  parsePalette,
  parseRadius,
  parseUiFont,
  parseUiScale,
} from './shell-style.ts'

describe('parsers', () => {
  it('fall back to the defaults on unknown values', () => {
    assert.equal(parsePalette('nope'), 'neutral')
    assert.equal(parseAccent(null), 'theme')
    assert.equal(parseLayout(undefined), 'floating')
    assert.equal(parseUiFont(''), 'jetbrains')
    assert.equal(parseRadius(null), DEFAULT_RADIUS)
    assert.equal(parseRadius('abc'), DEFAULT_RADIUS)
    assert.equal(parseUiScale(null), DEFAULT_UI_SCALE)
  })

  it('keep known values and clamp numbers', () => {
    assert.equal(parsePalette('nord'), 'nord')
    assert.equal(parseLayout('boxed'), 'boxed')
    assert.equal(parseRadius('0'), 0)
    assert.equal(parseRadius('99'), 24)
    assert.equal(parseUiScale('50'), 80)
    assert.equal(parseUiScale('115'), 115)
  })
})

describe('paletteStyleSheet', () => {
  it('scopes each palette to its own mode', () => {
    const css = paletteStyleSheet()
    assert.match(css, /:root\.dark\[data-palette='midnight'\] \{[^}]*--background: #14181f;/)
    assert.match(css, /:root:not\(\.dark\)\[data-palette='daylight'\] \{[^}]*--sidebar: #e9ecf0;/)
    assert.doesNotMatch(css, /neutral/)
  })
})

describe('onColor', () => {
  it('uses a deep shade on light colours and white on dark ones', () => {
    assert.equal(onColor('#f0b254'), '#22190c')
    assert.equal(onColor('#1c1c1f'), '#ffffff')
  })
})

describe('applyShellStyle', () => {
  it('sets data attributes and custom properties, and clears the accent for the palette default', () => {
    const props = new Map<string, string>()
    const target = {
      style: {
        setProperty: (k: string, v: string) => void props.set(k, v),
        removeProperty: (k: string) => void props.delete(k),
      },
      dataset: {} as Record<string, string | undefined>,
    }
    applyShellStyle({ palette: 'dusk', accent: 'teal', radius: 7, layout: 'boxed', uiFont: 'plex', uiScale: 100 }, target)
    assert.equal(target.dataset.palette, 'dusk')
    assert.equal(target.dataset.layout, 'boxed')
    assert.equal(props.get('--primary'), '#5cc6c9')
    assert.equal(props.get('--radius-scale'), '0.5')
    assert.match(props.get('--font-ui') ?? '', /IBM Plex Sans/)

    applyShellStyle({ palette: 'dusk', accent: 'theme', radius: 14, layout: 'floating', uiFont: 'jetbrains', uiScale: 100 }, target)
    assert.equal(props.has('--primary'), false)
    assert.equal(props.get('--radius-scale'), '1')
  })
})
