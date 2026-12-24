import re,sys,json
src,dst,idx=sys.argv[1:]; b=open(src,'rb').read(); names=[]
def f(m):
    names.append((m[1].decode(),[float(x) for x in re.split(rb'[,\s]+',m[2].strip())])); i=len(names); return b"COLOUR_RGB('%s',%.6f,0.5,0.25);"%(m[1],i/64)
b=re.sub(rb"COLOUR_RGB\('([^']*)',([^)]*)\);",f,b); open(dst,'wb').write(b); json.dump(names,open(idx,'w')); print(len(names))
