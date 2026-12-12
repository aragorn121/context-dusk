// The day-into-night sky. `fill` is how far the session is along the way to
// auto-compact, 0 to 1 (and a little past it). Vivid is drawn from seven
// keyframes: early morning (0), late morning (0.3), afternoon (0.55), late
// afternoon (0.74), sunset (0.8), dusk (0.9) and night (1). Morning is cool and
// fresh, afternoon warm and golden, so the two read as different times of day.
// The sun's path is the same as before 0.21: only colours were added.

type Frame = {
  at: number
  skyTop: string
  skyMid: string
  /** A pale warm band between the blue and the horizon, so they never mix to grey. */
  skyWarm: string
  skyBottom: string
  sunX: number
  sunY: number
  sunR: number
  sun: string
  glow: number
  hillFar: string
  hillNear: string
  cloud: string
  cloudOpacity: number
}

const FRAMES: Frame[] = [
  {
    at: 0,
    skyTop: '#2b7bdc', skyMid: '#62bcf1', skyWarm: '#c8eef6', skyBottom: '#e6f7f0',
    sunX: 1460, sunY: 240, sunR: 42, sun: '#fff3a0', glow: 0.8,
    hillFar: '#8fd48a', hillNear: '#4fb54e', cloud: '#ffffff', cloudOpacity: 0.97,
  },
  {
    at: 0.3,
    skyTop: '#2675d8', skyMid: '#58b4ee', skyWarm: '#d6f0f0', skyBottom: '#f2f4dc',
    sunX: 1430, sunY: 354, sunR: 43.8, sun: '#ffe680', glow: 0.82,
    hillFar: '#9cd77a', hillNear: '#5cb84a', cloud: '#ffffff', cloudOpacity: 0.96,
  },
  {
    at: 0.55,
    skyTop: '#1458c6', skyMid: '#3d9be4', skyWarm: '#ffe9b0', skyBottom: '#ffd27a',
    sunX: 1403.75, sunY: 463.3, sunR: 45.8, sun: '#ffc02a', glow: 0.88,
    hillFar: '#c2d257', hillNear: '#86b235', cloud: '#ffffff', cloudOpacity: 0.95,
  },
  {
    at: 0.74,
    skyTop: '#2a62c4', skyMid: '#7fb0e0', skyWarm: '#ffd9a0', skyBottom: '#ffad55',
    sunX: 1380, sunY: 590, sunR: 49, sun: '#ffa830', glow: 0.92,
    hillFar: '#c9b84a', hillNear: '#8a9a30', cloud: '#fff1dc', cloudOpacity: 0.92,
  },
  {
    at: 0.8,
    skyTop: '#3346b0', skyMid: '#c25f80', skyWarm: '#ff8f52', skyBottom: '#ffc04a',
    sunX: 1355, sunY: 690, sunR: 60, sun: '#ff6a1a', glow: 1,
    hillFar: '#5a3a5c', hillNear: '#2e2238', cloud: '#f7a48a', cloudOpacity: 0.85,
  },
  {
    at: 0.9,
    skyTop: '#171c50', skyMid: '#3a2a66', skyWarm: '#7a3150', skyBottom: '#c0473a',
    sunX: 1340, sunY: 800, sunR: 59, sun: '#c4452f', glow: 0.35,
    hillFar: '#271f3c', hillNear: '#171326', cloud: '#3e3258', cloudOpacity: 0.2,
  },
  {
    at: 1,
    skyTop: '#0a0e26', skyMid: '#1b1a3e', skyWarm: '#3a1e3e', skyBottom: '#7a2a35',
    sunX: 1330, sunY: 900, sunR: 59, sun: '#a5352a', glow: 0.12,
    hillFar: '#1d1830', hillNear: '#120f1e', cloud: '#2c2546', cloudOpacity: 0.1,
  },
]

const clamp = (n: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n))

const hex = (c: string) => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16))

const mixColor = (a: string, b: string, t: number) => {
  const [ar, ag, ab] = hex(a)
  const [br, bg, bb] = hex(b)
  const part = (x: number, y: number) =>
    Math.round(x + (y - x) * t).toString(16).padStart(2, '0')

  return `#${part(ar, br)}${part(ag, bg)}${part(ab, bb)}`
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t

// Mood. Vivid is the palette as drawn. Calm repaints it in pastels, the way a
// painter adds white: every colour is lifted towards white but keeps its own
// hue and a touch more colour than it had, so green becomes mint, blue baby blue, the
// sun butter, sunset peach and apricot. Shadows lift too and stay coloured
// (lavender, not grey), and night lifts much less, so dusk turns a deep periwinkle
// that still reads as night. Worked out in OKLab, where lightness looks even
// across hues. The warning reds are kept as they are, so 90% is clearly red
// in both moods. Words and the bar's stage colours lift only a little, so
// they stay readable on the frosted glass.
export type Mood = 'vivid' | 'calm'

const WARNING_REDS = new Set(['#d0463b', '#b23a3a'])

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const toSrgb = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)

const toOklab = (c: string): [number, number, number] => {
  const [r, g, b] = hex(c).map(v => toLinear(v / 255))
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)

  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

const fromOklab = (L: number, A: number, B: number): string => {
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3
  const rgb = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614694 * s,
  ]

  return `#${rgb.map(v => Math.round(clamp(toSrgb(clamp(v))) * 255).toString(16).padStart(2, '0')).join('')}`
}

/**
 * One colour in Calm's pastels. `fill` sets how far into the night it is;
 * `isText` keeps words and stage colours deep enough to read.
 */
export const pastel = (c: string, fill: number, isText = false): string => {
  if (WARNING_REDS.has(c.toLowerCase())) return c
  const [L, A, B] = toOklab(c)
  const C = Math.hypot(A, B)
  let H = Math.atan2(B, A)
  const night = clamp((fill - 0.78) / 0.17)
  const base = isText ? mix(0.3, 0.2, night) : mix(0.48, 0.18, night)
  const span = isText ? mix(0.62, 0.7, night) : mix(0.5, 0.62, night)
  let chroma = C * (isText ? mix(0.95, 0.85, night) : mix(1.1, 1, night))
  if (L < 0.55 && !isText) {
    chroma = Math.max(chroma, 0.07)
    // A near-neutral dark leans violet-blue, so it lifts to lavender.
    if (C < 0.04) H = mix(H, -1.2, 0.6)
  }

  return fromOklab(base + span * L, chroma * Math.cos(H), chroma * Math.sin(H))
}

