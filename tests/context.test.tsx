import { expect, test } from 'claude-code/testing'

import { barCells, sourcesOf, split, toolLabel, turnsLeft } from '../hooks/register'
import { BEAT, BREATH, sceneSvg } from '../hooks/scene'

const usageAt = (tokens: number, size = 400_000, at = 387_000) => ({
  value: {
    startedAt: 0,
    rateLimits: [],
    context: {
      tokens,
      window: 1_000_000,
      percent: Math.round(tokens / 10_000),
      breakdown: {
        categories: [
          { id: 'messages', name: 'Messages', tokens: tokens - 30_000, color: 'text', isDeferred: false, kind: 'used' },
          { id: 'system_prompt', name: 'System prompt', tokens: 30_000, color: 'text', isDeferred: false, kind: 'used' },
          { id: 'free_space', name: 'Free space', tokens: at - tokens, color: 'text', isDeferred: false, kind: 'free' },
          { id: 'autocompact_buffer', name: 'Autocompact buffer', tokens: size - at, color: 'text', isDeferred: false, kind: 'buffer' },
        ],
        totalTokens: tokens,
        maxTokens: size,
        rawMaxTokens: size,
        autocompactSource: 'settings',
        percentage: Math.round((tokens / size) * 100),
        gridRows: [],
        model: 'Opus 5.5',
        memoryFiles: [],
        mcpTools: [],
        agents: [],
        autoCompactThreshold: at,
        messageBreakdown: {
          toolCallTokens: 0,
          toolResultTokens: 0,
          attachmentTokens: 0,
          assistantMessageTokens: 500,
          userMessageTokens: 60_000,
          redirectedContextTokens: 0,
          unattributedTokens: 0,
          toolCallsByType: [
            { name: 'Read', callTokens: 1_000, resultTokens: 120_000 },
            { name: 'Edit', callTokens: 4_000, resultTokens: 1_000 },
            { name: 'Write', callTokens: 4_000, resultTokens: 1_000 },
            { name: 'Grep', callTokens: 500, resultTokens: 28_500 },
            { name: 'mcp__Claude_Browser__computer', callTokens: 1_000, resultTokens: 39_000 },
          ],
          attachmentsByType: [],
        },
        isAutoCompactEnabled: true,
        apiUsage: null,
      },
    },
  },
})

const BAND = {
  plugin: 'context-dusk',
  component: 'AbovePrompt',
  requestId: 'band',
  props: { hasSurvey: false, bodyColumns: 120 },
} as const

const PANE = {
  plugin: 'context-dusk',
  component: 'Pane',
  requestId: 'context-dusk',
  props: {
    title: 'Context',
    isFocused: false,
    bodyColumns: 50,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 40 },
    view: {},
  },
} as const

const engine = (on: any, tokens: { now: number; size?: number; at?: number }, toasts: string[]) => {
  on('session.usage', () => usageAt(tokens.now, tokens.size, tokens.at))
  on('clock.now', () => ({ value: 120_000 }))
  on('theme.set', () => ({ value: { isDrawn: true } }))
  on('command.register', () => ({ value: { command: 'context-dusk' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.toast', (_: unknown, e: { text: string }) => {
    toasts.push(e.text)
    return { value: undefined }
  })
  on('session.start', (_: unknown, e: { cwd: string }) => ({ cwd: e.cwd }))
  on('turn.complete', () => ({ text: '' }))
}

test('calm at 120K: the bar shows tokens and percent, no checkpoint', async ($, on) => {
  const tokens = { now: 120_000 }
  const toasts: string[] = []
  engine(on, tokens, toasts)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: /120K \/ 387K/ }))?.text).toContain('31%')
  expect((await ui.find({ type: 'Text', text: /Morning/ }))?.text).toBe('Morning')
  expect(await ui.find({ type: 'Button', key: 'checkpoint' })).toBeUndefined()
  expect(toasts.length).toBe(0)
  await ui.unmount()
})

