# Handoff — Retro Wild Race (سباق البرية)

Read this before changing anything. Several AI agents (Claude, ChatGPT, Codex) may work on this repo; do not redo finished work.

## Live
- Game: https://alshalanhub.github.io/retro-wild-race/ (GitHub Pages from `main` root). **`main` = live build.**
- Short share links: `/family`, `/friends` (redirect with `?campaign=launch&ref=...`).
- Analytics: GoatCounter `alsh3laan` — pageviews + events `race-start`, `race-finish` (see `track()` in index.html).
- Test link (owner approved 2026-12-13): https://alshalanhub.github.io/retro-wild-race/preview/ = the candidate version waiting for approval. Build it with `git show feature/vX:index.html > /tmp/i.html && python3 tools/make_preview.py /tmp/i.html X` (removes service worker + manifest, adds noindex and a "نسخة تجربة" pill), commit `preview/` to `main`, and send the owner this link with every update. Progress/coins are shared with the live game (same origin, same localStorage).

## Working rules
- Develop on a branch (`dev` or `feature/*`). Merge to `main` only after the owner approves.
- No new paid services, accounts, publishing to portals/stores, or public posts without the owner's approval.
- UI language Arabic, minimal text (no power names, no tutorial text). Western numerals.
- Before merging: run full-race simulations (`window.RWR.simulate(seed,map,char)`) on all 5 maps (0–4), several seeds; all 4 runners must finish, 0 JS errors. Test touch at 932×430 landscape.
- Bump `VERSION` in `sw.js` on every release.

## Locked design decisions (from the owner)
- Fun Run 1 (2012) feel, original art/names only — do not copy Dirtybit assets or names.
- Controls: **right half = jump, left half = power**. Keyboard: Space/↑ jump, X/Enter power, M sound mode, V shake.
- Movement: auto-run, jump, **double jump**, **wall cling + wall-jump climb**. No slide.
- Power boxes give one power to **every** runner (not first-come). 6 powers: speed, shield, trap, bolt (hits everyone ahead), blade (bounces once off a wall, then can hit anyone, the thrower too), spear (a red arrow cycles over the rivals every 1.4s; the spear homes on the rival under the arrow when fired, like the targeting idea from the 2012 original).
- 4 runners: player + 3 AI using the same physics (no rubber-banding/cheats).
- Camera close (zoom 1.62, owner asked for bigger), player ~35% from left.
- Difficulty (rwr_diff 0/1/2) only picks rival AI profiles from AIP via DIFF; normal must stay identical to the original line-up. Never give AI physics advantages.
- Progress saved locally (rwr_coins, rwr_own, rwr_hat, rwr_best): coins per race, hats bought with coins, best time per map. In-game coins only, no real-money purchases without owner approval.
- Settings saved locally: sound mode (all / effects / off), shake on/off.

## Architecture (index.html, single file)
- Seeded level gen `genLevel(seed,map)` → same track for same seed (ready for online rooms).
- Track pieces live on solids: `mv` moving platform (position from time via `mvAt`, pass the time to `stepBody`), `bp` bounce pad, `cr` crumbling bridge (state changes only in `update`; a body hitting one from below sets `b.bonk`, which `update` turns into a crack), `cv` conveyor. Keep AI prediction (`sim`) using the same `stepBody`.
- Fixed-step physics `update(1/120)`; shared `stepBody()` for runners, AI prediction, blades, traps.
- HUD: `feed(txt,col,who)` + `drawFeed()` big event banners (hits on/by the player, falls); owner rejected a side board and comic hit words (v1.14). iPhone haptics via hidden switch checkbox `HAP` in `buzz()`.
- Abilities (v1.15): `ABS`, `useAbility`, `aiAbility`; meter `r.ab` (AB_T=15s), body fields `dash`/`glide`/`xj` read in `stepBody` and copied in `sim`. Keep the 4 characters balanced (check avg place per character).
- Runner input comes from player input or `aiInput()`; add a network controller for multiplayer.
- Characters (owner, 2026-12-13): the owner's 4 cats. Internal ids stay fox/squirrel/raccoon/falcon (abilities, AI, team colours): fox = كنزو (orange Scottish Fold, male), squirrel = كنزي (grey and white British Shorthair, female), raccoon = كنزوه (grey longer-haired Scottish Fold, female), falcon = عنونه (small honey-blonde Scottish Fold, female, cross-eyed). One cat head drawer in `drawHead0` driven by CH fields (fold, bsh, long, cross, stripe, iris). Falcon power is now an umbrella glide (مظلة).
- Art drawn in code: `drawRunner`, `drawHead`, `drawIcon` (replaceable by sprite sheets). Helpers: `vol()` shaded fill with outline, `earRot()` ear swing, `mouthO()`/`wavy()` mouths. Run speed RUN=410 (v1.12, owner chose faster). Weapons (v1.12): blade 44px at 685 px/s, spear ramps 640 to 1080 px/s, trap 48x22; scale weapon speeds with RUN; keep weapons readable on screen (owner feedback). Art changes must never touch physics; check sims stay identical. Sprite sheets go in `art/` and are switched on per character in `ART` (owner-approved images only).

