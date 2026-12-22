// Each interval ends at a scene cue and consumes the given real seconds.
// Preserve the original 2 / .155 seconds from cabin entry to forward view.
const beats = [
  [20.55, 2.42], // turn toward the rear pair
  [20.97, 2.65], // Pip and Bruno settle
  [21.26, 1.55], // reveal the front chairs
  [21.60, 2.3],  // Mimo sits and Lula lands
  [21.67, 2.16], // all four together
  [22, 2 / .155 - 11.08],
]

export function advanceBoarding(time, elapsed) {
  if (time + elapsed <= 20 || time >= 22) return time + elapsed
  if (time < 20) {
    elapsed -= 20 - time
    time = 20
  }
  let start = 20
  for (const [end, duration] of beats) {
    if (time < end) {
      const speed = (end - start) / duration
      const remaining = (end - time) / speed
      if (elapsed < remaining) return time + elapsed * speed
      elapsed -= remaining
      time = end
    }
    start = end
  }
  return time + elapsed
}
