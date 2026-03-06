# VM Billing Premium Enterprise Finance Theme

## 1. Light Mode Dashboard

- Background: `#F6F8FA`
- Surface/Card: `#FFFFFF`
- Surface Alt: `#F0F4F7`
- Border: `#E3E8EF`
- Text Primary: `#0E1116`
- Text Secondary: `#4B5563`
- Text Muted: `#6B7280`
- Primary: `#0BA97F` (hover `#08916C`)
- Elevation: `0 4px 10px rgba(0,0,0,0.06), 0 1px 2px rgba(0,0,0,0.03)`

## 2. Dark Mode Dashboard

- Background: `#0E1115`
- Surface/Card: `#1A1D22`
- Surface Alt: `#23272E`
- Border: `#2A2E35`
- Text Primary: `#EEF1F5`
- Text Secondary: `#A7AFBA`
- Text Muted: `#7A828F`
- Primary: `#1EC89E` (hover `#18B38D`)
- Elevation: border-led depth (no heavy shadow), subtle emerald hover outline

## 3. Color Token Library

Implemented in:
- `apps/vmbillx/src/app/globals.css`
- `apps/vmbillx/src/components/dashboard/premium/tokens.ts`

Semantic tokens:
- Positive: `#12B76A` (dark: `#3CCF8E`)
- Negative: `#F04438` (dark: `#FF6B63`)
- Warning: `#F7901E` (dark: `#FFB340`)
- Info: `#06AED4` (dark: `#3EBFE0`)

## 4. Typography Scale + Rules

Font family:
- `Inter`, `SF Pro Text`, `Roboto`, system fallback

Scale:
- Page Title: `32px / 40px / 600`
- Section Title: `24px / 32px / 500`
- KPI Number: `24px–28px / 700`
- KPI Label: `14px / 20px / 500`
- Body: `16px / 24px / 400`
- Secondary: `14px / 20px / 400`
- Caption: `12px / 16px / 500`

## 5. Spacing Token Library (8pt Grid)

- `4, 8, 12, 16, 20, 24, 32, 40, 48`

Usage:
- Section rhythm: `24`
- Major vertical rhythm: `32`
- Card internals: `20–24`
- Chart internals: `24`
- Compact controls/chips: `8–12`

## 6. Shadow + Elevation Tokens

- Light: `0 4px 10px rgba(0,0,0,0.06), 0 1px 2px rgba(0,0,0,0.03)`
- Dark: `1px solid rgba(255,255,255,0.05)` + layered surfaces
- Hover motion: short `150ms`, micro-lift `-1px`

## 7. Styled Components Delivered

- Sidebar: `apps/vmbillx/src/components/layout/Sidebar.tsx`
- Top bar + search: `apps/vmbillx/src/components/layout/Header.tsx`
- KPI cards: `apps/vmbillx/src/components/dashboard/premium/PremiumKpiCard.tsx`
- Revenue/Collection and metric cards: `apps/vmbillx/src/app/portal/dashboard/page.tsx`
- Subscription card: `apps/vmbillx/src/app/portal/dashboard/page.tsx`
- Chart panels:
  - `apps/vmbillx/src/components/charts/SalesTrendChart.tsx`
  - `apps/vmbillx/src/components/charts/OutstandingAgeingChart.tsx`
  - `apps/vmbillx/src/components/charts/ProductPerformanceChart.tsx`
  - `apps/vmbillx/src/components/charts/PaymentSplitChart.tsx`
  - `apps/vmbillx/src/components/charts/GSTSummaryChart.tsx`
- Panel primitive: `apps/vmbillx/src/components/dashboard/premium/PremiumPanel.tsx`

## 8. Visual Hierarchy Guide

- Primary focus: page title, KPI values, and actionable buttons
- Secondary layer: section headings, subscription state, chart titles
- Tertiary layer: supporting labels, helper text, metadata
- Primary emerald reserved for actions/highlights and positive financial emphasis

## 9. Layout Rhythm Improvements

- Layout structure unchanged
- Card radii standardized: `16–20px`
- Button radii standardized: `10–12px`
- Sidebar interactive pills: `12px`
- Motion tuned to enterprise behavior (no flashy effects)

## 10. Production-Ready Scope

- Same dashboard structure/layout retained
- Light + dark tokenized theme behavior
- Consistent spacing, contrast, and typography for finance readability

