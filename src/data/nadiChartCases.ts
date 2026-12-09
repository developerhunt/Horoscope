// Pages refer to physical pages in the supplied PDF editions.
export type ChartPlanet = { name: string; sign: number; rawLon?: number; isRetrograde?: boolean };
type Book = 'core' | 'bnn';
type Rule = {
  book: Book;
  page: number;
  signs?: [string, number][];
  houses?: [string, string, number][];
  // Absolute quarter indices begin at zero for Ashwini pada 1.
  quarters?: [string, number, number][];
  retro?: string;
  waxing?: boolean;
  behind?: [string, string];
  adultChart?: 'ஆண்' | 'பெண்';
  reading: string;
};
const sun = 'சூரியன்', moon = 'சந்திரன்', mars = 'செவ்வாய்', mercury = 'புதன்';
const jupiter = 'குரு', venus = 'சுக்கிரன்', saturn = 'சனி', rahu = 'ராகு', ketu = 'கேது';
const signs = ['மேஷம்','ரிஷபம்','மிதுனம்','கடகம்','சிம்மம்','கன்னி','துலாம்','விருச்சிகம்','தனுசு','மகரம்','கும்பம்','மீனம்'];

export const chartCases: readonly Rule[] = [
  {book:'bnn',page:351,quarters:[[sun,0,0],[venus,0,0],[mercury,4,4]],reading:'முன்னேற்றத்திற்கான முயற்சிகளில் தடைகள் வரலாம்.'},
  {book:'bnn',page:351,quarters:[[venus,0,0],[sun,2,2],[mercury,6,6]],behind:[venus,sun],reading:'முயற்சிக்கேற்ற பலன் கிடைப்பதில் தாமதம் ஏற்படலாம்.'},
  {book:'bnn',page:351,quarters:[[venus,0,0],[sun,7,7],[mercury,8,11]],reading:'முயற்சிகளில் மிதமான முன்னேற்றம் அமையலாம்.'},
  {book:'bnn',page:352,quarters:[[venus,0,0],[mercury,3,3],[sun,4,4]],reading:'முயற்சிகளுக்குச் சாதகமான பலன் கிடைக்கலாம்.'},
  {book:'bnn',page:36,houses:[[ketu,jupiter,2]],reading:'பிறந்த இடத்துக்கு அருகில் வழிபாட்டுத் தலம் அமைந்திருக்கும் வாய்ப்பைக் குறிக்கிறது.'},
  {book:'bnn',page:37,houses:[[venus,ketu,2],[venus,jupiter,2]],adultChart:'ஆண்',reading:'வாழ்க்கைத்துணை வழியாகப் பொருளாதார ஆதரவு கிடைக்கலாம்.'},
  {book:'bnn',page:45,signs:[[mercury,6],[venus,6]],reading:'புதிய விஷயங்களை விரைவாகப் புரிந்துகொள்ளும் திறன் வெளிப்படலாம்.'},
  {book:'bnn',page:62,houses:[[mercury,sun,2]],reading:'தந்தைக்குச் சில்லறை வணிகத்தில் ஈடுபாடு அமையலாம்.'},
  {book:'bnn',page:64,houses:[[venus,sun,2]],reading:'தந்தைக்கு அவரது துணை வழியே சொத்து கிடைக்கும் வாய்ப்பு இருக்கலாம்.'},
  {book:'bnn',page:92,houses:[[venus,ketu,1]],reading:'மந்திர மரபுகளைக் கற்பதில் அல்லது மருந்துப் பொருட்கள் சார்ந்த வேலையில் ஈடுபாடு இருக்கலாம்.'},
  {book:'bnn',page:114,houses:[[mercury,saturn,1],[venus,saturn,1]],reading:'ஆடம்பரப் பொருட்களை விற்பனை செய்வதில் வருமான வாய்ப்பு அமையலாம்.'},
  {book:'bnn',page:131,signs:[[saturn,10],[ketu,2],[mars,5]],reading:'தனியார் நிறுவனத்தில் மற்றொருவரின் கீழ் பணிப் பொறுப்பு அமையலாம்.'},
  {book:'bnn',page:151,signs:[[rahu,6]],reading:'நீண்ட பயணங்களிலும் பல திறன்களைக் கற்றுக்கொள்வதிலும் வாய்ப்பு அமையலாம்.'},
  {book:'bnn',page:186,signs:[[rahu,5]],reading:'சொந்த வாகன வசதி ஏற்படலாம்.'},
  {book:'bnn',page:187,houses:[[venus,jupiter,4]],reading:'நிதி சார்ந்த தொழிலுடன் தொடர்பு ஏற்படலாம்.'},
  {book:'bnn',page:242,houses:[[mercury,saturn,1]],reading:'வணிக நடவடிக்கைகளில் ஈடுபாடு அமையலாம்.'},
  {book:'bnn',page:287,adultChart:'பெண்',houses:[[mercury,mars,2],[ketu,mars,2]],reading:'துணைக்கு இயந்திரத் துறையில் பயணத்துடன் கூடிய பணி அமையலாம்.'},
  {book:'bnn',page:332,signs:[[sun,4],[mercury,4],[venus,4],[jupiter,8]],reading:'உங்களது முயற்சிகளில் நல்ல வாய்ப்புகள் ஒன்றுசேரலாம்.'},
  {book:'bnn',page:352,signs:[[saturn,7],[mars,1]],houses:[[ketu,saturn,2],[moon,saturn,3]],reading:'வேதப் படிப்பு அல்லது கோயில் வழிபாடு சார்ந்த பணியில் ஈடுபாடு இருக்கலாம்.'},
  {book:'bnn',page:353,signs:[[venus,0],[mercury,0]],reading:'வாசிப்பிலும் இனிமையாகப் பேசுவதிலும் திறன் அமையலாம்.'},
  {book:'core',page:43,signs:[[sun,6],[venus,4],[jupiter,4]],reading:'தந்தைக்கு ஆன்மிக விஷயங்களில் நாட்டம் இருக்கலாம்.'},
  {book:'core',page:45,signs:[[sun,6],[jupiter,6],[mars,6]],reading:'சூரியனின் நீச நிலைக்கு குரு, செவ்வாய் சேர்க்கை ஆதரவாக அமையலாம்.'},
  {book:'core',page:54,signs:[[moon,1],[jupiter,5]],waxing:true,reading:'தாயின் நற்செயல்கள் வழியே குடும்பத்துக்கு மதிப்பும் ஆதரவும் கிடைக்கலாம்.'},
  {book:'core',page:90,signs:[[mercury,11],[saturn,10],[rahu,10]],retro:mercury,reading:'வக்ர புதனுக்கு முந்தைய ராசியின் ஆதரவு இருப்பதால் வணிக முயற்சியில் முன்னேற்றம் அமையலாம்.'},
  {book:'core',page:130,houses:[[moon,saturn,1]],reading:'பயணம் அல்லது இடமாற்றத்துடன் கூடிய பணி அமையலாம்.'},
  {book:'core',page:130,houses:[[mars,saturn,1]],reading:'இயந்திரம் அல்லது தொழில்நுட்பம் சார்ந்த பணியில் ஈடுபாடு அமையலாம்.'},
  {book:'core',page:130,houses:[[mercury,saturn,1]],reading:'கணக்கீடு மற்றும் வணிக அறிவைப் பயன்படுத்தும் பணி அமையலாம்.'},
  {book:'core',page:130,houses:[[jupiter,saturn,1]],reading:'கற்பித்தல் அல்லது வழிகாட்டும் பணியில் ஈடுபாடு இருக்கலாம்.'},
  {book:'core',page:130,houses:[[venus,saturn,1]],reading:'பணம் மற்றும் வசதிகளுடன் தொடர்புடைய பணி அமையலாம்.'},
  {book:'core',page:130,houses:[[rahu,saturn,1]],reading:'முன்னோர் வழிபாட்டு நிகழ்வுகளில் பொறுப்பு ஏற்படலாம்.'},
  {book:'core',page:130,houses:[[ketu,saturn,1]],reading:'ஆன்மிகப் பணிகளிலும் துறவு நெறியிலும் ஈடுபாடு வரலாம்.'},
  {book:'core',page:131,signs:[[saturn,6],[jupiter,6],[venus,0]],retro:saturn,reading:'நிர்வாகப் பொறுப்பும் அதன்வழி வருமான முன்னேற்றமும் கிடைக்கலாம்.'},
  {book:'core',page:132,signs:[[saturn,6],[venus,9],[moon,9],[mars,9],[rahu,9]],reading:'போக்குவரத்து, வாகனம் அல்லது உலோக இயந்திரங்கள் சார்ந்த தொழிலில் வாய்ப்பு அமையலாம்.'},
  {book:'core',page:133,signs:[[saturn,6],[venus,6],[rahu,6]],reading:'ஒளிப்படம் அல்லது கணினி சார்ந்த தொழிலில் ஈடுபாடு வரலாம்.'},
  {book:'core',page:150,signs:[[saturn,0],[mars,11],[ketu,11]],retro:saturn,reading:'பணியில் தடைகளால் சுயமாகச் செயல்படும் வேலையை நாடலாம்.'}
];

