/**
 * Replaces the browser's default drag ghost (a snapshot of the whole element,
 * which the webview renders oversized) with a small chip showing `label`.
 */
export function setDragChip(data: DataTransfer, label: string) {
  const chip = document.createElement('div')
  chip.textContent = label
  Object.assign(chip.style, {
    position: 'fixed',
    top: '-1000px',
    left: '0',
    maxWidth: '180px',
    padding: '2px 8px',
    borderRadius: '6px',
    font: '500 12px/18px var(--font-sans, sans-serif)',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    background: 'var(--sidebar-accent)',
    color: 'var(--sidebar-accent-foreground)',
  })
  document.body.appendChild(chip)
  data.setDragImage(chip, 10, 10)
  window.setTimeout(() => chip.remove())
}
