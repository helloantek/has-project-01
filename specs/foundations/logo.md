# Logo

**Metadata**
- Source of truth: `tools/logo-generator/logo-core.js` (geometry), `tools/logo-generator/index.html` (export tool)
- Related tokens: `--color-interactive-primary`, `--color-interactive-primary-fg`, `--color-text-primary`, `--color-bg-canvas`

---

## Overview

The built-in sample logo is a neutral placeholder until a real brand logo is uploaded. It has two parts. The **symbol** is a rounded square with a geometric "B". The **wordmark** is "brand", drawn as a monoline outline. Both parts are vector paths, not live text, so they render the same in every format and need no font.

Export every logo file from the generator. Do not recreate the logo by hand or set it in Inter.

## Anatomy

```
┌────────┐
│   B    │  brand           horizontal lockup (default)
└────────┘
 symbol      wordmark
 32×32 u     baseline shared with the "B" (y = 24 u)
```

- Grid unit `u`: the symbol is 32 × 32 u, with a corner radius of 8 u.
- Gap between symbol and wordmark: 10 u.
- Wordmark: 3 u stroke, round caps and joins, x-height 11 u, ascender 16 u.

## Layouts

| Layout | Use |
|---|---|
| `horizontal` | default: site header, documents, email signatures |
| `stacked` | square or tall spaces: social avatars with text, posters |
| `mark` | favicons, app icons, small spaces (< 24 px tall for the lockup) |
| `wordmark` | when the symbol is already on screen nearby |

## Colour variants

| Preset | Symbol | B | Wordmark | Background |
|---|---|---|---|---|
| `brand` | `--color-interactive-primary` | `--color-interactive-primary-fg` | `--color-text-primary` | light |
| `brandDark` | indigo-500 | white | `--color-text-primary` (dark) | `--color-bg-canvas` (dark) |
| `monoDark` | slate-900, B knocked out | — | slate-900 | light |
| `monoLight` | white, B knocked out | — | white | dark |
| `indigo` | indigo-600, B knocked out | — | indigo-600 | light |
| `black` | #000, B knocked out | — | #000 | white (print) |

### Print (CMYK)

Send print vendors the **CMYK PDF or EPS** from the generator. Do not send RGB files. Colours in those files are DeviceCMYK values without an ICC profile.

| Colour | Default CMYK (auto from RGB) |
|---|---|
| Indigo-600 `#4F46E5` | C 66 M 69 Y 0 K 10 |
| Indigo-500 `#6366F1` | C 59 M 58 Y 0 K 5 |
| Slate-900 `#0F172A` | C 64 M 45 Y 0 K 84 |
| Black `#000000` | C 0 M 0 Y 0 K 100 |

The auto values come from a simple conversion. Once brand print values are approved (proofed or matched to Pantone), enter them in the generator and record them in this table.

Single-colour reproduction (engraving, embossing, fax, one-colour print) must use a knocked-out variant.

## Clear space and minimum size

- Clear space: at least 25% of the logo height on every side. This is the generator's default margin.
- Minimum size: horizontal lockup 24 px tall on screen and 8 mm in print. Symbol alone 16 px.

## Don'ts

- Don't recolour individual letters, add effects or shadows, or stretch the logo.
- Don't place the brand colour variant on a busy or low-contrast background. Use a mono variant there.
- Don't type the name in a font in place of the wordmark.

## Cross-refs

- `specs/foundations/color.md`: palette and contrast rules
- `specs/components/navigation.md`: `.nav__logo` usage in the header
