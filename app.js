import {createTimer,TIMER_LABELS,displayTime,reconcileTimer,startTimer,pauseTimer,resetTimer,selectPhase,configureTimer,validateTimer} from './pomodoro.js';
import {BOOKS,SECTIONS,START,DEADLINE,createState,localDate,plusDays,dateRange,validDate,position,dayEvent,getPlan,record,toggleGoal,sectionAt,bookmarkLabel,endpointLabel,frenchChunks,estimateMinutes,unallocatedBooks,latestUkrainianLocation,validateImport} from './planner.js';

const KEY='winter-pages-state-v1', RECOVERY='winter-pages-recovery-v1';
const TIMER_KEY='winter-pages-pomodoro-v1';
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clone=s=>JSON.parse(JSON.stringify(s));
let storageError='',lastSerialized=null;
function readState(){
  try{
    const raw=localStorage.getItem(KEY);
    if(!raw)return createState();
    try{const parsed=validateImport(JSON.parse(raw));lastSerialized=JSON.stringify(parsed);return parsed;}
    catch{
      const prior=localStorage.getItem(RECOVERY);
      if(prior){const parsed=validateImport(JSON.parse(prior));storageError='Your previous saved copy was recovered. Download a backup in Settings.';return parsed;}
      storageError='Your saved copy could not be opened. Restore a backup in Settings to recover your progress.';return createState();
    }
  }catch{storageError='This browser is not allowing progress to be saved. You can download a backup from Settings.';return createState();}
}
function readTimer(){try{const raw=localStorage.getItem(TIMER_KEY);return raw?validateTimer(JSON.parse(raw)):createTimer();}catch{return createTimer();}}
let state=readState(),timer=readTimer(),today=localDate(),view=['today','plan','history'].includes(location.hash.slice(1))?location.hash.slice(1):'today';
let undoSnapshot=null,undoTimerSnapshot=null,toastTimer=null,settingsDraft=null,installPrompt=null,modalBook=null,modalStarting=false,audioContext=null;


function persistTimer(){try{localStorage.setItem(TIMER_KEY,JSON.stringify(timer));}catch{notify('Timer could not be saved on this device.');}}
function unlockSound(){if(!timer.config.sound)return;try{const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;audioContext??=new Audio();if(audioContext.state==='suspended')audioContext.resume().catch(()=>{});}catch{}}
function timerSound(){if(!timer.config.sound||document.hidden||!audioContext||audioContext.state!=='running')return;try{for(let i=0;i<3;i++){const t=audioContext.currentTime+i*.24,o=audioContext.createOscillator(),g=audioContext.createGain();o.frequency.value=660;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.12,t+.015);g.gain.exponentialRampToValueAtTime(.001,t+.16);o.connect(g);g.connect(audioContext.destination);o.start(t);o.stop(t+.18);}}catch{}}
function renderTimer(){$('#timer-time').textContent=displayTime(timer);$('#timer-time').setAttribute('aria-label',`${TIMER_LABELS[timer.phase]} timer`);if($('#timer-phase').value!==timer.phase)$('#timer-phase').value=timer.phase;$('#timer-toggle').textContent=timer.running?'Pause':'Start';$('#timer-toggle').setAttribute('aria-label',timer.running?'Pause timer':'Start timer');document.title=timer.running?`${displayTime(timer)} · Winter Pages`:'Winter Pages';}
function updateTimer(){const result=reconcileTimer(timer);if(result.completed){timer=result.timer;persistTimer();timerSound();notify(`${TIMER_LABELS[result.completed]} complete.`);}renderTimer();}

