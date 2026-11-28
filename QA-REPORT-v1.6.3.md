# QA report — Naruto Enot Garem v1.6.3

## Result

- Automated regression: **21/21 test files passed, 0 failed**.
- `node --check` passed for every JavaScript module under `src/` and for `standalone.js`.
- Standalone runtime rebuilt from **24 source modules**.
- ZIP archive integrity checked with `unzip -t` after packaging.

## Mechanics covered

- **World and inspection:** 26 locations; each has aliases, contextual inspection text and a location-specific discovery. Search no longer uses a global random-loot path. First daily inspection per location grants its contextual discovery, fieldcraft XP and daily progress; repeat scans do not farm the same reward. Lost-item incidents can still be resolved after an earlier inspection.
- **Unified roleplay input:** speech, actions, movement and inspection pass through the shared RP composer and classifier. Movement is not inferred from a location name used only inside quoted dialogue. Russian inflected lost-item requests are recognized as inspection.
- **Gifts:** exact inventory item is handed to the dialogue flow; local, unlocked NPC presence is required; exactly one copy is consumed and relationship feedback/history is retained.
- **Pets:** UI and free-text care use the same validation path. Tired pets cannot be forced into play/walk actions. Pet food, toys and brushes are purchased at the market and can be used from inventory.
- **Creator and wardrobe:** nine appearance presets, 49 modular clothing layers across six slots, live preview, slot compatibility, purchase checks and legacy save migration.
- **AI/dialogue:** 28 NPCs, 20 intent-specific response topics, 500 first-contact phrases and 14,000 established-conversation checks in each dialogue corpus. Tests cover local AI memory, follow-up callbacks, initiative, inbox transitions, gendered phrasing and cooldowns.
- **Other game systems:** quests, daily contracts, crafting, consumables, jobs, combat, smartphone, companions, pets, achievements, secret magazine, romance routes and save migration.
- **UI/assets:** rendered action controls have matching handlers; 28 portraits, 35 location background variants, scene manifest backgrounds, pet art, inventory props, UI sprites, CSS URLs and local asset references were audited.

## Known verification limitation

A headless Chromium screenshot attempt did not complete initialization in this environment (zygote/D-Bus startup errors and timeout). Therefore, a full manual browser visual playthrough is **not claimed**. The release is validated by the automated source, runtime, asset, save-migration and standalone smoke tests listed above.

## Compatibility

The existing local save key is unchanged. New inspection state is normalized during save migration; previous wardrobe, character, AI, progression and relationship data are retained.
