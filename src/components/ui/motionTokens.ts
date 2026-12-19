/**
 * Shared serene motion physics for Nimat - Live with Islam.
 * Calm, critically-damped springs tuned for reverent reading and worship.
 * All animations restrict themselves to compositor-only transforms and opacity.
 */
export const SERENE_SPRING = {
  type: 'spring' as const,
  stiffness: 360,
  damping: 34,
  mass: 0.9,
};

export const SHEET_SPRING = {
  type: 'spring' as const,
  stiffness: 380,
  damping: 36,
  mass: 0.88,
};

export const COMPASS_SPRING = {
  type: 'spring' as const,
  stiffness: 110,
  damping: 18,
  mass: 0.95,
};

export const GENTLE_EASE = [0.16, 1, 0.3, 1] as const;

export const VIEW_TRANSITION = {
  duration: 0.17,
  ease: GENTLE_EASE,
};
