# Brand

The mark is a chat bubble that listens: head slightly tilted, eyes glancing at the conversation. It speaks only
when it's called.

| File | Use |
|---|---|
| `logo.svg` | Main mark. The eyes blink now and then (off with `prefers-reduced-motion`). |
| `logo-static.svg` | Same mark, no animation: print, slides, places that don't run SVG animation. |
| `icon.svg`, `icon-512.png` | App icon, GitHub avatar, the bot's WhatsApp profile photo. |
| `favicon.svg` | Browser tab (eyes slightly bigger so they survive at 16 px). |
| `social-preview.png` | 1280×640 card for the GitHub repo and link previews. |
| `expressions/` | One face per bot state: `listening` (default), `thinking`, `done`, `wink`, `offline`. |

## Colors

| Name | Hex | Use |
|---|---|---|
| Tomato | `#F2542D` | The mark |
| Ink | `#17171C` | Text, dark backgrounds |
| Paper | `#F5F3EE` | Light backgrounds |

Wordmark: Space Grotesk 600, lower case, tight tracking (−0.04em).

## Renaming the project

File names here don't contain the project name, so `npm run rename` keeps working. `social-preview.png` has the
name drawn into the image: regenerate it after a rename.
