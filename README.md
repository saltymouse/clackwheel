# Clackwheel

A 3D prize wheel (three.js) for picking random things on stream or in videos. The wheel is physically simulated:
a spring-loaded flapper strikes the pegs and bearing friction slows the wheel. Nothing is scripted, so the result
is whatever wedge the flapper rests on. The winning wedge then lifts off the wheel and flies to the centre.

**[Try the demo](https://saltymouse.github.io/clackwheel/)**

```sh
bun install
bun dev          # http://localhost:3000
bun test         # physics (all spin strengths, fling) and URL save/load
bun run build    # static site in dist/ (host anywhere, or point an OBS browser source at it)
bun run deploy   # build and publish dist/ to the gh-pages branch (the demo)
```

## Features

- **Items:** one row each, with a color (or the theme's), a finish and delete. Enter adds a row; pasting a
  multi-line list makes one row per line. 2–60 items.
- **Finishes:** solid ●, holographic ◈ (a foil mosaic whose rainbow shifts with the light angle as the wheel
  turns) and sparkle ✦ (glitter flakes that catch the light like tiny mirrors). Both react to movement, not a timer.
- **Spin:** Light / Spin / Strong buttons (`1` `2` `3`, `Space`), or drag the wheel and let go to fling it
  (can be turned off).
- **Winner reveal:** the wedge itself flies to the centre, then tilts gently so its finish catches the light.
  Optionally remove the winner after each spin.
- **Themes:** Neon Night, Gentleman's Club (mahogany, leather, brass, gold-leaf ornament, damask and lamplight),
  Studio Light, Candy Pop. The interface font stays the same in every theme.
- **Language:** English / 日本語 (defaults to the browser's language).
- **Phones and tablets:** below 900px wide (or 560px tall) the editor becomes a drawer behind the ☰ button and
  the wheel gets the whole screen.
- **Present:** fullscreen with the editor hidden (`F`); `H` just hides the editor. Hidden on iPhone, where
  browsers can't go fullscreen.
- **Saving and sharing:** everything saves in the browser, and the address bar always holds a link to the
  current wheel, e.g. `?i=Pizza,Tacos~ff3b5c*h,Sushi*s&t=club&r=1`: items (`~hex` color, `*h` holo, `*s`
  sparkle), `t` theme, `r=1` remove winner, `f=0` no fling, `l=ja` language. A link with items overrides what's
  saved. Reset restores the defaults.

## Roadmap

- Test on real phones and tablets (iPhone Safari, Android, iPad) and tune sounds and finishes there.
- Swipe to close the drawer.
- Transparent / green-screen background for stream overlays.
- Per-item odds.
- More languages.
- A native iOS app in Swift (RealityKit), not a web wrapper.
