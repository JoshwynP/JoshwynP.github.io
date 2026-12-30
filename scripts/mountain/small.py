"""Half-size pictures for phones. Run mesh.py small first."""
import glob,os
from PIL import Image
for f in sorted(glob.glob('out/*_*.webp')):
    im=Image.open(f).convert('L');n=os.path.basename(f);im=im.resize((im.width//2,im.height//2),Image.LANCZOS);im.save('out/small/'+n,quality=74,method=6)
Image.open('out/pines.webp').resize([k//2 for k in Image.open('out/pines.webp').size],Image.LANCZOS).save('out/small/pines.webp',quality=80,method=6)
