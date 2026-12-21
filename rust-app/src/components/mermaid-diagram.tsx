import { useEffect, useId, useState } from 'react'

// Mermaid is large, so it loads on the first diagram rather than with the app.
let mermaidModule: Promise<typeof import('mermaid')> | null = null
const loadMermaid = () => (mermaidModule ??= import('mermaid'))
let purifyModule: Promise<typeof import('dompurify')> | null = null
const loadPurify = () => (purifyModule ??= import('dompurify'))

// Mermaid escapes label text, but notes can come from other people's GitHub
// repos and the app's CSP allows inline scripts, so the SVG is cleaned too.
async function renderSvg(id: string, source: string, dark: boolean): Promise<string> {
  const [{ default: mermaid }, { default: DOMPurify }] = await Promise.all([loadMermaid(), loadPurify()])
  const { svg } = await mermaid.render(id, source, { config: { theme: dark ? 'dark' : 'default' } })
  return DOMPurify.sanitize(svg, { USE_PROFILES: { svg: true, svgFilters: true }, ADD_ATTR: ['role'] })
}

function useDarkMode(): boolean {
  const read = () => document.documentElement.classList.contains('dark')
  const [dark, setDark] = useState(read)
  useEffect(() => {
    const observer = new MutationObserver(() => setDark(read()))
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
    return () => observer.disconnect()
  }, [])
  return dark
}

export function MermaidDiagram({ source }: { source: string }) {
  const id = `mermaid-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const dark = useDarkMode()
  const [svg, setSvg] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    renderSvg(id, source, dark)
      .then((clean) => {
        if (cancelled) return
        setSvg(clean)
        setError('')
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setSvg('')
        setError(err instanceof Error ? err.message : String(err))
      })
    return () => {
      cancelled = true
    }
  }, [id, source, dark])

  if (error) {
    return (
      <div className="mermaid-diagram mermaid-error">
        <p className="mermaid-error-message">Could not draw this diagram: {error.split('\n')[0]}</p>
        <pre>
          <code>{source}</code>
        </pre>
      </div>
    )
  }
  if (!svg) {
    return (
      <pre>
        <code>{source}</code>
      </pre>
    )
  }
  // Sanitized by DOMPurify in renderSvg.
  return <div className="mermaid-diagram" role="img" dangerouslySetInnerHTML={{ __html: svg }} />
}
