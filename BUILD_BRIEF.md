# Build brief

For whoever works on this next. Updated 28 December 2026.

## Decisions
- For Transition Year (15 to 17), Republic of Ireland only. Mature look, no mascots, nothing childish.
- Students have no robot. Everything works with the virtual one. Kit cards are optional.
- No LEGO logo, photos or names in branding. Plain-text mention on kit cards only, with ® and the disclaimer.
- €12 per student a year, €300 minimum, €1,250 cap, 25% off with a workshop. No online payments.
- Never invent schools, quotes or results. The sample class shows only when nobody is signed in, under a banner.
- Separate from AI Unleashed Academy: own database, cookies (`glow_sid`), storage keys (`glow-*`) and class codes (`GLOW-`).

## Two choices that differ from the original prompt
1. **Our own block editor, not Blockly.** Blockly is built around dragging, and the brief says nothing may need dragging. Ours is tap first, works by keyboard, matches the look and is a small part of the size.
2. **Our own reader for a small part of Python, not a full Python in a worker.** A full Python is a download of several megabytes on a tablet. Ours loads at once, gives errors in plain English, highlights each line, stops endless loops, and turns into the same program as the blocks. It covers variables, if, while, for, functions, comparisons, `random` and the robot commands. It does not cover lists, dictionaries, classes or imports of other libraries.

