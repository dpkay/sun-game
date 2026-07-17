# Sun Explorer — build spec

A single-screen React+TypeScript (Vite) web app for a 5-year-old who can read short simple sentences. It teaches: the sun rises in the east, arcs across the sky (via south in the northern hemisphere, north in the southern), sets in the west; summer arcs are big, winter arcs are small; and the *reason* the sun moves is that the Earth spins. Calm, gentle, colorful, pastel. English. Runs on a 13" MacBook (trackpad, not touch). Astronomy is cheerfully approximate but conceptually right.

Project already scaffolded: `package.json` (react 18, three ^0.169, vite 5, TS strict with `noUnusedLocals`/`noUnusedParameters`), `index.html` (root div id="root", loads `/src/main.tsx`), `tsconfig.json`, `vite.config.ts`. Dependencies may still be installing — DO NOT run npm/tsc/vite. Just write your assigned files, exactly matching the contracts below. Use plain CSS classes (styles live in `src/styles.css`). No external assets, fonts, or network fetches — everything drawn with SVG/canvas/three.js primitives and emoji.

## Shared state (owned by App)

- `view: 'sky' | 'space'`
- `time: number` — hours, 0..24 float (local solar time)
- `day: number` — day of year, 0..364 (non-leap)
- `locationId: 'zurich' | 'singapore' | 'sydney'`
- `playing: boolean` — when true App advances time via requestAnimationFrame at 0.5 hours per real second, wrapping at 24
- `soundOn: boolean` (default true)

## File contracts

### src/lib/solar.ts

```ts
export interface Location { id: 'zurich' | 'singapore' | 'sydney'; name: string; flag: string; lat: number }
export const LOCATIONS: Location[]
// zurich: Zurich 🇨🇭 lat 47.4 · singapore: Singapore 🇸🇬 lat 1.35 · sydney: Sydney 🇦🇺 lat -33.9

export function declinationDeg(day: number): number
// 23.44 * sin(2π * (day - 80) / 365)

export interface SunPos { altDeg: number; azDeg: number }
// azDeg measured from north, clockwise, 0..360 (N=0, E=90, S=180, W=270).
export function sunPosition(latDeg: number, day: number, hours: number): SunPos
// hour angle H = (hours - 12) * 15 deg. sin(alt) = sin(lat)sin(dec) + cos(lat)cos(dec)cos(H).
// cos(az) = (sin(dec) - sin(alt)sin(lat)) / (cos(alt)cos(lat)), clamp to [-1,1], az = acos(...);
// if H > 0 then az = 360 - az. Guard cos(alt)≈0.

export function sunTimes(latDeg: number, day: number): { sunrise: number; sunset: number }
// cosH0 = -tan(lat)tan(dec) clamped to [-1,1]; H0hours = acos(cosH0) in deg / 15;
// sunrise = 12 - H0hours, sunset = 12 + H0hours.

export function facingAzimuthDeg(latDeg: number, day: number): number
// 0 (face north) if declinationDeg(day) > latDeg, else 180 (face south).
// This is the direction the sky view faces (toward where the sun culminates).

export function wrap180(deg: number): number  // normalize to (-180, 180]

export const MONTH_STARTS: number[]  // [0,31,59,90,120,151,181,212,243,273,304,334]
export const MONTH_NAMES: string[]   // ["January", ...]
export function dayToDate(day: number): { month: number; dayOfMonth: number; monthName: string } // month 0-based

export function seasonLabel(latDeg: number, day: number): string
// If |latDeg| < 10 → "Warm all year 🌴". Otherwise by month, northern hemisphere:
// Dec/Jan/Feb "Winter ❄️", Mar/Apr/May "Spring 🌸", Jun/Jul/Aug "Summer ☀️", Sep/Oct/Nov "Autumn 🍂".
// Southern hemisphere: swapped (Jun/Jul/Aug Winter, etc).
```

### src/lib/sound.ts

Gentle Web Audio synth, no assets. Lazily create a single `AudioContext` on first use (resume if suspended). All sounds soft (peak gain ≤ 0.08, quick exponential decay), sine/triangle oscillators.

```ts
export function setSoundEnabled(on: boolean): void
export function blip(): void          // tiny two-note UI click, ~0.15s (e.g. 660→880 Hz)
export function chimeSunrise(): void  // rising 3-note arpeggio, e.g. C5 E5 G5, ~0.6s
export function chimeSunset(): void   // falling 3-note arpeggio, e.g. G5 E5 C5, ~0.6s
```
All are no-ops when disabled. Never throw (wrap AudioContext creation in try/catch).

