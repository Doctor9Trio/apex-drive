import sys
from PIL import Image,ImageDraw
import glob,os,numpy as np
A=sys.argv[2:]; W=Image.new("RGB",(230*len(A)//2,2*430),"#999")
for i,a in enumerate(A):
    f=glob.glob(f"src/rb/Assets/Avatars/*/{a}/{a}.png")[0]; im=Image.open(f).convert("RGBA"); im=im.crop(im.getchannel("A").getbbox()) if im.getchannel("A").getextrema()[0]<255 else im.crop(Image.fromarray((np.abs(np.asarray(im.convert("RGB")).astype(int)-np.asarray(im.convert("RGB"))[2,2]).sum(2)>30)).getbbox())
    im.thumbnail((226,415)); c=len(A)//2; x,y=i%c*230,i//c*430; W.paste(im,(x,y),im); ImageDraw.Draw(W).text((x,y+416),a,fill="#000")
W.save(sys.argv[1],quality=88)
