# context-dusk

A Claude Code mod that shows how full your session's context is, so you can see when it's time to wrap up before auto-compact kicks in.

- **The sky behind the chat** moves from morning to night as the context fills. Morning is calm and sunny, afternoon warms up, sunset arrives at 80%, and by 90% it's dusk with a red glow at the edges. The sky holds still and changes only as the context grows. It's drawn behind every panel, so anything moving in it would make the app redraw the whole window; a still sky costs next to nothing. The moon keeps to the left edge. The sun sits in the clear sky between the chat's frosted edge and the context panel, and moves with the panel as you resize it or close it; in a narrow window it stays near the right edge, so you still see it.
- **A bar above the prompt** starts with a small sun that sinks towards its horizon as the context fills, then shows tokens used, how far along the way to auto-compact you are, roughly how many turns are left, and the current stage. A soft glow in the sun's colour sits behind the sun and the dots, and from 90% a red halo joins it. Nothing in the mod moves: a pulse here measured at around 40% of a CPU core at dusk, because every change made the app redraw the frosted glass over the sky.
- **A side panel** (`/context-dusk`) reads in three glances. A ring shows how far you are towards auto-compact and a cautious turns-left estimate, with the stage and what to do under it. Below it, a short sum adds your conversation (which grows), the fixed overhead every session starts with and the room left up to the point where it compacts; **Details** opens what each is made of and the reserve beyond. A small chart shows how much each turn adds, and when the session last compacted. Checkpoint sits at the bottom, beside refresh and the Vivid/Calm switch.
- **A warning at 80% and 90%**, shown once each, with a Checkpoint button that asks Claude to save the session's state before you end or compact.

## Install

In Claude Code, add this repository as a marketplace, then install the mod from it:

```
/plugin marketplace add aragorn121/context-dusk
```

```
/plugin install context-dusk@aragorn121
```

Then start a new session. The same two commands work in a terminal as `claude plugin marketplace add aragorn121/context-dusk` and `claude plugin install context-dusk@aragorn121`.

## Make Checkpoint save where you want

The Checkpoint button asks Claude to save anything from the session that isn't written down yet, then tell you what it saved, so you can end the session or compact without losing anything.

By default Claude follows your project's own instructions (`CLAUDE.md`, `AGENTS.md` or similar) for where things go. To be specific, set **Checkpoint instructions** when you install, or later:

```
/plugin configure context-dusk@aragorn121
```

For example: `Put decisions in docs/DECISIONS.md and next steps in TODO.md.`

## Choose a mood

**Mood** has two settings, each its own scene. **Vivid: Bright Day**, the default, is high energy: a deep blue sky, a golden sun with still rays, rolling sunlit hills and wildflowers. Morning is cool and fresh, with dew mist in the dips and long, crisp white rays; by afternoon the light turns golden, the sun keeps only a few short, soft rays, the clouds catch gold and the shadows lengthen. Sunset blazes orange and dusk turns indigo.

**Calm: Still Morning** is quiet and reflective: long flat layers of land fading into mist, still water that mirrors the sky, one slender, leafy tree and a soft sun that glows rather than shines, butter-warm in the morning and honey in the afternoon. Morning is cool and misty; by afternoon the mist has lifted, the light is honey and the water glints. Sunset goes lavender to peach and dusk is a soft indigo with a moon.

In both, the sun follows the same path and sits in the same place beside the panel, the bar follows the mood, and the 90% warning is the same clear red.

Pick it when you install, or later with the same command:

```
/plugin configure context-dusk@aragorn121
```

To flip between them without leaving the session, press **Calm sky** or **Vivid sky** in the side panel, or type `/context-dusk calm`, `/context-dusk vivid` or `/context-dusk switch`. The sky, the bar and the panel change at once, and new sessions start with the mood you picked. If you change the Mood setting later, the setting wins and the switch starts from it again.

## Stages

| Stage | Context used | What you see |
| --- | --- | --- |
| Morning | under 50% | Blue sky, high sun |
| Afternoon | 50% to 80% | Warmer light, lower sun |
| Sunset | 80% to 90% | Orange sky, trees in silhouette, first warning |
| Dusk | 90% and up | Night sky, stars, red edge, a red halo behind the bar sun, second warning |

The percentage is measured against the point where auto-compact actually fires, read live from Claude Code after every turn. Change the auto-compact setting (400K, 500K, 1M or Auto) and the stages and warnings follow it on the next turn, with nothing to edit here. The scene adapts to dark mode.

## Changing the mod

The easiest way is to ask Claude Code. Start a session, name the mod and its folder, and say what you want, for example: "Change the context-dusk mod in `~/.claude/mods/context-dusk`: make the sun a little smaller." Claude then:

1. Edits the files and runs the tests with `claude plugin test .`.
2. Raises the version in `.claude-plugin/plugin.json` (0.7.1 to 0.7.2 for a small change). The installer only picks up a new version.
3. Installs the new version with `claude plugin marketplace update aragorn121`, then `claude plugin update context-dusk@aragorn121`. This works the same whether the marketplace points at GitHub or at your own folder (`claude plugin marketplace add ~/.claude/mods/context-dusk`). With GitHub as the source, push the change first.

Then start a fresh session to see the change. Avoid `/reload-plugins` in a session that's already running: it can leave two copies loaded, and both try to draw the sky.

When you're happy with it, commit and push the change to this repository, or to your own fork if you're not the owner.

## Files

- `LICENSE`: MIT
- `.claude-plugin/plugin.json`: the mod's name, version and settings
- `.claude-plugin/marketplace.json`: lets this repository be added as a marketplace
- `hooks/hooks.json`: names the hooks module the engine loads
- `hooks/register.tsx`: measuring, the bar, the panel, warnings and the slash command
- `hooks/gauge.ts`: the panel's ring gauge and its chart of growth per turn
- `hooks/scene.ts`: the sky, the sun in the bar and the bar's glow, all as still SVG
- `types/index.d.ts`: the values the mod keeps for the session
- `tests/context.test.tsx`: run with `claude plugin test .`
- `tsconfig.json`: for type-checking; it extends the types Claude Code writes into `.claude-plugin/types/` while the mod is loaded for development

## Licence

MIT. See `LICENSE`. You can use, change and share the mod freely, as long as the licence notice goes with it.
