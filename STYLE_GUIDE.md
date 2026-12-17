# Notes: Style Guide

This guide describes how the desktop app (`rust-app/`) looks today. Each value comes from the code. Where the guide and the code disagree, the code wins and this file should be updated.

Sources: `rust-app/src/styles.css` (tokens), `rust-app/src/workspace.css` (shell and components), `rust-app/src/lib/shell-style.ts` (themes, accent, shape, UI font), `rust-app/src/lib/appearance.ts` and `lib/highlight.ts` (reading preferences), `brand/README.md` (logo).

---

## 1. Character

A quiet, dense file library that feels like a well-made tool.

- **The chrome is in the background and the note is in front.** The toolbar and sidebar share one tinted ground. The content sits on it as a single panel.
- **Monospaced interface, literary reading.** The interface uses JetBrains Mono by default. Notes use the reader's chosen book typeface.
- **Hierarchy comes from weight and color, not size.** Almost all interface text is 11–13.5px. Only page titles reach 20px.
- **Neutral by default.** Gray and white, with no hue. Color appears only where it means something: the primary accent, highlights, links, and destructive red.
- **Nothing moves without a reason.** Hover changes color, border and shadow, never layout.

---

## 2. Color

### 2.1 Default (Neutral) tokens

| Token | Light | Dark | Role |
|---|---|---|---|
| `--sidebar` | `#eeeeef` | `#0f0f11` | Shell ground: toolbar, sidebar, bottom strip |
| `--background` | `#f9f9f9` | `#161618` | Content panel, active tab, selected rows |
| `--card` | `#ffffff` | `#1c1c1f` | Cards, choice cards |
| `--popover` | `#ffffff` | `#1e1e21` | Menus, popovers, dialogs |
| `--foreground` | `#18181b` | `#ececee` | Primary text |
| `--sidebar-foreground` | `#3f3f46` | `#c9c9ce` | Sidebar rows |
| `--muted-foreground` | `#68686f` | `#9d9da4` | Secondary text, icons, counts |
| `--muted` / `--secondary` | `#f0f0f1` | `#242427` | Chips, segmented control track |
| `--accent` | `#ececee` | `#28282c` | Selected and hovered fills |
| `--border` | `#e5e5e8` | `#2b2b2f` | Hairlines and card borders |
| `--input` | `#dcdce0` | `#36363b` | Input borders |
| `--ring` | `#a1a1aa` | `#6b6b72` | Focus rings |
| `--primary` | `#1c1c1f` | `#ececee` | Primary buttons and active icons (ink on paper) |
| `--primary-foreground` | `#fafafa` | `#161618` | Text on primary |
| `--destructive` | `oklch(0.577 0.245 27.3)` | `oklch(0.704 0.191 22.2)` | Delete, errors |

The color mode setting offers **System, Light, and Dark**.

### 2.2 Themes (palettes)

Settings → Theme offers seven palettes. Neutral follows the color mode. Every other palette paints one mode only, so System still switches between that palette and Neutral.

| Palette | Mode | Ground / panel | Primary |
|---|---|---|---|
| Neutral | both | see above | ink / paper |
| Midnight | dark | `#10131a` / `#14181f` | amber `#f0b254` |
| Graphite | dark | `#111113` / `#18181b` | amber `#f0b254` |
| Nord | dark | `#272c36` / `#2e3440` | `#ebcb8b` |
| Dusk | dark | `#13111b` / `#1a1724` | `#f2b866` |
| Forest | dark | `#0f1512` / `#141b17` | `#e8b85a` |
| Daylight | light | `#e9ecf0` / `#ffffff` | `#bf6a02` |

A palette defines 12 colors (`sidebar, background, card, raised, selected, border, text, sidebarText, dim, ring, primary, onPrimary`). All the shadcn tokens are derived from those 12. To add a palette, add one entry to `PALETTES` and nothing else.

### 2.3 Accent

The primary color can be overridden with **Amber `#f0b254`, Clay `#d97757`, Rose `#ef7d8f`, Violet `#c58af0`, Blue `#6aa7f8`, Teal `#5cc6c9`, or Green `#79c38a`**. Text on an accent is computed: white on dark colors, a deep shade of the same hue on light ones (`onColor`).

