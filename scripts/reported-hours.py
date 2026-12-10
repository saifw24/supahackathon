import re
DAYS={'mon':1,'tue':2,'wed':3,'thu':4,'fri':5,'sat':6,'sun':0}
def parse_hours(value):
 s=(value or '').lower().replace('–','-').replace('—','-').strip()
 if re.fullmatch(r'(?:open )?24\s*/\s*7',s):return ([{'day':d,'opens':'00:00','closes':'24:00'} for d in range(7)],list(range(7)))
 if re.search(r'\([^)]*(?:mon|tue|wed|thu|fri|sat|sun|staff|member|closed|\d:\d)[^)]*\)',s):return (None,None)
 s=re.sub(r'\([^)]*\)','',s).strip()
 for full,short in [('monday','mon'),('tuesday','tue'),('wednesday','wed'),('thursday','thu'),('friday','fri'),('saturday','sat'),('sunday','sun')]:s=s.replace(full,short)
 intervals=[];known=set()
 for block in s.split(';'):
  block=block.strip().rstrip('.')
  match=re.fullmatch(r'(daily|every day|(?:mon|tue|wed|thu|fri|sat|sun)(?:\s*(?:-|,|&|and)\s*(?:mon|tue|wed|thu|fri|sat|sun))*)\s*:?[ ]*(closed|\d{1,2}:\d{2}\s*-\s*\d{1,2}:\d{2})',block)
  if not match:return (None,None)
  spec,times=match.groups()
  if spec in ['daily','every day']:days=list(range(7))
  elif '-' in spec:
   ends=re.findall(r'mon|tue|wed|thu|fri|sat|sun',spec)
   if len(ends)!=2:return (None,None)
   a,b=[DAYS[x] for x in ends];days=[a]
   while days[-1]!=b:days.append((days[-1]+1)%7)
  else:days=[DAYS[x] for x in re.findall(r'mon|tue|wed|thu|fri|sat|sun',spec)]
  if known.intersection(days):return (None,None)
  known.update(days)
  if times=='closed':continue
  first,last=re.findall(r'\d{1,2}:\d{2}',times)
  def minutes(t):
   h,m=map(int,t.split(':'));return h*60+m if 0<=h<=24 and 0<=m<60 and (h!=24 or m==0) else -1
  if minutes(first)<0 or minutes(last)<=minutes(first):return (None,None)
  for day in days:intervals.append(dict(day=day,opens=first.zfill(5),closes=last.zfill(5)))
 return (intervals or None,sorted(known))
