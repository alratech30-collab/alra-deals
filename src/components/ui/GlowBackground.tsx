/**
 * Flat neutral page backdrop. Previously an animated emerald/blue mesh with
 * grain; now intentionally minimal to keep the shopping UI clean and calm.
 * Kept as a component so existing imports/usage stay unchanged.
 */
export function GlowBackground() {
  return <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 bg-bg" />
}
