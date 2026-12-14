# Roadmap — Retro Wild Race

Status legend: [ ] todo · [~] in progress · [x] done

## Done (v1.0–v1.5)
- [x] Playable race vs 3 AI, 3 maps, 5 powers, countdown, results, replay, pause, mute
- [x] Double jump, wall cling/climb, shared power boxes, squash/stretch & flip animation
- [x] PWA (icon, fullscreen, offline), GitHub Pages, GoatCounter, share links

## Done in v1.25 (owner approved, live 2026-12-14) — Stages, speeds, cameras
- Each map has its own signature pieces (city gaps/towers/routes, desert drops/stairs/bounce, snow conveyors/crumble/islands, jungle ferries/bounce/elevators, volcano crumble/elevators/spikes).
- Every track has three parts: easy warm-up (first 20%), main (20–80%), dense final stretch (last 20%). Flat filler cut to 85% (80% in the final part).
- Research (res.mjs, 4 seeds x 5 maps): time in quiet stretches over 3s 22.7% -> 15.1%, longest quiet 7.6s -> ~4.4s, rank changes up.
- Slipstream: 0.5s close behind a rival (24–240px ahead, same height) gives +10% speed for 0.35s, with light speed lines.
- Camera looks at the ground 320px ahead while running, so drops and climbs are seen earlier.
- Balance: falcon umbrella 3.5s -> 3s (falcon win 33.5% -> 28.3%; all cats 22–28%).
- Daily challenge tracks are generated differently now, so an old daily ghost may not match today's track.

## Done in v1.24 (owner approved, live 2026-12-14) — Shorter dizzy, smoother control
- Dizzy after a hit is 30% shorter (same grace time after it). Time spent dizzy: 14.3% -> 10.5% of a race; race 36.7s -> 34.8s (20 sim races).
- Balance retune: fox dash .8s -> .7s, squirrel rocket-jump boost 1.4s -> 1.7s. Win rate per cat 21-31% (960 sim races).

## Done in v1.23 (owner approved, live 2026-12-14) — Faster, smoother, clearer race
Started from main v1.22 (22c9552). Preview: /preview-v123/ (baseline for comparison: /preview-v123/base.html; add ?perf=1&bot=1 to measure).
- No slow motion during the race: hit freeze, near-miss slow and photo-finish slow removed (sound and flash stay). Finish celebration after you cross the line stays.
- Pace +10% for everyone (G.fast=1.1); coyote time, jump buffer, spear target cycle and blade warning distance scaled so their real-time feel stays the same.
- Frame cap 0.05s -> 0.1s so slow phones don't lose game time; resolution steps down 3x -> 2x -> 1.5x when frames are slow; item-box glow without blur.
- HUD: ranking row under the bar removed (bar heads + big place number show the order), timer hidden while racing (kept in daily challenge and results), arrow to the runner ahead removed, other cats' fall messages removed, messages shorter (1.9s), speed lines fewer and at the edges, warning "!" drawn above effects.
- Camera keeps the last ground line low on screen so the landing spot stays in view; follows down with look-ahead; zooms out only for very high jumps; head and feet never leave the screen. Shake button now also turns off extra camera motion.
- Ability button: glow only when the ability can really be used (one test, abReady), dim ring while stunned.
- Sounds: same sound waits 60ms, other cats' footsteps and jumps silent, other cats' sounds give way when 4 played in 0.15s.
- Measured (20 sim races, before -> after): race 40.4s -> 36.3s, time in slow motion 4.2% -> 0%, freezes per race 6.4 -> 0, loud sounds peak per 0.25s 7.6 -> 5.5, landing ground visible while airborne 71% -> 78%, head visible 98% -> 100%, ability glow wrong 4.2% of frames -> 0.

### v1.23 additions after owner test (2026-12-14)
- Every runner starts with a different random item (no lightning at the start).
- Target marks for every attack item: spear = the target you pick (default: the runner just ahead, or 2nd place when you lead); lightning = everyone ahead; blade = the first runner in its path; trap = the runner right behind you.
- A row of rival faces under the place number shows who the item will hit; with a spear, tap a face to pick the target (desktop: T).
- Camera sits a little higher.

## Done in v1.22 (owner approved, live 2026-12-13) — Less frustration, clearer controls
- Play research (360 runner-races): a cat was stunned 13% of the race, 10% of hits came within 3s of the previous one, and the special ability sat full and unused 19% of the time.
- Grace after a hit is longer (0.9s → 1.6s after the stun): chain hits within 3s went from 10% to 0%, stunned time 13% → 12%.
- Guide bubbles in the first 3 races: jump (right side), item (left side), and what the special ability is. Every race: "<ability> جاهزة!" when it fills.