export function chartCaseReadings(positions: ChartPlanet[], book: Book, adultChart?: Rule['adultChart']): string[] {
  const planets = new Map(positions.map(p => [p.name,p]));
  const longitude = (name: string) => {
    const p = planets.get(name);
    const lon = p?.rawLon;
    return lon !== undefined && lon >= 0 && lon < 360 && Math.floor(lon / 30) === p?.sign ? lon : NaN;
  };
  const output: string[] = [];
  for (const rule of chartCases) {
    if (rule.book !== book || (rule.adultChart && adultChart !== rule.adultChart)) continue;
    const evidence: string[] = [];
    if (rule.signs && !rule.signs.every(([name, sign]) => planets.get(name)?.sign === sign)) continue;
    for (const [name,sign] of rule.signs ?? []) evidence.push(signs[sign] + ' ராசியில் ' + name);
    if (rule.houses && !rule.houses.every(([name,anchor,house]) => {
      const a = planets.get(anchor), b = planets.get(name);
      return a && b && (b.sign-a.sign+12)%12+1 === house;
    })) continue;
    for (const [name,anchor,house] of rule.houses ?? []) evidence.push(anchor+' கிரகத்திலிருந்து '+house+'ஆம் இடத்தில் '+name);
    if (rule.retro) {
      if (planets.get(rule.retro)?.isRetrograde !== true) continue;
      evidence.push(rule.retro+' வக்ரம்');
    }
    if (rule.waxing) {
      const phase = (longitude(moon)-longitude(sun)+360)%360;
      if (!(phase > 0 && phase < 180)) continue;
      evidence.push('வளர்பிறை');
    }
    if (rule.behind && !(longitude(rule.behind[0]) < longitude(rule.behind[1]))) continue;
    if (rule.quarters && !rule.quarters.every(([name,first,last]) => {
      const quarter = Math.floor(longitude(name)*3/10);
      if (!(quarter >= first && quarter <= last)) return false;
      const star = ['அசுவினி','பரணி','கார்த்திகை'][Math.floor(quarter/4)];
      evidence.push(name+' '+star+' '+(quarter%4+1)+'ஆம் பாதம்');
      return true;
    })) continue;
    output.push(evidence.join(' · ')+'. '+rule.reading);
  }
  return output;
}
