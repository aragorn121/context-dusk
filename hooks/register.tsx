import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Category, Reading } from '../types'
import { sceneSvg } from './scene'

const PLUGIN = 'context-dusk'
const PANE = 'context-dusk'
const SCENE = 'dusk'
// Lighter frosting than the app's default (0.6), so the sky reads bright and
// clear behind the panels; the blur keeps the words readable over it.
const GLASS = { blur: 22, opacity: 0.42 }
const FALLBACK_LIMIT = 400_000

// Change the tag when Reading's fields change: it declines what an earlier
// version stored, which outlives a reload.
const reading = atom({ plugin: 'context-dusk', key: 'reading' } as const, null, { shape: 'reading-1' })
const warned = atom({ plugin: 'context-dusk', key: 'warned' } as const, 0)

type Stage = { name: string; mood: string; color: string; hint: string }

const STAGES: Stage[] = [
  { name: 'Morning', mood: 'calm', color: '#5f8fb8', hint: 'Plenty of room. Carry on.' },
  { name: 'Afternoon', mood: 'building', color: '#c9962e', hint: 'Over half full. Keep decisions written back as you go.' },
  { name: 'Sunset', mood: 'warning', color: '#e07b39', hint: 'Time to checkpoint: write back, then end or compact.' },
  { name: 'Dusk', mood: 'urgent', color: '#d0463b', hint: 'Auto-compact is close. Checkpoint now.' },
]

export const stageOf = (fill: number): Stage =>
  fill >= 0.9 ? STAGES[3] : fill >= 0.8 ? STAGES[2] : fill >= 0.5 ? STAGES[1] : STAGES[0]

export const isOurs = (plugin: string) => plugin === PLUGIN || plugin.startsWith(`${PLUGIN}@`)

const k = (t: number) => `${Math.round(t / 1000)}K`
const pct = (r: Reading) => Math.round((r.tokens / r.limit) * 100)
const fillOf = (r: Reading | null) => (r === null ? 0 : r.tokens / r.limit)

const growth = (history: number[]) => {
  const deltas: number[] = []
  for (let i = 1; i < history.length; i++) {
    const d = history[i] - history[i - 1]
    if (d > 0) deltas.push(d)
  }

  return deltas
}

export const turnsLeft = (r: Reading): { turns: number; perTurn: number } | null => {
  const recent = growth(r.history).slice(-5)
  if (recent.length === 0) return null
  const perTurn = recent.reduce((a, b) => a + b, 0) / recent.length
  const room = Math.max(0, (r.compactAt ?? r.limit) - r.tokens)

  return { turns: Math.max(0, Math.floor(room / perTurn)), perTurn }
}

const dots = (fill: number, count = 10) => {
  const on = Math.min(count, Math.round(Math.max(0, fill) * count))

  return '●'.repeat(on) + '○'.repeat(count - on)
}

// A text gauge with a tick at 80%: filled, empty, and the warning mark.
const meter = (fill: number, width: number) => {
  const w = Math.max(10, Math.min(48, width))
  const on = Math.min(w, Math.round(Math.max(0, fill) * w))
  const mark = Math.round(0.8 * w)
  let out = ''
  for (let i = 0; i < w; i++) out += i === mark && i >= on ? '┃' : i < on ? '█' : '░'

  return out
}

const SPARK = '▁▂▃▄▅▆▇█'
const sparkline = (values: number[]) => {
  if (values.length === 0) return ''
  const top = Math.max(...values)

  return values.map(v => SPARK[Math.min(7, Math.floor((v / top) * 7.999))]).join('')
}

