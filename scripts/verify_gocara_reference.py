"""Independent numerical check; Swiss Ephemeris is a CI-only reference, not an app dependency."""
import json
import subprocess
import sys
from datetime import datetime
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import swisseph as swe
from fastapi.testclient import TestClient
from backend.main import app

swe.set_sid_mode(swe.SIDM_LAHIRI)
client = TestClient(app)
planets = {"Sun":swe.SUN,"Moon":swe.MOON,"Mars":swe.MARS,"Mercury":swe.MERCURY,"Jupiter":swe.JUPITER,"Venus":swe.VENUS,"Saturn":swe.SATURN}
dates = ["2026-12-25T12:45:00+00:00","2026-01-14T00:30:00+00:00","2027-06-01T06:00:00+00:00","2027-11-12T18:00:00+00:00","2024-04-08T18:00:00+00:00","2025-03-29T12:00:00+00:00"]
ms = [int(datetime.fromisoformat(s).timestamp()*1000) for s in dates]
code = """import {siderealLongitudeAtMs, ALL_PLANETS} from './src/gocara/engine.ts'; let times=JSON.parse(process.argv[1]); console.log(JSON.stringify(times.map(t=>Object.fromEntries(['mean','true'].map(mode=>[mode,Object.fromEntries(ALL_PLANETS.map(p=>[p,siderealLongitudeAtMs(p,t,mode as 'mean'|'true')]))])))))"""
ts = json.loads(subprocess.check_output(["npx","tsx","-e",code,json.dumps(ms)],text=True).strip().splitlines()[-1])
fail=[]
def diff(a,b): return abs((a-b+180)%360-180)
for i,t in enumerate(ms):
    jd=t/86400000+2440587.5
    for mode in ["mean","true"]:
        r=client.get("/api/gocara/daily",params={"epochMs":t,"natalMoonSign0":0,"nodeMode":mode})
        assert r.status_code==200, (r.status_code,r.text)
        rows={row["planet"]:row for row in r.json()["planets"]}
        node=swe.MEAN_NODE if mode=="mean" else swe.TRUE_NODE
        for p,b in {**planets,"Rahu":node,"Ketu":node}.items():
            ref=swe.calc_ut(jd,b,swe.FLG_MOSEPH|swe.FLG_SIDEREAL|swe.FLG_SPEED)[0]
            lon=(ref[0]+(180 if p=="Ketu" else 0))%360
            a=rows[p]["rawLon"]; c=ts[i][mode][p]
            delta1=diff(a,lon); delta2=diff(c,lon)
            print(f"{dates[i]} {mode} {p:7} SW={lon:.6f} PY={a:.6f} TS={c:.6f} errors arcmin={delta1*60:.3f}/{delta2*60:.3f}")
            if max(delta1,delta2)>0.05: fail.append((dates[i],mode,p,"longitude drift >3 arcmin",delta1,delta2))
            if rows[p]["house"] != int(a//30)+1: fail.append((dates[i],mode,p,"house"))
            if p in ("Rahu","Ketu") and mode=="true" and rows[p]["isRetrograde"] != (ref[3]<0): fail.append((dates[i],mode,p,"true-node direction"))
r=client.get("/api/gocara/ingresses",params={"startMs":ms[0],"endMs":ms[0]+7*86400000,"natalMoonSign0":0,"planets":"Moon","nodeMode":"mean"})
assert r.status_code==200, (r.status_code,r.text)
events=r.json()["events"]
assert len(events)>=2, events
for e in events:
    jd=e["atMs"]/86400000+2440587.5
    lon=swe.calc_ut(jd,swe.MOON,swe.FLG_MOSEPH|swe.FLG_SIDEREAL)[0][0]
    dist=min(lon%30,30-lon%30)
    print("Moon ingress",e["atMs"],e["fromSign0"],e["toSign0"],"reference boundary error arcmin",dist*60)
    if dist>0.05: fail.append(("Moon ingress",e,dist))
print("Independent reference discrepancies:",json.dumps(fail))
assert not fail, f"{len(fail)} independent reference discrepancies; inspect errors above"
