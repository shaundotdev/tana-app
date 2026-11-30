/** Mix a #RRGGBB colour with white. amount 0 = unchanged, 1 = white. */
export function tint(hex: string, amount: number) {
  const n = parseInt(hex.replace('#', ''), 16);
  const mix = (c: number) => Math.round(c + (255 - c) * amount);
  const [r, g, b] = [mix((n >> 16) & 255), mix((n >> 8) & 255), mix(n & 255)];
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

/** Pastel background for a route colour (chips, glyphs). */
export const pastel = (hex: string) => tint(hex, 0.84);

/** Softened route colour for lines and rails: still readable on a map, but gentler than the raw livery. */
export const soft = (hex: string) => tint(hex, 0.25);
