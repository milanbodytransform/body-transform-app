// Profil klijenta u adminu: šta traži pažnju, četiri broja, pa kartice
var pf={cid:null,tab:'pregled'};
var PF_TABS=[['pregled','Pregled'],['trening','Trening'],['ishrana','Ishrana'],['izvestaji','Izveštaji'],['podaci','Podaci']];
function pfWeekStart(){ const d=parseD(todayStr()); d.setDate(d.getDate()-((d.getDay()+6)%7)); return toStr(d); }
function pfAttn(k,mb,pc){ const L=[], sam=(k.type||'ind')==='sam'; if(k.arch) return L;
  if(!sam){ const rs=izOf(k.id), pend=rs.filter(r=>!r.rev), st=izStatus(k);
    if(pend.length) L.push({c:'red',t:pend.length===1?'Jedan izveštaj čeka pregled':pend.length+' izveštaja čekaju pregled',a:`data-iz="openRep" data-id="${esc(pend[pend.length-1].id)}"`});
    else if(st.cls==='red'||st.cls==='amber') L.push({c:st.cls,t:st.txt,a:`data-iz="client" data-id="${esc(k.id)}"`}); }
  const ex=typeof napExercises==='function'?napExercises(k.id):[], dole=ex.filter(e=>e.status==='dole').length, stoji=ex.filter(e=>e.status==='stoji').length;
  if(dole||stoji) L.push({c:dole?'red':'amber',t:[dole?dole+' '+(dole===1?'vežba pada':'vežbe padaju'):'',stoji?stoji+' '+(stoji===1?'vežba stagnira':'vežbe stagniraju'):''].filter(Boolean).join(', '),a:`data-np="open" data-id="${esc(k.id)}"`});
  if(mb.days!=null&&mb.days<=14) L.push({c:mb.days<0?'red':'amber',t:mb.days<0?'Članarina je istekla pre '+(-mb.days)+' d.':mb.days===0?'Članarina ističe danas':'Članarina ističe za '+mb.days+' d.',a:'data-pf="tab" data-id="podaci"'});
  if(pc.has&&pc.next&&pc.days<=7) L.push({c:pc.days<0?'red':'amber',t:'Rata '+eur(pc.next.amount)+', '+dueTxt(pc.days),a:'data-pf="tab" data-id="podaci"'});
  if(!sam&&(!k.upit||!k.upit.done)) L.push({c:'amber',t:k.upit?'Upitnik je započet, nije završen':'Upitnik nije popunjen',a:`data-uq="open" data-id="${esc(k.id)}"`});
  if(!activeOf(k.id)) L.push({c:'amber',t:'Nema dodeljen program treninga',a:'data-pf="tab" data-id="trening"'});
  if(!sam&&window.ishPlansOf&&!ishPlansOf(k.name).length) L.push({c:'amber',t:'Nema plan ishrane',a:'data-pf="tab" data-id="ishrana"'});
  return L; }
