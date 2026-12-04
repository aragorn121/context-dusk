export type Category = { name: string; tokens: number }

export type Reading = {
  /** Tokens the last reply was answered over. */
  tokens: number
  /** The compaction window measured against (about 400K). */
  limit: number
  /** Where auto-compaction actually fires, when the engine says. */
  compactAt?: number
  /** Context size at the end of each recent main-loop turn, oldest first. */
  history: number[]
  /** What is using the space, largest first. */
  categories: Category[]
  /** How many times this session has compacted while the mod watched. */
  compactions: number
}

declare module 'claude-code' {
  interface PluginState {
    'context-dusk': {
      reading: Shaped<Reading | null>
      /** The highest warning shown since the context was last below 80%: 0, 80 or 90. */
      warned: number
    }
  }
}
