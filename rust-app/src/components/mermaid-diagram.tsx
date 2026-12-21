import { useEffect, useId, useState } from 'react'

// Mermaid is large, so it loads on the first diagram rather than with the app.
let mermaidModule: Promise<typeof import('mermaid')> | null = null
const loadMermaid = () => (mermaidModule ??= import('mermaid'))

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
    loadMermaid()
      .then(({ default: mermaid }) =>
        mermaid.render(id, source, { config: { theme: dark ? 'dark' : 'default' } }),
      )
      .then((result) => {
        if (cancelled) return
        setSvg(result.svg)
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
  // Mermaid escapes label text itself, so its SVG is safe to insert.
  return <div className="mermaid-diagram" role="img" dangerouslySetInnerHTML={{ __html: svg }} />
}