function pfTiles(k){ const rs=izOf(k.id), l=rs[rs.length-1], p=rs[rs.length-2], T=[];
  const w=l?izW(l):null, pw=p?izW(p):null, dw=w!=null&&pw!=null?w-pw:null;
  T.push(['Prosek mase',w!=null?izNum(w,1)+' kg':'nema',dw!=null?(dw>0?'+':'')+izNum(dw,1)+' kg od prošlog':l?dmy(l.date):'još nema izveštaja']);
  const ws=l&&l.waist?+String(l.waist).replace(',','.'):null, pws=p&&p.waist?+String(p.waist).replace(',','.'):null, ds=ws&&pws?ws-pws:null;
  T.push(['Obim struka',ws?izNum(ws,ws%1?1:0)+' cm':'nema',ds!=null?(ds>0?'+':'')+izNum(ds,1)+' cm od prošlog':'']);
  const a=activeOf(k.id), from=pfWeekStart(), tr=(typeof trlog!=='undefined'?trlog:[]).filter(x=>x.clientId===k.id&&x.date>=from).length, plan=a?(a.days||[]).length:0;
  T.push(['Treninzi ove nedelje',tr+(plan?' od '+plan:''),a?(weekOf(a)?weekOf(a)+'. nedelja programa':'program još nije počeo'):'nema program']);
  const d0=parseD(todayStr()); d0.setDate(d0.getDate()-6); const f7=toStr(d0), il=(typeof ishlog!=='undefined'?ishlog:[]).filter(x=>x.clientId===k.id&&x.date>=f7);
  T.push(['Ishrana po planu',il.length?il.filter(x=>x.full).length+' od '+il.length+' d':'nema upisa','poslednjih 7 dana']);
  return `<div class="pf-tiles">${T.map(t=>`<div><span class="ip-k">${t[0]}</span><b>${esc(t[1])}</b><span class="sub">${esc(t[2])}</span></div>`).join('')}</div>`; }
function pfStrip(s){ return String(s||'').replace(/^<h2>[^<]*<\/h2>/,''); }
function pfTren(k){ const a=activeOf(k.id), w=a?weekOf(a):null, can=canWrite&&!k.arch;
  return (a?`<div class="kv"><span>Program</span><span>${esc(a.name||'Bez naziva')}</span></div><div class="kv"><span>Početak</span><span>${a.start?dmy(a.start)+(w?' ('+w+'. nedelja)':w===0?' (još nije počeo)':''):'Nije upisan'}</span></div><div class="kv"><span>Treninga u nedelji</span><span>${(a.days||[]).length}</span></div>`:`<div class="sub">Nema dodeljen program.</div>`)+
    `<div class="acts">${a?`<button class="btn small" data-np="open" data-id="${esc(k.id)}">Napredak na treningu</button><button class="btn ghost small" data-t="editProg" data-id="${esc(a.id)}" ${can?'':'disabled'}>Izmeni program</button><button class="btn ghost small" data-t="openProg" data-id="${esc(a.id)}">Otvori program</button><button class="btn ghost small" data-t="assignTo" data-id="${esc(k.id)}" ${can?'':'disabled'}>Zameni drugim</button>`:`<button class="btn small" data-t="assignTo" data-id="${esc(k.id)}" ${can?'':'disabled'}>Dodeli trening</button>`}</div>`; }
function pfIsh(k){ const pl=window.ishPlansOf?ishPlansOf(k.name):[], P=pl[0]&&pl[0].params||{}; let h='';
  if(pl.length){ h+=`<div class="kv"><span>Sačuvani planovi</span><span>${pl.length}${pl[0].created?', poslednji '+dmy(toStr(new Date(pl[0].created))):''}</span></div>`;
    if(+P.kcal) h+=`<div class="kv"><span>Zadato</span><span>${Math.round(P.kcal)} kcal · P ${Math.round(P.p||0)} · UH ${Math.round(P.c||0)} · M ${Math.round(P.f||0)}</span></div>`; }
  else h+=`<div class="sub">Nema sačuvan plan ishrane.</div>`;
  const I=window.ishK; if(I&&I.ready()&&typeof dnevnik!=='undefined'){ const d0=parseD(todayStr()); d0.setDate(d0.getDate()-6); const f7=toStr(d0), ks=dnevnik.filter(x=>x.clientId===k.id&&x.date>=f7).map(x=>dnSum([].concat(...Object.values(x.m||{})))).filter(m=>m.k>0);
    if(ks.length){ const av=x=>Math.round(ks.reduce((s,m)=>s+m[x],0)/ks.length); h+=`<div class="kv"><span>Dnevnik, prosek 7 dana</span><span>${av('k')} kcal · P ${av('p')} · ${ks.length} d</span></div>`; } }
  const can=canWrite&&!k.arch; return h+`<div class="acts">${pl.length&&+P.kcal?`<button class="btn small" data-pf="mac" ${can?'':'disabled'}>Izmeni plan</button><button class="btn ghost small" data-pf="planOpen">Otvori plan</button>`:''}<button class="btn ${pl.length&&+P.kcal?'ghost ':''}small" data-act="ishFor" ${can?'':'disabled'}>Novi plan ishrane</button></div>`; }
