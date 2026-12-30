from PIL import Image
a,b=[Image.open(f"../thumb/r_{n}.png") for n in("dober","cat3")]; W=Image.new("RGB",(max(a.size[0],b.size[0]),a.size[1]+b.size[1])); W.paste(a,(0,0)); W.paste(b,(0,a.size[1])); W.save("../thumb/two.png")
