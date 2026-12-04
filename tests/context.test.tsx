import { expect, test } from 'claude-code/testing'

import { sceneSvg } from '../hooks/scene'

const usageAt = (tokens: number) => ({
  value: {
    startedAt: 0,
    rateLimits: [],
    context: {
      tokens,
      window: 1_000_000,
      percent: Math.round(tokens / 10_000),
      breakdown: {
        categories: [
          { name: 'Messages', tokens: tokens - 30_000, color: 'text', isDeferred: false, kind: 'used' },
          { name: 'System prompt', tokens: 30_000, color: 'text', isDeferred: false, kind: 'used' },
          { name: 'Free space', tokens: 400_000 - tokens, color: 'text', isDeferred: false, kind: 'free' },
        ],
        totalTokens: tokens,
        maxTokens: 400_000,
        rawMaxTokens: 400_000,
        autocompactSource: 'settings',
        percentage: Math.round(tokens / 4000),
        gridRows: [],
        model: 'Opus 5.5',
        memoryFiles: [],
        mcpTools: [],
        agents: [],
        autoCompactThreshold: 387_000,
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

const engine = (on: any, tokens: { now: number }, toasts: string[]) => {
  on('session.usage', () => usageAt(tokens.now))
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
  expect((await ui.find({ type: 'Text', text: /120K \/ 400K/ }))?.text).toContain('30%')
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
  expect((await band.find({ type: 'Text', text: /turns left/ }))?.text).toContain('~5 turns left')
  await band.unmount()

  const pane = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await pane.find({ type: 'Text', text: /^83%$/ }))?.text).toBe('83%')
  expect((await pane.find({ type: 'Text', text: /Messages/ }))?.text).toContain('300K')
  await pane.unmount()

  tokens.now = 365_000
  await $.turn.complete({ answer: '', durationMs: 1, isAborted: false, turnId: 'x', reason: 'answer' })
  expect(toasts.length).toBe(2)
  expect(toasts[1]).toContain('Dusk')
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
  }
  expect(sceneSvg(0.95).includes('class="alarm"')).toBe(true)
  expect(sceneSvg(0.4).includes('class="star')).toBe(false)
})