function pfMacCalc(m){ return Math.round(4*m.p+4*m.c+9*m.f+(m.off||0)); }
function pfMacKcal(m){ return m.km?Math.round(m.k):pfMacCalc(m); }
function pfNum(v){ return Math.max(0,+String(v).replace(',','.')||0); }
function pfMacHint(m){ const calc=pfMacCalc(m), k=pfMacKcal(m), d=k-calc, dk=k-Math.round(m.k0); let h=`<div class="pf-mh ${Math.abs(d)>20?'warn':''}">`;
  if(Math.abs(d)>20){ const dc=Math.round(d/4), df=Math.round(d/9); h+=`<b>Makrosi daju ${calc} kcal, a upisano je ${k} kcal.</b><span>Razlika je ${Math.abs(d)} kcal. Da se složi, ${d<0?'smanji':'povećaj'} ugljene hidrate za ${Math.abs(dc)} g ili masti za ${Math.abs(df)} g.</span><div class="acts"><button type="button" class="btn small" data-pf="macFix" data-id="c">${d<0?'Smanji':'Povećaj'} UH za ${Math.abs(dc)} g</button><button type="button" class="btn ghost small" data-pf="macFix" data-id="f">${d<0?'Smanji':'Povećaj'} masti za ${Math.abs(df)} g</button><button type="button" class="btn ghost small" data-pf="macFix" data-id="k">Ostavi makrose, kalorije ${calc}</button></div>`; }
  else h+=`<span>${dk?`Novi plan: ${k} kcal, ${dk>0?'+':''}${dk} kcal u odnosu na sadašnjih ${Math.round(m.k0)}.`:'Bez promene u odnosu na sadašnji plan.'} Makrosi i kalorije se slažu.</span>`;
  const ch=[['p','P'],['c','UH'],['f','M']].filter(([x])=>Math.round(m[x])!==Math.round(m[x+'0'])).map(([x,l])=>`${l} ${m[x]-m[x+'0']>0?'+':''}${Math.round(m[x]-m[x+'0'])} g`); if(ch.length) h+=`<small>Promena: ${ch.join(' · ')}</small>`;
  return h+'</div>'; }
function pfMacBody(m){ const row=(x,l,st)=>`<div class="pf-mr"><label for="pfm_${x}">${l}</label><button type="button" data-pf="macS" data-id="${x}:-${st}" aria-label="${l} minus ${st}">−</button><input id="pfm_${x}" inputmode="decimal" data-pfm="${x}" value="${x==='k'?pfMacKcal(m):Math.round(m[x])}"><button type="button" data-pf="macS" data-id="${x}:${st}" aria-label="${l} plus ${st}">+</button><span>${x==='k'?'kcal':'g'}</span></div>`;
  return row('k','Kalorije',50)+row('p','Proteini',5)+row('c','Ugljeni hidrati',5)+row('f','Masti',5)+`<div id="pfMacH">${pfMacHint(m)}</div>`; }
