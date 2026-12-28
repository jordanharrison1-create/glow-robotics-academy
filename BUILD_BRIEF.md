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
