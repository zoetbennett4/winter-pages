export const START = '2026-12-17';
export const DEADLINE = '2026-12-31';
export const BOOKS = {
  ringe: { name: 'Ringe', full: 'The Linguistic Roots of Ancient Greek', initial: 102.5, first: 99, end: 343, minutesPerPage: 5 },
  saussure: { name: 'Saussure', full: 'Cours de linguistique générale', initial: 101, first: 1, end: 281, minutesPerPage: 5.8 },
};
export const SECTIONS = [
  ['3.2.3',99,'Laryngeals after high vowels and syllabic sonorants'],
  ['3.2.4',106,'Other laryngeals'],['3.3',112,'Nasals'],['3.4',116,'Obstruents'],
  ['3.5',131,'Proto-Greek h and aspiration'],['3.6',153,'The development of y'],
  ['3.7',167,'Dental clusters'],['3.8',169,'Accent'],['3.9',170,'Relative chronology'],
  ['4.1',173,'Introduction and verb inflection'],
  ['4.2.1(i)',174,'Athematic presents'],['4.2.1(ii)',177,'Nasal-affixed presents'],
  ['4.2.1(iii)',183,'Affixed thematic presents'],['4.2.1(iv)',186,'Unaffixed thematic presents'],
  ['4.2.1(v)',189,'Presents in -ye/o-'],
  ['4.2.2(i)',201,'Root aorists'],['4.2.2(ii)',204,'Thematic aorists'],
  ['4.2.2(iii)',211,'Sigmatic aorists'],['4.2.2(iv)',215,'Aorists in -ē-'],
  ['4.2.3',216,'Perfect stems'],['4.2.4',223,'Future stems'],
  ['4.2.5',225,'Mood suffixes and augment'],['4.2.6',227,'Personal endings'],
  ['4.2.7–8',232,'Nonfinite forms and verbal accent'],
  ['4.3.1',233,'Cases'],['4.3.2',234,'Nominal accent and ablaut'],
  ['4.3.3',239,'Noun stems'],['4.3.4',250,'Adjective stems'],
  ['4.3.5',254,'Nominal endings'],['4.3.6',257,'Pronouns'],['4.3.7',260,'Numerals'],
  ['5.1',262,'Introduction to the dialects'],['5.2',264,'Aiolic'],['5.3',271,'South Greek'],
  ['5.4',281,'Shared early innovations'],['6',300,'Attic-Ionic dialects'],
  ['7.1–7.2.1',312,'Introduction and ns-clusters'],['7.2.2',316,'Loss of w'],
  ['7.2.3',318,'Intervocalic h and j; contractions'],['7.2.4',319,'Long mid vowels'],
  ['7.2.5',323,'Outcomes of palatalization'],['7.2.6',324,'Psilosis'],
  ['7.3.1',324.2,'Third-person plural imperatives'],['7.3.2',326,'Subjunctives and optatives'],
  ['7.3.3',327,'Perfect stems'],['8',328,'Syntax'],['9',336,'Lexicon'],
].map(([id,start,title],i,a)=>({id,start,end:a[i+1]?.[1]??343,title}));
// Sections which share a printed page are separated by a small planning weight.
// The section selector is the authoritative bookmark; page-only entries are approximate there.
const CANDIDATES = [...new Set(SECTIONS.flatMap(s=>[0,.25,.5,.75,1].map(q=>s.start+(s.end-s.start)*q)))].sort((a,b)=>a-b);
export const ORIGINAL = [
  [17,112,114,'Finish 3.2.3; read 3.2.4'],[18,131,127,'3.3–3.4'],
  [19,153,140,'3.5'],[20,173,153,'3.6–3.9'],
  [21,189,166,'4.1 through 4.2.1(iv)'],[22,201,179,'4.2.1(v)'],
  [23,216,192,'4.2.2'],[24,225,198,'4.2.3–4.2.4'],[25,225,204,'Rest / catch-up'],
  [26,239,217,'4.2.5–4.3.2'],[27,262,230,'4.3.3–4.3.7'],
  [28,281,243,'5.1–5.3'],[29,300,256,'5.4'],
  [30,319,269,'Chapter 6; 7.1–7.2.3'],[31,343,281,'Finish Chapter 7; Chapters 8–9'],
].map(([d,ringe,saussure,label])=>({date:`2026-12-${d}`,ringe,saussure,label}));