function pfMacOpen(k,pre){ const pl=ishPlansOf(k.name)[0]; if(!pl) return toast('Klijent nema sačuvan plan ishrane'); const P=pl.params; const m={k0:+P.kcal,p0:+P.p||0,c0:+P.c||0,f0:+P.f||0}; m.p=m.p0; m.c=m.c0; m.f=m.f0; m.k=m.k0; m.off=m.k0-(4*m.p0+4*m.c0+9*m.f0); if(Math.abs(m.off)>80) m.off=0; m.km=Math.abs(m.k0-pfMacCalc(m))>20; if(pre){ m.p=+pre.p||m.p; m.c=+pre.c; m.f=+pre.f; m.k=+pre.kcal; m.km=Math.abs(m.k-pfMacCalc(m))>20; }
  const SL=window.ishK?ishK.SLOT_L:{}, rs=izOf(k.id), lr=rs[rs.length-1], rep=lr?[lr.hard,lr.note].filter(x=>x&&String(x).trim()).join(' '):'';
  const meals=[]; (pl.days||[]).forEach((d,di)=>d.meals.forEach((ml,mi)=>meals.push(`<label class="pf-ml"><input type="checkbox" data-pfml="${di}:${mi}"><span><b>Dan ${di+1}, ${esc((SL[ml.slot]||'obrok').toLowerCase())}</b><small>${esc(ml.title||'')}</small></span></label>`)));
  openModal(`<h3>Izmeni plan</h3><div class="sub">Sada: ${Math.round(m.k0)} kcal · P ${m.p0} · UH ${m.c0} · M ${m.f0}. Promeni šta treba, sve ostalo ostaje kako jeste.</div>
  <h4 class="ip-k">1. Makrosi</h4><div id="pfMac">${pfMacBody(m)}</div>
  <h4 class="ip-k" style="margin-top:14px">2. Šta menjamo u jelima (nije obavezno)</h4>
  <div class="f"><label for="pfChg" style="position:absolute;left:-9999px">Šta menjamo u jelima</label><textarea id="pfChg" style="min-height:84px" placeholder="Tvojim rečima, npr. ne želi tunjevinu, umesto ovsene kaše hoće jaja, dodaj užinu posle treninga"></textarea></div>
  ${rep?`<button type="button" class="pf-rep" data-pf="chgRep"><small>Iz poslednjeg izveštaja (${dmy(lr.date)}), dodirni da ubaciš</small><span>${esc(rep.length>220?rep.slice(0,220)+'...':rep)}</span></button>`:''}
  ${meals.length?`<details class="pf-det"><summary>Zameni cele obroke (${meals.length} u planu)</summary><div class="sub">Obeleži obrok koji je klijentu dosadio. Dobija novo jelo, ostali ostaju.</div>${meals.join('')}</details>`:''}
  <label class="pf-ml"><input type="checkbox" id="pfMem"><span><b>Zapamti kao trajnu smernicu za klijenta</b><small>Važi i za svaki sledeći plan, npr. „ne jede ribu".</small></span></label>
  <div class="sub">Makrosi se preračunaju odmah. Zamena jela ide preko generatora i traje do dva minuta. Na kraju dobijaš pregled svih promena pre čuvanja.</div>
  <div class="foot"><button class="btn ghost" data-m="cancel">Odustani</button><button class="btn ghost" data-pf="macMan" title="Postavlja nove makrose kao cilj i otvara plan bez automatskih izmena, pa količine i namirnice podešavaš ručno">Izmeni ručno</button><button class="btn" data-pf="macOk">Primeni izmene</button></div>`,{mac:m,plan:pl,rep}); }
