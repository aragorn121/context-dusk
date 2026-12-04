// The day-into-night sky. `fill` is the share of the compaction window in use,
// 0 to 1 (and a little past it). The sky is drawn from five keyframes:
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

// Fixed star positions, so the sky does not reshuffle on each redraw.
const STARS: [number, number, number][] = (() => {
  const out: [number, number, number][] = []
  let seed = 7
  const rand = () => {
    seed = (seed * 9301 + 49297) % 233280

    return seed / 233280
  }
  for (let i = 0; i < 46; i++) {
    out.push([Math.round(rand() * 1600), Math.round(rand() * 560), 1 + Math.round(rand() * 2) / 2])
  }

  return out
})()

const n = (x: number) => x.toFixed(1)

// Sun rays at uneven angles, lengths and widths, each shimmering on its own
// beat: light through haze, not spokes. Fixed, so redraws don't reshuffle them.
const RAYS: [number, number, number, number][] = (() => {
  const out: [number, number, number, number][] = []
  let seed = 31
  const rand = () => {
    seed = (seed * 9301 + 49297) % 233280

    return seed / 233280
  }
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

export const sceneSvg = (fill: number): string => {
  const f = frameAt(fill)
  const p = clamp(fill, 0, 1.2)
  const stars = clamp((p - 0.87) / 0.1)
  const warmVeil = p >= 0.8 && p < 0.9 ? 0.05 : 0
  const urgent = p >= 0.9
  // Daylight touches: birds and a sunlit rim on the hills, fading out by sunset.
  const sunlit = clamp((0.78 - p) / 0.2) * 0.55
  const birds = clamp((0.76 - p) / 0.16)
  const bird = (x: number, y: number, s: number) =>
    `<path d="M${x} ${y} q ${7 * s} ${-7 * s} ${14 * s} 0 q ${7 * s} ${-7 * s} ${14 * s} 0" fill="none" stroke="#3b4a5c" stroke-width="${n(2.2 * s)}" stroke-linecap="round"/>`
  const birdMarkup =
    birds > 0
      ? `<g class="birds" opacity="${n(birds * 0.7)}">${bird(560, 230, 1.2)}${bird(610, 255, 0.9)}${bird(530, 270, 0.8)}</g>`
      : ''

  // Trees: full, rounded crowns in small groups, lit on the side facing the
  // sun by day, silhouettes by dusk.
  const treeFar = mixColor(mixColor(f.hillFar, '#0e1a12', 0.3), f.skyMid, 0.08 * daylightAt(p))
  const treeNear = mixColor(f.hillNear, '#0e1a12', 0.34)
  const tree = (x: number, base: number, s: number, color: string) => {
    const leaf = mixColor(color, '#fff3b0', 0.3)
    const shade = mixColor(color, '#0e1a12', 0.25)
    const puffs: [number, number, number][] = [
      [-13, -20, 12], [12, -19, 12], [-6, -33, 14], [8, -34, 13], [0, -45, 12], [-17, -31, 9], [18, -30, 9],
    ]

    return (
      `<path d="M${n(x - 2 * s)} ${base} L${n(x - 1.2 * s)} ${n(base - 22 * s)} L${n(x + 1.2 * s)} ${n(base - 22 * s)} L${n(x + 2 * s)} ${base} Z" fill="${mixColor(color, '#2a1d12', 0.45)}"/>` +
      puffs.map(([dx, dy, r]) => `<circle cx="${n(x + dx * s)}" cy="${n(base + dy * s)}" r="${n(r * s)}" fill="${color}"/>`).join('') +
      `<ellipse cx="${n(x - 4 * s)}" cy="${n(base - 16 * s)}" rx="${n(16 * s)}" ry="${n(6 * s)}" fill="${shade}" opacity="0.5"/>` +
      (sunlit > 0
        ? `<g fill="${leaf}" opacity="${n(sunlit * 0.85)}">` +
          `<circle cx="${n(x + 10 * s)}" cy="${n(base - 40 * s)}" r="${n(7 * s)}"/>` +
          `<circle cx="${n(x + 19 * s)}" cy="${n(base - 31 * s)}" r="${n(5 * s)}"/>` +
          `<circle cx="${n(x + 3 * s)}" cy="${n(base - 49 * s)}" r="${n(5 * s)}"/></g>`
        : '')
    )
  }
  const farTrees =
    tree(226, 788, 0.75, treeFar) + tree(258, 783, 0.95, treeFar) + tree(288, 784, 0.65, treeFar) +
    tree(1050, 765, 0.85, treeFar) + tree(1082, 761, 0.65, treeFar) +
    tree(1316, 774, 0.8, treeFar) + tree(1344, 776, 0.6, treeFar)
  const nearTrees = tree(88, 884, 1.5, treeNear) + tree(140, 878, 1.15, treeNear) + tree(1516, 882, 1.4, treeNear)

  // Light on the land: a warm wash spreading from the sun's side by day, so
  // the hills are shaped by light rather than outlined.
  const daylight = daylightAt(p)
  // Gone by sunset, so the hills turn to silhouettes against the glow.
  const landLight = clamp((0.8 - p) / 0.12)
  const hillLight = landLight <= 0 ? '' :
    `<path d="${FAR_HILL}" fill="url(#hilllight)" opacity="${n(0.5 * landLight)}"/>`

  const cloudShade = mixColor(f.cloud, f.skyTop, 0.35)
  const cloudMid = mixColor(f.cloud, cloudShade, 0.5)
  // Gold on the tops from mid-afternoon, as the light lowers.
  const golden = clamp((p - 0.45) / 0.3) * daylight
  const cloudTop = mixColor(mixColor(f.cloud, '#ffffff', 0.6), '#ffd27a', 0.35 * golden)

  // Sun: a disc nearly white at the heart and warm at the rim, a soft halo,
  // a wide bloom of light and faint rays turning slowly by day.
  const heart = mixColor(f.sun, '#fffef6', 0.75 * daylight + 0.15)
  const rays = daylight <= 0 ? '' :
    `<g transform="translate(${n(f.sunX)} ${n(f.sunY)})" opacity="${n(0.32 * daylight)}"><g class="rays" fill="url(#ray)">` +
    RAYS.map(([angle, length, width, phase]) =>
      `<path class="ray q${phase}" d="M0 0 L ${n(f.sunR * length)} -${n(f.sunR * width)} L ${n(f.sunR * length)} ${n(f.sunR * width)} Z" transform="rotate(${angle})"/>`,
    ).join('') +
    `</g></g>`
  const sunMarkup =
    `<circle cx="${n(f.sunX)}" cy="${n(f.sunY)}" r="${n(f.sunR * 9)}" fill="url(#bloom)" opacity="${n(f.glow)}"/>` +
    rays +
    `<circle class="glow" cx="${n(f.sunX)}" cy="${n(f.sunY)}" r="${n(f.sunR * 2.6)}" fill="url(#sunglow)" opacity="${n(f.glow)}"/>` +
    `<circle cx="${n(f.sunX)}" cy="${n(f.sunY)}" r="${n(f.sunR)}" fill="url(#disc)"/>`

  // Distant hill, pale and hazy, for depth.
  const hillDistant = mixColor(f.hillFar, f.skyMid, 0.55)

  // A thin crescent moon rising with the stars.
  const moon = stars <= 0 ? '' :
    `<g opacity="${n(stars)}">` +
    `<circle cx="300" cy="170" r="110" fill="url(#moonglow)"/>` +
    `<mask id="crescent"><rect width="1600" height="1000" fill="#000"/><circle cx="300" cy="170" r="34" fill="#fff"/><circle cx="316" cy="160" r="30" fill="#000"/></mask>` +
    `<rect width="1600" height="1000" fill="#f6efd6" mask="url(#crescent)"/></g>`

  const starMarkup =
    stars > 0
      ? STARS.map(
          ([x, y, r], i) =>
            `<circle class="star s${i % 4}" cx="${x}" cy="${y}" r="${r}" fill="#fff8e7" opacity="${n(stars * (0.55 + (i % 3) * 0.15))}"/>`,
        ).join('')
      : ''

  // Fluffy cumulus: round puffs on a soft flat base, each lit from above and
  // shaded underneath, with a faint shadow along the bottom.
  const PUFFS: [number, number, number][] = [
    // The lower puffs run past the base and are trimmed there, so the bottom
    // is flat with no seam.
    [-100, -20, 24], [-64, -32, 36], [-22, -48, 52], [26, -44, 48], [68, -32, 36], [102, -20, 24],
    [-70, 0, 30], [-20, 2, 36], [30, 2, 36], [80, 0, 28],
  ]
  const cloud = (x: number, y: number, s: number, cls: string, id: string) =>
    `<g class="${cls}" opacity="${n(f.cloudOpacity)}">` +
    `<linearGradient id="${id}g" gradientUnits="userSpaceOnUse" x1="0" y1="${n(y - 100 * s)}" x2="0" y2="${n(y + 6 * s)}">` +
    `<stop offset="0" stop-color="${cloudTop}"/><stop offset="0.6" stop-color="${f.cloud}"/><stop offset="1" stop-color="${cloudMid}"/>` +
    `</linearGradient>` +
    `<clipPath id="${id}"><rect x="${n(x - 140 * s)}" y="${n(y - 120 * s)}" width="${n(280 * s)}" height="${n(126 * s)}" rx="${n(6 * s)}"/></clipPath>` +
    `<ellipse cx="${x}" cy="${n(y + 9 * s)}" rx="${n(105 * s)}" ry="${n(5 * s)}" fill="${cloudShade}" opacity="0.25"/>` +
    `<g fill="url(#${id}g)" clip-path="url(#${id})">` +
    PUFFS.map(([dx, dy, r]) => `<circle cx="${n(x + dx * s)}" cy="${n(y + dy * s)}" r="${n(r * s)}"/>`).join('') +
    `</g>` +
    `</g>`

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">`,
    `<style>`,
    `.drift-a { animation: drift 70s ease-in-out infinite alternate; }`,
    `.drift-b { animation: drift 95s ease-in-out infinite alternate-reverse; } .drift-c { animation: drift 120s ease-in-out infinite alternate; animation-delay: -40s; }`,
    `.glow { animation: breathe 12s ease-in-out infinite; }`,
    `.rays { animation: sway 60s ease-in-out infinite alternate; transform-origin: 0 0; } @keyframes sway { from { transform: rotate(-4deg); } to { transform: rotate(4deg); } }`,
    `.ray { animation: shimmer 9s ease-in-out infinite; } .q1 { animation-duration: 11s; animation-delay: -3s; } .q2 { animation-duration: 13s; animation-delay: -7s; } .q3 { animation-duration: 8s; animation-delay: -5s; }`,
    `@keyframes shimmer { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }`,
    `.star { animation: twinkle 7s ease-in-out infinite; }`,
    `.s1 { animation-delay: -2s; } .s2 { animation-delay: -4s; } .s3 { animation-delay: -5.5s; }`,
    `.alarm { animation: alarm 7s ease-in-out infinite; }`,
    `.veil { opacity: 0; }`,
    `@keyframes drift { from { transform: translateX(-200px); } to { transform: translateX(200px); } } @keyframes glide { from { transform: translate(-120px, 10px); } to { transform: translate(260px, -30px); } } .birds { animation: glide 90s ease-in-out infinite alternate; }`,
    `@keyframes breathe { 0%, 100% { opacity: 1; } 50% { opacity: 0.8; } }`,
    `@keyframes twinkle { 0%, 100% { opacity: 1; } 50% { opacity: 0.55; } }`,
    `@keyframes alarm { 0%, 100% { opacity: 0.55; } 50% { opacity: 1; } }`,
    `@media (prefers-color-scheme: dark) { .veil { opacity: ${n(0.32 * (1 - stars))}; } }`,
    `</style>`,
    `<defs>`,
    `<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">`,
    `<stop offset="0" stop-color="${f.skyTop}"/>`,
    `<stop offset="0.5" stop-color="${f.skyMid}"/>`,
    `<stop offset="0.68" stop-color="${f.skyWarm}"/>`,
    `<stop offset="0.8" stop-color="${f.skyBottom}"/>`,
    `</linearGradient>`,
    `<radialGradient id="sunglow">`,
    `<stop offset="0.3" stop-color="${f.sun}" stop-opacity="0.75"/>`,
    `<stop offset="0.55" stop-color="${f.sun}" stop-opacity="0.28"/>`,
    `<stop offset="1" stop-color="${f.sun}" stop-opacity="0"/>`,
    `</radialGradient>`,
    `<radialGradient id="bloom">`,
    `<stop offset="0" stop-color="${mixColor(f.sun, '#fff8e0', 0.5)}" stop-opacity="0.35"/>`,
    `<stop offset="0.4" stop-color="${mixColor(f.sun, '#fff8e0', 0.5)}" stop-opacity="0.12"/>`,
    `<stop offset="1" stop-color="${f.sun}" stop-opacity="0"/>`,
    `</radialGradient>`,
    `<radialGradient id="disc" cx="0.45" cy="0.42" r="0.6">`,
    `<stop offset="0" stop-color="${heart}"/>`,
    `<stop offset="0.6" stop-color="${mixColor(heart, f.sun, 0.6)}"/>`,
    `<stop offset="1" stop-color="${f.sun}"/>`,
    `</radialGradient>`,
    `<linearGradient id="ray" x1="0" y1="0" x2="1" y2="0">`,
    `<stop offset="0" stop-color="#fffbe6" stop-opacity="0.35"/>`,
    `<stop offset="1" stop-color="#fffbe6" stop-opacity="0"/>`,
    `</linearGradient>`,
    `<linearGradient id="haze" x1="0" y1="0" x2="0" y2="1">`,
    `<stop offset="0" stop-color="${f.skyBottom}" stop-opacity="0"/>`,
    `<stop offset="0.7" stop-color="${f.skyBottom}" stop-opacity="${n(0.55 * daylight)}"/>`,
    `<stop offset="1" stop-color="${f.skyBottom}" stop-opacity="0"/>`,
    `</linearGradient>`,
    `<linearGradient id="hillfar" x1="0" y1="0" x2="0" y2="1">`,
    `<stop offset="0" stop-color="${mixColor(f.hillFar, '#fff6d0', 0.18 * daylight)}"/>`,
    `<stop offset="1" stop-color="${mixColor(f.hillFar, '#0e1a12', 0.12)}"/>`,
    `</linearGradient>`,
    `<linearGradient id="hillnear" x1="0" y1="0" x2="0" y2="1">`,
    `<stop offset="0" stop-color="${mixColor(f.hillNear, '#fff6d0', 0.12 * daylight)}"/>`,
    `<stop offset="1" stop-color="${mixColor(f.hillNear, '#0e1a12', 0.18)}"/>`,
    `</linearGradient>`,
    `<radialGradient id="hilllight" gradientUnits="userSpaceOnUse" cx="${n(f.sunX)}" cy="760" r="1100">`,
    `<stop offset="0" stop-color="#fff4cf" stop-opacity="0.55"/>`,
    `<stop offset="0.5" stop-color="#fff4cf" stop-opacity="0.12"/>`,
    `<stop offset="1" stop-color="#0e1a12" stop-opacity="0.12"/>`,
    `</radialGradient>`,
    `<radialGradient id="moonglow">`,
    `<stop offset="0" stop-color="#f6efd6" stop-opacity="0.22"/>`,
    `<stop offset="1" stop-color="#f6efd6" stop-opacity="0"/>`,
    `</radialGradient>`,
    `<radialGradient id="edge" cx="0.5" cy="0.45" r="0.75">`,
    `<stop offset="0.55" stop-color="#b23a3a" stop-opacity="0"/>`,
    `<stop offset="1" stop-color="#b23a3a" stop-opacity="0.55"/>`,
    `</radialGradient>`,
    `<radialGradient id="warm" cx="0.5" cy="0.45" r="0.75">`,
    `<stop offset="0.6" stop-color="#e0803a" stop-opacity="0"/>`,
    `<stop offset="1" stop-color="#e0803a" stop-opacity="1"/>`,
    `</radialGradient>`,
    `</defs>`,
    `<!-- sky -->`,
    `<rect width="1600" height="1000" fill="url(#sky)"/>`,
    starMarkup,
    moon,
    `<!-- sun -->`,
    sunMarkup,
    `<!-- clouds -->`,
    cloud(250, 170, 1.25, 'drift-a', 'c1'),
    cloud(760, 110, 0.9, 'drift-b', 'c2'),
    cloud(1010, 280, 1.05, 'drift-a', 'c3'),
    cloud(480, 360, 0.7, 'drift-c', 'c4'),
    birdMarkup,
    `<!-- hills -->`,
    `<path d="M0 770 C 220 720 420 735 640 755 S 1040 705 1260 730 S 1500 745 1600 735 L 1600 1000 L 0 1000 Z" fill="${hillDistant}"/>`,
    daylight > 0 ? `<rect y="640" width="1600" height="200" fill="url(#haze)"/>` : '',
    `<path d="${FAR_HILL}" fill="url(#hillfar)"/>`,
    farTrees,
    `<path d="M0 890 C 200 850 380 860 560 885 S 900 920 1080 880 S 1400 850 1600 875 L 1600 1000 L 0 1000 Z" fill="url(#hillnear)"/>`,
    hillLight,
    nearTrees,
    `<!-- mood -->`,
    warmVeil > 0 ? `<rect width="1600" height="1000" fill="url(#warm)" opacity="${n(warmVeil)}"/>` : '',
    urgent ? `<rect class="alarm" width="1600" height="1000" fill="url(#edge)"/>` : '',
    `<rect class="veil" width="1600" height="1000" fill="#0b0f22"/>`,
    `</svg>`,
  ].join('')
}
