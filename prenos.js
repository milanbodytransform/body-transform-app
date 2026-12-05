// Prenos klijenata iz stare aplikacije: cita klijenti_uvoz.json i upisuje klijenta, program i stare izvestaje
var PRN=null, prnL=false, prn={run:false,done:0,total:0,err:''};
async function prnLoad(){ if(PRN||prnL) return; prnL=true; try{ PRN=await fetch('klijenti_uvoz.json',{cache:'no-store'}).then(r=>r.ok?r.json():[]); }catch(e){ console.error(e); PRN=[]; } prnL=false; render(); }
function prnLeft(){ const have=new Set(klijenti.filter(k=>k.oldId!=null).map(k=>String(k.oldId))); return (PRN||[]).filter(x=>!have.has(String(x.oid))); }
var PRN_OFF=true; // prenos je zavrsen 3.12.2026, kartice su sklonjene iz Podesavanja
function prnCard(){ if(PRN_OFF) return ''; if(!PRN){ prnLoad(); return ''; } if(!PRN.length) return ''; const left=prnLeft(), done=PRN.length-left.length, fl=PRN.filter(x=>(x.flags||[]).length).length;
  return `<div class="card" style="max-width:720px"><h2>Prenos iz stare aplikacije</h2><div class="sub">Pripremljeno klijenata: <b>${PRN.length}</b>. Preneto: <b>${done}</b>. Ostalo: <b>${left.length}</b>.${fl?` Za proveru: ${fl}.`:''}</div><div class="sub">Prenosi se ime, članarina, program treninga po novom modelu, plan ishrane po danima i raniji izveštaji (prosečna masa i obim struka). Stara aplikacija se ne menja.</div>${prn.run?`<div class="sub"><b>Prenosim ${prn.done} od ${prn.total}…</b> Ne zatvaraj stranicu.</div>`:left.length?`<div class="pf-acts" style="display:flex;gap:10px;flex-wrap:wrap">${done?'':`<button class="btn" data-act="prnGo" data-id="5" ${canWrite?'':'disabled'}>Prenesi prvih 5</button>`}<button class="btn ${done?'':'ghost'}" data-act="prnGo" data-id="0" ${canWrite?'':'disabled'}>Prenesi sve preostale (${left.length})</button></div>`:`<div class="sub"><b>Sve je preneto.</b></div>`}${prn.err?`<div class="sub red">${esc(prn.err)}</div>`:''}${fl?`<details class="kz-det" style="margin-top:10px"><summary>Za proveru (${fl})</summary>${PRN.filter(x=>(x.flags||[]).length).map(x=>`<div class="sub" style="margin:8px 0"><b>${esc(x.name)}</b><br>${x.flags.map(esc).join('<br>')}</div>`).join('')}</details>`:''}</div>`; }
async function prnOne(x){ const now=Date.now(); const data={name:x.name,type:'ind',sex:x.sex||'',mFrom:x.mFrom||'',mTo:x.mTo||'',trainer:'',tel:'',ig:'',email:'',offer:'',price:0,pays:[],repDay:null,repEvery:7,groups:[],note:x.note||'',oldId:x.oid,oldSince:x.since||'',createdAt:now,updatedAt:now};
  if(x.steps) data.cilj={koraci:x.steps}; if(x.mac) data.macOld=x.mac; if((x.flags||[]).length) data.oldFlags=x.flags;
  const cid=await prnTry(()=>saveDoc('klijenti',null,data,klijenti));
  // vezbe kojih nema u bazi: dodaju se u bazu vezbi (sa videom ako ga je stara aplikacija imala), da program ostane povezan
  for(const d of ((x.prog&&x.prog.days)||[])) for(const e of (d.ex||[])){ if(!e.nb) continue; const nm=(e.n||'').trim(); let c=vezbex.find(v=>v.baseId==null&&!v.hidden&&normS(v.n||'')===normS(nm)); let nid=c?c.id:null;
    if(!c){ nid=await saveDoc('vezbex',null,{n:nm,g:e.g||'',e:'',p:[],s:[],yt:e.yt||'',d:'',src:'stari panel',updatedAt:now},vezbex); if(!vezbex.some(v=>v.id===nid)) vezbex.push({id:nid,n:nm,g:e.g||'',yt:e.yt||''}); }
    if(nid) e.vid='c'+nid; delete e.nb; delete e.g; delete e.yt; }
  await prnProg(x,cid,now); await prnPlan(x,cid,now); await prnReps(x,cid,now); }