function persist(){
  try{
    const serialized=JSON.stringify(state);
    if(serialized!==lastSerialized){if(lastSerialized)localStorage.setItem(RECOVERY,lastSerialized);localStorage.setItem(KEY,serialized);if(localStorage.getItem(KEY)!==serialized)throw Error('write failed');lastSerialized=serialized;}
    $('#save-status').textContent=storageError?'Check storage in Settings':'Saved on this device';
    return true;
  }catch{storageError='This browser could not save your latest change. Download a backup in Settings to keep it.';$('#save-status').textContent='Not saved';return false;}
}
function notify(message,undo=false){
  clearTimeout(toastTimer);$('#toast').innerHTML=`${esc(message)}${undo&&undoSnapshot?'<button data-action="undo-snapshot">Undo</button>':''}`;
  $('#toast').classList.add('show');toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),6500);
}
function change(fn,message){
  const before=clone(state);
  try{fn();undoSnapshot=before;undoTimerSnapshot=null;render();if(message)notify(storageError?'Change recorded. Please check the storage notice.':message,true);}
  catch(e){state=before;render();notify(e.message||'That change could not be saved.');}
}
function dateText(d,options={month:'short',day:'numeric'}){return new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US',{...options,timeZone:'UTC'});}
function minutesText(n){n=Math.max(0,Math.round(n));const h=Math.floor(n/60),m=n%60;return h?(m?`${h}h ${m}m`:`${h}h`):`${m} min`;}
function modalHeader(kicker,title){return `<div class="modal-head"><h2 id="modal-title">${esc(title)}</h2><button class="icon-button" data-action="close-modal" aria-label="Close"><svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7"><path d="m6 6 12 12M18 6 6 18"/></svg></button></div>`;}
function showModal(html){$('#modal-content').innerHTML=html;$('#modal').setAttribute('aria-labelledby','modal-title');if(!$('#modal').open)$('#modal').showModal();}
function closeModal(){$('#modal').close();settingsDraft=null;modalBook=null;}
function modeSwitch(mode,context='view'){return `<div class="mode-switch" aria-label="How to adjust the plan"><button type="button" data-action="mode" data-context="${context}" data-mode="spread" class="${mode==='spread'?'selected':''}" aria-pressed="${mode==='spread'}">Spread evenly</button><button type="button" data-action="mode" data-context="${context}" data-mode="carry" class="${mode==='carry'?'selected':''}" aria-pressed="${mode==='carry'}">Carry forward</button></div>`;}
function rangeLabel(book,r){
  if(r.rest)return 'Rest';
  if(book==='saussure')return `Pages ${Math.ceil(r.from)}–${Math.round(r.to)-1}`;
  return `${bookmarkLabel(book,r.from)} · ${endpointLabel(book,r.to)}`;
}
function bookCard(book,r){
  const def=BOOKS[book],cursor=position(state,book),finished=cursor>=def.end;
  let title,note,chunks='';
  if(finished){title='Finished';note='';}
  else if(r.closed||r.done){title=bookmarkLabel(book,cursor);note='';}
  else if(r.rest){title='Rest';note='';}
  else{
    title=book==='saussure'?`Pages ${Math.ceil(Math.max(r.from,cursor))}–${Math.round(r.to)-1}`:endpointLabel(book,r.to);
    note=book==='ringe'?`From ${bookmarkLabel(book,Math.max(r.from,cursor)).replace('Start of ','').replace('Halfway through ','½ ')}`:'';
    if(book==='saussure'){
      const all=frenchChunks(r.from,r.to);
      chunks=`<div class="chunk-row" aria-label="French reading chunks">${all.map(c=>`<span class="chunk ${cursor>c.to?'finished':''}">${c.from}–${c.to}</span>`).join('')}</div>`;
    }
  }
  return `<article class="book-card ${book} ${r.done||finished?'done':''}"><div class="book-top"><h2 class="book-name">${def.name}</h2><label class="goal-check"><input type="checkbox" data-book-check="${book}" aria-label="Mark ${def.name} goal complete" ${r.done||finished?'checked':''} ${finished?'disabled':''}></label></div><div class="goal-row"><div class="goal-content"><h3 class="goal-title">${esc(title)}</h3>${note?`<p class="goal-note">${esc(note)}</p>`:''}</div><button class="update-button" data-action="progress" data-book="${book}" aria-label="Update ${def.name} progress">Update</button></div>${chunks}</article>`;
}
function ukrainianCard(r){
  const goal=state.config.ukrainianMinutes;
  return `<article class="book-card ukrainian ${r.done?'done':''}"><div class="book-top"><h2 class="book-name">Ukrainian</h2><label class="goal-check"><input type="checkbox" data-book-check="ukrainian" aria-label="Mark Ukrainian practice complete" ${r.done?'checked':''}></label></div><div class="goal-row"><div class="goal-content"><h3 class="goal-title">${r.done?r.minutes:goal} minutes</h3><p class="goal-note">${esc(latestUkrainianLocation(state))}</p></div><button class="update-button" data-action="progress" data-book="ukrainian" aria-label="Update Ukrainian progress">Update</button></div></article>`;
}
function todayView(plan){
  const day=plan.find(d=>d.date===today);
  if(!day){
    const complete=Object.keys(BOOKS).every(b=>position(state,b)>=BOOKS[b].end);
    return `<div class="view-header"><h1>${complete?'Books complete':today<state.config.start?`Starts ${dateText(state.config.start)}`:'No scheduled days'}</h1></div><div class="empty-panel"><button class="primary-button" data-action="settings">${complete?'Settings':'Adjust dates'}</button></div>`;
  }
  const minutes=estimateMinutes(day,state.config),date=dateText(today,{weekday:'short',month:'short',day:'numeric'});
  return `<div class="today-header"><h1>${esc(date)}</h1><div class="today-meta"><span>Due ${dateText(state.config.deadline)}</span><span>${day.dayOff?'Day off':`${minutesText(minutes)} est.`}</span></div></div><div class="book-grid">${bookCard('ringe',day.ringe)}${bookCard('saussure',day.saussure)}${ukrainianCard(day.ukrainian)}</div>`;
}
function planView(plan){
  return `<div class="view-header"><h1>Plan</h1></div>${modeSwitch(state.config.mode)}<div class="view-toolbar"><span class="subdued">Due ${dateText(state.config.deadline)}</span><button class="text-button" data-action="export-notion">Export to Notion</button></div>${!plan.length?'<div class="empty-panel"><p>No scheduled days.</p><button class="primary-button" data-action="settings">Adjust dates</button></div>':`<div class="plan-grid">${plan.map(day=>`<article class="plan-day ${day.date===today?'current':''} ${day.light?'light':''}"><div class="plan-day-header"><h3>${dateText(day.date,{weekday:'short',month:'short',day:'numeric'})}</h3>${day.date===today?'<span class="badge">Today</span>':day.dayOff?'<span class="badge">Day off</span>':day.light?'<span class="badge gold">Light</span>':''}</div>${Object.keys(BOOKS).map(b=>`<div class="plan-book"><strong>${BOOKS[b].name}</strong><span>${esc(day[b].closed?bookmarkLabel(b,position(state,b)):rangeLabel(b,day[b]))}${day[b].done?' ✓':''}</span></div>`).join('')}<div class="plan-book"><strong>Ukrainian</strong><span>${day.ukrainian.done?`${day.ukrainian.minutes} min ✓`:day.dayOff?'Optional':`${state.config.ukrainianMinutes} min`}</span></div><div class="plan-time">${day.dayOff?'Rest':`${minutesText(estimateMinutes(day,state.config))} est.`}</div></article>`).join('')}</div>`}`;
}
function historyView(){
  const events=state.events.filter(e=>e.kind!=='reopen').slice().reverse();
  const dates=[...new Set(events.map(e=>e.date))].sort().reverse();
  return `<div class="view-header"><h1>Log</h1></div><div class="view-toolbar"><span class="subdued">${events.length} ${events.length===1?'entry':'entries'}</span>${state.events.length?'<button class="text-button" data-action="undo-last">Undo last entry</button>':''}</div>${!events.length?'<div class="empty-panel"><p>No entries yet.</p><button class="primary-button" data-action="today">Today</button></div>':dates.map(d=>`<section class="history-group"><h2>${dateText(d,{weekday:'long',month:'long',day:'numeric'})}</h2>${events.filter(e=>e.date===d).map(e=>`<article class="history-entry"><div><h3>${e.book==='ukrainian'?'Ukrainian':BOOKS[e.book].name}${e.kind==='quick'?' · completed':''}</h3><p>${e.book==='ukrainian'?`${e.minutes} minutes · ${esc(e.location)}`:esc(bookmarkLabel(e.book,e.cursor))}</p>${e.book!=='ukrainian'&&e.cursor<e.previousCursor?'<p>Bookmark corrected</p>':''}</div><time>${e.at&&!Number.isNaN(Date.parse(e.at))?esc(new Date(e.at).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'})):''}</time></article>`).join('')}</section>`).join('')}`;
}
function render(){
  const plan=getPlan(state,today);
  const unallocated=unallocatedBooks(state,plan);
  const notice=plan.length&&unallocated.length?`<div class="bottom-note" style="margin:0 0 22px"><p>${unallocated.map(b=>BOOKS[b].name).join(' and ')}: add a study day or extend the deadline.</p><button class="text-button" data-action="settings">Adjust dates</button></div>`:'';
  $('#main').innerHTML=`${storageError?`<div class="error-banner">${esc(storageError)}</div>`:''}${view!=='history'?notice:''}${view==='today'?todayView(plan):view==='plan'?planView(plan):historyView()}`;
  document.querySelectorAll('[data-view]').forEach(b=>{b.classList.toggle('active',b.dataset.view===view);b.setAttribute('aria-current',b.dataset.view===view?'page':'false');});
  persist();
  renderTimer();
}
function go(next){view=next;history.replaceState(null,'',`#${next}`);render();window.scrollTo({top:0,behavior:'instant'});}

function openProgress(book,{starting=false}={}){
  modalBook=book;modalStarting=starting;
  const cursor=book==='ukrainian'?null:position(state,book),existing=dayEvent(state,book,today);
  let fields='';
  if(book==='ringe'){
    const section=sectionAt(cursor),fraction=section.fraction;
    const standard=[0,.25,.5,.75,1].some(f=>Math.abs(f-fraction)<.001);
    fields=`<div class="mode-switch" aria-label="Bookmark input"><button type="button" data-action="bookmark-mode" data-bookmark-mode="sections" class="selected">By section</button><button type="button" data-action="bookmark-mode" data-bookmark-mode="pages">By page</button></div><div id="section-fields"><div class="form-field"><label class="field-label" for="section-input">Section</label><select id="section-input">${SECTIONS.map(s=>`<option value="${s.id}" ${s.id===section.id?'selected':''}>${s.id} · ${esc(s.title)}</option>`).join('')}<option value="finished" ${cursor>=343?'selected':''}>Finished the book</option></select></div><div class="form-field" id="fraction-field"><label class="field-label" for="fraction-input">Progress through section</label><select id="fraction-input">${!standard?`<option value="${fraction}" selected>Current bookmark (${Math.round(fraction*100)}%)</option>`:''}${[[0,'At the beginning'],[.25,'About a quarter'],[.5,'Halfway'],[.75,'About three quarters'],[1,'Finished this section']].map(([f,label])=>`<option value="${f}" ${Math.abs(f-fraction)<.001?'selected':''}>${label}</option>`).join('')}</select></div></div><div id="page-fields" hidden><div class="form-field"><label class="field-label" for="ringe-page-input">Last printed page completely finished</label><input class="input" id="ringe-page-input" type="number" inputmode="numeric" min="98" max="342" value="${Math.max(98,Math.floor(cursor)-1)}"><p class="field-help">Use printed pages, not PDF page numbers.</p></div></div>`;
  }else if(book==='saussure'){
    fields=`<div class="form-field"><label class="field-label" for="page-input">Last Kindle page completely finished</label><input class="input" id="page-input" type="number" inputmode="numeric" min="0" max="280" required value="${Math.round(cursor)-1}"></div>`;
  }else{
    fields=`<div class="form-field"><label class="field-label" for="minutes-input">Minutes today</label><input class="input" id="minutes-input" type="number" inputmode="numeric" min="0" max="600" required value="${existing?.minutes??state.config.ukrainianMinutes}"></div><div class="form-field"><label class="field-label" for="location-input">Workbook place</label><input class="input" id="location-input" type="text" maxlength="100" value="${esc(latestUkrainianLocation(state))}" placeholder="A0.1, exercise 3"></div>`;
  }
  showModal(`${modalHeader('',starting?'Starting point':`${book==='ukrainian'?'Ukrainian':BOOKS[book].name} progress`)}<form class="modal-body" id="progress-form">${fields}<label class="check-line"><input type="checkbox" id="closed-input" ${starting?'':'checked'}><span>Done for today</span></label><p class="form-error" id="progress-error" hidden></p><button type="submit" class="primary-button">Save</button></form>`);
}
function saveProgress(form){
  try{
    const book=modalBook,closed=$('#closed-input').checked;
    let args={book,date:today,closed};
    if(book==='ringe'){
      if(!$('#page-fields').hidden){const value=$('#ringe-page-input').value;if(value==='')throw Error('Enter the last page you finished.');const page=Number(value);if(!Number.isInteger(page)||page<98||page>342)throw Error('Enter a printed page from 98 to 342.');args.cursor=page+1;}
      else {const id=$('#section-input').value;if(id==='finished')args.cursor=343;else{const s=SECTIONS.find(s=>s.id===id);const f=Number($('#fraction-input').value);if(!s||!Number.isFinite(f)||f<0||f>1)throw Error('Choose a section and a stopping point.');args.cursor=s.start+(s.end-s.start)*f;}}
    }else if(book==='saussure'){
      const value=$('#page-input').value;if(value==='')throw Error('Enter the last page you finished.');const page=Number(value);if(!Number.isInteger(page)||page<0||page>280)throw Error('Enter a Kindle page from 0 to 280.');args.cursor=page+1;
    }else{if($('#minutes-input').value==='')throw Error('Enter your study time.');args.minutes=Number($('#minutes-input').value);args.location=$('#location-input').value;}
    const before=clone(state);record(state,args);undoSnapshot=before;undoTimerSnapshot=null;closeModal();render();notify('Saved.',true);
  }catch(e){$('#progress-error').hidden=false;$('#progress-error').textContent=e.message;}
}
function openSettings(){
  settingsDraft=clone(state.config);
  const days=dateRange(today<state.config.start?state.config.start:today,state.config.deadline);
  showModal(`${modalHeader('','Settings')}<form id="settings-form" class="modal-body"><div class="form-field"><label class="field-label" for="deadline-input">Finish the reading by</label><input class="input" id="deadline-input" type="date" min="${START}" max="2027-12-16" value="${state.config.deadline}" required></div><div class="form-field"><label class="field-label">When the reading changes</label>${modeSwitch(state.config.mode,'settings')}<p class="field-help" id="mode-help">${state.config.mode==='spread'?'Share the remaining reading across the days left.':'Put missed reading into the next study day.'}</p></div><label class="check-line"><input id="light-input" type="checkbox" ${state.config.lightDays?'checked':''}><span>Keep December 24 and 25 lighter<br/><span class="subdued">No new Ringe on Christmas Day.</span></span></label><div class="form-row"><div class="form-field"><label class="field-label" for="ukr-goal-input">Ukrainian minutes</label><input class="input" id="ukr-goal-input" type="number" inputmode="numeric" min="1" max="120" value="${state.config.ukrainianMinutes}"></div><div class="form-field"><label class="field-label" for="budget-input">Usual study time</label><select id="budget-input">${[[120,'2 hours'],[150,'2½ hours'],[180,'3 hours'],[210,'3½ hours'],[240,'4 hours'],[270,'4½ hours'],[300,'5 hours']].map(([n,label])=>`<option value="${n}" ${state.config.budgetMinutes===n?'selected':''}>${label}</option>`).join('')}</select></div></div><div class="form-field"><label class="field-label">Days off</label><p class="field-help" style="margin:0 0 12px">Tap a date to keep it free of assigned reading.</p><div class="off-days">${days.map(d=>`<button type="button" class="off-day ${state.config.daysOff.includes(d)?'selected':''}" data-action="day-off" data-date="${d}" aria-label="${dateText(d,{month:'long',day:'numeric'})}, toggle day off" aria-pressed="${state.config.daysOff.includes(d)}">${dateText(d,{month:'short',day:'numeric'})}</button>`).join('')}</div></div><div class="settings-section"><h3>Pomodoro</h3><div class="timer-settings-grid"><div class="form-field"><label class="field-label" for="focus-minutes">Focus (min)</label><input class="input" id="focus-minutes" type="number" inputmode="numeric" min="1" max="180" value="${timer.config.focusMinutes}"></div><div class="form-field"><label class="field-label" for="short-minutes">Break (min)</label><input class="input" id="short-minutes" type="number" inputmode="numeric" min="1" max="180" value="${timer.config.shortMinutes}"></div><div class="form-field"><label class="field-label" for="long-minutes">Long break</label><input class="input" id="long-minutes" type="number" inputmode="numeric" min="1" max="180" value="${timer.config.longMinutes}"></div></div><label class="check-line"><input id="timer-sound" type="checkbox" ${timer.config.sound?'checked':''}><span>Sound</span></label><p class="field-help">${timer.completedFocus} focus sessions completed. Sound plays while the app is active; the timer stays accurate when reopened.</p></div><p class="form-error" id="settings-error" hidden></p><button class="primary-button" type="submit">Apply</button><div class="settings-section"><h3>Backup</h3><p>Data is stored on this device.</p><div class="modal-buttons"><button class="secondary-button" type="button" data-action="backup">Download backup</button><button class="secondary-button" type="button" data-action="restore">Restore backup</button></div>${storageError?`<p class="alert-copy">${esc(storageError)}</p>`:''}</div><div class="settings-section"><h3>Export</h3><button class="secondary-button" type="button" data-action="export-notion">Notion checklist</button><button class="text-button" type="button" data-action="install">Add to Home Screen</button></div></form>`);
}
function saveSettings(){
  try{
    const deadline=$('#deadline-input').value;
    if(!validDate(deadline)||deadline<state.config.start||dateRange(state.config.start,deadline).length>=367)throw Error('Choose a finish date within a year of the start of the plan.');
    const ukr=Number($('#ukr-goal-input').value);if(!Number.isInteger(ukr)||ukr<1||ukr>120)throw Error('Choose 1 to 120 Ukrainian minutes.');
    const config={...settingsDraft,deadline,ukrainianMinutes:ukr,budgetMinutes:Number($('#budget-input').value),lightDays:$('#light-input').checked};
    const nextTimer=configureTimer(timer,{focusMinutes:Number($('#focus-minutes').value),shortMinutes:Number($('#short-minutes').value),longMinutes:Number($('#long-minutes').value),sound:$('#timer-sound').checked});const before=clone(state),beforeTimer=clone(timer);state.config=config;timer=nextTimer;persistTimer();delete state.goals[today];undoSnapshot=before;undoTimerSnapshot=beforeTimer;closeModal();render();notify('Settings saved.',true);
  }catch(e){$('#settings-error').hidden=false;$('#settings-error').textContent=e.message;}
}
function openInstall(){
  const standalone=window.matchMedia('(display-mode: standalone)').matches||navigator.standalone;
  showModal(`${modalHeader('','Add to Home Screen')}<div class="modal-body">${standalone?'<p class="large-copy">Installed as a Home Screen app.</p>':`<p class="large-copy">On your iPhone:</p><ol class="install-list"><li>Open this page in <strong>Safari</strong>.</li><li>Tap <strong>Share</strong>, then <strong>Add to Home Screen</strong>.</li><li>Keep <strong>Open as Web App</strong> on, then tap <strong>Add</strong>.</li></ol>${installPrompt?'<button class="primary-button" data-action="native-install">Install on this device</button>':''}`}<div class="settings-section"><p>Progress is stored on this device. Use Settings to back up or transfer your data.</p></div><button class="primary-button" data-action="close-modal">Close</button></div>`);
}
function download(name,contents,type){const url=URL.createObjectURL(new Blob([contents],{type}));const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);}
function backup(){download(`Winter_Pages_Backup_${today}.json`,JSON.stringify({...state,pomodoro:timer},null,2),'application/json');notify('Backup downloaded.');}
function exportNotion(){
  const plan=getPlan(state,today);
  const lines=['# Winter Pages — Updated Reading Plan','',`**Updated ${dateText(today,{weekday:'long',month:'long',day:'numeric',year:'numeric'})}**`,'',`Finish by **${dateText(state.config.deadline,{month:'long',day:'numeric',year:'numeric'})}**.`, '',`Adjustment: **${state.config.mode==='spread'?'Spread it out':'Carry forward'}**.`,'','## Saved bookmarks','',...Object.keys(BOOKS).map(b=>`- **${BOOKS[b].name}:** ${bookmarkLabel(b,position(state,b))}.`),`- **Ukrainian:** ${latestUkrainianLocation(state)}.`,'','## Daily reading',''];
  for(const row of plan){
    lines.push(`### ${dateText(row.date,{weekday:'long',month:'long',day:'numeric'})}`,'');
    const r=row.ringe;lines.push(r.rest?'- **Ringe:** rest / optional reading.':`- [${r.done?'x':' '}] **Ringe:** ${r.closed?`Saved: ${bookmarkLabel('ringe',position(state,'ringe'))}`:rangeLabel('ringe',r)}.`);
    const s=row.saussure;if(s.closed)lines.push(`- [x] **Saussure:** saved ${bookmarkLabel('saussure',position(state,'saussure')).toLowerCase()}; finished for today.`);else if(s.rest)lines.push('- **Saussure:** rest / optional reading.');else for(const c of frenchChunks(s.from,s.to))lines.push(`- [${row.date===today&&position(state,'saussure')>c.to?'x':' '}] **Saussure:** pages ${c.from}–${c.to}.`);
    lines.push(`- [${row.ukrainian.done?'x':' '}] **Ukrainian:** ${state.config.ukrainianMinutes} minutes${row.dayOff?' (optional)':''}.`,'');
  }
  if(state.events.length){lines.push('## Reading log','');for(const e of state.events.filter(e=>e.kind!=='reopen'))lines.push(`- ${e.date} · ${e.book==='ukrainian'?`Ukrainian: ${e.minutes} minutes, ${e.location}`:`${BOOKS[e.book].name}: ${bookmarkLabel(e.book,e.cursor)}`}.`);lines.push('');}
  download(`Winter_Pages_Notion_${today}.md`,lines.join('\n'),'text/markdown;charset=utf-8');notify('Notion checklist downloaded.');
}