## Look
Set by the owner on 29 December 2026, from their own robot artwork, working drawings, asset sheet and logo. Earlier looks (dark navy, then bright candy colours) were rejected, the second as too childish. Do not drift back to solid colour fields, rounded cartoon type or bouncy movement.
- **Page:** warm off-white with a faint drawing grid, charcoal ink, one safety yellow. Red, light blue and yellow each belong to a family of robots. Everything else is steel and concrete.
- **Type:** Goldman for headings and names, Barlow for text, JetBrains Mono for codes and readings.
- **Panels:** cut corners, thin outlines and slanted bars, all drawn as SVG borders in `src/styles.css` (`--frame`, `--plate`, `--cut`, `--slant`). Robots stand in a light studio (`--wall`), also in dark mode.
- **Logo:** `Logo` in `src/ui/ui.tsx`. The name is Robotics & Coding Academy, and its logo always stands alone. Glow Group is credited separately by `By`, in full colour and at a readable size: under the main picture, in the footer, on sign-in and on the certificate (the owner's choice, 29 December 2026). Never put it back in the top bar.
- **Movement** is held back, then spent on a few moments: the rover drawing that fills in on the front page, robots scanned from line to colour, the mission win, a new rank.

### Artwork
- `public/art/unit`, `draw` and `bust*` are the owner's images, cut out of their sheets. Originals are kept with the project files, not here.
- `m0` to `m11`, places, `part-*`, `team` and `studio` are pictures of our own 3D scenes. `scripts/pictures` has the pages and the camera list that made them: run `npm run dev`, then `bash scripts/pictures/covers.sh 2`.
- `ui-*` and `role-*` are screenshots of the site. Take new ones when those screens change.
- The nine 3D robots are built to match the owner's pictures: `rolling.ts` (rover, courier, mower, cleaner), `field.ts` (drone), `dog.ts`, `robotarm.ts`, `worker.ts` (factory humanoid) and `home.ts` (home humanoid). `exo.ts` is only for the front page drawing. `figure.ts` holds the shared tools for making parts, and `skin.ts` the surfaces: panel lines, bolts, wear and decals are drawn in code, so there is nothing to download. In a part, `trim` is the colour a student can repaint and `solid` never changes.
- Places are in `places.ts` and `dress.ts`, people in `people.ts`, sky and distance in `sky.ts`. `lens.ts` adds glow, vignette and grading, on high quality only. Low quality drops small parts and uses lighter surfaces. `levelNow()` in `store.ts` is the only place that decides the quality.

### Recordings by Jordan and Chris
`content/videos.ts` lists all 18, and `docs/SHOT_LIST.md` has an outline for each. Put the file in `public/video` and set `src`. Until then the page shows a labelled frame.

## What each module holds
Warm-up (`content/recall.ts`), Explore (`content/ideas.ts`), the predict, watch and code steps (`content/modules.ts`), Real world (`content/world.ts`), Reflect. Warm-up, Explore and Real world save under a name, not a number (`m3:idea`), so adding a step never moves anyone's progress.

## Beyond the course
- **Test Drive** (`content/drive.ts`, `engine/drive.ts`, `src/student/Drive.tsx`, `src/student/drive/`): nine courses driven by hand, one for each robot. `byHand()` in `engine/sim.ts` holds the feel of each robot (`FEEL`): pull, grip, drift. Same physics as programs. `toCode()` turns a finished drive into a program that the student then improves. `engine/pilot.ts` is an autopilot that proves every course and medal time.
- **Proving Ground** (`content/ground.ts`, `src/student/Ground.tsx`): eight missions built fresh from a seed, three sites a day. The finished program then runs on 100 unseen sites with real-world wobble on. Our own answers score 67 to 100; lucky ones stay under 60 (`tests/ground.test.ts`).
- **TY folder** (`content/folder.ts`, `src/student/Folder.tsx`, `FolderPaper.tsx`): goals and reviews, evidence under the four official student dimensions, key moments, looking back, interview practice, skill log, present, print. Evidence is worked out from saved results and never invented. Everything the student writes is one map, `progress.folder`, newest wins, empty text means deleted. Based on the TY Programme Statement (Department of Education, 2024). Never say it earns a State award, or that Gaisce accepts it.
- **For parents** (`content/family.ts`, `src/pages/Family.tsx`, `#family`): general page, plus a page a student makes that lives wholly inside its link.
- **End of the year** (`src/teacher/Year.tsx`, `Report.tsx`): folder progress, interview sheets, reports, and a credits helper whose marks stay in the teacher's browser.
- **Job board** (`content/jobs.ts`): 52 extra missions in twelve places, tested like the course.
- **Mission Studio** (`content/studio.ts`, `src/student/Studio.tsx`): students and teachers build missions. A mission travels inside its link. Nobody can share one they haven't solved, and the server runs the answer again before it accepts it.
- **Live lessons** (`server/`, `src/teacher/Player.tsx`): student screens follow the teacher's, Eyes up pauses them, and the class can vote. No names are kept with votes.
- **Before and after** (`content/check.ts`, `src/student/Check.tsx`, Growth in `ClassPage.tsx`): ten skills checked in week one and again after ten modules, with different questions. Only the first answer counts, and class growth uses only students who did both.
- **Python path** (`content/pypath.ts`, `src/student/PyPath.tsx`): twelve own-pace steps, from putting lines in order to a blank page.
- **For schools** (`src/pages/Schools.tsx`): answers by role, price calculator, invoice request.
- **Class replay** (`src/teacher/Replay.tsx`): every student's best program at once, grouped by answer.
- **TY module descriptor** (`content/descriptor.ts`): our wording, under the usual headings. Not an NCCA document.
- **Real world pages** quote course and industry facts checked in December 2026. Check them each summer.

## Teaching tools (round twenty)
- **Step through** (`engine/trace.ts`, `content/traces.ts`, `src/student/Trace.tsx`): the stage `trace` in m3, m6 and m8. Questions are made from the real run, so they can't be wrong. Why: tracing before writing (Raspberry Pi Foundation pedagogy summary on code tracing).
- **Quick check** (`content/exit.ts`, stage `exit`): one question before each reflection. Each wrong answer names a mix-up. Saved as `quiz['exit:mN']` with the option and how sure they were. Teachers get `ExitBoard`, a three-minute `FixCard`, "Start with this" on Today, and `#teacher-groups`. The board never shows why someone is in a group.
- **Handbook** (`content/handbook.ts`, `#handbook`): one page an idea. `tests/handbook.test.ts` runs every program in it.
- **Experiments** (`content/experiments.ts`, `#experiments`): every dot is a run the student made. `SimOptions.hold` is how well the brakes hold (1 is normal; experiments use less so the distances can be seen). Saved in `folder`: `expd:id` results and guess, `exp:id` sentence and claim.
- **The Inquiry** (`content/inquiry.ts`, `#inquiry`, `#teacher-inquiry`): two changes, each safe alone, never tested together. `tests/inquiry.test.ts` fails if the story and the simulator stop agreeing, so run it after any change to braking or sensors.
- **Help, core, stretch and another subject** (`content/ladder.ts`): on the lesson page and the printed plan.

## Driving and playing (the games overhaul)
- **Abilities.** `POWER` in `engine/sim.ts`: each robot has one, spent from a battery that braking and sliding refill. Cells (`CELLS`) lie off the quickest line and refill it too. The rover and mower have a handbrake, the delivery robot has a bell.
- **Conditions.** `courseFor('rover:rain')` in `content/drive.ts`. Mirror, night, rain (half the grip), gale. Medals kept under the same key. The family view leaves out keys with a colon.
- **Rivals.** `rival()` plays the autopilot's run back at any pace, or the student's own best run, which stays on the device.
- **Co-pilot.** `engine/copilot.ts`: up to three when/then rules, checked every step on top of the driver's own hands, shown as Python. Names without `robot.` in front only exist there.
- **Controls.** `src/student/drive/controls.ts` and `Pad.tsx`: sticks appear under the thumb and follow it, one or two sticks, either thumb, game controllers, vibration.
- **After a run.** `Debrief.tsx` compares speed along the course with the rival. The film re-runs the recorded stick pushes, so nothing is stored as video.
- **Scouting.** `src/lab/Scout.tsx`: any mission with one site can be driven by hand with a measuring tape before coding. It writes notes in words, never blocks. Missions with several sites have no scouting, because finding the way is the task.
- **Hands against code.** `content/race.ts`, `#race-<level>` and `#race-m-<mission code>`: a solved mission becomes a race against its own program, Mission Studio missions too.
- **Proving Ground** shows where all 100 runs ended, and points out failures that pile up in one place.
- **Picture.** `src/three/rooms.ts` paints indoor walls and ceilings, `sky.ts` the skies, `race.ts` cells, arrows, tyre marks and rain. `cutaway` in `surface.ts` thins out whatever stands between the camera and the robot. The `film` camera uses a view offset so the robot sits above the result card.
- Class names in `src/styles.css` are global. Search for a name before using it: a new `.say` once pushed the lesson player off the screen, and the layout check caught it.

## Signing in and classes
- `#join` is one page with three doors (`src/pages/SignIn.tsx`): student, teacher, parent. Students use a class code and first name, a printed card (`#join-CLASS-CARD`), or a school Google or Microsoft account. Only a keyed hash of the account is kept.
- AI Unleashed has no parent sign-in. Here the teacher switches it on for a class. Each student then has a family code (`#parent-HOME-...`) that shows progress only (`src/pages/Family.tsx`, `familyView` in `server/app.ts`).
- `src/teacher/Setup.tsx` makes a class: name, first lesson, days, class list. `content/calendar.ts` holds the Irish post-primary holidays (circular 0018/2026, up to 2028/29) and works out a date for each lesson. **Add new years when the Department publishes them.**
- Printing: `#teacher-print-cards` and `#teacher-print-families`.
- Teachers whose address is on the school's expected list (Admin) are let in at once.

## The robots on the front page
`src/pages/Reel.tsx` runs real missions with their real programs. It runs only on screen, and waits for a press on phones, small devices and with motion off.

## The twelve weeks journey
Jordan chose this on 29 December 2026: one 3D journey where the robots take over from each other, "extremely impressive", at phone size too.
- `src/three/journey.ts` is the world. `u` runs from 0 to 12 with the scroll. Every robot, light and prop is a function of `u`, so scrolling back runs it backwards. `SHOTS` is the camera, `LEAD` is who it follows, `LEGS` are the lit lines on the floor, `CAST` is the last scene.
- `src/pages/Journey.tsx` is the page part: the sticky picture, the week card, the bar of twelve. With movement off, with flat view chosen, without WebGL, or if it still runs very slowly, it is a plain list of weeks.
- It drops to fewer pixels, then no shadows, on slow devices. Low quality uses flat light and fewer leaves.
- To look at one moment, open the site with `?jy` and use `window.jy` (`u`, `frame`).

## Where things are
| Folder | What |
| --- | --- |
| `engine/` | The robot simulator, program tree, Python reader, marking and saved progress. No screen code. Shared by browser, server and tests |
| `content/` | Sites, challenges, modules, cases, lessons, prices, curriculum links, XP and badges |
| `src/` | The site: `lab` (3D view and running), `editor` (blocks and Python), `student`, `teacher`, `pages`, `three`, `api` |
| `server/` | Plain Node 22 and SQLite. Sign-in, classes, progress, league, licences |
| `scripts/` | Art rendering, offline list, browser tests |

Distances are in cm, angles in degrees (0 is up the screen, turning right adds), time in seconds. The engine moves in fixed steps of 1/50 s and uses its own sine and cosine, so results match everywhere.

To add a challenge, add it to `content/levels.ts` with a model answer and three wrong ones. `npm test` fails unless the model passes with three stars possible and each wrong answer gets useful feedback.

## Not done yet
- **Never tried on a real Galaxy Tab A8, iPad or Chromebook.** The speed test page (`#speed`) gives the number that matters: 30 or more.
- Not hosted. Real Google and Microsoft sign-in has been tested only against a stand-in.
- No full screen reader test by a person who uses one. Automated checks and a keyboard run only.
- Privacy notices, risk assessment and agreement are drafts for a solicitor.
- Course text is in `content/`, but button and menu wording sits in the screens, so an Irish version needs that moved first.
- Video and photos: see `docs/SHOT_LIST.md`.
- Wide-scale load, security testing by someone outside, and a pilot with a real class.

## Movement
`src/ui/motion.ts` is the one place it starts; the styles are at the end of `src/styles.css`. No animation library.
- `data-rise` on any element makes it arrive on scroll, staggered (`data-rise="mint"` spins a badge in). Pages change with the View Transitions API: forward and back inside a module, a lift elsewhere.
- `Journey.tsx` and `three/journey.ts` fly a camera through the twelve weeks as the page scrolls. Every `@keyframes` name must be unique (tested). `burst` throws the logo's shapes, `flyXp` sends XP to the counter, `RankUp` in `ui.tsx` is the new-rank moment.
- `Spin.tsx` is the front page's scroll film: 48 frames drawn on a canvas, driven by scroll position. Lesson steps wipe across like a page (`data-go`), answers nudge or shake, and artwork drifts a little as its tile passes (CSS `view()` timeline, so it costs no script).
- `Recap.tsx` (`#story`) cuts the student's own saved programs into a short film. Numbers come only from their saved work.
- "Less movement" in Settings, or the device's own reduced-motion setting, stops all of it. Nothing may depend on movement to be understood.

## Surfaces, gliding and looking round

- `src/three/surface.ts`: every scenery paint in `PAINT` gets a surface from `skinOf` (brick, timber, card, brushed or painted steel, concrete, cloth), worked out in the shader from one small noise picture made in code. The lowest quality level skips it. Leaves are sprays drawn in one call (`crown`); more layers cost a tablet a lot, so mind the counts in `foliage`.
- The engine takes 50 steps a second. `wasAt` keeps the step before, and `Stage` draws between the two, so movement glides at any screen speed or in slow motion. Never draw the raw step.
- `World.orbit` turns, tips and zooms on top of any camera. Drag, pinch, scroll, or arrow keys on the camera button. Driving by hand leaves it off.
- `motor()` in `src/ui/sound.ts` has a voice for each robot, with footsteps for those that walk.

## Lessons (round seven)

- Module 2 opens with a sequence fault (`m2-fix`: move one block), module 4's own block has a reason to exist (beep and turn, four times), module 7 ends with two faults that hide each other (`m7-two`), module 9 starts by watching a 90 degree mower get stuck at 62%, module 10 starts with an interview (`content/people.ts`, `src/student/Meet.tsx`), and module 11 has a warm-up before the boss (`m11-train`).
- Every lesson has `brief` (one thing to know), `short` (what to skip) and `share.listen` (a good answer for each discussion question). `tests/lessons.test.ts` keeps them complete, and checks that "Open ..." names the step live lessons go to.
- New stages: give a `watch` a `key`, or add the kind to `EXTRA` in `content/modules.ts`, so saved progress never shifts.

## Older devices (round eight)

- The build targets Safari 15, because iPad Air 2 and mini 4 stop there. `scripts/precache.ts` fails the build if code they cannot read gets in (three.js ships some). `public/old.js` shows a plain message on anything older.
- CSS that needs `color-mix` has a fallback under `@supports not`. A plain line before it is not enough when the value contains `var()`.
- Checked by taking those features away in Chromium, not on a real iPad.

## Round ten: the coding screen, medals and the class screen

- On phones the steps are bars in the top bar, and the task folds away after the first edit. Choosing a value (`Sheet peek`) never covers the robot with a scrim.
- Blocks can be dragged (`src/editor/drag.ts`): mouse straight away, touch after a short hold, or pulled up out of the tray. Tapping and the keyboard still do everything, and must keep doing so.
- `COACH` in `Lab.tsx` points at one thing at a time in the first programs, then goes away.
- Badges are drawn in code (`Medal` in `src/ui/ui.tsx`). A new badge needs an emblem there (a test checks).
- Teacher, Class: a lesson number opens a grid of every step (`StepGrid`), and a star count or number of tries opens that student's code.
- Round eleven: every robot part has a picture (`scripts/art3d/parts.py`), used in Build the Robot and the Workshop Passport. Parts fly to the bench when chosen; the bench top is a cutting mat drawn in `src/three/bench.ts`.

## The robot family

Seven robots, all our own designs: rover, quadcopter, robot dog, factory arm, humanoid, delivery robot, home cleaner. `Site.robot` picks one (absent means rover). No brand names, no copies.

- **Simulator** (`engine/sim.ts`): `BODY`, `STANCES`, `DOG`, `ARM` hold the sizes and limits. Height, stance, reach, items carried and moving people are part of the state, so tests, server and screen agree.
- **Code**: `robot.up/down/height`, `robot.stance/height_ahead`, `robot.reach/grab/release`. Everything else is shared.
- **3D**: robots and their joints in `src/three/family.ts`, places in `src/three/places.ts`, turntable for the Robots page in `src/three/hangar.ts`.
- **Content**: sites `content/fleet-sites.ts`, missions `content/fleet.ts`, facts with sources `content/robots.ts`.
- **In the course**: week 3 drone, week 6 delivery robot, week 7 dog, week 9 arm, week 11 humanoid (stretch). The rover missions they replaced moved to the job board, so old progress still counts.
- **Artwork**: `node scripts/art3d/family.mjs DIR`, then `scripts/art3d/family.py`, then `scripts/art3d/towebp.py`.

## Opening scene

`src/pages/HeroFilm.tsx` plays two silent films the owner made in Google Flow (`public/film`): `build` turns a drawing of the X-01 into the robot, `alive` loops. After three loops a line wipes back to the drawing and it starts again. The films hold no words: every label, bracket and measurement is drawn on top, placed by `SPOT` and timed by `CUES`. New films need the same framing (1080 by 1440, white paper) or new numbers there.

The films came at 360 by 640. They were enlarged three times with Real-ESRGAN (`realesr-animevideov3`), cropped, given a white background so `multiply` lets the studio wall through, and the loop's last half second was blended into its first frame. `-s` copies are for small screens and low quality.

On 31 December 2026 the owner sent a new `build`: the robot turns all the way round as it is fitted. The original is `4-turn-and-build-better.mp4` in the project's `hero-flow/clips`. It was enlarged the same way, lined up with the old first frame and the loop's first frame, and faded into the loop over its last half second. A spare head that dropped in at 8 seconds was painted out with the clean head from the frames either side. Because the robot turns, `CUES` in `HeroFilm.tsx` gives each label a path (seconds, x, y) to follow. The working notes for this are in `scripts/film`; they are a record, not part of the build, and expect the frames in `/tmp/hf`. A new take needs new `CUES`, `ROUND` and `LIT`.

They are not saved for offline use. With motion off or data saving on, a still picture shows. If the film can't play, `HeroDrawn` in `HeroRobot.tsx` with `src/three/draft.ts` draws the same story live in 3D. `ink.ts` holds its drawing materials, shared with the workshop.

## The workshop

`src/student/Workshop.tsx` with `src/three/inspect.ts`, on every robot's page and on the front page. A slider takes the robot apart, a tap names a part and says what it does, and Real or Drawing sweeps across it. `insides.ts` adds batteries and boards. Names and jobs are in `content/parts.ts`: a new part in a robot needs an entry there, and `tests/parts.test.ts` fails without one. Find the Part asks three by name and three by job, and saves stars under `parts:<kind>`. The part list gives the same game without 3D or a pointer.

Every 3D view below the first screen loads only when it is near (`src/ui/Near.tsx`). Two at once froze the robot pages for about four seconds on a slow machine.

## Rewind

Any run that fails can be wound back (`src/lab/Rewind.tsx`, `seek` in `src/lab/useRun.ts`). Nothing is recorded: the engine always gives the same answer, so a moment is worked out again from the start, which takes under 50 ms for the longest run. `World.showTrail` draws the whole line first, then only the robot moves along it. The fourteen debugging cases use the same thing through `open`, so they play in 3D with the graph as the slider. New cases go in `content/cases.ts`; the tests check that each one is broken as given, fixed by one changed line, and that `CASE_COUNT` in `Missions.tsx` matches.

## Rounds sixteen to eighteen

- **Large text.** Root text size follows the browser's setting times our own (`--zoom`). `watchTextSize` in `src/ui/motion.ts` puts `big-text` on the page from 21px up, and the rules at the end of `src/styles.css` give words their own space. The `crawl` suite checks nine pages at 175%.
- **Phone camera.** On narrow screens `World.work()` frames the robot, its start and its goals instead of the whole site.
- **Schools page.** Twelve week tiles link to the lesson plans, and each reader sees a real screen (`art/role-*.webp`; retake them if those screens change).
- **Colours.** The Robots page has the colour picker for all nine robots. A locked colour can be tried on there but is not saved.

## Round nineteen: dependable

- `npm run test:class` runs 30 students against a real server: joining, live votes, saving, the league and a restart in the middle of a lesson. `npm run test:browser -- sync` covers a dropped connection, a failed save, two tabs and two students on one device.
- **Sync** (`src/api/sync.ts`): `holds` is the student whose work this tab has in memory. A failed save retries with a growing, uneven wait. Signing out is refused while work is unsaved.
- **Server:** the live lesson's step is stored (`live_lessons`), votes never are. Sign-ins extend while used. Join limits count per class and per address; `CLIENT_IP_HEADER` says where the address comes from, and the Admin page shows it so it can be checked. Admin can delete a teacher account with everything in it.
- **Offline copy:** code at once, pictures one by one after 20 to 120 seconds (`public/sw.js`). Unchanged files are reused after an update.
- **Small pictures** for lists are in `art/s`, made by `scripts/small-art.py`. Run it after new artwork.

## Feedback and real Python
- `engine/judge.ts` says which kind of mistake a failed run was (wrong way, too far, wrong item, gripper too high, never set off). `tests/feedback.test.ts` holds the wording to it.
- `engine/python.ts` gives beginners' typing mistakes their own advice, and refuses what real Python would refuse (no import for randint, a function used above its def, break outside a loop).
- `scripts/real-python.ts` and `.py` run every program in the course in real Python 3 with a stand-in robot. The only failure should be the deliberate `step` mistake in m8-edit.

## Weight, light and reflection (round twenty-one)
- **Loose things:** `engine/bodies.ts` is a small rigid-body solver (boxes, drums, cones, balls; they sleep at rest). `src/three/loose.ts` stands them beside Test Drive courses, off the best line (`tests/loose.test.ts`). They never touch the simulator: the robot is not slowed, timed or judged by them. Never put them on a coding mission, because the distance sensor can't see them. They are not shown with less movement.
- **Springs:** `src/three/ride.ts`. The body of a wheeled robot follows its wheels through a spring and damper; wheels follow the ground's bumps. Picture only.
- **Reflections and clouds:** `src/three/shine.ts`. `Mirror` draws the place again from under the floor (high level only; floors must stay in its hide list or the GPU reads what it is writing). `shineOf` in `world.ts` sets how each floor shines. `clouded` takes sunlight away under drifting cloud. `hologram` draws a rival.
- **Corners:** `lens.ts` works out soft shade from depth (high level only).
- On a slow device `watchSpeed` drops reflections, then corner shade, then the lens, then pixels, then the level.
- **Grass** bends round a robot and flattens under a low quadcopter (`near` in `life.ts`).
- **Badges:** `src/three/medal.ts`, opened from the Achievements wall when earned. Unearned ones, and less movement, keep the drawing.
- **Pages:** block dragging hangs on a spring (`editor/drag.ts`). Pictures of robots on the pages do not move: Jordan saw them rock with the scroll on 2026-12-30 and did not like it. Movement effort goes into the simulations and games.
- `new World(...)` can be drawn on its own from the dev server for any site, which is the quick way to look at one.

## How the robots move (round twenty-two)

Jordan's word "movement" means how the robots move in the missions, Test Drive and games. Pictures of robots on the pages stay still.

- `src/three/gait.ts`: `Travel` works out speed, turning and push from where the simulator puts the robot. `Feet` plants feet: a foot that is down stays exactly where it landed until it lifts, and a foot in the air heads for where the body will be. Starts, stops (a closing step), turns on the spot, reversing and side slips all follow from that. `tests/gait.test.ts` fails if a planted foot moves.
- K-09, X-01 and H-01 (`family.ts`) hang from those feet: exact leg angles (`legTo`), feet held to the ground (`level`), body height limited so no planted foot is pulled off its place. The body leans from the real push, not from speed. The humanoids roll off the toe, land on the heel, shift weight, swing arms against legs and look into a turn. The dog trots, and runs with all four feet off the ground at speed.
- Q-04 tilts by the push it needs (tips to speed up, rears back to stop, banks into a bend), holds its camera level, and what hangs from its winch swings. `root.userData.carry` tells the world how far to move a held thing. The simulator still judges by its own numbers.
- Wheeled robots: `Ride` springs settle once and do not bounce. Rough ground is half as rough as it was. Brushes and blades run up and run down.
- A rival in Test Drive or a comparison run is ticked like the real robot, so it walks, rolls and flies too.
- `Motion.at` gives the place and heading. Without it (the turntable) the motion is worked out from the speeds.

## The Arena and what the robots pick up (round twenty-three)

- `#arena`, `#arena-football`, `#arena-sumo`, and `#arena-<game>-<code>` to meet a classmate's brain. Page: `src/student/Arena.tsx`. Hall: `src/three/arena.ts`. Rules, brains and codes: `engine/arena.ts`, tests in `tests/arena.test.ts`.
- `Match` is a fixed-step simulation (50 a second) with no 3D in it, so the same seed always gives the same match. The page draws between two steps. After a goal time slows for a moment on screen only.
- Every robot plays on nearly the same motors (`TUNE`), so driving decides. In sumo a robot hit from the side or behind has 22% of its grip for 0.4 s. The ring starts to close after 14 s, so a round always ends.
- A brain is up to five lines and an "otherwise". The first true line decides, which is why order matters. The rivals (`FOES`) are brains in the same language, slowed by `pace` and `slow`. If you change the physics, run the tests: they check that each rival is harder than the last and that the first brain beats the Rookie but not the Champion.
- "Play 20" runs whole matches in small bites in the page. "Which line was in charge" comes from the match just watched.
- A code is the brain in base 32 with a check letter. Nothing is sent to a server. Changing the order of `PLAYERS`, `TOOLS` or a range in `FEELS` breaks old codes.
- By hand, the stick means a direction on the screen, not a wheel. `byStick` turns it into wheels. In sumo, pulling back reverses.
- Wins are kept as `goal:arena:<game>:<rival>:<hand|brain>`. Badge: `arena`.
- Dirt: `soil` in `skin.ts` is shared by all robot paint, set by `World` from `DIRT` (colour, most, how fast) and wiped at the start of each run. In rain it is wet and shiny.
- Reflections: on fast devices `World.surroundings()` takes one picture of the place from where the robot starts, with soft lights held up, and the robot reflects that.
- Feet: `Feet.land` tells `Motion.land`, which gives a sound (`footfall`), dust or a splash, and a small shake for X-01.
- A rival between the camera and the robot fades (`uncovered`).

## Robots that wear their own picture
Jordan, 2026-12-30: make the robots hyper realistic, and the factory humanoid much more like its picture.
- Seven of the nine (all but the drone and the cleaner) are modelled straight over the front and side views on the owner's spec sheets. The numbers in their files are places on the sheet, so the outline is the drawn one, and each face takes its surface from the view that sees it best (`photo.ts`, `wear('FS', shapes)`). What no view shows keeps the ordinary paint. The drone and cleaner have views too small to be worth wearing, so they are modelled and coloured to match.
- `scripts/pictures/skin.py` cuts the views out of a sheet, takes the paper away and writes `art/skin/<name>.webp`. The `looks()` call in `rolling.ts` holds where each view is in it.
- A student's paint colour still works: the shader swaps the drawing's own yellow or red (`skin.ts`).
- `ride.ts`: every wheel follows the ground on its own spring. A wheel with `userData.link` swings its suspension arm, and `root.userData.whip` is an aerial that leans and quivers. Robots that turn their own wheels list them in `axles`.
- The arm's hoses are worked out again each frame as its joints move (`flex` in `robotarm.ts`).
- Pages in `scripts/pictures` need `<base href="/">`, or the robots can't find their pictures and come out plain. `c.ts` waits for them.

## Everything round the robots (round twenty-five)

Jordan, 30 December, 18:27: "Let's now work on everything else having the same graphical level as the robots". All of this is picture only. What is solid, and where, still comes from the simulator.

- **Surfaces** (`src/three/surface.ts`, made by `scripts/surfaces.py`): photographs of real ground, wood, metal, concrete, brick and cloth, with relief on fast devices. The drawn ones are the stand-in.
- **People** (`src/three/folk.ts`, `people.ts`, made by `scripts/people`): seven people with real clothes, hair and faces, each about 150 KB. They hang on the joints `people.ts` already moved. Skin is only sent where it shows. The street has people standing and watching (`WATCHING` in `world.ts`), but nowhere that a full-size person would make everything near look like a toy.
- **Things** (`src/three/props.ts`, made by `scripts/props`): each is one mesh and one picture that holds colour, wear and soft shade. Every copy in a place is drawn in one go and stretched to the size the simulator gave it. The picture's see-through channel says where a colour tints it. `batch.prop(...)` places one, `batch.aside` holds the drawn stand-in, and `furnish` swaps them together. To make or change one: `python scripts/props/models.py <name>` with a Python that has `bpy`, and the photographs in `/tmp/tx`.
- **Carried things** (`item` in `places.ts`) and **loose things** (`loose.ts`) use the same props.
- **Arena crowd**: `public/art/world/crowd.webp`, seven people sitting, clapping or up with their arms in the air, made from the same people by `scripts/pictures/crowd.cjs`. The shader picks what each does from how the match is going, and gives the same shirt many colours.
- **Levels**: low has none of this and keeps the drawn places. Mid has all of it with plain light. High adds relief, mirror and lens.
- **Checking**: `scripts/pictures/people.html` (the line-up), `props.html` (any thing), and `c.html?l=mid|high&t=...` for a place; it prints draws and triangles.
- **Credits**: `public/art/world/CREDITS.txt`. Everything downloaded is CC0.

## Ranks and badges (round twenty-six)

- `src/three/badge.ts` builds every badge and rank shield as a 3D object: a frame (outline and enamel by family, metal by grade) and a small sculpted thing from `SUBJECTS`. The pictures in `public/art/badge` are taken of those objects, and `medal.ts` builds the same object live when a student opens a badge.
- To add a badge: a line in `BADGES` (`content/game.ts`), a sculpture in `SUBJECTS`, its family in `src/three/families.ts` if it is not a course badge. Then, with `npx vite --port 5199` running: `node scripts/pictures/badges.cjs /tmp/shots id:0 id:1 id:2 id:3` and `python3 scripts/pictures/badges.py /tmp/shots public/art/badge`. Grade 0 is the drawing shown until it is won; ranks are `rank:1` and `rank:-1` for the drawing.
- Grades: steel, gold, black. Each tier in `BADGES` has its own line, count and mark. Nothing is saved for a grade: it is worked out from the progress, like the badge itself. Badges with one tier are black from the start. A streak badge counts the best streak ever, so it is not lost.
- `nearly()` finds the badges closest to being won; `opens()` says what a rank gives. Every rank from 2 to 10 opens a colour or a part.

## After the three reviews (31 December 2026)
Jordan asked for everything in the education, games and engineering reviews to be mended, and their new ideas built.
- **Privacy and lost work.** Unsaved work is set aside, never wiped, when a sign-in ends (`src/api/sync.ts`). Class joining can be open, by login card or closed. Shared-tablet sign-ins are short. The server re-runs saved programs before results count (`server/check.ts`). Tests: `server/test/safety.test.ts`.
- **Lessons.** Shorter core steps, more blank starts, an AI lesson and other extra classes (`content/extra.ts`), three routes through the second half.
- **Arena.** Two players on one screen, two a side, a weekly rule, an arena kit. Races use the same top speed for code and hands.
- **Rescue night and the relay** (`content/team.ts`, `src/student/Team.tsx`, `src/teacher/Night.tsx`). Twelve rooms, thirty minutes, one hospital for the class. No names on the board.
- **What is broken?** (`content/faults.ts`), two faults on each robot, in the workshop. **Build to a brief** (`content/build.ts`), four clients with weight and cost limits.
- **Break it and send it** (`content/sabotage.ts`, `src/student/Sabotage.tsx`). Takes a passed program and offers only changes that have been run and shown to fail. The case travels in the link, nothing is stored.
- **Mission Studio.** Gates, switches and doors, a half-built start, and a mission of the week chosen by the teacher.
- **Public pages** have real addresses with their own titles (`server/pages.ts`). Files carry a mark so nothing is downloaded twice.
- **Browser tests.** `node scripts/browser-test.ts games` plays the new games. New pages go in `STUDENT` and `TEACHER` in that file.
- **Not done, on purpose.** `server/app.ts` and `src/styles.css` are still single large files. Safari itself, a real Galaxy Tab A8, paper prints and a blind student's session can't be tried from here. Some games ideas are left: replaying a match, a last-hint lock for tests, limited test runs in a case.

## Class matches, the class table and crews (2 January 2027)
Jordan asked for finished modules to unlock playing classmates, and for a leaderboard, and approved the plan on 31 December 2026.
- **Nothing that was open is locked.** Finishing a module's class steps opens one new way to play a classmate (`OPENINGS` in `content/matches.ts`). One of the two players having it is enough. It never gives a stronger robot.
- **A match is two turns, not live.** One student plays and sends, the other answers when they sign in. An entry is a drive (the sticks, 50 times a second, in hundredths), a program or a brain. `score()` and `settle()` run on the device and again on the server (`server/matches.ts`), and must agree to the hundredth. That is why the engine has its own `sin`, `cos`, `exp` and `hypot` in `engine/maths.ts`: `Math.sin` is not the same in every browser. Don't put `Math.sin` back in `sim.ts`, `arena.ts` or `judge.ts`.
- **Three goes at a drive**, on the same course with the same people in the same places. The count is kept on the device only, so it is a house rule, not a lock.
- **Class table** (`#league`, `src/student/League.tsx`): this week, crews, and a page only the student sees. The server sends the top three, the student and the people beside them, and nobody else. No board under eight students. A run goes up only if the student puts it up. There is no all-year XP list, on purpose.
- **Crews** (`content/crews.ts`, `server/crews.ts`): three points a week each at most, the crew's score is the average, mixed again every four weeks. Off until a teacher turns them on.
- **Teacher**: `#teacher-crews`, `#teacher-crews-show` for the big screen, and the switches in class set-up.
- **Preview**: with no server and nobody signed in, `src/api/sample.ts` answers in the server's place with a sample class. Names are made up and labelled, times are really run.
- **Not built**: openings for modules 8 to 12, and live play on two devices. Both wait for a trial with a real class.
