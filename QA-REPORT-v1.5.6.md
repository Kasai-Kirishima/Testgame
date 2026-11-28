# Naruto Enot Garem v1.5.6 — QA report

## Changes verified

- Split world-action narration from NPC dialogue state. A fresh world action now becomes the active scene event instead of being hidden behind the last NPC reply.
- Natural mixed commands resolve movement first and send only the spoken portion to the NPC. Recipient fragments such as `у Хинаты,` and `Хинате:` are removed from the spoken text.
- Question-like utterances receive question punctuation; submitted commands are cleared from the action composer after processing.
- Short social commands (`Обнять`, handshake, high-five, wave) route to the selected nearby character and use the existing consent, cooldown and relationship rules.
- The world screen now shows the last five player/NPC messages in a compact horizontal history strip, clearly separate from the world-action result.
- Updated action/dialogue forms, mobile navigation, creator-preview sizing and title-menu details through CSS. Existing bundled artwork, backgrounds and SVG avatar layers are reused; no image files were generated or added.
- Added regression checks for mixed movement/dialogue input, recipient cleanup, punctuation, short gestures, composer clearing and scene-event replacement.

## Build and automated tests

- `node scripts/build-standalone.mjs` — passed; standalone bundle rebuilt from 19 source modules.
- `node --check standalone.js` — passed.
- `node --test tests/*.mjs` — **15/15 suites passed, 0 failed**.
- Existing regression coverage remains green for dialogue corpus (500 prompt checks and 14,000 established-conversation checks), dialogue expansion, 50 response categories, 100 social actions, gameplay, relationships, wardrobe, gallery, achievements, character art and standalone startup.
- ZIP integrity verification is performed on the packaged archive.

## Browser verification note

A full interactive browser playthrough was not completed in this environment. The code build, standalone VM/DOM smoke test, asset audits and automated regression suites passed; this report does not claim a full manual visual playthrough.

## Compatibility

The project retains the existing save key and migration behavior. Existing character art, wardrobe catalog, scenes, portraits, local backgrounds and relationship systems remain in the package.
