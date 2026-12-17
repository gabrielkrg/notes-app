import { Kbd } from '@/components/ui/kbd'

const groups = [
  {
    title: 'Move around',
    shortcuts: [
      ['Ctrl + E', 'Switch focus between the sidebar menu and note content. Opens the sidebar if hidden.'],
      ['Ctrl + B', 'Show or hide the sidebar. In the visual editor, make text bold.'],
      ['↑ / ↓', 'Move through visible menu items while the sidebar has focus.'],
      ['→ / ←', 'Expand a folder or move to its children; collapse it or move to its parent.'],
      ['Home / End', 'Focus the first or last item in the sidebar.'],
      ['Enter / Space', 'Activate the focused button. Enter also opens a focused note link.'],
      ['Ctrl + Enter', 'Open a focused sidebar note or folder in the split pane.'],
      ['Esc', 'Return from the sidebar to note content, or close the current dialog.'],
      ['Alt + Home', 'Go to Dashboard.'],
      ['Ctrl + T', 'Open a new tab on the Dashboard.'],
      ['Ctrl + W', 'Close the current tab.'],
      ['Alt + 1 … 8 / Alt + 9', 'Go to that tab, or to the last tab with Alt + 9.'],
      ['Alt + PageDown / PageUp', 'Switch to the next or previous tab. Ctrl + Tab / Ctrl + Shift + Tab also work.'],
      ['Alt + Shift + PageDown / PageUp', 'Move the current tab right or left. You can also drag tabs.'],
      ['[ / ]', 'Open the previous or next note.'],
      ['Tab / Shift + Tab', 'Move forward or backward through buttons, links, and fields.'],
    ],
  },
  {
    title: 'Search and panels',
    shortcuts: [
      ['Ctrl + K', 'Open or close note search.'],
      ['/', 'Open search while reading.'],
      ['Ctrl + F', 'Open or close find in the current note.'],
      ['F3 / Shift + F3', 'Next or previous find match. Enter / Shift + Enter also work in the find field.'],
      ['Ctrl + ,', 'Open or close Settings.'],
      ['Ctrl + Shift + B', 'Open or close Bookmarks.'],
      ['Ctrl + D', 'Add or remove the current note bookmark.'],
      ['Ctrl + /', 'Open or close this list in Settings. ? also opens it while reading.'],
      ['F5', 'Reload notes folders and sync remote notes.'],
    ],
  },
  {
    title: 'Write and preview',
    shortcuts: [
      ['Ctrl + N', 'Start a new note in the default folder.'],
      ['E', 'Start editing a writable note, or leave editing when focus is outside a text field.'],
      ['Ctrl + S', 'Save the current note.'],
      ['Esc', 'Cancel editing; asks before discarding unsaved changes.'],
      ['Ctrl + I / Ctrl + K', 'Italic / insert link in the visual editor.'],
      ['Ctrl + Alt + 1 / 2 / 3', 'Heading 1, 2, or 3 in the visual editor. Ctrl + Alt + 0 turns it back into a paragraph.'],
      ['Ctrl + Shift + 7 / 8', 'Numbered or bullet list in the visual editor.'],
      ['Ctrl + Shift + 9', 'Quote in the visual editor.'],
      ['Ctrl + `', 'Inline code in the visual editor.'],
      ['Ctrl + Alt + C', 'Code block in the visual editor.'],
      ['Alt + ↑ / ↓', 'Move the current line, or the selected lines, up or down. In the visual editor, moves the paragraph or list item.'],
      ['Ctrl + K, Ctrl + O', 'Attach a notes folder (desktop). Press Ctrl + O within half a second.'],
      ['F', 'Enter or leave fullscreen for the open file (for HTML, while focus is outside the preview frame). Esc also leaves fullscreen.'],
    ],
  },
]

export function ShortcutsList() {
  return (
    <div className="grid gap-6">
      {groups.map((group) => (
        <section key={group.title}>
          <h3 className="settings-block-title mb-2 font-medium">{group.title}</h3>
          <dl className="divide-y">
            {group.shortcuts.map(([keys, description]) => (
              <div key={keys} className="grid grid-cols-[11rem_1fr] items-start gap-3 py-2.5 max-sm:grid-cols-1 max-sm:gap-1">
                <dt><Kbd className="h-auto whitespace-normal px-1.5 py-0.5">{keys}</Kbd></dt>
                <dd className="text-muted-foreground">{description}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  )
}