async function prnTry(fn){ let err; for(let i=0;i<4;i++){ try{ return await fn(); }catch(e){ err=e; await new Promise(r=>setTimeout(r,1500*(i+1))); } } throw err; }
async function prnProg(x,cid,now){ if(!(x.prog&&(x.prog.days||[]).length)) return; const u=parseD(todayStr()); u.setDate(u.getDate()+56); await prnTry(()=>saveDoc('dodele',null,{clientId:cid,tplId:null,name:x.prog.name||'Program iz stare aplikacije',folder:'',days:x.prog.days,intro:{on:false,minus:1},start:x.prog.start||'',active:true,src:'stari panel',rev8:{until:toStr(u),by:'prenos',at:now},createdAt:now,updatedAt:now},dodele)); }
async function prnPlan(x,cid,now){ if(!(x.plan&&(x.plan.days||[]).length&&window.ishK&&ishK.addPlan)) return; await prnTry(()=>ishK.addPlan({clientId:cid,clientName:x.name,trainer:'',params:x.plan.params,qd:'',days:x.plan.days,totals:x.plan.totals,foods:x.plan.foods,chat:[],src:'stari panel',created:now,updatedAt:now})); }
async function prnReps(x,cid,now){ if(!(x.reps||[]).length) return; const sd={clientId:cid,reps:x.reps,updatedAt:now}; if(db) await prnTry(()=>saveDoc('staro',cid,sd,staro)); else { staro.push({id:cid,...sd}); izMerge(); } }
async function prnGo(n){ if(prn.run) return; const left=prnLeft(), list=n?left.slice(0,n):left; if(!list.length) return; prn={run:true,done:0,total:list.length,err:''}; render();
  for(const x of list){ try{ await prnOne(x); }catch(e){ console.error(e); prn.err='Prenos je stao kod: '+x.name+'. Pokreni ponovo, nastavlja odakle je stao.'; break; } prn.done++; if(prn.done%3===0) render(); await new Promise(r=>setTimeout(r,350)); }
  prn.run=false; render(); toast(prn.err?'Prenos je prekinut':'Preneto: '+prn.done); }

// Ispravke za vec prenete klijente: program i plan ishrane se zamenjuju pripremljenom verzijom samo ako ih niko nije rucno menjao
function prnCanon(v){ if(Array.isArray(v)) return '['+v.map(prnCanon).join(',')+']'; if(v&&typeof v==='object') return '{'+Object.keys(v).filter(k=>v[k]!==undefined&&k!=='nb'&&k!=='g'&&k!=='yt').sort().map(k=>JSON.stringify(k)+':'+prnCanon(v[k])).join(',')+'}'; return JSON.stringify(v===undefined?null:v); }
function prnDiffs(){ const out=[]; (PRN||[]).forEach(x=>{ const k=klijenti.find(c=>String(c.oldId)===String(x.oid)); if(!k) return; const d={x,k};
  const a=dodele.find(q=>q.clientId===k.id&&q.src==='stari panel'); if(a&&x.prog&&a.updatedAt===a.createdAt&&prnCanon(a.days)!==prnCanon(x.prog.days)) d.a=a;
  const pl=(typeof ishPlansOf==='function'?ishPlansOf(k.name):[]).find(q=>q.src==='stari panel'&&q.clientId===k.id); if(pl&&x.plan&&pl.updatedAt===pl.created&&prnCanon(pl.days)!==prnCanon(x.plan.days)) d.pl=pl;
  if(prnCanon(k.oldFlags||[])!==prnCanon(x.flags||[])) d.fl=1;
  if(x.prog&&(x.prog.days||[]).length&&!dodele.some(q=>q.clientId===k.id)) d.ma=1;
  if(x.plan&&(x.plan.days||[]).length&&!(typeof ishPlansOf==='function'?ishPlansOf(k.name):[]).some(q=>q.clientId===k.id||!q.clientId)) d.mp=1;
  if((x.reps||[]).length&&!staro.some(s=>s.clientId===k.id)) d.ms=1;
  if(d.a||d.pl||d.fl||d.ma||d.mp||d.ms) out.push(d); }); return out; }
