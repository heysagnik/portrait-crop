const OMEGA = (2 * Math.PI) / 0.35
const DECELERATION = 0.99
const KEYS = ['x', 'y', 'scale']

export const project = (velocity) => (velocity / 1000) * (DECELERATION / (1 - DECELERATION))

export const rubberband = (over, size) => (over * size * 0.55) / (size + 0.55 * Math.abs(over))

export function spring(from, to, velocity, onFrame) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    onFrame(to)
    return () => {}
  }
  const start = performance.now()
  let id = requestAnimationFrame(function step(now) {
    const t = Math.max(0, now - start) / 1000
    const decay = Math.exp(-OMEGA * t)
    const value = {}
    for (const key of KEYS) {
      const offset = from[key] - to[key]
      value[key] = to[key] + (offset + ((velocity[key] ?? 0) + OMEGA * offset) * t) * decay
    }
    if (t > 0.8) return onFrame(to)
    onFrame(value)
    id = requestAnimationFrame(step)
  })
  return () => cancelAnimationFrame(id)
}