- Owner feedback: too much text on screen. Guide bubbles and the "ability ready" label now show in the first race only; "نجوت!" and "نطيت فوقه!" show at most once per race (sound and slow motion stay).

## Done in v1.21 (owner approved, live 2026-12-13) — Fairer cats and big moments
- Balance research: 720 simulated races (5 maps × 3 difficulties × 12 seeds × 4 picks). Before: win rate كنزو 28.5%, كنزي 22.9%, كنزوه 15.7%, عنونه 32.9%. After: 26.8%, 20.1%, 25.3%, 27.8%.
- كنزوه's trap rain is smart now: behind him when someone is chasing, otherwise thrown in front of the runner ahead (those never hurt him), plus a short 0.6s speed burst.
- "نجوت!" when a blade passes you, "نطيت فوقه!" when you jump a trap: short slow motion, happy face, sound (once per 3s).
- Photo finish: near the line with a rival within 70px, the game slows and zooms with "على الخط!".
- Cats get annoyed for a moment when someone overtakes them.
- Ability button fix (owner report): touch fallback for iPhone, a shake and "القوة تشحن… %" when it is not ready yet, and عنونه's umbrella now hops and glides when used on the ground (before, the landing cancelled it at once).

## Done in v1.20 (owner approved, live 2026-12-13) — Livelier cats: motion and faces
- Owner asked for more development of the characters, motion and feel.
- Faces: eyebrows and moods. Determined (countdown, turbo, dash), angry with gritted teeth after being hit, scared with big eyes and an open mouth when a weapon is coming or when falling far, happy closed-eye smile right after overtaking someone. Eyes look back at an incoming weapon and forward when chasing.
- Motion: crouch on landing, arms and legs flail on long falls, ready stance in the countdown, ears pulled back at speed, each cat has its own finish celebration (كنزو fist pump, كنزي bouncing, كنزوه swaying with arms up, عنونه arms out).
- Overtake whoosh sound for the player.
- Cosmetic only: sims identical to v1.19 on all difficulties; chase 0 stuck.

## Done in v1.19 (owner approved, live 2026-12-13) — Safari zoom fix, richer look, motion and sound
- Owner: fast repeated taps made Safari zoom the page and lose the race; wants more polish in movement, art and sound.
- Safari zoom: block double-tap and pinch zoom (touch handlers, gesture events, text-size-adjust, reset if the page ever zooms). Menu buttons still work.
- Art: soft contact shadows under every runner, sun glow and screen vignette, a dark foreground layer that slides faster than the track (grass, rocks, antennas), city floating lights, desert sand wind.
- Motion: running feet kick small dust puffs, runners lean forward with speed and boost.
- Sound: soft room reverb, warm chord pad and a lead tune every second loop, extra drive and brighter music near the finish, footsteps sound different per map, richer countdown, go and win sounds.
- Physics untouched: 72 sims per difficulty give exactly the same results as v1.18; chase 40 sims 0 stuck.

## Done in v1.18 (owner approved, live 2026-12-13) — Clearer art, pits, lasting weapons
- Owner asked: clearer, less saturated colours, sharper picture ("8K"), check the camera, a top board that shows numbers and places so you can target the runner ahead, ground weapons that hit everyone and stay a while, more distinct cats, and no falling glitch at pits.
- Pits: every gap between ground blocks now has a pit floor (`pf` solid) about 150px below. Falling in no longer respawns you; you jump/climb out (wall cling works). Average time to get out 1.2s, worst seen 2.6s.
- Blade: keeps going through runners and hits each once; when it stops it stays planted on the ground for 4s and hits anyone who touches it (not its owner). Trap: hits each runner once, snaps, stays 9s, then fades.
- Top bar bigger; a ranking strip under it: 4 cat heads in place order (1st on the right) with place numbers, you in gold, the runner directly ahead with a pulsing red ring (also on the bar).
- Colours: all map colours desaturated (backgrounds more, hazards less) so runners stand out. Sharpness: renders at the device's full pixel density up to 3x (was capped lower), auto drops to 2x if frames get slow. A browser can't show more pixels than the screen has, so "8K" isn't possible; native screen resolution is the maximum.
- Camera looks further ahead when boosting and follows jumps/falls a little.
- Cats more distinct: كنزو bigger with a blue scarf, كنزي round belly, كنزوه fluffy chest ruff, عنونه small with a pink tutu.
- Tests: 72 sims per difficulty 0 stuck; 60 pit races 0 unfinished; chase 0 bad; 35 daily days 0 bad and deterministic.