/** Applies the mood to every colour in a drawing made for `fill`. */
export const inMood = (svg: string, mood: Mood, fill: number, isText = false): string =>
  mood === 'calm' ? svg.replace(/#[0-9a-fA-F]{6}\b/g, c => pastel(c, fill, isText)) : svg

export const frameAt = (fill: number): Frame => {
  const p = clamp(fill)
  let i = 0
  while (i < FRAMES.length - 2 && p > FRAMES[i + 1].at) i++
  const a = FRAMES[i]
  const b = FRAMES[i + 1]
  const t = clamp((p - a.at) / (b.at - a.at))

  return {
    at: p,
    skyTop: mixColor(a.skyTop, b.skyTop, t),
    skyMid: mixColor(a.skyMid, b.skyMid, t),
    skyWarm: mixColor(a.skyWarm, b.skyWarm, t),
    skyBottom: mixColor(a.skyBottom, b.skyBottom, t),
    sunX: mix(a.sunX, b.sunX, t),
    sunY: mix(a.sunY, b.sunY, t),
    sunR: mix(a.sunR, b.sunR, t),
    sun: mixColor(a.sun, b.sun, t),
    glow: mix(a.glow, b.glow, t),
    hillFar: mixColor(a.hillFar, b.hillFar, t),
    hillNear: mixColor(a.hillNear, b.hillNear, t),
    cloud: mixColor(a.cloud, b.cloud, t),
    cloudOpacity: mix(a.cloudOpacity, b.cloudOpacity, t),
  }
}

// A small seeded generator, so every shape is the same on each redraw.
const rng = (seed: number) => () => {
  seed = (seed * 9301 + 49297) % 233280

  return seed / 233280
}

// Fixed star positions, so the sky does not reshuffle on each redraw.
const STARS: [number, number, number][] = (() => {
  const rand = rng(7)
  const out: [number, number, number][] = []
  for (let i = 0; i < 46; i++) {
    out.push([Math.round(rand() * 1600), Math.round(rand() * 560), 1 + Math.round(rand() * 2) / 2])
  }

  return out
})()

const n = (x: number) => x.toFixed(1)

// A glow's stops on a bell curve: brightest in the middle, fading so gently
// that no edge or ring shows where it ends.
const bell = (color: string, peak: number, spread: number) =>
  Array.from({ length: 17 }, (_, i) => {
    const t = i / 16

    return `<stop offset="${t.toFixed(3)}" stop-color="${color}" stop-opacity="${(peak * Math.exp(-((t / spread) ** 2))).toFixed(3)}"/>`
  }).join('')

// Full daylight until 0.7, gone by 0.9.
const daylightAt = (p: number) => clamp((0.9 - p) / 0.2)

const FAR_HILL = 'M0 820 C 160 770 300 760 460 790 S 760 830 920 780 S 1240 740 1400 785 S 1560 800 1600 790 L 1600 1000 L 0 1000 Z'
const NEAR_HILL = 'M0 890 C 200 850 380 860 560 885 S 900 920 1080 880 S 1400 850 1600 875 L 1600 1000 L 0 1000 Z'

// A cumulus as a heap of puffs around (0, 0): an uneven row along the base
// and a mound over it whose peak sits off centre, so no two look alike.
const cloudPuffs = (seed: number): string => {
  const rand = rng(seed)
  const w = 230
  const out: [number, number, number][] = []
  const base = 6 + Math.floor(rand() * 3)
  for (let i = 0; i < base; i++) {
    const r = 15 + rand() * 11
    out.push([-w / 2 + (i + 0.5) * (w / base) + (rand() - 0.5) * 12, -r * 0.5 + (rand() - 0.5) * 5, r])
  }
  const peak = (rand() - 0.5) * w * 0.35
  const tops = 5 + Math.floor(rand() * 3)
  for (let i = 0; i < tops; i++) {
    const x = -w * 0.36 + (i * w * 0.72) / (tops - 1) + (rand() - 0.5) * 14
    const prof = Math.max(0, 1 - ((x - peak) / (w * 0.55)) ** 2)
    const r = 17 + prof * 30 + rand() * 9
    out.push([x, -r * 0.55 - prof * 30, r])
  }
  out.push([peak + (rand() - 0.5) * 24, -82 - rand() * 12, 30 + rand() * 8])
  // Small puffs on the upper rim of each, so the outline is cauliflower
  // rather than smooth. Shapes, not a noise filter: a filter is worked out
  // again on every redraw, which is what made the sky heavy.
  for (const [x, y, r] of out.slice()) {
    for (let k = 0; k < 2; k++) {
      const a = -Math.PI * (0.15 + rand() * 0.7)
      out.push([x + Math.cos(a) * r * 0.82, y + Math.sin(a) * r * 0.82, r * (0.28 + rand() * 0.16)])
    }
  }

  return out.map(([x, y, r]) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}"/>`).join('')
}

// A tree crown around (0, -40): puffs on a rough oval, so its underside is
// ragged rather than ruled.
const crownPuffs = (seed: number): string => {
  const rand = rng(seed)
  const out: [number, number, number][] = [[0, -40, 16]]
  const count = 9 + Math.floor(rand() * 3)
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + rand() * 0.5
    const k = 0.65 + rand() * 0.4
    out.push([Math.cos(a) * 20 * k, -40 + Math.sin(a) * 13 * k - 2, 9 + rand() * 6])
  }
  // Leaf clusters round the edge, so the crown reads as leaves without a noise filter.
  const leaves = 14 + Math.floor(rand() * 4)
  for (let i = 0; i < leaves; i++) {
    const a = (i / leaves) * Math.PI * 2 + rand() * 0.3
    const k = 0.95 + rand() * 0.25
    out.push([Math.cos(a) * 25 * k, -42 + Math.sin(a) * 17 * k, 3 + rand() * 2.5])
  }

  return out.map(([x, y, r]) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}"/>`).join('')
}

// Grass blades around a base, so nothing standing on the hill ends in a ruler line.
const tuftPath = (seed: number, span: number): string => {
  const rand = rng(seed)
  let d = ''
  for (let x = -span; x < span; x += 1.6 + rand() * 1.6) {
    const h = 2 + rand() * 3.5
    const lean = (rand() - 0.5) * 3
    d += `M${n(x)} 4 L${n(x + lean + 0.6)} ${n(4 - h)} L${n(x + 1.5)} 4 Z `
  }

  return d.trim()
}

// Clouds: where each sits, its size and its shape. They stay still: a
// cloud crossing the sky draws the eye and kept the whole sky redrawing.
const CLOUDS: [number, number, number, number][] = [
  [250, 190, 1.25, 3],
  [760, 120, 0.9, 11],
]

// The sky is still. It is drawn behind every panel, which frosts it, so
// anything in it that moves makes the app redraw and re-blur the whole
// window: even a slow breath kept a core busy. It redraws only when the
// context grows a whole percent. Nothing in the mod moves.

// Wildflowers scattered through the near grass, below the hill's line, each
// with its morning and afternoon colour.
const FLOWERS: [number, number, number][] = (() => {
  const rand = rng(29)
  return Array.from({ length: 84 }, () => [Math.round(rand() * 1600), Math.round(928 + rand() * 66), 2.5 + Math.round(rand() * 4) / 2] as [number, number, number])
})()
const FLOWER_TONES: [string, string][] = [['#ffffff', '#ff4f7b'], ['#fff2a8', '#ffb21f'], ['#d9c8ff', '#ff7a2f'], ['#ffc4d8', '#c44fff']]

const FIREFLIES: [number, number][] = [
  [70, 850], [150, 830], [210, 870], [120, 905], [1480, 840], [1545, 860], [1430, 880], [1500, 915],
]

// One layer of the sky, filling the window. The layers share a scale, so the
// horizon lines up across them; they differ only in which side stays in view
// when a narrow window crops the sides. The landscape keeps its middle, the
// sun keeps the right edge and the moon the left, so both stay in sight.
const layer = (side: 'xMin' | 'xMid' | 'xMax', body: string) =>
  body === '' ? '' : `<svg width="100%" height="100%" viewBox="0 0 1600 1000" preserveAspectRatio="${side}YMid slice">${body}</svg>`

// Where the sun sits across the window. The desktop app centres the chat in
// the room left of the side panel, at most CHAT_PX wide, and frosts FROST_PX
// past each side of it. The sun keeps to the middle of the clear sky between
// that frost and the panel (or the window's edge when no panel is open), and
// never further right than it would sit by the edge, so a narrow window keeps
// it in view. Measured from screenshots of the app on 7 Dec 2026, in CSS px.
export const CHAT_PX = 1052
export const FROST_PX = 172
// One unit of the 1600 x 1000 scene on screen: the scene covers the window.
const UNIT = 'max(0.0625vw, 0.1vh)'
// The Calm tree, at TREE_X from the left in its own layer, keeps to the middle
// of the clear sky left of the chat's frost, so its crown never sits under the
// text. It goes no closer to the window's edge than 60 scene units.
export const TREE_X = 260
const treeShift = (panePx: number): string => {
  const pane = `${Math.max(0, Math.round(panePx))}px`
  return `calc(max(0.25 * (100% - ${pane}) - ${(CHAT_PX / 2 + FROST_PX) / 2}px, 60 * ${UNIT}) - ${TREE_X} * ${UNIT})`
}

