# context-dusk

A Claude Code mod that shows how full your session's context is, so you can see when it's time to wrap up before auto-compact kicks in.

- **The sky behind the chat** moves from morning to night as the context fills. Morning is calm and sunny, afternoon warms up, sunset arrives at 80%, and by 90% it's dusk with a soft red pulse at the edges.
- **A bar above the prompt** shows tokens used, the percentage of the compaction window, roughly how many turns are left, and the current stage.
- **A side panel** (`/context-dusk`) has the detail: room left before auto-compact, a bar that separates your conversation (which grows) from the fixed overhead every session starts with, a cautious turns-left estimate, and when the session last compacted.
- **A warning at 80% and 90%**, shown once each, with a Checkpoint button that asks Claude to save the session's state before you end or compact.

## Install

In Claude Code, run:

```
/plugin install context-dusk --marketplace aragorn121/context-dusk
```

Then run `/reload-plugins`, or start a new session.

## Make Checkpoint save where you want

The Checkpoint button asks Claude to save anything from the session that isn't written down yet, then tell you what it saved, so you can end the session or compact without losing anything.

By default Claude follows your project's own instructions (`CLAUDE.md`, `AGENTS.md` or similar) for where things go. To be specific, set **Checkpoint instructions** when you install, or later:

```
/plugin configure context-dusk
```

For example: `Put decisions in docs/DECISIONS.md and next steps in TODO.md.`

## Stages

| Stage | Context used | What you see |
| --- | --- | --- |
| Morning | under 50% | Blue sky, clouds and birds drifting |
| Afternoon | 50% to 80% | Warmer light, lower sun |
| Sunset | 80% to 90% | Orange sky, trees in silhouette, first warning |
| Dusk | 90% and up | Night sky, stars, red edge pulse, second warning |

The percentage is measured against the auto-compact window (about 400K tokens by default), not the full model window. The scene respects reduced motion and adapts to dark mode.

## Files

- `hooks/register.tsx`: measuring, the bar, the panel, warnings and the slash command
- `hooks/scene.ts`: the SVG sky
- `tests/context.test.tsx`: run with `claude plugin test .`
