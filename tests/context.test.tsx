import { expect, test } from 'claude-code/testing'

import { barCells, panePx, sourcesOf, split, toolLabel, turnsLeft } from '../hooks/register'
import { gaugeSvg } from '../hooks/gauge'
import { barGlowSvg, barSunSvg, frameAt, pastel, sceneSvg } from '../hooks/scene'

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
  // The ring says how long the room lasts, in turns.
  expect(String((gauge?.props as { source: string }).source)).toContain('≈ 4 turns left')
  // A short legend by default; the parts and the total wait behind Details.
  expect((await pane.find({ type: 'Button', key: 'overhead' }))?.props).toMatchObject({ label: 'Details' })
  // Used, left and the compaction point read as one sum, always shown.
  expect(await pane.find({ type: 'Text', text: /^Compacts at$/ })).toBeDefined()
  expect(await pane.find({ type: 'Text', text: /^387K$/ })).toBeDefined()
  expect(await pane.find({ type: 'Text', text: /^Whole window$/ })).toBeUndefined()
  expect(await pane.find({ type: 'Text', text: /^File reads$/ })).toBeUndefined()
  expect(await pane.find({ type: 'Text', text: /No compaction seen/ })).toBeUndefined()
  await pane.press({ key: 'overhead' })
  expect((await pane.find({ type: 'Button', key: 'overhead' }))?.props).toMatchObject({ label: 'Fewer details' })
  expect(await pane.find({ type: 'Text', text: /^File reads$/ })).toBeDefined()
  expect(await pane.find({ type: 'Text', text: /^Whole window$/ })).toBeDefined()
  expect(await pane.find({ type: 'Text', text: /^400K$/ })).toBeDefined()
  await pane.press({ key: 'overhead' })
  await pane.unmount()

  const text = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect((await text.find({ type: 'Text', text: /^85%$/ }))?.text).toBe('85%')
  expect((await text.find({ type: 'Text', text: /before auto-compact/ }))?.text).toContain('57K before auto-compact')
  expect(await text.find({ type: 'Text', text: /No compaction seen|auto at/ })).toBeUndefined()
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
  expect((await band.find({ type: 'Text', text: /425K \/ 967K/ }))?.text).toContain('43%')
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
  expect(sceneSvg(0.4).includes('#fff8e7')).toBe(false)
})

test('nothing moves: the sky and the bar sun hold still, with a red halo from 90%', async () => {
  for (const fill of [0, 0.3, 0.6, 0.85, 0.9, 0.97, 1.05]) {
    const svg = sceneSvg(fill)
    expect(/animation|@keyframes|<animate|class="(pulse|alarm|breathe|sway)"/.test(svg) ? `moving at ${fill}` : 'still').toBe('still')
  }
  // The red edge is there at 90%, still.
  expect(sceneSvg(0.95).includes('url(#edge)')).toBe(true)
  for (const fill of [0.5, 0.89, 0.9, 0.95, 1.05]) {
    expect(/animation|@keyframes|<animate/.test(barSunSvg(fill)) ? `bar moving at ${fill}` : 'still').toBe('still')
  }
  expect(barSunSvg(0.89).includes('url(#alarm)')).toBe(false)
  expect(barSunSvg(0.9).includes('url(#alarm)')).toBe(true)
})