const sunShift = (panePx: number, sunX: number): string => {
  const pane = `${Math.max(0, Math.round(panePx))}px`
  const gapMid = `0.75 * (100% - ${pane}) + ${(CHAT_PX / 2 + FROST_PX) / 2}px`
  // Clear of the panel by about the sun's own width.
  const byEdge = `100% - ${pane} - 90 * ${UNIT}`

  // From where the layer puts the sun (sunX of the scene's width, kept by the
  // right edge) to the middle of the gap. The sun still sinks as the context
  // fills; it no longer drifts sideways, so it stays centred in the gap.
  return `calc(min(${gapMid}, ${byEdge}) - 100% + ${n(1600 - sunX)} * ${UNIT})`
}

/** The sky behind the chat. `panePx` is the width of the side panel open beside it, 0 for none. */
export const sceneSvg = (fill: number, mood: Mood = 'vivid', panePx = 0): string =>
  mood === 'calm' ? calmScene(fill, panePx) : vividScene(fill, panePx)

const vividScene = (fill: number, panePx = 0): string => {
  const f = frameAt(fill)
  const p = clamp(fill, 0, 1.2)
  const stars = clamp((p - 0.87) / 0.1)
  const warmVeil = p >= 0.8 && p < 0.9 ? 0.05 : 0
  const urgent = p >= 0.9
  const daylight = daylightAt(p)
  // How low the sun is: 0 by day, 1 at sunset. Clouds lit from below, a
  // flattened disc and a band of light along the horizon follow it.
  const low = clamp((p - 0.55) / 0.27)
  const sunlit = clamp((0.78 - p) / 0.2) * 0.55
  const flies = clamp((p - 0.86) / 0.06)
  // Morning and afternoon tell apart. Until mid-morning dew mist lies in the
  // dips; from late morning the light turns golden, the clouds grow and catch
  // gold on their undersides, shadows lengthen and the flowers warm.
  const dew = clamp((0.42 - p) / 0.22)
  const warmth = clamp((p - 0.3) / 0.25) * clamp((0.86 - p) / 0.08)
  const shadowLen = clamp((p - 0.1) / 0.6) * daylight
  const rays = 0.3 * clamp((0.78 - p) / 0.16)
  // Sun: a warm golden disc with a soft edge and a faint lighter patch a
  // little up and to the left, so it reads as lit without a centre that
  // looks like an eye. Around it the sky washes towards white rather than
  // yellow, as on a bright summer day: a close bright glow and a wide, faint
  // one, both fading on a bell curve so no ring shows, and still rays by day. As it sets
  // the disc deepens to orange, the glow warms, the lower edge reddens, the
  // disc flattens a little and a band of light spreads along the horizon.
  const disc = mixColor(f.sun, '#ffd64d', 0.7 * daylight)
  const lift = mixColor(disc, mixColor('#ffd9a0', '#fff3c0', daylight), 0.8)
  const limb = mixColor(disc, '#c8481e', 0.12 * low)
  // The near glow stays light as the sun sets, warm cream rather than
  // orange, so the low sun still shines instead of sitting flat on the sky.
  const glowNear = mixColor('#ffffff', mixColor(f.sun, '#fff0d0', 0.7), low)
  const glowFar = mixColor('#fffdf4', mixColor(f.sun, '#ffd9a8', 0.4), low)
  const flat = 1 - 0.08 * clamp((f.sunY - 640) / 160)
  const streak = low <= 0 ? '' :
    `<g opacity="${n(low * clamp((0.95 - p) / 0.1))}"><ellipse cx="${n(f.sunX)}" cy="${n(f.sunY + 10)}" rx="${n(f.sunR * 13)}" ry="${n(f.sunR * 0.9)}" fill="url(#streak)"/></g>`
  const R = f.sunR
  // Still wedges round the sun. Morning has fourteen long, crisp white ones;
  // by afternoon every other one has faded, the rest are shorter and softer
  // gold, so the high afternoon sun reads as hazy heat rather than a fresh
  // morning sparkle.
  const rayLen = mix(4.4, 2.5, warmth)
  const rayMarkup = rays <= 0 ? '' :
    `<g opacity="${n(rays * mix(1, 0.75, warmth))}" fill="${mixColor('#ffffff', '#ffe3a0', warmth)}">` +
    Array.from({ length: 14 }, (_, k) => {
      const a = (k / 14) * Math.PI * 2 + 0.1
      const fade = k % 2 === 1 ? 1 - warmth : 1
      if (fade <= 0.02) return ''
      const len = k % 2 === 1 ? mix(rayLen, 2, warmth) : rayLen
      const pt = (r: number, b: number) => `${n(f.sunX + r * Math.cos(b))} ${n(f.sunY + r * Math.sin(b))}`
      const path = `<path d="M${pt(R * 1.35, a - 0.05)} L${pt(R * len, a)} L${pt(R * 1.35, a + 0.05)}Z"/>`
      return fade < 1 ? `<g opacity="${n(fade)}">${path}</g>` : path
    }).join('') +
    `</g>`
  const sunMarkup =
    `<g opacity="${n(f.glow)}"><circle cx="${n(f.sunX)}" cy="${n(f.sunY)}" r="${n(R * 11)}" fill="url(#glowfar)"/></g>` +
    rayMarkup +
    streak +
    `<g opacity="${n(f.glow)}"><circle cx="${n(f.sunX)}" cy="${n(f.sunY)}" r="${n(R * 4.5)}" fill="url(#glownear)"/></g>` +
    `<g transform="translate(${n(f.sunX)} ${n(f.sunY)}) scale(1 ${n(flat)})">` +
    `<mask id="sunfeather"><circle r="${n(R * 1.04)}" fill="url(#feather)"/></mask>` +
    `<circle r="${n(R * 1.04)}" fill="url(#disc)"/>` +
    // The lighter patch fades as the sun sets: with the darker lower edge it would shade it like a ball.
    `<circle r="${n(R)}" fill="url(#lift)" opacity="${n(0.25 + 0.75 * daylight)}"/>` +
    (low > 0 ? `<circle r="${n(R * 1.04)}" fill="url(#extinct)" mask="url(#sunfeather)" opacity="${n(0.22 * low)}"/>` : '') +
    `</g>`

  // Clouds: three passes of one heap (shadowed underside, the body lit puff by
  // puff, a soft highlight towards the sun), with a faint halo for a soft edge.
  const cloudLight = mixColor('#ffffff', mixColor(f.sun, '#ffe9c8', 0.45), low)
  const cloudUnder = mixColor(
    mixColor(mixColor(f.cloud, f.skyTop, 0.4), mixColor(mixColor(f.skyBottom, f.sun, 0.35), '#ffd9a8', 0.35), low * 0.85),
    '#f0c27a', 0.3 * warmth * (1 - low))
  // By day the tops catch the light; as the sun sinks the tops dim and the undersides glow.
  const cloudTopTone = mixColor(f.cloud, f.skyTop, 0.38 * low)
  const lx = 7
  // The highlight sits high by day and slides to a glow along the base at sunset.
  const ly = mix(-6, 2, low)
  const cloud = ([x, y, s]: [number, number, number, number], i: number) => {
    return (
      `<g transform="translate(${x} ${y})">` +
      `<g transform="scale(${n(s * (1 + 0.15 * warmth))})" opacity="${n(f.cloudOpacity)}">` +
      // A faint, slightly larger copy stands in for the soft edge a blur gave.
      `<use href="#cl${i}" fill="${cloudTopTone}" opacity="0.3" transform="translate(0 -2) scale(1.05)"/>` +
      `<use href="#cl${i}" fill="${cloudUnder}" transform="translate(0 7)"/>` +
      `<use href="#cl${i}" fill="url(#cloudg)"/>` +
      `<use href="#cl${i}" fill="url(#cloudhi)" opacity="${n(0.75 - 0.25 * low)}" transform="translate(${lx} ${n(ly)})"/>` +
      `</g></g>`
    )
  }
  const wisps = daylight <= 0 ? '' :
    `<g opacity="${n(0.5 * daylight * f.cloudOpacity)}" fill="url(#wispg)">` +
    `<g><ellipse cx="600" cy="70" rx="280" ry="13"/><ellipse cx="700" cy="90" rx="170" ry="9"/><ellipse cx="520" cy="80" rx="120" ry="6"/></g>` +
    `<g><ellipse cx="1250" cy="150" rx="230" ry="11"/><ellipse cx="1330" cy="164" rx="110" ry="6"/></g>` +
    `</g>`

  // Trees: a crown roughened into leaves, shaded below and lit on the sun's
  // side by day, on a flared trunk that sinks into a tuft of grass, with a
  // soft shadow cast away from the sun.
  const treeFar = mixColor(mixColor(f.hillFar, '#0e1a12', 0.3), f.skyMid, 0.08 * daylight)
  const treeNear = mixColor(f.hillNear, '#0e1a12', 0.34)
  const grassFar = mixColor(f.hillFar, '#0e1a12', 0.22)
  const grassNear = mixColor(f.hillNear, '#0e1a12', 0.2)
  const tree = (x: number, base: number, s: number, isNear: boolean, shape: number, hasTrunk = true) => {
    const color = isNear ? treeNear : treeFar
    const lift = hasTrunk ? '' : ' transform="translate(0 30)"'

    return (
      `<g transform="translate(${x} ${base}) scale(${s})">` +
      // Cast away from the sun, longer as the afternoon wears on.
      `<ellipse cx="${n(-8 - 34 * shadowLen)}" cy="2" rx="${n((hasTrunk ? 24 : 20) + 38 * shadowLen)}" ry="4" fill="url(#gshade)"/>` +
      (hasTrunk ? `<use href="#trunk" fill="${mixColor(color, '#2a1d12', 0.45)}"/>` : '') +
      `<g${lift}>` +
      `<use href="#cr${shape}" fill="${mixColor(color, '#0e1a12', 0.3)}" transform="translate(-2 3)"/>` +
      `<use href="#cr${shape}" fill="url(#${isNear ? 'leafnear' : 'leaffar'})"/>` +
      (sunlit > 0
        ? `<use href="#cr${shape}" fill="url(#${isNear ? 'litnear' : 'litfar'})" opacity="${n(sunlit * 0.95)}"/>`
        : '') +
      `</g>` +
      `<use href="#tuft${shape % 2}" fill="${isNear ? grassNear : grassFar}"/>` +
      `</g>`
    )
  }
  const farTrees =
    tree(226, 790, 0.72, false, 0) + tree(258, 785, 0.92, false, 1) + tree(290, 786, 0.62, false, 2) +
    tree(1050, 767, 0.82, false, 1) + tree(1082, 763, 0.62, false, 0) +
    tree(1316, 776, 0.78, false, 2) + tree(1346, 778, 0.58, false, 0, false)
  const nearTrees =
    tree(88, 886, 1.5, true, 1) + tree(140, 880, 1.12, true, 2) + tree(1516, 884, 1.38, true, 0) +
    tree(205, 884, 0.62, true, 0, false) + tree(1450, 880, 0.55, true, 2, false) + tree(760, 906, 0.5, true, 1, false)

  // Wildflowers in the near grass: pale in the morning, hot colours by afternoon, gone by dusk.
  const flowersOn = 0.9 * clamp((0.84 - p) / 0.06)
  const flowers = flowersOn <= 0 ? '' :
    `<g opacity="${n(flowersOn)}">` +
    FLOWER_TONES.map(([am, pm], k) =>
      `<g fill="${mixColor(am, pm, warmth)}">` +
      FLOWERS.filter((_, i) => i % 4 === k).map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('') +
      `</g>`).join('') +
    `</g>`

  // Light on the land: a warm wash from the sun's side by day, gone by sunset.
  const landLight = clamp((0.8 - p) / 0.12)
  const hillLight = landLight <= 0 ? '' : `<path d="${FAR_HILL}" fill="url(#hilllight)" opacity="${n(0.5 * landLight)}"/>`
  const hillDistant = mixColor(f.hillFar, f.skyMid, 0.55)

  // Night: a thin crescent moon and stars.
  const moon = stars <= 0 ? '' :
    `<g opacity="${n(stars)}">` +
    `<circle cx="300" cy="170" r="110" fill="url(#moonglow)"/>` +
    `<mask id="crescent"><rect width="1600" height="1000" fill="#000"/><circle cx="300" cy="170" r="34" fill="#fff"/><circle cx="316" cy="160" r="30" fill="#000"/></mask>` +
    `<rect width="1600" height="1000" fill="#f6efd6" mask="url(#crescent)"/></g>`
  const starMarkup = stars <= 0 ? '' :
    `<g opacity="${n(stars)}">` +
    STARS.map(
      ([x, y, r], i) =>
        `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff8e7" fill-opacity="${n(0.55 + (i % 3) * 0.15)}"/>`,
    ).join('') +
    `</g>`
  const fireflies = flies <= 0 ? '' :
    `<g opacity="${n(flies)}">` +
    FIREFLIES.map(([x, y], i) =>
      `<circle cx="${x}" cy="${y}" r="7" fill="url(#firefly)" opacity="${n(0.45 + (i % 3) * 0.25)}"/>`,
    ).join('') +
    `</g>`

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%">`,
    `<style>`,
    `.veil { opacity: 0; }`,
    `.sun { transform-box: view-box; transform: translateX(${sunShift(panePx, f.sunX)}); }`,
    `@media (prefers-color-scheme: dark) { .veil { opacity: ${n(0.32 * (1 - stars))}; } }`,
    `</style>`,
    `<defs>`,
    `<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">`,
    `<stop offset="0" stop-color="${f.skyTop}"/><stop offset="0.5" stop-color="${f.skyMid}"/>`,
    `<stop offset="0.68" stop-color="${f.skyWarm}"/><stop offset="0.8" stop-color="${f.skyBottom}"/>`,
    `</linearGradient>`,
    `<radialGradient id="glownear">${bell(glowNear, 1, 0.26)}</radialGradient>`,
    `<radialGradient id="glowfar">${bell(glowFar, 0.6, 0.5)}</radialGradient>`,
    // One warm colour, fading out over the outer few percent for a soft edge.
    `<radialGradient id="disc">`,
    `<stop offset="0" stop-color="${disc}"/><stop offset="0.86" stop-color="${mixColor(disc, limb, 0.6)}"/>`,
    `<stop offset="0.93" stop-color="${limb}"/><stop offset="1" stop-color="${limb}" stop-opacity="0"/>`,
    `</radialGradient>`,
    // The faint lighter patch, off centre.
    `<radialGradient id="lift" cx="0.38" cy="0.36" r="0.6">`,
    `<stop offset="0" stop-color="${lift}" stop-opacity="0.45"/><stop offset="1" stop-color="${lift}" stop-opacity="0"/>`,
    `</radialGradient>`,
    // Low in the sky, more air dims and reddens the lower edge.
    `<radialGradient id="feather"><stop offset="0.82" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>`,
    `<linearGradient id="extinct" x1="0" y1="0" x2="0" y2="1">`,
    `<stop offset="0.35" stop-color="${limb}" stop-opacity="0"/><stop offset="1" stop-color="${mixColor(limb, '#8a2a24', 0.4)}"/>`,
    `</linearGradient>`,
    `<radialGradient id="streak">`,
    `<stop offset="0" stop-color="${mixColor(f.sun, '#ffe6b0', 0.4)}" stop-opacity="0.7"/>`,
    `<stop offset="0.5" stop-color="${f.sun}" stop-opacity="0.18"/><stop offset="1" stop-color="${f.sun}" stop-opacity="0"/>`,
    `</radialGradient>`,
    // Spans a whole cloud in its own coordinates, so the light falls across the heap, not puff by puff.
    `<linearGradient id="cloudg" gradientUnits="userSpaceOnUse" x1="0" y1="-120" x2="0" y2="22">`,
    `<stop offset="0.2" stop-color="${cloudTopTone}"/><stop offset="1" stop-color="${mixColor(f.cloud, cloudUnder, 0.6 + 0.3 * low)}"/>`,
    `</linearGradient>`,
    `<linearGradient id="leaffar" x1="0.7" y1="0" x2="0.3" y2="1">`,
    `<stop offset="0" stop-color="${mixColor(treeFar, '#fff3b0', 0.12 * daylight)}"/><stop offset="1" stop-color="${mixColor(treeFar, '#0e1a12', 0.2)}"/>`,
    `</linearGradient>`,
    `<linearGradient id="leafnear" x1="0.7" y1="0" x2="0.3" y2="1">`,
    `<stop offset="0" stop-color="${mixColor(treeNear, '#fff3b0', 0.12 * daylight)}"/><stop offset="1" stop-color="${mixColor(treeNear, '#0e1a12', 0.2)}"/>`,
    `</linearGradient>`,
    `<radialGradient id="gshade"><stop offset="0" stop-color="#0e1a12" stop-opacity="${n(0.32 * daylight + 0.08)}"/><stop offset="1" stop-color="#0e1a12" stop-opacity="0"/></radialGradient>`,
    `<linearGradient id="haze" x1="0" y1="0" x2="0" y2="1">`,
    `<stop offset="0" stop-color="${f.skyBottom}" stop-opacity="0"/>`,
    `<stop offset="0.7" stop-color="${f.skyBottom}" stop-opacity="${n(0.55 * daylight)}"/>`,
    `<stop offset="1" stop-color="${f.skyBottom}" stop-opacity="0"/>`,
    `</linearGradient>`,
    `<linearGradient id="hillfar" x1="0" y1="0" x2="0" y2="1">`,
    `<stop offset="0" stop-color="${mixColor(f.hillFar, '#fff6d0', 0.18 * daylight)}"/><stop offset="1" stop-color="${mixColor(f.hillFar, '#0e1a12', 0.12)}"/>`,
    `</linearGradient>`,
    `<linearGradient id="hillnear" x1="0" y1="0" x2="0" y2="1">`,
    `<stop offset="0" stop-color="${mixColor(f.hillNear, '#fff6d0', 0.12 * daylight)}"/><stop offset="1" stop-color="${mixColor(f.hillNear, '#0e1a12', 0.18)}"/>`,
    `</linearGradient>`,
    `<radialGradient id="hilllight" gradientUnits="userSpaceOnUse" cx="${n(f.sunX)}" cy="760" r="1100">`,
    `<stop offset="0" stop-color="#fff4cf" stop-opacity="0.55"/><stop offset="0.5" stop-color="#fff4cf" stop-opacity="0.12"/>`,
    `<stop offset="1" stop-color="#0e1a12" stop-opacity="0.12"/>`,
    `</radialGradient>`,
    // Golden afternoon light, on the land and low sky only, so the clouds stay white.
    `<linearGradient id="goldwash" x1="0" y1="0" x2="0" y2="1"><stop offset="0.55" stop-color="#ffb020" stop-opacity="0"/><stop offset="0.85" stop-color="#ffb020" stop-opacity="0.12"/></linearGradient>`,
    `<linearGradient id="dew" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity="0"/><stop offset="0.6" stop-color="#ffffff" stop-opacity="0.7"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></linearGradient>`,
    `<radialGradient id="moonglow"><stop offset="0" stop-color="#f6efd6" stop-opacity="0.22"/><stop offset="1" stop-color="#f6efd6" stop-opacity="0"/></radialGradient>`,
    `<radialGradient id="firefly"><stop offset="0" stop-color="#fff4a0"/><stop offset="0.3" stop-color="#ffe066" stop-opacity="0.6"/><stop offset="1" stop-color="#ffd23f" stop-opacity="0"/></radialGradient>`,
    `<radialGradient id="edge" cx="0.5" cy="0.45" r="0.75"><stop offset="0.55" stop-color="#b23a3a" stop-opacity="0"/><stop offset="1" stop-color="#b23a3a" stop-opacity="0.55"/></radialGradient>`,
    `<radialGradient id="warm" cx="0.5" cy="0.45" r="0.75"><stop offset="0.6" stop-color="#e0803a" stop-opacity="0"/><stop offset="1" stop-color="#e0803a" stop-opacity="1"/></radialGradient>`,
    // Soft light as gradients, not filters. The sky has no filters at all:
    // a filter is worked out again on every step of anything that moves
    // near it, and that kept the app busy for an idle window.
    `<radialGradient id="cloudhi" cx="0.6" cy="${n(mix(0.3, 0.85, low))}" r="0.5">`,
    `<stop offset="0" stop-color="${cloudLight}"/><stop offset="0.45" stop-color="${cloudLight}" stop-opacity="0.5"/>`,
    `<stop offset="1" stop-color="${cloudLight}" stop-opacity="0"/>`,
    `</radialGradient>`,
    `<radialGradient id="wispg"><stop offset="0" stop-color="${cloudLight}"/><stop offset="0.5" stop-color="${cloudLight}" stop-opacity="0.45"/><stop offset="1" stop-color="${cloudLight}" stop-opacity="0"/></radialGradient>`,
    ...(['far', 'near'] as const).map(k =>
      `<radialGradient id="lit${k}" cx="0.68" cy="0.2" r="0.5"><stop offset="0" stop-color="${mixColor(k === 'near' ? treeNear : treeFar, '#fff3b0', 0.34)}"/><stop offset="1" stop-color="${mixColor(k === 'near' ? treeNear : treeFar, '#fff3b0', 0.34)}" stop-opacity="0"/></radialGradient>`),
    CLOUDS.map(([, , , seed], i) => `<g id="cl${i}">${cloudPuffs(seed)}</g>`).join(''),
    [0, 1, 2].map(i => `<g id="cr${i}">${crownPuffs(41 + i * 17)}</g>`).join(''),
    `<path id="tuft0" d="${tuftPath(5, 13)}"/><path id="tuft1" d="${tuftPath(13, 15)}"/>`,
    `<path id="trunk" d="M-6 4 Q-2.8 2.5 -2.4 -2 L-1.2 -24 L1.2 -24 L2.4 -2 Q2.8 2.5 6 4 Z M-0.6 -16 L-7 -27 L-5.8 -28 L0.4 -19 Z M0.4 -18 L6.5 -30 L7.6 -29 L1.2 -15 Z"/>`,
    `</defs>`,
    `<!-- sky -->`,
    layer('xMid', `<rect width="1600" height="1000" fill="url(#sky)"/>` + starMarkup),
    layer('xMin', moon),
    `<!-- sun -->`,
    // The sun's own layer, moved across by the rule above (the top level has no
    // viewBox, so a percentage there is of the window's width).
    // overflow: the glow reaches past the layer's old edge once moved.
    sunMarkup === '' ? '' : `<g class="sun"><svg width="100%" height="100%" overflow="visible" viewBox="0 0 1600 1000" preserveAspectRatio="xMaxYMid slice">${sunMarkup}</svg></g>`,
    `<!-- clouds -->`,
    layer('xMid', [
    wisps,
    CLOUDS.map(cloud).join(''),
    `<!-- hills -->`,
    `<path d="M0 770 C 220 720 420 735 640 755 S 1040 705 1260 730 S 1500 745 1600 735 L 1600 1000 L 0 1000 Z" fill="${hillDistant}"/>`,
    daylight > 0 ? `<rect y="640" width="1600" height="200" fill="url(#haze)"/>` : '',
    dew > 0 ? `<rect y="745" width="1600" height="110" fill="url(#dew)" opacity="${n(dew)}"/>` : '',
    `<path d="${FAR_HILL}" fill="url(#hillfar)"/>`,
    farTrees,
    dew > 0 ? `<rect y="830" width="1600" height="80" fill="url(#dew)" opacity="${n(0.8 * dew)}"/>` : '',
    `<path d="${NEAR_HILL}" fill="url(#hillnear)"/>`,
    hillLight,
    nearTrees,
    flowers,
    fireflies,
    `<!-- mood -->`,
    // Golden afternoon light over everything.
    warmth > 0 ? `<rect width="1600" height="1000" fill="url(#goldwash)" opacity="${n(warmth)}"/>` : '',
    warmVeil > 0 ? `<rect width="1600" height="1000" fill="url(#warm)" opacity="${n(warmVeil)}"/>` : '',
    // A still red edge at 90%, matched by a still red halo behind the bar sun.
    urgent ? `<rect width="1600" height="1000" fill="url(#edge)" opacity="0.8"/>` : '',
    `<rect class="veil" width="1600" height="1000" fill="#0b0f22"/>`,
    ].join('')),
    `</svg>`,
  ].join('')
}

