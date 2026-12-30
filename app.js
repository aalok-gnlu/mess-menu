(function(){
'use strict';
const M=MessMenu,$=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const display=s=>String(s).replaceAll(' OR ',' or ');
const fmt=(key,opts)=>new Intl.DateTimeFormat('en-IN',{...opts,timeZone:'UTC'}).format(new Date(key+'T12:00:00Z'));
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const weekOf=key=>M.addDays(key,-((M.dayNumber(key)+6)%7));
const symbols=['☀','◒','◐','☾'];
let selected=M.indiaKey(),weekStart=weekOf(selected),renderedToday=selected;
const opened=new Map();
function theme(value){
 document.documentElement.dataset.theme=value;
 $('theme').setAttribute('aria-label',value==='dark'?'Switch to light theme':'Switch to dark theme');
 $('theme').title=$('theme').getAttribute('aria-label');
 document.querySelector('meta[name=theme-color]').content=value==='dark'?'#1e211d':'#f5f2e9';
}
let preference;
try{preference=localStorage.getItem('mess-theme');}catch(e){}
theme(preference==='dark'||preference==='light'?preference:matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');
$('theme').onclick=()=>{const v=document.documentElement.dataset.theme==='dark'?'light':'dark';theme(v);try{localStorage.setItem('mess-theme',v);}catch(e){}};
function label(r){
 if(r.beforeMenu||r.expired)return 'Unverified';
 if(r.key!==M.indiaKey())return r.key<M.indiaKey()?'Past date':'Scheduled';
 const s=M.status(r).text;
 return s==='Stopped Serving'?'Closed':s==='Serving Now'?'Serving now':s==='Upcoming'?'Upcoming':s;
}
function choose(rows){
 if(selected!==M.indiaKey())return 0;
 const now=Date.now(),i=rows.findIndex(r=>now<r.endMs);
 return i<0?3:i;
}
function dateControls(){
 const today=M.indiaKey();
 $('relative-day').textContent=selected===today?'Today':selected===M.addDays(today,1)?'Tomorrow':selected===M.addDays(today,-1)?'Yesterday':fmt(selected,{month:'long',year:'numeric'});
 $('selected-day').textContent=fmt(selected,{weekday:'long'})+', '+Number(selected.slice(-2));
 $('week-label').textContent=fmt(weekStart,{day:'numeric',month:'short'})+' – '+fmt(M.addDays(weekStart,6),{day:'numeric',month:'short',year:'numeric'});
 $('day-strip').innerHTML='';
 for(let i=0;i<7;i++){
  const key=M.addDays(weekStart,i),button=document.createElement('button');
  button.type='button';button.className='day'+(key===today?' is-today':'');button.setAttribute('aria-pressed',String(key===selected));button.setAttribute('aria-label',fmt(key,{weekday:'long',day:'numeric',month:'long',year:'numeric'})+(key===today?', today':''));
  button.innerHTML='<span>'+esc(fmt(key,{weekday:'short'}))+'</span><b>'+Number(key.slice(-2))+'</b>';
  button.onclick=()=>{selected=key;render();$('day-strip').querySelector('[aria-pressed=true]').focus({preventScroll:true});};
  $('day-strip').append(button);
 }
}
function notices(rows){
 const r=rows[0],src=M.data.source,messages=M.notices(selected).map(n=>({title:'Notice',text:n.text}));
 if(r.expired)messages.unshift({title:'Out of date',text:'Last verified menu expired '+fmt(src.validThrough,{day:'numeric',month:'short',year:'numeric'})+'. Showing the last published schedule, not a confirmed menu.',expired:true});
 if(r.beforeMenu)messages.unshift({title:'Historical date',text:'This date is before the available menu took effect on '+fmt(src.effectiveFrom,{day:'numeric',month:'short',year:'numeric'})+'.',expired:true});
 $('alerts').innerHTML=messages.map(n=>'<div class="alert '+(n.expired?'expired':'')+'"><strong>'+esc(n.title)+'</strong><span>'+esc(n.text)+'</span></div>').join('');
}
function feature(rows){
 const f=choose(rows),r=rows[f],status=label(r),isToday=selected===M.indiaKey(),current=isToday&&Date.now()>=r.startMs&&Date.now()<r.endMs,ended=isToday&&Date.now()>=r.endMs;
 const heading=isToday?(current?(r.expired||r.beforeMenu?'Scheduled now':'Serving now'):ended?'Last sitting':'Next sitting'):'First sitting';
 const photo=r.photo?'<img src="'+esc(r.photo.url)+'" alt="Illustrative '+esc(r.photo.dish||display(r.items[0]))+'" decoding="async" referrerpolicy="no-referrer"><a class="photo-credit" href="image-credits.html" title="Photograph attribution">Photo credits ↗</a>':'';
 $('spotlight').dataset.meal=String(f);
 $('spotlight').innerHTML='<div class="feature-picture"><div class="plate" aria-hidden="true">'+symbols[f]+'</div>'+photo+'</div><div class="feature-body"><div class="feature-meta"><strong><span class="live-dot"></span>'+esc(heading)+'</strong><span>'+esc(r.mealName)+'</span></div><h2>'+esc(display(r.items[0]))+'</h2><p class="feature-time">'+esc(r.timeStr)+(status==='Unverified'?' · unverified':'')+'</p><p class="feature-preview">'+esc(r.items.slice(1,3).map(display).join(' · '))+'</p><button type="button" class="feature-action">See full '+esc(r.mealName.toLowerCase())+' <span aria-hidden="true">↓</span></button></div>';
 const image=$('spotlight').querySelector('img');
 if(image){const hide=()=>{image.remove();$('spotlight').querySelector('.photo-credit')?.remove();};image.addEventListener('error',hide,{once:true});if(image.complete&&!image.naturalWidth)hide();}
 $('spotlight').querySelector('.feature-action').onclick=()=>{const d=$('meal-'+f);d.open=true;opened.set(selected+'-'+f,true);d.scrollIntoView({behavior:reduced()?'auto':'smooth',block:'nearest'});d.querySelector('summary').focus({preventScroll:true});};
}
function meals(rows){
 $('meal-list').innerHTML=rows.map(r=>{
  const status=label(r),key=selected+'-'+r.m,open=opened.get(key)===true;
  return '<details class="meal-card" id="meal-'+r.m+'" '+(open?'open':'')+'><summary><span class="meal-symbol" aria-hidden="true">'+symbols[r.m]+'</span><span><span class="meal-name">'+esc(r.mealName)+'<span class="state '+(status==='Serving now'?'serving':'')+'" data-status="'+r.m+'">'+esc(status)+'</span></span><span class="meal-dish">'+esc(display(r.items[0]))+'</span><span class="meal-time">'+esc(r.timeStr)+'</span></span><span class="expand" aria-hidden="true">+</span></summary><div class="meal-content"><ul>'+r.items.map(i=>'<li>'+esc(display(i))+'</li>').join('')+'</ul>'+(r.suspended.length?'<p class="suspended">Egg and non-veg items were suspended on this date. No replacements were specified.</p>':'')+'</div></details>';
 }).join('');
 rows.forEach(r=>{const node=$('meal-'+r.m),key=selected+'-'+r.m;node.addEventListener('toggle',()=>opened.set(key,node.open));});
}
function week(){
 $('week-title').textContent='Week of '+fmt(weekStart,{day:'numeric',month:'short'});
 $('week-body').innerHTML=Array.from({length:7},(_,i)=>{
  const k=M.addDays(weekStart,i),rows=[0,1,2,3].map(m=>M.meal(k,m));
  return '<article class="week-entry" aria-current="'+(k===selected)+'"><button type="button" data-date="'+k+'" aria-label="See full menu for '+esc(fmt(k,{weekday:'long',day:'numeric',month:'long'}))+'"><span class="week-date">'+esc(fmt(k,{weekday:'short',day:'numeric',month:'short'}))+'<small>'+(k===M.indiaKey()?'Today':rows[0].expired||rows[0].beforeMenu?'Unverified':'View day')+'</small></span><span class="week-food">'+rows.map(r=>'<span><b>'+esc(r.mealName)+'</b>'+esc(display(r.items[0]))+'</span>').join('')+'</span></button></article>';
 }).join('');
 $('week-body').querySelectorAll('[data-date]').forEach(b=>b.onclick=()=>{selected=b.dataset.date;showWeek(false);render();$('day-strip').querySelector('[aria-pressed=true]').focus({preventScroll:true});window.scrollTo({top:0,behavior:reduced()?'auto':'smooth'});});
}
function render(){
 const rows=[0,1,2,3].map(m=>M.meal(selected,m));
 dateControls();notices(rows);feature(rows);meals(rows);week();
 const s=M.data.source;
 $('source-note').textContent='Committee menu received '+fmt(s.received,{day:'numeric',month:'long',year:'numeric'})+'. Effective '+fmt(s.effectiveFrom,{day:'numeric',month:'long',year:'numeric'})+' through '+fmt(s.validThrough,{day:'numeric',month:'long',year:'numeric'})+'. Dated notices appear when applicable.';
}
function showWeek(show){
 $('week-panel').hidden=!show;$('week-toggle').setAttribute('aria-expanded',String(show));
 if(show)$('week-panel').scrollIntoView({behavior:reduced()?'auto':'smooth',block:'start'});
}
$('week-toggle').onclick=()=>showWeek($('week-panel').hidden);
$('week-close').onclick=()=>{showWeek(false);$('week-toggle').focus();};
$('prev-week').onclick=()=>{selected=M.addDays(selected,-7);weekStart=M.addDays(weekStart,-7);render();};
$('next-week').onclick=()=>{selected=M.addDays(selected,7);weekStart=M.addDays(weekStart,7);render();};
$('today').onclick=()=>{selected=M.indiaKey();weekStart=weekOf(selected);render();};
setInterval(()=>{
 if(document.hidden)return;
 const today=M.indiaKey();
 if(renderedToday!==today){if(selected===renderedToday){selected=today;weekStart=weekOf(today);}renderedToday=today;render();return;}
 const rows=[0,1,2,3].map(m=>M.meal(selected,m));
 document.querySelectorAll('[data-status]').forEach(el=>{const s=label(rows[Number(el.dataset.status)]);el.textContent=s;el.classList.toggle('serving',s==='Serving now');});
 const f=choose(rows),current=rows[f],now=Date.now(),heading=selected===today?(now>=current.startMs&&now<current.endMs?(current.expired||current.beforeMenu?'Scheduled now':'Serving now'):now>=current.endMs?'Last sitting':'Next sitting'):'First sitting';
 if(!$('spotlight').contains(document.activeElement)&&($('spotlight').dataset.meal!==String(f)||!$('spotlight').querySelector('.feature-meta strong').textContent.includes(heading)))feature(rows);
},30000);
render();
})();
