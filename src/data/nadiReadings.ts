// Sign indices start with Aries at zero. Preserve all premises of each worked example.
const examples = [
  { source: 'Core of Nadi Astrology, MY.7', signs: { 'புதன்': 5, 'குரு': 5 },
    text: 'கன்னியில் புதனும் குருவும் சேர்வதால் கற்றல், கற்பித்தல் மற்றும் வழிகாட்டுதலில் ஈடுபாடு அமையலாம்.' },
  { source: 'Bhrigu Nandi Nadi, chart 7, p.19', signs: { 'குரு': 10, 'சந்திரன்': 4 },
    text: 'கும்பத்தில் குருவும் சிம்மத்தில் சந்திரனும் எதிரெதிராக இருப்பதால் பிறருக்கு உதவும் மனப்பான்மை வெளிப்படலாம்.' },
  { source: 'Core of Nadi Astrology, MY.8', signs: { 'புதன்': 5, 'சனி': 5 },
    text: 'கன்னியில் புதனும் சனியும் சேர்வதால் அறிவுசார்ந்த பணி, வணிகக் கணக்கு ஆகியவற்றில் ஈடுபாடு அமையலாம்.' },
  { source: 'Core of Nadi Astrology, MY.12', signs: { 'புதன்': 8, 'குரு': 5 },
    text: 'தனுசில் புதனும் கன்னியில் குருவும் பரிவர்த்தனை பெறுவதால், கல்விக்காக வெளியூர் செல்வது அல்லது ஆசிரியர் வழிகாட்டுதல் பெறுவது சாத்தியம்.' },
  { source: 'Core of Nadi Astrology, MY.13', signs: { 'சனி': 5, 'புதன்': 10 },
    text: 'கன்னிச் சனியும் கும்பப் புதனும் பரிவர்த்தனை பெறுவதால் இடமாற்றம் அல்லது பயணம் தொழிலில் உதவலாம்.' },
  { source: 'Bhrigu Nandi Nadi, chart 1, pp.12–13', signs: { 'சனி': 6, 'புதன்': 6, 'செவ்வாய்': 0 },
    text: 'துலாமில் சனியுடன் புதன் சேர்ந்து மேஷச் செவ்வாயின் பார்வை பெறுவதால், பொறியியல் கல்வி அல்லது தொழில்நுட்பப் பயிற்சியில் ஈடுபாடு அமையலாம்.' },
  { source: 'Bhrigu Nandi Nadi, chart 2, p.14', signs: { 'புதன்': 10, 'குரு': 11, 'சூரியன்': 11, 'கேது': 11 },
    text: 'கும்பப் புதனுக்கு அடுத்த ராசியில் குரு, சூரியன், கேது இருப்பதால் சட்டம் மற்றும் பல்துறைப் படிப்பில் ஆர்வம் அமையலாம்.' },
  { source: 'Bhrigu Nandi Nadi, chart 2, p.14', signs: { 'சனி': 0, 'சுக்கிரன்': 1, 'செவ்வாய்': 1 },
    text: 'மேஷச் சனிக்கு இரண்டில் சுக்கிரனும் செவ்வாயும் சேர்வதால் வீடு அல்லது வாகனம் தொடர்பான வாய்ப்புகளை இந்த அமைப்பு சுட்டுகிறது.' }
];

export function nadiReadings(positions: { name: string; sign: number }[], adultFemaleChart = false): string[] {
  const signs = new Map(positions.map(p => [p.name, p.sign]));
  const exact = examples.filter(rule => Object.entries(rule.signs).every(([name, sign]) =>
    signs.get(name) === sign)).map(rule => rule.text);
  return [...exact, ...relativeReadings(signs), ...directionalReadings(signs), ...(adultFemaleChart ? partnerCareer(signs) : [])];
}

type RelativePlacement = [planet: string, countedFrom: string, house: number];
type RelativeRule = {
  pdfPage: number;
  source: 'core' | 'bnn';
  houses: RelativePlacement[];
  signs?: Record<string, number>;
  reading: string;
};