// The small sun in the bar above the prompt: it sinks towards its horizon as
// the context fills and takes the sky's colour for the moment. It holds still
// and from 90% a red halo sits behind it. The halo is still on purpose: a
// pulse, even a stepped one, kept the app redrawing the frosted glass over the
// sky (about 40% of a core smooth, 16% stepped, measured on 6 Dec 2026).
export const barSunSvg = (fill: number, mood: Mood = 'vivid'): string => {
  if (mood !== 'calm') {
    const f = frameAt(fill)
    return barSun(fill, f.sun, f.hillNear, 0.7)
  }
  // Calm's pale sun, deepened a little so it shows on the frosted glass.
  const c = calmAt(fill)
  return barSun(fill, mixColor(c.sun, '#e0b060', 0.35), c.near, 0)
}

const barSun = (fill: number, sun: string, line: string, gold: number): string => {
  const p = clamp(fill)
  const urgent = fill >= 0.9
  const cy = 6 + p * 10
  const daylight = daylightAt(p)
  const f = { sun, hillNear: line }
  const disc = mixColor(f.sun, '#ffd64d', gold * daylight)
  const lift = mixColor(disc, mixColor('#ffd9a0', '#fff3c0', daylight), 0.8)

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 22" width="28" height="22">`,
    `<defs>`,
    `<radialGradient id="halo"><stop offset="0" stop-color="${f.sun}" stop-opacity="0.6"/><stop offset="1" stop-color="${f.sun}" stop-opacity="0"/></radialGradient>`,
    `<radialGradient id="alarm"><stop offset="0.3" stop-color="#d0463b" stop-opacity="0.9"/><stop offset="1" stop-color="#d0463b" stop-opacity="0"/></radialGradient>`,
    // The sky's sun in small: one golden colour, a soft edge and a faint lighter patch off centre.
    `<radialGradient id="body"><stop offset="0" stop-color="${disc}"/><stop offset="0.86" stop-color="${disc}"/><stop offset="1" stop-color="${disc}" stop-opacity="0"/></radialGradient>`,
    `<radialGradient id="lift" cx="0.38" cy="0.36" r="0.6"><stop offset="0" stop-color="${lift}" stop-opacity="0.5"/><stop offset="1" stop-color="${lift}" stop-opacity="0"/></radialGradient>`,
    `<clipPath id="above"><rect width="28" height="17"/></clipPath>`,
    `</defs>`,
    urgent ? `<circle cx="14" cy="${n(cy)}" r="11" fill="url(#alarm)" opacity="0.75"/>` : '',
    `<g clip-path="url(#above)">`,
    `<circle cx="14" cy="${n(cy)}" r="9" fill="url(#halo)"/>`,
    `<circle cx="14" cy="${n(cy)}" r="5.6" fill="url(#body)"/>`,
    `<circle cx="14" cy="${n(cy)}" r="5" fill="url(#lift)"/>`,
    `</g>`,
    `<path d="M3 17 H25" stroke="${f.hillNear}" stroke-width="1.4" stroke-linecap="round"/>`,
    `</svg>`,
  ].join('')
}

