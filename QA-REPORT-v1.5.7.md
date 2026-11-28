# Naruto Enot Garem v1.5.7 — QA report

## Changes in this build

- Added two new original 16:9 environment artworks, optimized to local WebP assets: a cinematic dusk scene for the title screen and a lantern-lit night street for the main-street night state. Both are registered in the scene manifest.
- Added a local AI director with no remote endpoint or API key. It uses character identity/personality, recent conversation context, remembered player facts, time of day, local weather, player stamina and current location.
- Added contextual open-ended answers for advice, suggested activities, role/interests questions, player-memory questions and in-game time/weather questions.
- Added daily NPC-initiated social invitations for established friendships. Invitations are stored in a migration-safe inbox, surfaced on the RP screen, can be postponed or opened, and can be answered remotely in a continuing conversation thread.
- Added the Local AI toggle and in-game explanation; the existing dialogue system remains available when contextual AI features are disabled.
- Kept the save key and existing save fields. Older saves receive an empty AI state with Local AI enabled by default.

## Validation

- `node scripts/build-standalone.mjs` — passed; standalone runtime rebuilt from 20 modules.
- `node --check standalone.js` — passed.
- `node --test tests/*.mjs` — **16/16 suites passed, 0 failed**.
- Dialogue regression: 500/500 phrase checks and 14,000/14,000 established-conversation checks passed across 28 characters; 500 additional phrase checks and 14,000 cross-character checks passed.
- Local AI-specific tests cover contextual openings, saved player facts, deterministic NPC initiatives, actual noon-crossing integration, inbox transitions, remote conversation replies, dossier re-entry and the Local AI toggle.
- Visual audit: all location/scene references, character art, CSS image URLs and the two new backgrounds resolve locally.

## Runtime note

The game remains a static offline web project. The Local AI is a context-aware rules-and-memory director, not a remote large-language-model service; it does not send conversation text to an external API. Automated source, runtime and DOM/state smoke tests passed. A full manual browser playthrough was not completed in this environment.