test('the sun keeps to the right edge and the moon to the left, so a narrow window shows them', async () => {
  const day = sceneSvg(0.3)
  const sunLayer = /<svg [^>]*preserveAspectRatio="xMaxYMid slice">(.*?)<\/svg>/.exec(day)
  expect(sunLayer !== null && sunLayer[1].includes('url(#disc)')).toBe(true)
  expect(/<svg [^>]*preserveAspectRatio="xMinYMid slice">/.test(day)).toBe(false)
  const night = sceneSvg(1)
  const moonLayer = /<svg [^>]*preserveAspectRatio="xMinYMid slice">(.*?)<\/svg>/.exec(night)
  expect(moonLayer !== null && moonLayer[1].includes('crescent')).toBe(true)
  // The bar sun sinks as the context fills.
  const y = (svg: string) => +/<circle cx="14" cy="([\d.]+)" r="5.6"/.exec(svg)![1]
  expect(y(barSunSvg(0.2)) < y(barSunSvg(0.7))).toBe(true)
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

test('Calm and Vivid both draw at every stage within the size limit, and nothing moves in either', async () => {
  for (const mood of ['vivid', 'calm'] as const) {
    for (let i = 0; i <= 110; i++) {
      const fill = i / 100
      const svg = sceneSvg(fill, mood)
      expect(svg.startsWith('<svg')).toBe(true)
      expect(svg.length < 40_000).toBe(true)
      expect(/NaN|undefined|Infinity/.test(svg) ? `${mood} broken at ${i}%` : 'ok').toBe('ok')
      expect(/<filter|filter=/.test(svg) ? `${mood} filter at ${i}%` : 'ok').toBe('ok')
      expect(/animation|@keyframes|<animate/.test(svg) ? `${mood} moving at ${i}%` : 'still').toBe('still')
      for (const bar of [barSunSvg(fill, mood), barGlowSvg(fill, mood)]) {
        expect(/NaN|undefined|Infinity|animation|@keyframes|<animate|filter/.test(bar) ? `${mood} bar wrong at ${i}%` : 'ok').toBe('ok')
      }
    }
  }
  // Calm is its own scene: still water and one tree, no flowers or rays.
  expect(sceneSvg(0.3, 'calm').includes('url(#lake)')).toBe(true)
  expect(sceneSvg(0.3).includes('url(#lake)')).toBe(false)
  expect(sceneSvg(0.3, 'calm').length < sceneSvg(0.3).length).toBe(true)
})

test('morning and afternoon look like different times of day in both moods', () => {
  // Vivid: dew mist in the morning only; golden light and long shadows in the afternoon.
  expect(sceneSvg(0.2).includes('url(#dew)')).toBe(true)
  expect(sceneSvg(0.6).includes('url(#dew)')).toBe(false)
  expect(sceneSvg(0.2).includes('url(#goldwash)')).toBe(false)
  expect(sceneSvg(0.6).includes('url(#goldwash)')).toBe(true)
  // Calm: thick mist in the morning that has lifted by afternoon, when the water glints.
  const mistOf = (svg: string) => +/id="cmist"[^]*?stop-opacity="([\d.]+)"\/><stop offset="1"/.exec(svg)![1]
  expect(mistOf(sceneSvg(0.2, 'calm')) > 0.6).toBe(true)
  expect(mistOf(sceneSvg(0.6, 'calm')) < 0.3).toBe(true)
  expect(sceneSvg(0.2, 'calm').includes('#fffaf0')).toBe(false)
  expect(sceneSvg(0.6, 'calm').includes('#fffaf0')).toBe(true)
})

test('Calm keeps the sun on the same path and in the same place beside the panel', () => {
  for (const fill of [0.2, 0.6, 0.82]) {
    const f = frameAt(fill)
    expect(sceneSvg(fill, 'calm').includes(`cx="${f.sunX.toFixed(1)}" cy="${f.sunY.toFixed(1)}"`)).toBe(true)
  }
  expect(sceneSvg(0.3, 'calm', 305)).toContain('min(0.75 * (100% - 305px) + 349px, 100% - 305px - 90 * max(0.0625vw, 0.1vh))')
  // Dusk in Calm: the warning edge is the same red.
  expect(sceneSvg(0.95, 'calm').includes('url(#edge)')).toBe(true)
})

test('Calm repaints in lighter pastels, keeps night darker than day and the 90% warning red', async () => {
  const light = (c: string) => {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  expect(pastel('#d0463b', 0.95)).toBe('#d0463b')
  expect(sceneSvg(0.95, 'calm').includes('#b23a3a')).toBe(true)
  expect(barSunSvg(0.95, 'calm').includes('#d0463b')).toBe(true)
  // Lighter versions of themselves: the hill green and sky blue go lighter, not greyer.
  for (const c of ['#62ab62', '#4ea4e3', '#ffd85a']) {
    expect(light(pastel(c, 0.2)) > light(c)).toBe(true)
    const [r, g, b] = [1, 3, 5].map(i => parseInt(pastel(c, 0.2).slice(i, i + 2), 16))
    expect(Math.max(r, g, b) - Math.min(r, g, b) > 40 ? 'coloured' : 'grey').toBe('coloured')
  }
  // Night is lifted only a little, to a deep periwinkle, and stays far darker than day.
  expect(light(pastel('#0a0e26', 1)) < 60).toBe(true)
  expect(light(pastel('#0a0e26', 1)) < light(pastel('#4ea4e3', 0)) - 140).toBe(true)
  // Words stay deep enough to read on frosted glass.
  expect(light(pastel('#5f8fb8', 0.2, true)) < 175).toBe(true)
})

test('the Calm mood reaches the bar', { options: { mood: 'Calm' } }, async ($, on) => {
  engine(on, { now: 120_000 }, [])
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  const node: any = await ui.find({ type: 'Text', text: /Morning/ })
  expect(node?.props?.color).toBe(pastel('#5f8fb8', 0.3, true))
  await ui.unmount()
})

const MORNING = '#5f8fb8'
// Stands for the store sessions share, so a test can see what the mod saved.
const storeOn = (on: any, entries: Record<string, unknown> = {}) => {
  const saved = new Map<string, unknown>(Object.entries(entries))
  on('store.get', (_: unknown, e: { key: string }) => ({ value: saved.get(e.key) }))
  on('store.set', (_: unknown, e: { key: string; value: unknown }) => {
    saved.set(e.key, e.value)
    return { value: undefined }
  })
  on('store.delete', (_: unknown, e: { key: string }) => {
    saved.delete(e.key)
    return { value: undefined }
  })
  return saved
}
const skyOf = async (ui: any) => String(((await ui.find({ type: 'Svg' }))?.props as { source: string }).source)

test('the panel switch changes the sky at once and saves the pick for new sessions', async ($, on) => {
  const saved = storeOn(on)
  engine(on, { now: 120_000 }, [])
  on('ui.render', ($: any, e: any) => {
    const { Box } = $.ui.resolve(e)

    return <Box />
  })
  on('ui.log', () => ({ value: undefined }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const sky = await $.ui.mount(backdrop('context-dusk@aragorn121'))
  expect(await skyOf(sky)).toBe(sceneSvg(0.31, 'vivid'))

  // The open panel also moves the sun clear of it.
  const pane = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const wide = panePx(PANE.props.bodyColumns)
  expect((await pane.find({ type: 'Button', key: 'mood' }))?.props).toMatchObject({ label: 'Calm sky' })
  await pane.press({ key: 'mood' })
  expect((await pane.find({ type: 'Button', key: 'mood' }))?.props).toMatchObject({ label: 'Vivid sky' })
  expect(await skyOf(sky)).toBe(sceneSvg(0.31, 'calm', wide))
  expect(saved.get('mood')).toEqual({ mood: 'calm', setting: 'vivid' })

  await pane.press({ key: 'mood' })
  expect(await skyOf(sky)).toBe(sceneSvg(0.31, 'vivid', wide))
  expect(saved.get('mood')).toEqual({ mood: 'vivid', setting: 'vivid' })
  await pane.unmount()
  await sky.unmount()
})

test('a new session starts with the saved pick', async ($, on) => {
  const saved = storeOn(on, { mood: { mood: 'calm', setting: 'vivid' } })
  engine(on, { now: 120_000 }, [])
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  const node: any = await ui.find({ type: 'Text', text: /Morning/ })
  expect(node?.props?.color).toBe(pastel(MORNING, 0.3, true))
  await ui.unmount()
})

test('changing the Mood setting afterwards wins over an older pick', { options: { mood: 'Vivid' } }, async ($, on) => {
  const saved = storeOn(on, { mood: { mood: 'calm', setting: 'calm' } })
  engine(on, { now: 120_000 }, [])
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  const node: any = await ui.find({ type: 'Text', text: /Morning/ })
  expect(node?.props?.color).toBe(MORNING)
  expect(saved.get('mood')).toBeUndefined()
  await ui.unmount()
})

test('/context-dusk calm, vivid and switch change the sky', async ($, on) => {
  const saved = storeOn(on)
  engine(on, { now: 120_000 }, [])
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  const colour = async () => ((await ui.find({ type: 'Text', text: /Morning/ })) as any)?.props?.color

  expect((await $.command.run({ command: 'context-dusk', args: 'calm' })).text).toContain('Calm')
  expect(await colour()).toBe(pastel(MORNING, 0.3, true))
  expect((await $.command.run({ command: 'context-dusk', args: 'switch' })).text).toContain('Vivid')
  expect(await colour()).toBe(MORNING)
  expect((await $.command.run({ command: 'context-dusk', args: ' Calm ' })).text).toContain('Calm')
  expect((await $.command.run({ command: 'context-dusk', args: 'vivid' })).text).toContain('Vivid')
  expect(await colour()).toBe(MORNING)
  expect((await $.command.run({ command: 'context-dusk', args: 'purple' })).text).toContain('calm, vivid or switch')
  await ui.unmount()
})

test('the sun keeps clear of the context panel and follows its width', async ($, on) => {
  storeOn(on)
  engine(on, { now: 120_000 }, [])
  on('ui.render', ($: any, e: any) => {
    const { Box } = $.ui.resolve(e)

    return <Box />
  })
  on('ui.log', () => ({ value: undefined }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const sky = await $.ui.mount(backdrop('context-dusk@aragorn121'))
  expect(await skyOf(sky)).toBe(sceneSvg(0.31, 'vivid', 0))

  const pane = await $.ui.mount({ ...PANE, surface: 'desktop', props: { ...PANE.props, bodyColumns: 32 } })
  expect(panePx(32)).toBe(302)
  expect(await skyOf(sky)).toBe(sceneSvg(0.31, 'vivid', 302))
  expect(await skyOf(sky)).toContain('100% - 302px')

  await pane.unmount()

  const wider = await $.ui.mount({ ...PANE, surface: 'desktop', props: { ...PANE.props, bodyColumns: 44 } })
  expect(await skyOf(sky)).toBe(sceneSvg(0.31, 'vivid', panePx(44)))
  await wider.unmount()

  // Minimised to a widget, the panel no longer covers the sky.
  const small = await $.ui.mount({ ...PANE, surface: 'desktop', props: { ...PANE.props, placement: 'widget' } })
  expect(await skyOf(sky)).toBe(sceneSvg(0.31, 'vivid', 0))
  await small.unmount()
  await sky.unmount()
})

test("the sun sits between the chat's frost and the panel, never past its old place by the edge", () => {
  const svg = sceneSvg(0.3, 'vivid', 305)
  expect(svg).toContain('transform-box: view-box')
  expect(svg).toContain('min(0.75 * (100% - 305px) + 349px, 100% - 305px - 90 * max(0.0625vw, 0.1vh))')
  expect(sceneSvg(0.3, 'vivid')).toContain('100% - 0px')
})

test("the ring's 80% marker sits at 80% of the way to auto-compact, not 80% of the window", () => {
  const at = (tickAt?: number) =>
    gaugeSvg({ conversation: 0.6, overhead: 0.14, reserve: 0.066, color: '#c9962e', figure: '80%', note: 'n', left: '', tickAt })
  // 80% of 467K is 74.7% of a 500K window: the marker moves back to meet the fill.
  expect(at(0.747) === at()).toBe(false)
  expect(at(0.8) === at()).toBe(true)
})

test('the panel still says when it compacted after the history restarts', async ($, on) => {
  const tokens = { now: 300_000 }
  engine(on, tokens, [])
  on('session.compact', (_: any, e: any) => ({ messages: e.messages }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  for (const t of [310_000, 322_000, 330_000]) {
    tokens.now = t
    await $.turn.complete({ answer: '', durationMs: 1, isAborted: false, turnId: String(t), reason: 'answer' })
  }
  tokens.now = 60_000
  await $.session.compact({ trigger: 'manual', messages: [{ role: 'user', text: 'hi', toolUses: [] }] } as any)
  const pane = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await pane.find({ type: 'Text', text: /^Compacted / })).toBeDefined()
  await pane.unmount()
})

test("the conversation's parts never add up to more than the conversation", async ($, on) => {
  // At 120K the conversation is 90K, but the estimated parts add up to far more.
  const tokens = { now: 120_000 }
  engine(on, tokens, [])
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const pane = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await pane.press({ key: 'overhead' })
  const rough = await pane.findAll({ type: 'Text', text: /^≈ / })
  expect(rough.length > 0).toBe(true)
  const sum = rough.reduce((a: number, t: any) => a + parseFloat(String(t.text).slice(2)) * 1000, 0)
  expect(sum <= 90_000).toBe(true)
  expect(await pane.find({ type: 'Text', text: /^Rough: / })).toBeDefined()
  await pane.unmount()
})

test("Calm's tree keeps to the clear sky left of the chat's frost, not under the text", () => {
  const svg = sceneSvg(0.3, 'calm', 305)
  expect(svg).toContain('.tree { transform-box: view-box; transform: translateX(calc(max(0.25 * (100% - 305px) - 349px, 60 * max(0.0625vw, 0.1vh)) - 260 * max(0.0625vw, 0.1vh))); }')
  expect(/<g class="tree"><svg [^>]*overflow="visible"[^>]*preserveAspectRatio="xMinYMid slice">/.test(svg)).toBe(true)
  expect(sceneSvg(0.3, 'calm')).toContain('0.25 * (100% - 0px)')
})