// The soft glow behind the bar's sun and dots: the sky's sun colour, brightest
// at the sun and fading out along the dots. Still; it changes with the stage.
export const GLOW_W = 150

export const barGlowSvg = (fill: number, mood: Mood = 'vivid'): string =>
  barGlow(fill, mood === 'calm' ? mixColor(calmAt(fill).sun, '#e0b060', 0.35) : frameAt(fill).sun)

const barGlow = (fill: number, sun: string): string => {
  const f = { sun }
  const strength = 0.42 + 0.2 * clamp((fill - 0.5) / 0.4)

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${GLOW_W} 22" width="${GLOW_W}" height="22">`,
    `<defs><radialGradient id="glow" gradientUnits="userSpaceOnUse" cx="14" cy="11" r="${GLOW_W - 6}" gradientTransform="translate(14 11) scale(1 0.16) translate(-14 -11)">`,
    `<stop offset="0" stop-color="${f.sun}" stop-opacity="${n(strength)}"/>`,
    `<stop offset="0.35" stop-color="${f.sun}" stop-opacity="${n(strength * 0.45)}"/>`,
    `<stop offset="1" stop-color="${f.sun}" stop-opacity="0"/>`,
    `</radialGradient></defs>`,
    `<rect width="${GLOW_W}" height="22" fill="url(#glow)"/>`,
    `</svg>`,
  ].join('')
}

