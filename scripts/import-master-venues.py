"""Prepare the supplied master workbook's extracted data and code-only SQL.
Does not connect to Supabase. --geocode uses only public Postcodes.io.
"""
import argparse,json,re,uuid,urllib.request
from pathlib import Path
import importlib.util
hours_spec=importlib.util.spec_from_file_location("reported_hours",Path(__file__).resolve().parent/"reported-hours.py")
hours_module=importlib.util.module_from_spec(hours_spec);hours_spec.loader.exec_module(hours_module)
root=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser();parser.add_argument('--geocode',action='store_true');args=parser.parse_args()
source=json.loads((root/'data/venues-master-v2-source.json').read_text());rows=source['rows']
registry_path=root/'data/venue-id-registry.json';registry=json.loads(registry_path.read_text())
cache_path=root/'data/postcode-coordinates.json';cache=json.loads(cache_path.read_text())
full_postcode=re.compile(r'^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$')
def code(r):return str(r.get('postcode') or '').strip().upper()
if args.geocode:
 codes=sorted({code(r) for r in rows if full_postcode.fullmatch(code(r)) and code(r) not in cache['results']})
 for offset in range(0,len(codes),100):
  req=urllib.request.Request('https://api.postcodes.io/postcodes',data=json.dumps({'postcodes':codes[offset:offset+100]}).encode(),headers={'Content-Type':'application/json','User-Agent':'Nook-master-import/1.0'},method='POST')
  with urllib.request.urlopen(req,timeout=30) as response:body=json.load(response)
  cache['results'].update({r['query']:None if r['result'] is None else {k:r['result'][k] for k in ['postcode','latitude','longitude','quality']} for r in body['result']})
 cache_path.write_text(json.dumps(cache,indent=2,ensure_ascii=False)+'\n')
area_alias={'City':'City of London',"King's Cross":"King’s Cross","Regent's Place":"Euston"}
def text(r,k):return str(r.get(k) or '').strip()
def urls(r):return list(dict.fromkeys(u.strip() for k in ['source_url','official_source'] for u in text(r,k).split(';') if re.match(r'^https?://[^\s]+$',u.strip())))
def known(v):return bool(v and v.lower() not in ['unknown','n/a','none'])
venues=[]
for i,original in enumerate(rows):
 r={k:('' if v is None else str(v)) for k,v in original.items()}
 meta=registry.get(r['name'],{})
 if meta.get('university'):r['university']=meta['university']
 name=r['name'];kind=r['category'].lower();is_uni=kind=='university library'
 category='Library' if 'library' in kind else 'Hotel lounge' if 'lounge' in kind else 'Coworking' if ('cowork' in kind or kind=='work cafe') else 'Café' if ('cafe' in kind or 'café' in kind or kind=='restaurant') else 'Other'
 area=re.sub(r'\s*\([^)]*\)','',r['area'].split(' / ')[0].split('/')[0]).strip();area=area_alias.get(area,area)
 venue_id=meta.get('id') or str(uuid.uuid5(uuid.NAMESPACE_URL,'nook:venue:'+name+'|'+r['address']))
 access_text=r['access'].lower();price_text=r['price_note'].lower()
 access=meta.get('access') if is_uni else 'membership' if any(x in access_text for x in ['membership','paid day','day pass','paid access','members only']) or 'coworking' in kind else 'booking' if access_text.startswith('booking') else 'public' if any(x in access_text for x in ['open to all','free','open to public','public desks','open to everyone']) else 'unknown'
 free=not is_uni and (price_text in ['free','free to use'] or price_text.startswith('free to use;') or 'free entry' in access_text or 'free, open' in access_text)
 postcode=code(r);pos=cache['results'].get(postcode) if full_postcode.fullmatch(postcode) else None
 address=', '.join(x for x in [r['address'] if known(r['address']) else '',postcode if full_postcode.fullmatch(postcode) else '', 'Ascot' if 'Ascot' in r['area'] else 'London'] if x)
 wifi=r['wifi'].lower();laptops=r['laptops'].lower();noise=r['noise'].lower()
 v={'id':venue_id,'name':name,'category':category,'area':area,'address':address,'latitude':pos['latitude'] if pos else None,'longitude':pos['longitude'] if pos else None,'coordinate_precision':'postcode' if pos else 'unknown','coordinate_source':'https://api.postcodes.io/postcodes/'+postcode.replace(' ','') if pos else None,'price':len(price_text) if re.fullmatch('£{1,3}',price_text) else None,'free_entry':True if free else None,'noise':noise if noise in ['quiet','moderate','lively'] else None,'loud_music':None,'laptops_allowed':True if laptops=='yes' else False if laptops=='no' else None,'wifi_available':True if wifi.startswith('yes') else False if wifi=='no' else None,'free_wifi':True if wifi.startswith('yes') and re.search(r'\bfree\b',wifi) else False if wifi=='no' else None,'stay_minutes':None,'no_stated_limit':r['time_limit'].lower()=='no time limit','access':access or 'university' if is_uni else access,'university_id':meta.get('university_id') if is_uni else None,'study_notes':r['notes'] if known(r['notes']) else 'Check with the venue for current study and laptop arrangements.','source_urls':urls(r),'source_url':urls(r)[0] if urls(r) else None,'verified_at':None,'opening_intervals':None,'google_place_id':None,'is_demo':False,'image_variant':i%6,'reported':r,'recommendation_block':meta.get('recommendation_block')}
 if is_uni and not v['university_id']:raise ValueError('Missing institution: '+name)
 v["opening_intervals"],v["opening_days_known"]=hours_module.parse_hours(r["hours_as_reported"])
 venues.append(v)
 registry[name]={**meta,'id':venue_id}
assert len(venues)==202 and len({v['id'] for v in venues})==202
assert all(v['id']==registry[v['name']]['id'] for v in venues)
(root/'data/venues.json').write_text(json.dumps(venues,indent=2,ensure_ascii=False)+'\n')
registry_path.write_text(json.dumps(registry,indent=2,ensure_ascii=False)+'\n')
def q(v):return 'null' if v is None else str(v) if isinstance(v,(float,int)) else "'"+str(v).replace("'","''")+"'"
sql='begin;\n'
for v in venues:
 vals=[q(v['id']),q(json.dumps(v['reported'],ensure_ascii=False))+'::jsonb',q(v['latitude']),q(v['longitude']),q(v['coordinate_precision']),q(v['coordinate_source']),q(json.dumps(v,ensure_ascii=False))+'::jsonb']
 sql+='insert into public.venue_imports(id,raw_record,latitude,longitude,coordinate_precision,coordinate_source,catalog_record) values('+','.join(vals)+') on conflict(id) do update set raw_record=excluded.raw_record,latitude=excluded.latitude,longitude=excluded.longitude,coordinate_precision=excluded.coordinate_precision,coordinate_source=excluded.coordinate_source,catalog_record=excluded.catalog_record;\n'
sql+='commit;\n';(root/'supabase/venues-master-v2.sql').write_text(sql)
print(json.dumps({'venues':len(venues),'cafe_related':sum(v['category']=='Café' or 'cafe' in v['reported']['category'] for v in venues),'university_libraries':sum(v['reported']['category']=='university library' for v in venues),'mapped':sum(v['latitude'] is not None for v in venues),'unmapped':sum(v['latitude'] is None for v in venues),'sql_bytes':len(sql.encode())},indent=2))
