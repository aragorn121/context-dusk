import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Category, Reading } from '../types'
import { gaugeSvg, paceSvg } from './gauge'
import { barGlowSvg, barSunSvg, GLOW_W, inMood, pastel, sceneSvg } from './scene'
import type { Mood } from './scene'

const PLUGIN = 'context-dusk'
const PANE = 'context-dusk'
const SCENE = 'dusk'
// Lighter frosting than the app's default (0.6), so the sky reads bright and
// clear behind the panels; the blur keeps the words readable over it.
const GLASS = { blur: 22, opacity: 0.42 }
const FALLBACK_LIMIT = 400_000
// The fixed overhead in the bar and breakdown: neutral, so only the part you
// control carries the stage colour.
const OVERHEAD = '#8b93a1'
const RESERVE = '#d0463b'

// Change the tag when Reading's fields change: it declines what an earlier
// version stored, which outlives a reload.
const reading = atom({ plugin: 'context-dusk', key: 'reading' } as const, null, { shape: 'reading-3' })
const warned = atom({ plugin: 'context-dusk', key: 'warned' } as const, 0)
const showOverhead = atom({ plugin: 'context-dusk', key: 'showOverhead' } as const, false)
// The mood picked with the switch, for this session; null follows the Mood setting.
const moodPick = atom({ plugin: 'context-dusk', key: 'mood' } as const, null)
// The app measures a pane in cells of its code font. Pixels across, estimated
// from screenshots on 7 Dec 2026: the font's advance, plus the pane's insets.
const CELL_PX = 7.8
const PANE_INSET_PX = 52
export const panePx = (cells: number): number => (cells > 0 ? Math.round(cells * CELL_PX + PANE_INSET_PX) : 0)
// The switch's pick, kept across sessions with the setting it was made under,
// so a later change to the setting wins over an older pick.
const MOOD_KEY = 'mood'
type SavedMood = { mood: Mood; setting: Mood }
const isMood = (v: unknown): v is Mood => v === 'calm' || v === 'vivid'
const moodArg = (args: string): Mood | 'switch' | undefined => {
  const a = args.trim().toLowerCase()
  return a === 'calm' || a === 'vivid' ? a : a === 'switch' || a === 'mood' || a === 'toggle' ? 'switch' : undefined
}

type Stage = { name: string; mood: string; status: string; color: string; hint: string }

const STAGES: Stage[] = [
  { name: 'Morning', mood: 'calm', status: 'plenty of room', color: '#5f8fb8', hint: '' },
  { name: 'Afternoon', mood: 'building', status: 'filling up', color: '#c9962e', hint: 'Write decisions back as you go.' },
  { name: 'Sunset', mood: 'warning', status: 'time to checkpoint', color: '#e07b39', hint: 'Save decisions to the vault, then end or compact.' },
  { name: 'Dusk', mood: 'urgent', status: 'compact soon', color: '#d0463b', hint: 'Checkpoint now, before it compacts on its own.' },
]

export const stageOf = (fill: number): Stage =>
  fill >= 0.9 ? STAGES[3] : fill >= 0.8 ? STAGES[2] : fill >= 0.5 ? STAGES[1] : STAGES[0]

export const isOurs = (plugin: string) => plugin === PLUGIN || plugin.startsWith(`${PLUGIN}@`)

const k = (t: number) => `${Math.round(t / 1000)}K`
// One decimal, as the app's own context view shows it: 113.8K, 400K.
const kk = (t: number) => {
  const s = (t / 1000).toFixed(1)

  return `${s.endsWith('.0') ? s.slice(0, -2) : s}K`
}
const share = (t: number, r: Reading) => `${Math.round((t / r.limit) * 100)}%`

const isConversation = (c: Category) => c.id === 'messages' || (c.id === undefined && c.name === 'Messages')

// Splits what's used into the conversation, which grows as you work, and the
// fixed overhead every session starts with.
export const split = (r: Reading) => {
  if (r.categories.length === 0) return { conversation: r.tokens, overhead: 0, parts: [] as Category[] }
  const conversation = r.categories.filter(isConversation).reduce((a, c) => a + c.tokens, 0)
  const parts = r.categories.filter(c => !isConversation(c))

  return { conversation, overhead: parts.reduce((a, c) => a + c.tokens, 0), parts }
}