const CHECKPOINT = (r: Reading) =>
  `Checkpoint: this session's context is at ${pct(r)}% (${k(r.tokens)} of ${k(r.limit)}). ` +
  `Following this workspace's write-back rules, save anything from this session that isn't in the folder yet: ` +
  `decisions, state changes, next actions and waiting conditions go into the relevant project's WORKFLOW.md and CONTEXT.md, ` +
  `and anything else into the right place under memory/. Then tell me in a few lines what you saved and whether anything ` +
  `still lives only in this conversation, so I can choose to end the session or compact.`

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
          .map(c => ({ name: c.name, tokens: c.tokens }))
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
      ? `Dusk: context at ${p}% (${k(r.tokens)} of ${k(r.limit)}). Auto-compact is close. Checkpoint now.`
      : `Sunset: context at ${p}% (${k(r.tokens)} of ${k(r.limit)}). Good moment to checkpoint, then end or compact.`
  $.ui.toast(text, { timeoutMs: 15000 })
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const started = await next(e)
    try {
      const set = await $.theme.set({ backdrop: { scene: SCENE, glass: GLASS } })
      if (!set.isDrawn) $.ui.log(`context-dusk: no sky here (${set.reason})`)
    } catch (error) {
      $.ui.log(`context-dusk: ${String(error)}`)
    }
    await $.command.register({ name: 'context-dusk', description: 'Open the context panel' })
    void $.ui.open({ id: PANE, title: 'Context' })
    await refresh($, true)

    return started
  })

  on('command.run', { command: 'context-dusk' }, async $ => {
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
    await update($, reading, prev => (prev === null ? prev : { ...prev, history: [], compactions: prev.compactions + 1 }))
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
    const stage = stageOf(fill)

    return <Svg source={sceneSvg(fill)} alt={`${stage.name} sky: context ${Math.round(fill * 100)}% full`} isInteractive />
  })

  // The bar above the message box.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)
    const { Box, Text, Button } = $.ui.resolve(e)
    const r = await read($, reading)

    if (r === null) {
      return (
        <Box>
          <Text dimColor>Context: measuring after the first reply</Text>
        </Box>
      )
    }

    const fill = fillOf(r)
    const stage = stageOf(fill)
    const left = turnsLeft(r)
    const isNarrow = (e.props.bodyColumns ?? 80) < 60

    return (
      <Box flexDirection="row" gap={1}>
        <Text color={stage.color}>{dots(fill)}</Text>
        <Text tabular>
          {k(r.tokens)} / {k(r.limit)} · {pct(r)}%
          {!isNarrow && left !== null ? ` · ~${left.turns} turns left` : ''}
          {!isNarrow ? ' · ' : ''}
        </Text>
        {!isNarrow && (
          <Text color={stage.color} weight={fill >= 0.8 ? 'semibold' : 'regular'}>
            {stage.name}
          </Text>
        )}
        {fill >= 0.8 && (
          <Button key="checkpoint" label="Checkpoint" variant="primary" onPress={() => checkpoint($, r)} />
        )}
        <Button key="details" label="Details" dimColor onPress={() => $.ui.open({ id: PANE, title: 'Context' })} />
      </Box>
    )
  })

  // The panel.
  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text, Button } = $.ui.resolve(e)
    const width = (e.props.bodyColumns ?? 40) - 2
    const r = await read($, reading)

    if (r === null) {
      return (
        <Box flexDirection="column">
          <Text dimColor>Waiting for the first reply to measure this session.</Text>
        </Box>
      )
    }

    const fill = fillOf(r)
    const stage = stageOf(fill)
    const left = turnsLeft(r)

    if (e.props.placement === 'widget') {
      return (
        <Box flexDirection="column">
          <Text weight="semibold" color={stage.color} tabular>
            {pct(r)}% · {stage.name}
          </Text>
          <Text color={stage.color}>{meter(fill, Math.min(width, 24))}</Text>
        </Box>
      )
    }

    const deltas = growth(r.history)
    const top = r.categories.slice(0, 6)

    return (
      <Box flexDirection="column" gap={1}>
        <Box flexDirection="column">
          <Text size="title" weight="bold" color={stage.color} tabular>
            {pct(r)}%
          </Text>
          <Text tabular>
            {r.tokens.toLocaleString('en-GB')} of {r.limit.toLocaleString('en-GB')} tokens
          </Text>
        </Box>

        <Box flexDirection="column">
          <Text color={stage.color}>{meter(fill, width)}</Text>
          <Text dimColor>The ┃ mark is 80%, where the warning starts.</Text>
        </Box>

        <Box flexDirection="column">
          <Text weight="semibold" color={stage.color}>
            {stage.name} · {stage.mood}
          </Text>
          <Text dimColor>{stage.hint}</Text>
        </Box>

        <Box flexDirection="column">
          <Text>
            {left === null
              ? 'Turns left: needs a couple more turns to estimate'
              : `About ${left.turns} turns left at ~${k(left.perTurn)} per turn`}
          </Text>
          {deltas.length > 1 && (
            <Text dimColor>
              Growth per turn: <Text mono>{sparkline(deltas.slice(-12))}</Text>
            </Text>
          )}
          {r.compactAt !== undefined && <Text dimColor>Auto-compacts at about {k(r.compactAt)}</Text>}
          <Text dimColor>Compactions this session: {r.compactions}</Text>
        </Box>

        {top.length > 0 && (
          <Box flexDirection="column">
            <Text weight="semibold">What's using the space</Text>
            {top.map(c => (
              <Text tabular>
                {k(c.tokens).padStart(5)} {c.name}
              </Text>
            ))}
          </Box>
        )}

        <Box flexDirection="row" gap={1}>
          <Button
            key="checkpoint"
            label="Checkpoint"
            variant={fill >= 0.8 ? 'primary' : 'secondary'}
            onPress={() => checkpoint($, r)}
          />
          <Button key="refresh" label="Refresh" dimColor onPress={() => refresh($, true)} />
        </Box>
      </Box>
    )
  })
}

const checkpoint = async ($: EngineInterface, r: Reading) => {
  await $.prompt.submit({ text: CHECKPOINT(r), consent: 'Pressed Checkpoint in the context panel' })
}
