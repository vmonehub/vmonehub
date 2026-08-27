# VMBillX Premium Design Architecture

This document outlines the "High-Fidelity Utility" design pattern used in the GST E-Invoicing Preparation workflow. This architecture is designed to make complex business workflows feel light, professional, and authoritative.

## 1. Core Visual Principles

### Surface-Based Hierarchy
We use a "layered surface" approach instead of flat lines:
- **Background**: `var(--bg-secondary)` (F6F8FA) - A soft, cool grey that reduces eye strain.
- **Primary Surface**: White cards with `border border-[var(--card-border)]` and extremely generous rounding (`rounded-[40px]`).
- **Shadows**: Subtle, colored shadows (e.g., `shadow-xl shadow-black/[0.02]`) to create depth without looking "gamey".

### Typography System
- **Headings**: `font-black text-[var(--text-primary)] tracking-tight` - Uses the heaviest weight of the font for an authoritative, "newspaper" feel.
- **Labels**: `text-[10px] uppercase font-black tracking-widest text-[var(--text-muted)]` - Makes technical labels feel like part of a professional dashboard rather than just form text.
- **Monospace for Data**: Use mono fonts for GSTINs, HSN codes, and amounts for high legibility.

## 2. Structural Architecture

### Progressive Disclosure
To avoid overwhelming the user, we group all optional or advanced technical fields into "Advanced Modules":
- Use the `SectionHeader` component pattern.
- Sections are collapsed by default.
- Visual tokens (Icons + Active State Colors) indicate if a module is configured.

### The "Command Center" Sidebar
The right-hand sidebar serves as a real-time validation engine:
- **The "Hero" Total**: Always shows the grand total in a high-contrast card (`bg-[var(--primary)]`).
- **Validation Signals**: Uses a "Traffic Light" system (Success, Error, Pending) to give immediate feedback on NIC readiness before the user clicks 'submit'.

## 3. UI Component Patterns

### Premium Inputs (`form-input-premium`)
- **Interaction**: Subtle scale and border-color transitions on focus.
- **Aesthetics**: Background is slightly darker (`var(--bg-secondary)`) and becomes white on focus.
- **Validation**: High-contrast icons (Lucide CheckCircle) for confirmed fields.

### Interaction States
- **Primary Action**: Buttons use `shadow-xl shadow-[var(--primary)]/20` and `hover:scale-[1.02]`.
- **Loading State**: Uses `backdrop-blur` overlays and `Loader2` animations to keep the UI feeling "alive" while processing.

## 4. CSS Variable Tokens
Ensure these are defined in your global CSS to maintain consistency:

```css
:root {
  --primary: #0d9f7f; /* Electric Teal */
  --primary-rgb: 13, 159, 127;
  --bg-secondary: #f8fafc;
  --text-primary: #0f172a;
  --text-muted: #64748b;
  --card-border: #f1f5f9;
}
```

## 5. File Structure Strategy
- **State-Driven**: Pass a complex object (`formState`) into modular components (`onChange`).
- **Contextual**: Use global contexts (e.g., `ShopContext`) only for static data, keep form data local to the page for performance.
