# context-dusk

A Claude Code mod that shows how full your session's context is, so you can see when it's time to wrap up before auto-compact kicks in.

- **The sky behind the chat** moves from morning to night as the context fills. Morning is calm and sunny, afternoon warms up, sunset arrives at 80%, and by 90% it's dusk with a soft red pulse at the edges. The scene stays still apart from one slow breath, six a minute: the sun's glow swells and fades, the near trees lean as a breeze passes, and at night the stars and fireflies brighten and fade with it. Nothing crosses the screen, the sky changes at most twice a second, and it's drawn from plain shapes and gradients with no blur or noise filters, which keeps it light on the CPU. Motion stops if your system asks for reduced motion.
- **A bar above the prompt** shows tokens used, how far along the way to auto-compact you are, roughly how many turns are left, and the current stage.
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
| Morning | under 50% | Blue sky, the sun's glow breathing |
| Afternoon | 50% to 80% | Warmer light, lower sun |
| Sunset | 80% to 90% | Orange sky, trees in silhouette, first warning |
| Dusk | 90% and up | Night sky, stars, red edge pulse, second warning |

The percentage is measured against the point where auto-compact actually fires, read live from Claude Code after every turn. Change the auto-compact setting (400K, 500K, 1M or Auto) and the stages and warnings follow it on the next turn, with nothing to edit here. The scene respects reduced motion and adapts to dark mode.

## Changing the mod

The easiest way is to ask Claude Code. Start a session, name the mod and its folder, and say what you want, for example: "Change the context-dusk mod in `~/.claude/mods/context-dusk`: make the breath slower." Claude then:

1. Edits the files and runs the tests with `claude plugin test .`.
2. Raises the version in `.claude-plugin/plugin.json` (0.7.1 to 0.7.2 for a small change). The installer only picks up a new version.
3. Installs it from a local copy with `claude plugin marketplace update local-mods`, then `claude plugin update context-dusk@local-mods`. These names assume you installed it from your own folder as a marketplace called `local-mods`. If you installed from GitHub, use `context-dusk` with your marketplace's name instead.

Then start a fresh session to see the change. Avoid `/reload-plugins` in a session that's already running: it can leave two copies loaded, and both try to draw the sky.

When you're happy with it, commit and push the change to your fork.

## Files

- `hooks/register.tsx`: measuring, the bar, the panel, warnings and the slash command
- `hooks/scene.ts`: the SVG sky
- `tests/context.test.tsx`: run with `claude plugin test .`