See ROADMAP.md for what to build next.
- Daily challenge (v1.17): `todayDaily()` derives seed/map/rule (`TWS`) from the local date; `G.daily` is set only while a daily race runs (map restored in `toMenu`). Ghost = player x,y at 15 Hz in `G.rec`, saved to `rwr_dghost` on a new daily best. `RWR.simDaily(date,ci)` runs a headless daily race for tests.
- v1.18: pit floors are solids with `pf:1` added at the end of `genLevel` (AI `sim` treats landing on one as failure). Blades: `b.hit` set, planted `b.pl` for `BLADE_GROUND` s; traps: `t.hit` set, live `TRAP_LIFE` s; `hazardHit` returns `'blade:i'` for planted blades. `DPRMAX` 3, auto drop to 2 on slow frames. Map colours pass through `desat()`. Ranking strip under the top bar uses `nextAhead(p)`.
- v1.19: Safari zoom guard (IIFE before `#fsb` handler). Cosmetic only, never in `update`: `drawShadows` (contact shadows + footstep dust), `drawFore`, `drawVignette`. Audio: music lowpass `A.mlp` (opened by `MUS.setHype` near the finish), convolver reverb, `A.pad` chords, lead tune on odd `MUS.loop`.
- v1.20: runner render state in `render` (not `update`): `r.land` crouch timer, `r.happy` after overtaking, `r.mad` after stun, springs `lk` (eye look) and `eb` (ears back). Passed to art as `st.emo` ('det','mad','scared','happy'), `st.land`, `st.ready`, `st.cid` (per-cat win pose in `pose0`).

## v1.21 notes
- `racAhead(r)` finds the nearest runner ahead (40–700px). Raccoon ability throws traps in front of it when nobody is behind; such traps carry `safe=1` so they never hit their owner (see `hazardHit`).
- `moments(p)` runs from `render` only (never in simulations): near-miss on blades/traps (`o.nc`/`o.nm` flags, `G.nmAt` 3s cooldown, `G.nm` short time-scale in `frame`) and photo finish (`G.pf`, uses `G.slow`).
- Balance check: /home/claude/rwr-test/balance.mjs style script, 720 races, per-cat win %.

## v1.24 notes
- STUNK (.7) scales the dizzy time in hit(); o.inv still uses the full duration.

## v1.23 notes
- aimList(p) says who the held item will hit; spearTarget() uses r.tgtSel (picked by tapping a face in the target row under the place number, pickTgt) or the runner just ahead. Starting items are dealt in startRace.
- G.fast (1.1) is the global pace; the sim itself is unchanged per sim-second, so balance tests (simulate) are unaffected. Times shown and saved are sim seconds.
- Don't bring back G.hitstop / G.nm / mid-race G.slow without the owner asking; frame() still supports them.
- abReady(p) is the single test for the ability glow and the press. Camera state: G.cam.gy (last ground line).
- tools/make_preview.py takes an output path; previews get a test-only probe: ?perf=1 (frame timing overlay at the finish), ?bot=1 (computer drives your cat).

## v1.22 notes
- `tips()` (called from the HUD draw, never in simulations) drives DOM bubbles #tj/#tp/#ta. `store 'tut'` counts tutorial races (first 3). Comments inside one-line code must use /* */, not //, or the rest of the line is lost.
- `hit()`: inv = stun + 1.6s.

## v1.25 notes
- genLevel: SIG per map + EASY list; three parts (warm-up 20% / main / final 20%); FLK scales flat() widths.
- Slipstream: r.dc counts time close behind a rival; r.draft=.35 gives tgt*1.1 in stepBody; speed lines at .55.
- Camera: G.cam.ga = ground height ahead (p.x+320, solids h>=600, not pf), blended at .45 and clamped -120..140.
- Falcon glide 3s. Research script: rwr-test/res.mjs (pacing per map).
