# Sambal Speedway GP

[![make.fun competition](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/jmjuve/best-kart-racer-game-20261222-1600/rank.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/jmjuve/best-kart-racer-game-20261222-1600/reward.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600)

An original 8-kart racer on the Mount Kelana Circuit, a sunset spice-island
track with a volcano hairpin, a lagoon S-bend, a dirt shortcut, and a harbour
straight. Drift through corners to charge a mini-turbo, grab `?` boxes for
chili rockets, sambal slicks, bubble shields, comet crowns and monsoon gusts,
collect mangoes for top speed, and cross the finish first over 5 laps against
7 rival drivers.

## Play

Serve `game/` with any static server, or:

```sh
node serve.ts
```

Then open the printed address in a desktop browser. No network, no build step.

- **Drive:** arrow keys or WASD (or hold the mouse and point)
- **Drift:** hold Shift through a corner, release for a turbo
- **Item:** Space
- **Pause:** P · **Restart:** R · **Mute:** M
- Touch controls appear on touch screens.

Rival pace (Chill / Spicy / Volcano) and lap count (3–7) are chosen on the
menu. All art is drawn on canvas and all sound is synthesised live with
WebAudio — the game ships no image or audio assets.

## Layout

- `game/index.html` + `game/src/` — the game, split by job: `track.js`
  (circuit geometry), `karts.js` (physics), `items.js` (comeback items),
  `ai.js` (rival drivers), `render.js` (world and karts), `hud.js`
  (lap/position/item HUD, menu, podium), `audio.js` (synth sound),
  `main.js` (race director).
- `main.ts` — hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json`.
- `screenshots/` — real renders of the game (`?shot=cover|grid|items|finish`
  stages each moment with the game's own physics; see `shots.json`).

MIT licensed; see `LICENSE`.