document.addEventListener('click',event=>{
  const nav=event.target.closest('[data-view]');if(nav){go(nav.dataset.view);return;}
  const b=event.target.closest('[data-action]');if(!b)return;
  const action=b.dataset.action;
  if(action==='settings')openSettings();
  else if(action==='close-modal')closeModal();
  else if(['today','plan','history'].includes(action))go(action);
  else if(action==='progress')openProgress(b.dataset.book);
  else if(action==='starting')openProgress('ringe',{starting:true});
  else if(action==='install')openInstall();
  else if(action==='backup')backup();
  else if(action==='restore')$('#import-file').click();
  else if(action==='export-notion')exportNotion();
  else if(action==='undo-snapshot'&&undoSnapshot){const previous=undoSnapshot,previousTimer=undoTimerSnapshot;undoSnapshot=clone(state);undoTimerSnapshot=null;state=previous;if(previousTimer){timer=previousTimer;persistTimer();}render();notify('Change undone.');}
  else if(action==='timer-toggle'){updateTimer();unlockSound();timer=timer.running?pauseTimer(timer):startTimer(timer);persistTimer();renderTimer();}
  else if(action==='timer-reset'){timer=resetTimer(timer);persistTimer();renderTimer();}
  else if(action==='undo-last'&&state.events.length)change(()=>state.events.pop(),'Last entry undone.');
  else if(action==='mode'){
    if(b.dataset.context==='settings'){
      settingsDraft.mode=b.dataset.mode;
      b.parentElement.querySelectorAll('button').forEach(x=>{x.classList.toggle('selected',x===b);x.setAttribute('aria-pressed',String(x===b));});
      $('#mode-help').textContent=b.dataset.mode==='spread'?'Share the remaining reading across the days left.':'Put missed reading into the next study day.';
    }else if(state.config.mode!==b.dataset.mode)change(()=>{state.config.mode=b.dataset.mode;delete state.goals[today];},'Adjustment style changed.');
  }else if(action==='day-off'&&settingsDraft){
    const d=b.dataset.date;const i=settingsDraft.daysOff.indexOf(d);if(i<0)settingsDraft.daysOff.push(d);else settingsDraft.daysOff.splice(i,1);
    b.classList.toggle('selected',i<0);b.setAttribute('aria-pressed',String(i<0));
  }else if(action==='bookmark-mode'){
    const isPages=b.dataset.bookmarkMode==='pages';$('#page-fields').hidden=!isPages;$('#section-fields').hidden=isPages;
    b.parentElement.querySelectorAll('button').forEach(x=>x.classList.toggle('selected',x===b));
  }else if(action==='native-install'&&installPrompt){installPrompt.prompt();installPrompt=null;}
});
document.addEventListener('change',event=>{
  const input=event.target;
  if(input.id==='timer-phase'){timer=selectPhase(timer,input.value);persistTimer();renderTimer();}
  if(input.matches('[data-book-check]')){const book=input.dataset.bookCheck;change(()=>toggleGoal(state,book,today,input.checked),input.checked?'Saved.':'Goal reopened.');}
  if(input.id==='section-input'){
    $('#fraction-field').hidden=input.value==='finished';
    if(input.value!=='finished'){$('#fraction-input').innerHTML=[[0,'At the beginning'],[.25,'About a quarter'],[.5,'Halfway'],[.75,'About three quarters'],[1,'Finished this section']].map(([v,l])=>`<option value="${v}">${l}</option>`).join('');}
  }
  if(input.id==='import-file'){
    const file=input.files[0];input.value='';if(!file)return;
    if(file.size>2_000_000){notify('Choose a backup smaller than 2 MB.');return;}
    file.text().then(text=>{
      const data=JSON.parse(text),restored=validateImport(data),restoredTimer=data.pomodoro?validateTimer(data.pomodoro):timer;undoSnapshot=clone(state);undoTimerSnapshot=clone(timer);state=restored;timer=restoredTimer;persistTimer();storageError='';closeModal();render();updateTimer();notify('Backup restored.',true);
    }).catch(e=>notify(e instanceof SyntaxError?'That file is not a valid JSON backup.':e.message));
  }
});
document.addEventListener('submit',event=>{
  if(event.target.id==='progress-form'){event.preventDefault();saveProgress(event.target);}
  if(event.target.id==='settings-form'){event.preventDefault();saveSettings();}
});
$('#modal').addEventListener('click',e=>{if(e.target===$('#modal')){const r=$('#modal').getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeModal();}});
window.addEventListener('hashchange',()=>{const v=location.hash.slice(1);if(['today','plan','history'].includes(v)){view=v;render();}});
window.addEventListener('storage',e=>{if(e.key===KEY&&e.newValue){try{state=validateImport(JSON.parse(e.newValue));lastSerialized=JSON.stringify(state);render();}catch{notify('A saved update could not be opened.');}}});
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();installPrompt=event;});
function checkDate(){const next=localDate();if(next!==today){today=next;render();notify('Plan updated.');}}
document.addEventListener('visibilitychange',()=>{if(!document.hidden){checkDate();updateTimer();}});
window.addEventListener('pageshow',updateTimer);
setInterval(updateTimer,1000);
window.addEventListener('storage',e=>{if(e.key===TIMER_KEY&&e.newValue){try{timer=validateTimer(JSON.parse(e.newValue));updateTimer();}catch{notify('A timer update could not be opened.');}}});
setInterval(checkDate,30000);
render();
updateTimer();
if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
