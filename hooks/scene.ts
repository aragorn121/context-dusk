// The day-into-night sky. `fill` is the share of the compaction window in use,
// 0 to 1 (and a little past it). The sky is drawn from five keyframes:
// morning (0), afternoon (0.5), late afternoon (0.74), sunset (0.8), dusk (0.9)
// and night (1).

type Frame = {
  at: number
  skyTop: string
  skyMid: string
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
    skyTop: '#4ea4e3', skyMid: '#9fd2f2', skyBottom: '#fff0c4',
    sunX: 1330, sunY: 190, sunR: 60, sun: '#fff3a8', glow: 0.8,
    hillFar: '#97cc84', hillNear: '#62ab62', cloud: '#ffffff', cloudOpacity: 0.95,
  },
  {
    at: 0.5,
    skyTop: '#3d96da', skyMid: '#a6d5ee', skyBottom: '#ffe09a',
    sunX: 1260, sunY: 440, sunR: 63, sun: '#ffd85a', glow: 0.8,
    hillFar: '#b2cf6e', hillNear: '#7cb054', cloud: '#fffaf0', cloudOpacity: 0.92,
  },
  {
    at: 0.74,
    skyTop: '#5291d2', skyMid: '#f5d6a0', skyBottom: '#ffb85e',
    sunX: 1220, sunY: 610, sunR: 66, sun: '#ffb340', glow: 0.8,
    hillFar: '#c9b763', hillNear: '#94a148', cloud: '#ffe2bc', cloudOpacity: 0.88,
  },
  {
    at: 0.8,
    skyTop: '#5556a6', skyMid: '#f2855a', skyBottom: '#ffb257',
    sunX: 1190, sunY: 735, sunR: 74, sun: '#ff7434', glow: 0.9,
    hillFar: '#704566', hillNear: '#44304f', cloud: '#f89c74', cloudOpacity: 0.8,
  },
  {
    at: 0.9,
    skyTop: '#1b2049', skyMid: '#3b2f5e', skyBottom: '#b4473f',
    sunX: 1160, sunY: 860, sunR: 72, sun: '#c4452f', glow: 0.3,
    hillFar: '#2b2340', hillNear: '#1b1629', cloud: '#4a3a62', cloudOpacity: 0.45,
  },
  {
    at: 1,
    skyTop: '#0a0e26', skyMid: '#1b1a3e', skyBottom: '#7a2a35',
    sunX: 1150, sunY: 980, sunR: 72, sun: '#a5352a', glow: 0.12,
    hillFar: '#1d1830', hillNear: '#120f1e', cloud: '#2c2546', cloudOpacity: 0.35,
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

export const sceneSvg = (fill: number): string => {
  const f = frameAt(fill)
  const p = clamp(fill, 0, 1.2)
  const stars = clamp((p - 0.87) / 0.1)
  const warmVeil = p >= 0.8 && p < 0.9 ? 0.14 : 0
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

  // Trees: dark rounded crowns with a sunlit side by day, silhouettes by dusk.
  const treeFar = mixColor(f.hillFar, '#0e1a12', 0.32)
  const treeNear = mixColor(f.hillNear, '#0e1a12', 0.34)
  const leafLight = mixColor(f.hillNear, '#fff3b0', 0.35)
  const round = (x: number, base: number, s: number, color: string) =>
    `<rect x="${n(x - 2.5 * s)}" y="${n(base - 14 * s)}" width="${n(5 * s)}" height="${n(16 * s)}" fill="${mixColor(color, '#2a1d12', 0.4)}"/>` +
    `<circle cx="${n(x - 9 * s)}" cy="${n(base - 22 * s)}" r="${n(13 * s)}" fill="${color}"/>` +
    `<circle cx="${n(x + 9 * s)}" cy="${n(base - 21 * s)}" r="${n(12 * s)}" fill="${color}"/>` +
    `<circle cx="${n(x)}" cy="${n(base - 34 * s)}" r="${n(15 * s)}" fill="${color}"/>` +
    (sunlit > 0
      ? `<circle cx="${n(x + 6 * s)}" cy="${n(base - 38 * s)}" r="${n(8 * s)}" fill="${leafLight}" opacity="${n(sunlit * 0.9)}"/>`
      : '')
  const poplar = (x: number, base: number, s: number, color: string) =>
    `<ellipse cx="${n(x)}" cy="${n(base - 30 * s)}" rx="${n(9 * s)}" ry="${n(32 * s)}" fill="${color}"/>` +
    (sunlit > 0
      ? `<ellipse cx="${n(x + 3 * s)}" cy="${n(base - 38 * s)}" rx="${n(4 * s)}" ry="${n(18 * s)}" fill="${leafLight}" opacity="${n(sunlit * 0.8)}"/>`
      : '')
  const farTrees =
    round(232, 787, 0.9, treeFar) + round(262, 782, 1.1, treeFar) + poplar(292, 780, 0.9, treeFar) +
    round(1052, 764, 1, treeFar) + round(1084, 760, 0.8, treeFar) +
    poplar(1318, 772, 1, treeFar) + poplar(1340, 774, 0.85, treeFar)
  const nearTrees = round(92, 882, 1.7, treeNear) + round(140, 876, 1.3, treeNear) + round(1512, 880, 1.6, treeNear)

  // Texture: soft lighter swells across the near hill, like light on a meadow.
  const swell = mixColor(f.hillNear, '#fff8d8', 0.22)
  const daylight = clamp((0.9 - p) / 0.2)
  const meadow = daylight <= 0 ? '' :
    `<path d="M0 930 C 260 900 520 915 780 935 S 1250 945 1600 915" fill="none" stroke="${swell}" stroke-width="16" stroke-linecap="round" opacity="${n(0.45 * daylight)}"/>` +
    `<path d="M120 965 C 400 945 700 958 980 972 S 1400 975 1600 958" fill="none" stroke="${swell}" stroke-width="10" stroke-linecap="round" opacity="${n(0.3 * daylight)}"/>`

  const starMarkup =
    stars > 0
      ? STARS.map(
          ([x, y, r], i) =>
            `<circle class="star s${i % 4}" cx="${x}" cy="${y}" r="${r}" fill="#fff8e7" opacity="${n(stars * (0.55 + (i % 3) * 0.15))}"/>`,
        ).join('')
      : ''

  const cloud = (x: number, y: number, s: number, cls: string) =>
    `<g class="${cls}" opacity="${n(f.cloudOpacity)}" fill="${f.cloud}">` +
    `<ellipse cx="${x}" cy="${y}" rx="${110 * s}" ry="${26 * s}"/>` +
    `<ellipse cx="${x - 50 * s}" cy="${y - 14 * s}" rx="${60 * s}" ry="${24 * s}"/>` +
    `<ellipse cx="${x + 36 * s}" cy="${y - 20 * s}" rx="${70 * s}" ry="${30 * s}"/>` +
    `</g>`

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">`,
    `<style>`,
    `.drift-a { animation: drift 70s ease-in-out infinite alternate; }`,
    `.drift-b { animation: drift 95s ease-in-out infinite alternate-reverse; } .drift-c { animation: drift 120s ease-in-out infinite alternate; animation-delay: -40s; }`,
    `.glow { animation: breathe 12s ease-in-out infinite; }`,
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
    `<stop offset="0.6" stop-color="${f.skyMid}"/>`,
    `<stop offset="0.85" stop-color="${f.skyBottom}"/>`,
    `</linearGradient>`,
    `<radialGradient id="sunglow">`,
    `<stop offset="0" stop-color="${f.sun}" stop-opacity="0.9"/>`,
    `<stop offset="0.35" stop-color="${f.sun}" stop-opacity="0.35"/>`,
    `<stop offset="1" stop-color="${f.sun}" stop-opacity="0"/>`,
    `</radialGradient>`,
    `<linearGradient id="hillfar" x1="0" y1="0" x2="0" y2="1">`,
    `<stop offset="0" stop-color="${mixColor(f.hillFar, '#fff6d0', 0.18 * (1 - stars))}"/>`,
    `<stop offset="1" stop-color="${mixColor(f.hillFar, '#0e1a12', 0.12)}"/>`,
    `</linearGradient>`,
    `<linearGradient id="hillnear" x1="0" y1="0" x2="0" y2="1">`,
    `<stop offset="0" stop-color="${mixColor(f.hillNear, '#fff6d0', 0.12 * (1 - stars))}"/>`,
    `<stop offset="1" stop-color="${mixColor(f.hillNear, '#0e1a12', 0.18)}"/>`,
    `</linearGradient>`,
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
    `<!-- sun -->`,
    `<circle class="glow" cx="${n(f.sunX)}" cy="${n(f.sunY)}" r="${n(f.sunR * 4)}" fill="url(#sunglow)" opacity="${n(f.glow)}"/>`,
    `<circle cx="${n(f.sunX)}" cy="${n(f.sunY)}" r="${n(f.sunR)}" fill="${f.sun}"/>`,
    `<!-- clouds -->`,
    cloud(260, 150, 1, 'drift-a'),
    cloud(720, 90, 0.7, 'drift-b'),
    cloud(1000, 250, 0.85, 'drift-a'),
    cloud(470, 330, 0.6, 'drift-c'),
    birdMarkup,
    `<!-- hills -->`,
    `<path d="M0 820 C 160 770 300 760 460 790 S 760 830 920 780 S 1240 740 1400 785 S 1560 800 1600 790 L 1600 1000 L 0 1000 Z" fill="url(#hillfar)"/>`,
    sunlit > 0 ? `<path d="M0 820 C 160 770 300 760 460 790 S 760 830 920 780 S 1240 740 1400 785 S 1560 800 1600 790" fill="none" stroke="#fff6d0" stroke-width="5" opacity="${n(sunlit)}"/>` : '',
    farTrees,
    `<path d="M0 890 C 200 850 380 860 560 885 S 900 920 1080 880 S 1400 850 1600 875 L 1600 1000 L 0 1000 Z" fill="url(#hillnear)"/>`,
    meadow,
    nearTrees,
    `<!-- mood -->`,
    warmVeil > 0 ? `<rect width="1600" height="1000" fill="url(#warm)" opacity="${n(warmVeil)}"/>` : '',
    urgent ? `<rect class="alarm" width="1600" height="1000" fill="url(#edge)"/>` : '',
    `<rect class="veil" width="1600" height="1000" fill="#0b0f22"/>`,
    `</svg>`,
  ].join('')
}
