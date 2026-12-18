# ShardGuard TD — Design Workspace

This folder is the complete design foundation for rebuilding ShardGuard TD's UI/UX to commercial mobile-game quality. It exists so the implementing developer (Claude Code) never has to guess design decisions: every screen, component, size, color, and animation is specified here, and approved mockups in `mockups/` are the visual source of truth.

**Quality reference:** Rush Royale's presentation (layout logic, proportions, readability, polish). **Hard rule:** original ShardGuard TD identity only — no copied characters, artwork, names, icons, or assets from Rush Royale or any other game.

## Workflow

1. **Design (this workspace):** design system, screen specs, assets, mockups.
2. **Approval:** Marck (product owner) approves/corrects mockups before implementation of each screen.
3. **Implementation (Claude Code):** builds from `CLAUDE.md` + specs + mockups, in the step order in `implementation/IMPLEMENTATION-GUIDE.md`.
4. **Verification:** screenshot-vs-mockup comparison at three phone sizes per screen; a screen is done only when it matches its mockup within the tolerances in the implementation guide. Self-assessed quality is not acceptance — Marck is the final visual judge.

## Status

- ✅ Design system + tokens (`design-system/`)
- ✅ Screen specs + responsive rules (`screens/`)
- ✅ Gameplay preservation spec (`gameplay/`)
- ✅ Implementation guide (`implementation/`)
- ✅ Approved assets copied with clean names (`assets/`, see `assets/ASSETS.md`)
- ⏳ **Mockups pending correction and Marck approval** — the current four images are style references, not implementation-accurate designs. Read `MOCKUP-REVIEW.md` before using them; written specs win over invented mockup content until corrected mockups are approved.

## Folder map

| Path | Contents |
|---|---|
| `CLAUDE.md` | Entry point for Claude Code: read order, hard rules, tech stack, structure |
| `MOCKUP-REVIEW.md` | Required corrections to the current style-reference mockups before implementation |
| `design-system/` | `DESIGN-SYSTEM.md` (human spec) + `tokens.json` (machine-readable) |
| `screens/` | `SCREENS.md` (per-screen spec) + `LAYOUT-RESPONSIVE.md` |
| `gameplay/` | `GAMEPLAY-SPEC.md` — mechanics that must be preserved exactly |
| `implementation/` | `IMPLEMENTATION-GUIDE.md` — build order, QA, acceptance checklists |
| `assets/` | Approved art: guardians, concepts, backgrounds, UI kits, sprite sheets |
| `mockups/` | Approved screen mockups (source of truth for implementation) |

## Reference material (outside this folder)

- `../DESIGN.md` — living game design document (decisions log)
- `../feedback/` — Marck's reference-screenshot observations and briefs
- `../research/` — Rush Royale research (32 files + `FINAL-SUMMARY.md`)
- `../art-direction/`, `../assets/` — original generated art sources