// ---------------------------------------------------------------------------
// Calm: Still Morning. Its own scene, not a recolour: fewer things and more
// space. Long flat layers of land fade into mist above still water, one
// slender tree stands on the near bank, and a pale sun glows rather than
// shines. The sun keeps Vivid's path and its place beside the panel. Morning
// is cool and misty; by afternoon the mist has lifted, the light is honey and
// the water glints under the sun; sunset goes lavender to peach; dusk is a
// quiet indigo with a moon and a red horizon, and the same red edge at 90%.

type CalmFrame = {
  at: number
  skyTop: string
  skyMid: string
  skyBottom: string
  sun: string
  halo: string
  far: string
  mid: string
  near: string
  mist: string
  mistA: number
  lakeTop: string
  lakeBottom: string
  tree: string
}

const CALM_FRAMES: CalmFrame[] = [
  { at: 0, skyTop: '#a8bfd8', skyMid: '#d6e0e8', skyBottom: '#f4ece0', sun: '#fff0cc', halo: '#fff3dc',
    far: '#cdd6e0', mid: '#bccbc6', near: '#a2b6a9', mist: '#f7f2ea', mistA: 0.85, lakeTop: '#e4e6e6', lakeBottom: '#c6d4de', tree: '#8ea597' },
  { at: 0.3, skyTop: '#a2bbd6', skyMid: '#d4dfe4', skyBottom: '#f6eedc', sun: '#ffe9b8', halo: '#fff0d2',
    far: '#c8d2da', mid: '#b8c8c0', near: '#9db3a2', mist: '#f7f1e4', mistA: 0.72, lakeTop: '#e6e6e0', lakeBottom: '#c5d2da', tree: '#89a292' },
  { at: 0.55, skyTop: '#93b3d0', skyMid: '#dcddd2', skyBottom: '#f6dcae', sun: '#ffd895', halo: '#ffe9c0',
    far: '#b9c4bd', mid: '#a9bb96', near: '#8fa77e', mist: '#f6e8cc', mistA: 0.2, lakeTop: '#eedcbc', lakeBottom: '#c4ccc2', tree: '#7b9670' },
  { at: 0.74, skyTop: '#a6b0cc', skyMid: '#e2d2c4', skyBottom: '#f4d4a8', sun: '#fbd29a', halo: '#fde2c0',
    far: '#c2b6b8', mid: '#b0a8a2', near: '#98968c', mist: '#f3e0cc', mistA: 0.35, lakeTop: '#ead4bc', lakeBottom: '#c8bcbc', tree: '#858a7e' },
  { at: 0.8, skyTop: '#b3b3d3', skyMid: '#e6c4ba', skyBottom: '#f2d0ac', sun: '#f6b98a', halo: '#fbdcc0',
    far: '#c7b4c0', mid: '#b3a2b0', near: '#978d9c', mist: '#f3e2d6', mistA: 0.45, lakeTop: '#e3cfc8', lakeBottom: '#c9b7bc', tree: '#857c8e' },
  { at: 0.9, skyTop: '#3c4270', skyMid: '#6c6590', skyBottom: '#c4605a', sun: '#d0463b', halo: '#c9645a',
    far: '#555a82', mid: '#454b72', near: '#363c5f', mist: '#7a7699', mistA: 0.45, lakeTop: '#4c4f78', lakeBottom: '#323756', tree: '#2e3352' },
  { at: 1, skyTop: '#262b52', skyMid: '#3e3f6a', skyBottom: '#8a4a52', sun: '#a5352a', halo: '#7a3a40',
    far: '#3a3e62', mid: '#30345a', near: '#262a48', mist: '#55557a', mistA: 0.4, lakeTop: '#33365a', lakeBottom: '#1f2240', tree: '#1e2240' },
]

