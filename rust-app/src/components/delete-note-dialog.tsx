import { useEffect, useState, type FormEvent } from 'react'

import { Check, Copy } from '@/components/icons'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { confirmFolderName, type DeleteTarget } from '@/lib/note-delete-core.ts'

export function DeleteNoteDialog({
  open,
  onOpenChange,
  target,
  onDeleted,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  target: DeleteTarget | null
  onDeleted?: (target: DeleteTarget) => void
}) {
  const [typed, setTyped] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const isFolder = target?.kind === 'folder'
  const expectedNames = target?.kind === 'folder'
    ? target.expectedNames || (target.name ? [target.name] : [])
    : target?.name
      ? [target.name]
      : []
  const canConfirm = isFolder ? confirmFolderName(typed, expectedNames) : Boolean(target)

  useEffect(() => {
    if (!open) return
    setTyped('')
    setError('')
    setBusy(false)
    setCopied(false)
  }, [open, target?.kind === 'folder' ? target.path : target?.file])

  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), 1500)
    return () => window.clearTimeout(timer)
  }, [copied])

  async function copyName() {
    if (!target?.name) return
    try {
      await navigator.clipboard.writeText(target.name)
      setCopied(true)
    } catch {
      setError('Could not copy the folder name')
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!window.desktop || !target || !canConfirm) return
    setBusy(true)
    setError('')
    try {
      if (target.kind === 'folder') {
        await window.desktop.deleteFolder({
          path: target.path,
          confirmName: typed,
          expectedNames,
        })
      } else {
        await window.desktop.deleteNote(target.file)
      }
      onDeleted?.(target)
      onOpenChange(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete that')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>{isFolder ? 'Delete folder' : 'Delete note'}</DialogTitle>
            <DialogDescription>
              {isFolder
                ? `This deletes ${target?.name || 'this folder'} and everything inside it. Type the folder name to confirm.`
                : `This deletes ${target?.name || 'this note'}. This cannot be undone.`}
            </DialogDescription>
          </DialogHeader>
          {isFolder && (
            <div className="grid gap-1.5">
              <div className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
                <label htmlFor="delete-folder-confirm">
                  Type <span className="font-mono text-foreground">{target?.name}</span> to confirm
                </label>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  onClick={copyName}
                  aria-label={copied ? 'Folder name copied' : 'Copy folder name'}
                  title={copied ? 'Copied' : 'Copy folder name'}
                >
                  {copied ? <Check /> : <Copy />}
                </Button>
              </div>
              <Input
                id="delete-folder-confirm"
                autoFocus
                value={typed}
                onChange={(event) => setTyped(event.target.value)}
                placeholder={target?.name || 'Folder name'}
              />
            </div>
          )}
          {error && <p className="text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="destructive" disabled={busy || !canConfirm}>
              {busy ? 'Deleting…' : 'Confirm'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
