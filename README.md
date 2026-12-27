# DekRush

A lane shooter that plays like the ads: shootable number gates, zombie hordes, weapon barrels and bosses. 40 levels, five worlds, upgrades and endless mode. No ads, no purchases.

**Install:** download `DekRush.ipa` from the [latest release](../../releases/latest) and open it in LiveContainer, Sideloadly or AltStore. Needs iOS 15 or later.

- `src/sim.js` game rules and level design, `src/render.js` and `src/models.js` 3D, `src/main.js` menus and controls, `src/audio.js` sound
- `ios/` iPhone shell and IPA packaging
- `npm ci && node build.mjs` builds `dist/index.html`, which also runs in a browser
- `node test/bots.mjs` plays the campaign with bots; `node test/tune.mjs` rebalances the levels

Every push to `main` builds an IPA, launches the game in an iPhone simulator, then publishes a release.
