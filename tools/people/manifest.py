"""Writes manifest.json. A person who was not built here keeps the entry of public/people. Usage: manifest.py <work folder>"""
import json,os,sys
HERE=os.path.dirname(os.path.abspath(__file__));B=sys.argv[1];c=json.load(open(HERE+'/people.json'))
old={p['id']:p for p in json.load(open(HERE+'/../../public/people/manifest.json'))['characters']}
HAIR={'dark':['#2a1c12','#1a1310','#3d2a1c','#4a3020'],'brown':['#4a3020','#5f4028','#7a5434','#3d2a1c','#6e3d22'],'blond':['#c9a468','#a8834e','#8a6a42','#b8925a','#d6b98a'],'grey':['#a8a49e','#c9c6c0','#85817b','#dad8d4'],'red':['#8a4a26','#6e3d22','#a05a2e','#5f4028'],'black':['#1a1310','#120f0e','#231814']}
WOOL={'4bc89e3b','e31287fe','83d07770'}
people=[]
for k,v in c.items():
    if not os.path.exists(f'{B}/final/{k}.glb'):people.append(old[k]);continue
    i=json.load(open(f'{B}/work/{k}.json'));a=json.load(open(f"{B}/work/anim-{v['group']}.json"))
    e=dict(id=k,file=k+'.glb.gz',face=v['avatar'],sex=v['sex'],age=v['age'],height=round(i['height'],3),eye=round(i['eye'],3),animations=f"animations-{v['group']}.glb.gz",clips=a,extras=[x for x in i['extras'] if x!='cup'],hair=HAIR[v['hairs']])
    if v.get('size'):e['size']=v['size']
    if v.get('hatcurve'):e['hairIs']='hat'
    if v.get('headscarf'):e['hairIs']='scarf'
    if v['garment'] in WOOL:e['check']=True
    people.append(e)
for e in people:
    v=c[e['id']]
    if v.get('indoors'):e['indoors']=e['id']+'-in.glb.gz'
    if v.get('indoors')=='apron':e['apron']=True
json.dump({'units':'metres, metres per second, seconds','forward':'+z','sheet':{'colour':'clothes.webp','normal':'clothes-normals.webp'},'first':16,'characters':people},open(B+'/final/manifest.json','w'),separators=(',',':'))
