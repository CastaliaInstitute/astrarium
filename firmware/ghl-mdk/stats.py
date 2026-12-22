import collections,glob
rows=[list(map(float,l.split())) for l in open(sorted(glob.glob('.build/pulses-*.txt'))[-1])]
for c in (19,59):
 d=collections.Counter();w=collections.Counter();prev={}
 for k,ch,t,width,r in rows:
  if ch!=c or r< -55:continue
  w[round(width/4)*4]+=1
  if k in prev:d[round((t-prev[k])/10)*10]+=1
  prev[k]=t
 print(c,len(prev),sum(w.values()),w.most_common(7),d.most_common(7))