// The anchor matters: "second from Saturn" is directional even across Pisces.
const relativeRules: RelativeRule[] = [
  { source:'bnn', pdfPage:144, houses:[['புதன்','சனி',2]], reading:'வணிகம் சார்ந்த பணியில் வாழ்வாதாரம் அமையலாம்.' },
  { source:'bnn', pdfPage:193, houses:[['சூரியன்','சனி',5]], reading:'அரசு நிர்வாகத்தின் கீழ் செயல்படும் நிறுவனங்களில் பணி வாய்ப்பு அமையலாம்.' },
  { source:'bnn', pdfPage:203, houses:[['குரு','சனி',2],['செவ்வாய்','சனி',7]], reading:'சொந்தத் தொழிலில் முடிவுகளைத் தனியாக எடுக்கும் வாய்ப்பு அமையலாம்.' },
  { source:'bnn', pdfPage:203, houses:[['குரு','புதன்',7]], reading:'முறையான கல்வியிலும் அறிவை வளர்த்துக்கொள்வதிலும் ஆர்வம் அமையலாம்.' },
  { source:'bnn', pdfPage:336, houses:[['குரு','புதன்',2]], reading:'உயர்கல்வியைத் தொடரும் வாய்ப்பை இந்த அமைப்பு சுட்டுகிறது.' },
  { source:'bnn', pdfPage:141, houses:[['சூரியன்','சனி',2],['சுக்கிரன்','சனி',2],['புதன்','சனி',2]], reading:'அரசு நிதி நிர்வாகம் அல்லது கருவூலப் பணியில் ஈடுபாடு அமையலாம்.' },
  { source:'bnn', pdfPage:153, houses:[['குரு','சனி',12],['கேது','சனி',2]], reading:'சமய நூல்களைக் கற்கும் ஆர்வம் ஏற்படலாம்.' },
  { source:'bnn', pdfPage:63, houses:[['கேது','புதன்',1],['செவ்வாய்','புதன்',2],['சனி','புதன்',2]], reading:'கற்றலில் திறன் இருந்தாலும் படிப்பின் தொடர்ச்சியில் இடையூறுகள் வரலாம்.' },
  { source:'bnn', pdfPage:259, houses:[['கேது','புதன்',1],['செவ்வாய்','புதன்',2]], reading:'தேர்ந்தெடுத்த படிப்பைத் தொடர கூடுதல் முயற்சி தேவைப்படலாம்.' },
  { source:'bnn', pdfPage:138, houses:[['சூரியன்','சனி',7]], signs:{'சூரியன்':5}, reading:'அரசு சார்ந்த வணிக நிறுவனத்தில் பணி அமையலாம்.' },
  { source:'bnn', pdfPage:293, houses:[['சந்திரன்','புதன்',2],['செவ்வாய்','புதன்',3]], signs:{'புதன்':9}, reading:'படிப்பின் நடுவில் இடைவெளி அல்லது பாதை மாற்றம் ஏற்படலாம்.' },
  { source:'bnn', pdfPage:189, houses:[['புதன்','குரு',5],['சுக்கிரன்','குரு',5]], signs:{'சூரியன்':4,'புதன்':5,'சுக்கிரன்':5,'ராகு':5}, reading:'தந்தையின் பணியில் எழுத்து அல்லது கல்வி நிறுவனத் தொடர்பு அமையலாம்.' },
  { source:'bnn', pdfPage:273, houses:[['செவ்வாய்','புதன்',1]], reading:'கல்வியில் இடைவெளி ஏற்பட்டாலும் மீண்டும் தொடர்வதில் கவனம் தேவைப்படலாம்.' },
  { source:'bnn', pdfPage:184, houses:[['சூரியன்','புதன்',1]], reading:'கற்றதை விரைவில் புரிந்துகொள்ளும் திறன் வெளிப்படலாம்.' },
  { source:'core', pdfPage:282, houses:[['சூரியன்','சனி',1],['கேது','சனி',1],['குரு','சனி',9]], reading:'அரசு அல்லது நீதிமன்றம் சார்ந்த பணியில் நாட்டம் அமையலாம்.' },
  { source:'core', pdfPage:324, houses:[['குரு','புதன்',1]], reading:'ஒரு பட்டத்துக்குப் பிறகும் மேற்கொண்டு படிக்கும் ஆர்வம் இருக்கலாம்.' },
  { source:'core', pdfPage:356, houses:[['குரு','புதன்',5]], signs:{'புதன்':2}, reading:'அறிவைப் பகிர்வது, கற்பிப்பது ஆகியவற்றில் திறன் வெளிப்படலாம்.' },
];

