# Roadmap — Retro Wild Race

Status legend: [ ] todo · [~] in progress · [x] done

## Done (v1.0–v1.5)
- [x] Playable race vs 3 AI, 3 maps, 5 powers, countdown, results, replay, pause, mute
- [x] Double jump, wall cling/climb, shared power boxes, squash/stretch & flip animation
- [x] PWA (icon, fullscreen, offline), GitHub Pages, GoatCounter, share links

## Done in v1.6 (owner approved, live 2026-12-13)
- Settings (owner request): sound button cycles music+effects → effects only → off (saved); shake button turns screen shake + landing dip on/off (saved), and phone vibration on hits where the browser supports it (Android; iPhone Safari has no web vibration). Keys: M sound, V shake
- Livelier characters (owner request): poses blend smoothly between run/jump/fall/wall instead of snapping, springy head and tail that react to jumps and landings, airborne tuck at the apex, bigger arm swing and lean with speed, eye blinks
- Render/audio only: 72 headless races identical to v1.5

## Done in v1.5 (owner approved, live 2026-12-13)
- Speed lines in screen space while boosted; fade in/out, kept to top/bottom bands so the player stays clear
- Landing weight: squash scales with fall speed and holds briefly, side dust + ring on hard landings, small camera dip for the player
- Impact frame: white burst behind a runner for ~0.14s when hit (also on shield blocks)
- Hit-stop: ~0.08–0.11s time freeze when a power hit involves the player (not spikes); slight zoom punch when the player is hit
- Audio: master compressor, SFX bus with short dark echo, stereo pan for rivals, small pitch variation, music ducks under big hits, new wall-jump/footstep/impact sounds, heavier landing thump
- Respects prefers-reduced-motion (no speed lines or landing dip, less shake)
- Physics and AI untouched: 72 headless races (3 maps × 6 seeds × 4 characters) give identical results to v1.4

## Next (priority order)
1. [ ] Real iPhone/iPad Safari QA (owner) → fix device issues
2. [x] Feel & juice: screen-space speed lines, better landing/impact frames, hit-stop on power hits, richer audio mix (v1.5)
3. [ ] More track pieces: moving platforms, bounce pads, crumbling floors, conveyor; 2 more maps
4. [ ] Progression: coins from races, unlockable skins/accessories, best times saved locally
5. [ ] AI difficulty selector (easy / normal / hard)
6. [ ] Replace code-drawn characters with polished sprite sheets (Nano Banana art, owner-approved)
7. [ ] Portal readiness: CrazyGames SDK (ads via SDK only), cover art, trailer, metadata — submit only with owner approval
8. [ ] Online rooms with friends (needs a realtime server → cost decision by owner)