document.addEventListener('input',e=>{ const t=e.target; if(!t.dataset||!t.dataset.pfm||typeof mCtx==='undefined'||!mCtx||!mCtx.mac) return; const m=mCtx.mac, x=t.dataset.pfm, v=pfNum(t.value); if(x==='k'){ m.k=v; m.km=true; } else { m[x]=v; if(!m.km){ const e2=$('pfm_k'); if(e2) e2.value=pfMacCalc(m); } } $('pfMacH').innerHTML=pfMacHint(m); });
function pfPodaci(k,mb,pc){ const gs=(k.groups||[]).map(id=>grupe.find(g=>g.id===id)).filter(Boolean);
  return `<h2>Članarina</h2><div class="kv"><span>Period</span><span>${k.mFrom||k.mTo?esc((dmy(k.mFrom)||'?')+' do '+(dmy(k.mTo)||'?')):'Nije upisano'}</span></div>
  ${mb.days!=null?`<div class="kv"><span>Stanje</span><span class="sub ${mb.cls||'green'}" style="font-size:13px">${mb.days<0?'istekla pre '+(-mb.days)+' d.':mb.days===0?'ističe danas':'još '+mb.days+' d.'}</span></div>`:''}
  <h2>Plaćanje</h2>${pc.has?`${k.offer?`<div class="kv"><span>Paket</span><span>${esc(k.offer)}</span></div>`:''}<div class="kv"><span>Cena</span><span>${eur(pc.price)}</span></div><div class="kv"><span>Uplaćeno</span><span class="sub green" style="font-size:13px">${eur(pc.paid)}</span></div><div class="kv"><span>Preostalo</span><span>${eur(pc.rest)}</span></div>${pc.next?`<div class="kv"><span>Sledeća rata</span><span class="sub ${pc.days<0?'red':pc.days<=7?'amber':''}" style="font-size:13px">${eur(pc.next.amount)} · ${dmy(pc.next.date)} (${dueTxt(pc.days)})</span></div>`:(pc.rest>0?`<div class="kv"><span>Sledeća rata</span><span>Nije zakazana</span></div>`:'')}`:`<div class="sub">Nema upisanih uplata ni rata.</div>`}
  ${(k.type||'ind')==='sam'?'':upitPanel(k)}
  <h2>Lični podaci</h2><div class="kv"><span>Trener</span><span>${esc(k.trainer||'Nije dodeljen')}</span></div><div class="kv"><span>Pol</span><span>${k.sex==='m'?'Muški':k.sex==='z'?'Ženski':'Nije upisano'}</span></div><div class="kv"><span>Email</span><span>${esc(k.email||'Nije upisano')}</span></div><div class="kv"><span>Telefon</span><span>${esc(k.tel||'Nije upisano')}</span></div><div class="kv"><span>Instagram</span><span>${esc(k.ig||'Nije upisano')}</span></div><div class="kv"><span>Grupe</span><span>${gs.length?gs.map(g=>esc(g.name)).join(', '):'Nijedna'}</span></div>
  ${k.note?`<h2>Napomena</h2><div style="white-space:pre-wrap;font-size:13px;color:var(--tx2)">${esc(k.note)}</div>`:''}
  <div class="acts" style="border-top:1px solid var(--line);padding-top:12px"><button class="btn ghost small" data-act="editUser" ${canWrite?'':'disabled'}>Izmeni podatke</button><button class="btn ghost small" data-act="${k.arch?'unarch':'arch'}" ${canWrite?'':'disabled'}>${k.arch?'Vrati u aktivne':'Prebaci u bivše klijente'}</button></div>`; }
function pfPregled(k){ const sam=(k.type||'ind')==='sam', a=activeOf(k.id), pl=window.ishPlansOf?ishPlansOf(k.name):[], rs=izOf(k.id), st=izStatus(k), pend=rs.filter(r=>!r.rev).length;
  const rep=sam?'Samostalni korisnici ne šalju izveštaj':(k.repDay!=null&&k.repDay!==''?`${DAYS[+k.repDay]}, na ${+k.repEvery===14?'dve nedelje':'nedelju dana'}`:'Nije podešeno');
  const row=(l,v,tab)=>`<button class="pf-row" data-pf="tab" data-id="${tab}"><span>${l}</span><span>${v}</span><i aria-hidden="true">›</i></button>`;
  return `<div class="pf-rows">${row('Izveštaji',sam?'ne šalje':esc(rs.length?rs.length+', '+(pend?pend+' čeka pregled':'svi pregledani'):'još nema')+`<small>${esc(rep)}</small>`,'izvestaji')}${row('Trening',a?esc(a.name||'Program')+`<small>${weekOf(a)?weekOf(a)+'. nedelja':'još nije počeo'}</small>`:'nema program','trening')}${row('Ishrana',pl.length?pl.length+(pl.length===1?' plan':' plana')+(pl[0].params&&+pl[0].params.kcal?`<small>${Math.round(pl[0].params.kcal)} kcal</small>`:''):'nema plan','ishrana')}${row('Članarina',esc(mbTxt(k)),'podaci')}</div>${k.note?`<div class="np-msg">${esc(k.note)}</div>`:''}`; }
