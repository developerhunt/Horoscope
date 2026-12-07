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

export function nadiReadings(positions: { name: string; sign: number }[]): string[] {
  const signs = new Map(positions.map(p => [p.name, p.sign]));
  return examples.filter(rule => Object.entries(rule.signs).every(([name, sign]) =>
    signs.get(name) === sign)).map(rule => rule.text);
}
