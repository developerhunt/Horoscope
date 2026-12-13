import { displayEvent, unavailable, horizon, methodLabel } from '../data/upagrahaTimes';
import type { Content, TableCell, TDocumentDefinitions } from 'pdfmake/interfaces';
import type { HoroscopeData, MarriageCompatibilityResult, ZodiacBox } from '../types';

const paper = '#FDF7E3';
const panel = '#FFFDF7';
const rule = '#AC9671';

function reportDocument(data: HoroscopeData | MarriageCompatibilityResult, fileName: string, includePrivate: boolean): TDocumentDefinitions {
  const content: Content[] = [];
  const links: Content[] = [];
  const styles = {
    h1: {fontSize: 19, bold: true, color: '#49321F'},
    h2: {fontSize: 13, bold: true, color: '#63451F'},
    h3: {fontSize: 11, bold: true},
    p: {fontSize: 9}
  };
  function add(style: keyof typeof styles, value: unknown) {
    if (!value) return;
    if (style === 'h1') {
      content.push({text:'௨',alignment:'center',bold:true,fontSize:21},
        {table:{widths:['*'],body:[[{text:String(value),style,alignment:'center',fillColor:'#F7EED5'}]]},layout:'report'},
        {stack:links, margin:[0,5,0,10],id:'contents'});
    } else {
      content.push({text: String(value), style, margin: [0, style === 'p' ? 1 : 6, 0, 3]});
    }
  }
  function section(title: string) {
    const id = 'section-' + links.length;
    links.push({text:title, linkToDestination:id, color:'#775019', decoration:'underline', margin:[0,1,0,1]});
    content.push({text:title, style:'h2', id, margin:[0,10,0,4]});
  }
  function table(headers: string[], rows: unknown[][]) {
    const body = [headers.map(text => ({text, bold:true, fillColor:'#EFE6CE'})),
      ...rows.map(row => row.map(value => ({text:String(value ?? ''), fillColor:panel})))];
    content.push({table:{headerRows:1, widths:headers.map(() => '*'), body}, layout:'report', fontSize:headers.length > 6 ? 7 : 9, margin:[0,2,0,6]});
  }
  function chart(title: string, boxes: ZodiacBox[]) {
    const cell = (sign: number): TableCell => {
      const box = boxes.find(b => b.id === sign);
      return {stack:[{text:box?.nameTamil ?? '', fontSize:8}, {text:box?.planets.join(' · ') ?? '',bold:true}],fillColor:panel,alignment:'center'};
    };
    const centre: TableCell = {text:title, colSpan:2, rowSpan:2, bold:true, alignment:'center', fillColor:'#EFE6CE', margin:[0,12,0,0]};
    content.push({unbreakable:true, stack:[
      {text:title, style:'h3', margin:[0,4,0,2]},
      {table:{widths:['*','*','*','*'],heights:32,body:[
        [cell(11),cell(0),cell(1),cell(2)], [cell(10),centre,{},cell(3)],
        [cell(9),{},{},cell(4)], [cell(8),cell(7),cell(6),cell(5)]
      ]},layout:'report'}
    ], margin:[0,2,0,6]});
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
    table(['விவரம்','மதிப்பு'], [
      [birth.genderLabel,birth.name], ['தகப்பனார்',birth.fatherName], ['தாயார்',birth.motherName],
      ['பிறந்த தேதி',birth.dob], ['பிறந்த நேரம்',birth.tob], ['பிறந்த இடம்',birth.pob],
      ['அட்ச / தீர்க்க ரேகை',birth.latLong], ['லக்னம்',birth.lagna], ['ராசி',birth.rasi],
      ['நட்சத்திரம்',birth.nakshatra], ['அயனாம்சம்',birth.ayanamsa], ['சூரிய உதயம்',birth.sunrise], ['திதி',birth.thithi]
    ].filter(([,value])=>value));
    for (const book of data.nadiBooks ?? []) {
      section(book.title);
      add('p', book.evidence);
      for (const prediction of book.predictions.length ? book.predictions : ['இந்த ஜாதகத்தில் பதிவுசெய்த சிறப்புப் பலன் விதிகள் பொருந்தவில்லை.']) add('p', prediction);
    }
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
        if (item.category === 'intimacy' && !includePrivate) continue;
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
    if (data.upagrahas?.length) {
      add('h3', horizon);
      table(['உபகிரகம்','ராசி','பாகை','முறை மற்றும் உள்ளூர் நேரம்'], data.upagrahas.map(p =>
        [p.nameTamil, p.signTamil, p.degreeFormatted, methodLabel(p.nameEnglish) + ' · ' + displayEvent(p.eventLocal)]));
    } else add('p', unavailable);
  }
  return {
    info:{title:fileName.replace(/\.pdf$/i,'')}, pageSize:'A4', pageMargins:[34,32,34,36],
    defaultStyle:{font:'Tamil',fontSize:9,color:'#30271E',lineHeight:1.18}, styles, content,
    background:(_, size) => ({canvas:[{type:'rect',x:0,y:0,w:size.width,h:size.height,color:paper},
      {type:'rect',x:15,y:15,w:size.width-30,h:size.height-30,lineWidth:0.7,lineColor:rule}]}),
    footer:(page,total) => ({text:'பொருளடக்கம்  ·  '+page+' / '+total,linkToDestination:'contents', fontSize:8, alignment:'center',color:'#655541'})
  };
}

export async function exportToPdf(data: HoroscopeData | MarriageCompatibilityResult, fileName: string, includePrivate = false): Promise<boolean> {
  try {
    const pdf = (await import('pdfmake/build/pdfmake')).default;
    pdf.addFonts({Tamil:{
      normal:new URL('../assets/fonts/Tamil-Regular.ttf',import.meta.url).href,
      bold:new URL('../assets/fonts/Tamil-Bold.ttf',import.meta.url).href
    }});
    pdf.addTableLayouts({report:{hLineWidth:()=>0.5,vLineWidth:()=>0.5,hLineColor:()=>rule,vLineColor:()=>rule}});
    await pdf.createPdf(reportDocument(data,fileName,includePrivate)).download(fileName);
    return true;
  } catch (error) {
    console.error('PDF generation failed',error);
    return false;
  }
}
