// Design tokens: a light, minimal look with pastel accents, soft shadows and generous spacing.
// Route colours come from the API (api/seed/routes.geojson); lib/color.ts derives pastel tints from them.
// Do not use TANA's logo (see "Present it as an unofficial concept" in the plan).

export const UI = {
  // Surfaces
  background: '#FFFFFF',
  surface: '#FFFFFF',
  muted: '#F1F3F7', // segmented tracks, quiet fills
  hairline: '#E4E8EE', // card outlines: separates white cards from the white page

  // Primary: pastel blue for buttons, links, selection and focus
  primary: '#DCEAFE',
  primaryInk: '#2D6BB8',

  // Text: black headings, grey subheadings
  text: '#111827',
  textSecondary: '#6B7280',
  textTertiary: '#A0A6B1',

  // Pastel accents, each with a deeper "ink" for text and icons on top of it.
  // Green is reserved for live buses and the electric (eco) message.
  mint: '#DDF3E6',
  mintInk: '#23764E',
  sky: '#E3EEFB',
  skyInk: '#3A6EA5',
  butter: '#FFF3D6',
  butterInk: '#8A6212',
  rose: '#FDE7E7',
  roseInk: '#B4423C',
  cloud: '#F1F2F5',
  cloudInk: '#6B7280',
} as const;

/** Live = mint, scheduled = cloud grey. */
export const SourceColors = {
  live: { bg: UI.mint, ink: UI.mintInk },
  scheduled: { bg: UI.cloud, ink: UI.cloudInk },
} as const;

export const Radius = { card: 24, inner: 16, pill: 999 } as const;

export const Space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

/** Shadows that fade out below an element (a crisp edge plus a wide soft glow). */
export const Shadow = {
  card: { boxShadow: '0 1px 3px rgba(15, 23, 42, 0.08), 0 18px 36px -12px rgba(15, 23, 42, 0.22)' },
  float: { boxShadow: '0 2px 6px rgba(17, 24, 39, 0.06), 0 18px 40px -12px rgba(17, 24, 39, 0.22)' },
  pill: { boxShadow: '0 1px 2px rgba(17, 24, 39, 0.06), 0 6px 14px -6px rgba(17, 24, 39, 0.18)' },
} as const;

export const Type = {
  display: { fontSize: 32, fontWeight: '700', letterSpacing: -0.6, color: UI.text },
  title: { fontSize: 20, fontWeight: '600', letterSpacing: -0.3, color: UI.text },
  heading: { fontSize: 17, fontWeight: '600', letterSpacing: -0.2, color: UI.text },
  body: { fontSize: 15, fontWeight: '500', color: UI.text },
  subhead: { fontSize: 15, fontWeight: '400', color: UI.textSecondary },
  caption: { fontSize: 13, fontWeight: '400', color: UI.textSecondary },
  micro: { fontSize: 12, fontWeight: '400', color: UI.textTertiary },
  figure: { fontSize: 19, fontWeight: '700', letterSpacing: -0.3, color: UI.text, fontVariant: ['tabular-nums'] },
} as const;
