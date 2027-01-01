/** Small color helpers for procedural gradients. */

export const hexToRgb = (hex: string): [number, number, number] => {
  const clean = hex.replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean.slice(0, 6);
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

/** Accepts `#rgb`, `#rrggbb` or an `rgb()/rgba()` string and sets its alpha. */
export const withAlpha = (color: string, alpha: number): string => {
  const a = Math.max(0, Math.min(1, alpha));
  if (color.startsWith("#")) {
    const [r, g, b] = hexToRgb(color);
    return `rgba(${r}, ${g}, ${b}, ${a.toFixed(4)})`;
  }
  const m = color.match(/rgba?\(([^)]+)\)/);
  if (m) {
    const [r, g, b] = m[1].split(",").map((v) => parseFloat(v));
    return `rgba(${r}, ${g}, ${b}, ${a.toFixed(4)})`;
  }
  return color;
};

/**
 * A radial gradient with a gaussian-like falloff. A plain two-stop gradient
 * reads as a hard-edged disc on dark backgrounds.
 */
export const softGlow = (
  color: string,
  alpha: number,
  x: number,
  y: number,
  radius: number,
): string =>
  `radial-gradient(circle ${radius.toFixed(1)}px at ${x.toFixed(1)}px ${y.toFixed(1)}px, ${withAlpha(color, alpha)} 0%, ${withAlpha(color, alpha * 0.62)} 22%, ${withAlpha(color, alpha * 0.3)} 45%, ${withAlpha(color, alpha * 0.1)} 70%, ${withAlpha(color, 0)} 100%)`;