function mbTxt(k){ const m=memb(k); return m.days==null?'nije upisana':m.days<0?'istekla':'do '+dmy(k.mTo); }
function panel(k){ if(pf.cid!==k.id){ pf.cid=k.id; pf.tab='pregled'; } const mb=memb(k), pc=payCalc(k), at=pfAttn(k,mb,pc), sam=(k.type||'ind')==='sam', tabs=PF_TABS.filter(t=>!(sam&&t[0]==='izvestaji')); if(!tabs.some(t=>t[0]===pf.tab)) pf.tab='pregled';
  const sec=(id,nm,html,w)=>`<section class="pf-sec${w?' wide':''}" id="pfS_${id}"><h3>${nm}</h3>${html}</section>`;
  const body=dskOn()?sec('trening','Trening',pfTren(k))+sec('ishrana','Ishrana',pfIsh(k))+(sam?'':sec('izvestaji','Izveštaji',pfStrip(izPanel(k)),1))+sec('podaci','Podaci i članarina',pfPodaci(k,mb,pc),1):pf.tab==='trening'?pfTren(k):pf.tab==='ishrana'?pfIsh(k):pf.tab==='izvestaji'?pfStrip(izPanel(k)):pf.tab==='podaci'?pfPodaci(k,mb,pc):pfPregled(k);
  return `<aside class="panel" aria-label="Profil korisnika"><div class="pback" style="display:flex;justify-content:${dskOn()?'flex-end':'space-between'};gap:8px">${dskOn()?'':`<button class="btn ghost small" data-act="closePanel">← Nazad</button>`}${k.arch?'':`<button class="btn ghost small" data-ka="open" data-id="${esc(k.id)}">Prikaz klijenta</button>`}</div>
  <div class="hd"><div style="display:flex;gap:12px;align-items:center;min-width:0"><div class="av">${avIn(k)}</div><div style="min-width:0"><div class="nm">${esc(k.name||'Bez imena')}</div><div class="sub">${sam?'Samostalni':'Individualni'}${k.trainer?' · '+esc(k.trainer):''}${k.arch?' · bivši klijent':''}${k.demo?' · probni':''}</div></div></div><button class="icon-btn" data-act="editUser" aria-label="Izmeni korisnika" ${canWrite?'':'disabled'}>${ic('edit')}</button></div>
  ${at.length?`<div class="pf-attn" role="list" aria-label="Traži pažnju">${at.map(x=>`<button role="listitem" class="${x.c}" ${x.a}><span>${esc(x.t)}</span><i aria-hidden="true">›</i></button>`).join('')}</div>`:`<div class="pf-ok">Sve je u redu, ništa ne čeka tvoju reakciju.</div>`}
  ${sam?'':pfTiles(k)+pfGoal(k)}
  <div class="pf-tabs" role="tablist">${tabs.map(t=>`<button role="tab" aria-selected="${pf.tab===t[0]}" class="${pf.tab===t[0]?'on':''}" data-pf="tab" data-id="${t[0]}">${t[1]}</button>`).join('')}</div>
  <div class="pf-body">${body}</div></aside>`; }