export const calmAt = (fill: number): CalmFrame => {
  const p = clamp(fill)
  let i = 0
  while (i < CALM_FRAMES.length - 2 && p > CALM_FRAMES[i + 1].at) i++
  const a = CALM_FRAMES[i]
  const b = CALM_FRAMES[i + 1]
  const t = clamp((p - a.at) / (b.at - a.at))
  const out = { at: p } as CalmFrame
  for (const k of Object.keys(a) as (keyof CalmFrame)[]) {
    if (k === 'at') continue
    ;(out as any)[k] = typeof a[k] === 'number' ? mix(a[k] as number, b[k] as number, t) : mixColor(a[k] as string, b[k] as string, t)
  }
  return out
}

// The water's edge: the sun sets into the banks above it and is gone below it.
const WATER = 800
const CALM_FAR = 'M0 752 C 300 736 600 742 900 750 S 1400 760 1600 752 L 1600 1000 L 0 1000 Z'
const CALM_MID = 'M0 778 C 400 768 800 772 1200 779 S 1500 782 1600 777 L 1600 1000 L 0 1000 Z'
const CALM_NEAR = `M0 ${WATER - 2} C 400 ${WATER - 7} 900 ${WATER - 4} 1600 ${WATER - 2} L 1600 1000 L 0 1000 Z`
const CALM_STARS = STARS.filter((_, i) => i % 2 === 0)
// Glints on the water under the afternoon sun, as offsets from it.
const GLINTS: [number, number, number][] = (() => {
  const rand = rng(11)
  return Array.from({ length: 22 }, () => {
    const y = WATER + 20 + rand() * 170
    const spread = 40 + (y - WATER) * 0.45
    return [Math.round((rand() - 0.5) * 2 * spread), Math.round(y), Math.round((10 + rand() * 30) * (y - WATER) / 150 + 6)] as [number, number, number]
  })
})()

// The Calm tree's crown: a tall, narrow poplar-like shape made of leaf
// clumps around (0, -125), loose enough that bits of sky show through, with
// small clumps on the rim so the outline is leafy rather than a smooth oval.
const CALM_CROWN: string = (() => {
  const rand = rng(53)
  const out: [number, number, number][] = []
  for (let i = 0; i < 16; i++) {
    const t = i / 15
    const y = -52 - t * 150
    // Widest a third of the way up, tapering to a soft point.
    const half = 30 * Math.sin(Math.PI * Math.min(1, 0.15 + t * 0.95)) + 4
    const x = (rand() - 0.5) * half * 0.9 + (t - 0.5) * 3
    out.push([x, y, half * (0.62 + rand() * 0.25)])
  }
  for (let i = 0; i < 30; i++) {
    const t = rand()
    const y = -56 - t * 146
    const half = 30 * Math.sin(Math.PI * Math.min(1, 0.15 + t * 0.95)) + 4
    const side = rand() < 0.5 ? -1 : 1
    out.push([side * half * (0.75 + rand() * 0.3), y + (rand() - 0.5) * 8, 4 + rand() * 5])
  }
  return out.map(([x, y, r]) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}"/>`).join('')
})()

// Reeds and grass at the tree's foot, so it doesn't end in a ruled line.
const CALM_REEDS: string = (() => {
  const rand = rng(67)
  let d = ''
  for (let x = -38; x < 40; x += 2 + rand() * 2.5) {
    const h = 4 + rand() * (Math.abs(x) < 14 ? 6 : 12)
    const lean = (rand() - 0.5) * 4
    d += `M${n(x)} 3 L${n(x + lean + 0.5)} ${n(3 - h)} L${n(x + 1.4)} 3 Z `
  }
  return d.trim()
})()

