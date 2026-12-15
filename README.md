# Pelican on a Bike

Day 5 of [Advent of AI Slop](https://advent-of-slop.quesma.com) — *Pelican on a bike*.

The pelican asked the fisherman for his catch. The fisherman said no. So the
pelican took his bike, and now he owns the beach: a tilt-steered run along the
surf where speed only ever increases, the tide's swash trips you if it catches
your wheels, and every near-miss feeds a multiplier that grows to x8. Crash and
the wreckage is the payoff — slow-motion tumble, feather burst, crowd watching.

- **Steer:** tilt your phone (landscape). Desktop fallback: ← / → or A / D.
- **Score:** pass close to pedestrians, tents, stones, sandcastles, umbrellas,
  coolers and surfboards. Grazes add to the multiplier; milestones every 250 m.
- **Lose:** hit anything, or let the in-rushing swash reach your wheels.

One canvas, three.js, no runtime assets: everything — beach, sea, dunes, house
row, pier, lighthouse, Mii-style crowd, seagulls, pelican, bicycle, audio — is
procedural geometry and synthesized WebAudio.

## How to play it

```sh
pnpm install
pnpm dev      # http://localhost:5173/
pnpm build    # typecheck + build to dist/
```

## Sources

The pelican's character work is grounded in real anatomy, not guesswork:

- [San Diego Zoo — Pelican](https://animals.sandiegozoo.org/animals/pelican): pouch as
  dip-net, totipalmate (fully webbed) feet, clumsy waddle on land, gular flutter
  used to cool off — the pouch ripple at speed comes from this.
- [Australian Museum — Australian Pelican](https://www.australian.museum/learn/animals/birds/australian-pelican/):
  legs set far back, 13-litre pouch, short legs and webbed feet.
- [Wikipedia — Pelican](https://en.wikipedia.org/wiki/Pelican): bill/pouch structure,
  rolling gait on land.
- [Science of Birds — Pelicans of the World](https://www.scienceofbirds.com/blog/pelicans-family-pelecanidae):
  pouch collagen and vascularisation, mandible spread.

Game lineage (the near-miss scoring loop):

- [Racing Moto](https://finestandroid.com/racing-moto-finestandroid-com/) and
  [Highway Rider](https://www.mytinyphone.com/game/3563/): tilt-to-steer, proximity
  scoring, speed that rewards daring.
- [Traffic Rider notes](https://en.namu.wiki/w/Traffic%20Rider): combo/multiplier
  structure for close overtakes.

Rendering follows the look-dev playbook used for days 11 and 14 of this calendar
(three.js r187: ACES tone mapping, PMREM sky IBL held low, tight shadow bounds,
fixed-substep sim, rAF wrapped in try/catch).

## How it was made

- Model: Qwen 4 (via the OpenCode agent harness).
- Rounds: beach + rig + tilt steering → crowd/obstacles/scoring/wreck → swash,
  gulls, milestones, intro vignette → synthesized audio → preview + docs.
- Verified headlessly with Playwright + SwiftShader WebGL at every round:
  state polled through a debug handle (`window.pelicanGame`), screenshots at
  each milestone, full menu → intro → run → wreck → game-over → restart flow.
- Tokens, session `ses_d8573e0aeffeiooHxzD7343Sxn`, as of the final push:
  37,175 in / 60,246 out / 42,973 reasoning / 9,232,239 cache-read.