### 2.4 Highlight and links

- **Highlight** (reader's choice): Yellow `oklch(0.88 0.16 95)` (default), Lime, Sky, Violet, Rose, Peach.
- **Highlight marks** look like hand-drawn marker strokes: a slanted gradient with irregular radii, at 58% opacity in light mode and 34% in dark.
- **Links** in notes take the highlight's hue, darkened to L 0.52 in light mode and lightened to L 0.82 in dark.
- **Text selection** in notes uses the highlight at 42%. In the interface it uses the primary color at 24%.

### 2.5 Color rules

- Use only semantic variables. Never hard-code a hex value in a component.
- Hover fills mix the foreground into transparency: `color-mix(in srgb, var(--sidebar-foreground) 6%, transparent)` on the shell, and 8–9% for small icon buttons.
- Hover borders mix in more foreground: `color-mix(… var(--foreground) 18–22%, var(--border))`.
- Use red only for destructive actions and errors. The Delete button and the window's close control turn red. Nothing else does.
- Syntax highlighting is muted: keywords red, strings green, numbers ochre, titles blue, and comments in italic `--muted-foreground`.

---

## 3. Typography

### 3.1 Interface

| Setting | Value |
|---|---|
| Face (`--font-ui`) | **JetBrains Mono Variable** (default). Alternatives: IBM Plex Sans, Space Grotesk |
| Base size | 13px |
| Ligatures | Off, so paths and file names read literally |
| Letter spacing | 0 everywhere |
| Smoothing | Antialiased, `optimizeLegibility` |
| Numbers | `tabular-nums` on every count, page number and range value |
| Interface scale | 80–130%: Small 90, Default 100, Large 110, Larger 120 |

**Type scale**

| Use | Size | Weight |
|---|---|---|
| Page title | 20px (19px on phones) | 600–650, line-height 1.3 |
| Settings pane title | 17px (16px on phones) | 650 |
| Settings dialog title | 15px | 650 |
| Section heading, card title | 13.5px | 600–650 |
| Body, menu rows, menu items | 13px | 450 |
| Tabs, search field, descriptions | 12.5px | 450 (600 when active) |
| Breadcrumb, tooltip, pagination | 12px | 400 (current crumb 600) |
| Labels, group headings, hints | 11.5px | 500–550 |
| Count chips, `kbd` | 10.5–11px | 500–550 |

Weights: **450** rows, **500–550** labels and chips, **600** active and selected items, **650** titles.

Dialog, sheet and card titles always use the interface face, never the reading heading face.

### 3.2 Reading (note body)

Reading type is independent from the interface. These settings live under Settings → Reading.

- **Size:** Small 16px, Medium 18px (default), Large 21px.
- **Typeface pairings (body + headings):**
  Grotesk + Merriweather (default), Literata, Mono + Grotesk, Grotesk, Literata + Grotesk, Merriweather + Mono, Plex, Source (Source Serif 4), JetBrains Mono, News (Newsreader + Plex).
- **Line height** depends on the face: 1.9 by default, 1.85 for Literata and Source, 1.8 for Newsreader, 1.75 for Merriweather + Mono, 1.7 for Grotesk and Plex, 1.65 for mono-led pairings.
- **Paragraph flow:** 1.25em between blocks.
- **Headings:** h1 1.75em, h2 1.25em, h3 1.125em, all at weight 600. h5 and h6 are muted, and h6 is uppercase with 0.08em tracking.
- **Measure:** fullscreen and split views cap at `max-w-3xl` (48rem).
- **Code:** always `--font-mono` (JetBrains Mono).

---

## 4. Layout

### 4.1 Shell

```
┌───────────────────────────────────────────────────────────┐
│ [≡] [ search… ⌘K ]  │ tab │ tab │ + │            ─ □ ✕    │  title bar 48px, --sidebar ground
├──────────────┬────────────────────────────────────────────┤
│ Sidebar      │ ╭────────────────────────────────────────╮ │
│ (--sidebar)  │ │ breadcrumb                             │ │
│              │ │  content panel (--background)          │ │
│              │ │  14px corners, 1px border, --raise     │ │
│              │ ╰────────────────────────────────────────╯ │  8px gap right
├──────────────┴────────────────────────────────────────────┤
│                                          [↻] [?] [⚙]      │  bottom strip 34px
└───────────────────────────────────────────────────────────┘
```

| Measure | Value |
|---|---|
| Title bar | 48px (52px under 768px) |
| Shell gap (`--shell-gap`) | 8px around the panel (right, and left when the sidebar is collapsed) |
| Bottom strip (`--shell-bottom`) | 34px, holding 26px ghost icon buttons with 14px icons |
| Search field | 240 × 30px. In the sidebar zone it fills the sidebar width, inset 18px to line up with the menu rows |
| Tabs | 200px preferred, 76px minimum, 30px tall, with a 28px "+" button beside the last tab |
| Sidebar group padding | 2px 10px 6px |
| Menu rows | 30px tall, 1px apart |
| Settings | 208px category column, with independently scrolling panes padded 28 × 32px |

### 4.2 Panel layouts (Settings → Shape)

- **Floating** (default): a rounded panel above the shell ground with an 8px gap and `--raise`.
- **Boxed:** edge to edge, with no radius or shadow. Hairlines run the full width and height and meet. They use `--boxed-line` (foreground at 24%) because `--border` almost disappears on the shell ground.

### 4.3 Breakpoints

| Width | Change |
|---|---|
| ≤ 1000px | Workspace padding 36 → 24px |
| < 768px | The panel goes edge to edge with no radius, and search collapses to an icon |
| < 640px | Settings navigation becomes a row above the pane, and segmented items tighten |
| Phone (Capacitor) | Safe-area insets, `kbd` hints hidden, breadcrumb on one line and truncated |

### 4.4 Spacing rhythm

Small gaps are 2, 4, 6, 8 and 10px. Component padding is 10, 12 and 14px. Sections are 22–28px apart. Workspace pages have 36px side padding and 48px bottom padding.

---

## 5. Shape

All radii scale with one user setting. `--radius-scale` = chosen radius ÷ 14, and the presets are **Square 0, Subtle 6, Rounded 14 (default), Round 20**, up to a maximum of 24.

| Element | Base radius |
|---|---|
| `kbd` | 5px |
| Count chip, tab close button, small actions | 6px |
| Menu items, select items, segmented items, small icon buttons | 7px |
| Tooltip, sidebar toggle, "+" tab button | 8px |
| Sidebar rows, settings rows, select trigger, 30px icon tiles | 9px |
| Tabs, search field, inputs, segmented track | 10px |
| Menus, popovers, choice cards | 12px |
| Panel, cards | 14px (`--panel-radius`) |
| Dialogs | 16px |
| Settings dialog | 18px |
| Pills (workspace and section counts) | 999px |

Always write a new radius as `calc(Npx * var(--radius-scale))` so it follows the setting.

---

## 6. Elevation

There are only two shadows.

| Token | Light | Dark | Used for |
|---|---|---|---|
| `--raise` | `0 1px 2px rgb(20 28 24/.06), 0 1px 1px rgb(20 28 24/.03)` | `0 1px 2px rgb(0 0 0/.35)` | Panel, cards, search field, active tab, selected rows |
| `--float` | `0 10px 28px -12px …/.28, 0 2px 6px -2px …/.08` | `0 14px 34px -12px …/.6, 0 2px 6px -2px …/.3` | Menus, popovers, dialogs, card hover |

**The raised chip** is the app's signature "selected" state. Selected tabs, menu rows, settings rows and segmented items all use it:

```css
background: var(--background);
box-shadow: var(--raise), 0 0 0 1px var(--border);
font-weight: 600;          /* label */
color: var(--foreground);  /* label */
/* its icon switches to var(--primary) */
```

---

## 7. Components

### Buttons (shadcn `Button`)
- **default:** filled `--primary`, and hover drops to 80%.
- **outline / secondary / ghost:** neutral fills from `--muted` and `--secondary`.
- **destructive:** a tinted fill (`destructive` at 10%, or 20% in dark mode) with red text. It is never solid red.
- Sizes: 24 / 28 / 32 / 36px. Controls stay within 24–32px.
- Pressing nudges the button 1px down (`translate-y-px`). That is the only motion on press.

### Sidebar rows
30px tall with a 9px radius, 13px text at weight 450, 15px muted icons, and a hover fill of 6%. When active they become a raised chip. **Count chips** are 18px tall with a 6px radius, 10.5px tabular text at weight 550, and a 7% fill.

### Tabs
They sit on the shell ground. Inactive tabs show muted text. Active tabs are raised chips with a primary-colored icon. A 6px primary dot marks unsaved changes. The close button (20px) appears on hover or when the tab is active. While dragging, the tab drops to 50% opacity.

### Search field
240 × 30px on `--background`, with a 1px border, `--raise`, 12.5px muted text, and a platform-aware `kbd` hint aligned right. On hover the text turns to foreground and the border darkens.

### Segmented control (`ToggleGroup.segmented`)
A muted track with a 2px inset and a 10px radius. Items are 26px tall at 12.5px and weight 500. The selected item is a raised chip.

### Choice cards (Settings: theme, layout, font)
8px padding, 12px radius, on `--card`. The selected card gets a 1px primary border plus a 1px primary ring. Each card has a miniature preview of the shell (ground plus panel) above a 13px/600 label and an 11.5px muted hint.

### Swatches
28px squares (44px for the theme swatch) with a 7px radius. The selected swatch has a double ring: 2px background, then 4px foreground.

### Menus, popovers, dialogs
`--popover` background, 12px radius (16px for dialogs), `--float`, and a 1px `foreground/10` ring. They enter with fade + zoom-in-95 over about 100ms.

### Focus
- General: a 2px `--ring` outline with a 2px offset.
- Inside the sidebar and tabs: an **inset** 2px ring (`box-shadow: inset 0 0 0 2px var(--ring)`), so scrolling and clipping can never cut it off.

### Scrollbars
Thin, with no arrows and no track. The thumb is the foreground at 12% and firms to 26% while the pointer is over its area. The sidebar and tab strip hide their scrollbars.

### Icons
Use **Hugeicons** (the free stroke set, via `@/components/icons`). Sizes: 12px in tab close buttons, 14px in small buttons, 15px in menu rows, 16px by default. Icons are muted at rest and turn foreground on hover, or primary when selected.

### Feedback
Use Sonner toasts. Never use `window.alert`. Errors are inline `text-sm text-destructive` under the field.

---

## 8. Motion

- Use 140ms for color, background and shadow changes on rows, tabs and small buttons, and 150–160ms for cards.
- Lift on hover uses `cubic-bezier(.16, 1, .3, 1)` over 200ms (shadow only).
- Overlays fade and zoom from 95% in about 100ms.
- **Never** animate layout on hover: no sliding arrows, no size changes.
- `prefers-reduced-motion` reduces all animation and transitions to 0.01ms.

---

## 9. Brand

The logo is a single paperclip wire bent into a folder, meaning notes stay ordinary files kept in folders. The full rules are in `brand/README.md`. In short:

- One continuous round-capped stroke on a 256 grid. The folder tab is the only angled edge.
- Ink `#1B1B1A` on light grounds, Paper `#F6F4EE` on dark. The mark is always one flat color.
- Brushed aluminium is used for the app-icon tile only.
- Use `logo-small.svg` below 32px, and never go under 16px.

---

## 10. Do and don't

**Do**
- Use semantic tokens and `--radius-scale` for every new color and radius.
- Use the raised chip for anything "selected".
- Keep interface type independent from reading preferences.
- Use shadcn primitives: Select (never a native `<select>`), ToggleGroup, RadioGroup, Input/InputGroup, Button, Sonner.
- Show platform-aware shortcut hints with `kbd`, and hide them on phones.
- Check every change in light, dark, a colored palette, Square and Round shapes, and both Floating and Boxed layouts.

**Don't**
- Hard-code colors, radii or shadows.
- Add a third shadow or a new accent hue outside the palette and accent lists.
- Use red for anything that isn't destructive.
- Shift layout on hover, or animate without a purpose.
- Raise interface text above 13.5px except page and pane titles.
- Turn on ligatures or letter-spacing in the interface.
