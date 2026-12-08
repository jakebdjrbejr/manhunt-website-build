export const MINI_GAME_LABELS: Record<string, string> = {
  hide_seek: 'Hide & Seek',
  quick_quiz: 'Quick Quiz',
  memory_match: 'Memory Sequence',
  code_breaker: 'Code Breaker',
  scavenger_clues: 'Scavenger Clues',
}

export const ABILITY_LABELS: Record<string, string> = {
  blackout: 'Blackout',
  clone: 'Clone',
  scanner: 'Scanner',
  shield: 'Shield',
}

export function featureLabel(table: Record<string, string>, id: string) {
  return table[id] ?? id
}
