import re,sys,urllib.request,os,hashlib
css=open(sys.argv[1]).read(); out=sys.argv[2]
blocks=re.findall(r'/\* (\S+) \*/\s*(@font-face \{.*?\})',css,re.S)
res=[]
for sub,b in blocks:
    if sub not in('latin','latin-ext'):continue
    url=re.search(r'url\((https://[^)]+)\)',b).group(1)
    fam=re.search(r"font-family: '([^']+)'",b).group(1).replace(' ','')
    w=re.search(r'font-weight: ([\d ]+);',b).group(1).replace(' ','-')
    name=f"{fam}-{w}-{sub}.woff2"
    if not os.path.exists(os.path.join(out,name)):
        urllib.request.urlretrieve(url,os.path.join(out,name))
    res.append(f"/* {sub} */\n"+b.replace(url,"fonts/"+name))
open(os.path.join(out,'fonts.css'),'w').write("\n".join(res)+"\n")
print(len(res))
