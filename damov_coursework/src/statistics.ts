export type Trial = { signal: 'go' | 'stop', reaction: number | null }

export function summarize(trials: Trial[], early = 0) {
  let total = 0, hits = 0, misses = 0, falsePresses = early
  for (const { signal, reaction } of trials) {
    if (signal === 'go') {
      if (reaction === null) misses++
      else { hits++; total += reaction }
    } else if (reaction !== null) falsePresses++
  }
  return { average: hits ? Math.round(total / hits) : null, misses, falsePresses }
}
