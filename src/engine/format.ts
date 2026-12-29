/**
 * Output formats and platform safe areas.
 *
 * The Reels safe area follows Meta's guidance for Reels placements: keep the
 * top 14 %, the bottom 35 % and 6 % on each side free of text and logos, so
 * nothing collides with the profile row, caption, CTA or action buttons.
 */
export type SafeInsets = {
  readonly top: number;
  readonly bottom: number;
  readonly left: number;
  readonly right: number;
};

export const REELS = {
  width: 1080,
  height: 1920,
  fps: 30,
} as const;

export const REELS_SAFE: SafeInsets = {
  top: 270,
  bottom: 672,
  left: 90,
  right: 90,
};

export const safeRect = (
  width: number,
  height: number,
  insets: SafeInsets = REELS_SAFE,
) => {
  const w = width - insets.left - insets.right;
  const h = height - insets.top - insets.bottom;
  return {
    x: insets.left,
    y: insets.top,
    width: w,
    height: h,
    centerX: insets.left + w / 2,
    centerY: insets.top + h / 2,
    bottomY: insets.top + h,
  };
};
