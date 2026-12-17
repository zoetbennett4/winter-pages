export const TIMER_PHASES=['focus','short','long'];
export const TIMER_LABELS={focus:'Focus',short:'Short break',long:'Long break'};
export function createTimer(){return {schema:1,phase:'focus',running:false,remainingMs:25*60000,endsAt:null,completedFocus:0,config:{focusMinutes:25,shortMinutes:5,longMinutes:15,sound:true}};}
export function durationMs(timer,phase=timer.phase){return timer.config[`${phase==='short'?'short':phase==='long'?'long':'focus'}Minutes`]*60000;}
export function remainingMs(timer,now=Date.now()){return Math.max(0,timer.running?timer.endsAt-now:timer.remainingMs);}
export function displayTime(timer,now=Date.now()){const seconds=Math.ceil(remainingMs(timer,now)/1000);return `${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`;}
export function reconcileTimer(timer,now=Date.now()){
  if(!timer.running||timer.endsAt>now)return {timer,completed:null};
  const completed=timer.phase;
  const next={...timer,config:{...timer.config},running:false,endsAt:null};
  if(completed==='focus'){next.completedFocus++;next.phase=next.completedFocus%4===0?'long':'short';}else next.phase='focus';
  next.remainingMs=durationMs(next);return {timer:next,completed};
}
export function startTimer(timer,now=Date.now()){
  const current=reconcileTimer(timer,now).timer;if(current.running)return current;
  const ms=current.remainingMs>0?current.remainingMs:durationMs(current);
  return {...current,running:true,remainingMs:ms,endsAt:now+ms};
}
export function pauseTimer(timer,now=Date.now()){
  const current=reconcileTimer(timer,now).timer;return {...current,running:false,remainingMs:remainingMs(current,now),endsAt:null};
}
export function resetTimer(timer){return {...timer,running:false,remainingMs:durationMs(timer),endsAt:null};}
export function selectPhase(timer,phase){if(!TIMER_PHASES.includes(phase))throw Error('Choose a valid timer mode.');return resetTimer({...timer,phase});}
export function configureTimer(timer,config){
  const next=validateTimer({...timer,config:{...timer.config,...config}});
  if(!timer.running&&Math.abs(timer.remainingMs-durationMs(timer))<1)next.remainingMs=durationMs(next);return next;
}
export function validateTimer(raw){
  if(!raw||raw.schema!==1||!TIMER_PHASES.includes(raw.phase)||!raw.config)throw Error('Invalid Pomodoro backup.');
  const c=raw.config;
  for(const key of ['focusMinutes','shortMinutes','longMinutes'])if(!Number.isInteger(c[key])||c[key]<1||c[key]>180)throw Error('Timer durations must be 1 to 180 minutes.');
  if(!Number.isFinite(raw.remainingMs)||raw.remainingMs<0||raw.remainingMs>180*60000)throw Error('Invalid timer duration.');
  if(!Number.isInteger(raw.completedFocus)||raw.completedFocus<0||raw.completedFocus>100000)throw Error('Invalid timer session count.');
  if(raw.running&&(!Number.isFinite(raw.endsAt)||raw.endsAt<0))throw Error('Invalid timer deadline.');
  return {schema:1,phase:raw.phase,running:!!raw.running,remainingMs:raw.remainingMs,endsAt:raw.running?raw.endsAt:null,completedFocus:raw.completedFocus,config:{focusMinutes:c.focusMinutes,shortMinutes:c.shortMinutes,longMinutes:c.longMinutes,sound:!!c.sound}};
}
