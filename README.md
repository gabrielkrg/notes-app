# Notes

A local desk for markdown, text, HTML, CSS, and JavaScript files. Notes stay on disk. Folders are menu groups.

It is a desktop app built with Rust, Tauri, and React that reads, creates, edits, and deletes notes. Install Rust and the [Tauri system prerequisites](https://v2.tauri.app/start/prerequisites/) first:

```bash
npm ci --prefix rust-app
npm run desktop
```

---

## What it does

- **Sidebar** — the file tree. Nested folders nest in the menu.
- **Search** — `Ctrl+K` / `⌘K`.
- **Open file** — pick an app from the system Open with dialog.
- **Highlights** — select a phrase to highlight it or attach a note. Stored in the app, not in the file.
- **Theme** — light / dark.
- **Tabs** — open several notes at once in tabs along the top. Middle-click a note or folder in the sidebar (or right-click → Open in new tab) to open it in a new tab; middle-click a tab to close it. Open tabs come back when the app restarts.
- Edit and save notes in the app.
- New note / new folder from the sidebar (right-click). A new note (sidebar or `Ctrl+N`) opens as an unsaved draft; Save asks for its name and whether it is Markdown or Text. Leaving a draft with text in it asks the same, with a Discard option.
- Delete a note or folder.
- **Settings** — attach one or more folders of notes. Each folder is a top-level group.
- `Ctrl+K` then `Ctrl+O` — pick a folder to attach.

---

## Keyboard navigation

Open the in-app guide with **Ctrl+/** or **Keyboard shortcuts** in the sidebar. It describes every app shortcut. On macOS, use **⌘** instead of **Ctrl**. Plain-letter shortcuts do not run while typing.

| Shortcut | Action |
|---|---|
| Ctrl+E | Switch focus between the sidebar menu and note content; reveal the sidebar if hidden |
| ↑ / ↓ | Move through visible sidebar items |
| → / ← | Expand or collapse folders; move to a child or parent |
| Home / End | Focus the first or last sidebar item |
| Enter | Open the focused note or activate a button |
| Ctrl+Enter | Open a focused sidebar note or folder in the split pane |
| Esc | Leave the sidebar, close a dialog, or cancel editing (with an unsaved-changes prompt) |
| Tab / Shift+Tab | Move forward or backward through controls and fields |
| Ctrl+B | Show/hide sidebar; bold in the visual editor |
| Alt+Home | Go to Dashboard |
| Ctrl+T | New tab |
| Ctrl+W | Close the current tab |
| Alt+1 … Alt+8 / Alt+9 | Go to that tab / the last tab |
| Alt+PageDown / Alt+PageUp | Next / previous tab (Ctrl+Tab / Ctrl+Shift+Tab also work) |
| [ / ] | Previous / next note while reading |
| Ctrl+K | Open/close search; insert a link in the visual editor |
| / | Open search while reading |
| Ctrl+F | Open/close find in the current note |
| F3 / Shift+F3 | Next / previous find match |
| Ctrl+, | Open/close Settings |
| Ctrl+Shift+B | Open/close Bookmarks |
| Ctrl+D | Bookmark/unbookmark the current note |
| Ctrl+/ or ? | Open/close the shortcut guide; ? works outside text fields |
| F5 | Reload folders and sync remote notes |
| Ctrl+N | Start a new note in the default folder |
| E | Start editing; leave editing when focus is outside a text field |
| Ctrl+S | Save the current note |
| Ctrl+I | Italic in the visual editor |
| Ctrl+K, Ctrl+O | Attach a notes folder; press the second shortcut within 500 ms |
| F | Toggle HTML fullscreen with focus outside the preview frame; Esc also exits |

Start with Ctrl+E, use the arrows to choose a note, press Enter, then Ctrl+E again to read and scroll its content. Dialogs keep focus inside their controls; close them with Esc before returning to the sidebar.

---

## Notes layout

```
notes/                 an attached folder
  php/                 menu group
    index.md           landing file for that group (optional)
    arrays.md          file
    oop/               nested group
      late-static.md   file
  references/          another group
```

`index.md` (or `index.txt` / `index.html`) in a folder sets the group label and is the file you get when you click the group. It is not listed again as a child.

Files without a header still show up. The filename (or folder name) is enough.

To add a file: drop a `.md`, `.txt`, `.html`, `.css`, or `.js` in the folder you want it under, then refresh (or save, on desktop). To add a group: create a folder, optionally with an `index.md`.

HTML files open as a live preview (scripts and linked CSS/JS in the notes folder run in a sandbox). CSS and JS open as highlighted source. Edit swaps that view for a code editor.

---

## Optional header

```yaml
---
title: Arrays
nav: Arrays
order: 3
focus: Ordered hash maps, not C arrays
cue:
  - PHP arrays are ordered hash maps, not C arrays
  - isset / key lookup is O(1); in_array is O(n)
---
```

| Field | Used for |
|---|---|
| `title` | File heading |
| `nav` | Sidebar label (optional; falls back to title) |
| `order` | Sort inside the parent folder |
| `focus` | One-line summary on folder landing files / home cards |
| `cue` | Talking points in the right-hand rail (this file only) |

Links in the body (`[Arrays](arrays.md)`) open the linked note in the app.

---

## Configuration

Attach notes folders in Settings; the app remembers them in its own settings file. On the first development run it uses the repo `notes/` folder if present. See [desktop configuration](rust-app/README.md) for environment overrides.

---

## Build the desktop app

Install Rust, Node.js 22+, and the [Tauri system prerequisites](https://v2.tauri.app/start/prerequisites/), then build on the OS you want to ship. Packages land in `rust-app/src-tauri/target/release/bundle/`.

```bash
npm ci --prefix rust-app
npm run desktop:build
```

| OS | Command | Output |
|---|---|---|
| Linux | `npm run desktop:build:linux` | AppImage |
| Windows | `npm run desktop:build:win` | NSIS installer |
| macOS | `npm run desktop:build:mac` | Disk image |

`npm run desktop:build` creates the platform's default Tauri packages. `npm run desktop:pack` builds the executable without installers, under `rust-app/src-tauri/target/release/`.

Use Linux for AppImage, Windows for NSIS, and macOS for DMG builds.

Unsigned builds: macOS Gatekeeper and Windows SmartScreen will warn on first open until you sign the app.

---

## Scripts

| Command | |
|---|---|
| `npm run desktop` | Desktop app with live reload |
| `npm test` | React/helper tests |
| `npm run typecheck` | TypeScript check |
| `npm run desktop:pack` | Rust executable without installers |
| `npm run desktop:build` | Desktop packages → `rust-app/src-tauri/target/release/bundle/` |
| `npm run desktop:build:linux` | Linux AppImage |
| `npm run desktop:build:win` | Windows NSIS installer |
| `npm run desktop:build:mac` | macOS disk image |
| `npm run desktop:install` | Build the Linux AppImage and replace `~/Applications/Notes-Rust.AppImage` |

---

## Layout of this repo

```
rust-app/              desktop app (React, Rust, Tauri)
  src/                 desktop React UI
  src-tauri/           Rust backend and desktop configuration
    target/release/    executable and bundled installers
scripts/               desktop install script
```
