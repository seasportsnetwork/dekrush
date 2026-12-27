import sys
from PIL import Image
im=[Image.open(f'/tmp/s_{x}.png') for x in sys.argv[1:]]
c=min(4,len(im));o=Image.new('RGB',(393*c,852*((len(im)-1)//c+1)))
for i,a in enumerate(im):o.paste(a,(i%c*393,i//c*852))
o.save('/tmp/sheet.png')
