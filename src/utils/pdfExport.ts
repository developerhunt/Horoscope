import type { HoroscopeData, MarriageCompatibilityResult, ZodiacBox } from '../types';

// Build a separate, text-based document. The browser shapes Tamil and paginates
// flowing text, repeated table headings and internal links for Save as PDF.
export function exportToPdf(data: HoroscopeData | MarriageCompatibilityResult, fileName: string): boolean {
  const preview = window.open('', '_blank');
  if (!preview) return false;
  preview.opener = null;
  const doc = preview.document;
  doc.documentElement.lang = 'ta';
  doc.title = fileName.replace(/\.pdf$/i, '');
  const style = doc.createElement('style');
  style.textContent = `
    @page {size:A4;margin:15mm}
    * {box-sizing:border-box} body {max-width:182mm;margin:1rem auto;padding:0 4mm;color:#25201b;font:11pt/1.65 "Noto Sans Tamil",Latha,sans-serif}
    h1 {font-size:20pt} h2 {color:#623d23;font-size:15pt;border-bottom:1px solid #ad957d}
    h3,caption {font-size:12pt} h1,h2,h3,caption {break-after:avoid} p {margin:.4em 0;orphans:3;widows:3}
    table {width:100%;border-collapse:collapse;margin:3mm 0 6mm} caption {font-weight:bold;text-align:left}
    th,td {border:1px solid #bcae9f;padding:1.8mm;text-align:left;overflow-wrap:anywhere} thead {display:table-header-group}
    tr,.chart {break-inside:avoid} .chart {max-width:135mm}.chart td {width:25%;height:15mm;text-align:center}.chart small {display:block}
    nav a {display:inline-block;margin-right:1em} button {padding:.6em 1em} @media print {body {margin:0;padding:0;max-width:none} button,.private-choice {display:none}}
  `;
  doc.head.append(style);
  function add(tag: string, value: unknown, parent: HTMLElement = doc.body) {
    const node = doc.createElement(tag);
    node.textContent = String(value ?? '');
    parent.append(node);
    return node;
  }
  const print = add('button', 'அச்சிடு / Save as PDF');
  print.onclick = () => preview.print();
  const nav = add('nav', '');
  let index = 0;
  function section(title: string) {
    const heading = add('h2', title);
    heading.id = 'section-' + ++index;
    const link = add('a', title, nav);
    link.setAttribute('href', '#' + heading.id);
  }
  function table(headers: string[], rows: unknown[][]) {
    const grid = add('table', '');
    const head = add('tr', '', add('thead', '', grid));
    headers.forEach(label => add('th', label, head));
    const body = add('tbody', '', grid);
    for (const values of rows) {
      const row = add('tr', '', body);
      values.forEach(value => add('td', value, row));
    }
  }
  function chart(title: string, boxes: ZodiacBox[]) {
    const grid = add('table', '');
    grid.className = 'chart';
    add('caption', title, grid);
    for (const ids of [[11,0,1,2],[10,-1,3],[9,4],[8,7,6,5]]) {
      const row = add('tr', '', grid);
      for (const id of ids) {
        const cell = add('td', '', row) as HTMLTableCellElement;
        if (id === -1) {
          cell.colSpan = 2; cell.rowSpan = 2; cell.textContent = title;
        } else {
          const box = boxes.find(b => b.id === id);
          if (box) {
            add('small', box.nameTamil, cell);
            add('strong', box.planets.join(' · '), cell);
          }
        }
      }
    }
  }
  if ('poruthams' in data) {
    add('h1', data.boy.name + ' & ' + data.girl.name);
    section('திருமணப் பொருத்தம்');
    for (const person of [data.boy, data.girl]) {
      const birth = person.chartData?.basicDetails;
      add('h3', person.name);
      if (birth) add('p', [birth.dob, birth.tob, birth.pob].join(' · '));
      add('p', [person.rasi, person.nakshatra, person.pada + ' பாதம்'].join(' · '));
      if (person.chartData) chart(person.name + ' · இராசி', person.chartData.rasiChart);
    }
    add('p', data.summaryTamil);
    table(['பொருத்தம்','முடிவு','விளக்கம்'], data.poruthams.map(p => [p.nameTamil,p.resultTamil,p.explanation]));
    section('இரு ஜாதக ஆய்வு');
    for (const line of [data.kujaDosha.balanceVerdict,data.rahuKetuDosha.balanceVerdict,data.papaSamyam.verdictDescription,
      data.dasaSandhi.details,data.sameDasaRunning.details,...data.recommendationsTamil]) add('p', line);
    for (const alert of data.dasaSandhi.alerts) add('p', alert.description);
  } else {
    const birth = data.basicDetails;
    add('h1', birth.name + ' · ஜாதகம்');
    section('பிறப்பு விவரங்கள்');
    add('p', [birth.dob, birth.tob, birth.pob, birth.latLong].join(' · '));
    add('p', [birth.lagna, birth.rasi, birth.nakshatra, birth.ayanamsa].join(' · '));
    add('p', [birth.sunrise && 'சூரிய உதயம் ' + birth.sunrise, birth.thithi].filter(Boolean).join(' · '));
    section('கிரக நிலைகள்');
    table(['கிரகம்','ராசி','பாகை','நட்சத்திரம்','பாதம்'], data.planetaryDegrees.map(p => [p.planet,p.rasi,p.degree,p.star,p.pada]));
    section('வர்க்க சக்கரங்கள்');
    const charts = Object.values(data.divisionalCharts ?? {}).sort((a,b) => a.division - b.division);
    for (const item of charts) chart(item.code + ' · ' + item.nameTamil, item.boxes);
    if (!charts.length) { chart('இராசி', data.rasiChart); chart('நவாம்சம்',data.navamsamChart); }
    section('ஜாதகப் பலன்கள்');
    for (const text of data.specialPredictions ?? []) add('p',text);
    const periods = [
      ['நடப்பு தசைப் பலன்கள்', data.dsPredictions],
      ['நடப்பு புத்திப் பலன்கள்', data.subLagnaPredictions]
    ] as const;
    for (const [heading, predictions] of periods) {
      if (!predictions || !Object.keys(predictions).length) continue;
      section(heading);
      for (const item of Object.values(predictions)) {
        if (item.category === 'intimacy') {
          const choice = add('label', '');
          choice.className = 'private-choice';
          const toggle = doc.createElement('input');
          toggle.type = 'checkbox';
          choice.append(toggle, ' அந்தரங்கப் பகுதியை இந்த அறிக்கையில் சேர்க்கவும்');
          const personal = add('section', '');
          personal.hidden = true;
          add('h3', item.title, personal);
          for (const line of [item.summary, ...item.signals, item.reasoning]) add('p', line, personal);
          toggle.onchange = () => { personal.hidden = !toggle.checked; };
          continue;
        }
        add('h3',item.title);
        for (const line of [item.summary,...item.signals,...item.obstructions,item.timing.window,item.reasoning]) {
          if (line) add('p',line);
        }
      }
    }
    section('தசா புத்தி');
    add('p',data.footerInfo.janmaDasaIruppu);
    for (const period of data.dasaTimelines) {
      add('h3',period.dasaLord + ' · ' + period.startDate + ' – ' + period.endDate);
      table(['புத்தி','தொடக்கம்','முடிவு'], (period.bhuktis ?? []).map(b => [b.bhuktiLord,b.startDate,b.endDate]));
    }
    section('கிரக பலம்');
    if (data.shadbala) {
      table(['கிரகம்','ஸ்தான','திக்','கால','சேஷ்ட','நைசர்கிக','திருக்'], data.shadbala.planets.map(p =>
        [p.planet,p.sthanaBala,p.digBala,p.kaalaBala,p.chestaBala,p.naisargikaBala,p.drikBala]));
      table(['கிரகம்','ரூப பலம்','தேவையான பலம்'], data.shadbala.planets.map(p => [p.planet,p.totalRupas,p.requiredRupas]));
    }
    if (data.ashtakavarga) {
      const entries = Object.entries(data.ashtakavarga.bhinnaAshtakavarga);
      table(['ராசி', ...entries.map(([planet]) => planet), 'மொத்தம்'],
        data.ashtakavarga.sarvashtakavarga.map((total, sign) =>
          [data.rasiChart.find(box => box.id === sign)?.nameTamil, ...entries.map(([,values]) => values[sign]), total]));
    }
    if (data.jaiminiKarakas) table(['காரகம்','கிரகம்','பாகை'],data.jaiminiKarakas.map(k=>[k.karakaNameTamil,k.planetTamil,k.degreeFormatted]));
    if (data.upagrahas) table(['உபகிரகம்','ராசி','பாகை'],data.upagrahas.map(p=>[p.nameTamil,p.signTamil,p.degreeFormatted]));
  }
  return true;
}
