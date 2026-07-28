# Stays Design System

Airbnb-like product UI for `mf-stays` (no Airbnb trademarks, logos, copy, or assets).

Brand name in-product: **ساباط / Sabat**.

## Source of truth

| Layer | File |
|-------|------|
| Tokens | `src/design-system/tokens.css` |
| Primitives | `src/design-system/primitives.css` |
| Icons | `src/design-system/icons.tsx` (Lucide only) |
| Layout chrome | `src/design-system/sabat.css` |
| Tailwind bridge | `tailwind.config.js` → CSS variables |

## Color

| Role | Token | Value |
|------|-------|-------|
| Primary | `--color-primary` | `#FF385C` |
| Secondary | `--color-secondary` | `#222222` |
| Text secondary | `--color-text-secondary` | `#717171` |
| Border | `--color-border` | `#DDDDDD` |
| Background | `--color-bg` | `#FFFFFF` |
| Surface | `--color-surface` | `#FFFFFF` |
| Hover | `--color-hover` | `#F7F7F7` |

Shadows stay very soft (`--shadow-xs` … `--shadow-lg`).

## Typography

- **Font:** Plus Jakarta Sans + Vazirmatn (Persian glyphs)
- **Weights:** 400 / 500 / 600 / 700
- **Scale:** `--text-xs` … `--text-5xl`

## Spacing (8pt)

`4 · 8 · 12 · 16 · 24 · 32 · 40 · 48 · 64` → `--space-1` … `--space-9`

No random spacing outside this scale.

## Radius

| Element | Token | Value |
|---------|-------|-------|
| Buttons | `--radius-button` | 12 |
| Cards | `--radius-card` | 20 |
| Inputs | `--radius-input` | 32 |
| Images | `--radius-image` | 20 |

## Motion

| Interaction | Duration |
|-------------|----------|
| Hover | 150ms |
| Dropdown | 200ms |
| Drawer / Modal | 250ms |
| Page | 300ms |

Easing: `--ease-out`. Respect `prefers-reduced-motion`.

## Icons

- Library: **lucide-react only** via `src/design-system/icons.tsx`
- Outline, stroke **1.75**, rounded caps
- Sizes: **16 / 18 / 20 / 24** (`sm` / `md` / `lg` / `xl`)

```tsx
import { IconSearch, Icons } from '../design-system/icons';
```

Do not import from `lucide-react` in feature components.

## Primitives (classes)

- Buttons: `.btn` / `.ds-btn--primary|secondary|outline|ghost`
- Inputs: `.input` / `.ds-input`
- States: `:focus-visible`, `:disabled`, `.ds-loading`
- Skeleton: `.ds-skeleton`, `.ds-skeleton--media`
- Overlay/modal: `.ds-overlay`, `.ds-modal`

## Implementation phases

1. Design System ← **current**
2. Header
3. Search
4. Categories
5. Cards
6. Homepage
7. Listing
8. Booking
9. Authentication
10. Dashboards
