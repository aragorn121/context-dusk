export type Category = {
  /** The engine's id for the row (`messages`, `mcp_tools`...), when it gives one. */
  id?: string
  name: string
  tokens: number
}

export type Reading = {
  /** Tokens the last reply was answered over. */
  tokens: number
  /** The compaction window measured against, as the engine reports it each turn (follows the auto-compact setting). */
  limit: number
  /** Where auto-compaction actually fires, when the engine says. Stages and warnings are measured against this. */
  compactAt?: number
  /** Context size at the end of each recent main-loop turn, oldest first. */
  history: number[]
  /** What is using the space, largest first. */
  categories: Category[]
  /** How many times this session has compacted while the mod watched. */
  compactions: number
  /** What the conversation is made of, by source, largest first: tool results by tool, your messages, Claude's replies. */
  sources?: Category[]
  /** The compaction reserve kept free at the top of the window. */
  buffer?: number
  /** When the mod last saw a compaction, in `$.clock.now()` milliseconds. */
  lastCompactAt?: number
}

declare module 'claude-code' {
  interface PluginState {
    'context-dusk': {
      reading: Shaped<Reading | null>
      /** The highest warning shown since the context was last below 80%: 0, 80 or 90. */
      warned: number
      /** Whether the panel lists the overhead's parts. */
      showOverhead: boolean
      /** The mood picked with the switch; null follows the Mood setting. */
      mood: 'vivid' | 'calm' | null
    }
  }
}
