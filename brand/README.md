# Notes logo

A single paperclip wire bent into a folder: notes stay ordinary files, kept together in folders.

## Files

| File | Use |
|---|---|
| `logo.svg` | Master mark, black line on transparent |
| `logo-ink.svg` | Mark in the app's ink (`#1B1B1A`) |
| `logo-white.svg` | Reversed, for dark grounds (stroke thinned from 18 to 17 to compensate for glow) |
| `logo-small.svg` | Small-size cut for 16–24 px: thicker wire (28) and wider gaps |
| `app-icon.svg` | App icon: ink wire on a brushed-aluminium tile |
| `app-icon-small.svg` | App icon built from the small cut, used for the 16 and 32 px icon sizes |
| `app-icon-maskable.svg` | Full-bleed square for maskable web icons and Apple touch icons (mark inside the safe zone) |
| `favicon.svg` | Browser favicon, small cut; ink in light mode, paper (`#F6F4EE`) in dark mode |

The exported set lives in `rust-app/public/favicon/` (Tauri uses `app-icon-512.png` and `favicon.ico`).

## Construction

- 256 × 256 grid, one continuous stroke of 18 with round caps and joins, corner radii 14–16.
- The folder tab is the only angled edge. Everything else is horizontal or vertical.
- The mark is stroke-based. Expand the stroke to outlines before sending it to print, signage or embroidery.

## Colour

| Name | HEX | Use |
|---|---|---|
| Ink | `#1B1B1A` | Wire on light grounds |
| Paper | `#F6F4EE` | Wire on dark grounds |
| Aluminium | `#F6F7F8` → `#C6C9CE` → `#E8EAED` → `#979BA2` | App-icon tile gradient only |

The metal finish belongs to the app-icon tile. The mark itself is always one flat colour.

## Rules

- Clear space: at least the gap between the two inner wires (about 1/8 of the mark's width) on every side.
- Minimum size: use `logo.svg` from 32 px up and `logo-small.svg` below that. Do not go under 16 px.
- Don't fill the folder, add a gradient to the wire, rotate it, or change the stroke weight between parts.
- Don't put the ink mark on a mid-grey ground. Use ink on light grounds and paper on dark ones.
