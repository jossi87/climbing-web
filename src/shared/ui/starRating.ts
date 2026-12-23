/**
 * Route ratings arrive as averages over 0–3 (e.g. `2.67`, or `0.09` when ten people gave 0★ and one gave 1★), but the
 * star widget and PDF draw full and half stars only. Snap to the nearest half so `0.09` stays empty instead of painting
 * half a star.
 */
export const snapToHalfStar = (numStars: number) => Math.round(numStars * 2) / 2;