function pfClick(t){ const a=t.dataset.pf, k=klijenti.find(x=>x.id===selId);
  if(a==='goal'&&k) return ciljOpen(k);
  if(a.slice(0,4)==='goal') return ciljClick(a,t,klijenti.find(x=>x.id===(mCtx&&mCtx.kid)));
  if(a==='mac'&&k) return pfMacOpen(k);
  if(a==='macS'){ const m=mCtx.mac, [x,d]=t.dataset.id.split(':'); if(x==='k'){ m.k=Math.max(0,pfMacKcal(m)+(+d)); m.km=true; } else m[x]=Math.max(0,m[x]+(+d)); $('pfMac').innerHTML=pfMacBody(m); return; }
  if(a==='macFix'){ const m=mCtx.mac, d=pfMacKcal(m)-pfMacCalc(m), x=t.dataset.id; if(x==='c') m.c=Math.max(0,Math.round(m.c+d/4)); else if(x==='f') m.f=Math.max(0,Math.round(m.f+d/9)); m.km=false; $('pfMac').innerHTML=pfMacBody(m); return; }
  if(a==='chgRep'){ const e=$('pfChg'); e.value=(e.value.trim()?e.value.trim()+'\n':'')+'Klijent u izveštaju: '+mCtx.rep; e.focus(); return; }
  if(a==='planOpen'){ const pl=k&&ishPlansOf(k.name)[0]; if(!pl) return; route={v:'ishrana',list:null}; selId=null; render(); window.ishAdjustPlan(pl,null); window.scrollTo(0,0); return; }
  if(a==='macMan'){ const pl=mCtx.plan, m=mCtx.mac, np0={kcal:pfMacKcal(m),p:Math.round(m.p),c:Math.round(m.c),f:Math.round(m.f)}; if(Math.abs(np0.kcal-pfMacCalc(m))>50){ toast('Kalorije i makrosi se ne slažu, izaberi jedan od predloga'); return; }
    closeModal(); route={v:'ishrana',list:null}; selId=null; render(); window.ishAdjustPlan(pl,np0,{manual:true}); window.scrollTo(0,0); return; }
  if(a==='macOk'){ const pl=mCtx.plan, m=mCtx.mac, SL=window.ishK?(ishK.slotCtx&&ishK.slotCtx(pl),ishK.SLOT_L):{}, np0={kcal:pfMacKcal(m),p:Math.round(m.p),c:Math.round(m.c),f:Math.round(m.f)}, same=np0.kcal===Math.round(m.k0)&&np0.p===m.p0&&np0.c===m.c0&&np0.f===m.f0;
    if(Math.abs(np0.kcal-pfMacCalc(m))>50){ toast('Kalorije i makrosi se ne slažu, izaberi jedan od predloga'); return; }
    const sel=[...document.querySelectorAll('[data-pfml]:checked')].map(c=>{ const [di,mi]=c.dataset.pfml.split(':'), ml=pl.days[+di].meals[+mi]; return `Dan ${+di+1}, ${(SL[ml.slot]||'obrok').toLowerCase()} (${ml.title||'bez naziva'})`; });
    const txt=$('pfChg').value.trim(), msg=[txt, sel.length?'Zameni sledeće obroke novim, drugačijim jelima, ostale obroke ne diraj: '+sel.join('; ')+'.':''].filter(Boolean).join('\n'), mem=$('pfMem').checked&&!!txt;
    if(same&&!msg){ toast('Nisi ništa promenio'); return; }
    closeModal(); route={v:'ishrana',list:null}; selId=null; render(); window.ishAdjustPlan(pl,same?null:np0,{msg,mem}); window.scrollTo(0,0); return; }
  if(t.dataset.pf==='tab'&&dskOn()){ const e=document.getElementById('pfS_'+(t.dataset.id==='pregled'?'trening':t.dataset.id)); if(e) e.scrollIntoView({behavior:'smooth',block:'start'}); return; }
  if(t.dataset.pf==='tab'){ pf.tab=t.dataset.id; render(); const p=document.querySelector('.panel .pf-tabs'); if(p&&p.scrollIntoView) p.scrollIntoView({block:'nearest'}); } }