## Done in v1.17 (owner approved, live 2026-12-13) — Daily challenge
- Owner picked the daily challenge (التحدي اليومي).
- Menu: red "تحدي اليوم" button with a flame and your days-in-a-row count; a yellow dot until you finish today's challenge. It opens a panel: today's map, today's rule, your best today, days in a row, tries, and a countdown to the next challenge.
- Same for everyone on the same date (local date): seed, map (rotates through the 5 maps) and rule (7 rules, rotates) come from the date. Difficulty is fixed to normal; you pick your cat.
- Rules: يوم المطاردة (chase), جري صافي (no boxes), قوى مشحونة (special power charges 2x), يوم الرماح (every box = spear), يوم المناشير (every box = blade), يوم الصواعق (bolts, leader gets a shield), يوم التيربو (every box = turbo).
- Ghost: your best run today replays as a see-through cat (and a white dot on the top bar), so you race yourself.
- Score: best time today (chase day: best place). First finish of the day pays a bonus 40 + 10 per day in a row (max +110). Days-in-a-row resets if you skip a day.
- Results: today's record, flame count, bonus line, and "شارك نتيجتك" (phone share sheet, or copy) with date, rule, best and game link. Normal map best times are not touched by daily runs.
- Stored on the device only (rwr_dly, rwr_dghost). GoatCounter events daily-start / daily-finish.
- Tests: 280 daily sims (70 days x 4 cats, all 35 map/rule combos), 0 stuck, same date gives the same race; live flow checked (first-finish bonus, record, ghost save/replay, streak +1 next day, map restored after menu). Race mode unchanged (72 sims identical to 1.16).

## Done in v1.16 (owner approved, live 2026-12-13)
- Owner picked chase mode (وضع المطاردة).
- Menu: new toggle سباق / مطاردة (saved), start button text follows it.
- A wave chases the runners (colour per map: lava on volcano/desert, purple storm in city, avalanche on snow, green on jungle). Speed starts 310 and grows 4/s up to 450; never more than 950 behind the last runner; stops before the finish.
- Caught = out (banner "X لحقته الموجة!"). Falling with the wave close (checkpoint behind wave+220) = out. Last one standing wins ("آخر واحد صامد!"). Crossing the finish is safe.
- Rumble sound + small shake when the wave is within 560 of you; red edge glow when it is off screen and close; wave fill on the top progress bar.
- AI uses its special power to flee when the wave is within 480.
- Chase coins by place (50/30/20/10 x difficulty); no best-time record in chase. GoatCounter events chase-start / chase-finish.
- Owner renamed the characters to their 4 cats: كنزو (orange Scottish Fold), كنزي (grey and white British Shorthair), كنزوه (grey longer-haired Scottish Fold), عنونه (small honey-blonde Scottish Fold, cross-eyed). All four redrawn as cats (folded or upright ears, muzzle, whiskers, two eyes, cat tails, paws); glide power is now an umbrella (مظلة). Abilities and balance unchanged.
- 360 chase sims, 0 stuck: avg runners out per race easy 1.41, normal 1.38, hard 1.18; player (AI-driven) out easy 20%, normal 41%, hard 53%; player avg place 1.91 / 2.59 / 2.98. Race mode unchanged (216 sims 0 bad, same results as 1.15).