### src/main.tsx

Standard: createRoot, render `<App />` in StrictMode, import `./styles.css`. App is default export from `./App`.

### src/components/SkyView.tsx

```ts
interface Props { latDeg: number; day: number; time: number; onTimeChange: (t: number) => void }
export default function SkyView(props: Props)
```

Root: `<div className="sky-view">` containing one `<svg viewBox="0 0 1000 600">` with `width="100%"`, `preserveAspectRatio="xMidYMid slice"`, `style={{display:'block'}}`, height auto/100%.

**Projection.** Horizon at y=470. `facing = facingAzimuthDeg(lat, day)`. For any sun position: `rel = wrap180(azDeg - facing)`, `x = 500 + (rel / 135) * 500`, `y = 470 - Math.sin(alt in rad) * 430` (clamp alt ≥ 0 for drawing). So the view spans ±135° of azimuth around the facing direction. In Zurich (facing south): East appears left, South center, West right. In Sydney (facing north): East right, North center, West left — a nice teachable mirror flip.

**Layer order (back to front):**
1. Sky rect: `<linearGradient>` vertical, colors computed per frame (see day/night below).
2. ~30 stars (fixed hardcoded positions above y 400, small white circles, group opacity = nightness).
3. Sun's arc for today: sample t=0..24 step 0.1h, keep samples with altDeg > 0, draw as dashed white polyline (opacity 0.5).
4. Moon: at azimuth azSun+180, altitude −altSun; draw only when its alt > 2°; pale circle r≈20 with 2–3 crater dots, group opacity = nightness. Not interactive.
5. The sun (see below).
6. Landscape: back mountain range (soft blue-grey `#b8c7dd`, polygon peaks up to y≈320, white snowcap triangles), front green hills, meadow rect from y=470 down (`#7cb85c`), lake (light-blue ellipse `#7ec8e3` on the right with a lighter inner ellipse), little house on the left (cream body, terracotta roof, door, one window), a simple tree, 6–8 small flowers (tiny colored circles on stems). The sun is drawn *behind* the landscape so it visibly sets behind the mountains.
7. Night tint: rect covering y 360..600 with a vertical gradient from transparent to dark navy, overall opacity = nightness * 0.45.
8. House window glow: window rect fill `#ffe9a8` plus soft radial glow circle, opacity = nightness (the house lights up at night — cozy).
9. Horizon direction labels: for each of N(0°) E(90°) S(180°) W(270°), compute rel/x as above; if |rel| ≤ 130 render a small white rounded pill (rect rx=10) at the horizon with the big bold letter (E green, S orange, W purple, N blue). Also tiny tick marks at NE/SE/SW/NW if in view (no letters needed).

**The sun.** Group at its (x,y): soft radial glow circle r≈60, body circle r=28 fill `#FFD75E` stroke `#F5A623` strokeWidth 3, gentle face (two small dark dots, smile path). 8 short rounded rays. Draw only when altDeg > -6 (fade opacity in from -6..0). Cursor `grab`.

**Dragging.** Pointer events on the svg element (`onPointerDown` on the sun group sets dragging + `setPointerCapture`; move/up on the svg). Convert client coords to viewBox coords via `getBoundingClientRect` scaling. While dragging: among the precomputed daylight samples (t, x, y), pick the t of the sample nearest the pointer (2D distance) and call `onTimeChange(t)`. Memoize samples on (latDeg, day). Scale the sun up ~1.08 while dragging.

**Day/night colors.** `altDeg` of current sun. `dayness = clamp((altDeg + 8) / 16, 0, 1)`; `nightness = 1 - dayness`; `glow = exp(-(altDeg/7)²)` (twilight warmth). Hex-lerp helper `mix(a, b, f)`. Sky top = mix('#0a1a3a', '#4a9fe8', dayness). Sky bottom = mix(mix('#16244d', '#bfe3ff', dayness), '#ffb26b', glow * 0.75).

### src/components/CompassView.tsx

```ts
interface Props { latDeg: number; day: number; time: number }
export default function CompassView(props: Props)
```