// Plain names for what fills the conversation. Tools named here share a line;
// a connector's or the app's own tools go under their server's name.
const TOOL_NAMES: Record<string, string> = {
  Read: 'File reads',
  Write: 'File edits',
  Edit: 'File edits',
  NotebookEdit: 'File edits',
  Bash: 'Commands',
  Grep: 'Searches',
  Glob: 'Searches',
  WebSearch: 'Web searches',
  WebFetch: 'Web pages',
  Agent: 'Subagents',
  Skill: 'Skills',
  ToolSearch: 'Tool lookups',
}
const SERVER_NAMES: Record<string, string> = {
  Claude_Browser: 'Browser',
  'claude-in-chrome': 'Browser',
  'computer-use': 'Screen control',
  terminal: 'Terminal',
  'claude-artifacts': 'Artifacts',
  visualize: 'Visuals',
}

export const toolLabel = (tool: string) => {
  if (TOOL_NAMES[tool] !== undefined) return TOOL_NAMES[tool]
  const m = /^mcp__(.+?)__/.exec(tool)
  if (m === null) return tool
  const server = m[1]
  if (SERVER_NAMES[server] !== undefined) return SERVER_NAMES[server]
  if (server.startsWith('ccd_')) return 'App controls'
  if (/^[0-9a-f]{8}-[0-9a-f-]{27}$/.test(server)) return 'Connectors'

  return server.replace(/^plugin[_:-]/, '').replace(/[_-]+/g, ' ')
}

type MessageParts = {
  toolCallsByType: { name: string; callTokens: number; resultTokens: number }[]
  attachmentsByType: { name: string; tokens: number }[]
  userMessageTokens: number
  assistantMessageTokens: number
}

// prompt_snapshot -> Prompt snapshot
const plainName = (name: string) => {
  const t = name.replace(/[_-]+/g, ' ').trim()
  return t.charAt(0).toUpperCase() + t.slice(1)
}

export const sourcesOf = (m: MessageParts): Category[] => {
  const totals = new Map<string, number>()
  const add = (name: string, tokens: number) => totals.set(name, (totals.get(name) ?? 0) + tokens)
  for (const t of m.toolCallsByType) add(toolLabel(t.name), t.callTokens + t.resultTokens)
  for (const a of m.attachmentsByType) add(plainName(a.name), a.tokens)
  add('Your messages', m.userMessageTokens)
  add("Claude's replies", m.assistantMessageTokens)

  return [...totals]
    .filter(([, tokens]) => tokens > 0)
    .map(([name, tokens]) => ({ name, tokens }))
    .sort((x, y) => y.tokens - x.tokens)
}

const compactPoint = (r: Reading) => r.compactAt ?? r.limit
const roomLeft = (r: Reading) => Math.max(0, compactPoint(r) - r.tokens)
const reserve = (r: Reading) => r.buffer ?? Math.max(0, r.limit - compactPoint(r))

const ago = (ms: number) => {
  const min = Math.floor(ms / 60_000)
  if (min < 1) return 'just now'
  if (min < 60) return `${min} min ago`
  const h = Math.floor(min / 60)

  return h < 24 ? `${h} h ago` : `${Math.floor(h / 24)} days ago`
}
// Both measure how far along the way to auto-compact the session is, so the
// stages and warnings follow the live compaction point, whatever the setting.
// Rounded down, so the figure never says 80% while the stage is still Afternoon.
const pct = (r: Reading) => Math.floor((r.tokens / compactPoint(r)) * 100)
const fillOf = (r: Reading | null) => (r === null ? 0 : r.tokens / compactPoint(r))

const growth = (history: number[]) => {
  const deltas: number[] = []
  for (let i = 1; i < history.length; i++) {
    const d = history[i] - history[i - 1]
    if (d > 0) deltas.push(d)
  }

  return deltas
}

// Leans on the busier recent turns (the upper quartile, or the mean if
// higher), since turns that read files or call tools grow far faster than
// chat. Needs two turns of growth before it guesses.
export const turnsLeft = (r: Reading): { turns: number; perTurn: number } | null => {
  const recent = growth(r.history).slice(-8)
  if (recent.length < 2) return null
  const sorted = [...recent].sort((a, b) => a - b)
  const upper = sorted[Math.ceil(sorted.length * 0.75) - 1]
  const mean = recent.reduce((a, b) => a + b, 0) / recent.length
  const perTurn = Math.max(upper, mean)

  return { turns: Math.max(0, Math.floor(roomLeft(r) / perTurn)), perTurn }
}

