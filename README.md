# Naruto Enot Garem v1.5.9

A local/offline fan-made social visual novel set in Konoha.

## Run the game

1. Extract the ZIP to a folder.
2. On Windows, double-click `start-local.bat`.
3. Open the local address shown in the terminal.

You can also serve this folder with any static HTTP server. Keep `index.html`, `standalone.js` and the `assets` folder together.

## v1.5.9 highlights

- Added 6 upgraded pet cutouts, 22 separate object/inventory PNGs and 7 decorative UI frames/panels. Every extracted file is a true RGBA PNG with transparent pixels; no checkerboard or solid backdrop is baked in.
- Updated existing pet art in place for Tanuki, cats, fox, frog and crow, preserving item paths and saved pet ownership.
- Inventory now uses matching item art for tea, flowers, paper, bento, gifts, field kits, ramen, tools and collectible props; pet cards and scene panels use the same integrated sprite set.
- Pet cards use the floral portrait frame; live scene dialogue and the scene footer use the new transparent panel frames behind accessible HTML controls.
- Added `assets/sprite-atlas-manifest.json` and expanded generated-art metadata with sizes and transparency fields.
- No duplicate menu mockups were added. Existing game scenes, character art, outfit layers, local AI, save key and old saves are preserved.

See `CHANGELOG.md` for the complete history and `QA-REPORT-v1.5.9.md` for the current test report. The full automated suite reports 19/19 passing cases; a full interactive browser playthrough is not claimed.

## v1.5.6 highlights

- Fixed free-text routing so mixed movement/dialogue commands travel first and send only the spoken sentence to the NPC.
- Fixed scene narration so the latest world action replaces stale NPC dialogue; NPC/player messages now appear in a compact horizontal conversation history.
- Added direct recognition for short social gestures such as asking for a hug, handshake, high-five and wave; results are recorded in the dialogue transcript and respect character boundaries/cooldowns.
- Improved question punctuation and Russian speech extraction; processed commands clear from the action composer to prevent accidental resubmission.
- Refined scene cards, action/dialogue composers, title menu, mobile navigation and the character preview layout using existing local art and CSS only.
- Existing saves, character art, clothing catalog and dialogue corpus are preserved.

## v1.5.5 highlights

- Refreshed main menu and responsive mobile layout.
- Redesigned character creator with live layered-avatar preview.
- Adult-only, non-sexual romance routes for a female player character, with individual date preferences and occasional NPC invitations.
- Compatible with existing v1.5.4 saves and the previous wardrobe/catalogue.

See `CHANGELOG.md` for the complete history and `QA-REPORT-v1.5.7.md` for the current test report.

## Development

Edit the ES modules under `src/`, then rebuild the offline runtime:

```bash
node scripts/build-standalone.mjs
node --test tests/*.mjs
```

To regenerate the extracted sprite set from the original atlas, pass the atlas file explicitly to `python scripts/integrate_safe_sprite_atlas.py /path/to/atlas.png`. The atlas itself is not bundled; only the selected transparent cutouts used by the game are included.
