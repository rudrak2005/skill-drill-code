# ADR-002: AlgoArenaAI Light Glass Workspace Theme

- Status: Accepted visual direction
- Date: 2026-10-11
- Applies from: Day 3 UI foundation

## Context

The reference direction uses a calm, light coding workspace with soft surfaces,
a persistent navigation sidebar, a top search bar, rounded panels, and a
side-by-side problem and code editor layout.

AlgoArenaAI should have its own identity rather than copying another product's
branding or exact interface.

## Decision

### 1. Visual Direction

Use:
- Light-first interface
- Off-white page background
- White and translucent-feeling surfaces
- Fine neutral borders
- Soft, restrained shadows
- Rounded panel and control corners
- Slate-like primary text
- Muted secondary text
- Subtle blue accents
- Clear green, amber, and red states for success, warning, and error

Avoid:
- Excessive gradients
- Neon cyberpunk styling
- Heavy shadows on every component
- Excessive glass blur
- Low-contrast text
- Randomly changing corner radii
- Decorative animations that interfere with coding

### 2. Initial Design Tokens

These values are starting tokens, not a permanent restriction. Tune them
through the component implementation and accessibility checks.

--app-background: #F4F6F9
--surface: #FFFFFF
--surface-muted: #EEF1F5
--text-primary: #202938
--text-secondary: #5F6978
--text-muted: #8791A0
--border: #E1E6ED
--border-strong: #CCD4DE
--accent: #2563EB
--accent-soft: #EAF1FF
--success: #16835D
--warning: #A96708
--danger: #C33F48
--radius-control: 12px
--radius-panel: 20px

Implement these through central theme tokens and Tailwind-compatible utilities.
Do not scatter unrelated color values throughout component files.

### 3. Application Shell

The primary signed-in workspace should provide:

- Left navigation sidebar
- Brand and product navigation
- Global search entry point
- Top-bar language or preferences controls when available
- Notifications and account menu when implemented
- Responsive content area
- Clear selected-navigation state
- Consistent loading, empty, error, and success states

On small screens, the navigation must collapse or switch to an accessible
mobile pattern instead of squeezing desktop columns onto a narrow viewport.

### 4. Problem-Solving Workspace

The future problem page should follow the high-level layout of the reference:

Left panel:
- Back-to-problems navigation
- Problem title
- Product difficulty label
- Topic tags
- Description / Editorial / Solutions / Submissions / Discussion tabs
- Statement and examples
- Constraints
- Language selector or explanation controls where implemented

Right panel:
- Language selector
- Code editor
- Editor actions
- Run and Submit controls
- Testcase / Output / AI Feedback areas

The left and right panels must scroll predictably. On smaller screens, stack
the panels or provide an intentional panel-switching pattern.

The code editor and result console should remain usable at laptop widths and
should not be obscured by fixed elements.

### 5. Component Consistency

Day 3 will create reusable primitives for:
- Buttons
- Inputs
- Cards and panels
- Tabs
- Badges
- Dialogs
- Dropdowns
- Tooltips
- Toasts
- Forms
- Skeletons
- Error states
- Empty states
- Responsive sidebar and header

Feature screens should use these primitives instead of creating incompatible
one-off design systems.

### 6. Typography and Spacing

- Use a readable sans-serif interface font.
- Use consistent type sizes and font weights.
- Establish a shared spacing scale.
- Reserve high emphasis for page titles and primary actions.
- Keep editor code in a readable monospace font.
- Do not communicate status through color alone.

### 7. Interaction and Accessibility

- All actions must work with a keyboard.
- Focus indicators must be visible.
- Form controls require labels.
- Interactive targets must be appropriately sized.
- Text and controls must meet applicable contrast requirements.
- Respect reduced-motion preferences.
- Menus and dialogs must support focus management.
- Hover styling must not be the only way to reveal important information.

### 8. Dark Mode

Design tokens should support future dark mode, but the light theme is the
initial reference.

Dark mode must use semantic tokens instead of ad-hoc color overrides.

### 9. Brand Independence

Use AlgoArenaAI naming, original icons/branding, and project-native product
labels. Reuse general layout ideas only; do not reproduce another product's
exact branding, text, or proprietary visual assets.

## Consequences

- Day 3 can build a consistent design system before feature screens.
- New routes can share the same application shell.
- Theme changes can be applied centrally.
- Responsive behavior and accessibility are designed into primitives.