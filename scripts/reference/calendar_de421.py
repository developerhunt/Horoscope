from skyfield.api import load,load_file
from skyfield.framelib import ecliptic_frame
from skyfield_data import get_skyfield_data_path
import numpy as np,json
from datetime import datetime,timedelta
from zoneinfo import ZoneInfo
ts=load.timescale(); ep=load_file(get_skyfield_data_path()+'/de421.bsp')
out=[]
for place,lat,lon,z,date in [('கோயம்புத்தூர்',11.0168,76.9558,'Asia/Kolkata','2027-01-01'),('கோயம்புத்தூர்',11.0168,76.9558,'Asia/Kolkata','2024-04-14'),('லண்டன்',51.5074,-.1278,'Europe/London','2024-03-30'),('நியூ யார்க்',40.7128,-74.006,'America/New_York','2024-11-02')]:
 start=datetime.fromisoformat(date).replace(tzinfo=ZoneInfo(z)).timestamp()
 def sample(seconds):
  t=ts.from_datetimes([datetime.fromtimestamp(v,ZoneInfo('UTC')) for v in seconds])
  obs=ep['earth'].at(t); s=obs.observe(ep['sun']).apparent()
  dec,ra=None,None
  ra,dec,_=s.radec(epoch='date')
  alt=np.sin(np.radians(lat))*np.sin(dec.radians)+np.cos(np.radians(lat))*np.cos(dec.radians)*np.cos(np.radians(t.gast*15+lon-ra.hours*15))
  sl=s.frame_latlon(ecliptic_frame)[1].degrees
  ml=obs.observe(ep['moon']).apparent().frame_latlon(ecliptic_frame)[1].degrees
  T=(t.tt-2451545)/36525; ay=23.857092+1.396971*T+.000308*T*T
  return np.array([alt>=0,(ml-sl)%360//12,(ml-ay)%360//(360/27),(ml-ay)%360//(360/108),(ml+sl-2*ay)%360//(360/27),(ml-sl)%360//6])
 times=start+np.arange(0,54*60,3)*60; vals=sample(times)
 edges=np.where(vals[:,1:]!=vals[:,:-1]);ks,ix=edges
 lo=times[ix];hi=times[ix+1]
 for _ in range(10):
  mid=(lo+hi)/2; same=sample(mid)[ks,np.arange(len(ks))]==vals[ks,ix];lo=np.where(same,mid,lo);hi=np.where(same,hi,mid)
 solar=sorted(hi[ks==0])[:3]
 rise,set_,next_=solar
 ini=sample([rise+2])[:,0].astype(int)[1:].tolist()
 ev=[[(round(v*1000),int(vals[k,i+1])) for k,i,v in zip(ks,ix,hi) if k==j and rise<v<next_] for j in range(1,6)]
 out.append(dict(place=place,date=date,solar=[round(x*1000) for x in solar],initial=ini,events=ev))
print(json.dumps(out,ensure_ascii=False,indent=2))