function prnFixCard(){ if(PRN_OFF||!PRN||!PRN.length||prn.run) return ''; const ds=prnDiffs(), n=ds.filter(d=>d.a||d.pl).length, mi=ds.filter(d=>d.ma||d.mp||d.ms); if(!ds.length) return '';
  return `<div class="card" style="max-width:720px"><h2>Ispravke za prenete klijente</h2><div class="sub">Posle prenosa su dorađena pravila za vežbe i ishranu. Razlika ima kod <b>${n}</b> klijenata.${mi.length?` Kod <b>${mi.length}</b> klijenata prenos nije stigao da upiše sve (program, ishranu ili izveštaje), to se sada dopunjava.`:''} Menja se samo program ili plan ishrane koji niko nije ručno dirao posle prenosa.</div><div class="pf-acts"><button class="btn" data-act="prnFix" ${canWrite?'':'disabled'}>Primeni ispravke (${ds.length})</button></div><details class="kz-det" style="margin-top:10px"><summary>Kod koga</summary>${ds.filter(d=>d.a||d.pl||d.ma||d.mp||d.ms).map(d=>`<div class="sub" style="margin:6px 0"><b>${esc(d.k.name)}</b>: ${[d.a?'program':'',d.pl?'ishrana':'',d.ma?'nedostaje program':'',d.mp?'nedostaje ishrana':'',d.ms?'nedostaju izveštaji':''].filter(Boolean).join(', ')}</div>`).join('')}</details></div>`; }
async function prnFix(){ if(prn.run) return; const ds=prnDiffs(); if(!ds.length) return; prn={run:true,done:0,total:ds.length,err:''}; render(); const now=Date.now();
  for(const d of ds){ try{
      if(d.a){ const {id,...r}=d.a; await saveDoc('dodele',id,{...r,days:d.x.prog.days,createdAt:now,updatedAt:now},dodele); }
      if(d.pl){ const {id,...r}=d.pl; await saveDoc('mealplans',id,{...r,params:d.x.plan.params,days:d.x.plan.days,totals:d.x.plan.totals,foods:d.x.plan.foods,created:now,updatedAt:now},[]); if(!db){ Object.assign(d.pl,{days:d.x.plan.days,totals:d.x.plan.totals,foods:d.x.plan.foods}); } }
      if(d.ma) await prnProg(d.x,d.k.id,now); if(d.mp) await prnPlan(d.x,d.k.id,now); if(d.ms) await prnReps(d.x,d.k.id,now);
      if(d.fl){ const {id,...r}=d.k; const nk={...r,updatedAt:now}; if((d.x.flags||[]).length) nk.oldFlags=d.x.flags; else delete nk.oldFlags; await saveDoc('klijenti',id,nk,klijenti); }
    }catch(e){ console.error(e); prn.err='Ispravke su stale kod: '+d.k.name+'. Pokreni ponovo, nastavlja odakle je stalo.'; break; }
    prn.done++; if(prn.done%3===0) render(); await new Promise(r=>setTimeout(r,300)); }
  prn.run=false; render(); toast(prn.err?'Ispravke su prekinute':'Ispravljeno: '+prn.done); }
