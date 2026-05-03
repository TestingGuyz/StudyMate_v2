---
name: StudyMate AI
colors:
  surface: '#f9f9ff'
  surface-dim: '#d3daea'
  surface-bright: '#f9f9ff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f0f3ff'
  surface-container: '#e7eefe'
  surface-container-high: '#e2e8f8'
  surface-container-highest: '#dce2f3'
  on-surface: '#151c27'
  on-surface-variant: '#47464f'
  inverse-surface: '#2a313d'
  inverse-on-surface: '#ebf1ff'
  outline: '#787680'
  outline-variant: '#c8c5d0'
  surface-tint: '#5b598c'
  primary: '#070235'
  on-primary: '#ffffff'
  primary-container: '#1e1b4b'
  on-primary-container: '#8683ba'
  inverse-primary: '#c4c1fb'
  secondary: '#855300'
  on-secondary: '#ffffff'
  secondary-container: '#fea619'
  on-secondary-container: '#684000'
  tertiary: '#000f07'
  on-tertiary: '#ffffff'
  tertiary-container: '#002819'
  on-tertiary-container: '#179c6e'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#e3dfff'
  primary-fixed-dim: '#c4c1fb'
  on-primary-fixed: '#181445'
  on-primary-fixed-variant: '#444173'
  secondary-fixed: '#ffddb8'
  secondary-fixed-dim: '#ffb95f'
  on-secondary-fixed: '#2a1700'
  on-secondary-fixed-variant: '#653e00'
  tertiary-fixed: '#85f8c4'
  tertiary-fixed-dim: '#68dba9'
  on-tertiary-fixed: '#002114'
  on-tertiary-fixed-variant: '#005137'
  background: '#f9f9ff'
  on-background: '#151c27'
  surface-variant: '#dce2f3'
typography:
  h1:
    fontFamily: Inter
    fontSize: 32px
    fontWeight: '700'
    lineHeight: '1.2'
    letterSpacing: -0.02em
  h2:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: '600'
    lineHeight: '1.3'
    letterSpacing: -0.015em
  h3:
    fontFamily: Inter
    fontSize: 18px
    fontWeight: '600'
    lineHeight: '1.4'
    letterSpacing: -0.01em
  body-lg:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: '1.6'
  body-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: '1.5'
  label-sm:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '500'
    lineHeight: '1'
  formula:
    fontFamily: JetBrains Mono
    fontSize: 14px
    fontWeight: '400'
    lineHeight: '1.5'
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  unit: 4px
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 48px
  container-max: 1280px
  gutter: 24px
---

## Brand & Style

This design system is built upon the pillars of cognitive clarity and academic rigor. It adopts a **Minimalist-Modern** aesthetic, drawing inspiration from high-performance productivity tools where the interface recedes to prioritize the user's data and focus.

The visual language avoids all "playful" trends—eliminating blobs, organic shapes, and illustrative metaphors—in favor of a disciplined, utility-first approach. It targets serious learners and professionals who require a calm, trust-inspiring environment. The result is a "data-forward" experience: high information density that remains legible through purposeful whitespace and a strict mathematical grid.

## Colors

The palette is anchored by a deep Indigo primary, representing intelligence and depth. We employ an "Ink on Paper" philosophy for light mode, utilizing a soft-off-white background to reduce eye strain during long study sessions.

**Subject Accents** serve as functional markers. They should never be used as primary brand colors but rather as subtle indicators (vertical pips, small icons, or ghost-filled tags) to categorize information types instantly. In dark mode, surface colors shift to a deep navy-charcoal to maintain the sense of depth without pure black voids.

## Typography

The typography system uses **Inter** for all UI and editorial content. Headings leverage a tighter letter-spacing and heavier weights to create a strong visual hierarchy. Body text is optimized for long-form reading with a generous line height.

**JetBrains Mono** is reserved strictly for formulas, code snippets, and technical data points. This monospaced font provides a distinct "analytical" layer to the interface, signaling to the user when they are interacting with raw data or logic.

## Layout & Spacing

This design system utilizes a **12-column fluid grid** for main dashboard views and a **fixed-width central column** (768px) for focused reading/study modes, echoing the "Notion" document aesthetic.

Spacing follows a strict 4px base-unit scale. Margins and gutters should be used to group related concepts—using 8px (sm) for internal element grouping and 24px (lg) to separate distinct content blocks. Purposeful whitespace is a functional tool here: it indicates "cognitive breaks" between different sections of a lesson or data set.

## Elevation & Depth

Hierarchy is established through **Tonal Layering** and **Low-Contrast Outlines** rather than aggressive shadows. 

1.  **Level 0 (Base):** Background color (#F8F7FF).
2.  **Level 1 (Surface):** Pure white cards (#FFFFFF) with a 1px border (#E5E7EB) and a `shadow-sm` (4px blur, 2% opacity black).
3.  **Level 2 (Popovers/Modals):** Floating elements with a slightly more pronounced shadow (12px blur, 5% opacity) to indicate temporary interaction.

In dark mode, depth is conveyed by lightening the surface hex (#1A1828) relative to the background (#0F0E1A).

## Shapes

The design system uses a consistent **12px (0.75rem)** border radius for all primary containers, cards, and large components. This provides a professional, approachable feel without becoming "bubbly."

Smaller components like buttons and input fields should adhere to an 8px radius, while tags and chips use a 4px radius to maintain a distinct visual language from larger layout blocks. Avoid circular (pill) buttons to maintain the structured, Linear-inspired aesthetic.

## Components

### Buttons
*   **Primary:** Indigo background, white text. No gradient. On hover, darken by 5%.
*   **Secondary:** Ghost style. 1px border (#E5E7EB), Indigo text.
*   **Action:** For subject-specific actions, use the Subject Accents as a subtle 2px left-border or a ghost-fill.

### Inputs & Fields
*   Fields use a white background with a subtle border. 
*   On focus, the border transitions to Indigo with a 2px outer glow (ring) of 10% Indigo opacity. 
*   Labels are always `label-sm` in Secondary Text (#6B7280).

### Cards
*   Cards are the primary container. They must have a 12px radius and a 1px #E5E7EB border.
*   Header areas within cards should be separated by a subtle horizontal rule or a light-gray header background.

### Chips & Tags
*   Used for "Subject Accents." 
*   Style: 10% opacity of the subject color for the background, 100% opacity for the text. 
*   No icons unless necessary for navigation.

### Data Display
*   Utilize "Linear-style" progress bars: thin 4px lines with rounded caps.
*   Success, Warning, and Danger colors are used for status indicators only, never for branding.