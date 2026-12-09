import test from 'node:test';
import assert from 'node:assert/strict';
import { chartCases, chartCaseReadings, type ChartPlanet } from '../src/data/nadiChartCases';
import { readNadiBooks } from '../src/data/nadiReadings';
import { evaluatePremiumChart } from '../src/data/dsKnowledgeBase';

// Independent positional witnesses: names are zodiac bodies and the values
// are sidereal longitudes in degrees. Each fixture follows the printed case.
const names = {S:'சூரியன்',L:'சந்திரன்',M:'செவ்வாய்',B:'புதன்',J:'குரு',V:'சுக்கிரன்',T:'சனி',R:'ராகு',K:'கேது'};
type Fixture = Partial<Record<keyof typeof names,number>>;
const cases: Fixture[] = [
  {S:1,V:2,B:14},{V:1,S:8,B:21},{V:1,S:24,B:32},{V:1,B:11,S:14},
  {K:1,J:335},{V:1,K:335,J:336},{B:181,V:182},{B:1,S:335},{V:1,S:335},{V:90,K:95},
  {B:91,V:92,T:93},{T:301,K:61,M:151},{R:181},{R:151},{V:65,J:335},
  {B:3,T:4},{B:1,M:335,K:2},{S:122,B:123,V:124,J:241},{T:211,M:31,K:241,L:271},{V:1,B:2},
  {S:181,V:121,J:122},{S:181,J:182,M:183},{L:31,J:151,S:1},{B:331,T:301,R:302},
  {L:3,T:4},{M:3,T:4},{B:3,T:4},{J:3,T:4},{V:3,T:4},{R:3,T:4},{K:3,T:4},
  {T:182,J:181,V:1},{T:182,V:272,L:271,M:273,R:274},{T:181,V:182,R:184},{T:1,M:331,K:332}
];
function positions(fixture: Fixture): ChartPlanet[] {
  return Object.entries(fixture).map(([key,rawLon])=>({
    name:names[key as keyof typeof names], rawLon, sign:Math.floor(rawLon/30)
  }));
}
test('every new worked case has a chart fixture',()=>assert.equal(chartCases.length,cases.length));
for (const [i,rule] of chartCases.entries()) {
  test(rule.book+' PDF '+rule.page+' case '+(i+1),()=>{
    const rows = positions(cases[i]).map(p=>({...p,isRetrograde:p.name===rule.retro}));
    const has = (chart: ChartPlanet[], adult = rule.adultChart) =>
      chartCaseReadings(chart,rule.book,adult).some(s=>s.endsWith(rule.reading));
    assert.ok(has(rows));
    for (const missing of rows) assert.ok(!has(rows.filter(row=>row!==missing)));
    if (rule.retro) assert.ok(!has(rows.map(row=>({...row,isRetrograde:false}))));
    if (rule.waxing) assert.ok(!has(positions({...cases[i],S:60})));
    if (rule.adultChart) assert.ok(!has(rows,rule.adultChart==='ஆண்'?'பெண்':'ஆண்'));
  });
}
test('changing only a nakshatra quarter changes the live Bhrigu reading',()=>{
  const read=(lon:number)=>readNadiBooks(positions({V:1,B:lon,S:14}))[1].predictions;
  const reading=chartCases[3].reading;
  assert.ok(read(10).some(t=>t.endsWith(reading)));
  assert.ok(!read(9.9999).some(t=>t.endsWith(reading)));
  assert.ok(!chartCaseReadings([{name:names.V,sign:0},{name:names.S,sign:0},{name:names.B,sign:0}],'bnn').some(t=>t.endsWith(reading)));
});
test('DS foreign work uses both natal Saturn contact and strength of the period dispositor',()=>{
  // Taurus natal ascendant, Venus exalted in Pisces. For this fixture use
  // Libra ascendant: Pisces is its sixth house. Sun in Aries gives Mars as
  // period dispositor; Mars exalted in Capricorn is tenth, not a travel house.
  const get=(fixture:Fixture,natal:number)=>evaluatePremiumChart(
    positions(fixture).map(p=>({...p,rawLon:p.rawLon!,degree:p.rawLon!%30})),{dasaLord:names.S},natal
  ).travel.matchedRules.map(r=>r.ruleId);
  assert.ok(!get({S:1,V:332,T:333,M:271},6).includes('DS-TRV-002'));
  // Sun in Aries, Mars in Scorpio (own sign, eighth from Aries).
  assert.ok(get({S:1,V:332,T:333,M:211},6).includes('DS-TRV-002'));
  assert.ok(!get({S:1,V:332,T:31,M:211},6).includes('DS-TRV-002'));
});
test('Mars strength uses degrees inside Aries and keeps points distinct from family size',()=>{
  const get=(lon:number)=>evaluatePremiumChart(positions({S:121,M:lon}).map(p=>({...p,rawLon:p.rawLon!,degree:p.rawLon!%30})),{dasaLord:names.S},0).siblings.reasoning;
  for(const [lon,points] of [[5,5],[12,4],[215,4],[95,0],[275,6],[65,1],[245,3],[35,2]]) assert.ok(get(lon).includes(points+'/6'));
});
test('Core running year follows the birthday and skips unlisted years',()=>{
  const read=(age:number)=>readNadiBooks([],undefined,[],age);
  assert.match(read(51)[0].predictions.join(' '),/52ஆம் ஆண்டு/);
  assert.match(read(52)[0].predictions.join(' '),/53ஆம் ஆண்டு/);
  assert.deepEqual(read(31)[0].predictions,[]);
  assert.deepEqual(read(52)[1].predictions,[]);
});
test('DS debt needs two distinct lords in conjunction plus Ketu contact',()=>{
  const read=(f:Fixture)=>evaluatePremiumChart(positions(f).map(p=>({...p,rawLon:p.rawLon!,degree:p.rawLon!%30})),{dasaLord:names.S},0).finance.matchedRules.some(r=>r.ruleId==='DS-FIN-003');
  assert.ok(read({S:1,M:63,B:62,K:64}));
  assert.ok(!read({S:1,M:63,B:62,K:95}));
  assert.ok(!read({S:1,M:63,B:31,K:154}));
});
test('DS new vehicle needs a strong conjunction; used vehicle and familial residence are separate rules',()=>{
  const ids=(f:Fixture)=>evaluatePremiumChart(positions(f).map(p=>({...p,rawLon:p.rawLon!,degree:p.rawLon!%30})),{dasaLord:names.S},0).property.matchedRules.map(r=>r.ruleId);
  assert.ok(ids({S:1,V:34,R:36}).includes('DS-VEH-001'));
  assert.ok(!ids({S:1,V:34,R:155}).includes('DS-VEH-001'));
  assert.ok(!ids({S:1,V:122,R:124}).includes('DS-VEH-001'));
  assert.ok(ids({S:1,V:34,T:35,K:36}).includes('DS-VEH-002'));
  assert.ok(!ids({S:1,V:34,T:35}).includes('DS-VEH-002'));
  assert.ok(ids({S:1,T:94}).includes('DS-PRP-INLAW'));
});
