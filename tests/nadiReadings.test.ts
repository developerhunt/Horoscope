import assert from 'node:assert/strict';
import test from 'node:test';
import { nadiReadings } from '../src/data/nadiReadings';

// Each row reproduces the sign configuration in a worked chart.
// Moving any one planet must remove that particular reading.
const charts: [string, Record<string, number>, string][] = [
  ['BNN 495', {'புதன்':5,'குரு':5,'சுக்கிரன்':5}, 'பல துறைகளில் அறிவை'],
  ['BNN 496', {'சனி':5,'சந்திரன்':6,'குரு':6,'சுக்கிரன்':0}, 'கலைப் படிப்பில் முதுகலை'],
  ['BNN 497', {'சனி':5,'சந்திரன்':5,'குரு':6,'செவ்வாய்':0}, 'பொதுச் சொற்பொழிவில்'],
  ['BNN 498', {'சனி':7,'சந்திரன்':10,'குரு':0,'செவ்வாய்':2,'சுக்கிரன்':6,'புதன்':6}, 'கலைத் துறையில் உயர்கல்வி'],
  ['BNN 499', {'செவ்வாய்':5,'குரு':7,'சந்திரன்':0,'சுக்கிரன்':2}, 'உணர்வுகளை எழுத்தில்'],
  ['Core MY.7', { 'புதன்': 5, 'குரு': 5 }, 'கற்றல்'],
  ['Core MY.8', { 'புதன்': 5, 'சனி': 5 }, 'வணிகக் கணக்கு'],
  ['Core MY.12', { 'புதன்': 8, 'குரு': 5 }, 'வெளியூர்'],
  ['Core MY.13', { 'சனி': 5, 'புதன்': 10 }, 'இடமாற்றம்'],
  ['BNN 1', { 'சனி': 6, 'புதன்': 6, 'செவ்வாய்': 0 }, 'பொறியியல்'],
  ['BNN 2 education', { 'புதன்': 10, 'குரு': 11, 'சூரியன்': 11, 'கேது': 11 }, 'சட்டம்'],
  ['BNN 2 property', { 'சனி': 0, 'சுக்கிரன்': 1, 'செவ்வாய்': 1 }, 'வாகனம்'],
  ['BNN 7', { 'குரு': 10, 'சந்திரன்': 4 }, 'உதவும்']
];
for (const [label, signs, expected] of charts) {
  test(label, () => {
    const positions = Object.entries(signs).map(([name, sign]) => ({ name, sign }));
    const matches = (chart: typeof positions) => nadiReadings(chart).some(text => text.includes(expected));
    assert.ok(matches(positions));
    for (const planet of positions) {
      assert.equal(matches(positions.filter(p => p !== planet)), false);
      assert.equal(matches(positions.map(p => p === planet ? { ...p, sign: (p.sign + 1) % 12 } : p)), false);
    }
  });
}

import { readNadiBooks } from '../src/data/nadiReadings';
test('the two displayed book sections follow their own natal conditions and transit source', () => {
  const chart = [
    {name:'புதன்', sign:1}, {name:'சூரியன்', sign:1}, {name:'குரு', sign:7}
  ];
  const [core,bhrigu] = readNadiBooks(chart, undefined, ['கோச்சாரப் பலன்']);
  assert.ok(core.predictions.some(s => s.includes('தனிப்பட்ட நோக்கத்தையும்')));
  assert.ok(bhrigu.predictions.some(s => s.includes('முறையான கல்வி')));
  assert.ok(bhrigu.predictions.includes('கோச்சாரப் பலன்'));
  assert.ok(!core.predictions.includes('கோச்சாரப் பலன்'));
  const [moved] = readNadiBooks([chart[0], {...chart[1], sign:2}, chart[2]]);
  assert.ok(!moved.predictions.some(s => s.includes('தனிப்பட்ட நோக்கத்தையும்')));
  assert.deepEqual(readNadiBooks([]).map(b => b.predictions), [[],[]]);
});

test('partner readings preserve the source-specific anchor, aspect and chart context', () => {
  const read = (offset: number, adult?: 'ஆண்' | 'பெண்') => readNadiBooks([
    {name:'சுக்கிரன்',sign:11}, {name:'புதன்',sign:(11+offset)%12}
  ], adult)[0].predictions.join(' ');
  assert.match(read(6,'ஆண்'),/பேச்சுத்திறனால்/);
  assert.doesNotMatch(read(1,'ஆண்'),/பேச்சுத்திறனால்/);
  assert.doesNotMatch(read(6),/பேச்சுத்திறனால்/);
  assert.doesNotMatch(read(6,'பெண்'),/பேச்சுத்திறனால்/);
});

const chart494 = { 'சூரியன்': 11, 'செவ்வாய்': 11, 'குரு': 5 };
const engineering494 = 'மீனத்தில் சூரியனும் செவ்வாயும் இணைந்து கன்னியில் உள்ள குருவின் பார்வை பெறுவதால், நாடி மரபின்படி பொறியியல் நிறுவனத்தில் பணியும் அங்கீகாரமும் கிடைக்கலாம்.';
const fixtures494: [string, Partial<typeof chart494>, boolean][] = [
  ['BNN-494-BASE', {}, true],
  ['BNN-494-JUPITER-LEO', { 'குரு': 4 }, false],
  ['BNN-494-SUN-ARIES', { 'சூரியன்': 0 }, false],
  ['BNN-494-MARS-ARIES', { 'செவ்வாய்': 0 }, false]
];
for (const [id, change, expected] of fixtures494) {
  test(id, () => {
    const positions = Object.entries({ ...chart494, ...change }).map(([name, sign]) => ({ name, sign }));
    const bhrigu = readNadiBooks(positions).find(book => book.book === 'bnn');
    assert.ok(bhrigu);
    assert.equal(bhrigu.predictions.filter(text => text === engineering494).length, expected ? 1 : 0);
  });
}
