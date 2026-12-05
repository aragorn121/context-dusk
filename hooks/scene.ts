// The day-into-night sky. `fill` is how far the session is along the way to
// auto-compact, 0 to 1 (and a little past it). The sky is drawn from five keyframes:
// morning (0), afternoon (0.5), late afternoon (0.74), sunset (0.8), dusk (0.9)
// and night (1).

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
    skyTop: '#4ea4e3', skyMid: '#9fd2f2', skyWarm: '#eaf6f4', skyBottom: '#fff0c4',
    sunX: 1330, sunY: 190, sunR: 60, sun: '#fff3a8', glow: 0.8,
    hillFar: '#97cc84', hillNear: '#62ab62', cloud: '#ffffff', cloudOpacity: 0.95,
  },
  {
    at: 0.5,
    skyTop: '#3f95d8', skyMid: '#97cbec', skyWarm: '#fdf3dc', skyBottom: '#ffdc94',
    sunX: 1265, sunY: 430, sunR: 64, sun: '#ffd85a', glow: 0.85,
    hillFar: '#a9d378', hillNear: '#74b356', cloud: '#fff8ea', cloudOpacity: 0.93,
  },
  {
    at: 0.74,
    skyTop: '#4a8fd0', skyMid: '#a3cbe6', skyWarm: '#ffe6bf', skyBottom: '#ffb868',
    sunX: 1230, sunY: 590, sunR: 70, sun: '#ffb340', glow: 0.9,
    hillFar: '#bccb5e', hillNear: '#8eae48', cloud: '#ffe7c4', cloudOpacity: 0.9,
  },
  {
    at: 0.8,
    skyTop: '#3c3f8f', skyMid: '#b65f7e', skyWarm: '#ff9a5c', skyBottom: '#ffc172',
    sunX: 1200, sunY: 690, sunR: 86, sun: '#ff6a2a', glow: 1,
    hillFar: '#5a3a5c', hillNear: '#2e2238', cloud: '#f7a48a', cloudOpacity: 0.8,
  },
  {
    at: 0.9,
    skyTop: '#161b44', skyMid: '#35295a', skyWarm: '#7a3150', skyBottom: '#c0473a',
    sunX: 1180, sunY: 800, sunR: 84, sun: '#c4452f', glow: 0.35,
    hillFar: '#271f3c', hillNear: '#171326', cloud: '#3e3258', cloudOpacity: 0.2,
  },
  {
    at: 1,
    skyTop: '#0a0e26', skyMid: '#1b1a3e', skyWarm: '#3a1e3e', skyBottom: '#7a2a35',
    sunX: 1170, sunY: 900, sunR: 84, sun: '#a5352a', glow: 0.12,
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
// A time in seconds, exact to the tick (n would round 0.125 to 0.1).
const sec = (x: number) => `${+x.toFixed(4)}s`

// Sun rays at uneven angles, lengths and widths, each shimmering on its own
// beat: light through haze, not spokes.
const RAYS: [number, number, number, number][] = (() => {
  const rand = rng(31)
  const out: [number, number, number, number][] = []
  let angle = rand() * 20
  while (angle < 360) {
    out.push([Math.round(angle), 3.6 + rand() * 3.8, 0.12 + rand() * 0.34, Math.floor(rand() * 4)])
    angle += 17 + rand() * 26
  }

  return out
})()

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
  // again every time the cloud steps, which is what made the sky heavy.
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

// Clouds: where each sits, its size, its shape, and how far through its
// crossing it starts. Bigger, lower clouds are nearer and cross faster.
const CLOUDS: [number, number, number, number][] = [
  [250, 190, 1.25, 3],
  [760, 120, 0.9, 11],
  [1080, 300, 1.05, 5],
  [480, 380, 0.7, 17],
  [1420, 100, 0.62, 23],
]
const CROSS_FROM = -380
const CROSS_TO = 1980
// How long a cloud of size 1 takes to cross; bigger, nearer clouds cross faster.
// Slow, so each step is small: about a point every step.
const CLOUD_CROSSING = 900
// Clouds step every second tick, four times a second.
const CLOUD_TICKS = 2
// The two high wisps cross slower still, stepping twice a second.
const WISPS = [2700, 3300]
const WISP_TICKS = 4

// One shared beat. Every moving part changes only on a tick of the beat,
// BEAT times a second, stepping every tick or every few ticks. Durations,
// delays and keyframe segments are whole numbers of ticks, so the changes
// across the sky land together and it redraws at most BEAT times a second.
// The fastest part sets the redraw rate for the whole sky, clouds and all,
// which is most of what keeps it light on the CPU.
// With no birds, nothing steps faster than every second tick, so the sky
// redraws at most four times a second.
export const BEAT = 8
const onBeat = (seconds: number) => Math.round(seconds * BEAT) / BEAT
// A stepped timing for a keyframe segment of `seconds`, changing every `ticks` ticks.
const steps = (seconds: number, ticks = 1) => `steps(${Math.max(1, Math.round((seconds * BEAT) / ticks))})`

const FIREFLIES: [number, number][] = [
  [70, 850], [150, 830], [210, 870], [120, 905], [1480, 840], [1545, 860], [1430, 880], [1500, 915],
]

// `now` (milliseconds) keeps the clouds where they were across
// redraws, rather than every percent starting them over.
export const sceneSvg = (fill: number, now = 0): string => {
  const f = frameAt(fill)
  const p = clamp(fill, 0, 1.2)
  const t = now / 1000
  const stars = clamp((p - 0.87) / 0.1)
  const warmVeil = p >= 0.8 && p < 0.9 ? 0.05 : 0
  const urgent = p >= 0.9
  const daylight = daylightAt(p)
  // How low the sun is: 0 by day, 1 at sunset. Clouds lit from below, a
  // flattened disc and a band of light along the horizon follow it.
  const low = clamp((p - 0.55) / 0.27)
  const sunlit = clamp((0.78 - p) / 0.2) * 0.55
  const flies = clamp((p - 0.86) / 0.06)
  // A negative delay that places a looping animation where it would be now.
  // It lands on a tick, so the part keeps to the shared beat.
  const at = (dur: number, offset: number) => `-${sec(onBeat((((t + offset) % dur) + dur) % dur) % dur)}`

  // Sun: limb-darkened disc, a corona that falls off smoothly, a wide bloom,
  // soft rays by day and a band of light along the horizon as it sets.
  const heart = mixColor(f.sun, '#fffef6', 0.75 * daylight + 0.15)
  const rim = mixColor(f.sun, '#b8461c', 0.18 + 0.2 * low)
  const flat = 1 - 0.08 * clamp((f.sunY - 640) / 160)
  const ray = (angle: number, length: number, width: number, phase: number) =>
    `<g class="ray q${phase}" transform="rotate(${angle})">` +
    [1, 0.55, 0.25]
      .map(k => `<path d="M0 0 L ${n(f.sunR * length)} -${n(f.sunR * width * k)} L ${n(f.sunR * length)} ${n(f.sunR * width * k)} Z"/>`)
      .join('') +
    `</g>`
  const rays = daylight <= 0 ? '' :
    `<g transform="translate(${n(f.sunX)} ${n(f.sunY)})" opacity="${n(0.2 * daylight)}"><g class="rays" fill="url(#ray)">` +
    RAYS.map(([a, l, w, q]) => ray(a, l, w, q)).join('') +
    `</g></g>`
  const streak = low <= 0 ? '' :
    `<ellipse cx="${n(f.sunX)}" cy="${n(f.sunY + 10)}" rx="${n(f.sunR * 10)}" ry="${n(f.sunR * 0.9)}" fill="url(#streak)" opacity="${n(low * clamp((0.95 - p) / 0.1))}"/>`
  const sunMarkup =
    `<circle cx="${n(f.sunX)}" cy="${n(f.sunY)}" r="${n(f.sunR * 9)}" fill="url(#bloom)" opacity="${n(f.glow)}"/>` +
    streak +
    rays +
    `<circle class="glow" cx="${n(f.sunX)}" cy="${n(f.sunY)}" r="${n(f.sunR * 3.4)}" fill="url(#corona)" opacity="${n(f.glow)}"/>` +
    `<g transform="translate(${n(f.sunX)} ${n(f.sunY)}) scale(1 ${n(flat)})"><circle r="${n(f.sunR)}" fill="url(#disc)"/></g>`

  // Clouds: three passes of one heap (shadowed underside, the body lit puff by
  // puff, a soft highlight towards the sun), with a faint halo for a soft edge.
  const cloudLight = mixColor('#ffffff', mixColor(f.sun, '#ffe9c8', 0.45), low)
  const cloudUnder = mixColor(mixColor(f.cloud, f.skyTop, 0.4), mixColor(mixColor(f.skyBottom, f.sun, 0.35), '#ffd9a8', 0.35), low * 0.85)
  // By day the tops catch the light; as the sun sinks the tops dim and the undersides glow.
  const cloudTopTone = mixColor(f.cloud, f.skyTop, 0.38 * low)
  const lx = 7
  // The highlight sits high by day and slides to a glow along the base at sunset.
  const ly = mix(-6, 2, low)
  const cloud = ([x, y, s, seed]: [number, number, number, number], i: number) => {
    // Whole seconds, so the crossing keeps to the beat.
    const dur = Math.round(CLOUD_CROSSING / s)
    const start = (x - CROSS_FROM) / (CROSS_TO - CROSS_FROM)

    return (
      `<g transform="translate(${x} ${y})"><g class="cross" style="animation-name:cross${i};animation-duration:${sec(dur)};animation-delay:${at(dur, start * dur)};animation-timing-function:${steps(dur, CLOUD_TICKS)}">` +
      `<g transform="scale(${s})" opacity="${n(f.cloudOpacity)}">` +
      // A faint, slightly larger copy stands in for the soft edge a blur gave.
      `<use href="#cl${i}" fill="${cloudTopTone}" opacity="0.3" transform="translate(0 -2) scale(1.05)"/>` +
      `<use href="#cl${i}" fill="${cloudUnder}" transform="translate(0 7)"/>` +
      `<use href="#cl${i}" fill="url(#cloudg)"/>` +
      `<use href="#cl${i}" fill="url(#cloudhi)" opacity="${n(0.75 - 0.25 * low)}" transform="translate(${lx} ${n(ly)})"/>` +
      `</g></g></g>`
    )
  }
  const wisps = daylight <= 0 ? '' :
    `<g opacity="${n(0.5 * daylight * f.cloudOpacity)}" fill="url(#wispg)">` +
    `<g class="cross" style="animation-name:wisp0;animation-duration:${sec(WISPS[0])};animation-delay:${at(WISPS[0], 800)};animation-timing-function:${steps(WISPS[0], WISP_TICKS)}"><ellipse cx="600" cy="70" rx="280" ry="13"/><ellipse cx="700" cy="90" rx="170" ry="9"/><ellipse cx="520" cy="80" rx="120" ry="6"/></g>` +
    `<g class="cross" style="animation-name:wisp1;animation-duration:${sec(WISPS[1])};animation-delay:${at(WISPS[1], 2100)};animation-timing-function:${steps(WISPS[1], WISP_TICKS)}"><ellipse cx="1250" cy="150" rx="230" ry="11"/><ellipse cx="1330" cy="164" rx="110" ry="6"/></g>` +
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
      `<ellipse cx="-8" cy="2" rx="${hasTrunk ? 24 : 20}" ry="4" fill="url(#gshade)"/>` +
      (hasTrunk ? `<use href="#trunk" fill="${mixColor(color, '#2a1d12', 0.45)}"/>` : '') +
      `<g><g${lift}>` +
      `<use href="#cr${shape}" fill="${mixColor(color, '#0e1a12', 0.3)}" transform="translate(-2 3)"/>` +
      `<use href="#cr${shape}" fill="url(#${isNear ? 'leafnear' : 'leaffar'})"/>` +
      (sunlit > 0
        ? `<use href="#cr${shape}" fill="url(#${isNear ? 'litnear' : 'litfar'})" opacity="${n(sunlit * 0.95)}"/>`
        : '') +
      `</g></g>` +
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

  // Light on the land: a warm wash from the sun's side by day, gone by sunset.
  const landLight = clamp((0.8 - p) / 0.12)
  const hillLight = landLight <= 0 ? '' : `<path d="${FAR_HILL}" fill="url(#hilllight)" opacity="${n(0.5 * landLight)}"/>`
  const hillDistant = mixColor(f.hillFar, f.skyMid, 0.55)

  // Night: a thin crescent moon, twinkling stars and now and then a shooting star.
  const moon = stars <= 0 ? '' :
    `<g opacity="${n(stars)}">` +
    `<circle cx="300" cy="170" r="110" fill="url(#moonglow)"/>` +
    `<mask id="crescent"><rect width="1600" height="1000" fill="#000"/><circle cx="300" cy="170" r="34" fill="#fff"/><circle cx="316" cy="160" r="30" fill="#000"/></mask>` +
    `<rect width="1600" height="1000" fill="#f6efd6" mask="url(#crescent)"/></g>`
  const starMarkup = stars <= 0 ? '' :
    STARS.map(
      ([x, y, r], i) =>
        `<circle class="star s${i % 4}" cx="${x}" cy="${y}" r="${r}" fill="#fff8e7" opacity="${n(stars * (0.55 + (i % 3) * 0.15))}"/>`,
    ).join('') +
    (stars > 0.5 ? `<g opacity="${n(stars)}"><path class="meteor" d="M1180 120 l 90 -40" stroke="url(#tail)" stroke-width="2" stroke-linecap="round"/></g>` : '')
  const fireflies = flies <= 0 ? '' :
    `<g opacity="${n(flies)}">` +
    FIREFLIES.map(([x, y], i) =>
      `<g class="fly-dot" style="animation-duration:${9 + (i % 4) * 2}s;animation-delay:-${sec(onBeat(i * 1.7))};animation-timing-function:${steps((9 + (i % 4) * 2) / 2, 2)}"><circle class="blink" style="animation-delay:-${sec(onBeat(i * 0.9))}" cx="${x}" cy="${y}" r="7" fill="url(#firefly)"/></g>`,
    ).join('') +
    `</g>`

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">`,
    `<style>`,
    `.cross { animation-iteration-count: infinite; }`,
    // Each crossing runs from off the left edge to off the right, measured from where the cloud is drawn.
    [...CLOUDS.map(([x], i) => [`cross${i}`, x] as const), ['wisp0', 600] as const, ['wisp1', 1250] as const]
      .map(([name, x]) => `@keyframes ${name} { from { transform: translateX(${CROSS_FROM - x}px); } to { transform: translateX(${CROSS_TO - x}px); } }`)
      .join(' '),
    `.glow { animation: breathe 12s infinite ${steps(6, 2)}; }`,
    `.rays { animation: turn 60s infinite alternate ${steps(60, 2)}; transform-origin: 0 0; } @keyframes turn { from { transform: rotate(-4deg); } to { transform: rotate(4deg); } }`,
    `.ray { animation: shimmer 9s infinite ${steps(4.5, 2)}; } .q1 { animation-duration: 11s; animation-delay: -3s; animation-timing-function: ${steps(5.5, 2)}; } .q2 { animation-duration: 13s; animation-delay: -7s; animation-timing-function: ${steps(6.5, 2)}; } .q3 { animation-duration: 8s; animation-delay: -5s; animation-timing-function: ${steps(4, 2)}; }`,
    `@keyframes shimmer { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }`,
    `.star { animation: twinkle 7s infinite ${steps(3.5, 2)}; } .s1 { animation-delay: -2s; } .s2 { animation-delay: -4s; } .s3 { animation-delay: -5.5s; }`,
    // The one part off the beat: a streak of under a second, every 23 seconds.
    `.meteor { opacity: 0; animation: meteor 23s ease-in infinite; animation-delay: -15s; }`,
    `@keyframes meteor { 0%, 90% { opacity: 0; transform: translate(0, 0); } 91% { opacity: 1; } 95%, 100% { opacity: 0; transform: translate(-280px, 125px); } }`,
    `.fly-dot { animation-name: wander; animation-iteration-count: infinite; animation-direction: alternate; } @keyframes wander { 0% { transform: translate(0, 0); } 50% { transform: translate(14px, -18px); } 100% { transform: translate(-10px, -6px); } }`,
    `.blink { animation: blink 3.5s infinite ${steps(1.75, 2)}; } @keyframes blink { 0%, 100% { opacity: 0.15; } 50% { opacity: 1; } }`,
    `.alarm { animation: alarm 7s infinite ${steps(3.5, 2)}; }`,
    `.veil { opacity: 0; }`,
    `@keyframes breathe { 0%, 100% { opacity: 1; } 50% { opacity: 0.82; } }`,
    `@keyframes twinkle { 0%, 100% { opacity: 1; } 50% { opacity: 0.55; } }`,
    `@keyframes alarm { 0%, 100% { opacity: 0.55; } 50% { opacity: 1; } }`,
    `@media (prefers-color-scheme: dark) { .veil { opacity: ${n(0.32 * (1 - stars))}; } }`,
    `@media (prefers-reduced-motion: reduce) { .cross, .rays, .ray, .glow, .star, .fly-dot, .blink, .alarm { animation: none; } }`,
    `</style>`,
    `<defs>`,
    `<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">`,
    `<stop offset="0" stop-color="${f.skyTop}"/><stop offset="0.5" stop-color="${f.skyMid}"/>`,
    `<stop offset="0.68" stop-color="${f.skyWarm}"/><stop offset="0.8" stop-color="${f.skyBottom}"/>`,
    `</linearGradient>`,
    `<radialGradient id="corona">`,
    `<stop offset="0.2" stop-color="${f.sun}" stop-opacity="0.85"/><stop offset="0.3" stop-color="${f.sun}" stop-opacity="0.5"/>`,
    `<stop offset="0.45" stop-color="${f.sun}" stop-opacity="0.22"/><stop offset="0.68" stop-color="${f.sun}" stop-opacity="0.07"/>`,
    `<stop offset="1" stop-color="${f.sun}" stop-opacity="0"/>`,
    `</radialGradient>`,
    `<radialGradient id="bloom">`,
    `<stop offset="0" stop-color="${mixColor(f.sun, '#fff8e0', 0.5)}" stop-opacity="0.35"/>`,
    `<stop offset="0.4" stop-color="${mixColor(f.sun, '#fff8e0', 0.5)}" stop-opacity="0.12"/>`,
    `<stop offset="1" stop-color="${f.sun}" stop-opacity="0"/>`,
    `</radialGradient>`,
    `<radialGradient id="disc" cx="0.47" cy="0.45" r="0.55">`,
    `<stop offset="0" stop-color="${heart}"/><stop offset="0.55" stop-color="${mixColor(heart, f.sun, 0.4)}"/>`,
    `<stop offset="0.86" stop-color="${f.sun}"/><stop offset="1" stop-color="${rim}"/>`,
    `</radialGradient>`,
    `<radialGradient id="streak">`,
    `<stop offset="0" stop-color="${mixColor(f.sun, '#ffe6b0', 0.4)}" stop-opacity="0.7"/>`,
    `<stop offset="0.5" stop-color="${f.sun}" stop-opacity="0.18"/><stop offset="1" stop-color="${f.sun}" stop-opacity="0"/>`,
    `</radialGradient>`,
    `<linearGradient id="ray" x1="0" y1="0" x2="1" y2="0">`,
    `<stop offset="0" stop-color="#fffbe6" stop-opacity="0.3"/><stop offset="1" stop-color="#fffbe6" stop-opacity="0"/>`,
    `</linearGradient>`,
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
    `<radialGradient id="moonglow"><stop offset="0" stop-color="#f6efd6" stop-opacity="0.22"/><stop offset="1" stop-color="#f6efd6" stop-opacity="0"/></radialGradient>`,
    `<linearGradient id="tail" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#fff8e7" stop-opacity="1"/><stop offset="1" stop-color="#fff8e7" stop-opacity="0"/></linearGradient>`,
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
    `<rect width="1600" height="1000" fill="url(#sky)"/>`,
    starMarkup,
    moon,
    `<!-- sun -->`,
    sunMarkup,
    `<!-- clouds -->`,
    wisps,
    CLOUDS.map(cloud).join(''),
    `<!-- hills -->`,
    `<path d="M0 770 C 220 720 420 735 640 755 S 1040 705 1260 730 S 1500 745 1600 735 L 1600 1000 L 0 1000 Z" fill="${hillDistant}"/>`,
    daylight > 0 ? `<rect y="640" width="1600" height="200" fill="url(#haze)"/>` : '',
    `<path d="${FAR_HILL}" fill="url(#hillfar)"/>`,
    farTrees,
    `<path d="${NEAR_HILL}" fill="url(#hillnear)"/>`,
    hillLight,
    nearTrees,
    fireflies,
    `<!-- mood -->`,
    warmVeil > 0 ? `<rect width="1600" height="1000" fill="url(#warm)" opacity="${n(warmVeil)}"/>` : '',
    urgent ? `<rect class="alarm" width="1600" height="1000" fill="url(#edge)"/>` : '',
    `<rect class="veil" width="1600" height="1000" fill="#0b0f22"/>`,
    `</svg>`,
  ].join('')
}