A fixed-size svg (~170×170, viewBox 0 0 170 170) meant to overlay the sky view (parent positions it via `.compass-overlay`). North up. Semi-transparent white circle background (opacity ~0.85), thin border. Bold letters N (blue, top), E (green, right), S (orange, bottom), W (purple, left) just inside the rim; tiny dots at intercardinals. Kid emoji 🧒 (font-size ~26) at center. Today's sun path on the compass: sample the daylight hours, place each at angle az on a rim-radius ~62 (x = 85 + r·sin(az), y = 85 − r·cos(az)), draw as a dashed `#f5a623` polyline — this shows "rises in the east, sets in the west" from above. Current sun: yellow circle r=9 with 4 tiny rays at its az position, with a line from center to it; when the sun is below the horizon (altDeg < 0) show it faded (opacity 0.3) and the line dashed. Small label "Compass" under nothing — omit labels, keep clean.

### src/components/SpaceView.tsx

```ts
interface Props { latDeg: number; day: number; time: number; locationName: string; flag: string }
export default function SpaceView(props: Props)
```

Root `<div className="space-view" ref={...}>` filling its container; three.js renderer canvas appended inside. Plain three.js (no react-three-fiber). Import `OrbitControls` from `'three/addons/controls/OrbitControls.js'`.

Setup once in `useEffect(..., [])`; pass live props into the render loop via a ref (`propsRef.current = props` each render). Cleanup on unmount: cancel RAF, dispose renderer, remove canvas.

Scene:
- Background `#050914`. ~600 stars: `THREE.Points` randomly on a sphere radius 60, size ~0.14.
- Camera: PerspectiveCamera fov 42, position (0, 3, 10), OrbitControls (damping on, enablePan false, minDistance 4.5, maxDistance 25, target origin).
- **Earth**: `tiltGroup` with `rotation.z = -23.44°` (axis tips toward +x) containing `spinGroup` containing:
  - ocean sphere r=1.3, MeshLambertMaterial `#3b82c4`
  - ~14 "continent" blobs: small green spheres (MeshLambert, vary `#4f9e4f`/`#6fb96a`/`#8bc34a`), radius 0.18–0.4, squashed (scale y ~0.55), centered near the surface (position = direction · ~1.22) at fixed hardcoded lat/lon spots → a cute bumpy low-poly-looking planet
  - polar caps: white flattened spheres at y ≈ ±1.22
  - axis: thin white/orange cylinder (r 0.015, length 3.8) along y — makes the tilt visible
  - **marker**: at the location's latitude, longitude 0 (local +x): tiny red house (box 0.09 + cone roof) sitting on the surface, oriented outward, plus a billboard Sprite label above it (canvas texture: `${flag} ${locationName}` in bold ~36px on transparent, sprite scale ~(1.6, 0.4, 1)). Rebuild marker/label when latDeg or locationName changes (small `useEffect` on those, using refs to the groups).
- **Sun**: group positioned at angle θ around Earth in the x-z plane, distance 8: `θ = ((day - 172) / 365) * 2π`, position (cos θ · 8, 0, sin θ · 8). Contains: sphere r=0.55 MeshBasicMaterial `#FFD75E`, a glow Sprite (radial-gradient canvas texture, scale ~3.5), and a `DirectionalLight` (intensity ~2.2) whose target is the origin (add target to scene). June solstice (day 172) → sun at +x → toward the tilted north pole → big summer arcs. AmbientLight `#334466` intensity ~0.5 so the night side is faintly visible.
- **Spin**: each frame, `spinGroup.rotation.y = H - θ` where `H = ((time - 12) / 24) * 2π * 2` — careful: H must be `(time - 12) * 15°` in radians, i.e. `((time - 12) / 12) * π`. At the marker's local noon it faces the sun; at midnight it faces away.
- Render loop: update controls, update sun position + spin from propsRef, render.
- Handle resize with a ResizeObserver on the container (update renderer size + camera aspect).

### src/components/ControlsBar.tsx

```ts
interface Props {
  view: 'sky' | 'space'; onViewChange: (v: 'sky' | 'space') => void;
  time: number; onTimeChange: (t: number) => void;
  playing: boolean; onPlayingChange: (p: boolean) => void;
  day: number; onDayChange: (d: number) => void;
  locationId: string; onLocationChange: (id: 'zurich' | 'singapore' | 'sydney') => void;
  soundOn: boolean; onSoundChange: (on: boolean) => void;
}
export default function ControlsBar(props: Props)
```

