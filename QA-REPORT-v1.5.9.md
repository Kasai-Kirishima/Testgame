# QA Report — Naruto Enot Garem v1.5.9

## Build summary

- Base release: v1.5.8.
- Offline standalone runtime rebuilt from 20 source modules.
- Existing save key and save structure retained; pet asset paths were upgraded in place so existing pet ownership continues to resolve.
- No duplicate title/menu mockups were added.

## Transparent sprite integration

- 6 pet cutouts: tanuki, white cat, black cat, fox, frog and crow.
- 22 standalone inventory/prop cutouts: ramen, bento, tea, bouquet, gift box, pouch, kunai, lantern, sakura flower, leaf and fan tokens, headband, potions, orbs, scroll, chakra crystal, map case, target board, coin and heart token.
- 7 decorative UI pieces: dialogue frame, compact panel, wide panel, portrait frame, vertical banner, status bars and vertical panel.
- Every extracted sprite is a PNG with RGBA color type, has at least one fully transparent pixel (alpha minimum 0), and retains near-opaque subject pixels (alpha maximum at least 240). The checkerboard preview background is not embedded in the sprites.
- Six upgraded pet sprites replace the previous art at the same paths. Inventory art is connected to tea, flowers, paper, bento, gifts, field kits, ramen and common props. Portrait and panel frames are used in live UI styling.
- Mixed-atlas revealing costume pieces and adult-oriented props were not imported.

## Automated checks

- `node --check standalone.js` — PASS.
- `node --test tests/*.mjs` — **19/19 reported test cases passed, 0 failed**.
- Dialogue corpus: 500/500 first-contact phrases and 14,000 established-conversation checks across 28 characters.
- Dialogue expansion: 500 additional phrases, 500 first-contact responses and 14,000 cross-character checks.
- Content coverage: 50 reply categories, 800 prompt/reply examples and 100 unique actions.
- Character art audit: 28 portrait references, 19 clean crops, 6 triptychs and 8 extra portrait sets.
- Wardrobe: 49 clothing layers across 6 compatible slots, arrow preview, equipment validation, purchases, outfit presets and old-save migration.
- Visual asset audit: 32 location variants, 28 character art references, 25 scene-manifest backgrounds and local CSS asset URLs.
- Standalone smoke: startup, text actions, dialogue, portraits, backgrounds, combat, phone, pets, jobs, wardrobe and UI.
- Transparent sprite suite: all 35 sprite crops, dimensions, alpha transparency, manifest entries and live UI/inventory references verified.

## Browser verification limitation

A complete interactive browser playthrough was not completed for this build. The report claims automated source/runtime/asset tests only; final visual layout should still be checked in the user's browser and on the target device.