test('crossing 80% warns once, turns to sunset and offers the checkpoint', async ($, on) => {
  const tokens = { now: 300_000 }
  const toasts: string[] = []
  engine(on, tokens, toasts)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  for (const t of [310_000, 322_000, 330_000]) {
    tokens.now = t
    await $.turn.complete({ answer: '', durationMs: 1, isAborted: false, turnId: String(t), reason: 'answer' })
  }

  expect(toasts.length).toBe(1)
  expect(toasts[0]).toContain('Sunset')

  const band = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await band.find({ type: 'Text', text: /Sunset/ }))?.text).toBe('Sunset')
  expect(await band.find({ type: 'Button', key: 'checkpoint' })).toBeDefined()
  expect((await band.find({ type: 'Text', text: /turns left/ }))?.text).toContain('~4 turns left')
  await band.unmount()

  const pane = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const gauge = await pane.find({ type: 'Svg' })
  expect(String((gauge?.props as { alt: string }).alt)).toContain('85% full, 57K left before auto-compact')
  expect((await pane.find({ type: 'Text', text: /^Sunset · / }))?.text).toBe('Sunset · time to checkpoint')
  expect((await pane.find({ type: 'Text', text: /^Biggest:/ }))?.text).toBe('Biggest: File reads 121K · Your messages 60K · Browser 40K')
  expect((await pane.find({ type: 'Button', key: 'overhead' }))?.props).toMatchObject({ label: "Show what's in it" })
  expect((await pane.find({ type: 'Text', text: /^Total size/ }))?.text).toBe('Total size compacts at 387K')
  expect(await pane.find({ type: 'Text', text: /^400K$/ })).toBeDefined()
  expect((await pane.find({ type: 'Text', text: /No compaction seen/ }))?.text).toBe('No compaction seen this session')
  await pane.unmount()

  const text = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect((await text.find({ type: 'Text', text: /^85%$/ }))?.text).toBe('85%')
  expect((await text.find({ type: 'Text', text: /before auto-compact/ }))?.text).toContain('57K before auto-compact')
  expect((await text.find({ type: 'Text', text: /No compaction seen/ }))?.text).toContain('auto at 387K')
  await text.unmount()

  tokens.now = 365_000
  await $.turn.complete({ answer: '', durationMs: 1, isAborted: false, turnId: 'x', reason: 'answer' })
  expect(toasts.length).toBe(2)
  expect(toasts[1]).toContain('Dusk')
})

test('stages follow whatever auto-compact setting the engine reports, live', async ($, on) => {
  // 500K setting: auto-compact fires at 467K.
  const tokens = { now: 300_000, size: 500_000, at: 467_000 }
  const toasts: string[] = []
  engine(on, tokens, toasts)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  // 380K is 76% of the window but 81% of the way to auto-compact: Sunset.
  tokens.now = 380_000
  await $.turn.complete({ answer: '', durationMs: 1, isAborted: false, turnId: 'a', reason: 'answer' })
  expect(toasts.length).toBe(1)
  expect(toasts[0]).toContain('81% of the way to auto-compact (380K of 467K)')

  // 425K: 91%, Dusk, while the old window-based count said 85%.
  tokens.now = 425_000
  await $.turn.complete({ answer: '', durationMs: 1, isAborted: false, turnId: 'b', reason: 'answer' })
  expect(toasts[1]).toContain('Dusk')

  // Switched to 1M mid-session: the same 425K is calm again, and the bar says so.
  tokens.size = 1_000_000
  tokens.at = 967_000
  await $.turn.complete({ answer: '', durationMs: 1, isAborted: false, turnId: 'c', reason: 'answer' })
  const band = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await band.find({ type: 'Text', text: /425K \/ 967K/ }))?.text).toContain('44%')
  expect(await band.find({ type: 'Button', key: 'checkpoint' })).toBeUndefined()
  await band.unmount()
  expect(toasts.length).toBe(2)
})

