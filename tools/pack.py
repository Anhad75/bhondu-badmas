"""Packs rendered frames into the sprite sheets the app loads: python pack.py RENDER_DIR PROPS_DIR"""
import sys, os, glob, json
from PIL import Image
here = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')
FPS = dict(sit=12, walk=28, run=26, hiss=12, sleep=6, eat=12, lick=14, pet=14, rub=14, grumpy=12, groomed=14, petted=14, lean=8, sitdown=18, liedown=18)
FOOT = (195, 308)      # where the ground under the cat is, in the full picture
meta = {}
for cat in ('bhondu', 'badmas'):
    meta[cat] = {}
    for clip, fps in FPS.items():
        fr = [Image.open(p).convert('RGBA') for p in sorted(glob.glob(os.path.join(sys.argv[1], cat, clip, '*.png')))]
        bb = [f.getchannel('A').point(lambda a: 255 if a > 6 else 0).getbbox() for f in fr]
        x0, y0, x1, y1 = min(b[0] for b in bb) - 1, min(b[1] for b in bb) - 1, max(b[2] for b in bb) + 1, max(b[3] for b in bb) + 1
        w, h, cols = x1 - x0, y1 - y0, 6
        sheet = Image.new('RGBA', (w * cols, h * -(-len(fr) // cols)))
        for i, f in enumerate(fr): sheet.paste(f.crop((x0, y0, x1, y1)), (i % cols * w, i // cols * h))
        sheet.save(os.path.join(here, f'{cat}-{clip}.webp'), quality=88, method=5)
        meta[cat][clip] = dict(w=w, h=h, n=len(fr), cols=cols, ax=FOOT[0] - x0, ay=FOOT[1] - y0, fps=fps)
open(os.path.join(here, 'clips.js'), 'w', newline='\n').write('// Made by tools/pack.py\nconst CLIPS = ' + json.dumps(meta, indent=1) + ';\n')
for p in glob.glob(os.path.join(sys.argv[2], '*.png')): Image.open(p).save(os.path.join(here, os.path.basename(p)[:-4] + '.webp'), quality=90, method=5)
ic = Image.new('RGBA', (256, 256))
for cat, dx in (('bhondu', -38), ('badmas', 44)):
    f = Image.open(os.path.join(sys.argv[1], cat, 'sit', '000.png')).convert('RGBA').crop((160, 78, 290, 208)).resize((190, 190), Image.LANCZOS); ic.alpha_composite(f, (max(0, 33 + dx), 40))
ic.save(os.path.join(here, 'icon.png')); ic.save(os.path.join(here, 'icon.ico'), sizes=[(16, 16), (32, 32), (48, 48), (256, 256)])