const dots = (fill: number, count = 10) => {
  const on = Math.min(count, Math.round(Math.max(0, fill) * count))

  return '●'.repeat(on) + '○'.repeat(count - on)
}

// The bar's cells, left to right: conversation, overhead, room left (with a
// tick at 80% of the way to auto-compact), and the compaction reserve at the end.
export const barCells = (r: Reading, width: number) => {
  const w = Math.max(12, Math.min(40, width))
  const cells = (t: number) => Math.round((Math.max(0, t) / r.limit) * w)
  const { conversation, overhead } = split(r)
  const conv = Math.min(w, cells(conversation))
  const over = Math.min(w - conv, cells(overhead))
  const buf = Math.min(w - conv - over, cells(reserve(r)))
  const room = w - conv - over - buf
  const tick = Math.round(((0.8 * compactPoint(r)) / r.limit) * w) - conv - over

  return { conv, over, buf, room, tick: tick >= 0 && tick < room ? tick : -1 }
}

const SPARK = '▁▂▃▄▅▆▇█'
const sparkline = (values: number[]) => {
  if (values.length === 0) return ''
  const top = Math.max(...values)

  return values.map(v => SPARK[Math.min(7, Math.floor((v / top) * 7.999))]).join('')
}

// What Checkpoint sends. Where the work goes comes from the mod's
// "Checkpoint instructions" setting; left empty, the project's own
// instruction files decide.
const DEFAULT_WHERE =
  "Follow this project's own instructions (CLAUDE.md, AGENTS.md or similar) for where decisions, state changes and next steps belong."

export const checkpointText = (r: Reading, instructions: string) =>
  `Checkpoint: this session's context is ${pct(r)}% of the way to auto-compact (${k(r.tokens)} of ${k(compactPoint(r))}). ` +
  `Save anything from this session that isn't written down yet. ` +
  `${instructions.trim() === '' ? DEFAULT_WHERE : instructions.trim()} ` +
  `Then tell me in a few lines what you saved and whether anything still lives only in this conversation, ` +
  `so I can choose to end the session or compact.`

// Reads the engine's figures and stores them. `deep` also asks for the
// breakdown by category, estimated locally, which no request is sent for.
const refresh = async ($: EngineInterface, deep: boolean, isTurnEnd = false) => {
  try {
    await measure($, deep, isTurnEnd)
  } catch (error) {
    $.ui.log(`context-dusk: could not read usage (${String(error)})`)
  }
}

const measure = async ($: EngineInterface, deep: boolean, isTurnEnd: boolean) => {
  const usage = await $.session.usage(deep ? { breakdown: 'summary' } : undefined)
  const b = usage.context.breakdown
  const tokens = usage.context.tokens ?? b?.totalTokens
  if (tokens === undefined) return

  let next: Reading | null = null
  await update($, reading, prev => {
    const limit = b?.rawMaxTokens ?? prev?.limit ?? FALLBACK_LIMIT
    const categories: Category[] = b
      ? b.categories
          .filter(c => c.kind === 'used' && c.tokens > 0)
          .map(c => (c.id === undefined ? { name: c.name, tokens: c.tokens } : { id: c.id, name: c.name, tokens: c.tokens }))
          .sort((x, y) => y.tokens - x.tokens)
      : (prev?.categories ?? [])
    const history = isTurnEnd ? [...(prev?.history ?? []), tokens].slice(-12) : (prev?.history ?? [])
    next = {
      tokens,
      limit,
      compactAt: b?.autoCompactThreshold ?? prev?.compactAt,
      history,
      categories,
      compactions: prev?.compactions ?? 0,
      sources: b ? (b.messageBreakdown ? sourcesOf(b.messageBreakdown) : undefined) : prev?.sources,
      buffer: b ? b.categories.filter(c => c.kind === 'buffer').reduce((a, c) => a + c.tokens, 0) : prev?.buffer,
      lastCompactAt: prev?.lastCompactAt,
    }

    return next
  })
  if (next !== null) await warn($, next)
}

