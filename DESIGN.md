# Smart Traffic AI Digital Twin System — Design Brief

## Purpose & Tone
Real-time traffic control dashboard for city optimization. Cyberpunk sci-fi control room aesthetic: commanding, transparent, responsive. Users are system admins monitoring live data streams.

## Color Palette

| Role | OKLCH | Purpose |
|------|-------|---------|
| Primary (Cyan) | `0.7 0.25 255` | Brand accent, CTAs, active states, primary data highlights |
| Success (Green) | `0.75 0.22 140` | Positive flow, green lights, optimal traffic |
| Warning (Orange) | `0.65 0.2 60` | Congestion, caution, yellow lights, alerts |
| Destructive (Red) | `0.65 0.22 30` | Emergencies, critical alerts, red lights |
| Background (Dark) | `0.12 0 0` | Near-black dominant, creates depth for glass |
| Card | `0.16 0 0` | Glass panel base, semi-transparent |
| Foreground | `0.92 0 0` | High-contrast text, 0.92 L creates readability |
| Border | `0.25 0 0` | Subtle structure, allows glow to dominate |

## Typography
- **Display**: General Sans (geometric, futuristic, uppercase accents)
- **Body/Code**: JetBrains Mono (monospace, technical, data-centric)
- **Scale**: 12px (xs), 14px (sm), 16px (base), 20px (lg), 24px (xl), 32px (2xl)
- **Weight**: 400 regular, 600 semi-bold for labels

## Elevation & Depth
- **Glass cards**: `backdrop-filter: blur(12px)`, `background: oklch(0.16 0 0 / 0.5)`, `border: oklch(0.7 0.25 255 / 0.15)`
- **Glow accents**: Cyan shadow on primary elements, green on success, orange on warning, red on critical
- **Border glow**: Cyan borders with inset glow for key data panels
- **Layering**: Dark background → semi-transparent cards → glowing overlays

## Structural Zones

| Zone | Treatment | Border | Background |
|------|-----------|--------|------------|
| Header | Cyber grid underline, subtle cyan accent | Top border-b in primary | Slightly elevated card |
| Main Content | Grid infrastructure overlay, dark base | Minimal, glow on focus | Near-black (0.12 L) |
| Data Panels | Glowing borders, monospace text | Cyan glow border | Glass card with inner glow |
| Alerts | High-contrast accent color | Red/orange glow | Slightly elevated glass |
| Interactive Elements | Smooth state transitions | Glow on hover/active | Transparent until active |
| Footer | Minimal, grid pattern | Top border-t subtle | Slightly lighter than main |

## Component Patterns
- **Buttons**: Primary (cyan glow), secondary (green), warning (orange), destructive (red), rounded 4px
- **Cards**: Glass morphism with glowing cyan border on hover, smooth transitions
- **Charts**: Neon color palette (cyan, green, orange, red) for traffic data, dark background
- **Alerts**: Banner with accent color left border, high-contrast icon, monospace timestamp
- **Inputs**: Dark background, cyan glow on focus, monospace font for data entry

## Motion & Animation
- **Transition default**: `all 0.3s cubic-bezier(0.4, 0, 0.2, 1)` (smooth easing)
- **Glow pulse**: 2s infinite on critical data or alerts, subtle breathing effect
- **Fade in**: 0.4s ease-out for page loads and data updates
- **State transitions**: Instant to 0.3s for interactive elements, no bounce

## Spacing & Rhythm
- **Base unit**: 4px grid
- **Padding**: 12px (card content), 16px (sections), 24px (page margins)
- **Gap**: 12px (between data panels), 8px (between items)
- **Density**: Moderate—data-dense but with breathing room, leveraging glass depth

## Constraints
- No full-page gradients (use layered depth instead)
- No generic blue (#3B82F6) — use neon cyan (0.7 0.25 255) exclusively
- Glow effects only on interactive or critical elements (avoid noise)
- Text always uses semantic tokens (`text-foreground`, `text-secondary`)
- No arbitrary color values—all OKLCH tokens in CSS variables

## Signature Detail
**Cyber grid infrastructure**: Subtle grid lines or mesh pattern suggesting city street layout, visible on main content area and chart backgrounds. Animated faint grid on hover for tactile feedback. Reinforces "digital twin" metaphor and maintains visual continuity across all dashboards.

## Accessibility
- Minimum contrast: 4.5:1 for text (achieved: 0.92 foreground on 0.12 background ≈ 18:1)
- Color + icon for all alerts (not color-dependent)
- Glow effects do not convey information alone
- All interactive states keyboard-accessible via focus ring (cyan)