const calmScene = (fill: number, panePx = 0): string => {
  const f = frameAt(fill)
  const c = calmAt(fill)
  const p = clamp(fill, 0, 1.2)
  const stars = clamp((p - 0.87) / 0.1)
  const urgent = p >= 0.9
  const daylight = daylightAt(p)
  const glints = clamp((p - 0.35) / 0.15) * clamp((0.78 - p) / 0.08)
  const R = f.sunR * 1.2
  const sx = f.sunX
  const sy = f.sunY

  // The sun: a soft disc in a wide, faint glow. No rays. By day it is warm
  // butter with a lighter centre and a slightly deeper rim, like real light
  // through morning haze, rather than a flat white coin; a broad, very faint
  // warm wash around it tints the sky the way low sun does.
  const sunEdge = mixColor(c.sun, '#f2b866', 0.35 * daylight)
  const sunCore = mixColor(c.sun, '#fffaf0', 0.5 * daylight)
  const sun =
    `<circle cx="${n(sx)}" cy="${n(sy)}" r="${n(R * 14)}" fill="url(#cwarm)" opacity="${n(daylight * clamp((0.82 - p) / 0.1))}"/>` +
    `<circle cx="${n(sx)}" cy="${n(sy)}" r="${n(R * 9)}" fill="url(#chalofar)" opacity="${n(f.glow)}"/>` +
    `<circle cx="${n(sx)}" cy="${n(sy)}" r="${n(R * 4)}" fill="url(#chalo)" opacity="${n(f.glow)}"/>` +
    `<circle cx="${n(sx)}" cy="${n(sy)}" r="${n(R)}" fill="url(#cdisc)"/>`
  // Its reflection, kept below the water's edge, with glints in the afternoon.
  const reflection =
    `<g clip-path="url(#below)">` +
    `<ellipse cx="${n(sx)}" cy="${n(WATER + Math.max(WATER - sy, 50) * 0.5)}" rx="${n(R * 1.3)}" ry="${n(Math.max(R * 2.4, (WATER - sy) * 0.7))}" fill="url(#crefl)" opacity="${n(0.4 + 0.6 * daylight)}"/>` +
    (glints > 0
      ? `<g fill="#fffaf0" opacity="${n(0.8 * glints)}">` +
        GLINTS.map(([dx, y, w]) => `<rect x="${n(sx + dx - w / 2)}" y="${y}" width="${w}" height="2" rx="1"/>`).join('') +
        `</g>`
      : '') +
    `</g>`
  const sunLayer = (body: string) =>
    `<g class="sun"><svg width="100%" height="100%" overflow="visible" viewBox="0 0 1600 1000" preserveAspectRatio="xMaxYMid slice">${body}</svg></g>`

  const moon = stars <= 0 ? '' :
    `<g opacity="${n(stars)}">` +
    `<circle cx="300" cy="170" r="110" fill="url(#moonglow)"/>` +
    `<mask id="crescent"><rect width="1600" height="1000" fill="#000"/><circle cx="300" cy="170" r="30" fill="#fff"/><circle cx="313" cy="161" r="27" fill="#000"/></mask>` +
    `<rect width="1600" height="1000" fill="#ece8f2" mask="url(#crescent)"/></g>`
  const starMarkup = stars <= 0 ? '' :
    `<g opacity="${n(0.7 * stars)}" fill="#e8e6f2">` + CALM_STARS.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${n(r * 0.7)}"/>`).join('') + `</g>`

  // One slender tree on the near bank, left of the chat, and its faint
  // reflection. A tapering trunk with a slight lean and two thin limbs, a tall
  // crown of leaf clumps with gaps of sky between them, shaded on the left and
  // touched with light on the sun's side by day, and a few reeds at its foot.
  const treeShade = mixColor(c.tree, '#2a3340', 0.22)
  const treeLit = mixColor(c.tree, mixColor('#f6f0d8', c.sun, 0.5), 0.3 * daylight)
  const treeBody = (dy: number, flip: boolean) => {
    const t = `translate(${TREE_X} ${WATER + dy})${flip ? ' scale(1 -1)' : ''}`
    return (
      `<g transform="${t}">` +
      `<use href="#ctrunk" fill="${mixColor(c.tree, '#3a3a36', 0.3)}"/>` +
      `<use href="#ccrown" fill="${treeShade}" transform="translate(-3 2)"/>` +
      `<use href="#ccrown" fill="${c.tree}"/>` +
      (daylight > 0 ? `<use href="#ccrown" fill="url(#ctreelit)" opacity="${n(0.85 * daylight)}"/>` : '') +
      `<use href="#creeds" fill="${mixColor(c.near, '#2a3340', 0.18)}"/>` +
      `</g>`
    )
  }
  const tree =
    treeBody(0, false) +
    `<g opacity="0.16" clip-path="url(#below)">${treeBody(4, true)}</g>`

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%">`,
    `<style>`,
    `.veil { opacity: 0; }`,
    `.sun { transform-box: view-box; transform: translateX(${sunShift(panePx, f.sunX)}); }`,
    `.tree { transform-box: view-box; transform: translateX(${treeShift(panePx)}); }`,
    `@media (prefers-color-scheme: dark) { .veil { opacity: ${n(0.32 * (1 - stars))}; } }`,
    `</style>`,
    `<defs>`,
    `<linearGradient id="csky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.skyTop}"/><stop offset="0.5" stop-color="${c.skyMid}"/><stop offset="0.8" stop-color="${c.skyBottom}"/></linearGradient>`,
    `<radialGradient id="chalo">${bell(c.halo, 0.8, 0.4)}</radialGradient>`,
    `<radialGradient id="chalofar">${bell(c.halo, 0.35, 0.5)}</radialGradient>`,
    `<radialGradient id="cdisc"><stop offset="0" stop-color="${sunCore}"/><stop offset="0.55" stop-color="${c.sun}"/><stop offset="0.88" stop-color="${sunEdge}"/><stop offset="1" stop-color="${sunEdge}" stop-opacity="0"/></radialGradient>`,
    `<radialGradient id="cwarm">${bell('#ffd49a', 0.22, 0.55)}</radialGradient>`,
    `<radialGradient id="crefl"><stop offset="0" stop-color="${c.halo}" stop-opacity="0.7"/><stop offset="1" stop-color="${c.halo}" stop-opacity="0"/></radialGradient>`,
    `<radialGradient id="cwisp"><stop offset="0" stop-color="${mixColor(c.skyBottom, '#ffffff', 0.6)}" stop-opacity="0.7"/><stop offset="1" stop-color="${c.skyBottom}" stop-opacity="0"/></radialGradient>`,
    `<linearGradient id="cmist" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.mist}" stop-opacity="0"/><stop offset="0.6" stop-color="${c.mist}" stop-opacity="${n(c.mistA)}"/><stop offset="1" stop-color="${c.mist}" stop-opacity="0"/></linearGradient>`,
    `<linearGradient id="lake" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.skyBottom}"/><stop offset="0.45" stop-color="${c.lakeTop}"/><stop offset="1" stop-color="${c.lakeBottom}"/></linearGradient>`,
    `<radialGradient id="moonglow"><stop offset="0" stop-color="#ece8f2" stop-opacity="0.2"/><stop offset="1" stop-color="#ece8f2" stop-opacity="0"/></radialGradient>`,
    `<radialGradient id="edge" cx="0.5" cy="0.45" r="0.75"><stop offset="0.55" stop-color="#b23a3a" stop-opacity="0"/><stop offset="1" stop-color="#b23a3a" stop-opacity="0.5"/></radialGradient>`,
    `<clipPath id="below"><rect y="${WATER}" width="1600" height="${1000 - WATER}"/></clipPath>`,
    `<radialGradient id="ctreelit" cx="0.78" cy="0.3" r="0.7"><stop offset="0" stop-color="${treeLit}"/><stop offset="1" stop-color="${treeLit}" stop-opacity="0"/></radialGradient>`,
    `<g id="ccrown">${CALM_CROWN}</g>`,
    `<path id="ctrunk" d="M-4.5 2 Q-3 -20 -2 -60 L-1 -150 L1.2 -150 L2.4 -60 Q3.5 -20 5 2 Z M-1.2 -84 Q-10 -98 -17 -112 L-15.5 -113 Q-8 -101 0.2 -90 Z M1.2 -104 Q9 -116 15 -132 L16.4 -131 Q11 -114 1.6 -98 Z"/>`,
    `<path id="creeds" d="${CALM_REEDS}"/>`,
    `</defs>`,
    `<!-- sky -->`,
    layer('xMid', `<rect width="1600" height="1000" fill="url(#csky)"/>` + starMarkup),
    layer('xMin', moon),
    `<!-- sun -->`,
    sunLayer(sun),
    `<!-- land and water -->`,
    layer('xMid', [
      `<g fill="url(#cwisp)" opacity="${n(0.5 + 0.5 * daylight)}"><ellipse cx="330" cy="220" rx="380" ry="9"/><ellipse cx="1000" cy="150" rx="300" ry="7"/><ellipse cx="800" cy="330" rx="420" ry="6"/></g>`,
      `<path d="${CALM_FAR}" fill="${c.far}"/>`,
      `<rect y="690" width="1600" height="100" fill="url(#cmist)"/>`,
      `<path d="${CALM_MID}" fill="${c.mid}"/>`,
      `<rect y="735" width="1600" height="75" fill="url(#cmist)"/>`,
      `<path d="${CALM_NEAR}" fill="${c.near}"/>`,
      `<rect y="${WATER}" width="1600" height="${1000 - WATER}" fill="url(#lake)"/>`,
      `<g fill="${c.mist}" opacity="0.5"><rect x="120" y="${WATER + 34}" width="520" height="1.5"/><rect x="380" y="${WATER + 76}" width="480" height="1.5"/><rect x="900" y="${WATER + 120}" width="440" height="1.5"/><rect x="1080" y="${WATER + 170}" width="400" height="1.5"/></g>`,
    ].join('')),
    // The tree's own layer, kept by the left edge and moved clear of the chat by the rule above.
    `<g class="tree"><svg width="100%" height="100%" overflow="visible" viewBox="0 0 1600 1000" preserveAspectRatio="xMinYMid slice">${tree}</svg></g>`,
    sunLayer(reflection),
    `<!-- mood -->`,
    layer('xMid',
      (urgent ? `<rect width="1600" height="1000" fill="url(#edge)" opacity="0.8"/>` : '') +
      `<rect class="veil" width="1600" height="1000" fill="#0b0f22"/>`),
    `</svg>`,
  ].join('')
}
