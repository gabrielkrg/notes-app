export type MoveSource =
  | { kind: 'note'; file: string }
  | { kind: 'folder'; path: string }

export const MOVE_MIME = 'application/x-notes-move'

export function parentPath(path: string): string {
  const clean = String(path || '').replace(/\/+$/, '')
  const at = clean.lastIndexOf('/')
  return at < 0 ? '' : clean.slice(0, at)
}

export function sourcePath(source: MoveSource): string {
  return source.kind === 'note' ? source.file : source.path
}

/** Whether dropping `source` into folder `dir` would actually move it somewhere valid. */
export function canDropInto(source: MoveSource | null, dir: string): boolean {
  if (!source || !dir) return false
  const from = sourcePath(source)
  if (parentPath(from) === dir) return false
  if (source.kind === 'folder' && (dir === from || dir.startsWith(`${from}/`))) return false
  return true
}

/** Where a path that was at or under `from` ends up once `from` moves to `to`. */
export function movedPath(current: string, from: string, to: string): string {
  if (current === from) return to
  if (current.startsWith(`${from}/`)) return `${to}${current.slice(from.length)}`
  return current
}