export function localDate(now = new Date()) {
  return `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
}
export function plusDays(date, count=1) {
  const d = new Date(`${date}T12:00:00Z`); d.setUTCDate(d.getUTCDate()+count); return d.toISOString().slice(0,10);
}
export function validDate(s) {
  return typeof s==='string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T12:00:00Z`)) && new Date(`${s}T12:00:00Z`).toISOString().slice(0,10)===s;
}
export function dateRange(from,to) {
  if(!validDate(from)||!validDate(to)||from>to)return [];
  const out=[];for(let d=from;d<=to&&out.length<367;d=plusDays(d))out.push(d);return out;
}
export function createState() {
  return {schema:1,config:{start:START,deadline:DEADLINE,mode:'spread',lightDays:true,daysOff:[],ukrainianMinutes:15,budgetMinutes:210},events:[],goals:{}};
}
export function position(state, book) {
  return state.events.filter(e=>e.book===book&&Number.isFinite(e.cursor)).at(-1)?.cursor ?? BOOKS[book].initial;
}
export function dayEvent(state,book,date) {return state.events.filter(e=>e.book===book&&e.date===date).at(-1);}
export function weight(book,date,config) {
  if(config.daysOff.includes(date))return 0;
  if(config.lightDays&&date.slice(5)==='12-25')return book==='ringe'?0:.46;
  if(config.lightDays&&date.slice(5)==='12-24')return book==='ringe'?.45:.46;
  if(book==='ringe'&&date===config.start)return .6;
  return 1;
}
function snap(book,value,minimum) {
  if(book!=='ringe')return Math.max(minimum,Math.min(BOOKS[book].end,Math.round(value)));
  let nearest=BOOKS.ringe.end,distance=Infinity;
  for(const p of CANDIDATES){if(p<minimum-1e-8)continue;const d=Math.abs(p-value);if(d<distance){nearest=p;distance=d;}}
  return Math.max(minimum,Math.min(BOOKS.ringe.end,nearest));
}
export function allocateSpread(book,cursor,dates,config) {
  const end=BOOKS[book].end, weights=dates.map(d=>weight(book,d,config));
  const sum=weights.reduce((a,b)=>a+b,0), last=weights.findLastIndex(w=>w>0);
  let cumulative=0,from=cursor;
  return dates.map((date,i)=>{
    cumulative+=weights[i];
    let to=from;
    if(weights[i]>0&&sum>0)to=i===last?end:snap(book,cursor+(end-cursor)*cumulative/sum,from);
    const result={date,from,to,rest:weights[i]===0||to<=from+1e-8};from=to;return result;
  });
}
function baseline(book,config) {
  if(config.start===START&&config.deadline===DEADLINE)return new Map(ORIGINAL.map(r=>[r.date,r[book]]));
  return new Map(allocateSpread(book,BOOKS[book].initial,dateRange(config.start,config.deadline),config).map(r=>[r.date,r.to]));
}
export function allocateCarry(book,cursor,dates,config) {
  const original=baseline(book,config), last=dates.findLastIndex(d=>weight(book,d,config)>0);
  let from=cursor;
  return dates.map((date,i)=>{
    const to=weight(book,date,config)>0?Math.max(from,i===last?BOOKS[book].end:(original.get(date)??from)):from;
    const r={date,from,to,rest:to<=from+1e-8};from=to;return r;
  });
}
function allocation(state,book,cursor,dates){return state.config.mode==='carry'?allocateCarry(book,cursor,dates,state.config):allocateSpread(book,cursor,dates,state.config);}
function pristine(state,date,book) {
  return date===START&&!state.events.some(e=>e.book===book)&&state.config.start===START&&state.config.deadline===DEADLINE&&state.config.lightDays&&state.config.daysOff.length===0;
}
export function ensureGoals(state,date) {
  if(date<state.config.start||date>state.config.deadline)return;
  state.goals[date]??={};
  for(const book of Object.keys(BOOKS)){
    if(state.goals[date][book])continue;
    const from=position(state,book), seeded=pristine(state,date,book)?ORIGINAL.find(d=>d.date===date):null;
    const assigned=seeded?seeded[book]:allocation(state,book,from,dateRange(date,state.config.deadline))[0]?.to??from;
    state.goals[date][book]={from,to:Math.max(from,assigned)};
  }
}
export function getPlan(state,today) {
  const first=today<state.config.start?state.config.start:today;
  const dates=dateRange(first,state.config.deadline);
  if(!dates.length)return [];
  ensureGoals(state,first);
  const result=dates.map(date=>({date,light:state.config.lightDays&&['12-24','12-25'].includes(date.slice(5)),dayOff:state.config.daysOff.includes(date)}));
  for(const book of Object.keys(BOOKS)){
    const cursor=position(state,book), goal=state.goals[first][book];
    const event=dayEvent(state,book,first), closed=!!event?.closed;
    const rest=weight(book,first,state.config)===0||goal.to<=goal.from+1e-8||cursor>=BOOKS[book].end;
    const done=closed||(!rest&&cursor>=goal.to-1e-8);
    result[0][book]={...goal,cursor,closed,done,rest,progress:Math.max(0,cursor-goal.from)};
    const futureStart=closed||done||rest?cursor:Math.max(cursor,goal.to);
    let future;
    if(pristine(state,first,book)){
      let from=goal.to;future=dates.slice(1).map(date=>{const row=ORIGINAL.find(d=>d.date===date);const to=row?.[book]??from;const r={date,from,to,rest:to<=from+1e-8};from=to;return r;});
    }else future=allocation(state,book,futureStart,dates.slice(1));
    future.forEach((r,i)=>{result[i+1][book]={...r,done:false,closed:false,cursor};});
  }
  for(const row of result){
    const e=dayEvent(state,'ukrainian',row.date);
    row.ukrainian={minutes:e?.minutes??0,location:e?.location??latestUkrainianLocation(state),done:!!e?.closed||(e?.minutes??0)>=state.config.ukrainianMinutes};
  }
  return result;
}
export function latestUkrainianLocation(state) {return state.events.filter(e=>e.book==='ukrainian'&&e.location).at(-1)?.location??'A0.1';}
export function sectionAt(cursor) {
  if(cursor>=343)return {id:'finished',start:343,end:343,title:'Book finished',fraction:1};
  const s=SECTIONS.find(s=>cursor>=s.start-1e-8&&cursor<s.end-1e-8)??SECTIONS[0];
  return {...s,fraction:Math.max(0,Math.min(1,(cursor-s.start)/(s.end-s.start)))};
}
export function bookmarkLabel(book,cursor) {
  if(cursor>=BOOKS[book].end-1e-8)return 'Book finished';
  if(book==='saussure')return cursor<=1?'At the beginning':`Through page ${Math.max(0,Math.round(cursor)-1)}`;
  const s=sectionAt(cursor), f=s.fraction;
  if(f<.02)return `Start of ${s.id}`;
  if(Math.abs(f-.5)<.025)return `Halfway through ${s.id}`;
  return `${s.id} · ${Math.round(f*100)}% through`;
}
export function endpointLabel(book,cursor) {
  if(cursor>=BOOKS[book].end-1e-8)return 'Finish the book';
  if(book==='saussure')return `Page ${Math.max(0,Math.round(cursor)-1)}`;
  const prior=SECTIONS.find(s=>Math.abs(s.end-cursor)<.001);
  if(prior)return `Finish ${prior.id}`;
  const s=sectionAt(cursor), percent=Math.round(s.fraction*100);
  return percent===50?`Halfway through ${s.id}`:`${s.id} · ${percent}% through`;
}
export function frenchChunks(from,to) {
  from=Math.ceil(from);to=Math.round(to);const count=Math.max(0,to-from);
  if(!count)return [];
  const chunks=Math.max(1,Math.ceil(count/5)),base=Math.floor(count/chunks),extra=count%chunks;
  const out=[];for(let i=0;i<chunks;i++){const n=base+(i>=chunks-extra?1:0);out.push({from,to:from+n-1});from+=n;}return out;
}
export function record(state,{book,date,cursor,closed=true,minutes,location,kind='manual'}) {
  if(!validDate(date)||!['ringe','saussure','ukrainian'].includes(book))throw Error('Choose a valid book and date.');
  ensureGoals(state,date);
  const event={id:globalThis.crypto?.randomUUID?.()??`${Date.now()}-${Math.random()}`,book,date,closed:!!closed,kind,at:new Date().toISOString()};
  if(book==='ukrainian'){
    if(!Number.isFinite(minutes)||minutes<0||minutes>600)throw Error('Enter a study time between 0 and 600 minutes.');
    event.minutes=minutes;event.location=String(location??latestUkrainianLocation(state)).trim().slice(0,100);
  }else{
    if(!Number.isFinite(cursor)||cursor<BOOKS[book].first||cursor>BOOKS[book].end)throw Error('That stopping point is outside the book.');
    event.previousCursor=position(state,book);event.cursor=cursor;
  }
  state.events.push(event);return event;
}
export function toggleGoal(state,book,date,checked) {
  const day=getPlan(state,date).find(d=>d.date===date);
  if(!day)throw Error('Extend the finish date before adding new study days.');
  if(checked){
    if(book==='ukrainian')return record(state,{book,date,minutes:state.config.ukrainianMinutes,location:latestUkrainianLocation(state),kind:'quick'});
    return record(state,{book,date,cursor:Math.max(position(state,book),day[book].to),kind:'quick'});
  }
  const latest=state.events.filter(e=>e.book===book).at(-1);
  if(latest?.date===date&&latest.kind==='quick'){state.events=state.events.filter(e=>e.id!==latest.id);return null;}
  return record(state,{book,date,cursor:book==='ukrainian'?undefined:position(state,book),minutes:book==='ukrainian'?0:undefined,closed:false,kind:'reopen'});
}
export function estimateMinutes(row,config) {
  return Math.round(Object.keys(BOOKS).reduce((n,b)=>n+Math.max(0,row[b].to-row[b].from)*BOOKS[b].minutesPerPage,0)+(row.dayOff?0:config.ukrainianMinutes));
}
export function progressPercent(state,book) {return Math.max(0,Math.min(100,100*(position(state,book)-BOOKS[book].initial)/(BOOKS[book].end-BOOKS[book].initial)));}
export function unallocatedBooks(state,plan) {
  return Object.keys(BOOKS).filter(book=>position(state,book)<BOOKS[book].end-1e-8&&!plan.some((day,i)=>!day[book].rest&&(i>0||!day[book].closed)&&day[book].to>=BOOKS[book].end-1e-8));
}
export function validateImport(data) {
  if(!data||data.schema!==1||!data.config||!Array.isArray(data.events))throw Error('Choose a Winter Pages backup file.');
  const c=data.config;
  if(!validDate(c.start)||!validDate(c.deadline)||c.deadline<c.start||dateRange(c.start,c.deadline).length>=367)throw Error('The backup has an invalid date range.');
  if(!['spread','carry'].includes(c.mode)||!Array.isArray(c.daysOff)||c.daysOff.some(d=>!validDate(d)))throw Error('The backup has invalid settings.');
  if(!Number.isFinite(c.ukrainianMinutes)||c.ukrainianMinutes<1||c.ukrainianMinutes>120)throw Error('The Ukrainian goal is invalid.');
  if(data.events.length>5000)throw Error('This backup has too many entries.');
  const clean=createState();clean.config={start:c.start,deadline:c.deadline,mode:c.mode,lightDays:!!c.lightDays,daysOff:[...new Set(c.daysOff)],ukrainianMinutes:c.ukrainianMinutes,budgetMinutes:Math.max(30,Math.min(600,Number(c.budgetMinutes)||210))};
  for(const e of data.events){
    if(!e||!['ringe','saussure','ukrainian'].includes(e.book)||!validDate(e.date))throw Error('The backup contains an invalid entry.');
    if(e.book!=='ukrainian'&&(!Number.isFinite(e.cursor)||e.cursor<BOOKS[e.book].first||e.cursor>BOOKS[e.book].end))throw Error('The backup contains an invalid reading position.');
    if(e.book==='ukrainian'&&(!Number.isFinite(e.minutes)||e.minutes<0||e.minutes>600))throw Error('The backup contains an invalid study time.');
    clean.events.push({id:String(e.id??`import-${clean.events.length}`).slice(0,100),book:e.book,date:e.date,at:typeof e.at==='string'?e.at:'',closed:!!e.closed,kind:['quick','manual','reopen'].includes(e.kind)?e.kind:'manual',...(e.book==='ukrainian'?{minutes:e.minutes,location:String(e.location??'').slice(0,100)}:{cursor:e.cursor,previousCursor:Number.isFinite(e.previousCursor)?e.previousCursor:BOOKS[e.book].initial})});
  }
  for(const [d,goals] of Object.entries(data.goals??{})){
    if(!validDate(d)||!goals||typeof goals!=='object')continue;
    for(const b of Object.keys(BOOKS)){
      const g=goals[b];if(g&&Number.isFinite(g.from)&&Number.isFinite(g.to)&&g.from>=1&&g.to>=g.from&&g.to<=BOOKS[b].end){clean.goals[d]??={};clean.goals[d][b]={from:g.from,to:g.to};}
    }
  }
  return clean;
}