function relativeReadings(signs: Map<string, number>): string[] {
  const result: string[] = [];
  for (const rule of relativeRules) {
    if (!Object.entries(rule.signs ?? {}).every(([name, sign]) => signs.get(name) === sign)) continue;
    const matches = rule.houses.every(([planet, anchor, house]) => {
      const sign = signs.get(planet);
      const origin = signs.get(anchor);
      return sign !== undefined && origin !== undefined && (sign - origin + 12) % 12 + 1 === house;
    });
    if (matches) {
      const evidence = rule.houses.map(([planet, anchor, house]) => `${anchor} கிரகத்திலிருந்து ${house}ஆம் இடத்தில் ${planet}`);
      result.push(`${evidence.join(' · ')}. ${rule.reading}`);
    }
  }
  return result;
}

// Core, PDF pp.8–10: Aries/Leo/Sagittarius share east; the other triplicities
// follow south, west, north. These examples concern directional association.
function directionalReadings(signs: Map<string, number>) {
  const readings: string[] = [];
  const directions = ['கிழக்கு', 'தெற்கு', 'மேற்கு', 'வடக்கு'];
  function group(names: string[]) {
    const first = signs.get(names[0]);
    if (first === undefined) return;
    const direction = first % 4;
    if (names.every(name => (signs.get(name) ?? NaN) % 4 === direction)) return direction;
  }
  const guidance = group(['சனி', 'குரு', 'சூரியன்']);
  if (guidance !== undefined) {
    readings.push(`சனி, குரு, சூரியன் மூவரும் ${directions[guidance]} திசை ராசிகளில் உள்ளனர். பணியில் வழிகாட்டும் பொறுப்பும் அங்கீகாரமும் கிடைக்க வாய்ப்புள்ளது.`);
  }
  const writing = group(['புதன்', 'கேது', 'சுக்கிரன்']);
  if (writing !== undefined) {
    readings.push(`புதன், கேது, சுக்கிரன் ${directions[writing]} திசையில் இணைவதால் படைப்பிலக்கியத்தில் ஈடுபாடு வளரலாம்.`);
  }
  return readings;
}

// Core, PDF p.211: the two-planet partner-career examples explicitly allow
// the second, fifth and ninth signs as well as conjunction with Mars.
function partnerCareer(signs: Map<string, number>): string[] {
  const mars = signs.get('செவ்வாய்');
  if (mars === undefined) return [];
  const fields: Record<string, string> = {
    'சூரியன்': 'அரசு சார்ந்த பணி',
    'சந்திரன்': 'பயணம், ஆடை அல்லது கலை சார்ந்த தொழில்',
    'புதன்': 'பேச்சுத்திறன் பயன்படும் வணிகத் தொழில்',
    'ராகு': 'ஒளிப்படம் அல்லது இயந்திரங்கள் சார்ந்த பணி'
  };
  const readings: string[] = [];
  for (const [name, field] of Object.entries(fields)) {
    const sign = signs.get(name);
    if (sign === undefined) continue;
    const house = (sign - mars + 12) % 12 + 1;
    if ([1, 2, 5, 9].includes(house))
      readings.push(`துணையின் தொழில் குறித்த நாடி வாசிப்பு: செவ்வாயிலிருந்து ${house}ஆம் இடத்தில் ${name} இருப்பதால் ${field} ஒரு சாத்தியம்.`);
  }
  return readings;
}
