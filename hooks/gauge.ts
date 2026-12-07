// The panel's graphics: a ring gauge for how full the context is, and a small
// bar chart of growth per turn. Pure vector, drawn by the desktop and mobile
// apps; the terminal keeps the text panel.

export type GaugeParts = {
  /** Fractions of the window, 0 to 1. */
  conversation: number
  overhead: number
  reserve: number
  /** The stage colour: the part you control. */
  color: string
  /** The big figure in the middle, such as `37%`. */
  figure: string
  /** A quiet line straight under the figure, saying what it measures. */
  note: string
  /** A stronger line under that, such as `≈ 14 turns left`; empty for none. */
  left: string
  /**
   * Where the 80% marker sits, as a fraction of the ring. The ring is the
   * whole window, but the percentage is of the way to auto-compact, which
   * comes earlier, so 80% of that is short of 80% of the ring.
   */
  tickAt?: number
  /** Pixels across; the height follows. */
  size?: number
  /** A compact ring with the figure only, for the minimized widget. */
  isCompact?: boolean
}

const OVERHEAD = '#8b93a1'
const RESERVE = '#d0463b'

const START = 135
const SWEEP = 270

// Mid-tone colours only, readable on the app's light and dark panels alike:
// the drawing's frame may not know which theme the panel is in.
const STYLE =
  '.muted{fill:#8a919c}.tick{stroke:#8a919c}' +
  'text{font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","Segoe UI",system-ui,sans-serif}'

const round = (n: number) => Math.round(n * 100) / 100
const clamp = (n: number) => Math.max(0, Math.min(1, n))

const point = (cx: number, cy: number, r: number, deg: number) => {
  const a = (deg * Math.PI) / 180

  return `${round(cx + r * Math.cos(a))} ${round(cy + r * Math.sin(a))}`
}

// One stretch of the ring, from fraction `from` to `to` of the sweep.
const arc = (cx: number, cy: number, r: number, from: number, to: number) => {
  if (to - from < 0.002) return ''
  const a0 = START + from * SWEEP
  const a1 = START + to * SWEEP

  return `M ${point(cx, cy, r, a0)} A ${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${point(cx, cy, r, a1)}`
}

export const gaugeSvg = (g: GaugeParts): string => {
  const w = 330
  const h = g.isCompact ? 250 : 262
  const cx = 160
  const cy = 140
  const r = 104
  const stroke = g.isCompact ? 30 : 22
  const conv = clamp(g.conversation)
  const over = clamp(Math.min(1 - conv, g.overhead))
  const reserveFrom = clamp(1 - g.reserve)
  const used = conv + over
  const gap = 0.006

  const parts = [
    // The track: the room left, a light tint of the stage colour.
    `<path d="${arc(cx, cy, r, 0, 1)}" stroke="${g.color}" stroke-opacity="0.16" stroke-width="${stroke}" fill="none"/>`,
    // The reserve: where auto-compact takes over, hatched in a soft red.
    `<path d="${arc(cx, cy, r, reserveFrom, 1)}" stroke="url(#hatch)" stroke-width="${stroke}" fill="none"/>`,
    // Overhead first, as every session starts with it; the conversation grows
    // from its end, so the ring's leading edge is the part you control.
    `<path d="${arc(cx, cy, r, 0, over)}" stroke="${OVERHEAD}" stroke-width="${stroke}" fill="none"/>`,
    `<path d="${arc(cx, cy, r, over + (over > 0 ? gap : 0), used)}" stroke="${g.color}" stroke-width="${stroke}" fill="none"/>`,
  ]

  // The 80% notch, outside the ring, with its label.
  const t = START + clamp(g.tickAt ?? 0.8) * SWEEP
  parts.push(
    `<path d="M ${point(cx, cy, r - stroke / 2, t)} L ${point(cx, cy, r + stroke / 2 + 5, t)}" class="tick" stroke-width="2.5" stroke-linecap="round"/>`,
  )
  if (!g.isCompact) {
    const [lx, ly] = point(cx, cy, r + stroke / 2 + 10, t).split(' ')
    parts.push(`<text x="${lx}" y="${ly}" class="muted" font-size="13" font-weight="600" dominant-baseline="middle">80%</text>`)
  }

  if (g.isCompact) {
    parts.push(
      `<text x="${cx}" y="${cy + 4}" fill="${g.color}" font-size="64" font-weight="700" text-anchor="middle" dominant-baseline="middle">${g.figure}</text>`,
    )
  } else {
    parts.push(
      `<text x="${cx}" y="${cy - 14}" fill="${g.color}" font-size="58" font-weight="700" text-anchor="middle" dominant-baseline="middle" letter-spacing="-1">${g.figure}</text>`,
      `<text x="${cx}" y="${cy + 22}" class="muted" font-size="13" text-anchor="middle">${g.note}</text>`,
    )
    if (g.left !== '') {
      parts.push(`<text x="${cx}" y="${cy + 52}" fill="${g.color}" font-size="19" font-weight="600" text-anchor="middle">${g.left}</text>`)
    }
  }

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${g.size ?? w}" height="${round(((g.size ?? w) * h) / w)}">` +
    `<style>${STYLE}</style>` +
    `<defs><pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">` +
    `<rect width="6" height="6" fill="${RESERVE}" fill-opacity="0.12"/><rect width="2.5" height="6" fill="${RESERVE}" fill-opacity="0.45"/></pattern></defs>` +
    parts.join('') +
    `</svg>`
  )
}

// Growth per turn, oldest first; the latest bar in the stage colour.
export const paceSvg = (deltas: number[], color: string, width = 300): string => {
  const h = 44
  const n = deltas.length
  const top = Math.max(...deltas, 1)
  const step = width / n
  const barW = Math.max(3, Math.min(22, step * 0.62))
  const bars = deltas
    .map((d, i) => {
      const bh = Math.max(3, (d / top) * (h - 6))
      const x = round(i * step + (step - barW) / 2)

      return `<rect x="${x}" y="${round(h - bh)}" width="${round(barW)}" height="${round(bh)}" rx="2" fill="${i === n - 1 ? color : OVERHEAD}" fill-opacity="${i === n - 1 ? 1 : 0.45}"/>`
    })
    .join('')

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${h}" width="${width}" height="${h}">${bars}</svg>`
}
