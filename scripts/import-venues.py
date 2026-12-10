"""Build local demo data and reviewable SQL. Never connects to Supabase.
Optional --geocode calls only the public Postcodes.io API for missing postcodes.
"""
import argparse,csv,json,re,uuid,urllib.request
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser();parser.add_argument('--geocode',action='store_true');args=parser.parse_args()
rows=list(csv.DictReader((ROOT/'data/venues-source.csv').open(encoding='utf-8-sig')))
libraries=list(csv.DictReader((ROOT/'data/libraries-source.csv').open(encoding='utf-8-sig')))
rows+=libraries
cache_path=ROOT/'data/postcode-coordinates.json'
cache=json.loads(cache_path.read_text()) if cache_path.exists() else {'results':{}}
if args.geocode:
    codes=sorted({r['postcode'].strip().upper() for r in rows if r['postcode'].strip().lower() not in ['unknown',''] and r['postcode'].strip().upper() not in cache['results']})
    for offset in range(0,len(codes),100):
        request=urllib.request.Request('https://api.postcodes.io/postcodes',data=json.dumps({'postcodes':codes[offset:offset+100]}).encode(),headers={'Content-Type':'application/json','User-Agent':'Nook-CSV-Import/1.0'},method='POST')
        with urllib.request.urlopen(request,timeout=30) as response: body=json.load(response)
        cache['results'].update({r['query']:None if r['result'] is None else {k:r['result'][k] for k in ['postcode','latitude','longitude','quality']} for r in body['result']})
    cache.update({'provider':'Postcodes.io / ONS Postcode Directory','source_url':'https://postcodes.io/docs/licences/','looked_up_on':'2026-12-10','precision':'postcode centroid, not venue entrance','attribution':'Contains Ordnance Survey data © Crown copyright and database right 2025. Contains Royal Mail data © Royal Mail copyright and database right 2025. Contains National Statistics data © Crown copyright and database right 2025.'})
    cache_path.write_text(json.dumps(cache,indent=2,ensure_ascii=False)+'\n')
area_alias={'City':'City of London',"King's Cross":"King’s Cross","Regent's Place":"Euston"}
institutions=sorted({r['university'] for r in libraries})
uni_rows=[{'id':'local-'+str(uuid.uuid5(uuid.NAMESPACE_URL,'nook:university:'+name)),'name':name} for name in institutions]
uni_ids={r['name']:r['id'] for r in uni_rows}
(ROOT/'data/universities.json').write_text(json.dumps(uni_rows,indent=2,ensure_ascii=False)+'\n')
venues=[]
for index,r in enumerate(rows):
    library='university' in r
    postcode=r['postcode'].strip().upper()
    pos=cache['results'].get(postcode)
    area=re.sub(r'\s*\([^)]*\)','',r['area'].split(' / ')[0].split('/')[0]).strip();area=area_alias.get(area,area)
    kind=r.get('category','library')
    category='Library' if library or kind=='library' else 'Hotel lounge' if 'lounge' in kind else 'Other' if kind in ['museum','arts centre'] else 'Coworking' if 'cowork' in kind or kind=='work cafe' else 'Café'
    urls=[u.strip() for u in r['source_url'].split(';') if u.strip().startswith('https://')]
    free=not library and (r['access']=='free entry' or r['price_note'].startswith('free to use'))
    access='university' if library else 'public' if r['access'].startswith(('open to','free entry','public desks')) else 'unknown'
    if library and r['name'] in ['Senate House Library','SOAS Library','Goldsmiths Library']:access='membership'
    if library and r['name']=='Courtauld Library (Vernon Square)':access='booking'
    block=None
    if library and r['name'] in ['LSHTM Library','Graduate Centre 7th floor study space','Institute of Historical Research Library','Institute of Classical Studies Library','Institute of Advanced Legal Studies Library','Warburg Institute Library','UCL Special Collections','Foyle Special Collections Library',"King's Archives"]:
        block='Research, appointment or postgraduate eligibility is not established by these demo preferences. Check the reported access requirements.'
    address=r['address']+(', '+r['postcode'] if postcode not in ['UNKNOWN',''] else '')+(', Ascot' if 'Ascot' in r['area'] else ', London')
    venue={'id':str(uuid.uuid5(uuid.NAMESPACE_URL,'nook:venue:'+r['name']+'|'+r['address'])),'name':r['name'],'area':area,'category':category,'latitude':pos['latitude'] if pos else None,'longitude':pos['longitude'] if pos else None,'address':address,'price':None,'free_entry':True if free else None,'noise':r.get('noise') if r.get('noise') in ['quiet','moderate','lively'] else None,'loud_music':None,'laptops_allowed':True if r.get('laptops')=='yes' else None,'wifi_available':True if r.get('wifi','').startswith('yes') else None,'free_wifi':None,'stay_minutes':None,'no_stated_limit':r.get('time_limit')=='no time limit','access':access,'university_id':uni_ids[r['university']] if library else None,'study_notes':r.get('notes') or 'Study notes have not been added for this place.','source_url':urls[0] if urls else None,'source_urls':urls,'verified_at':None,'opening_intervals':None,'google_place_id':None,'is_demo':False,'image_variant':index%6,'coordinate_precision':'postcode' if pos else 'unknown','coordinate_source':'https://api.postcodes.io/postcodes/'+postcode.replace(' ','') if pos else None,'recommendation_block':block,'reported':r}
    venues.append(venue)
assert len({v['id'] for v in venues})==len(venues),'Duplicate venue keys'
(ROOT/'data/venues.json').write_text(json.dumps(venues,indent=2,ensure_ascii=False)+'\n')
def q(value):return 'null' if value is None else str(value) if isinstance(value,(int,float)) else "'"+str(value).replace("'","''")+"'"
sql=f'-- {len(venues)} user-supplied reports: 83 venues + {len(libraries)} university libraries.\n-- Retained UNVERIFIED in a read-only staging table.\n-- Postcode centroids are approximate; missing positions stay NULL.\n-- Run manually after migration 003. Safe to re-run for these deterministic IDs.\nbegin;\n'
for v in venues:
    vals=[q(v['id']),q(json.dumps(v['reported'],ensure_ascii=False))+'::jsonb',q(v['latitude']),q(v['longitude']),q(v['coordinate_precision']),q(v['coordinate_source'])]
    sql+='insert into public.venue_imports(id,raw_record,latitude,longitude,coordinate_precision,coordinate_source)\nvalues ('+','.join(vals)+')\non conflict(id) do update set raw_record=excluded.raw_record,latitude=excluded.latitude,longitude=excluded.longitude,coordinate_precision=excluded.coordinate_precision,coordinate_source=excluded.coordinate_source;\n'
sql+='commit;\n';(ROOT/'supabase/venues-import.sql').write_text(sql)
print(json.dumps({'rows':len(venues),'libraries':len(libraries),'mapped':sum(v['latitude'] is not None for v in venues),'unmapped':sum(v['latitude'] is None for v in venues)},indent=2))