A card (`.controls`) with three rows:
1. `.controls-row-top`: view toggle (two big pill buttons "🌄 Sky" / "🚀 Space", active state highlighted) · location buttons (flag + name, one per LOCATIONS entry, active highlighted) · sound toggle button (🔊/🔇) pushed to the right.
2. Time row: round play/pause button (▶️/⏸️, calls onPlayingChange) · a big `input[type=range]` min 0 max 24 step 0.05 for time · a monospace-ish time readout like "07:30" plus ☀️/🌙 depending on whether the sun is up (use sunTimes with the *current* location lat — pass lat? No: keep ControlsBar dumb, just show 🌞 between 6 and 18, 🌙 otherwise... simpler and fine) — actually show the formatted time only, no icon needed.
3. Season row: label "Month" · `input[type=range]` min 0 max 364 step 1 for day · readout like "21 June · Summer ☀️" — needs seasonLabel, so DO pass latDeg: add `latDeg: number` to Props. Under the slider, a `.month-ticks` row of 12 letters J F M A M J J A S O N D, each positioned at `left: (MONTH_STARTS[i] / 364) * 100%` inside a relative container.

Call `blip()` from sound lib on every button click. Slider labels big and friendly.

### src/App.tsx (default export) + src/styles.css

App owns all shared state (defaults: view 'sky', time 10, day 172 (late June), locationId 'zurich', playing false, soundOn true).

- Play loop: `useEffect` on `playing` → RAF loop advancing time by 0.5 h/s (use timestamp delta), wrap mod 24.
- Sunrise/sunset chimes: watch sun altitude sign (from `sunPosition`) across time changes with a `useRef` of previous altitude; on − → + call `chimeSunrise()`, on + → − call `chimeSunset()`. Also call `setSoundEnabled` whenever soundOn changes.
- Layout: header (`.header`): title "🌞 Sun Explorer" + subtitle "Where does the sun go all day?". Main `.stage` (position relative, rounded, overflow hidden, fixed aspect ratio ~16/9, max-height ~62vh): renders SkyView (plus `<div className="compass-overlay"><CompassView/></div>`) or SpaceView per `view`. Below stage, inside it at the bottom as an overlay pill (`.caption`): the caption sentence. Then ControlsBar. Also small info chips row (`.chips`) between stage and controls: "🌅 Sunrise 06:12" · "🌇 Sunset 20:48" · "🕑 Day length 14 h" (from sunTimes, hours rounded to minutes).
- Caption logic (one friendly sentence, ≤ ~12 words, for a 5-year-old). Compute sunrise/sunset & altitude. Cases:
  - night (time < sunrise − 0.3 or > sunset + 0.3): "It's night! The sun is shining on the other side of the Earth. 🌙"
  - within 1 h after sunrise: "The sun is rising in the east! 🌅"
  - within 1 h before sunset: "The sun is setting in the west! 🌇"
  - within ±1 h of 12: if max altitude > 80°: "It's midday — the sun is almost straight overhead!" else "It's midday — the sun is towards the {south|north}, high in the sky." (south if facingAzimuthDeg is 180)
  - other morning: "The sun is climbing up the sky, moving away from the east."
  - other afternoon: "The sun is sliding down towards the west."
  - When view is 'space', append a second short line (`.caption-sub`): "The Earth is spinning — that's why the sun seems to move!"
- styles.css: pastel warm background (`#fdf4e6`-ish), system-ui rounded feel (font-family: -apple-system, "SF Pro Rounded", system-ui, sans-serif; bold weights), white rounded cards with soft shadows, big friendly buttons (min height 44px, border-radius 999px, pastel active states), `accent-color: #f5a623` for range inputs, `.compass-overlay { position:absolute; top:14px; right:14px; }`, `.caption { position:absolute; bottom:14px; left:50%; transform:translateX(-50%); background:rgba(255,255,255,.92); border-radius:999px; padding:10px 22px; font-size:20px; font-weight:700; }` with `.caption-sub` smaller under it (caption becomes a rounded box, not pill, when two lines). `.stage`, `.sky-view`, `.space-view` all fill: sky-view svg `width:100%; height:100%; display:block`. Month tick letters small, muted. Whole app centered, max-width ~1100px, everything fits a 13" MacBook screen without scrolling (use `height:100vh; display:flex; flex-direction:column` on `.app`, stage flex-grows).

## Quality bar

- TypeScript strict; no unused locals/params; no `any` unless unavoidable (three.js canvas contexts ok).
- Calm and gentle: no flashing, springy CSS transitions ≤ 300ms, soft colors.
- Everything must compile together exactly per these contracts — other files are being written in parallel against the same spec.
