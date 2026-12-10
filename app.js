/* Chess Academy 2 — original browser learning platform. Stockfish.js engine is third-party GPLv3. */
(()=>{
'use strict';
const C=window.Chess,D=window.COURSE,foundation=window.FOUNDATION_DRILLS||[],boardDrills=window.CHESS_ACADEMY_BOARD_DRILLS||{practice:[],mastery:[]},masteryBoards=window.CHESS_ACADEMY_MASTERY_BOARDS||[],masteryConcepts=window.CHESS_ACADEMY_MASTERY_CONCEPTS||[],deepGuides=new Map((window.CHESS_ACADEMY_DEEP_DIVES||[]).map(g=>[g.id,g])),lessonScenes=new Map((window.CHESS_ACADEMY_LESSON_SCENES||[]).map(g=>[g.id,g])),engine=new window.EngineService();
if(!C||!D)throw Error('Missing Chess Academy course dependencies.');
const STORAGE='chess.academy.v2.progress';
const $=id=>document.getElementById(id);
const escapeHTML=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const a=x=>escapeHTML(x);
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const puzzles=window.ACADEMY_PUZZLES.map(row=>{
 const [last,...line]=row.moves.split(' ');
 const before=C.parseFen(row.before),move=C.fromUci(before,last),state=C.apply(before,move);
 const side=state.t===1?'White':'Black';
 const lastMove=C.san(before,move);
 return {...row,kind:'board',line,answer:line[0],fen:C.toFen(state),lastSquares:[move[0],move[1]],
  prompt:row.id==='L04Mpq'?'White to move. Find a checkmate in one after Black’s f-pawn captured on e5.':side+' to move after '+lastMove+'. Find the strongest continuation.',
  hint:row.id==='L04Mpq'?'What checks can your queen give? Look for a check along the back rank.':'Look for checks, captures and threats. Calculate the reply before committing.',
  get explanation(){return row.id==='L04Mpq'?'Qxa8# means your queen takes the rook on a8 and gives checkmate. The queen controls c8 and e8, your bishop covers d7, and Black’s own pieces block c7 and e7. Black cannot capture the queen or block the check.':'Solution: '+solutionLabels(state,line).join(' ');}};
});
function solutionLabels(state,line){
 const labels=[];
 for(const uci of line){
  const move=C.fromUci(state,uci);
  labels.push(C.san(state,move));
  state=C.apply(state,move);
 }
 return labels;
}
const dailyPool=puzzles.filter(q=>q.group==='daily');
function localDay(date=new Date()){
 return Math.floor(Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000);
}
function dailyCard(){
 const day=localDay(),q=dailyPool[day%dailyPool.length],done=!!data.dailySolved[day];
 return `<div class="study-onboarding"><div><strong>Daily challenge</strong><p>${Math.ceil(q.line.length/2)} moves to find · Puzzle rating ${q.rating} · ${done?'Completed today':'New each day'}</p></div><button class="btn secondary small" data-action="start-daily">${done?'Replay':'Play today’s puzzle'} →</button></div>`;
}
function questionBoard(q){
 const b=makeBoard(exFen(q),[],'question');
 b.flip=bs(b).t===-1;
 b.last=q.lastSquares||null;
 return b;
}
const lessonOrder=D.modules.flatMap(m=>m.ids), lessons=new Map(D.lessons.map(l=>[l.id,l])),practiceBank=[...boardDrills.practice,...D.exercises],questions=new Map([...practiceBank,...foundation,...masteryBoards,...boardDrills.mastery,...masteryConcepts,...puzzles].map(e=>[e.id,e]));
questions.set('italian-transfer',{id:'italian-transfer',lesson:8,kind:'board',fen:'r1bq1rk1/1pp2pp1/pbnp1n1p/4p3/4P3/1BPP1N1P/PP3PP1/RNBQR1K1 w - - 0 10',answer:'d3d4',prompt:'Use the support behind e4 to challenge the center with a pawn.',hint:'What happens to e4 if the d-pawn advances?',explanation:'d4 attacks e5. Your rook on e1 still protects e4 and the c3 pawn can recapture on d4.'});
function lessonExercises(l){
 const boards=l.exercises.filter(q=>q.kind==='board');
 const concept=l.exercises.find(q=>q.kind==='mc');
 const games=puzzles.filter(q=>q.group==='lesson'&&q.lesson===l.id);
 const drills=boardDrills.practice.filter(q=>q.lesson===l.id);
 return [...(l.id===1?[...drills,...games]:[...games,...drills]),...boards,...(concept?[concept]:[])];
}
const starter=()=>({version:2,mastered:{},placementCredit:{},opened:{},studied:{},completed:{},attempts:{},review:{},practiceSolved:{},dailySolved:{},lastLesson:1,placement:null,starred:[],repertoire:[],openingDrills:{},games:[],journal:[],settings:{mode:'lite',depth:11,reviewLimit:40},created:Date.now()});
function load(){try{const raw=JSON.parse(localStorage.getItem(STORAGE));if(raw?.version===2)return {...starter(),...raw,opened:{...(raw.opened||raw.studied||{})},studied:raw.opened?raw.studied||{}:{},completed:raw.completed||{},settings:{...starter().settings,...raw.settings}};}catch(e){}const first=starter();try{const older=JSON.parse(localStorage.getItem('chess.academy.800-1200.progress.v1'));if(older){first.studied=Object.fromEntries((older.completed||[]).map(x=>[x,Date.now()]));first.lastLesson=Number(older.recent)||1;}}catch(e){}return first;}
let data=load();
const accounts=window.ChessAcademyAccounts||null;
function loadAccountCopy(copy){if(!copy||copy.version!==2||!copy.mastered||!copy.review)throw Error('Invalid cloud progress.');data={...starter(),...copy,settings:{...starter().settings,...copy.settings}};save();ui.notice='Cloud progress loaded. Your browser now contains this copy.';render();}
const ui={preview:null,page:'dashboard',id:1,phase:'read',lessonScene:0,board:null,exam:null,practiceId:null,notice:'',error:'',search:'',filter:'puzzles',moduleOpen:0,menu:false,showHint:false,attemptWrong:0,feedback:null,feedbackGood:false,practiceOptionOrder:null,practiceOrigin:'practice',game:null,gamePly:0,engineState:null,engineResult:null,engineBusy:false,gameReviewBusy:false,gameReviewText:'',cancelReview:false,openingId:'italian',openingPhase:'explore',playSide:1,playing:false,pgnText:'',progressText:'',reflect:false,extraDetails:false};
const now=()=>Date.now();
function save(){try{localStorage.setItem(STORAGE,JSON.stringify(data));accounts?.changed();}catch(err){ui.notice='Browser storage is unavailable or full. Export your progress regularly.';}}
function isMastered(id){return !!data.mastered[id]||!!data.placementCredit[id];}
function lessonStatus(id){const l=lessons.get(Number(id)),practiceDone=l&&lessonExercises(l).every(q=>!!data.practiceSolved[q.id]);return data.mastered[id]?'Mastered':practiceDone?'Practice completed · mastery pending':data.studied[id]?'Studied · practice pending':data.placementCredit[id]?'Placement credit · not studied':'Not studied';}
function allMastered(){return lessonOrder.filter(isMastered).length;}
function actualMastery(){return lessonOrder.filter(id=>!!data.mastered[id]).length;}
function placementOnlyCount(){return lessonOrder.filter(id=>!data.mastered[id]&&!!data.placementCredit[id]).length;}
function nextLesson(){const chosen=Number(data.lastLesson);return lessons.has(chosen)&&!data.mastered[chosen]?chosen:lessonOrder.find(id=>!data.mastered[id])||lessonOrder[lessonOrder.length-1];}
function unlocked(id){return lessons.has(Number(id));}
function canResume(id){return unlocked(id);}
function dueCount(){return Object.values(data.review).filter(x=>x.due<=now()).length;}
function percent(n,d){return d?Math.round(n/d*100):0;}
function exFen(q){return typeof q.fen==='string'?q.fen:C.toFen(C.after(C.START_FEN,q.fen.after));}
function renderBars(label,val,total){return `<div style="display:flex;justify-content:space-between;margin:8px 0 7px"><small class="muted">${a(label)}</small><small class="strong">${val}/${total}</small></div><div class="progress-bar"><span style="width:${percent(val,total)}%"></span></div>`;}
function makeBoard(fen,sequence=[],kind='lesson'){return {initial:fen,history:[C.parseFen(fen)],sequence:sequence||[],moves:[],labels:[],selected:-1,pending:null,last:null,flip:false,kind,guided:true,error:'',claim:''};}
function bs(b){return b.history[b.history.length-1];}
function makeNav(id,label,icon,badge){return `<button class="navitem ${ui.page===id?'active':''}" data-page="${id}"><span class="navicon">${icon}</span>${label}${badge?`<span class="nav-badge">${badge}</span>`:''}</button>`;}
function wrap(body,title){
 const d=actualMastery(),credit=placementOnlyCount(),progress=percent(d,lessonOrder.length);
 const accountReady=!!accounts?.state?.selected;
 const accountLabel=accountReady?'Cloud synced':accounts?.state?.user?'Finish cloud setup':'Save progress';
 $('app').innerHTML=`<div class="app"><div class="shade ${ui.menu?'open':''}" data-action="close-menu"></div>
 <aside class="sidebar ${ui.menu?'open':''}" aria-label="Main navigation">
 <button class="brand studio-brand" data-page="dashboard" aria-label="Go to Chess Academy home"><div class="studio-brand-mark">❧</div><div class="brand-text"><strong>Chess<br>Academy</strong><small>✦ MASTER YOUR GAME ✦</small></div><div class="studio-brand-mark">❧</div></button>
 <div class="studio-nav">
 ${makeNav('dashboard','Home','⌂')}${makeNav('curriculum','Courses','▤')}${makeNav('practice','Practice','◎',dueCount())}${makeNav('placement','Placement test','◈')}${makeNav('openings','Opening lab','♗')}
 <div class="studio-nav-divider"></div>
 ${makeNav('play','Play vs. AI','♞')}${makeNav('analyze','Analyze games','◫')}${makeNav('progress','My progress','▥')}${makeNav('sources','Help & theory','?')}${makeNav('settings','Settings','⚙')}${makeNav('bugs','Report a bug','⚑')}
 </div>
 <div class="sidebar-bottom"><div class="studio-side-illustration" aria-hidden="true"><span>♜</span></div><div class="side-mini"><div class="muted strong" style="font-size:11px">YOUR MASTERY</div><div class="big">${progress}%</div><div class="progress-bar"><span style="width:${progress}%"></span></div><div class="little" style="margin-top:10px">${d} lessons mastered · ${credit} placement credits</div></div></div>
 </aside>
 <div class="main"><header class="top studio-top">
 <div style="display:flex;align-items:center;min-width:0"><button class="mobile-toggle" data-action="menu" aria-label="Open navigation">☰</button><div class="topnav">CHESS ACADEMY &nbsp; / &nbsp; <b>${a(title)}</b></div></div>
 <div class="topright"><button class="studio-sync ${accountReady?'is-synced':''}" data-page="settings" title="Manage account and saving"><span aria-hidden="true">${accountReady?'☁':'♙'}</span><span><strong>${accountLabel}</strong><small>${accountReady?'Automatic saving active':accounts?.state?.user?'Choose a progress source':'Local progress stays on this device'}</small></span></button><button class="studio-user" data-page="settings" aria-label="Account settings">♟</button></div></header>
 <div class="page ${ui.page==='dashboard'?'study-page':''}" id="main-content">${ui.notice?`<div class="notice" role="status">${a(ui.notice)} <button class="link" data-action="dismiss">Dismiss</button></div>`:''}${body}
 <div class="footer">Chess Academy · 40 lessons · Guided practice and Stockfish analysis. <span class="build-tag" title="Website release identifier">Build 20261210-lesson-one-v1</span> · ${accountReady?'Progress sync is active.':'Progress is saved locally; connect your account in Settings for cloud sync.'}</div></div></div></div>`;
}
function header(eyebrow,title,sub){return `<div class="course-header"><div class="eyebrow">${a(eyebrow)}</div><h1>${a(title)}</h1>${sub?`<p class="kicker" style="margin-top:11px">${a(sub)}</p>`:''}</div>`;}
function stats(){return `<div class="stats"><div class="stat"><span class="stat-symbol">◉</span><div class="label">Lessons mastered</div><div class="value">${percent(actualMastery(),lessonOrder.length)}%</div><div class="detail">${actualMastery()} mastered · ${placementOnlyCount()} placement credits</div></div><div class="stat"><span class="stat-symbol">◎</span><div class="label">Due reviews</div><div class="value">${dueCount()}</div><div class="detail">Spaced repetition</div></div><div class="stat"><span class="stat-symbol">✦</span><div class="label">Practice completed</div><div class="value">${Object.keys(data.practiceSolved).length}</div><div class="detail">Individual exercises</div></div><div class="stat"><span class="stat-symbol">♙</span><div class="label">Imported games</div><div class="value">${data.games.length}</div><div class="detail">PGN reviews saved</div></div></div>`;}
function moduleCard(m,i){const count=m.ids.filter(isMastered).length;return `<button class="module-card" data-page="curriculum" data-module="${i}"><div class="module-head"><div class="module-icon">${m.icon}</div><span class="chip ${count===m.ids.length?'':'grey'}">${count===m.ids.length?'All mastered or credited':`${count} / ${m.ids.length} mastered or credited`}</span></div><h3>${a(m.name)}</h3><p>${a(m.subtitle)}</p><div class="progress-bar"><span style="width:${percent(count,m.ids.length)}%"></span></div></button>`;}
function recentActivity(){
 const events=[];
 for(const [id,v] of Object.entries(data.practiceSolved||{})){const q=questions.get(id);if(q&&Number.isFinite(v?.at))events.push({at:v.at,icon:'◎',label:(v.assisted?'Reviewed with help: ':'Solved on your own: ')+(q.skill||lessons.get(q.lesson)?.title||'Chess skills')});}
 for(const [id,v] of Object.entries(data.mastered||{})){if(Number.isFinite(v?.at))events.push({at:v.at,icon:'★',label:'Mastered: '+(lessons.get(Number(id))?.title||'Lesson '+id)});}
 for(const [id,v] of Object.entries(data.opened||{})){if(Number.isFinite(v))events.push({at:v,icon:'▤',label:'Studied: '+(lessons.get(Number(id))?.title||'Lesson '+id)});}
 events.sort((a,b)=>b.at-a.at);
 return events.slice(0,4);
}
function activityAge(timestamp){
 const d=Math.max(0,now()-timestamp),minute=60000,hour=60*minute,day=24*hour;
 return d<minute?'Just now':d<hour?Math.max(1,Math.floor(d/minute))+'m ago':d<day?Math.floor(d/hour)+'h ago':d<7*day?Math.floor(d/day)+'d ago':new Date(timestamp).toLocaleDateString();
}
function dashboardModule(m,i){
 const mastered=m.ids.filter(id=>!!data.mastered[id]).length,credited=m.ids.filter(id=>!!data.placementCredit[id]&&!data.mastered[id]).length;
 const progress=percent(mastered,m.ids.length),isCurrent=m.ids.includes(nextLesson());
 const locked=false;
 const piece=['wK','wN','wP','bR','wB','bQ','wN'][i]||'wP';
 return `<button type="button" class="studio-course-card ${isCurrent?'is-current':''} ${locked?'is-locked':''}" data-page="curriculum" data-module="${i}" aria-label="View ${a(m.name)} lessons">
  <div class="studio-course-art art-${i%4}" aria-hidden="true">${neoPiece(piece)}</div>
  <div class="studio-course-copy"><div class="studio-course-heading"><strong>${a(m.name)}</strong><span class="studio-course-state">${mastered===m.ids.length?'Mastered':isCurrent?'Suggested next':mastered?'Continue':'Available'}</span></div>
  <p>${a(m.subtitle)}</p>
  <div class="studio-course-progress"><span class="progress-bar"><span style="width:${progress}%"></span></span><em>${progress}%</em></div>
  <div class="studio-course-meta"><span>▤ ${m.ids.length} lessons</span><span>◎ ${mastered} mastered</span>${credited?`<span>✧ ${credited} credited</span>`:''}</div></div>
  <span class="studio-course-open" aria-hidden="true">${locked?'▤': '›'}</span>
 </button>`;
}
function dashboard(){
 const id=nextLesson(),l=lessons.get(id),due=dueCount(),learned=actualMastery(),total=lessonOrder.length;
 const studied=Object.keys(data.studied||{}).length,practiced=Object.keys(data.practiceSolved||{}).length;
 const foundationDone=foundation.filter(q=>!!data.practiceSolved[q.id]).length;
 const recent=recentActivity(),lessonPractice=lessonExercises(l).filter(q=>!!data.practiceSolved[q.id]).length;
 const score=percent(learned,total);
 const nextReview=Object.keys(data.review).find(x=>data.review[x].due<=now());
 const heading=l.title;
 wrap(`
 <div class="study-dashboard">
 <div class="study-hero" role="region" aria-label="Continue learning chess">
  <div class="study-hero-copy"><div class="studio-eyebrow">YOUR CHESS JOURNEY</div>
   <h1>Welcome to your<br><span>Chess Academy.</span></h1>
   <p>Learn, practice, and improve at your own pace. Every great game begins with a good move.</p>
   <div class="study-quick-actions">
    <button class="study-cta primary" data-page="lesson" data-id="${id}"><span>▷</span> Continue course</button>
    <button class="study-cta" data-page="practice" data-filter="puzzles"><span>◎</span> Practice mode</button>
    <button class="study-cta" data-page="play"><span>♞</span> Play vs. AI</button>
    <button class="study-cta" data-page="progress"><span>▥</span> View progress</button>
   </div>
  </div>
 </div>
 ${!data.placement?`<div class="study-onboarding"><div><strong>New here? Find your starting level.</strong><p>Take a short diagnostic, or begin Lesson 1. You can always revisit credited lessons.</p></div><button class="study-cta" data-action="start-placement">Take placement assessment →</button></div>`:''}
 ${dailyCard()}
 <div class="study-layout">
 <section class="study-courses studio-card" aria-labelledby="study-courses-title">
  <div class="studio-section-heading"><div><span class="studio-heading-icon">▤</span><h2 id="study-courses-title">Your courses</h2><p>Structured lessons, guided practice, and mastery assessments.</p></div><button class="studio-text-link" data-page="curriculum">View all lessons ↗</button></div>
  <div class="studio-course-list">${D.modules.map(dashboardModule).join('')}</div>
  <div class="study-foundation"><div><strong>✧ Foundation training</strong><p>Build reliable habits for queen safety, blunders, king attacks and passed pawns.</p></div><span>${foundationDone}/${foundation.length} practiced</span><button class="btn secondary small" data-page="practice" data-filter="foundation">Practice →</button></div>
 </section>
 <aside class="study-rail">
  <section class="studio-card study-continue"><h2><span class="studio-heading-icon">▷</span> Continue learning</h2>
   <button class="study-continue-link" data-page="lesson" data-id="${id}">
    <span class="study-mini-art" aria-hidden="true">${neoPiece('wk')}</span><span class="study-continue-copy"><strong>${a(heading)}</strong><small>Lesson ${lessonOrder.indexOf(id)+1} of ${total} · ${lessonPractice}/${lessonExercises(l).length} practice checks</small><span class="progress-bar"><span style="width:${percent(lessonPractice,lessonExercises(l).length)}%"></span></span></span><span aria-hidden="true">›</span>
   </button>
  </section>
  <section class="studio-card study-progress"><h2><span class="studio-heading-icon">♛</span> Your progress</h2><div class="study-progress-inner">
   <div class="study-progress-ring" role="img" aria-label="${score}% of lessons mastered" style="--mastery:${score}%"><span><strong>${score}%</strong><small>Mastered</small></span></div>
   <div class="study-progress-stats"><span><b>▤</b> ${learned}/${total} lessons</span><span><b>◎</b> ${practiced} exercises</span><span><b>✧</b> ${studied} studied</span><span><b>♜</b> ${due} reviews due</span></div>
  </div></section>
  <section class="studio-card study-focus"><h2><span class="studio-heading-icon">▦</span> Today's focus</h2>
   <button class="study-focus-task" data-page="lesson" data-id="${id}"><span class="focus-square">${data.mastered[id]?'✓':'□'}</span><span>Study ${a(l.title)}</span><span>↗</span></button>
   <button class="study-focus-task" data-page="practice" data-filter="foundation"><span class="focus-square">${foundationDone===foundation.length?'✓':'□'}</span><span>Practice foundational skills</span><span>↗</span></button>
   <button class="study-focus-task" data-page="practice" data-filter="due"><span class="focus-square">${due===0?'✓':'□'}</span><span>${due?'Review '+due+' due concepts':'Review schedule clear'}</span><span>↗</span></button>
   <button class="study-focus-task" data-page="analyze"><span class="focus-square">□</span><span>Review a recent game</span><span>↗</span></button>
  </section>
  <section class="studio-card study-activity"><div class="studio-mini-heading"><h2><span class="studio-heading-icon">◷</span> Recent activity</h2><button class="studio-text-link" data-page="progress">View all ↗</button></div>
    ${recent.length?recent.map(item=>`<div class="study-activity-row"><span>${item.icon}</span><strong>${a(item.label)}</strong><small>${a(activityAge(item.at))}</small></div>`).join(''):`<div class="study-empty-activity"><span>✦</span><strong>Your chess story starts here.</strong><p>Complete a lesson or puzzle to see your progress in this space.</p></div>`}
  </section>
 </aside>
 </div>
 </div>`,'Dashboard');
}
function lessonRow(l,i){const done=!!data.mastered[l.id],credited=!!data.placementCredit[l.id],studied=!!data.studied[l.id],lock=false,current=nextLesson()===l.id;return `<button class="lesson-row ${lock?'locked':''}" data-page="lesson" data-id="${l.id}" ${lock?'disabled':''}><div class="number ${done||credited?'complete':''}">${done?'✓':data.completed[l.id]?'✓':studied?'◉':credited?'◇':lock?'🔒':String(i+1).padStart(2,'0')}</div><div class="lesson-row-main"><strong>${a(l.title)}</strong><p>${a(l.target)}</p></div><span class="right-detail">${lessonStatus(l.id)}${current?' · Suggested next':''} · ${l.length} min</span></button>`;}
function curriculum(){const q=ui.search.toLowerCase().trim();wrap(`${header('LEARNING PATH','Your curriculum','40 original lessons across seven skill domains. Each lesson includes guided study, exercises, and a mastery assessment. All lessons are available from the start. Choose any topic and study in the order that suits you.')}
 <div class="toolbar"><input id="course-search" class="input search" placeholder="Search lessons and topics…" value="${a(ui.search)}"><span class="chip">${actualMastery()} mastered · ${placementOnlyCount()} credited</span><button class="btn ghost small" data-page="placement">Placement test</button></div>
 ${D.modules.map((m,mi)=>{const ls=m.ids.map(id=>lessons.get(id)).filter(l=>!q||(l.title+' '+l.target).toLowerCase().includes(q));if(!ls.length)return '';return `<div class="panel" id="module-${mi}"><div class="panel-title"><div><div class="eyebrow">MODULE ${mi+1} · ${m.ids.length} LESSONS</div><h2 style="margin-top:6px">${m.icon} &nbsp;${a(m.name)}</h2><p class="helper" style="margin-top:7px">${a(m.subtitle)}</p></div><span class="chip">${m.ids.filter(isMastered).length} / ${m.ids.length}</span></div><div class="lesson-list">${ls.map(l=>lessonRow(l,lessonOrder.indexOf(l.id))).join('')}</div></div>`}).join('')}
 `,'Curriculum');}
// Chess.com Neo artwork (licensed for this project by the site owner).
// The legacy SVG remains behind the PNG so boards remain usable while offline.
function neoPiece(code){
 const p=String(code).toLowerCase();
 if(!/^[wb][kqrbnp]$/.test(p))return '';
 const sym=p[0]+p[1].toUpperCase();
 return `<span class="neo-piece-wrap"><svg class="neo-piece-fallback" viewBox="0 0 100 100" aria-hidden="true"><use href="assets/pieces.svg#${sym}"></use></svg><img class="neo-piece-image" src="https://assets-themes.chess.com/image/ejgfv/150/${p}.png" data-piece="${p}" alt="" aria-hidden="true" draggable="false" decoding="async"></span>`;
}
// A separate Stockfish-based position display for teaching and retrospective review.
// Never display it during answerable questions, tests, or recall drills.
const evaluationCache=new Map();
let evalTimer=null,evalWorking=false;
function evalAllowed(b){
 return !!b&&((ui.page==='lesson'&&ui.phase==='read'&&b.kind==='lesson')||
  (ui.page==='analyze'&&!!ui.game&&b.kind==='analysis')||
  (ui.page==='play'&&b.kind==='play')||
  (ui.page==='openings'&&ui.openingPhase==='explore'&&b.kind==='opening'));
}
function guidedMove(b){
 if(!b.guided||!b.sequence)return null;
 const ply=b.moves.length;
 if(ui.page==='workshop'&&ui.work?.mode==='model'){
  const model=workshops[ui.work.key];
  if(model.stops[ply]&&!ui.work.showArrow&&!(ui.work.key==='italian'&&ply<=4))return null;
 }else if(!((ui.page==='lesson'&&ui.phase!=='mastery'&&b.kind==='lesson')||(ui.page==='openings'&&b.kind==='opening')))return null;
 return b.sequence[ply]?.[0];
}
function arrowOverlay(b,uci){
 const points=[uci.slice(0,2),uci.slice(2,4)].map(square=>{
  const index=C.index(square),file=index%16,row=Math.floor(index/16);
  return [(b.flip?7-file:file)+0.5,(b.flip?7-row:row)+0.5];
 });
 const [[x,y],[toX,toY]]=points,angle=Math.atan2(toY-y,toX-x)*180/Math.PI;
 const length=Math.hypot(toX-x,toY-y);
 return `<svg class="move-arrow" viewBox="0 0 8 8" aria-hidden="true" data-arrow="${uci}"><g transform="translate(${x} ${y}) rotate(${angle})"><path d="M .18 0 H ${length-.34}" /><polygon points="${length-.4},-.21 ${length-.04},0 ${length-.4},.21"/></g></svg>`;
}
function pieceHint(q,b){
 const uci=q.line?q.line[b.moves.length]:q.answer,m=C.fromUci(bs(b),uci);
 if(!m)return q.hint||'Look for checks, captures and threats.';
 b.hintFrom=m[0];
 const piece={p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'}[bs(b).b[m[0]].toLowerCase()];
 return 'Focus on the highlighted '+piece+' on '+uci.slice(0,2)+'. Where could it move?';
}
function practiceMissHint(){
 const q=questions.get(ui.practiceId),b=ui.board;
 b.hintMisses=(b.hintMisses||0)+1;
 if(b.hintMisses>=2){ui.showHint=true;ui.usedHint=true;if(q.kind==='board')b.hintText=pieceHint(q,b);}
}
function boardInner(b,{viewOnly=false}={}){
 const s=bs(b),valid=C.legal(s),sel=valid.filter(m=>m[0]===b.selected).map(m=>m[1]);const rows=[];
 for(let r=0;r<8;r++)for(let f=0;f<8;f++){
  const row=b.flip?7-r:r,file=b.flip?7-f:f,i=row*16+file;
  const p=s.b[i],target=sel.includes(i),selected=b.selected===i,last=b.last?.includes(i);
  const dark=(row+file)%2===1;
  rows.push(`<button ${viewOnly?'disabled':''} class="sq ${dark?'dark':'light'} ${selected?'selected':''} ${!viewOnly&&b.hintFrom===i?'hint-piece':''} ${last?'last':''} ${target?(p!=='.'?'capture':'target'):''}" aria-label="${a(C.sq(i))} ${p==='.'?'empty':p}" data-sq="${i}">${p==='.'?'':neoPiece((C.side(p)===1?'w':'b')+p.toLowerCase())}${(b.flip?row===0:row===7)?`<span class="coord file">${C.sq(i)[0]}</span>`:''}${(b.flip?file===7:file===0)?`<span class="coord rank">${8-row}</span>`:''}</button>`);
 }
 return `<div class="board-frame"><div class="board" ${viewOnly?'':'data-live-board'} role="group" aria-label="Interactive chess board">${rows.join('')}${!viewOnly&&guidedMove(b)?arrowOverlay(b,guidedMove(b)):''}</div></div>`;
}
function boardHTML(b,opts={}){
 if(!b)return '';
 const base=boardInner(b,opts)+(b.kind==='lesson'&&b.player&&b.moves.length?`<div class="feedback info">${studyRound(b)}</div>`:'')+(opts.viewOnly?'':promotionChoices(b));
 if(!evalAllowed(b)||opts.viewOnly)return base;
 const fen=C.toFen(bs(b)),saved=evaluationCache.get(fen),pct=saved?.percent??50;
 const label=saved?.label??'…';
 return `<div class="board-eval-layout">
 <div class="eval-rail" data-eval-fen="${a(fen)}" title="Stockfish evaluation, shown from White's perspective">
 <span class="eval-end-label">B</span>
 <div class="eval-column" role="img" aria-label="${saved?a(saved.description):'Evaluation loading'}">
 <div class="eval-white" style="height:${pct}%"></div>
 <span class="eval-score ${saved?'':'pending'}">${a(label)}</span>
 </div><span class="eval-end-label">W</span>
 </div><div class="board-eval-body">${base}</div></div>
 <p class="eval-note" data-eval-note="${a(fen)}">${saved?'Stockfish · depth '+saved.depth:'Stockfish analyzing…'} · Positive values favor White.</p>`;
}
function recordEvaluation(fen,r){
 if(!r||!Number.isFinite(r.score)||!['cp','mate'].includes(r.scoreType))return;
 const turn=C.parseFen(fen).t,whiteScore=r.score*turn;
 const mate=r.scoreType==='mate';
 const percent=mate?(whiteScore>0?98:whiteScore<0?2:50):50+46*Math.tanh(whiteScore/360);
 const label=mate?(whiteScore>0?'M'+Math.abs(r.score):'-M'+Math.abs(r.score)):(whiteScore>0?'+':'')+(whiteScore/100).toFixed(1);
 const description=mate?(whiteScore>0?'White has a forced mate':'Black has a forced mate'):
  Math.abs(whiteScore)<35?'Approximately equal':whiteScore>0?'White is favored by '+label+' pawns':'Black is favored by '+Math.abs(whiteScore/100).toFixed(1)+' pawns';
 evaluationCache.set(fen,{percent,label,description,depth:r.depth||0});
 if(evaluationCache.size>130)evaluationCache.delete(evaluationCache.keys().next().value);
}
function paintEvaluation(fen){
 const entry=evaluationCache.get(fen);if(!entry)return;
 const rail=document.querySelector?.('.eval-rail');
 if(!rail||rail.dataset.evalFen!==fen)return;
 const bar=rail.querySelector('.eval-white'),score=rail.querySelector('.eval-score'),col=rail.querySelector('.eval-column');
 if(bar)bar.style.height=entry.percent+'%';
 if(score){score.textContent=entry.label;score.classList.remove('pending');}
 if(col)col.setAttribute('aria-label',entry.description);
 const note=document.querySelector?.('.eval-note');if(note&&note.dataset.evalNote===fen)note.textContent='Stockfish · depth '+entry.depth+' · Positive values favor White.';
}
function scheduleEvaluation(){
 clearTimeout(evalTimer);
 const b=ui.board;
 if(!evalAllowed(b)||ui.gameReviewBusy||ui.engineBusy||ui.playing)return;
 const fen=C.toFen(bs(b));
 if(evaluationCache.has(fen)){paintEvaluation(fen);return;}
 if(evalWorking)return;
 evalTimer=setTimeout(async()=>{
  if(evalWorking||!evalAllowed(ui.board)||C.toFen(bs(ui.board))!==fen||ui.gameReviewBusy||ui.engineBusy||ui.playing)return;
  evalWorking=true;
  try{
   await engine.start(ui.page==='play'?'lite':data.settings.mode);
   const result=await engine.analyze(fen,{depth:Math.min(10,data.settings.depth||10),movetime:260});
   recordEvaluation(fen,result);
   paintEvaluation(fen);
  }catch(err){
   const note=document.querySelector?.('.eval-note');
   if(note?.dataset.evalNote===fen)note.textContent='Evaluation unavailable. You can still explore the position.';
  }finally{
   evalWorking=false;
   if(evalAllowed(ui.board)&&!ui.gameReviewBusy&&C.toFen(bs(ui.board))!==fen)scheduleEvaluation();
  }
 },280);
}
function promotionChoices(b){return b.pending?`<div class="feedback gold">Choose your promotion: ${b.pending.map(m=>`<button class="btn small" data-action="promote" data-uci="${C.uci(m)}">${{q:'Queen',r:'Rook',b:'Bishop',n:'Knight'}[m[2]]}</button>`).join(' ')}</div>`:'';}
function boardControls(b,{engineAction=false}={}){if(!b)return '';
 const step=b.guided?b.sequence[b.moves.length]:null;
 const done=b.moves.length>=b.sequence.length;
 return `<div class="btn-row" style="margin-top:13px"><button class="btn ghost small" data-action="board-back" ${b.moves.length?'':'disabled'}>← Back</button><button class="btn secondary small" data-action="board-next" ${step?'':'disabled'}>Play move for me</button><button class="btn ghost small" data-action="board-restart">Restart</button><button class="btn ghost small" data-action="board-flip">⇅ Flip</button></div>

 ${b.error?`<div class="feedback bad" role="status">${a(b.error)}</div>`:''}
 ${step?`<div class="feedback info"><strong>Follow the arrow: ${a(C.label(bs(b),C.fromUci(bs(b),step[0])||C.legal(bs(b))[0]))}</strong><br>${a(step[1])}</div>`:b.kind==='lesson'||b.kind==='opening'?b.sequence.length?`<div class="feedback">${b.player?'Line complete. Try recall or study the other side.':'Guided line complete. Explore legal continuations or restart to practice it again.'}</div>`:`<div class="feedback gold">No guided moves are available for this example. Choose a different walkthrough or explore the position.</div>`:''}
 ${b.moves.length?`<div class="move-list" aria-label="Replay moves">${b.labels.map((m,i)=>`<button class="move ${i===b.moves.length-1?'active':''}" data-action="board-jump" data-ply="${i+1}" title="Replay to this move">${a(m)}</button>`).join('')}</div>`:''}${engineAction?`<button class="btn ghost small" data-action="analyze-position">♞ Ask Stockfish about this position</button>`:''}`;
}
function initLesson(id,phase='read'){
 const l=lessons.get(Number(id));if(!l)return;
 ui.lessonPart=0;ui.lessonPartsDone={};ui.lessonColor=null;ui.id=l.id;ui.phase=phase;ui.lessonScene=0;ui.practiceId=null;ui.exam=null;ui.board=makeBoard(typeof l.fen==='string'?l.fen:exFen(l),l.line,'lesson');data.lastLesson=l.id;data.opened[l.id]=now();save();ui.page='lesson';render();
}
const VOCABULARY=[
 ['opposition','When two kings face each other on the same row or column with exactly one empty square between them. The king forced to move first may need to step aside.'],
 ['tempo','One turn or move. Gaining time means improving your position while forcing a response; losing time means wasting a move. It does not change the clock.'],
 ['development','Bringing your pieces away from their starting squares to useful, active positions.'],
 ['fork','One piece attacks two or more enemy pieces at the same time.'],
 ['pin','A piece is discouraged or forbidden from moving because something more valuable is behind it.'],
 ['skewer','An attack that forces a valuable piece to move, exposing another piece behind it.'],
 ['back-rank','The row where your king starts. A back-rank mate traps a king on that row with no safe escape square.'],
 ['passed pawn','A pawn with no enemy pawns ahead of it on its file or the neighboring files. It may have a clear route to promotion.'],
 ['open file','A vertical column with no pawns from either side, which can give rooks more room to move.'],
 ['initiative','The ability to make threats that your opponent must respond to.'],
 ['forcing move','A move such as check or a major threat that limits how your opponent can safely reply.'],
 ['deflection','Forcing a defending piece away from something important that it protects.'],
 ['interference','Blocking the line between an attacking or defending piece and a target.'],
 ['overloaded','A piece that is defending too many things and may not be able to save them all.'],
 ['zugzwang','A situation where having to move makes your position worse, especially in the endgame.'],
 ['square rule','A shortcut for estimating whether a king can catch an advancing pawn before it promotes.'],
 ['castling','A special legal move that moves the king two squares toward a rook and brings that rook to the other side of the king.'],
 ['isolated pawn','A pawn with no friendly pawns on either neighboring file to support it.'],
 ['mating net','A setup in which several pieces cover the squares an enemy king would use to escape.'],
 ['prophylaxis','A preventive move that stops or weakens the opponent\'s plan before it happens.']
];
function lessonVocabulary(l){
 const text=[l.title,...l.body,...l.takeaways,l.target].join(' ').toLowerCase();
 const terms=VOCABULARY.filter(([word])=>new RegExp('\\b'+word.replace(/[-]/g,'[- ]')+'(?:s|es)?\\b','i').test(text)).slice(0,5);
 if(!terms.length)return '';
 return `<section class="lesson-vocabulary" aria-label="Chess words explained"><div class="eyebrow">CHESS WORDS IN THIS LESSON</div><h3>Know the language</h3><p class="helper">These terms appear in this lesson. You don't need to memorize them before you begin.</p><dl>${terms.map(([word,definition])=>`<div><dt>${a(word.charAt(0).toUpperCase()+word.slice(1))}</dt><dd>${a(definition)}</dd></div>`).join('')}</dl></section>`;
}
// A complete learning route: original theory + three distinct concept studies,
// two interactive demonstrations and three answer-reveal thought exercises.
function deepLessonContent(l){
 const guide=deepGuides.get(l.id);
 if(!guide)return '<div class="feedback gold">Extended lesson notes are not available on this version.</div>';
 return `<section class="deep-lesson" aria-label="Detailed chess instruction">
 <div class="deep-lesson-heading"><span class="eyebrow">IN-DEPTH STUDY</span><h3>Learn it, recognize it, use it</h3>
 <p class="helper">Spend time with each idea, then answer before opening the explanation. These are practice checks; the mastery assessment uses different positions and questions.</p></div>
 ${guide.topics.map((t,i)=>`<article class="deep-topic"><div class="deep-topic-number">${i+1}</div><div class="deep-topic-body">
 <h4>${a(t.title)}</h4><p>${a(t.explanation)}</p>
 <details class="deep-check"><summary>Think it through: ${a(t.prompt)}</summary><p>${a(t.answer)}</p></details>
 </div></article>`).join('')}
 <div class="deep-pitfall"><strong>Common mistake to avoid</strong><p>${a(guide.pitfall||'Check the opponent\'s strongest response before committing.')}</p></div>
 <div class="deep-review"><h4>Before guided practice</h4><p>Close this lesson for a moment. Try to explain the main idea out loud, describe a position where it helps, and name one case where it could fail. Then practice on the board without reading the model move first.</p></div></section>`;
}
function lessonSceneOptions(l){
 const scene=lessonScenes.get(l.id);if(!scene)return '';
 return `<div class="scene-selector" aria-label="Choose an interactive board example">
 <div class="eyebrow">BOARD WALKTHROUGHS</div>
 <p class="helper">Two different positions. Predict the next move, then press <strong>Next move</strong> and compare your idea with the explanation.</p>
 <div class="scene-tabs"><button class="scene-tab ${ui.lessonScene===0?'active':''}" data-action="select-lesson-scene" data-scene="0">1 · Core example</button>
 <button class="scene-tab ${ui.lessonScene===1?'active':''}" data-action="select-lesson-scene" data-scene="1">2 · ${a(scene.title)}</button></div>
 <p class="scene-prompt">${a(ui.lessonScene===1?scene.question:'Replay the main lesson line. Pause before each Next move and predict the best idea.')}</p>
 </div>`;
}
function loadLessonScene(index){
 if(ui.page!=='lesson'||ui.phase!=='read')return;
 const l=lessons.get(ui.id),scene=lessonScenes.get(l?.id);
 if(!l||index===1&&!scene)return;
 const choice=index===1?scene:l,flip=!!ui.board?.flip;
 ui.lessonScene=index;
 ui.board=makeBoard(exFen(choice),choice.line,'lesson');ui.board.flip=flip;
 ui.engineResult=null;render();
}
function lessonParts(l){return ['Core ideas','Detailed teaching','Core board example',...(lessonScenes.has(l.id)?['Second board example']:[]),'Recap'];}
function lessonPartReady(){
 const part=ui.lessonPart||0,b=ui.board;
 return part!==2&&!(part===3&&lessonScenes.has(ui.id))||!!b&&b.moves.length>=b.sequence.length&&b.moves.slice(0,b.sequence.length).every((m,i)=>m===b.sequence[i][0]);
}
function changeLessonPart(delta){
 const l=lessons.get(ui.id),part=ui.lessonPart||0;
 if(ui.phase!=='read'||delta>0&&!lessonPartReady())return;
 if(delta>0)ui.lessonPartsDone[part]=true;
 const target=part+delta;
 if(target>=lessonParts(l).length)return action('lesson-phase',{dataset:{phase:'practice'}});
 ui.lessonPart=Math.max(0,target);
 if(ui.lessonPart===2||ui.lessonPart===3&&lessonScenes.has(l.id))loadLessonScene(ui.lessonPart===2?0:1);
 else render();
 window.scrollTo({top:0,behavior:'smooth'});
}
function lessonPartNavigation(l){
 const parts=lessonParts(l),part=ui.lessonPart||0,ready=lessonPartReady();
 return `<nav class="lesson-part-list" aria-label="Lesson activities">${parts.map((name,i)=>`<span class="chip ${i===part?'gold':ui.lessonPartsDone?.[i]?'':'grey'}" ${i===part?'aria-current="step"':''}>${ui.lessonPartsDone?.[i]?'✓':i+1} · ${a(name)}</span>`).join('')}</nav><div class="lesson-part-next panel"><p role="status">${ready?(part===parts.length-1?'Study complete. Put these ideas into practice.':'Ready when you are. Continue to the next activity. '):'Complete the guided line on this board to unlock the next activity.'}</p><div class="btn-row">${part>0?'<button class="btn secondary" data-action="lesson-part-back">← Previous part</button>':''}<button class="btn" data-action="lesson-part-next" ${ready?'':'disabled'}>${part===parts.length-1?'Next: guided practice':'Next: '+a(parts[part+1])} →</button></div></div>`;
}
function lessonPage(){let l=lessons.get(ui.id),mod=D.modules[l.module],index=lessonOrder.indexOf(l.id),done=!!data.mastered[l.id];let qCount=lessonExercises(l).length;
 if(l.module===3&&ui.board?.kind==='lesson'&&!ui.board.player){
  const color=ui.lessonColor||([10,11,12,29,30].includes(l.id)?'Black':'White');
  prepareSide(ui.board,color);
 }
 const top=`${header(`MODULE ${l.module+1} / LESSON ${index+1}`,l.title,l.target)}<div class="btn-row" style="margin:-4px 0 18px"><span class="chip ${done?'':'gold'}">${done?'✓ Mastered':lessonExercises(l).every(q=>!!data.practiceSolved[q.id])?'✓ Practice completed · mastery pending':data.studied[l.id]?'◉ Studied · mastery pending':data.placementCredit[l.id]?'◇ Placement credit · not studied':'Not yet mastered'}</span><span class="chip grey">${l.length} min target · ${qCount} checks</span><button class="btn ghost small" data-page="curriculum">← All lessons</button></div>
 ${l.module===3&&ui.board?.kind==='lesson'?studySidePicker(ui.board.player===1?'White':'Black'):''}<div class="lesson-steps"><button class="phase ${ui.phase==='read'?'current':'done'}" data-action="lesson-phase" data-phase="read">1. Learn the concept</button><button class="phase ${ui.phase==='practice'?'current':''}" data-action="lesson-phase" data-phase="practice">2. Guided practice</button><button class="phase ${ui.phase==='mastery'?'current':''}" data-action="start-mastery">3. Mastery check</button></div>`;
 if(ui.phase==='mastery'&&ui.exam)return wrap(assessmentPage(top),'Lesson mastery assessment');
 if(ui.phase==='read'){
  const scene=lessonScenes.get(l.id);
  const part=ui.lessonPart||0;
  const body=`<div class="lesson-reading-layout"><div class="eyebrow">ACTIVITY ${part+1} OF ${lessonParts(l).length} · ${a(lessonParts(l)[part])}</div>
   <div class="lesson-time-plan"><strong>Suggested 25-minute study route</strong><span>Core ideas · 5 min</span><span>Detailed topics · 9 min</span><span>Two boards · 6 min</span><span>Recall and practice · 5 min</span></div>
   ${part===0?`<section class="panel lesson-reading-panel lesson-intro" aria-label="Lesson introduction">
    <div class="eyebrow">LEARN · CORE CONCEPTS</div>
    <h2>The key idea</h2>
    <div class="lesson-notes">${l.body.map(p=>`<p>${a(p)}</p>`).join('')}</div>
   </section>`:''}
   ${part===2||part===3&&scene?`<section class="panel lesson-reading-panel lesson-workshop" aria-label="Interactive chess walkthroughs">
    <div class="lesson-section-head"><span class="eyebrow">PRACTICE THE IDEA</span><h2>See it on the board</h2><p class="helper">Study each position, predict the next move, and use the board controls to see why it works.</p></div>
    <div class="lesson-workshop-layout">
     <div class="lesson-workshop-board"><p class="helper">${ui.lessonScene===1&&scene?a(scene.question):'Follow the main example and read each move explanation.'}</p>${boardHTML(ui.board)}${boardControls(ui.board,{engineAction:true})}${engineResponse()}</div>
     <div class="lesson-workshop-guide">
      <h3>${ui.lessonScene===1&&scene?a(scene.title):'Follow the main example'}</h3>
      <p class="helper">${ui.lessonScene===1&&scene?a(scene.question):'Before each move, identify the opponent’s threat and try to predict the next move. Then check the explanation in the move list.'}</p>
      ${ui.lessonScene===0&&l.worked?`<div class="feedback info">${a(l.worked)}</div>`:''}
      <div class="lesson-workshop-questions"><strong>As you replay, ask yourself:</strong>
       <ul><li>What changed after the last move?</li><li>What threats or useful squares appear?</li><li>What might the opponent play next?</li></ul>
      </div>
     </div>
    </div>
   </section>
   `:''}
   ${part===1?`<section class="panel lesson-reading-panel lesson-theory" aria-label="In-depth teaching">
     ${deepLessonContent(l)}
     ${lessonVocabulary(l)}
   </section>
   `:''}
   ${part===lessonParts(l).length-1?`<section class="panel lesson-reading-panel lesson-wrapup" aria-label="Lesson summary and next steps">
     <div class="eyebrow">PUT IT TOGETHER</div>
     <h2>Remember these ideas</h2>
     <div class="checklist lesson-takeaways">${l.takeaways.map(t=>`<div class="check"><span class="checkmark">✓</span><span>${a(t)}</span></div>`).join('')}</div>
     <details class="notation-help"><summary>New to chess notation? See a quick guide</summary><div class="helper"><strong>Piece letters:</strong> K = king, Q = queen, R = rook, B = bishop, N = knight. Pawns use their destination square (like e4). <strong>x</strong> means capture, <strong>+</strong> check, <strong>#</strong> checkmate, and <strong>O-O</strong> kingside castling. Select Next move on the board to see how each move works.</div></details>
     <div class="lesson-coach"><div class="eyebrow">NEXT STEP · APPLY IT</div><p class="helper" style="margin:9px 0 12px">Knowing the idea is the start. Work through the guided practice for this lesson, then prove it with an unassisted mastery check.</p><button class="btn" data-action="lesson-phase" data-phase="practice">Practice these positions →</button></div>
     <div class="lesson-references"><div class="section-label">THEORY &amp; FURTHER READING</div>${l.refs.map(ref=>{const s=D.sources.find(x=>x.id===ref);return s?`<div style="margin-bottom:7px"><a class="source-link" target="_blank" rel="noopener noreferrer" href="${a(s.url)}">${a(s.title)} ↗</a></div>`:''}).join('')}<div style="margin-top:9px"><a class="source-link" href="https://lichess.org/training/themes" target="_blank" rel="noopener noreferrer">Lichess tactical themes ↗</a></div></div>
   </section>${workshopLinks(l.id)}
  `:''}${lessonPartNavigation(l)}</div>`;
  return wrap(top+body,'Lesson');
 }
 if(ui.phase==='practice'){
  const lqs=lessonExercises(l);
  const solved=lqs.filter(e=>!!data.practiceSolved[e.id]).length;
  return wrap(top+`<div class="cols-2"><div class="panel"><div class="panel-title"><h3>Practice this lesson</h3><span class="chip">${solved}/${lqs.length} completed</span></div><p class="panel-desc">Play the positions and answer the concept check. A wrong answer can be retried, with hints available. Your mastery check will be unassisted and mainly based on making the right decisions.</p><div class="grid-lines">${lqs.map((e,i)=>`<button class="lesson-row" data-action="open-question" data-qid="${a(e.id)}"><span class="number ${data.practiceSolved[e.id]?'complete':''}">${data.practiceSolved[e.id]?'✓':i+1}</span><span class="lesson-row-main"><strong>${a(e.prompt)}</strong><p>${e.line?'Puzzle rating '+e.rating+' · '+Math.ceil(e.line.length/2)+' moves':e.kind==='board'?'Choose a move on the board':'Choose an answer'} · ${practiceOutcome(e.id)}</p></span><span class="right-detail">›</span></button>`).join('')}</div><div class="divider"></div>${lessonPracticeSummary(l)}<button class="btn secondary" data-action="start-mastery">Take mastery assessment →</button><p class="helper" style="margin-top:12px">The mastery check uses three new interactive board positions and two concept questions. Pass at least four of five, including at least two board moves, without hints. Failed skills return to practice and spaced review.</p></div><div class="panel"><h3>Lesson model position</h3><p class="panel-desc">Try the line again, or analyze this position with Stockfish.</p>${boardHTML(ui.board)}${boardControls(ui.board,{engineAction:true})}${engineResponse()}</div></div>`,'Lesson');
 }
 return wrap(top,'Lesson');
}
function qCard(e,note=''){return `<div class="panel" style="margin-bottom:16px"><div class="eyebrow">${note||(e.kind==='board'?'BOARD PRACTICE':'CONCEPT PRACTICE')} · ${e.kind==='board'?'PLAY THE MOVE':'CHOOSE AN ANSWER'}</div><h2 style="font-size:21px;margin:9px 0 12px">${a(e.prompt)}</h2>${e.kind==='mc'?'':`<p class="helper">Click a piece, then its destination. Legal destinations are highlighted.</p>`}</div>`;}
function openPractice(id,mode='practice'){const e=questions.get(id);if(!e)return;setupQuestionPreview(e);ui.practiceOrigin=ui.page==='lesson'&&ui.phase==='practice'?'lesson':(ui.page==='exercise'?ui.practiceOrigin:'practice');ui.practiceId=id;ui.lastPuzzleMoveCorrect=false;ui.phase='single';ui.exam=null;ui.page='exercise';ui.dailyDay=mode==='daily'?localDay():null;ui.usedHint=false;ui.board=questionBoard(e);ui.feedback=null;ui.feedbackGood=false;ui.showHint=false;ui.attemptWrong=0;ui.practiceOptionOrder=shuffle(e.options?.map((_,i)=>i)||[]);render();}
function nextRelevantQuestion(q){
 if(!q)return null;
 if(ui.practiceOrigin==='lesson'){
  const l=lessons.get(q.lesson),remaining=l?lessonExercises(l).filter(e=>!data.practiceSolved[e.id]&&e.id!==q.id):[];
  return remaining[0]||null;
 }
 if(ui.dailyDay!=null)return null;
 const bank=studioBank();
 return bank.find(e=>e.id!==q.id&&!data.practiceSolved[e.id])||null;
}
function practiceOutcome(id){
 const result=data.practiceSolved[id];
 return !result?'Not yet practiced':result.assisted?'Reviewed with help':'Solved on your own';
}
function lessonPracticeSummary(l){
 const list=lessonExercises(l);
 const solved=list.filter(e=>!!data.practiceSolved[e.id]).length;
 const next=list.find(e=>!data.practiceSolved[e.id]);
 const reviewed=list.filter(e=>data.practiceSolved[e.id]?.assisted).length;
 const done=!!data.mastered[l.id];
 return `<div class="lesson-coach"><div class="eyebrow">YOUR PRACTICE PLAN</div>
  <h3 style="margin-top:7px">${done?'Mastery achieved':solved===list.length?'Practice complete — ready to test':'Build confidence one position at a time'}</h3>
  <p class="helper">${solved} of ${list.length} exercises practiced: ${solved-reviewed} solved on your own, ${reviewed} reviewed with help. Both count as practice. The mastery check is separate and does not give hints.</p>
  <div class="progress-bar"><span style="width:${percent(solved,list.length)}%"></span></div>
  <div class="btn-row" style="margin-top:14px">
   ${next?`<button class="btn" data-action="open-question" data-qid="${a(next.id)}">Practice next position →</button>`:`<button class="btn" data-action="start-mastery">Take mastery check →</button>`}
   <button class="btn ghost small" data-page="practice" data-filter="foundation">Extra beginner drills</button>
  </div></div>`;
}
function practiceQuestion(){const q=questions.get(ui.practiceId);if(!q)return practicePage();const l=lessons.get(q.lesson);
 const order=ui.practiceOptionOrder||q.options?.map((_,i)=>i)||[];
 let controls=q.kind==='mc'?`<div class="options">${order.map((orig,i)=>`<button class="puzzle-option ${ui.feedback&&orig===q.answer?'correct':''}" data-action="choose-question" data-choice="${orig}" ${ui.feedback?'disabled':''}><span class="letter">${String.fromCharCode(65+i)}</span>${a(q.options[orig])}</button>`).join('')}</div>`:boardHTML(ui.board);
 const next=nextRelevantQuestion(q);
 let follow=`<div class="btn-row" style="margin-top:14px">${!ui.feedback?`<button class="btn ghost small" data-action="hint">${ui.showHint?'Hide hint':'Show a hint'}</button>${ui.attemptWrong>=2&&ui.dailyDay==null?`<button class="btn ghost small" data-action="reveal-answer">Show explanation</button>`:''}`:`${next?`<button class="btn" data-action="open-question" data-qid="${a(next.id)}">Next practice position →</button>`:ui.practiceOrigin==='lesson'?`<button class="btn" data-action="start-mastery" data-id="${q.lesson}">Take mastery check →</button>`:`<button class="btn" data-page="practice" data-filter="${a(ui.filter)}">Back to practice →</button>`}`}<button class="btn ghost small" data-action="return-lesson-practice" data-id="${q.lesson}">Lesson practice overview</button></div>`;
 wrap(`${header(ui.dailyDay!=null?'DAILY CHALLENGE':q.opening||'PRACTICE · '+l.title,q.variation||(q.line?'Calculate the continuation':'Apply the idea'),q.line?'Puzzle rating '+q.rating+' · '+Math.min(Math.floor(ui.board.moves.length/2)+1,Math.ceil(q.line.length/2))+' of '+Math.ceil(q.line.length/2)+' player moves':'Try a move, or ask for a hint.')}
 <div class="layout-board"><div>${q.kind==='mc'?conceptOrBoard(q):controls}${q.kind==='board'&&ui.feedbackGood?`<div class="feedback">Your move has been played on the board.</div>`:''}</div><div>${qCard(q)}${q.line&&ui.board.moves.length&&!ui.feedback?`<div class="feedback info" role="status">Played ${a(ui.board.labels.join(' '))}. Your move.</div>`:''}${q.kind==='mc'?controls:''}${ui.showHint&&!ui.feedback?`<div class="feedback gold">Hint: ${a(ui.board.hintText||q.hint)}</div>`:''}${ui.attemptWrong&&!ui.feedback&&!ui.lastPuzzleMoveCorrect?`<div class="feedback bad">Not quite. Recheck the position and try another idea. ${ui.attemptWrong>=2&&ui.dailyDay==null?'You can reveal the answer now.':''}</div>`:''}${ui.feedback?`<div class="feedback ${ui.feedbackGood?'':'gold'}">${a(ui.feedback)}</div>`:''}${follow}</div></div>`,'Practice');
}

function questionPreviewMoves(q){
 const after=q.fen&&typeof q.fen==='object'&&Array.isArray(q.fen.after)?q.fen.after:null;
 if(after)return after.slice();
 // Parse only a numbered, legal sequence beginning with White's first move.
 // Stop at the first word that is not a legal move; never include an answer option.
 const marker=q.prompt.match(/(?:^|[\s,(])1\.\s*(?!\.)([a-hKQRBNO])/);
 if(!marker)return [];
 const start=marker.index+marker[0].indexOf('1.');
 const source=q.prompt.slice(start).replace(/\d+\.(?:\.\.)?/g,' ');
 const tokens=source.trim().split(/\s+/);
 let state=C.parseFen(C.START_FEN),out=[];
 for(const raw of tokens){
  const token=raw.replace(/^[("']+|[,.?!;:)"']+$/g,'');
  if(!token)continue;
  const move=C.legal(state).find(m=>C.san(state,m).replace(/[+#]/g,'')===token.replace(/[+#]/g,''));
  if(!move)break;
  out.push(C.uci(move));state=C.apply(state,move);
 }
 return out;
}
function setupQuestionPreview(q){
 const moves=questionPreviewMoves(q);
 if(!moves.length){ui.preview=null;return;}
 try{const states=[C.parseFen(C.START_FEN)];for(const u of moves){const prior=states[states.length-1],move=C.fromUci(prior,u);if(!move)throw Error('Illegal preview move');states.push(C.apply(prior,move));}ui.preview={moves,index:moves.length,states};}
 catch(e){ui.preview=null;}
}
function questionReplay(){
 const p=ui.preview;if(!p)return '';
 const state=p.states[p.index],prior=p.index?p.states[p.index-1]:null,move=prior?C.fromUci(prior,p.moves[p.index-1]):null;
 const sample={history:[state],selected:-1,last:move?[move[0],move[1]]:null,flip:false};
 const labels=p.moves.map((u,i)=>{const m=C.fromUci(p.states[i],u);return m?C.label(p.states[i],m):u;});
 return `<div class="question-replay"><div class="eyebrow">POSITION REPLAY · ANSWER NOT SHOWN</div>${boardHTML(sample,{viewOnly:true})}
 <div class="btn-row" style="margin-top:10px"><button class="btn ghost small" data-action="preview-start" ${p.index===0?'disabled':''}>|← Start</button><button class="btn ghost small" data-action="preview-back" ${p.index===0?'disabled':''}>← Back</button><button class="btn secondary small" data-action="preview-next" ${p.index===p.moves.length?'disabled':''}>Next →</button><button class="btn ghost small" data-action="preview-end" ${p.index===p.moves.length?'disabled':''}>End →|</button></div>
 <div class="move-list">${labels.map((t,i)=>`<button class="move ${p.index===i+1?'active':''}" data-action="preview-jump" data-ply="${i+1}">${a(t)}</button>`).join('')}</div>
 <p class="helper" style="margin-top:8px">Replay the moves supplied in the prompt without revealing the answer.</p></div>`;
}

function conceptOrBoard(q){if(ui.preview&&q.kind==='mc')return questionReplay();if(ui.preview&&q.kind==='board')return boardHTML(ui.board)+`<details style="margin-top:12px"><summary class="helper" style="cursor:pointer">Replay how this position arose (no answer shown)</summary>${questionReplay()}</details>`;return q.kind==='mc'&&exFen(q)===C.START_FEN?`<div class="concept-card"><div class="concept-glyph">♞</div><div class="eyebrow">CHESS REASONING</div><h3>Think before choosing</h3><p class="helper">Apply what you learned. The question, not an unrelated board, is your focus here.</p></div>`:boardHTML(ui.board);}
function schedule(qid,correct,hinted=false){const prior=data.review[qid]||{streak:0,interval:1};const streak=(correct&&!hinted)?prior.streak+1:0;const intervals=[1,1,3,7,14,30,60];const days=intervals[Math.min(streak,intervals.length-1)];data.review[qid]={streak,interval:days,due:now()+days*86400000,seen:(prior.seen||0)+1};save();}
function solvePractice(good,explanation,assisted=false){const id=ui.practiceId;if(good){ui.feedback=explanation;ui.feedbackGood=!assisted;if(!data.practiceSolved[id]||data.practiceSolved[id].assisted||!assisted)data.practiceSolved[id]={at:now(),assisted:!!assisted};const lesson=lessons.get(questions.get(id)?.lesson);if(lesson&&lessonExercises(lesson).every(e=>data.practiceSolved[e.id]))data.completed[lesson.id]={at:now()};schedule(id,!assisted,assisted);}else{ui.attemptWrong++;practiceMissHint();schedule(id,false);save();}render();}
function startAssessment(kind,id=null){
 let items;
 if(kind==='placement'){
  const picks=[1,2,3,4,5,6,7,9,10,11,12,14,15,16,17,18,20,21,24,27,28,29,30,31,35,36,37,38,39,40];
  items=picks.map(lid=>lessons.get(lid)).filter(Boolean).map(l=>l.exercises.find(e=>e.kind==='board')||l.exercises[0]);
  // 30 positions/knowledge checks, shorter when appropriate; 2–3 per domain.
  items=[1,2,3,4,5,6,7,9,10,11,12,14,15,17,18,20,21,24,27,29,30,31,35,36,37,39,40].map(id=>lessons.get(id).exercises[0]);
 }else{
  const l=lessons.get(Number(id));if(!l)return;if(!canResume(l.id))return;
  // Assessment is a transfer test, NOT a replay of guided practice.
  // Four new conceptual scenarios come first, then one new interactive move.
  const independent=masteryConcepts.filter(q=>q.lesson===l.id).slice(0,2);
  const applied=[...masteryBoards.filter(q=>q.lesson===l.id),...boardDrills.mastery.filter(q=>q.lesson===l.id)];
  if(independent.length!==2||applied.length!==3){
   ui.notice='This lesson’s independent mastery test is unavailable. Guided practice is still available.';
   return render();
  }
  items=[applied[0],independent[0],applied[1],independent[1],puzzles.find(q=>q.group==='exam'&&q.lesson===l.id)];
 }
 ui.exam={kind,lessonId:id,items,index:0,results:[],answered:null,showReview:false};ui.page=kind==='placement'?'placement':'lesson';if(kind==='mastery')ui.phase='mastery';setupExamBoard();render();
}
function setupExamBoard(){const q=ui.exam?.items[ui.exam.index];if(q)setupQuestionPreview(q);else ui.preview=null;ui.board=q?questionBoard(q):null;if(ui.exam)ui.exam.optionOrder=shuffle(q?.options?.map((_,i)=>i)||[]);ui.feedback=null;ui.feedbackGood=false;}
function submitExam(good){const exam=ui.exam;if(!exam||exam.answered!==null)return;const q=exam.items[exam.index];exam.answered=good;exam.results.push({id:q.id,ok:good});if(!good)schedule(q.id,false);render();}
function nextExam(){const x=ui.exam;if(!x||x.answered===null)return;x.index++;x.answered=null;if(x.index>=x.items.length){finishAssessment();return;}setupExamBoard();render();}
function finishAssessment(){const ex=ui.exam;if(!ex)return;
 ex.showReview=true;
 const score=ex.results.filter(x=>x.ok).length,total=ex.results.length,ratio=score/total;
 if(ex.kind==='mastery'){
  const l=lessons.get(ex.lessonId),boardCorrect=ex.results.filter(r=>questions.get(r.id)?.kind==='board'&&r.ok).length;
  ex.passed=ratio>=.8&&boardCorrect>=2;
  data.attempts[l.id]=[...(data.attempts[l.id]||[]),{time:now(),correct:score,total,passed:ex.passed}].slice(-20);
  if(ex.passed){data.mastered[l.id]={at:now(),score,total};data.studied[l.id]=data.studied[l.id]||now();data.completed[l.id]=data.completed[l.id]||{at:now()};data.lastLesson=nextLesson();}
  // Any incorrect items are already scheduled; correctly answered items get delayed retention checks too.
  for(const r of ex.results){if(r.ok)schedule(r.id,true);}
 }else{
  const byMod=D.modules.map((m,mod)=>{
   const results=ex.results.filter(r=>lessons.get(questions.get(r.id).lesson)?.module===mod);
   return {module:mod,correct:results.filter(r=>r.ok).length,total:results.length};
  });
  data.placement={at:now(),correct:score,total,domains:byMod};
  // Limited exemption: only an excellent, fully correct foundation section can credit its first lesson.
  if(byMod[0].total>=3&&byMod[0].correct===byMod[0].total){data.placementCredit[1]={at:now(),reason:'Unassisted placement'};}
  if(byMod[1].total>=3&&byMod[1].correct===byMod[1].total&&data.placementCredit[1]){data.placementCredit[2]={at:now(),reason:'Unassisted placement'};}
 }
 save();render();
}
function assessmentPage(pre=''){
 const x=ui.exam;if(!x)return '';
 if(x.showReview){const correct=x.results.filter(v=>v.ok).length;
  return `${pre}<div class="panel" style="max-width:830px"><div class="eyebrow">${x.kind==='placement'?'PLACEMENT RESULTS':'MASTERY RESULTS'}</div><h1 style="margin:10px 0">${x.kind==='mastery'?(x.passed?'Lesson mastered!':'Review and retry'): 'Your starting-point assessment'}</h1><div style="font:800 49px var(--head);color:var(--green2);margin:12px 0">${correct}/${x.results.length}</div><p class="panel-desc">${x.kind==='placement'?'This diagnostic identifies familiar ideas. It is not an official chess rating, and only very strong foundational performance earns limited placement credit.':x.passed?'You demonstrated this lesson without hints. Its concepts will appear again in spaced review.':'This check requires at least 80% overall and at least two correct board moves. Practice the missed ideas and try again. No penalty for repeating.'}</p>${x.kind==='placement'?`<div class="grid-lines">${data.placement.domains.map(b=>`<div>${renderBars(D.modules[b.module].name,b.correct,b.total)}</div>`).join('')}</div>`:''}
 <div class="section-label">YOUR ANSWERS</div><div class="grid-lines">${x.results.map(v=>`<div class="mini-panel"><span class="chip ${v.ok?'':'red'}">${v.ok?'✓ Correct':'✕ Review'}</span><p class="helper" style="margin-top:8px">${a(questions.get(v.id).prompt)}</p>${!v.ok?`<p style="font-size:12px;margin-top:8px">${a(questions.get(v.id).explanation)}</p>`:''}</div>`).join('')}</div>
 <div class="btn-row" style="margin-top:20px">${x.kind==='placement'?`<button class="btn" data-page="curriculum">Go to your course →</button>`:`<button class="btn" data-page="lesson" data-id="${x.lessonId}">${x.passed?'Continue learning →':'Return to lesson →'}</button><button class="btn secondary" data-action="start-mastery" data-id="${x.lessonId}">Retry this assessment</button>`}</div></div>`;
 }
 const q=x.items[x.index];
 const answered=x.answered!==null;
 const order=x.optionOrder||q.options?.map((_,i)=>i)||[];
 const controls=q.kind==='mc'?`<div class="options">${order.map((orig,i)=>`<button class="puzzle-option ${answered&&orig===q.answer?'correct':''}" data-action="exam-choice" data-choice="${orig}" ${answered?'disabled':''}><span class="letter">${'ABCD'[i]}</span>${a(q.options[orig])}</button>`).join('')}</div>`:`<p class="helper">Move the piece on the board. Only the first attempted move counts in an unassisted assessment.</p>`;
 const title=x.kind==='placement'?'Placement assessment':'Lesson mastery assessment';
 const progressMeter=x.items.map((q,i)=>`<span class="${i<x.results.length?(x.results[i].ok?'good':'wrong'):''}"></span>`).join('');
 return `${pre||header('DIAGNOSTIC','Find your strengths','Answer without hints. Your score will help choose a sensible starting point.')}
 <div class="cols-2"><div class="panel">${x.kind==='mastery'?'<p class="helper">Three new board positions and two concept questions. No hints or engine evaluation.</p>':''}<div class="eyebrow">QUESTION ${x.index+1} OF ${x.items.length}</div><div class="test-meter">${progressMeter}</div><h2 style="margin:15px 0">${a(q.prompt)}</h2>${q.kind==='mc'?controls:''}${answered?`<div class="feedback ${x.answered?'':'bad'}">${x.answered?'✓ Correct.':'Not quite.'} ${a(q.explanation)}</div><button class="btn" data-action="exam-next">${x.index===x.items.length-1?'See my results →':'Next question →'}</button>`:'<p class="helper" style="margin-top:10px">Choose carefully. No hints in assessments.</p>'}</div><div><div class="panel"><div class="eyebrow">${q.kind==='board'?'INTERACTIVE POSITION':'CONCEPT CHECK'}</div>${conceptOrBoard(q)}</div>${x.kind==='placement'?'<p class="helper">This assessment covers a broad range of topics, so tougher questions are normal.</p>':''}</div></div>`;
}
function placement(){if(ui.exam?.kind==='placement')return wrap(assessmentPage(),'Placement');const previous=data.placement;
 wrap(`${header('PERSONALIZED ENTRY','Placement assessment','An unassisted diagnostic helps locate your strengths. It is not an official chess rating.')}
 <div class="cols-2"><div class="panel"><div class="eyebrow">HOW IT WORKS</div><h2 style="margin:10px 0">Check your starting point</h2><p class="panel-desc">27 questions across tactical awareness, openings, middlegames, endgames and review habits. Most questions involve selecting an answer, with some moves played on the board. Take your time; no hints or penalties.</p><div class="checklist"><div class="check"><span class="checkmark">✓</span>Use the results to see weaker subject areas.</div><div class="check"><span class="checkmark">✓</span>Excellent foundational results can unlock limited placement credit.</div><div class="check"><span class="checkmark">✓</span>Every later lesson requires independent mastery.</div></div><div class="btn-row" style="margin-top:22px"><button class="btn" data-action="start-placement">${previous?'Retake assessment':'Begin assessment'} →</button><button class="btn ghost" data-page="curriculum">Browse curriculum</button></div></div><div class="panel"><h3>Previous result</h3>${previous?`<div class="value" style="font:800 42px var(--head);margin:13px 0">${previous.correct}/${previous.total}</div>${previous.domains.map(d=>renderBars(D.modules[d.module].name,d.correct,d.total)).join('')}`:'<p class="panel-desc">No assessment taken yet. You can still start at Lesson 1.</p>'}</div></div>`,'Placement');}
function renderPracticeFilters(){return [['puzzles','Puzzles'],['foundation',`★ Foundation (${foundation.length})`],['all','All skills'],['due',`Due reviews (${dueCount()})`],['tactics','Tactics'],['opening','Openings'],['endgame','Endgames'],['mistakes',`My game mistakes (${data.journal.length})`]].map(([id,label])=>`<button class="btn ${ui.filter===id?'active':'ghost'} small" data-action="practice-filter" data-filter="${id}">${label}</button>`).join('');}
function studioBank(){
 const moduleOf=q=>lessons.get(q.lesson).module;
 const graded=puzzles.filter(q=>q.group==='lesson');
 switch(ui.filter){
 case 'puzzles':return graded;
 case 'foundation':return [...graded.slice(0,5),...foundation];
 case 'due':return Object.keys(data.review).filter(id=>data.review[id].due<=now()).map(id=>questions.get(id)).filter(Boolean);
 case 'opening':return puzzles.filter(q=>q.group==='opening'&&q.opening===(ui.practiceOpening||'Italian Game'));
 case 'tactics':return [...graded,...practiceBank].filter(q=>moduleOf(q)===1);
 case 'endgame':return [...graded,...practiceBank].filter(q=>moduleOf(q)===5);
 case 'mistakes':return [];
 default:return [...graded,...practiceBank];
 }
}
function practicePage(){
 const bank=studioBank();
 const journalDue=ui.filter==='due'?data.journal.filter(m=>data.review[m.id]?.due<=now()):[];
 wrap(`${header('PRACTICE STUDIO','Train what matters','Choose specific skills or work through reviews scheduled from your mistakes. Most activities are interactive board positions.')}
 ${ui.filter==='foundation'?`<div class="panel" style="margin-bottom:14px"><span class="chip gold">BEGINNER TRAINING · ${foundation.filter(e=>data.practiceSolved[e.id]).length}/${foundation.length} PRACTICED</span><h2 style="margin:12px 0 7px">Practice skills that decide real games</h2><p class="panel-desc">Short, visually grounded questions about hanging queens, blunder checks, king safety, and passed pawns. Some positions are reconstructed from actual anonymized game records. These drills reinforce the 40-lesson course; they do not count as unassisted lesson mastery.</p><div class="btn-row"><button class="btn ghost small" data-page="lesson" data-id="1">Review blunder-prevention lesson</button><button class="btn ghost small" data-page="analyze">Analyze a PGN →</button></div></div>`:''}
 ${dailyCard()}<div class="panel"><h2>Board workshops</h2>${workshopLinks()}${workButton('mixed','','Start mixed review')}</div><div class="toolbar">${renderPracticeFilters()}</div>
 ${ui.filter==='opening'?`<div class="panel"><label for="opening-practice">Practice an opening</label> <select id="opening-practice">${[...new Set(puzzles.filter(q=>q.opening).map(q=>q.opening))].map(label=>`<option ${label===(ui.practiceOpening||'Italian Game')?'selected':''}>${a(label)}</option>`).join('')}</select><p class="helper">Each position starts after your opponent’s last move in a real game.</p></div>`:''}
 ${ui.filter==='mistakes'?`${data.journal.length?`<div class="grid-lines">${data.journal.slice().reverse().map((m,i)=>`<div class="review-item"><div><span class="chip red">${a(m.label)} · −${m.loss} cp</span><p>${a(m.title)}</p><p class="helper">${a(m.explanation)}</p></div><button class="btn secondary small" data-action="journal-puzzle" data-jid="${a(m.id)}">Retry position →</button></div>`).join('')}</div>`:`<div class="empty"><div class="symbol">♞</div><h3>No game mistakes saved yet</h3><p>Import a PGN under Analyze games, run a Stockfish review, then save a missed position for practice.</p><button class="btn" data-page="analyze">Import a game →</button></div>`}`:
 (bank.length||journalDue.length)?`<div class="grid-lines">${journalDue.map(m=>`<div class="review-item"><div><span class="chip gold">GAME REVIEW · ${a(m.label)}</span><p>${a(m.title)}</p></div><button class="btn secondary small" data-action="journal-puzzle" data-jid="${a(m.id)}">Retry position →</button></div>`).join('')}${bank.map(e=>`<div class="review-item"><div style="min-width:0"><span class="chip ${data.practiceSolved[e.id]?'':'grey'}">${e.kind==='board'?'BOARD MOVE':'CONCEPT'} · ${a(e.id)}</span><p style="margin-top:8px;font-weight:700">${a(e.variation||e.prompt)}</p><p class="helper">${e.line?a((e.opening||lessons.get(e.lesson).title)+" · Puzzle rating "+e.rating+" · "+Math.ceil(e.line.length/2)+" moves"):a(lessons.get(e.lesson).title)} ${data.practiceSolved[e.id]?'· Practiced':''}</p></div><button class="btn secondary small" data-action="open-question" data-qid="${a(e.id)}">Practice →</button></div>`).join('')}</div>`:`<div class="empty"><div class="symbol">✓</div><h3>Nothing due right now</h3><p>Continue your course or choose another practice category. Reviews automatically come back after one, three, seven and more days.</p><button class="btn" data-page="curriculum">Browse lessons</button></div>`}
 `,'Practice');
}
function sourcePage(){wrap(`${header('CITABLE CHESS THEORY','Know where the material comes from','Opening moves and teaching methods are grounded in established resources. Explanations and exercises in Chess Academy are original; references do not imply endorsement.')}
 <div class="panel"><h2>Original coursebook</h2><p class="panel-desc">The previous Volume 1 reference coursebook is included for optional offline study. The interactive course expands beyond it.</p><a class="source-link" href="coursebook.pdf" target="_blank" rel="noopener">Open the coursebook PDF ↗</a></div><div class="panel"><h2>Learning approach</h2><p class="panel-desc">Progressively harder motifs, guided demonstration, unassisted practice and spaced repetition draw on established chess teaching methods such as the Steps Method and online training platforms. Stockfish moves provide calculation, not automatic human-quality teaching.</p></div><div class="src-list">${D.sources.map(s=>`<div class="src"><div><span class="source-no">${a(s.id)}</span><strong>${a(s.title)}</strong></div><p>${a(s.about)}</p><a href="${a(s.url)}" target="_blank" rel="noopener noreferrer">Read the source ↗</a></div>`).join('')}</div>
 <div class="panel" style="margin-top:20px"><h3>Engine license</h3><p class="panel-desc">Stockfish.js 19 is distributed under the GNU General Public License version 3 (GPLv3). The unmodified JavaScript and WebAssembly binaries in this package are from the files you supplied. Consult THIRD_PARTY_NOTICES.md, LICENSE-GPL-3.0.txt and the Stockfish.js source repository for license and corresponding source.</p><a target="_blank" rel="noopener noreferrer" href="https://github.com/nmrugg/stockfish.js">View Stockfish.js source ↗</a></div>`,'Theory & sources');}
function openingLines(){return [
 {id:'italian',name:'Italian Game',side:'White',intro:'Natural development, pressure on f7, and the c3–d4 break.',type:'Open games',line:['e2e4','e7e5','g1f3','b8c6','f1c4','f8c5','c2c3','g8f6','d2d3'],ideas:['Develop the knight with pressure on e5','Bring bishop to c4 to influence f7','Prepare d4 with c3 and protect e4'],ref:'S05'},
 {id:'scotch',name:'Scotch Game',side:'White',intro:'An early central break and an open game.',type:'Open games',line:['e2e4','e7e5','g1f3','b8c6','d2d4','e5d4','f3d4'],ideas:['Push d4 early','Accept more open central lines','Develop quickly rather than hunting pawns'],ref:'S03'},
 {id:'ruy',name:'Ruy Lopez',side:'White',intro:'Pressure on the e5 defender and flexible long-term play.',type:'Open games',line:['e2e4','e7e5','g1f3','b8c6','f1b5','a7a6','b5a4','g8f6','e1g1'],ideas:['Pressure the c6 knight','Maintain central tension','Castle and build pressure'],ref:'S03'},
 {id:'london',name:'London System',side:'White',intro:'A solid d4-based setup with early bishop development.',type:'Queen pawn',line:['d2d4','d7d5','g1f3','g8f6','c1f4','e7e6','e2e3'],ideas:['Develop bishop before closing the chain','React to the opponent instead of playing automatically','Build a safe king and sound center'],ref:'S03'},
 {id:'qg',name:'Queen’s Gambit',side:'White',intro:'Challenge the d5 pawn and learn central pawn tension.',type:'Queen pawn',line:['d2d4','d7d5','c2c4','e7e6','b1c3','g8f6'],ideas:['Challenge the central d5 pawn','Develop knights behind pawn support','Choose when to resolve tension'],ref:'S07'},
 {id:'caro',name:'Caro-Kann',side:'Black',intro:'Support ...d5 with ...c6 and develop a sound structure.',type:'vs 1.e4',line:['e2e4','c7c6','d2d4','d7d5','b1c3','d5e4','c3e4','c8f5'],ideas:['Support ...d5','Activate light-squared bishop before ...e6','Use safe central pressure'],ref:'S06'},
 {id:'french',name:'French Defense',side:'Black',intro:'Use ...e6 and ...d5 to challenge the central pawn chain.',type:'vs 1.e4',line:['e2e4','e7e6','d2d4','d7d5','b1c3','g8f6','e4e5'],ideas:['Challenge the e4 pawn','Prepare pawn breaks against White’s chain','Understand the c8 bishop challenge'],ref:'S03'},
 {id:'sicilian',name:'Sicilian Defense',side:'Black',intro:'Asymmetrical central struggle and unbalanced positions.',type:'vs 1.e4',line:['e2e4','c7c5','g1f3','d7d6','d2d4','c5d4','f3d4','g8f6'],ideas:['Challenge d4 from the flank','Understand asymmetric structure','Avoid memorizing sharp branches without understanding'],ref:'S03'},
 {id:'qgd',name:'Queen’s Gambit Declined',side:'Black',intro:'Reinforce d5 with ...e6 and develop solidly.',type:'vs 1.d4',line:['d2d4','d7d5','c2c4','e7e6','b1c3','g8f6','c1g5','f8e7'],ideas:['Support d5','Develop and castle','Prepare a timely ...c5 break'],ref:'S07'},
 {id:'slav',name:'Slav Defense',side:'Black',intro:'Support the center with ...c6 while retaining bishop options.',type:'vs 1.d4',line:['d2d4','d7d5','c2c4','c7c6','g1f3','g8f6'],ideas:['Use ...c6 to reinforce d5','Retain light-bishop flexibility','Know when ...dxc4 is playable'],ref:'S07'}
 ];}
const workshops=window.BOARD_WORKSHOPS,pairs=window.POSITION_PAIRS;
function workshopLinks(lesson){
 const links=[];
 for(const [key,item] of Object.entries(workshops)){
  if(!lesson||item.lessons.includes(lesson))links.push(workButton('model',key,item.title));
 }
 for(const [key,item] of Object.entries(pairs)){
  if(!lesson||item.lessons.includes(lesson))links.push(workButton('pair',key,item.title));
 }
 return links.length?`<div class="btn-row" style="margin:12px 0">${links.join('')}</div>`:'';
}
function workButton(mode,key,label){
 return `<button class="btn secondary small" data-action="work-start" data-mode="${mode}" data-key="${a(key)}">${a(label)} →</button>`;
}
function startWorkshop(mode,key,color='White'){
 ui.exam=null;ui.page='workshop';ui.work={mode,key,index:0,feedback:'',done:false};
 const w=ui.work;
 if(mode==='mixed'){
  const due=Object.keys(data.review).filter(id=>data.review[id].due<=now()&&questions.get(id)?.kind==='board');
  const journal=shuffle(data.journal).slice(0,1).map(m=>({...m,answer:m.best,topic:'Your game'}));
  const learned=puzzles.filter(q=>q.group==='lesson'&&(data.studied[q.lesson]||data.practiceSolved[q.id]));
  const pool=learned.length>=4?learned:puzzles.filter(q=>q.group==='lesson'&&q.rating<=1250);
  const candidates=[...due.sort((a,b)=>data.review[a].due-data.review[b].due).map(id=>questions.get(id)),...shuffle(pool)];
  const unique=[...new Map(candidates.map(q=>[q.id,q])).values()];
  w.queue=shuffle([...unique.slice(0,5-journal.length),...journal]);
  setReviewBoard();
 }else if(mode==='pair')ui.board=makeBoard(pairs[key].positions[0],[],'workshop');
 else {
  const model=workshops[key];
  ui.board=makeBoard(C.START_FEN,model.moves.split(' ').map((m,i)=>[m,model.stops[i]?.[1]||model.notes[i]]),'workshop');
  prepareSide(ui.board,color);w.color=color;
 }
 render();
}
function setReviewBoard(){
 const w=ui.work,q=w.queue[w.index];
 ui.board=questionBoard(q);w.missed=false;w.feedback='';w.done=false;
}
function workshopPage(){
 const w=ui.work,b=ui.board,model=workshops[w.key],pair=pairs[w.key],ply=b.moves.length;
 let title,prompt,button='';
 if(w.mode==='mixed'){
  title='Mixed review';
  if(w.index===w.queue.length)return wrap(header('PRACTICE','Review complete',w.queue.length+' positions reviewed.')+workButton('mixed','','Another set'),'Mixed review');
  const q=w.queue[w.index];
  prompt='Position '+(w.index+1)+' of '+w.queue.length+' · '+(bs(b).t===1?'White':'Black')+' to move. Find a strong continuation.';
  if(w.done){prompt=q.topic||lessons.get(q.lesson)?.title||'Review';button=advanceButton('Next position');}
 }else if(w.mode==='pair'){
  title=pair.title;prompt=[pair.prompt,pair.second,pair.response][w.index];
  if(w.done){prompt='Comparison complete';button=workButton('mixed','','Mixed review');}
  else if(w.index===0&&ply)button=advanceButton('Compare the second position');
 }else{
  title=model.title;
  prompt=model.stops[ply]?.[0]||model.notes[ply]||'Follow the next move on the board.';
  if(ply===b.sequence.length){prompt='Study complete';button=w.key==='italian'?workButton('pair','center',pairs.center.title):workButton('mixed','','Mixed review');}
  else if(!model.stops[ply])prompt+=' Follow the arrow by moving the piece.';
 }
 wrap(`${header('BOARD WORKSHOP',title,'')}${w.mode==='model'?studySidePicker(w.color):''}<div class="layout-board"><div>${boardHTML(b)}</div><div class="panel"><h2>${a(prompt)}</h2>
 ${w.mode==='model'&&ply?`<div class="feedback info">${studyRound(b)}</div>`:''}
 ${w.feedback?`<p class="feedback info" role="status">${a(w.feedback)}</p>`:''}
 ${b.labels.length?`<p class="helper">Played: ${a(b.labels.join(' '))}</p>`:''}
 <div class="btn-row">${button}${w.mode==='mixed'&&!w.done?'<button class="btn secondary" data-action="work-hint">Show hint</button><button class="btn ghost small" data-action="work-retry">Restart position</button>':''}${w.mode==='model'&&model.stops[ply]&&!guidedMove(b)?'<button class="btn secondary" data-action="work-arrow">Show a move arrow</button>':''}<button class="btn ghost small" data-page="practice">Back to practice</button></div>${w.key==='opera'?'<p class="helper"><a href="https://www.chessranger.com/learn/games/morphy-opera-game" target="_blank" rel="noopener">Historical game score ↗</a></p>':''}</div></div>`,'Board workshop');
}
function advanceButton(label){return `<button class="btn" data-action="work-next">${label} →</button>`;}
function workshopNext(){
 const w=ui.work,b=ui.board;
 if(w.mode==='mixed'){
  if(!w.done)return;
  if(++w.index<w.queue.length)setReviewBoard();
 }else if(w.mode==='pair'){
  if(w.index!==0||!b.moves.length)return;
  w.index=1;ui.board=makeBoard(pairs[w.key].positions[1],[],'workshop');w.feedback='';
 }else{
  const ply=b.moves.length,step=b.sequence[ply];if(!step)return;
  workshopMove(C.fromUci(bs(b),step[0]));return;
 }
 render();
}
function workshopMove(m){
 const w=ui.work,b=ui.board,ply=b.moves.length;
 if(w.done)return;
 const model=workshops[w.key],pair=pairs[w.key],q=w.queue?.[w.index];
 if(w.mode==='pair'&&w.index===0&&ply)return;
 const expected=w.mode==='model'?b.sequence[ply]?.[0]:w.mode==='pair'?(w.index===2?pair.reply:pair.move):(q.line?.[ply]||q.answer);
 if(!expected)return;
 const san=C.san(bs(b),m);
 const next=C.apply(bs(b),m),alternativeMate=q?.line&&C.checked(next)&&!C.legal(next).length;
 if(C.uci(m)!==expected&&!alternativeMate){
  b.selected=-1;b.pending=null;w.missed=true;w.showArrow=true;w.feedback=san+' is legal. '+(w.mode==='model'?'Look again at the plan, or follow the move arrow.':w.mode==='pair'?'Look at the squares named in the prompt.':'That is not the saved solution. The position has stayed the same; try another move, or use Show hint. You can drag a piece or click it and its destination.');if(w.mode==='mixed'){
   b.hintMisses=(b.hintMisses||0)+1;
   if(b.hintMisses>=2)w.feedback+=' Hint: '+pieceHint(q,b);
  }
  return render();
 }
 applyBoardMove(b,m,false);
 if(w.mode==='model'){
  autoReply(b);w.showArrow=false;w.feedback='';w.done=b.moves.length===b.sequence.length;
  if(w.done&&w.key==='italian')scheduleTransfer();
 }else if(w.mode==='pair'){
  if(w.index===0)w.feedback=pair.first;
  else if(w.index===1){w.index=2;b.flip=true;w.feedback='Now play the reply as Black.';}
  else{w.done=true;w.feedback=pair.finish;if(w.key==='center')scheduleTransfer();}
 }else if(q.line&&!alternativeMate&&b.moves.length<q.line.length){
  applyBoardMove(b,C.fromUci(bs(b),q.line[b.moves.length]),false);w.feedback='Your opponent replied '+b.labels.at(-1)+'. Continue the line.';
 }else{
  w.done=true;w.feedback=q.explanation||'Review complete.';schedule(q.id,!w.missed);
 }
 render();
}
function scheduleTransfer(){
 const id='italian-transfer';
 if(!data.review[id]){data.review[id]={streak:0,interval:3,due:now()+3*86400000,seen:0};save();}
}
function studySidePicker(side){
 return `<div class="btn-row" aria-label="Choose your side"><span>Play as</span> ${['White','Black'].map(color=>`<button class="btn small ${color===side?'active':'ghost'}" aria-pressed="${color===side}" data-action="study-side" data-side="${color}">${color}</button>`).join('')}</div>`;
}
function autoReply(b){
 const step=b.sequence[b.moves.length];
 if(step&&bs(b).t!==b.player)applyBoardMove(b,C.fromUci(bs(b),step[0]),false);
}
function prepareSide(b,color){
 b.player=color==='Black'?-1:1;b.flip=b.player===-1;autoReply(b);
}
function studyRound(b){
 const end=b.moves.length;
 if(!end)return '';
 const lastWasPlayer=b.history[end-1].t===b.player;
 const start=lastWasPlayer?end-1:Math.max(0,end-2);
 return b.labels.slice(start).map((label,i)=>{
  const ply=start+i,who=b.history[ply].t===b.player?'Your move':'Opponent’s move';
  return `<p><strong>${who} · ${a(label)}</strong><br>${a(b.sequence[ply][1])}</p>`;
 }).join('');
}
function openingStudyMove(m){
 const b=ui.board,step=b.sequence[b.moves.length];if(!step)return;
 if(C.uci(m)!==step[0]){
  b.selected=-1;b.pending=null;b.error='This line illustrates a different idea. '+step[1];return render();
 }
 applyBoardMove(b,m,false);autoReply(b);render();
}
function rewindStudy(b,target){
 while(b.moves.length>target){b.moves.pop();b.labels.pop();b.history.pop();}
 b.selected=-1;b.pending=null;b.error='';b.guided=true;b.last=null;
 autoReply(b);render();
}
function openingChapter(op){
 const study=window.OPENING_STUDIES[op.id];
 if(ui.openingBranch){
  const state=C.after(C.START_FEN,op.line.slice(0,study.fork));
  return {key:op.id+'-branch',title:study.title,fen:C.toFen(state),sequence:study.moves.map((move,i)=>[move,study.branch[i]])};
 }
 return {key:op.id,title:'Model line',fen:C.START_FEN,sequence:op.line.map((move,i)=>[move,study.notes[i]])};
}
function openingPage(){
 const lines=openingLines(),op=lines.find(o=>o.id===ui.openingId)||lines[0];
 const study=window.OPENING_STUDIES[op.id],chapter=openingChapter(op),drill=ui.openingPhase==='drill';
 if(!ui.board||ui.board.opening!==chapter.key){
  ui.board=makeBoard(chapter.fen,chapter.sequence,'opening');
  ui.board.opening=chapter.key;prepareSide(ui.board,ui.openingColor||op.side);
 }
 const b=ui.board,selected=data.repertoire.includes(op.id);
 const commentary=b.moves.length?`<div class="feedback info" aria-live="polite">${studyRound(b)}</div>`:'';
 wrap(`${header('OPENING LABORATORY','Learn an opening','Study a line, see how a different reply changes the plan, then play your side from memory.')}
 <div class="panel"><label for="study-opening">Opening</label> <select id="study-opening">${lines.map(o=>`<option value="${o.id}" ${o.id===op.id?'selected':''}>${a(o.name)} · ${o.side}</option>`).join('')}</select>
 ${studySidePicker(ui.openingColor||op.side)}<div class="btn-row" style="margin-top:12px">${['Model line',study.title].map((name,i)=>`<button class="btn small ${i===Number(!!ui.openingBranch)?'active':'ghost'}" data-action="opening-chapter" data-branch="${i}">${a(name)}</button>`).join('')}</div></div>
 <div class="layout-board"><div><div class="eyebrow">${drill?'RECALL TRAINING':'MODEL LINE'} · ${a(chapter.title)}</div><div style="margin-top:12px">${boardHTML(b)}${drill?openingDrillControls(op):commentary+boardControls(b,{engineAction:true})+engineResponse()}</div></div>
 <div class="panel"><div class="eyebrow">STRATEGY · PLAY AS ${a((ui.openingColor||op.side).toUpperCase())}</div><h2>${a(op.name)}</h2><p class="panel-desc">${a(op.intro)}</p>
 ${drill?'':`<h3>${ui.openingBranch?'What changes?':'What to look for'}</h3><p class="panel-desc">${a(ui.openingBranch?study.branch[0]:op.ideas.join('. ')+'.')}</p>
 <div class="btn-row"><button class="btn" data-action="start-opening-drill">Practice from memory →</button>${!ui.openingBranch?`<button class="btn secondary" data-action="opening-chapter" data-branch="1">Study ${a(study.title)} →</button>`:''}</div>`}
 <div class="divider"></div><button class="btn ghost small" data-action="toggle-repertoire" data-opening="${op.id}">${selected?'★ Shortlisted · remove':'☆ Add to my shortlist'}</button>
 <p class="helper">Reference: ${a(D.sources.find(s=>s.id===op.ref)?.title||'Established opening principles')}</p></div></div>`,'Opening laboratory');
}
function startOpeningDrill(){
 const op=openingLines().find(o=>o.id===ui.openingId),chapter=openingChapter(op);
 ui.openingPhase='drill';ui.playSide=(ui.openingColor||op.side)==='Black'?-1:1;ui.openingDrillMistakes=0;
 const b=makeBoard(chapter.fen,chapter.sequence,'opening-drill');
 b.opening=chapter.key;b.scoreKey=chapter.key+(ui.openingColor&&ui.openingColor!==op.side?'-'+ui.openingColor:'');b.flip=ui.playSide===-1;ui.board=b;
 if(bs(b).t!==ui.playSide)applyBoardMove(b,C.fromUci(bs(b),chapter.sequence[0][0]),false);
 render();
}
function openingDrillControls(op){
 const b=ui.board,completed=b.moves.length>=b.sequence.length,prev=data.openingDrills[b.scoreKey];
 return `<div class="feedback ${completed?'good':'info'}" role="status">${completed?`✓ Line recalled! ${ui.openingDrillMistakes?'Review the missed moves and try for a clean run.':'Excellent—no hints or mistakes.'}`:`Your turn as ${a(ui.openingColor||op.side)}. Find the next model move without highlighted hints. ${ui.openingDrillMistakes>=2?'Need help? Review the original line and return here.':''}`}</div>
 ${b.error?`<div class="feedback bad">${a(b.error)}</div>`:''}
 <div class="btn-row"><button class="btn ghost small" data-action="exit-opening-drill">← Study line</button><button class="btn secondary small" data-action="start-opening-drill">↻ Try again</button></div>
 ${prev?`<p class="helper">Practice runs: ${prev.attempts}. Clean recalls: ${prev.clean||0}.</p>`:''}`;
}
function openingDrillMove(m){const b=ui.board;const expected=b.sequence[b.moves.length];if(!expected)return;
 if(C.uci(m)!==expected[0]){ui.openingDrillMistakes++;b.selected=-1;b.error=C.san(bs(b),m)+' is legal. In this line, consider this idea: '+expected[1];if(ui.openingDrillMistakes>=3){const next=C.fromUci(bs(b),expected[0]);if(next)b.error+=' Study hint: '+C.san(bs(b),next)+'.';}return render();}
 applyBoardMove(b,m,false);
 while(b.moves.length<b.sequence.length&&bs(b).t!==ui.playSide){const x=C.fromUci(bs(b),b.sequence[b.moves.length][0]);if(!x)break;applyBoardMove(b,x,false);}
 if(b.moves.length===b.sequence.length){const old=data.openingDrills[b.scoreKey]||{attempts:0,clean:0};data.openingDrills[b.scoreKey]={attempts:old.attempts+1,clean:(old.clean||0)+(ui.openingDrillMistakes===0?1:0),last:now()};save();}
 render();
}
function cpScore(info){if(!info)return null;if(info.scoreType==='cp')return info.score;if(info.scoreType==='mate')return (info.score>0?1:-1)*(10000-Math.min(100,Math.abs(info.score))*10);return null;}
function uciLabel(fen,move){try{const st=C.parseFen(fen),m=C.fromUci(st,move);return m?C.san(st,m):move;}catch(e){return move;}}
function coachText(fen,result){if(!result||!result.bestmove)return 'The engine did not provide a best move.';
 const s=C.parseFen(fen),m=C.fromUci(s,result.bestmove);if(!m)return 'Stockfish suggests '+result.bestmove+'. Compare its top continuation with your plan.';
 const piece=s.b[m[0]].toLowerCase(),capt=s.b[m[1]]!=='.',check=C.san(s,m).includes('+'),mate=C.san(s,m).includes('#');
 if(mate)return 'A forced checkmate is available. The engine’s move ends the game immediately.';
 if(m[3]==='castle')return 'Castling improves king safety and helps connect your rooks. Check whether any concrete threat overrides it.';
 if(check)return 'This move gives check, forcing the opponent to respond. Compare the replies before choosing a quiet move.';
 if(capt)return 'The engine prefers a capture here. Examine the material balance and the opponent’s best recapture.';
 if(piece==='p')return 'A pawn move changes the center, space or open lines. Check the immediate exchanges and newly opened squares.';
 if(piece==='n'||piece==='b')return 'This improves or redirects a minor piece. Look at which squares and pieces it now influences.';
 return 'This is Stockfish’s strongest calculated continuation at the displayed search depth. Compare the threats and replies shown in its principal variation.';
}
function mistakeReason(afterFen,replyUci){
 if(!replyUci)return 'Review the opponent’s strongest reply to understand what changed.';
 try{
  const s=C.parseFen(afterFen),m=C.fromUci(s,replyUci);if(!m)return 'Inspect the continuation for the tactical consequence.';
  const san=C.san(s,m),captured=m[3]==='ep'?'p':s.b[m[1]].toLowerCase();
  const names={p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen'};
  if(san.includes('#'))return `The opponent can respond with ${san}, delivering checkmate.`;
  if(captured!=='.'&&names[captured])return `The opponent can respond with ${san}, capturing a ${names[captured]}. Check whether that capture can be answered.`;
  if(san.includes('+'))return `The opponent has the forcing check ${san}. Look at the follow-up before choosing your move.`;
  return `Compare the opponent’s calculated reply ${san} with the position after the engine’s recommended alternative.`;
 }catch(e){return 'Compare the forcing replies to the played move and to the suggested alternative.';}
}
// Keep the Stockfish result beside the board it belongs to; never reveal stale
// evaluations after a move, nor show engine answers on question/assessment boards.
function engineResponse(){
 const b=ui.board;
 if(!b||b.kind==='question'||b.kind==='opening-drill')return '';
 const current=C.toFen(bs(b)),r=ui.engineResult;
 if(ui.engineBusy)return '<div class="panel stockfish-inline" id="engine-response" role="status"><div class="eyebrow">♞ STOCKFISH</div><p class="helper" style="margin:9px 0 0">Analyzing this position…</p></div>';
 if(!r||r.fen!==current)return '';
 return `<div class="panel stockfish-inline" id="engine-response" aria-label="Stockfish position analysis">
 <div class="panel-title"><h3>♞ Stockfish position analysis</h3><span class="chip ${r.error?'red':''}">${a(r.error?'Unavailable':r.mode||'Engine')}</span></div>
 ${r.error?`<div class="feedback bad">${a(r.error)}</div>`:`<div class="stockfish-details">
  <div><div class="eyebrow">ENGINE RECOMMENDATION</div><h2 style="margin:9px 0">${a(uciLabel(r.fen,r.bestmove))}</h2>
  <div class="helper">Depth ${r.depth||'?'} · ${r.scoreType==='mate'?`Mate in ${r.score}`:`${r.score!=null?(r.score/100).toFixed(2):'—'} pawns (side to move)`}</div>
  <p class="panel-desc">${a(coachText(r.fen,r))}</p></div>
  <div><div class="eyebrow">CALCULATED LINE (UCI)</div><p class="engine-result">${a((r.pv||[]).slice(0,12).join(' · ')||r.bestmove)}</p>
  <p class="helper" style="margin-top:9px">Evaluation varies by search depth. Explanations are rules-based, not written by Stockfish.</p></div>
 </div>`}</div>`;
}
async function analysePosition(){if(ui.engineBusy)return;const board=ui.board;if(!board)return;ui.engineBusy=true;ui.engineResult=null;ui.notice='';const fen=C.toFen(bs(board));render();try{await engine.start(data.settings.mode);let result=await engine.analyze(fen,{depth:data.settings.depth,movetime:data.settings.mode==='full'?700:320});if(ui.board===board&&C.toFen(bs(board))===fen)ui.engineResult={...result,fen};ui.notice='';}catch(err){if(ui.board===board&&C.toFen(bs(board))===fen)ui.engineResult={error:err.message,fen};ui.notice='';}finally{ui.engineBusy=false;render();}}
function initGame(){ui.game=null;ui.gamePly=0;ui.pgnText='';ui.board=makeBoard(C.START_FEN,[],'analysis');ui.engineResult=null;ui.gameReviewBusy=false;ui.gameReviewText='';}
function getGameMoves(text){
 const tags={};String(text).replace(/^\s*\[([^\s]+)\s+"((?:\\.|[^"])*)"\s*\]\s*$/gm,(_full,k,v)=>(tags[k]=v,''));
 let txt=String(text).replace(/^\s*\[[^\r\n]*\]\s*$/gm,' ').replace(/\{[^}]*\}/g,' ').replace(/;[^\r\n]*/g,' ').replace(/\$\d+/g,' ').replace(/\d+\.(?:\.\.)?/g,' ').replace(/(?:1-0|0-1|1\/2-1\/2|\*)/g,' ');
 // Remove nested parenthesized variations, keeping the main line.
 let cleaned='',depth=0;for(const c of txt){if(c==='('){depth++;continue;}if(c===')'){depth=Math.max(0,depth-1);continue;}if(!depth)cleaned+=c;}
 const tokens=cleaned.split(/\s+/).map(x=>x.trim()).filter(Boolean);
 let state=C.parseFen(tags.FEN||C.START_FEN),states=[C.toFen(state)],moves=[],sans=[];
 for(const token of tokens){
  if(moves.length>=400)throw Error('Games longer than 400 half-moves are not supported in this version.');
  const goal=token.replace(/[!?+#]+$/g,'').replace(/0/g,'O').replace(/e\.p\.$/,'').replace(/\s/g,'');
  const found=C.legal(state).find(m=>C.san(state,m).replace(/[+#]/g,'')===goal||C.uci(m)===token);
  if(!found)throw Error(`Could not read PGN move “${token}” at ply ${moves.length+1}. Check the PGN format, comments, or FEN tag.`);
  sans.push(C.label(state,found));moves.push(C.uci(found));state=C.apply(state,found);states.push(C.toFen(state));
 }
 if(!moves.length)throw Error('No legal mainline moves found in that PGN.');
 return {tags,moves,states,sans,raw:text,review:[],time:now()};
}
function gameView(){if(!ui.game)return `<div class="empty"><div class="symbol">♞</div><h3>Import your first game</h3><p>Paste a PGN below, or upload a .pgn file exported from Chess.com or Lichess. We analyze the mainline positions only; private account connection isn't needed.</p></div>`;
 const g=ui.game,ply=ui.gamePly;
 return `<div class="layout-board"><div>${boardHTML(ui.board)}<div class="btn-row" style="margin-top:12px"><button class="btn ghost small" data-action="game-ply" data-ply="${clamp(ply-1,0,g.moves.length)}">← Previous</button><button class="btn secondary small" data-action="game-ply" data-ply="${clamp(ply+1,0,g.moves.length)}">Next →</button><button class="btn ghost small" data-action="board-flip">Flip</button><button class="btn ghost small" data-action="analyze-position">Analyze this position</button></div><div class="move-list">${g.sans.map((m,i)=>`<button class="move ${i+1===ply?'active':''}" data-action="game-ply" data-ply="${i+1}">${a(m)}</button>`).join('')}</div>${engineResponse()}</div><div class="panel"><div class="eyebrow">IMPORTED GAME</div><h2 style="margin:8px 0">${a(g.tags.White||'White')} vs ${a(g.tags.Black||'Black')}</h2><p class="helper">${a(g.tags.Event||'PGN import')} · ${g.moves.length} half-moves · ${ply===0?'Starting position':g.sans[ply-1]}</p><div class="divider"></div><h3>Stockfish review</h3><p class="panel-desc">Review ${Math.min(g.moves.length,data.settings.reviewLimit)} half-moves to identify significant evaluation drops, compare alternatives, and save missed positions as personalized drills. Deeper and longer reviews take more time.</p><div class="toolbar"><label class="helper" for="review-limit">Review length</label><select id="review-limit" class="select">${[40,80,160,400].map(n=>`<option value="${n}" ${data.settings.reviewLimit===n?'selected':''}>${n===400?'Up to 400':'First '+n} half-moves</option>`).join('')}</select></div>${ui.gameReviewBusy?`<div class="feedback info" id="analyze-progress">${a(ui.gameReviewText||'Analyzing game…')}</div><button class="btn ghost small" data-action="cancel-review">Stop after current position</button>`:`<div class="btn-row"><button class="btn" data-action="review-game">♞ Review game</button><button class="btn ghost" data-action="analyze-position">Single position</button></div>`}${g.review?.length?`<div class="section-label">REVIEW FINDINGS</div><div class="grid-lines">${g.review.slice(0,15).map(m=>`<div class="mini-panel"><span class="chip ${m.loss>=180?'red':'gold'}">${a(m.label)} · ${m.loss} cp</span><p style="font-weight:700;margin:7px 0">${a(m.title)}</p><p class="helper">${a(m.explanation)}</p><button class="link" data-action="game-ply" data-ply="${m.ply}">Inspect position →</button> <button class="link" data-action="save-mistake" data-ply="${m.ply}">Save for practice ☆</button></div>`).join('')}</div>`:''}</div></div>`;
}
function renderAnalysis(){if(!ui.board||ui.board.kind!=='analysis')ui.board=makeBoard(C.START_FEN,[],'analysis');wrap(`${header('ENGINE LAB','Analyze your games','Import a Chess.com or Lichess PGN, inspect each move, and use Stockfish for concrete alternatives. All analysis runs in your browser.')}
 <div class="panel"><div class="panel-title"><h3>Import a PGN</h3><button class="btn ghost small" data-action="load-pgn-file">↑ Upload .pgn</button></div><textarea id="pgn-text" class="input pgn-area" placeholder='Paste a PGN here, e.g. [White "Me"] and the moves…'>${a(ui.pgnText)}</textarea><div class="btn-row" style="margin-top:11px"><button class="btn" data-action="parse-pgn">Load game →</button><button class="btn ghost" data-action="sample-pgn">Try example game</button>${data.games.length?`<button class="btn ghost" data-action="latest-game">Open saved game</button>`:''}</div><p class="helper" style="margin-top:10px">Supports standard SAN mainlines, headers, comments and nested variations (ignored). An incorrect or unsupported move produces an explicit error instead of a fabricated board.</p></div>
 ${ui.error?`<div class="feedback bad">${a(ui.error)}</div>`:''}${gameView()}
 <div class="panel" style="margin-top:20px"><h3>Personal mistake journal</h3><p class="panel-desc">Saved game mistakes become playable “find the better move” puzzles. Engine scores are approximate, not verdicts on your chess intelligence.</p><div class="btn-row"><span class="chip">${data.journal.length} saved positions</span><button class="btn secondary small" data-page="practice" data-filter="mistakes">Open mistake drills →</button></div></div>`,'Game analysis');}
function setGamePly(ply){if(!ui.game)return;ui.gamePly=clamp(ply,0,ui.game.moves.length);const flip=ui.board?.flip||false;ui.board=makeBoard(ui.game.states[ui.gamePly],[],'analysis');ui.board.flip=flip;ui.engineResult=null;render();}
async function reviewGame(){if(!ui.game||ui.gameReviewBusy)return;const game=ui.game;ui.gameReviewBusy=true;ui.cancelReview=false;ui.gameReviewText='Starting Stockfish…';ui.notice='';render();try{
 await engine.start(data.settings.mode);const findings=[];const n=Math.min(data.settings.reviewLimit||40,game.moves.length);let cachedPrior=null;
 for(let i=0;i<n;i++){
  if(ui.cancelReview)break;
  const before=game.states[i],after=game.states[i+1];const b=cachedPrior||await engine.analyze(before,{depth:9,movetime:160});
  const ainfo=await engine.analyze(after,{depth:9,movetime:160});cachedPrior=ainfo;
  const beforeCp=cpScore(b),afterCp=cpScore(ainfo);if(beforeCp==null||afterCp==null)continue;
  const loss=clamp(Math.round(beforeCp+afterCp),0,10000);
  if(loss>=80&&b.bestmove&&C.fromUci(C.parseFen(before),b.bestmove)){
   const played=game.moves[i],name=game.sans[i];const best=b.bestmove;let label=loss>=260?'Major mistake':loss>=140?'Mistake':'Inaccuracy';
   const suggestion=best?uciLabel(before,best):'an alternative';
   const explanation=`After ${name}, ${mistakeReason(after,ainfo.bestmove)} Stockfish preferred ${suggestion}; this was about ${(loss/100).toFixed(1)} pawns better at the sampled depth.`;
   findings.push({id:'G'+game.time+'-'+i,ply:i,fen:before,played,best,loss,label,title:`${name} · better: ${suggestion}`,explanation,depth:b.depth||9});
  }
  ui.gameReviewText=`Analyzed ${i+1} of ${n} half-moves · ${findings.length} moments to study`;
  const progress=$('analyze-progress');if(progress)progress.textContent=ui.gameReviewText;
 }
 game.review=findings;data.games=[{raw:game.raw,tags:game.tags,when:now(),review:findings.slice(0,30)},...data.games.filter(x=>x.raw!==game.raw)].slice(0,8);save();ui.notice=ui.cancelReview?`Review stopped. Saved ${findings.length} findings from the positions checked so far.`:`Stockfish review complete: ${findings.length} noteworthy evaluation drops among ${n} half-moves checked. Review depth was limited; investigate surprising labels.`;
 }catch(err){ui.error='Game review could not finish: '+err.message;}finally{ui.gameReviewBusy=false;render();}
}
function saveMistake(ply){const m=ui.game?.review?.find(x=>x.ply===ply);if(!m)return;if(data.journal.some(x=>x.id===m.id)){ui.notice='Already saved in your mistake journal.';return render();}
 data.journal=[...data.journal,m].slice(-80);save();ui.notice='Saved this position to your mistake journal.';render();}
function launchJournal(id){const m=data.journal.find(v=>v.id===id);if(!m)return;ui.practiceId=null;ui.journalId=id;ui.page='journal';ui.board=makeBoard(m.fen,[],'question');ui.attemptWrong=0;ui.feedback=null;ui.feedbackGood=false;render();}
function journalPage(){const m=data.journal.find(v=>v.id===ui.journalId);if(!m)return practicePage();wrap(`${header('YOUR GAME · CORRECT THE MISTAKE','Find the better move','Try a different continuation in the position from your actual game. One engine best move is used for this exercise; other good moves may also exist.')}
 <div class="layout-board"><div>${boardHTML(ui.board)}</div><div class="panel"><div class="eyebrow">PERSONAL DRILL</div><h2 style="margin:8px 0">${a(m.title)}</h2><p class="panel-desc">Find Stockfish’s preferred move rather than repeating ${a(uciLabel(m.fen,m.played))}.</p>${ui.feedback?`<div class="feedback ${ui.feedbackGood?'':'gold'}">${a(ui.feedback)}</div>`:`<p class="helper">Choose a legal move. A short explanation will follow.</p>`}<div class="btn-row"><button class="btn ghost small" data-page="practice" data-filter="mistakes">← Mistake journal</button><button class="btn ghost small" data-action="reveal-journal">Show suggested move</button></div></div></div>`,'Mistake correction');}
function playPage(){if(!ui.board||ui.board.kind!=='play')ui.board=makeBoard(C.START_FEN,[],'play');const s=bs(ui.board),st=C.status(ui.board.history);wrap(`${header('PRACTICE GAME','Choose your opponent','Practice against bots that make different amounts of mistakes. Start with Sprout and work your way up.')}
 <div class="layout-board"><div>${boardHTML(ui.board)}<div class="btn-row" style="margin-top:12px"><button class="btn ghost small" data-action="new-computer-game">↻ New game</button><button class="btn ghost small" data-action="board-flip">⇅ Flip</button><button class="btn ghost small" data-action="analyze-position">Analyze position</button></div><div class="move-list">${ui.board.labels.map(x=>`<span class="move">${a(x)}</span>`).join('')}</div>${engineResponse()}</div>
 <div class="panel"><div class="eyebrow">ENGINE OPPONENT</div><h2 style="margin:9px 0">${a(st.text)}</h2><p class="panel-desc">${a(window.BotOpponents.get(ui.botLevel).description)}</p><div class="toolbar"><label class="helper" for="difficulty">Opponent</label><select id="difficulty" class="select" ${ui.playing?'disabled':''}>${window.BotOpponents.levels.map(bot=>`<option value="${bot.id}" ${window.BotOpponents.get(ui.botLevel).id===bot.id?'selected':''}>${bot.name} · ~${bot.rating}</option>`).join('')}<optgroup label="Special challenges">${window.BotOpponents.specials.map(bot=>`<option value="${bot.id}" ${ui.botLevel===bot.id?'selected':''}>${a(bot.name)}</option>`).join('')}</optgroup></select></div><p class="helper">Ratings are approximate difficulty labels, not calibrated Elo or equivalent Chess.com ratings. Beginner bots make intentional mistakes, rather than just searching less deeply.</p><p class="helper" role="status">You play White. ${ui.playing?'Your opponent is thinking…':'Tap or drag a White piece to move.'}</p>${ui.botLevel==='levy-rook'?`<div class="feedback info" role="status">${ui.board.botMemory?.sacrificed?'Rook sacrifice accepted. Now playing for the win.':ui.board.botMemory?.offerUci?'THE ROOOOK! A rook is on offer—you choose whether to take it.':'Mission: set up a rook sacrifice while playing for the win.'}</div>`:''}<div class="divider"></div><h3>After the game</h3><p class="panel-desc">Copy your game's PGN from the menu below to review it. A normal practice game may also be used to find new mistakes.</p><button class="btn secondary" data-action="copy-play-pgn">Copy game PGN</button></div></div>`,'Play Stockfish');}
async function computerReply(){
 if(ui.playing||ui.page!=='play')return;
 const b=ui.board;if(b.kind!=='play'||C.status(b.history).done||bs(b).t!==-1)return;
 const request={},fen=C.toFen(bs(b)),level=window.BotOpponents.get(ui.botLevel);
 ui.botRequest=request;ui.playing=true;render();
 const current=()=>ui.botRequest===request&&ui.board===b&&ui.page==='play'&&C.toFen(bs(b))===fen;
 try{
  const [move]=await Promise.all([window.BotOpponents.choose(C,bs(b),level,engine,Math.random,b.botMemory||(b.botMemory={}),current),new Promise(resolve=>setTimeout(resolve,window.BotOpponents.delay()))]);
  if(!current())return;
  const m=C.fromUci(bs(b),move);if(!m)throw Error('No legal reply was returned.');
  applyBoardMove(b,m,false);
 }catch(e){if(current())ui.notice='Computer move failed: '+e.message;}
 finally{if(ui.botRequest===request){ui.botRequest=null;ui.playing=false;if(ui.page==='play'&&ui.board===b)render();}}
}

function progressPage(){let attempts=Object.values(data.attempts).flat(),passed=attempts.filter(x=>x.passed).length;wrap(`${header('YOUR LEARNING RECORD','See what you have mastered','Placement credit, lessons studied, and unassisted mastery are tracked separately. Due reviews test whether you retain skills.')}${stats()}
 <div class="cols-2"><div class="panel"><h3>Course mastery by module</h3><p class="helper">These bars count only passed mastery checks, not placement credit.</p><div class="grid-lines" style="margin-top:17px">${D.modules.map(m=>`<div>${renderBars(m.name,m.ids.filter(id=>!!data.mastered[id]).length,m.ids.length)}</div>`).join('')}</div></div><div class="panel"><h3>Performance</h3><div class="stats" style="grid-template-columns:repeat(2,1fr);margin-top:16px"><div class="mini-panel"><div class="muted">Mastery attempts</div><h2>${attempts.length}</h2></div><div class="mini-panel"><div class="muted">Tests passed</div><h2>${passed}</h2></div></div><h3 style="margin-top:20px">Study and review</h3><p class="panel-desc">${Object.keys(data.studied).length} lessons studied · ${Object.keys(data.completed).length} completed practice sets · ${placementOnlyCount()} placement credits · ${dueCount()} scheduled reviews due. Do not confuse course progress with an official online chess rating.</p><div class="btn-row"><button class="btn secondary" data-page="practice" data-filter="due">Practice due reviews</button><button class="btn ghost" data-page="settings">Back up data</button></div></div></div><div class="panel"><div class="panel-title"><h3>Latest mastery attempts</h3></div>${attempts.length?`<div class="grid-lines">${Object.entries(data.attempts).flatMap(([id,list])=>list.map(x=>({id,...x}))).sort((x,y)=>y.time-x.time).slice(0,15).map(x=>`<div class="review-item"><div><strong>${a(lessons.get(Number(x.id))?.title)}</strong><p>${new Date(x.time).toLocaleDateString()} · ${x.correct}/${x.total} correct</p></div><span class="chip ${x.passed?'':'red'}">${x.passed?'Passed':'Retry'}</span></div>`).join('')}</div>`:`<div class="empty"><p>No mastery assessments completed yet.</p></div>`}</div>`,'Progress');}

function accountPanel(){
 const state=accounts?.state;
 if(!state||state.status==='off'||state.status==='unavailable')return `<div class="panel"><h3>Chess Academy account</h3><p class="panel-desc">Accounts aren't activated yet. The site continues to save progress on this device, including your current placement result. A Supabase project and secure database policies must be configured before real sign-in becomes available.</p><p class="helper">${a(state?.message||'No backend connected.')}</p><button class="btn secondary small" data-action="export">Back up progress before connecting →</button></div>`;
 const busy=['loading','syncing'].includes(state.status);
 const message=state.message?`<div class="feedback ${state.status==='error'||state.status==='conflict'?'bad':'info'}" role="status">${a(state.message)}</div>`:'';
 if(!state.user)return `<div class="panel"><h3>Chess Academy account</h3><p class="panel-desc">Sign in to save your progress across devices. Local saving remains available without an account.</p>
  <div class="grid-lines"><label class="helper" for="account-email">Email address</label><input class="input" id="account-email" type="email" autocomplete="email" placeholder="you@example.com" maxlength="254">
  <label class="helper" for="account-password">Password</label><input class="input" id="account-password" type="password" autocomplete="current-password" placeholder="Password (8 characters minimum)" minlength="8">
  <div class="btn-row"><button class="btn" data-action="account-signin" ${busy?'disabled':''}>Sign in</button><button class="btn secondary" data-action="account-signup" ${busy?'disabled':''}>Create account</button><button class="btn ghost" data-action="account-reset" ${busy?'disabled':''}>Forgot password?</button></div></div>${message}</div>`;
 return `<div class="panel"><div class="panel-title"><h3>Chess Academy account</h3><span class="chip">${a(accounts.email())}</span></div>
  ${message}
  ${state.recovery?`<div class="mini-panel"><label class="helper" for="account-new-password">New password</label><input class="input" type="password" id="account-new-password" autocomplete="new-password" minlength="8" placeholder="New password"><button class="btn small" data-action="account-password-update">Update password</button></div>`:''}
  ${!state.selected?`<p class="panel-desc">Your browser progress and account progress may differ. Choose deliberately which copy to keep. Neither choice runs automatically.</p>
  <div class="btn-row"><button class="btn" data-action="account-upload" ${busy?'disabled':''}>Upload this device's progress</button><button class="btn secondary" data-action="account-download" ${!state.remote||busy?'disabled':''}>Use cloud progress here</button><button class="btn ghost" data-action="export">Download local backup first</button></div>
  ${state.remote?`<p class="helper">A cloud copy is available. Uploading will replace it; downloading will replace this device's copy. Export a backup before choosing.</p>`:'<p class="helper">No cloud copy was found. Upload this device to initialize cloud saving.</p>'}`:
  `<div class="mini-panel"><strong>Automatic cloud sync enabled</strong><p class="helper">Changes sync after a short delay while you're online. Your progress is also kept on this device.</p></div><div class="btn-row"><button class="btn ghost small" data-action="account-upload">Save this device now</button><button class="btn ghost small" data-action="account-download">Refresh from cloud</button></div>`}
  <div class="btn-row" style="margin-top:14px"><button class="btn ghost small" data-action="account-signout">Sign out</button></div></div>`;
}

function bugReportsPage(){
 const reports=window.BugReports;reports.sync();const r=reports.state,signed=!!accounts?.state.user;
 wrap(`${header('BUG REPORTS','Report a problem','Send a description and an optional screenshot. Reports stay saved privately for manual review; no AI automatically changes the site.')}
 ${!signed?'<div class="panel"><h2>Sign in to report a bug</h2><p class="panel-desc">Use your Chess Academy account so your screenshots and reports remain private. You can describe the issue below before signing in.</p><button class="btn" data-page="settings">Sign in / create an account</button></div>':''}
 <div class="panel"><label for="bug-title">Short title</label><input class="input" style="width:100%;margin:8px 0 16px" id="bug-title" maxlength="120" value="${a(r.title)}" ${r.busy?'disabled':''} placeholder="For example: Lesson 3 starts with the wrong position">
 <label for="bug-description">What happened?</label><textarea class="input" style="width:100%;min-height:150px;margin:8px 0 16px" id="bug-description" maxlength="5000" ${r.busy?'disabled':''} placeholder="What were you doing, what went wrong, and what did you expect?">${a(r.description)}</textarea>
 <label for="bug-screenshot">Screenshot (optional)</label><input id="bug-screenshot" type="file" accept="image/png,image/jpeg,image/webp" ${r.busy?'disabled':''}><p class="helper">PNG, JPEG or WebP, up to 10 MB. Images are resized before saving. Check that the screenshot contains no private information.</p>
 ${r.screenshot?`<img src="${r.screenshot}" alt="Screenshot attached to this report" style="display:block;max-width:100%;max-height:300px;margin:12px 0"><button class="btn ghost small" data-action="bug-remove-image" ${r.busy?'disabled':''}>Remove screenshot</button>`:''}
 <details style="margin:14px 0"><summary>Page details included with this report</summary><pre style="white-space:pre-wrap;overflow-wrap:anywhere">${a(JSON.stringify(r.context,null,2))}</pre></details>
 <button class="btn" data-action="bug-submit" ${!signed||r.busy?'disabled':''}>${r.busy?'Please wait…':'Submit bug report'}</button><p role="status" class="helper" style="margin-top:12px">${a(r.message)}</p></div>
 <div class="panel"><h2>Saved reports</h2><p class="helper">You can read your own reports. The site owner can review all reports. The list shows the newest 100; exports include the loaded descriptions and context, while screenshots can be opened below.</p><div class="btn-row" style="margin:14px 0"><button class="btn secondary" data-action="bug-load" ${!signed||r.busy?'disabled':''}>Refresh reports</button><button class="btn ghost" data-action="bug-export" ${!r.rows.length||r.busy?'disabled':''}>Export report list (.json)</button></div>
 ${r.rows.map(row=>`<div class="review-item"><div><span class="chip">${a(row.status.replaceAll('_',' '))}</span><p>${a(row.title)}</p><p class="helper">${a(new Date(row.created_at).toLocaleString())}</p></div><button class="btn secondary small" data-action="bug-detail" data-bugid="${a(row.id)}" ${r.busy?'disabled':''}>Open report</button></div>`).join('')}
 ${r.detail?`<div class="mini-panel" style="margin-top:20px"><h3>${a(r.detail.title)}</h3><p style="white-space:pre-wrap;overflow-wrap:anywhere">${a(r.detail.description)}</p>${reports.safeImage(r.detail.screenshot)?`<img style="max-width:100%;margin:14px 0" src="${r.detail.screenshot}" alt="Bug report screenshot">`:''}<pre style="white-space:pre-wrap;overflow-wrap:anywhere">${a(JSON.stringify(r.detail.context,null,2))}</pre>${r.admin?`<div class="btn-row">${['open','reviewed','resolved','needs_approval'].map(status=>`<button class="btn ghost small" data-action="bug-status" data-bugid="${a(r.detail.id)}" data-status="${status}" ${r.busy?'disabled':''}>${a(status.replaceAll('_',' '))}</button>`).join('')}</div>`:''}</div>`:''}</div>`,'Bug reports');
}
async function bugOperation(fn){const r=window.BugReports.state;if(r.busy)return;r.busy=true;r.message='';render();try{await fn();}catch(error){r.message='Could not complete this action: '+String(error.message||error);}finally{r.busy=false;if(ui.page==='bugs')render();}}
function settingsPage(){const st=engine.getStatus();wrap(`${header('APP SETTINGS','Make it yours','Browser-local progress works without an account. When cloud accounts are configured, you can sign in and choose exactly which progress copy to keep.')}${accountPanel()}
 <div class="cols-2"><div class="panel"><h3>Stockfish configuration</h3><p class="panel-desc">The supplied Stockfish 19 Lite engine works on ordinary modern browsers. Full multithreaded Stockfish requires a secure cross-origin-isolated site with the correct headers.</p><div class="grid-lines"><div><label for="engine-mode" class="helper">Engine profile</label><select id="engine-mode" class="select" style="width:100%;margin-top:6px"><option value="lite" ${data.settings.mode==='lite'?'selected':''}>Lite, single-threaded · fast and portable</option><option value="full" ${data.settings.mode==='full'?'selected':''} ${st.canFull?'':'disabled'}>Full, multithreaded · advanced analysis ${st.canFull?'':'(hosting headers required)'}</option></select></div><div><label for="engine-depth" class="helper">Position analysis depth</label><select id="engine-depth" class="select" style="width:100%;margin-top:6px">${[6,9,11,14,18].map(d=>`<option value="${d}" ${data.settings.depth===d?'selected':''}>Depth ${d}${d>=14?' · slower':''}</option>`).join('')}</select></div><button class="btn secondary" data-action="engine-test">Test Stockfish engine</button><div class="mini-panel"><span class="status-dot ${st.ready?'ready':''}"></span> ${a(st.ready?`Running ${st.mode}`:st.loading?'Loading…':'Not running')}<p class="helper">${a(st.error||'Stockfish starts when requested. It runs on this device, not a remote analysis server.')}</p></div></div></div>
 <div class="panel"><h3>Progress storage and backup</h3><p class="panel-desc">Your lessons, practice results, repertoires and game journal are always saved locally. If you sign in and choose a progress copy above, they can also sync securely to your account. Exporting a backup is still recommended.</p><div class="btn-row"><button class="btn" data-action="export">↓ Export progress .json</button><button class="btn secondary" data-action="progress-file">↑ Import backup</button></div><div class="divider"></div><h3>Installation</h3><p class="panel-desc">Use the included <span class="inline-code">start-server.bat</span> (Windows) or <span class="inline-code">python server.py</span>. This enables browser engine workers. Directly opening the HTML as a <span class="inline-code">file://</span> page may block WebAssembly and storage features.</p><p class="helper">PWA install depends on your browser and a secure hosting context. Your course remains free.</p></div></div><div class="panel"><h3>Privacy and limitations</h3><p class="panel-desc">Accounts and cloud storage use Supabase when enabled. Your account password is handled by Supabase Auth, not stored inside your chess progress. Games are imported manually (Chess.com game fetching is not automatic). Stockfish supplies engine evaluations; coaching explanations are authored or rules-based, not generated by an AI chat coach.</p></div>`,'Settings');}
let renderedBoard=null,renderedPage=null;
function render(){
 const active=document.activeElement;
 const oldGrid=active?.closest?.('[data-live-board]');
 const keepSquare=ui.board===renderedBoard&&ui.page===renderedPage&&oldGrid&&active.matches?.('[data-sq]')?active.dataset.sq:null;
 const gridIndex=keepSquare==null?-1:Array.from(document.querySelectorAll('[data-live-board]')).indexOf(oldGrid);
 switch(ui.page){case'bugs':bugReportsPage();break;case'workshop':workshopPage();break;case'dashboard':dashboard();break;case'curriculum':curriculum();break;case'lesson':lessonPage();break;case'exercise':practiceQuestion();break;case'placement':placement();break;case'practice':practicePage();break;case'openings':openingPage();break;case'analyze':renderAnalysis();break;case'journal':journalPage();break;case'play':playPage();break;case'progress':progressPage();break;case'sources':sourcePage();break;case'settings':settingsPage();break;default:dashboard();}
 if(gridIndex>=0)document.querySelectorAll('[data-live-board]')[gridIndex]?.querySelector(`[data-sq="${keepSquare}"]:not(:disabled)`)?.focus({preventScroll:true});
 renderedBoard=ui.board;renderedPage=ui.page;
 window.PieceMotion?.play(ui.board,neoPiece);scheduleEvaluation();
}
function nav(page,arg=null){if(page==='bugs'&&ui.page!=='bugs'&&window.BugReports&&!(ui.page==='settings'&&window.BugReports.state.description)){window.BugReports.state.context={page:ui.page,lesson:ui.id,phase:ui.phase,question:ui.practiceId||null,opening:ui.openingId||null,bot:ui.botLevel||null,fen:ui.board?C.toFen(bs(ui.board)):null,viewport:{width:window.innerWidth||null,height:window.innerHeight||null},release:document.querySelector?.('meta[name="chess-academy-release"]')?.content||'20261116-bug-reports-v1'};}if(ui.page==='play'&&page!=='play'){ui.botRequest=null;ui.playing=false;}if(page!=='lesson'&&page!=='placement')ui.exam=null;if(page==='lesson')return initLesson(Number(arg||nextLesson()));ui.page=page;ui.menu=false;ui.notice='';ui.engineResult=null;if(page==='placement'&&ui.exam?.kind!=='placement')ui.exam=null;
 if(page==='curriculum'&&arg!=null)ui.moduleOpen=Number(arg);
 if(page==='practice'&&arg!=null)ui.filter=arg;
 if(page==='analyze'&&!ui.board)initGame();
 if(page==='play'){ui.board=makeBoard(C.START_FEN,[],'play');ui.playing=false;ui.botLevel=ui.botLevel||'sprout';ui.botRequest=null;}
 if(page==='openings'){ui.board=null;ui.openingPhase='explore';}
 render();if(page==='curriculum'&&arg!=null){const dest=document.getElementById?.('module-'+ui.moduleOpen);if(dest?.scrollIntoView)dest.scrollIntoView({block:'start',behavior:'smooth'});else window.scrollTo?.({top:0,behavior:'instant'});}else window.scrollTo?.({top:0,behavior:'instant'});
}
function chooseSquare(i){const b=ui.board;if(!b||b.motionActive)return;if(b.kind==='opening-drill'&&b.moves.length===b.sequence.length)return;const s=bs(b),legal=C.legal(s);
 if((b.kind==='question'&&((ui.page==='lesson'||ui.page==='placement')&&ui.exam?.answered!=null||ui.page==='exercise'&&ui.feedback))||ui.playing)return;
 if(b.kind==='play'&&s.t!==1)return;
 b.pending=null;
 const side=C.side(s.b[i]);if(side===s.t){b.selected=b.selected===i?-1:i;b.error='';return render();}
 const choices=legal.filter(m=>m[0]===b.selected&&m[1]===i);
 if(choices.length===1)return handleMove(choices[0]);
 if(choices.length>1){b.pending=choices;return render();}
 b.error='Select a piece and then a highlighted legal square.';render();
}
function applyBoardMove(b,m,rerender=true){const s=bs(b);const san=C.label(s,m);const next=C.apply(s,m);(b.motionQueue??=[]).push({before:s,after:next,move:m.slice()});b.history.push(next);b.moves.push(C.uci(m));b.labels.push(san);b.last=[m[0],m[1]];b.selected=-1;b.pending=null;b.error='';b.hintFrom=null;b.hintText='';b.hintMisses=0;b.guided=b.sequence.every((x,i)=>!b.moves[i]||b.moves[i]===x[0]);if(rerender)render();}
function playPuzzleMove(q,m,exam){
 const b=ui.board,expected=q.line[b.moves.length],next=C.apply(bs(b),m);
 const mate=C.checked(next)&&!C.legal(next).length;
 b.selected=-1;b.pending=null;
 if(C.uci(m)!==expected&&!mate){
  ui.lastPuzzleMoveCorrect=false;
  if(exam)return submitExam(false);
  return solvePractice(false,q.explanation);
 }
 applyBoardMove(b,m,false);
 if(mate||b.moves.length===q.line.length){
  if(exam)return submitExam(true);
  if(ui.dailyDay!=null)data.dailySolved[ui.dailyDay]=q.id;
  return solvePractice(true,mate?'Checkmate. '+b.labels.join(' '):q.explanation,ui.usedHint||ui.attemptWrong>0);
 }
 ui.lastPuzzleMoveCorrect=true;
 const reply=C.fromUci(bs(b),q.line[b.moves.length]);
 applyBoardMove(b,reply);
}
function handleMove(m){const b=ui.board;if(!b)return;
 if(ui.page==='workshop')return workshopMove(m);
 if(b.player)return openingStudyMove(m);
 if(ui.page==='openings'&&b.kind==='opening-drill')return openingDrillMove(m);
 if(ui.page==='journal'){
  const found=data.journal.find(x=>x.id===ui.journalId);if(!found)return;
  if(C.uci(m)===found.best){applyBoardMove(b,m,false);ui.feedback='Good: '+found.explanation;ui.feedbackGood=true;schedule(found.id,true);}
  else{ui.attemptWrong++;schedule(found.id,false);ui.feedback=`This legal move was not Stockfish’s top choice in the saved analysis. The suggested move was ${uciLabel(found.fen,found.best)}.`;ui.feedbackGood=false;}
  return render();
 }
 if(ui.exam&&((ui.page==='placement'&&ui.exam.kind==='placement')||(ui.page==='lesson'&&ui.phase==='mastery'&&ui.exam.kind==='mastery'))){
  const q=ui.exam.items[ui.exam.index];if(!q||q.kind!=='board')return;
  if(q.line)return playPuzzleMove(q,m,true);
  const good=C.uci(m)===q.answer;if(good)applyBoardMove(b,m,false);submitExam(good);return;
 }
 if(ui.page==='exercise'){
  const q=questions.get(ui.practiceId);if(q?.kind!=='board'||ui.feedback)return;
  if(q.line)return playPuzzleMove(q,m,false);
  if(C.uci(m)===q.answer){applyBoardMove(b,m,false);solvePractice(true,q.explanation,ui.usedHint||ui.attemptWrong>0);}else solvePractice(false,q.explanation);return;
 }
 if(ui.page==='play'){applyBoardMove(b,m,false);render();computerReply();return;}
 if(ui.page==='analyze'){applyBoardMove(b,m);return;}
 applyBoardMove(b,m);
}
function navigateBoardBack(){const b=ui.board;if(!b||b.moves.length===0)return;if(b.player){let target=b.moves.length-1;while(target>0&&b.history[target].t!==b.player)target--;return rewindStudy(b,target);}b.history.pop();b.moves.pop();b.labels.pop();b.last=null;b.selected=-1;b.pending=null;b.guided=b.moves.every((x,i)=>x===b.sequence[i]?.[0]);b.error='';render();}
function navigateBoardNext(){const b=ui.board;if(!b||b.kind==='question'||!b.guided)return;const item=b.sequence[b.moves.length];if(!item)return;const m=C.fromUci(bs(b),item[0]);if(m&&b.player)return openingStudyMove(m);if(m)applyBoardMove(b,m);}
function restartBoard(){const b=ui.board;if(!b)return;if(b.player)return rewindStudy(b,0);ui.board=makeBoard(b.initial,b.sequence,b.kind);ui.board.flip=b.flip;ui.board.opening=b.opening;ui.engineResult=null;render();}
function shuffle(items){const out=[...items];for(let i=out.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[out[i],out[j]]=[out[j],out[i]];}return out;}
function boardOrMCchoice(answer){const e=ui.exam;if(!e||e.answered!==null)return;const q=e.items[e.index];if(q.kind!=='mc')return;submitExam(answer===q.answer);}
function chooseMC(answer){const q=questions.get(ui.practiceId);if(!q||ui.feedback||q.kind!=='mc')return;solvePractice(Number(answer)===q.answer,q.explanation,ui.usedHint||ui.attemptWrong>0);}
function exportProgress(){const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='Chess-Academy-progress-'+new Date().toISOString().slice(0,10)+'.json';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function escapePGNTag(s){return String(s||'').replace(/["\\]/g,'');}
function gamePgnFromBoard(b){let result='[Event "Chess Academy practice"]\n[White "Student"]\n[Black "Stockfish Lite"]\n\n';for(let i=0;i<b.labels.length;i++)result+=(i%2===0?Math.floor(i/2)+1+'. ':'')+b.labels[i].replace(/^\d+(?:\.\.\.|\.)\s*/,'')+' ';return result+'*';}
async function loadPGNfile(file){if(!file)return;ui.pgnText=await file.text();nav('analyze');}
async function loadBackup(file){try{const d=JSON.parse(await file.text());if(d.version!==2||!d.mastered||!d.review)throw Error('Not a Chess Academy 2.0 progress backup.');data={...starter(),...d,opened:{...(d.opened||d.studied||{})},studied:d.opened?d.studied||{}:{},completed:d.completed||{}};save();ui.notice='Progress backup restored successfully.';nav('dashboard');}catch(e){ui.notice='Backup import failed: '+e.message;render();}}
function action(name,el){switch(name){
 case'bug-submit':return bugOperation(()=>window.BugReports.submit());
 case'bug-load':return bugOperation(()=>window.BugReports.load());
 case'bug-detail':return bugOperation(()=>window.BugReports.detail(el.dataset.bugid));
 case'bug-status':return bugOperation(()=>window.BugReports.status(el.dataset.bugid,el.dataset.status));
 case'bug-export':return window.BugReports.exportList();
 case'bug-remove-image':window.BugReports.state.screenshot=null;return render();
 case'work-start':return startWorkshop(el.dataset.mode,el.dataset.key);
 case'work-arrow':ui.work.showArrow=true;return render();
 case'work-next':return workshopNext();
 case'work-hint':{const w=ui.work;if(w?.mode!=='mixed'||w.done)return;const q=w.queue[w.index];w.missed=true;w.feedback=pieceHint(q,ui.board);return render();}
 case'work-retry':{const w=ui.work;if(w?.mode!=='mixed'||w.done)return;const missed=w.missed;setReviewBoard();w.missed=missed;return render();}
 case'menu':ui.menu=!ui.menu;return render();case'close-menu':ui.menu=false;return render();case'dismiss':ui.notice='';return render();
 case'start-placement':return startAssessment('placement');
 case'select-lesson-scene':return loadLessonScene(Number(el.dataset.scene));
 case'lesson-part-next':return changeLessonPart(1);
 case'lesson-part-back':return changeLessonPart(-1);
 case'lesson-phase':ui.lessonPart=0;ui.lessonScene=0;ui.phase=el.dataset.phase;if(ui.phase==='practice'){data.studied[ui.id]=data.studied[ui.id]||now();save();}ui.board=makeBoard(lessons.get(ui.id).fen,lessons.get(ui.id).line,'lesson');return render();
 case'start-mastery':return startAssessment('mastery',Number(el.dataset.id||ui.id));
 case'exam-choice':return boardOrMCchoice(Number(el.dataset.choice));case'exam-next':return nextExam();
 case'start-daily':return openPractice(dailyPool[localDay()%dailyPool.length].id,'daily');
 case'open-question':return openPractice(el.dataset.qid);
 case'choose-question':return chooseMC(Number(el.dataset.choice));
 case'hint':ui.showHint=!ui.showHint;ui.usedHint=true;return render();
 case'reveal-answer':{const e=questions.get(ui.practiceId);if(!e)return;return solvePractice(true,e.explanation,true);}
 case'open-next-question':{const q=questions.get(ui.practiceId),next=nextRelevantQuestion(q);return next?openPractice(next.id):nav('practice',ui.filter);}
 case'return-lesson-practice':return initLesson(Number(el.dataset.id||questions.get(ui.practiceId)?.lesson),'practice');
 case'practice-filter':ui.filter=el.dataset.filter;return render();
 case'preview-start':case'preview-back':case'preview-next':case'preview-end':case'preview-jump':{const p=ui.preview;if(!p)return;const count=p.moves.length;p.index=name==='preview-start'?0:name==='preview-back'?Math.max(0,p.index-1):name==='preview-next'?Math.min(count,p.index+1):name==='preview-end'?count:Math.max(0,Math.min(count,Number(el.dataset.ply)));return render();}
 case'board-jump':{const target=Number(el.dataset.ply);if(!ui.board||ui.board.kind==='question')return;if(ui.board.player)return rewindStudy(ui.board,target);while(ui.board.moves.length>target){ui.board.history.pop();ui.board.moves.pop();ui.board.labels.pop();}ui.board.last=null;ui.board.selected=-1;ui.board.pending=null;ui.board.guided=ui.board.moves.every((u,i)=>u===ui.board.sequence[i]?.[0]);return render();}
 case'board-back':return navigateBoardBack();case'board-next':return navigateBoardNext();case'board-restart':return restartBoard();case'board-flip':ui.board.flip=!ui.board.flip;return render();
 case'promote':{const m=ui.board?.pending?.find(x=>C.uci(x)===el.dataset.uci);if(m)handleMove(m);return;}
 case'analyze-position':return analysePosition();
 case'opening-chapter':ui.openingBranch=el.dataset.branch==='1';ui.openingPhase='explore';ui.board=null;ui.engineResult=null;return render();
 case'study-side':{const color=el.dataset.side;if(ui.page==='lesson'){ui.lessonColor=color;const b=ui.board;ui.board=makeBoard(b.initial,b.sequence,'lesson');return render();}if(ui.page==='workshop')return startWorkshop('model',ui.work.key,color);ui.openingColor=color;ui.board=null;ui.engineResult=null;if(ui.openingPhase==='drill')return startOpeningDrill();return render();}
 case'select-opening':ui.openingColor=null;ui.openingBranch=false;ui.openingId=el.dataset.opening;ui.openingPhase='explore';ui.board=null;ui.engineResult=null;return render();
 case'toggle-repertoire':{const id=el.dataset.opening;if(data.repertoire.includes(id))data.repertoire=data.repertoire.filter(x=>x!==id);else data.repertoire.push(id);save();return render();}
 case'start-opening-drill':return startOpeningDrill();
 case'exit-opening-drill':ui.openingPhase='explore';ui.board=null;return render();
 case'restart-opening':return restartBoard();
 case'load-pgn-file':return $('import-pgn').click();
 case'parse-pgn':try{ui.error='';ui.game=getGameMoves($('pgn-text').value);ui.pgnText=$('pgn-text').value;ui.gamePly=0;ui.board=makeBoard(ui.game.states[0],[],'analysis');ui.engineResult=null;return render();}catch(e){ui.error=e.message;return render();}
 case'sample-pgn':{ui.pgnText='[Event "Example Italian Game"]\n[White "Student"]\n[Black "Opponent"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 5. d3 d6 6. O-O O-O 7. Re1 a6 8. Bb3 Ba7 9. h3 h6 *';try{ui.game=getGameMoves(ui.pgnText);ui.gamePly=0;ui.board=makeBoard(ui.game.states[0],[],'analysis');ui.error='';}catch(e){ui.error=e.message;}return render();}
 case'latest-game':{const x=data.games[0];if(!x)return;try{ui.game=getGameMoves(x.raw);ui.game.review=x.review||[];ui.pgnText=x.raw;ui.gamePly=0;ui.board=makeBoard(ui.game.states[0],[],'analysis');ui.error='';}catch(e){ui.error=e.message;}return render();}
 case'game-ply':return setGamePly(Number(el.dataset.ply));
 case'review-game':return reviewGame();case'cancel-review':ui.cancelReview=true;ui.gameReviewText='Finishing the current search…';return render();case'save-mistake':return saveMistake(Number(el.dataset.ply));
 case'journal-puzzle':return launchJournal(el.dataset.jid);
 case'reveal-journal':{const m=data.journal.find(x=>x.id===ui.journalId);ui.feedback=m?`Suggested: ${uciLabel(m.fen,m.best)}. ${m.explanation}`:'';ui.feedbackGood=false;return render();}
 case'new-computer-game':ui.botRequest=null;ui.board=makeBoard(C.START_FEN,[],'play');ui.playing=false;return render();
 case'copy-play-pgn':{const p=gamePgnFromBoard(ui.board);if(navigator.clipboard?.writeText)navigator.clipboard.writeText(p).then(()=>{ui.notice='Game PGN copied.';render();}).catch(()=>{ui.notice='Clipboard unavailable; open the browser developer console to copy the game.';render();});else{ui.notice='Clipboard requires HTTPS or localhost.';render();}return;}
 case'account-signin':case'account-signup':case'account-reset':{const email=$('account-email')?.value?.trim(),password=$('account-password')?.value||'';if(!email||!/^\S+@\S+\.\S+$/.test(email)){ui.notice='Enter a valid email address.';return render();}if(name!=='account-reset'&&password.length<8){ui.notice='Password must have at least eight characters.';return render();}if(name==='account-signin')accounts?.signIn(email,password);else if(name==='account-signup')accounts?.signUp(email,password);else accounts?.resetPassword(email);return;}
 case'account-password-update':{const password=$('account-new-password')?.value||'';if(password.length<8){ui.notice='Use at least eight characters for your new password.';return render();}accounts?.updatePassword(password);return;}
 case'account-signout':accounts?.signOut();return;
 case'account-upload':accounts?.uploadDevice();return;
 case'account-download':accounts?.useCloud();return;
 case'export':return exportProgress();case'progress-file':return $('import-progress').click();
 case'engine-test':ui.notice='Testing Stockfish…';render();engine.start(data.settings.mode).then(()=>engine.analyze(C.START_FEN,{depth:5,movetime:150})).then(x=>{ui.notice=`Stockfish ready: ${x.bestmove} at depth ${x.depth||5}.`;render();}).catch(e=>{ui.notice='Engine test failed: '+e.message;render();});return;
 }}
let studyDrag=null,suppressDropClick=false;
document.addEventListener('pointerdown',e=>{
 suppressDropClick=false;studyDrag=null;
 const square=e.target.closest?.('[data-sq]'),b=ui.board;
 if(!square||square.disabled||!b||e.button!==0||!['lesson','opening','workshop','question','play','analysis'].includes(b.kind))return;
 const from=Number(square.dataset.sq);
 if(C.side(bs(b).b[from])===bs(b).t)studyDrag={id:e.pointerId,b,from};
});
document.addEventListener('pointercancel',()=>{studyDrag=null;});
document.addEventListener('pointerup',e=>{
 const drag=studyDrag;studyDrag=null;
 if(!drag||drag.id!==e.pointerId||drag.b!==ui.board)return;
 const square=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-sq]');
 if(!square||square.disabled)return;
 const to=Number(square.dataset.sq);
 if(to===drag.from)return;
 suppressDropClick=true;ui.board.selected=drag.from;chooseSquare(to);
});
document.addEventListener('keydown',e=>{
 const delta={ArrowLeft:[0,-1],ArrowRight:[0,1],ArrowUp:[-1,0],ArrowDown:[1,0]}[e.key];
 if(!Array.isArray(delta)||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
 const square=e.target.closest?.('[data-sq]');
 const grid=square?.closest('[data-live-board]');
 if(!grid||square.disabled)return;
 const squares=Array.from(grid.querySelectorAll('[data-sq]'));
 const i=squares.indexOf(square),row=Math.floor(i/8)+delta[0],col=i%8+delta[1];
 e.preventDefault();
 if(i>=0&&row>=0&&row<8&&col>=0&&col<8)squares[row*8+col]?.focus();
});
document.addEventListener('click',e=>{
 if(suppressDropClick){suppressDropClick=false;e.preventDefault();return;}
 const sq=e.target.closest?.('[data-sq]');if(sq){e.preventDefault();chooseSquare(Number(sq.dataset.sq));return;}
 const btn=e.target.closest?.('[data-page],[data-action]');if(!btn)return;
 e.preventDefault();if(btn.dataset.page){const pg=btn.dataset.page;if(pg==='lesson')nav('lesson',btn.dataset.id);else nav(pg,btn.dataset.filter??btn.dataset.module??null);return;}
 if(btn.dataset.action)action(btn.dataset.action,btn);
});
// If the primary Neo CDN is unavailable, try the alternative official image
// endpoint before showing the locally cached vector fallback.
document.addEventListener('error',event=>{
 const img=event.target;
 if(!img?.classList?.contains('neo-piece-image'))return;
 const piece=img.dataset.piece;
 if(!/^[wb][kqrbnp]$/.test(piece)){
  img.hidden=true;
  img.closest('.neo-piece-wrap')?.classList.add('neo-piece-failed');
  return;
 }
 if(img.dataset.mirror!=='tried'){
  img.dataset.mirror='tried';
  img.src='https://images.chesscomfiles.com/chess-themes/pieces/neo/150/'+piece+'.png';
 }else{
  img.hidden=true;
  img.closest('.neo-piece-wrap')?.classList.add('neo-piece-failed');
 }
},true);
document.addEventListener('change',e=>{
 if(e.target.id==='bug-screenshot'){const file=e.target.files?.[0];return bugOperation(()=>window.BugReports.image(file));}
 if(e.target.id==='import-pgn'){loadPGNfile(e.target.files?.[0]);e.target.value='';}
 if(e.target.id==='import-progress'){loadBackup(e.target.files?.[0]);e.target.value='';}
 if(e.target.id==='study-opening')return action('select-opening',{dataset:{opening:e.target.value}});
 if(e.target.id==='opening-practice'){ui.practiceOpening=e.target.value;render();}
 if(e.target.id==='engine-mode'){data.settings.mode=e.target.value;engine.stop();save();render();}
 if(e.target.id==='engine-depth'){data.settings.depth=Number(e.target.value);save();render();}
 if(e.target.id==='difficulty'&&!ui.playing){ui.botLevel=window.BotOpponents.get(e.target.value).id;render();}
 if(e.target.id==='review-limit'){data.settings.reviewLimit=Number(e.target.value);save();render();}
});
document.addEventListener('input',e=>{if(e.target.id==='bug-title'){window.BugReports.state.title=e.target.value;window.BugReports.state.pendingId=null;}if(e.target.id==='bug-description'){window.BugReports.state.description=e.target.value;window.BugReports.state.pendingId=null;}if(e.target.id==='course-search'){ui.search=e.target.value;const pos=e.target.selectionStart;curriculum();const input=$('course-search');input?.focus();input?.setSelectionRange(pos,pos);}if(e.target.id==='pgn-text')ui.pgnText=e.target.value;});
engine.onState=()=>{};
ui.id=canResume(data.lastLesson)?data.lastLesson:nextLesson();
render();
accounts?.init({onChange:()=>{if(ui.page==='settings')render();},applyData:loadAccountCopy,getData:()=>data});
window.__CHESS_ACADEMY_TEST__={C,D,engine,get data(){return data;},get ui(){return ui;},nav,startAssessment,getGameMoves,exFen,coachText,render,save,setGamePly,reviewGame};
})();
