import { parseNotesRootEnv } from './notes-roots.ts'

function env(): ImportMetaEnv | Record<string, string | undefined> {
  return typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : {}
}

export function envValue(name: string, fallback = ''): string {
  const value = env()[name as keyof ImportMetaEnv]
  if (value == null || value === '') return fallback
  return String(value)
}

export function notesRoots(): string[] {
  return parseNotesRootEnv(envValue('VITE_NOTES_ROOT'))
}

export function notesRoot(): string {
  return notesRoots()[0] || ''
}

export function storagePrefix(): string {
  return envValue('VITE_STORAGE_PREFIX', 'notes')
}

export function storageKey(suffix: string, prefix = storagePrefix()): string {
  return `${prefix}.${suffix}`
}
