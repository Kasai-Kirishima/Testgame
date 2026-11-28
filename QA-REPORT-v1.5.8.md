# Naruto Enot Garem v1.5.8 — QA report

## Changes validated

- Local AI memory upgraded to version 2 with safe migration from v1 saves.
- Voluntary player facts now cover goals, worries, skills, favorite things, hobbies, likes, home, pets, work, plans and family.
- Character dossiers render saved facts and recent conversation-topic chips.
- NPC/player grammatical gender is respected in contextual openings, fact acknowledgements, action replies and social invitations.
- Local AI spontaneous invitations use character interests, weather and evening timing; one unsolicited AI message is capped per in-game day.
- Academy uses the new locally bundled training-courtyard WebP background.
- Mobile UI, focus visibility, disabled controls and reduced-motion CSS were updated.

## Regression results

**17/17 test suites passed, 0 failed.**

- Dialogue corpus: 500/500 first-contact phrases and 14,000/14,000 established-conversation checks passed across 28 characters.
- Dialogue expansion: 500/500 additional phrases and 14,000/14,000 established-conversation checks passed.
- Content counts: 50 reply categories, 800 additional prompts and 100 unique actions.
- Character art audit: 28 portraits, 19 clean crops, 6 triptychs and 8 extra portraits verified.
- Visual asset audit: 25 scene backgrounds, 28 character art references, local CSS URLs and gallery unlock rendering verified.
- AI v1.5.8 regression: fact capture, visible dossier memory, gender-aware replies, weather-aware invitations, once-per-day limit and v1 save migration passed.
- Wardrobe regression: 49 items across 6 slots, arrow preview, slot validation, purchases, presets and legacy-save migration passed.
- Standalone smoke: startup, text actions, dialogue, portraits, scene files, combat, smartphone, pets, jobs, wardrobe and UI sprites passed.

## Build validation

- `node scripts/build-standalone.mjs` completed and rebuilt `standalone.js` from source modules.
- `node --check standalone.js` passed.
- `node --test tests/*.mjs`: 17/17 suites passed.
- ZIP integrity verification passed.
- All scene manifest background paths resolve locally.

## Browser note

A complete manual Chromium playthrough was not performed in this environment. Automated source, DOM, save-migration, asset-path and standalone smoke tests passed; this report does not claim a completed manual visual playthrough.