const backdrop = (owner: string) =>
  ({
    plugin: 'context-dusk',
    component: 'Backdrop',
    requestId: 'backdrop',
    surface: 'desktop',
    props: { scene: 'dusk', plugin: owner, glass: { blur: 22, opacity: 0.42 } },
  }) as const

test('the sky draws when installed from a marketplace, and leaves other mods alone', async ($, on) => {
  engine(on, { now: 120_000 }, [])
  // Stands for the app beneath the mods: a backdrop nobody draws stays empty.
  on('ui.render', ($: any, e: any) => {
    const { Box } = $.ui.resolve(e)

    return <Box />
  })
  on('ui.log', () => ({ value: undefined }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  for (const owner of ['context-dusk', 'context-dusk@local-mods']) {
    const sky = await $.ui.mount(backdrop(owner))
    expect(await sky.find({ type: 'Svg' })).toBeDefined()
    await sky.unmount()
  }

  const other = await $.ui.mount(backdrop('another-mod'))
  expect(await other.find({ type: 'Svg' })).toBeUndefined()
  await other.unmount()
})

test('the sky draws at every stage and stays within the size limit', async () => {
  for (const fill of [0, 0.3, 0.5, 0.7, 0.8, 0.85, 0.9, 0.97, 1.05]) {
    const svg = sceneSvg(fill)
    expect(svg.startsWith('<svg')).toBe(true)
    expect(svg.length < 40_000).toBe(true)
    expect(svg.includes('<image')).toBe(false)
    // No filters: each one is worked out again whenever something near it moves.
    expect(/<filter|filter=/.test(svg) ? `filter at ${fill}` : 'ok').toBe('ok')
  }
  // Every percent, so no single step of the sky draws broken.
  for (let i = 0; i <= 110; i++) {
    const svg = sceneSvg(i / 100)
    expect(/NaN|undefined|Infinity/.test(svg) ? `broken at ${i}%` : 'ok').toBe('ok')
    expect(svg.length < 40_000).toBe(true)
  }
  expect(sceneSvg(0.95).includes('class="alarm"')).toBe(true)
  // The breath picks up where the clock says it is, and stops for reduced motion.
  expect(sceneSvg(0.3, 0) === sceneSvg(0.3, 93_000)).toBe(false)
  expect(sceneSvg(0.3).includes('prefers-reduced-motion')).toBe(true)
  expect(sceneSvg(0.4).includes('class="star')).toBe(false)
})

test('the sky moves on one slow breath, at most twice a second, and nothing crosses it', async () => {
  expect(BEAT <= 2).toBe(true)
  const onBeat = (sec: number) => Math.abs(sec * BEAT - Math.round(sec * BEAT)) < 1e-6
  for (const fill of [0.3, 0.85, 0.95]) {
    for (const now of [0, 12_345, 987_654]) {
      const svg = sceneSvg(fill, now)
      const times = [
        ...[...svg.matchAll(/animation-(?:duration|delay):\s*-?([\d.]+)s/g)].map(m => +m[1]),
        ...[...svg.matchAll(/animation: \w+ ([\d.]+)s/g)].map(m => +m[1]),
      ]
      expect(times.length > 5).toBe(true)
      const off = times.filter(sec => !onBeat(sec))
      expect(off.length ? `off the beat at ${fill}: ${off.join(', ')}` : 'ok').toBe('ok')
      // Every stepped part changes on whole ticks, never faster than the beat.
      for (const m of svg.matchAll(/animation-duration:([\d.]+)s;[^"]*?steps\((\d+)\)/g)) {
        const step = +m[1] / +m[2]
        expect(onBeat(step) && step >= 1 / BEAT ? 'ok' : `step of ${step}s`).toBe('ok')
      }
      for (const m of svg.matchAll(/animation: \w+ ([\d.]+)s infinite steps\((\d+)\)/g)) {
        const step = +m[1] / 2 / +m[2]
        expect(step >= 1 / BEAT ? 'ok' : `step of ${step}s`).toBe('ok')
      }
    }
  }
  // The glow breathes on the breath; the clouds, rays and shooting star stay still or are gone.
  expect(sceneSvg(0.3).includes(`breathe ${BREATH}s`)).toBe(true)
  expect(sceneSvg(0.3).includes('class="sway"')).toBe(true)
  for (const fill of [0, 0.3, 0.6, 0.85, 0.97]) {
    const svg = sceneSvg(fill)
    expect(/translateX|class="cross|meteor|class="rays?\b|bird|flap|class="bob"/.test(svg) ? `moving at ${fill}` : 'ok').toBe('ok')
    // Nothing runs smoothly: every animation steps on the beat.
    expect(/\b(ease|ease-in|ease-out|linear)\b infinite|infinite (ease|linear)/.test(svg)).toBe(false)
  }
})

test('the bar splits conversation from overhead and fits its width', async () => {
  const r = {
    tokens: 113_800,
    limit: 400_000,
    compactAt: 367_000,
    history: [100_000, 101_000, 102_000, 112_000],
    categories: [
      { id: 'messages', name: 'Messages', tokens: 42_700 },
      { id: 'mcp_tools', name: 'MCP tools', tokens: 24_500 },
      { id: 'system_tools', name: 'System tools', tokens: 46_600 },
    ],
    compactions: 1,
    buffer: 33_000,
  }
  expect(split(r).conversation).toBe(42_700)
  expect(split(r).overhead).toBe(71_100)
  for (const w of [12, 24, 36, 40, 90]) {
    const c = barCells(r, w)
    expect(c.conv + c.over + c.room + c.buf).toBe(Math.max(12, Math.min(40, w)))
    expect(c.tick >= 0).toBe(true)
  }
  // Leans on the busier turn: 10K a turn, not the 4K average.
  expect(turnsLeft(r)?.perTurn).toBe(10_000)
  expect(turnsLeft({ ...r, history: [100_000, 101_000] })).toBe(null)
})

test('names what grows the conversation in plain words', async () => {
  expect(toolLabel('Read')).toBe('File reads')
  expect(toolLabel('mcp__ccd_session__mark_chapter')).toBe('App controls')
  expect(toolLabel('mcp__5fc76465-f105-4935-970c-5453d107b2cf__query')).toBe('Connectors')
  expect(toolLabel('mcp__plugin-authoring__scan_secrets')).toBe('authoring')
  const s = sourcesOf({
    toolCallsByType: [
      { name: 'Edit', callTokens: 3_000, resultTokens: 500 },
      { name: 'Write', callTokens: 2_000, resultTokens: 500 },
      { name: 'Bash', callTokens: 100, resultTokens: 900 },
    ],
    attachmentsByType: [{ name: 'Images', tokens: 9_000 }],
    userMessageTokens: 2_000,
    assistantMessageTokens: 0,
  })
  expect(s.map(c => `${c.name} ${c.tokens}`).join(', ')).toBe('Images 9000, File edits 6000, Your messages 2000, Commands 1000')
})

const pressCheckpoint = async ($: any, on: any) => {
  const sent: string[] = []
  engine(on, { now: 120_000 }, [])
  on('prompt.submit', (_: unknown, e: { text: string }) => {
    sent.push(e.text)
    return { text: e.text }
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const pane = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await pane.press({ key: 'checkpoint' })
  await pane.unmount()

  return sent
}

test('Checkpoint follows the project instructions when none are set', async ($, on) => {
  const sent = await pressCheckpoint($, on)
  expect(sent.length).toBe(1)
  expect(sent[0]).toContain("Follow this project's own instructions (CLAUDE.md, AGENTS.md or similar)")
})

test('Checkpoint uses the instructions set for the mod', { options: { checkpointInstructions: 'Put decisions in NOTES.md.' } }, async ($, on) => {
  const sent = await pressCheckpoint($, on)
  expect(sent[0]).toContain("isn't written down yet. Put decisions in NOTES.md. Then tell me")
  expect(sent[0].includes('AGENTS.md')).toBe(false)
})
