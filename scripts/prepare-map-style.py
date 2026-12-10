"""Create Nook's quieter derivative of the openly licensed OpenFreeMap Positron style."""
import json
from pathlib import Path
root=Path(__file__).resolve().parents[1]
style=json.loads((root/'data/map/positron-source.json').read_text().replace('__TILEJSON_DOMAIN__','tiles.openfreemap.org'))
keep={'background','park','water','landcover_wood','highway_minor','highway_major_inner','highway_motorway_inner','label_other','label_village','label_town','label_city','label_city_capital','water_name_line_label'}
style['layers']=[layer for layer in style['layers'] if layer['id'] in keep]
style['sources'].pop('ne2_shaded',None);style.pop('sprite',None)
style['name']='Nook · Quiet London'
style.pop('glyphs',None)
style['font-faces']={'Geist':[{'url':'/fonts/Geist-Variable.woff2'}]}
style['metadata']={'nook:source':'https://github.com/hyperknot/openfreemap-styles/tree/main/styles/positron','nook:changes':'Warm neutral palette; no buildings, railways, road casings, shields or road labels; minor streets only at close zoom; restrained district labels.'}
for l in style['layers']:
    if l['id']=='background':l['paint']['background-color']='#f6f4ef'
    elif l['id']=='park':l['paint']['fill-color']='#e9ede4'
    elif l['id']=='water':l['paint']['fill-color']='#dce5e7'
    elif l['id']=='landcover_wood':l['paint']['fill-color']='#e5eade'
    elif l['type']=='line':
        l['paint']['line-color']='#e8e4dd' if l['id']=='highway_minor' else '#ffffff'
        l['paint']['line-opacity']=0.8
        l['paint']['line-width']=['interpolate',['linear'],['zoom'],10,0.5,13,1,17,3]
        if l['id']=='highway_minor':l['minzoom']=15;l['paint']['line-width']=['interpolate',['linear'],['zoom'],15,0.4,18,1.2]
    elif l['type']=='symbol':
        l['paint']['text-color']='#8b8b82';l['paint']['text-halo-color']='#f6f4ef';l['paint']['text-halo-width']=1.5
        l.setdefault('layout',{})['text-size']=12
        l['layout']['text-font']=['Geist']
        if l['id']=='label_other':
            l['minzoom']=11
            l['filter']=['match',['get','class'],['suburb','quarter','borough'],True,False]
            l['layout']['text-transform']='uppercase';l['layout']['text-letter-spacing']=0.08
        elif l['id'].startswith('label_city'):l['maxzoom']=12
(root/'public/nook-map-style.json').write_text(json.dumps(style,indent=2)+'\n')
print('Saved',len(style['layers']),'quiet map layers.')