## Done in v1.15 (owner approved, live 2026-12-13)
- Owner asked for more ambition; first big idea: a special power per character.
- Meter fills over 15s of racing (+25% per power box). Own round button above the power button (keys Q / S / Down). Button glows when full; banner "قوتك جاهزة".
- Fox اندفاعة: 0.8s dash at 1.75x speed, can't be hit. Squirrel قفزة صاروخ: rocket jump (1.45x), 2 extra air jumps, short turbo. Raccoon مطر الفخاخ: 3 traps behind. Falcon تحليق: 3.5s glide (slow fall, 1.3x speed), wings drawn.
- AI uses powers smartly (fox dash only on a clear path, squirrel/falcon to save a fall, raccoon when rivals are behind); easy rivals use them late.
- Balance (normal, AI per character avg place): falcon 2.40, fox 2.28, raccoon 2.70, squirrel 2.57.
- Ability name on each character card in the menu.
- 480 sims 0 bad; difficulty order kept (player avg place easy 1.94, normal 2.66, hard 2.88).
- Owner: wants to know who is ahead (to aim the spear), clearer colours/shapes, no extra words like "انتبه للشوك".
- Each character has a team colour (fox orange, squirrel teal, raccoon purple, falcon red): coloured ring under rivals' feet, big numbered place pin above each rival (the one right ahead of you pulses bigger), edge arrow with head for the runner right ahead when off screen, bigger coloured heads on the top progress bar.
- Spear target is now a white crosshair above the target (not red, so it isn't confused with the falcon).
- Banners now only: who hit you, falls (who knocked whom). Removed spikes, shield, "you hit X" and "power ready" banners.
- Re-ran 216 sims 0 bad (render path exercised): easy 1.93, normal 2.61, hard 2.92.
- Preview link: /preview/ on the live site holds the candidate version (no service worker, noindex). Update it with each new candidate before asking to merge.

## Done in v1.14 (owner approved, live 2026-12-13)
- Owner: the left race board was too small and not needed; comic hit words not needed; iPhone doesn't vibrate; wants bigger ambition.
- Removed the race board and the hit words.
- New event banner (top centre, big, 2.4s, max 2): who hit you and with what, who you hit, who fell, who knocked whom off ("طيّحت X!"), shield blocks. Head of the runner on each banner.
- iPhone haptics: Safari has no vibrate API; iOS 18+ fallback toggles a hidden switch checkbox (works best inside a tap, so a hit's tick also fires on the next tap within 0.6s; power use ticks too).
- 360 sims 0 bad; difficulty order kept.

## Done in v1.13 (owner approved, live 2026-12-13)
- Owner report: game stuck on the "rotate your phone" screen while the phone was turned.
- The rotate screen now re-checks every half second and on visual-viewport changes, and only shows when both the orientation media query and the window size say portrait.
- It now explains the iPhone rotation lock and has a "العب كذا" button to play anyway.

## Done in v1.12 (owner approved, live 2026-12-13)
- Owner chose faster running: run speed 410 (was 360, +14%); a race takes about 42s (was about 48s).
- Weapons scaled with the run speed: blade 685 px/s, spear ramps 640 to 1080 px/s, so they still catch runners the same way.
- Fix: a runner stuck against a wall under a crumbling bridge kept wall-jumping into the bridge. Bumping a crumbling bridge from below now cracks it, and a ceiling bump while clinging drops the runner for 0.35s.
- New race board under the place number: all 4 runners in order with a status for each (يركض, مدوّخ, طاح!, وصل + time); the player's row is highlighted.
- Full screen: the full-screen button now shows on any browser that is not already full screen. Android/desktop/iPad go full screen; iPhone Safari (no full-screen support) gets clear "add to home screen" steps, shown once automatically on the first visit.
- 720 sims (5 maps, 12 seeds, 3 difficulties) 0 bad; difficulty order kept.

## Done in v1.11 (owner approved, live 2026-12-13)
- Owner feedback: weapons too small/hard to see, speeds off, needs more creativity.
- Blade 44px (was 32), 600 px/s (was 760), glowing ring, ghost trail, ground sparks; red ring after bouncing.
- Spear drawn bigger with thicker shaft, fire trail and glow; speed ramps 560 to 950 px/s (was 1350), life 4s, hit radius 40.
- Trap 48x22 (was 38x18) with a blinking light (yellow while arming, red when live).
- Bolt now falls from a storm cloud. Turbo shows a flame behind the runner.
- New: comic hit words (تشاك! طاخ! زززت! كلاك! صدّ!), power icon pops over any runner who grabs a box, red "!" over the player when a spear or blade is coming, warning beep when a spear targets the player.
- 360 sims 0 bad; difficulty order kept (player avg place easy 2.30, normal 2.50, hard 2.73).

## Done in v1.10 (owner approved, live 2026-12-13)
- Code-drawn characters upgraded: soft shading and highlights on heads, bodies, tails, gloves and shoes; limb highlights; head 13% bigger, eyes 12% bigger, thicker limbs.
- Faces react: pupils look up/down in the air, open mouth when jumping, happy closed eyes and big smile on win, wavy mouth when stunned, cheek blush, whiskers.
- Ears/crest swing with the tail spring and running bounce. Physics untouched (sims identical to v1.9).
- Win pose shows the face (back fist pumped up, front fist flexed); dizzy pose arm no longer covers the face.
- Sprite-sheet support ready but off: fill `ART` in index.html (one row of 6 frames: run A, run B, jump, fall, win, dizzy; hat anchor hx/hy). Characters without a sheet keep the code art.
- Nano Banana prompts written for the owner to compare (sprite sheet per character, 6 poses).

## Done in v1.9 (owner approved, live 2026-12-13)
- Difficulty picker in the menu (سهل / عادي / صعب), saved on the device. Same physics and rules for everyone, no rubber-banding; only the rivals' skill changes
- Easy: two beginner rivals + one easy rival. Beginners react later, sometimes freeze for a moment before a gap, and often hold attack powers instead of using them
- Normal: the same line-up as v1.0–v1.8 (easy, normal, hard). 120 headless races give identical results to v1.8
- Hard: one hard rival + two experts. Experts react faster, almost never misjudge a jump, take better routes, use powers sooner and raise a shield when a spear is aimed at them
- Coins scale with difficulty: easy ×0.6, normal ×1, hard ×1.5
- Checks: 360 headless races (3 difficulties × 5 maps × 6 seeds × 4 characters) all end, all 4 finish, 0 JS errors. A normal-skill bot playing as you over 50 races: easy average place 2.16 (34% wins, 2.9 hits taken), normal 2.38 (28%, 3.8), hard 2.88 (12%, 3.9)

## Done in v1.8 (owner approved, live 2026-12-13)
- Coins after every race (saved on the device): place 50 / 30 / 20 / 10 (5 if not finished), +2 per power box, +5 per rival you hit, +20 for beating your best time on that map. Shown on the results screen with your total
- Best time per map saved locally; shown on each map card in the menu and on the results screen when beaten (trophy)
- Hat shop from the menu button (hat + coin total): cap 60, headband 90, shades 140, party hat 200, horns 280, crown 400. Tap to buy, tap an owned one to wear or take off. Worn by your runner in the race, the menu preview, the progress bar and the results list (original drawings)
- No real money, no accounts; headless simulations never award coins
- Checks: 120 headless races (5 maps × 6 seeds × 4 characters) all end, all 4 finish, 0 JS errors; shop, menu and race render with every hat without errors

## Done in v1.7 (owner approved, live 2026-12-13)
- New track pieces, shared physics (player, AI prediction and powers all use stepBody): moving platforms (elevator up/down, ferry across a gap; riders are carried), bounce pads (big launch, a shortcut, not required), crumbling bridges (crack ~0.55s after anyone stands on them, gone ~3s, then back), conveyor ground (pushes forward or backward)
- 2 new maps: jungle falls (أدغال الشلال: waterfalls, palms, water below) and volcano (جبل البركان: lava below, smoking vents, embers); each favours its own pieces; menu shows 5 maps; 2 new songs
- New pieces also appear sometimes on the first 3 maps (so v1.6 race results are not identical by design)
- Owner requests (same branch): bigger weapons (blade, trap, bolt), blade bounces once off a wall and then hits anyone in its way (the thrower too; AI only throws when the path is clear), new spear power with a red target arrow cycling over rivals every 1.4s (press when it is on the rival you want; off-screen target shows an edge pointer), bigger view (zoom 1.4 → 1.62), livelier movement (longer stride, foot-strike squash and dust, lean along the jump arc, ghost trail on flips and big launches)
- Full screen: Fullscreen API on start where the browser has it (Android, iPad); on iPhone Safari (no web full screen) a menu button shows how to add the game to the home screen, which opens it without Safari's bars
- Checks: 200 headless races (5 maps × 10 seeds × 4 characters, after the owner requests too) all end, all 4 runners finish, deterministic, 0 JS errors; every crumbling bridge triggers; falls stay low (about 0.2 per runner per race)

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
3. [x] More track pieces: moving platforms, bounce pads, crumbling floors, conveyor; 2 more maps (v1.7)
4. [x] Progression: coins from races, unlockable skins/accessories, best times saved locally
5. [x] AI difficulty selector (easy / normal / hard)
6. [ ] Replace code-drawn characters with polished sprite sheets (Nano Banana art, owner-approved). v1.10 upgraded the code art and added sprite support; waiting for the owner's Nano Banana images to compare
7. [ ] Portal readiness: CrazyGames SDK (ads via SDK only), cover art, trailer, metadata — submit only with owner approval
8. [ ] Online rooms with friends (needs a realtime server → cost decision by owner)
