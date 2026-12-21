import { memo, useEffect, useState } from 'react'

// Mermaid is large, so it loads on the first diagram rather than with the app.
let mermaidModule: Promise<typeof import('mermaid')> | null = null
const loadMermaid = () => (mermaidModule ??= import('mermaid'))
let purifyModule: Promise<typeof import('dompurify')> | null = null
const loadPurify = () => (purifyModule ??= import('dompurify'))

type Rendered = { svg: string } | { error: string }

// Finished renders, by theme and source. A diagram that mounts again (the note
// re-rendering, or reopening it) shows at once instead of drawing its code
// first and then changing height under the reader's scroll.
const cache = new Map<string, Rendered>()
const CACHE_LIMIT = 200

function cacheKey(source: string, dark: boolean): string {
  return `${dark ? 'dark' : 'light'}\n${source}`
}

// Same source and theme give the same SVG ids, so a cached SVG stays valid.
function hashId(text: string): string {
  let hash = 5381
  for (let i = 0; i < text.length; i++) hash = ((hash << 5) + hash + text.charCodeAt(i)) | 0
  return `mermaid-${(hash >>> 0).toString(36)}`
}

// Mermaid escapes label text, but notes can come from other people's GitHub
// repos and the app's CSP allows inline scripts, so the SVG is cleaned too.
async function renderSvg(source: string, dark: boolean): Promise<Rendered> {
  const key = cacheKey(source, dark)
  const cached = cache.get(key)
  if (cached) return cached
  let result: Rendered
  try {
    const [{ default: mermaid }, { default: DOMPurify }] = await Promise.all([loadMermaid(), loadPurify()])
    const { svg } = await mermaid.render(hashId(key), source, { config: { theme: dark ? 'dark' : 'default' } })
    result = { svg: DOMPurify.sanitize(svg, { USE_PROFILES: { svg: true, svgFilters: true }, ADD_ATTR: ['role'] }) }
  } catch (err) {
    result = { error: err instanceof Error ? err.message : String(err) }
  }
  if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value!)
  cache.set(key, result)
  return result
}

function isDark(): boolean {
  return document.documentElement.classList.contains('dark')
}

function useDarkMode(): boolean {
  const [dark, setDark] = useState(isDark)
  useEffect(() => {
    const observer = new MutationObserver(() => setDark(isDark()))
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
    return () => observer.disconnect()
  }, [])
  return dark
}

export const MermaidDiagram = memo(function MermaidDiagram({ source }: { source: string }) {
  const dark = useDarkMode()
  const key = cacheKey(source, dark)
  const [rendered, setRendered] = useState<{ key: string; result: Rendered } | null>(() => {
    const cached = cache.get(key)
    return cached ? { key, result: cached } : null
  })

  useEffect(() => {
    if (rendered?.key === key) return
    let cancelled = false
    renderSvg(source, dark).then((result) => {
      if (!cancelled) setRendered({ key, result })
    })
    return () => {
      cancelled = true
    }
  }, [key, source, dark, rendered?.key])

  // While a theme switch redraws, keep the old drawing so the height holds.
  const result = rendered?.result
  if (!result) {
    return (
      <pre>
        <code>{source}</code>
      </pre>
    )
  }
  if ('error' in result) {
    return (
      <div className="mermaid-diagram mermaid-error">
        <p className="mermaid-error-message">Could not draw this diagram: {result.error.split('\n')[0]}</p>
        <pre>
          <code>{source}</code>
        </pre>
      </div>
    )
  }
  // Sanitized by DOMPurify in renderSvg.
  return <div className="mermaid-diagram" role="img" dangerouslySetInnerHTML={{ __html: result.svg }} />
})
