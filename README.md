# 🌞 Sun Explorer

A calm, colorful web app that teaches a young child about **cardinal directions** and the **sun's path across the sky** — where it rises, where it goes at midday, where it sets, why summer arcs are big and winter arcs are small, and (the real question) *why the sun moves at all*.

**Live at [sun-game-pi.vercel.app](https://sun-game-pi.vercel.app)**

Built for a 5-year-old who can read a few short sentences, likes colorful web apps, and loves space and planets.

## What's inside

![Sky view](docs/sky.png)

- **🌄 Sky view** — a pastel meadow with a house, snowcapped mountains, and a lake. Drag the smiling sun along its dashed arc, or press play and watch the day flow by: sunrise in the east, midday toward the south (in Zurich), sunset in the west, then stars, a moon, and a cozy lit-up window at night. Big E/S/W letters sit right on the horizon, and a compass in the corner shows the same thing from above.

![Space view](docs/space.png)

- **🚀 Space view** — a 3D Earth (three.js) with a visibly tilted axis and a little house pinned to your city, lit by the sun from one side. The time slider spins the Earth, which is *why* the sun seems to move. Drag to orbit the view.

![Winter in Zurich](docs/winter.png)

- **📅 Month slider** — scrub through the year and watch the arc grow (June) and shrink (December), with day length, sunrise, and sunset shown as chips.
- **🌍 Three locations** — Zurich (northern hemisphere: sun arcs through the **south**), Singapore (equator: sun goes almost straight overhead), Sydney (southern hemisphere: everything mirrors through the **north**, and winter is in June).
- **🔊 Gentle sounds** — soft chimes at sunrise and sunset, tiny blips on buttons. Mutable.

The astronomy is cheerfully approximate but conceptually honest: real declination/hour-angle math drives the sun's altitude and azimuth, so arcs, day lengths, and hemisphere flips are all correct in shape.

## Running it

```bash
npm install
npm run dev      # local dev server
npm run build    # typecheck + production build to dist/
```

React + TypeScript + Vite. The sky scene is plain SVG; the space scene is three.js. No backend, no assets, no analytics — everything is drawn with primitives and emoji.

## How this was built

The whole app was designed and written by [Claude Code](https://claude.com/claude-code) from a parent's one-paragraph idea (`idea.txt`), a round of inline Q&A (`questions.txt`), and a shared spec (`SPEC.md`) that four parallel agents implemented against.