const warn = async ($: EngineInterface, r: Reading) => {
  const p = pct(r)
  const level = p >= 90 ? 90 : p >= 80 ? 80 : 0
  const shown = await read($, warned)

  if (level === 0 && shown !== 0) {
    await update($, warned, () => 0)
    return
  }
  if (level <= shown) return
  await update($, warned, () => level)

  const text =
    level === 90
      ? `Dusk: context ${p}% of the way to auto-compact (${k(r.tokens)} of ${k(compactPoint(r))}). Checkpoint now.`
      : `Sunset: context ${p}% of the way to auto-compact (${k(r.tokens)} of ${k(compactPoint(r))}). Good moment to checkpoint, then end or compact.`
  $.ui.toast(text, { timeoutMs: 15000 })
}

export const register: Register = (on, options) => {
  const instructions = typeof options?.checkpointInstructions === 'string' ? options.checkpointInstructions : ''
  // Mood: Vivid (the default) or Calm, the same palette repainted in pastels.
  // The setting is the default; the switch in the panel or `/context-dusk calm`
  // overrides it, in this session and the next ones.
  const setting: Mood = String(options?.mood ?? '').toLowerCase() === 'calm' ? 'calm' : 'vivid'
  // The context panel's width as last drawn while docked on the desktop, in
  // the cells the app measures panes in; 0 while it is closed. The sky keeps
  // its sun clear of it. Kept here, not in state: a drawing may not write
  // state, so the panel asks the sky to redraw when its width changes.
  let paneCells = 0
  const stageIn = (fill: number, mood: Mood): Stage => {
    const s = stageOf(fill)

    return mood === 'calm' ? { ...s, color: pastel(s.color, fill, true) } : s
  }

  on('session.start', async ($, e, next) => {
    const started = await next(e)
    try {
      const set = await $.theme.set({ backdrop: { scene: SCENE, glass: GLASS } })
      if (!set.isDrawn) $.ui.log(`context-dusk: no sky here (${set.reason})`)
    } catch (error) {
      $.ui.log(`context-dusk: ${String(error)}`)
    }
    try {
      await loadMood($, setting)
    } catch (error) {
      $.ui.log(`context-dusk: ${String(error)}`)
    }
    await $.command.register({
      name: 'context-dusk',
      description: 'Open the context panel; add calm, vivid or switch to change the sky',
    })
    void $.ui.open({ id: PANE, title: 'Context' })
    await refresh($, true)

    return started
  })

  // The panel closing: the sun can go back towards the window's edge.
  on('ui.close', { id: PANE }, async ($, e, next) => {
    const result = await next(e)
    if (paneCells !== 0) {
      paneCells = 0
      $.ui.invalidate('ui.render')
    }

    return result
  })

  on('command.run', { command: 'context-dusk' }, async ($, e) => {
    const pick = moodArg(e.args)
    if (pick !== undefined) {
      const mood = pick === 'switch' ? ((await moodNow($, setting)) === 'calm' ? 'vivid' : 'calm') : pick
      await setMood($, mood, setting)

      return { text: `Sky set to ${mood === 'calm' ? 'Calm' : 'Vivid'}. New sessions start with it too.` }
    }
    if (e.args.trim() !== '') return { text: 'Try /context-dusk, or /context-dusk calm, vivid or switch.' }
    await $.ui.open({ id: PANE, title: 'Context' })
    await refresh($, true)

    return { text: 'Context panel opened.' }
  })

  // Live updates while a turn runs: each tool call means another reply came back.
  on('tool.call', async ($, e, next) => {
    const result = await next(e)
    if (e.agentId === undefined) void refresh($, false)

    return result
  }).catch(($, e, next) => next(e))

  on('turn.complete', async ($, e, next) => {
    const result = await next(e)
    if (e.agentId === undefined) await refresh($, true, true)

    return result
  })

  on('session.compact', async ($, e, next) => {
    const result = await next(e)
    if (e.trigger === 'precompute') return result
    const at = await $.clock.now()
    await update($, reading, prev =>
      prev === null ? prev : { ...prev, history: [], compactions: prev.compactions + 1, lastCompactAt: at },
    )
    await refresh($, true)

    return result
  }).catch(($, e, next) => next(e))

  // The sky behind the conversation. An installed copy is named
  // `context-dusk@<marketplace>`, a development copy plain `context-dusk`.
  on('ui.render', { component: 'Backdrop' }, async ($, e, next) => {
    if ((e.surface !== 'desktop' && e.surface !== 'mobile') || !isOurs(e.props.plugin)) return next(e)
    const { Svg } = $.ui.resolve(e)
    const r = await read($, reading)
    // Whole percents, so the sky redraws once per percent and no more.
    const fill = r === null ? 0 : Math.round(fillOf(r) * 100) / 100
    const mood = await moodNow($, setting)
    const stage = stageIn(fill, mood)

    return <Svg source={sceneSvg(fill, mood, panePx(paneCells))} alt={`${stage.name} sky: context ${Math.round(fill * 100)}% full`} isInteractive />
  })

  // The bar above the message box.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)
    const { Box, Text, Button, Svg } = $.ui.resolve(e)
    const r = await read($, reading)

    if (r === null) {
      return (
        <Box>
          <Text dimColor>Context: measuring after the first reply</Text>
        </Box>
      )
    }

    const fill = fillOf(r)
    const mood = await moodNow($, setting)
    const stage = stageIn(fill, mood)
    const left = turnsLeft(r)
    const isNarrow = (e.props.bodyColumns ?? 80) < 60

    return (
      <Box flexDirection="row" gap={1}>
        {e.surface === 'desktop' && Svg !== undefined ? (
          // A soft glow in the sky's sun colour behind the sun and the dots, so
          // the stage reads at a glance. A still gradient, drawn only when the bar is.
          <Box position="relative" flexDirection="row" gap={1} alignItems="center">
            <Box position="absolute" top={0} left={0}>
              <Svg source={barGlowSvg(fill, mood)} alt="" width={GLOW_W} height={22} />
            </Box>
            <Svg source={barSunSvg(fill, mood)} alt={`${stage.name} sun`} width={28} height={22} />
            <Text color={stage.color}>{dots(fill)}</Text>
          </Box>
        ) : (
          <>
            {e.surface !== 'terminal' && Svg !== undefined && (
              <Svg source={barSunSvg(fill, mood)} alt={`${stage.name} sun`} width={28} height={22} />
            )}
            <Text color={stage.color}>{dots(fill)}</Text>
          </>
        )}
        <Text tabular>
          {k(r.tokens)} / {k(compactPoint(r))} · {pct(r)}%
          {!isNarrow && left !== null ? ` · ~${left.turns} turns left` : ''}
          {!isNarrow ? ' · ' : ''}
        </Text>
        {!isNarrow && (
          <Text color={stage.color} weight={fill >= 0.8 ? 'semibold' : 'regular'}>
            {stage.name}
          </Text>
        )}
        {fill >= 0.8 && (
          <Button key="checkpoint" label="Checkpoint" variant="primary" onPress={() => checkpoint($, r, instructions)} />
        )}
        <Button key="details" label="Details" dimColor onPress={() => $.ui.open({ id: PANE, title: 'Context' })} />
      </Box>
    )
  })

  // The panel.
  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text, Button, Svg } = $.ui.resolve(e)
    // Tell the sky how wide the panel is, when that changed.
    const cells = e.surface === 'desktop' && e.props.placement === 'dock' ? e.props.bodyColumns : 0
    if (cells !== paneCells) {
      paneCells = cells
      $.ui.invalidate('ui.render')
    }
    const columns = e.props.bodyColumns ?? 40
    const isRich = e.surface !== 'terminal' && Svg !== undefined
    const r = await read($, reading)

    if (r === null) {
      return (
        <Box flexDirection="column">
          <Text dimColor>Waiting for the first reply to measure this session.</Text>
        </Box>
      )
    }

    const fill = fillOf(r)
    const mood = await moodNow($, setting)
    const stage = stageIn(fill, mood)

    const bar = (width: number) => {
      const c = barCells(r, width)
      const room = c.tick < 0 ? ['░'.repeat(c.room)] : ['░'.repeat(c.tick), '│', '░'.repeat(c.room - c.tick - 1)]

      return (
        <Text mono wrap="truncate">
          <Text color={stage.color}>{'█'.repeat(c.conv)}</Text>
          <Text color={OVERHEAD}>{'█'.repeat(c.over)}</Text>
          <Text dimColor>{room[0]}</Text>
          {room.length > 1 && <Text color={stage.color}>{room[1]}</Text>}
          {room.length > 1 && <Text dimColor>{room[2]}</Text>}
          <Text dimColor>{'▒'.repeat(c.buf)}</Text>
        </Text>
      )
    }

    const { conversation, overhead, parts } = split(r)
    // Under the figure in the ring: how long the room lasts, in turns once
    // there is a pace to go by, which reads faster than a token count.
    const turnsLine = (x: Reading) => {
      const t = turnsLeft(x)
      return t === null ? '' : `≈ ${t.turns} turn${t.turns === 1 ? '' : 's'} left`
    }
    const gauge = (isCompact: boolean, size: number) => (
      <Svg
        source={inMood(gaugeSvg({
          conversation: conversation / r.limit,
          overhead: overhead / r.limit,
          reserve: reserve(r) / r.limit,
          color: stage.color,
          figure: `${pct(r)}%`,
          note: 'of the way to auto-compact',
          left: turnsLine(r),
          tickAt: (0.8 * compactPoint(r)) / r.limit,
          size,
          isCompact,
        }), mood, fill, true)}
        alt={`Context ${pct(r)}% full, ${kk(roomLeft(r))} left before auto-compact. ${stage.name}: ${stage.status}.`}
      />
    )

    if (e.props.placement === 'widget' && isRich) {
      return (
        <Box flexDirection="column" alignItems="center">
          {gauge(true, 96)}
        </Box>
      )
    }

    if (e.props.placement === 'widget') {
      return (
        <Box flexDirection="column">
          <Text weight="semibold" color={stage.color} tabular>
            {pct(r)}% · {stage.name}
          </Text>
          {bar(Math.min(columns - 2, 24))}
        </Box>
      )
    }

    const left = turnsLeft(r)
    const deltas = growth(r.history)
    const sinceCompact = r.lastCompactAt === undefined ? undefined : (await $.clock.now()) - r.lastCompactAt

    if (isRich) {
      // Designed to be read top-down in three glances: the ring and the stage
      // say where you are and what to do; a short legend says what fills it;
      // the pace chart says how fast. Everything else waits behind Details,
      // and the ring, not a table, carries the proportions.
      const isAction = fill >= 0.8
      const isOpen = await read($, showOverhead)
      // The biggest sources of the conversation. Claude Code estimates these
      // from each message's raw text, so a read image or PDF counts by its
      // encoded data and the parts can add up to more than the conversation
      // (959K of file reads in a 303K conversation, 7 Dec 2026). Only the
      // conversation's own figure is measured, so the parts are scaled to fit
      // inside it and marked as rough.
      const sourced = (r.sources ?? []).reduce((a, c) => a + c.tokens, 0)
      const scale = sourced > conversation && sourced > 0 ? conversation / sourced : 1
      const growing = (r.sources ?? [])
        .map(c => ({ name: c.name, tokens: c.tokens * scale }))
        .filter(c => c.tokens >= 1_000)
        .slice(0, 3)
      const width = Math.max(160, Math.min(300, columns * 7))

      // One legend row: the ring's mark and colour, a name, the size.
      const line = (glyph: string, color: string, label: string, tokens: number, isStrong = false) => (
        <Box flexDirection="row" justifyContent="space-between">
          <Text>
            <Text color={color}>{glyph}</Text> <Text weight={isStrong ? 'semibold' : 'regular'}>{label}</Text>
          </Text>
          <Text tabular weight={isStrong ? 'semibold' : 'regular'}>
            {kk(tokens)}
          </Text>
        </Box>
      )
      // A quieter row under a legend row, shown with Details.
      const subline = (label: string, tokens: number, isRough = false) => (
        <Box flexDirection="row" justifyContent="space-between" paddingLeft={2}>
          <Text size="footnote" dimColor>
            {label}
          </Text>
          <Text size="footnote" tabular dimColor>
            {isRough ? `≈ ${kk(tokens)}` : kk(tokens)}
          </Text>
        </Box>
      )
      const rule = (opacity = 0.28) => (
        <Svg
          source={`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1" width="1000" height="1" preserveAspectRatio="none"><rect width="1000" height="1" fill="#8a919c" fill-opacity="${opacity}"/></svg>`}
          alt=""
          height={1}
        />
      )
      const heading = (text: string, aside?: unknown) => (
        <Box flexDirection="row" justifyContent="space-between" alignItems="center">
          <Text size="caption" weight="semibold" dimColor>
            {text.toUpperCase()}
          </Text>
          {aside}
        </Box>
      )

      return (
        <Box flexDirection="column" justifyContent="space-between" height="100%" paddingX={1} gap={3}>
          <Box flexDirection="column" gap={3}>
            {/* 1. Where you are, and what to do about it. */}
            <Box flexDirection="column" alignItems="center" gap={1}>
              {gauge(false, Math.max(200, Math.min(300, columns * 7)))}
              <Box borderStyle="round" borderColor={stage.color} paddingX={1}>
                <Text color={stage.color} weight="semibold">
                  {stage.name} · {stage.status}
                </Text>
              </Box>
              {stage.hint !== '' && (
                <Text color={stage.color} weight={isAction ? 'semibold' : 'regular'}>
                  {stage.hint}
                </Text>
              )}
            </Box>

            {/* 2. What fills it. The three rows add up to the compaction point,
                so used, left and where it compacts read as one sum. Details opens
                the parts and the reserve that takes it to the full window. */}
            <Box flexDirection="column" gap={1}>
              {rule()}
              {heading(
                "What's in it",
                <Button
                  key="overhead"
                  label={isOpen ? 'Fewer details' : 'Details'}
                  dimColor
                  onPress={() => update($, showOverhead, v => !v)}
                />,
              )}
              <Box flexDirection="column" gap={isOpen ? 1 : 0}>
                <Box flexDirection="column">
                  {line('●', stage.color, 'Conversation', conversation, true)}
                  {isOpen && growing.map(c => subline(c.name, c.tokens, scale < 1))}
                  {isOpen && scale < 1 && (
                    <Box paddingLeft={2}>
                      <Text size="caption" dimColor>
                        Rough: read images and PDFs count high.
                      </Text>
                    </Box>
                  )}
                </Box>
                {parts.length > 0 && (
                  <Box flexDirection="column">
                    {line('●', OVERHEAD, 'Overhead', overhead)}
                    {isOpen && parts.map(c => subline(c.name, c.tokens))}
                  </Box>
                )}
                {line('○', stage.color, 'Room left', roomLeft(r))}
              </Box>
              {rule(0.5)}
              <Box flexDirection="row" justifyContent="space-between">
                <Text weight="semibold">Compacts at</Text>
                <Text tabular weight="semibold">
                  {kk(compactPoint(r))}
                </Text>
              </Box>
              {isOpen && (
                <Box flexDirection="column">
                  {line('▨', RESERVE, 'Kept back for compacting', reserve(r))}
                  <Box flexDirection="row" justifyContent="space-between">
                    <Text dimColor>Whole window</Text>
                    <Text tabular dimColor>
                      {kk(r.limit)}
                    </Text>
                  </Box>
                </Box>
              )}
            </Box>

            {/* 3. How fast it fills, and when it last compacted. */}
            {(deltas.length > 1 || sinceCompact !== undefined) && (
              <Box flexDirection="column" gap={1}>
                {rule()}
                {heading('Pace')}
                {deltas.length > 1 && (
                  <Box flexDirection="column">
                    <Svg
                      source={inMood(paceSvg(deltas.slice(-12), stage.color, width), mood, fill, true)}
                      alt={`Growth over the last ${Math.min(12, deltas.length)} turns`}
                    />
                    <Text size="caption" dimColor>
                      Tokens each turn added, newest in colour
                      {left !== null ? `. A busy turn adds about ${kk(left.perTurn)}.` : ''}
                    </Text>
                  </Box>
                )}
                {sinceCompact !== undefined && (
                  <Text size="caption" dimColor>
                    {`Compacted ${ago(sinceCompact)}, ${r.compactions} this session`}
                    {deltas.length > 1 ? '' : '. The chart starts again after two turns.'}
                  </Text>
                )}
              </Box>
            )}
          </Box>

          {/* The one action, set apart from the two quiet controls. */}
          <Box flexDirection="column" gap={1}>
            <Box flexDirection="row" justifyContent="space-between" alignItems="center">
              <Button
                key="checkpoint"
                label="Checkpoint"
                variant={isAction ? 'primary' : 'secondary'}
                onPress={() => checkpoint($, r, instructions)}
              />
              <Box flexDirection="row" gap={1}>
                <Button key="refresh" label="↻" dimColor onPress={() => refresh($, true)} />
                <Button
                  key="mood"
                  label={mood === 'calm' ? 'Vivid sky' : 'Calm sky'}
                  dimColor
                  onPress={() => setMood($, mood === 'calm' ? 'vivid' : 'calm', setting)}
                />
              </Box>
            </Box>
          </Box>
        </Box>
      )
    }

    const row = (dot: string, label: string, note: string, tokens: number) => (
      <Box flexDirection="row" justifyContent="space-between">
        <Text>
          <Text color={dot}>●</Text> {label} <Text dimColor>{note}</Text>
        </Text>
        <Text tabular>
          {kk(tokens)}
          <Text dimColor> · {share(tokens, r)}</Text>
        </Text>
      </Box>
    )

    return (
      <Box flexDirection="column" gap={1}>
        <Box flexDirection="column">
          <Box flexDirection="row" justifyContent="space-between" alignItems="flex-end">
            <Text size="title" weight="bold" color={stage.color} tabular>
              {pct(r)}%
            </Text>
            <Text weight="semibold" color={stage.color}>
              {stage.name} · {stage.mood}
            </Text>
          </Box>
          <Text tabular>
            {kk(r.tokens)} of {kk(compactPoint(r))} · <Text weight="semibold">{kk(roomLeft(r))}</Text> before auto-compact
          </Text>
          {stage.hint !== '' && <Text color={stage.color}>{stage.hint}</Text>}
        </Box>

        <Box flexDirection="column">
          {bar(columns - 4)}
          <Text size="caption" dimColor>
            <Text color={stage.color}>●</Text> conversation  <Text color={OVERHEAD}>●</Text> overhead  ░ room  │ 80%  ▒ reserve
          </Text>
        </Box>

        <Box flexDirection="column">
          {row(stage.color, 'Conversation', 'grows', conversation)}
          {parts.length > 0 && row(OVERHEAD, 'Overhead', 'fixed', overhead)}
          {parts.length > 0 && (
            <Text size="caption" dimColor>
              {parts.map(c => `${c.name} ${kk(c.tokens)}`).join(' · ')}. A new session starts with this much.
            </Text>
          )}
        </Box>

        <Box flexDirection="column">
          <Text>
            {left === null
              ? 'Turns left: estimating after a few more turns'
              : `About ${left.turns} turns left at ~${kk(left.perTurn)} per turn`}
          </Text>
          {deltas.length > 1 && (
            <Text dimColor>
              Growth per turn <Text mono>{sparkline(deltas.slice(-12))}</Text>
            </Text>
          )}
          {sinceCompact !== undefined && (
            <Text dimColor>{`Compacted ${ago(sinceCompact)} (${r.compactions} this session)`}</Text>
          )}
        </Box>

        <Box flexDirection="row" gap={1}>
          <Button
            key="checkpoint"
            label="Checkpoint"
            variant={fill >= 0.8 ? 'primary' : 'secondary'}
            onPress={() => checkpoint($, r, instructions)}
          />
          <Button key="refresh" label="↻" dimColor onPress={() => refresh($, true)} />
          <Button
            key="mood"
            label={mood === 'calm' ? 'Vivid sky' : 'Calm sky'}
            dimColor
            onPress={() => setMood($, mood === 'calm' ? 'vivid' : 'calm', setting)}
          />
        </Box>
      </Box>
    )
  })
}

const moodNow = async ($: EngineInterface, setting: Mood): Promise<Mood> => (await read($, moodPick)) ?? setting

const setMood = async ($: EngineInterface, mood: Mood, setting: Mood) => {
  await update($, moodPick, () => mood)
  await $.store.set(MOOD_KEY, { mood, setting } satisfies SavedMood)
}

// Picks up the saved pick at the start of a session (and on a reload, which a
// change to the setting causes): kept while the setting is the one it was made
// under, dropped once the setting has changed since.
const loadMood = async ($: EngineInterface, setting: Mood) => {
  const saved = (await $.store.get(MOOD_KEY)) as Partial<SavedMood> | undefined
  if (saved !== undefined && isMood(saved.mood) && saved.setting === setting) {
    await update($, moodPick, () => saved.mood as Mood)
  } else {
    if (saved !== undefined) await $.store.delete(MOOD_KEY)
    await update($, moodPick, () => null)
  }
}

const checkpoint = async ($: EngineInterface, r: Reading, instructions: string) => {
  await $.prompt.submit({ text: checkpointText(r, instructions), consent: 'Pressed Checkpoint in the context panel' })
}
