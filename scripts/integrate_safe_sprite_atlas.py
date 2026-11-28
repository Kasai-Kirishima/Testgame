#!/usr/bin/env python3
"""Extract individually isolated, genuinely transparent sprites from a safe atlas."""
from pathlib import Path
from PIL import Image
import argparse
import json

ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description="Slice safe, genuinely transparent sprites from an existing atlas.")
parser.add_argument("source", type=Path, help="Path to the source PNG atlas (not bundled with the game).")
args = parser.parse_args()
SOURCE = args.source
if not SOURCE.is_file():
    raise SystemExit(f'Missing source atlas: {SOURCE}')
atlas = Image.open(SOURCE).convert('RGBA')
if atlas.size != (1536, 1024):
    raise SystemExit(f'Unexpected atlas size: {atlas.size}')

# Bounding boxes of individual alpha-connected components (threshold 32), checked visually.
# This avoids dragging neighboring sprites into the crop.
PET_BOXES = {
    'tanuki': (11, 511, 138, 656),
    'white-cat': (147, 519, 255, 657),
    'black-cat': (259, 514, 364, 657),
    'fox': (380, 514, 513, 656),
    'frog': (526, 542, 636, 656),
    'crow': (638, 530, 785, 665),
}
ITEM_BOXES = {
    'ramen-bowl': (801, 578, 915, 666),
    'bento-box': (924, 571, 1026, 665),
    'tea-cup': (1041, 572, 1113, 660),
    'flower-bouquet': (1126, 560, 1221, 674),
    'gift-box': (1226, 575, 1307, 664),
    'red-pouch': (1314, 567, 1400, 655),
    'kunai': (1401, 570, 1447, 669),
    'lantern': (1456, 570, 1503, 668),
    'sakura-flower': (36, 685, 112, 758),
    'leaf-token': (422, 677, 495, 759),
    'fan-token': (514, 690, 581, 761),
    'headband': (600, 680, 718, 747),
    'blue-potion': (879, 676, 929, 757),
    'purple-potion': (940, 680, 990, 756),
    'red-orb': (1003, 684, 1056, 741),
    'green-orb': (1071, 683, 1123, 740),
    'scroll': (1141, 676, 1170, 753),
    'chakra-crystal': (1192, 676, 1245, 755),
    'map-case': (1259, 687, 1310, 752),
    'target-board': (1374, 686, 1496, 763),
    'coin': (1118, 761, 1177, 822),
    'heart-token': (732, 771, 782, 815),
}
UI_BOXES = {
    'dialogue-frame': (16, 812, 373, 920),
    'compact-panel': (387, 823, 621, 886),
    'wide-panel': (386, 897, 818, 1010),
    'portrait-frame': (1359, 787, 1511, 942),
    'vertical-banner': (1284, 771, 1360, 935),
    'status-bars': (1300, 946, 1501, 1014),
    'vertical-panel': (834, 829, 984, 1014),
}


def save_group(boxes, folder):
    target = ROOT / folder
    target.mkdir(parents=True, exist_ok=True)
    result = {}
    for name, box in boxes.items():
        image = atlas.crop(box)
        alpha = image.getchannel('A')
        # Remove any isolated near-transparent specks but preserve the full antialiased edges.
        alpha = alpha.point(lambda value: 0 if value < 5 else value)
        image.putalpha(alpha)
        if alpha.getextrema()[0] != 0:
            # Keep a transparent safety margin so CSS drop shadows never reveal a solid edge.
            canvas = Image.new('RGBA', (image.width+8, image.height+8), (0,0,0,0))
            canvas.alpha_composite(image, (4,4))
            image = canvas
            alpha = image.getchannel('A')
        if alpha.getextrema()[0] > 0:
            raise SystemExit(f'{name}: sprite lacks genuinely transparent pixels')
        path = target / f'{name}.png'
        image.save(path, optimize=True)
        result[name] = {
            'src': path.relative_to(ROOT).as_posix(),
            'width': image.width,
            'height': image.height,
            'transparent': True,
            'alphaMin': alpha.getextrema()[0],
            'alphaMax': alpha.getextrema()[1],
        }
    return result

pets = save_group(PET_BOXES, 'assets/pets')
items = save_group(ITEM_BOXES, 'assets/items')
ui = save_group(UI_BOXES, 'assets/ui/sprites')
manifest = {'source':'a_clean_transparent_background_asset_sheet_chara.png','pets':pets,'items':items,'ui':ui}
(ROOT/'assets'/'sprite-atlas-manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')
art_manifest_path = ROOT/'assets'/'generated-art-manifest.json'
if art_manifest_path.exists():
    art_manifest = json.loads(art_manifest_path.read_text(encoding='utf-8'))
    art_manifest['pets'] = {name:{'src':entry['src'],'width':entry['width'],'height':entry['height'],'transparent':True} for name,entry in pets.items()}
    art_manifest['itemSprites'] = items
    art_manifest['uiFrames'] = ui
    art_manifest_path.write_text(json.dumps(art_manifest,ensure_ascii=False,indent=2),encoding='utf-8')
print(f'Extracted {len(pets)} pets, {len(items)} items and {len(ui)} UI parts.')
