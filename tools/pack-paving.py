"""Packs a Poly Haven texture (1k jpg) into one image: relief in red and green, brightness in blue.
Usage: python -I pack-paving.py <folder> <name> <output> <quality>
public/tex/asphalt.jpg is asphalt_04 with quality 86, public/tex/slab.jpg is rectangular_paving with 88. Both are CC0."""
import sys,numpy as np
from PIL import Image
d,name,out,q=sys.argv[1:]
rgb=np.asarray(Image.open(f'{d}/{name}_diff.jpg').convert('RGB'),float)/255
n=np.asarray(Image.open(f'{d}/{name}_nor_gl.jpg').convert('RGB'),float)
l=rgb.mean(2)
# remove slow changes, which would show as repetition
f=np.fft.fft2(l);k=np.hypot(*np.meshgrid(np.fft.fftfreq(l.shape[1])*l.shape[1],np.fft.fftfreq(l.shape[0])*l.shape[0]))
low=np.exp(-(k/3)**2);low[0,0]=1
l=np.real(np.fft.ifft2(f*(1-low)))
l=np.clip(.5+l/ (l.std()*(6 if 'asphalt' in name else 5.2)),0,1)
n[...,:2]+=127.5-n[...,:2].mean((0,1))
img=np.dstack([n[...,0],n[...,1],l*255]).clip(0,255).astype('uint8')
Image.fromarray(img).save(out,quality=int(q),subsampling=0)
