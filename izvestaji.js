// ================= IZVEŠTAJI (faza 4) =================
// Učitava se pre glavne skripte: ovde su samo deklaracije.
var izvestaji=[], iz={cid:null,edit:null,open:null,q:''};
var IZ_D=['Pon','Uto','Sre','Čet','Pet','Sub','Ned'];
var IZ_SC=[['san','Kvalitet sna'],['energija','Energija'],['glad','Nivo gladi'],['varenje','Varenje'],['stres','Stres']];
var izReal=[], staro=[];
// stari izvestaji iz prethodne aplikacije: jedan dokument po klijentu, prikazuju se kao pregledani izvestaji
function izMerge(){ const ids=new Set(izReal.map(r=>r.id)), syn=[]; staro.forEach(s=>(s.reps||[]).forEach(x=>{ const id='old_'+s.clientId+'_'+x.date; if(ids.has(id)) return; syn.push({id,clientId:s.clientId,date:x.date,w:x.w!=null?[String(x.w)]:[],waist:x.wb!=null?String(x.wb):'',stepsAvg:x.st?String(x.st):'',old:true,rev:{by:'stara aplikacija',at:0},createdAt:+parseD(x.date)||0}); })); izvestaji=izReal.concat(syn); }
function izInit(){ sub_('izvestaji',v=>{ izReal=v; izMerge(); }); sub_('staro',v=>{ staro=v; izMerge(); }); }
function izPending(){ return izvestaji.filter(r=>!r.rev&&klijenti.some(k=>k.id===r.clientId&&!k.arch)).sort((a,b)=>(a.createdAt||0)-(b.createdAt||0)); }
function izPendList(){ const p=izPending(); return p.length?`<h2>Izveštaji koji čekaju pregled (${p.length})</h2><div class="list">${p.map(r=>{ const k=klijenti.find(x=>x.id===r.clientId); const w=izW(r); return `<button class="row" data-iz="openRep" data-id="${esc(r.id)}"><span class="nm" style="font-size:14px">${esc(k?k.name:'Klijent')}</span><span class="sub amber" style="font-size:13px">${dmy(r.date)}${w!=null?' · prosek '+izNum(w,1)+' kg':''} · otvori</span></button>`; }).join('')}</div>`:''; }
function izOf(cid){ return izvestaji.filter(r=>r.clientId===cid).sort((a,b)=>String(a.date).localeCompare(String(b.date))); }
function izNums(a){ return (a||[]).map(x=>parseFloat(String(x).replace(',','.'))).filter(x=>isFinite(x)&&x>0); }
function izAvg(a,dec){ const n=izNums(a); if(!n.length) return null; const v=n.reduce((s,x)=>s+x,0)/n.length; const p=Math.pow(10,dec||0); return Math.round(v*p)/p; }
function izW(r){ return izAvg(r.w,1); }
function izSteps(r){ const d=izAvg(r.steps,0); return d!=null?d:(+r.stepsAvg||null); }
function izPer(r){ return +r.per===14?14:7; }
// oznake dana: novi izveštaji pamte od kog datuma kreće period, stari su po danima u nedelji
function izLabs(r){ if(!r||!r.from) return IZ_D; return Array.from({length:Math.max(izPer(r),(r.w||[]).length>7?14:7)},(_,i)=>{ const d=parseD(r.from); d.setDate(d.getDate()+i); return d.getDate()+'.'+(d.getMonth()+1)+'.'; }); }
function izHalfTxt(r){ if(izPer(r)!==14) return ''; const a=izAvg((r.w||[]).slice(0,7),1), b=izAvg((r.w||[]).slice(7),1); return [a!=null?'1. ned. '+izNum(a,1):'',b!=null?'2. ned. '+izNum(b,1):''].filter(Boolean).join(' · '); }
function izReady(r){ return izAvg(String(r.ready||'').split(/[\s,;]+/),1); }
function izNum(n,dec){ return n==null?'nema':Number(n).toLocaleString('sr-RS',{minimumFractionDigits:dec||0,maximumFractionDigits:dec||0}); }
// ---------- rok izveštaja: otvara se 2 dana pre dana izveštaja, zatvara se tog dana u 14 h ----------
// Ko propusti rok, sledeću šansu ima na isti dan sledeće nedelje, i od tog izveštaja mu se dalje računa ritam.
var IZ_OPEN_DAYS=2, IZ_CLOSE_H=14, IZ_DN=['nedelja','ponedeljak','utorak','sreda','četvrtak','petak','subota'], IZ_DA=['nedelju','ponedeljak','utorak','sredu','četvrtak','petak','subotu'];
function izAdd(ds,n){ const d=parseD(ds); d.setDate(d.getDate()+n); return toStr(d); }
function izDm(ds){ const d=parseD(ds); return d.getDate()+'.'+(d.getMonth()+1)+'.'; }
function izDayNm(ds){ return IZ_DN[parseD(ds).getDay()]; }
function izWin(k,nowMs){ if(!k||(k.type||'ind')==='sam'||k.repDay==null||k.repDay==='') return {free:true};
  const rd=+k.repDay, every=+k.repEvery===14?14:7, now=nowMs!=null?new Date(nowMs):new Date(), today=toStr(now);
  const closeOf=ds=>{ const d=parseD(ds); d.setHours(IZ_CLOSE_H,0,0,0); return d.getTime(); }, openOf=ds=>{ const d=parseD(izAdd(ds,-IZ_OPEN_DAYS)); d.setHours(0,0,0,0); return d.getTime(); };
  const near=ds=>{ for(const o of [0,1,-1,2,-2,3,-3]){ const x=izAdd(ds,o); if(parseD(x).getDay()===rd) return x; } return ds; };
  const nextOnOrAfter=ds=>{ let x=ds; while(parseD(x).getDay()!==rd) x=izAdd(x,1); return x; };
  const rs=izOf(k.id), last=rs[rs.length-1], A=last?near(last.date):null, T=now.getTime();
  const ovr=k.repOpen&&+k.repOpen.until>T&&!(last&&(+last.createdAt||0)>(+k.repOpen.at||0));
  if(A&&T<closeOf(A)&&last.date>=izAdd(A,-IZ_OPEN_DAYS-1)) return {sent:true,due:A,last,next:izAdd(A,every),canEdit:true,every};
  let first; if(A) first=izAdd(A,every); else if(k.mFrom){ first=nextOnOrAfter(izAdd(k.mFrom,1)); if(every===14) first=izAdd(first,7); } else first=nextOnOrAfter(today);
  let due=first; while(T>=closeOf(due)) due=izAdd(due,7);
  const missed=due>first&&!!last&&!last.old, open=T>=openOf(due)||!!ovr;
  return {due,first,every,last,open,ovr:!!ovr&&T<openOf(due),ovrUntil:ovr?+k.repOpen.until:0,lastDay:today===due&&T>=openOf(due),missed,missedDue:missed?izAdd(due,-7):'',opens:izAdd(due,-IZ_OPEN_DAYS),close:closeOf(due)}; }
// stanje izveštaja, za liste kod trenera
function izStatus(k){ if((k.type||'ind')==='sam') return {cls:'',txt:'Samostalni, bez izveštaja',ord:9}; const W=izWin(k); if(W.free) return {cls:'',txt:'Dan izveštaja nije podešen',ord:8};
  if(W.sent) return {cls:'green',txt:`Poslat ${dmy(W.last.date)} Sledeći u ${IZ_DA[parseD(W.next).getDay()]} ${izDm(W.next)}`,ord:5};
  if(W.open) return {cls:W.lastDay?'red':'amber',txt:W.ovr?`Otvoren ručno do ${izDm(toStr(new Date(W.ovrUntil)))}`:W.lastDay?`Rok je danas do ${IZ_CLOSE_H} h`:`Otvoren, rok je ${izDayNm(W.due)} ${izDm(W.due)} do ${IZ_CLOSE_H} h`,ord:2};
  if(W.missed){ const td=toStr(new Date())===W.missedDue, t2=`Sledeći termin: ${izDayNm(W.opens)} ${izDm(W.opens)}`; return {cls:td?'red':'',txt:'Rok za izveštaj je prošao. '+t2,t1:'Rok za izveštaj je prošao',t2,missed:true,ord:td?0:6}; }
  return {cls:'',txt:`Sledeći u ${IZ_DA[parseD(W.due).getDay()]} ${izDm(W.due)}, otvara se ${izDm(W.opens)}`,ord:6}; }
// jednostavan linijski grafik
function izChart(pts,unit,dec){ pts=pts.filter(p=>p.y!=null); if(pts.length<2) return `<div class="sub">Grafik se pojavljuje posle dva izveštaja sa ovim podatkom.${pts.length?' Do sada: '+izNum(pts[0].y,dec)+' '+unit+'.':''}</div>`;
  const W=320,H=130,L=40,R=12,T=14,B=24; const ys=pts.map(p=>p.y); let mn=Math.min(...ys), mx=Math.max(...ys); if(mx-mn<1){ mn-=0.5; mx+=0.5; } const pad=(mx-mn)*0.15; mn-=pad; mx+=pad;
  const t0=pts[0].t, t1=pts[pts.length-1].t, byT=t0!=null&&t1>t0; const X=i=>L+(W-L-R)*(byT?(pts[i].t-t0)/(t1-t0):i/(pts.length-1)), Y=v=>T+(H-T-B)*(1-(v-mn)/(mx-mn));
  const line=pts.map((p,i)=>`${X(i).toFixed(1)},${Y(p.y).toFixed(1)}`).join(' '); const d=pts[pts.length-1].y-pts[0].y;
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Grafik, ${pts.length} tačaka, od ${izNum(pts[0].y,dec)} do ${izNum(pts[pts.length-1].y,dec)} ${unit}" style="width:100%;max-width:520px;height:auto;display:block">
    <line x1="${L}" y1="${Y(mn+pad)}" x2="${W-R}" y2="${Y(mn+pad)}" stroke="var(--line)" stroke-width="1"/><line x1="${L}" y1="${Y(mx-pad)}" x2="${W-R}" y2="${Y(mx-pad)}" stroke="var(--line)" stroke-width="1"/>
    <text x="${L-6}" y="${Y(mx-pad)+4}" text-anchor="end" font-size="10" fill="var(--mu)">${izNum(mx-pad,dec)}</text><text x="${L-6}" y="${Y(mn+pad)+4}" text-anchor="end" font-size="10" fill="var(--mu)">${izNum(mn+pad,dec)}</text>
    <polyline points="${line}" fill="none" stroke="var(--pri)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    ${pts.map((p,i)=>`<circle cx="${X(i).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="${pts.length>40?1.5:pts.length>20?2.5:3.5}" fill="var(--acc)"/>`).join('')}
    <text x="${L}" y="${H-6}" font-size="10" fill="var(--mu)">${esc(pts[0].x)}</text><text x="${W-R}" y="${H-6}" text-anchor="end" font-size="10" fill="var(--mu)">${esc(pts[pts.length-1].x)}</text></svg>
    <div class="sub">Od početka: ${izNum(pts[0].y,dec)} → ${izNum(pts[pts.length-1].y,dec)} ${unit} (${d>0?'+':''}${izNum(d,dec)} ${unit})${byT?', za '+izSpan(t1-t0):''}.</div>`; }
function izSpan(ms){ const w=Math.round(ms/604800000); return w<9?w+' '+(w===1?'nedelju':w>=2&&w<=4?'nedelje':'nedelja'):(m=>m+(m%10>=2&&m%10<=4&&(m<12||m>14)?' meseca':m%10===1&&m!==11?' mesec':' meseci'))(Math.round(ms/2629800000)); }
function izT(r){ return parseD(r.date).getTime(); }
// tempo promene mase u poslednje 4 nedelje, vidi ga samo tim
function izTempo(rs){ const a=rs.map(r=>({t:izT(r),w:izW(r)})).filter(x=>x.w!=null); if(a.length<2) return null; const last=a[a.length-1]; const win=a.filter(x=>last.t-x.t<=29*86400000); const first=win[0]; const days=(last.t-first.t)/86400000; if(days<7) return null;
  const perW=(last.w-first.w)/(days/7); return {perW,pct:Math.abs(perW)/last.w*100,weeks:Math.round(days/7),n:win.length}; }
function izTempoCard(rs){ const t=izTempo(rs); let b; if(!t) b='<div class="sub">Tempo se računa kad postoje bar dva izveštaja sa masom u razmaku od nedelju dana.</div>';
  else { const flat=Math.abs(t.perW)<0.1, fast=t.pct>1; b=`<div class="big">${flat?'Bez promene':(t.perW>0?'+':'')+izNum(t.perW,2)+' kg nedeljno'}</div><div class="sub ${fast?'amber':''}">${flat?'Manje od 0,1 kg nedeljno':izNum(t.pct,1)+'% telesne mase nedeljno'+(fast?', brže od 1% nedeljno':'')} · poslednje ${t.weeks} ${t.weeks===1?'nedelja':t.weeks<5?'nedelje':'nedelja'}, ${t.n} izveštaja</div>`; }
  return `<div class="card"><h2>Tempo promene mase</h2>${b}<div class="sub">Samo za tim, klijent ovo ne vidi.</div></div>`; }
// mesečna statistika: jedan red po mesecu
function izMonths(rs){ const M={}; rs.forEach(r=>{ const key=String(r.date).slice(0,7); (M[key]=M[key]||[]).push(r); });
  const avg=(a,dec)=>{ a=a.filter(x=>x!=null&&isFinite(x)&&x>0); if(!a.length) return null; const p=Math.pow(10,dec); return Math.round(a.reduce((s,x)=>s+x,0)/a.length*p)/p; };
  const num=x=>{ const n=parseFloat(String(x==null?'':x).replace(',','.')); return isFinite(n)?n:null; };
  return Object.keys(M).sort().map(key=>{ const a=M[key]; const td=a.map(r=>num(r.trDone)), tp=a.map(r=>num(r.trPlan)); const both=a.filter((r,i)=>td[i]!=null&&tp[i]>0); const dd=a.map(r=>num(r.dietDays)).filter(x=>x!=null);
    return {key,n:a.length,w:avg(a.map(izW),1),waist:avg(a.map(r=>num(r.waist)),1),steps:avg(a.map(izSteps),0),sleep:avg(a.map(r=>num(r.sleepH)),1),tr:both.length?Math.round(both.reduce((s,r)=>s+num(r.trDone),0)/both.reduce((s,r)=>s+num(r.trPlan),0)*100):null,diet:dd.length?(()=>{ const q=a.filter(r=>num(r.dietDays)!=null); return Math.round(q.reduce((s,r)=>s+Math.min(izPer(r),num(r.dietDays)),0)/q.reduce((s,r)=>s+izPer(r),0)*100); })():null}; }); }
function izMonthTable(rs){ const ms=izMonths(rs); if(!ms.length) return ''; const MN=['januar','februar','mart','april','maj','jun','jul','avgust','septembar','oktobar','novembar','decembar'];
  const dl=(v,p,dec,u)=>{ if(v==null) return '<span class="sub">nema</span>'; let s=izNum(v,dec)+(u||''); if(p!=null){ const d=Math.round((v-p)*10)/10; if(d) s+=` <span class="sub">(${d>0?'+':''}${izNum(d,dec)})</span>`; } return s; };
  const v=(x,dec,u)=>x==null?'<span class="sub">nema</span>':izNum(x,dec)+(u||'');
  return `<h2>Mesečna statistika</h2><div class="iz-tblw"><table class="iz-tbl"><thead><tr><th>Mesec</th><th>Prosek mase</th><th>Struk</th><th>Koraci</th><th>San</th><th>Treninzi</th><th>Ishrana po planu</th><th>Izveštaja</th></tr></thead><tbody>${ms.slice().reverse().map(m=>{ const i=ms.indexOf(m), p=i>0?ms[i-1]:null; const [y,mo]=m.key.split('-'); return `<tr><th>${MN[+mo-1]||''} ${y}</th><td>${dl(m.w,p&&p.w,1,' kg')}</td><td>${dl(m.waist,p&&p.waist,1,' cm')}</td><td>${v(m.steps,0)}</td><td>${v(m.sleep,1,' h')}</td><td>${v(m.tr,0,'%')}</td><td>${v(m.diet,0,'%')}</td><td>${m.n}</td></tr>`; }).join('')}</tbody></table></div><div class="sub">U zagradi je promena u odnosu na prethodni mesec. Treninzi su odrađeni od planiranih, ishrana su dani po planu od ukupno dana.</div>`; }
function izShort(d){ const x=parseD(d); return x.getDate()+'.'+(x.getMonth()+1)+'.'; }
// ---- prikazi ----
function vIzv(){ return iz.edit?vIzForm(): iz.cid?vIzClient(): vIzAll(); }
function vIzAll(){ const list=klijenti.filter(k=>!k.arch&&(k.type||'ind')==='ind'&&(!iz.q||normS(k.name).includes(normS(iz.q)))).map(k=>({k,st:izStatus(k)})).sort((a,b)=>a.st.ord-b.st.ord||normS(a.k.name).localeCompare(normS(b.k.name)));
  const late=list.filter(x=>x.st.missed).length, today=list.filter(x=>x.st.ord===2).length;
  let h=topBar('Izveštaji','','');
  h+=`<div class="acts"><span class="chip">Propustili rok: ${late}</span><span class="chip">Otvoren sada: ${today}</span><span class="chip">Ukupno klijenata: ${list.length}</span></div>`;
  h+=anQueue();
  h+=`<h2>Svi klijenti</h2><label><span style="position:absolute;left:-9999px">Pretraga klijenata</span><input class="search" id="izq" data-keep="1" placeholder="Pretraži klijente" value="${esc(iz.q)}"></label>`;
  if(list.length&&dskOn()) h+=dTable([['Klijent','2fr'],['Raspored','1.5fr'],['Stanje','2fr'],['Prosek mase','1fr'],['Promena','1fr'],['Izveštaja','.7fr']],list.map(({k,st})=>{ const rs=izOf(k.id), l=rs[rs.length-1], p=rs[rs.length-2], w=l?izW(l):null, pw=p?izW(p):null; return {attr:`data-iz="client" data-id="${esc(k.id)}"`,cells:[`<b>${esc(k.name)}</b>`,`<span class="sub">${k.repDay!=null&&k.repDay!==''?DAYS[+k.repDay]+', '+(+k.repEvery===14?'na dve nedelje':'svake nedelje'):'dan nije podešen'}</span>`,`<span class="sub ${st.cls}">${esc(st.txt)}</span>`,w!=null?izNum(w,1)+' kg':'<span class="sub">nema</span>',w!=null&&pw!=null?(w-pw>0?'+':'')+izNum(w-pw,1)+' kg':'',String(rs.length)]}; }));
  else h+= list.length?`<div class="list">${list.map(({k,st})=>{ const rs=izOf(k.id), l=rs[rs.length-1], p=rs[rs.length-2]; const w=l?izW(l):null, pw=p?izW(p):null; return `<button class="row" data-iz="client" data-id="${esc(k.id)}" style="flex-wrap:wrap"><span style="min-width:160px"><span class="nm" style="font-size:15px">${esc(k.name)}</span><br><span class="sub">${k.repDay!=null&&k.repDay!==''?DAYS[+k.repDay]+', '+(+k.repEvery===14?'na dve nedelje':'svake nedelje'):'dan nije podešen'} · izveštaja: ${rs.length}</span></span><span style="text-align:right"><span class="sub ${st.cls}" style="font-size:13px">${esc(st.txt)}</span>${w!=null?`<br><span class="sub">prosek ${izNum(w,1)} kg${pw!=null?' ('+(w-pw>0?'+':'')+izNum(w-pw,1)+')':''}</span>`:''}</span></button>`; }).join('')}</div>`:`<div class="empty">${klijenti.length?'Nema klijenata za ovu pretragu.':'Još nema klijenata.'}</div>`;
  return `<div class="cols"><div class="left">${h}</div></div>`; }
function izRow(l,v){ return v==null||v===''?'':`<div class="kv"><span>${l}</span><span>${esc(v)}</span></div>`; }
function vIzClient(){ const k=klijenti.find(x=>x.id===iz.cid); if(!k){ iz.cid=null; return vIzAll(); } const rs=izOf(k.id), st=izStatus(k), f=k.sex==='m';
  let h=topBar(`Izveštaji: ${esc(k.name)}`,`<button data-iz="all">Izveštaji</button><span>›</span><span>${esc(k.name)}</span>`,`<button class="btn" data-iz="new" ${canWrite?'':'disabled'}>Novi izveštaj</button>`);
  h+=`<div class="acts"><span class="sub ${st.cls}" style="font-size:13px">${esc(st.txt)}</span><span class="sub">${k.repDay!=null&&k.repDay!==''?'šalje '+DAYS[+k.repDay]+', '+(+k.repEvery===14?'na dve nedelje':'svake nedelje'):'dan izveštaja nije podešen, podesi ga u izmeni klijenta'}</span></div>`;
  h+=`<div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(280px,1fr))"><div class="card"><h2>Prosečna telesna masa (kg), od početka</h2>${izChart(rs.map(r=>({x:izShort(r.date),t:izT(r),y:izW(r)})),'kg',1)}</div><div class="card"><h2>Obim struka oko pupka (cm), od početka</h2>${izChart(rs.map(r=>({x:izShort(r.date),t:izT(r),y:+String(r.waist||'').replace(',','.')||null})),'cm',1)}</div><div class="card"><h2>Koraci, dnevni prosek</h2>${izChart(rs.map(r=>({x:izShort(r.date),t:izT(r),y:izSteps(r)})),'koraka',0)}</div><div class="card"><h2>San, sati u proseku</h2>${izChart(rs.map(r=>({x:izShort(r.date),t:izT(r),y:+String(r.sleepH||'').replace(',','.')||null})),'h',1)}</div>${izTempoCard(rs)}</div>`;
  h+=izMonthTable(rs);
  h+=`<h2>Svi izveštaji (${rs.length})</h2>`;
  h+= rs.length?`<div class="list">${rs.slice().reverse().map(r=>{ const w=izW(r), nW=izNums(r.w).length, op=iz.open===r.id; const sc=r.sc||{};
    return `<div class="card" style="gap:8px"><button data-iz="toggle" data-id="${esc(r.id)}" style="border:none;background:none;color:inherit;padding:0;text-align:left;display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;width:100%"><span class="nm" style="font-size:15px">${dmy(r.date)} ${r.rev?'':'<span class="chip">čeka pregled</span>'}</span><span class="sub" style="font-size:13px">${w!=null?'prosek '+izNum(w,1)+' kg':'bez mase'}${r.waist?' · struk '+esc(String(r.waist).replace('.',','))+' cm':''}${r.trDone!==''&&r.trDone!=null?' · treninzi '+esc(r.trDone)+(r.trPlan?'/'+esc(r.trPlan):''):''} ${op?'▲':'▼'}</span></button>
      ${nW&&nW<3?`<div class="sub amber">Samo ${nW} ${nW===1?'merenje':'merenja'} mase. Za pouzdan prosek trebaju najmanje 3.</div>`:''}
      ${op?`${izRow('Merenja mase',izNums(r.w).map(x=>izNum(x,1)).join(', '))}${izRow('Koraci, prosek',izSteps(r)!=null?izNum(izSteps(r),0):'')}${izRow('San',r.sleepH?String(r.sleepH).replace('.',',')+' h':'')}${IZ_SC.map(([key,l])=>izRow(l+' (1 do 5)',sc[key])).join('')}${izRow('Readiness pre treninga',r.ready?r.ready+(izReady(r)!=null?' (prosek '+izNum(izReady(r),1)+')':''):'')}${izRow('Intenzitet treninga (1 do 10)',r.intens)}${izRow('Dana po planu ishrane',r.dietDays!==''&&r.dietDays!=null?r.dietDays+' od 7':'')}${izRow('Van plana',r.offplan)}${izRow('Bolovi ili povrede',r.pain)}${izRow('Ciklus',[r.pms?'PMS ili ciklus ove nedelje':'',r.cycle].filter(Boolean).join(', '))}${izRow('Ne odgovara u ishrani',r.dislike)}${izRow('Vreme za više koraka',ciljYN(r.moreSteps))}${izRow('Vreme za više kardija',ciljYN(r.moreCardio))}
        ${r.proud?`<h2>${f?'Ponosan':'Ponosna'} na</h2><div style="white-space:pre-wrap">${esc(r.proud)}</div>`:''}${r.better?`<h2>Šta može bolje</h2><div style="white-space:pre-wrap">${esc(r.better)}</div>`:''}${r.hard?`<h2>Najteže ove nedelje</h2><div style="white-space:pre-wrap">${esc(r.hard)}</div>`:''}${r.note?`<h2>Napomena za trenera</h2><div style="white-space:pre-wrap">${esc(r.note)}</div>`:''}
        ${r.tnote?`<h2>Komentar trenera</h2><div style="white-space:pre-wrap">${esc(r.tnote)}</div>`:''}
        <div class="hint">AI analiza (doslednost, šta se desilo u odnosu na cilj i predlog izmene) pojaviće se ovde kad definišemo pravila.</div>
        ${r.rev?`<div class="sub green">Pregledao: ${esc(r.rev.by||'trener')}, ${dmy(toStr(new Date(r.rev.at||Date.now())))}</div>`:''}
        <div class="foot"><button class="btn ghost small" data-iz="edit" data-id="${esc(r.id)}" ${canWrite?'':'disabled'}>Izmeni</button>${r.rev?`<button class="btn ghost small" data-iz="unrev" data-id="${esc(r.id)}" ${canWrite?'':'disabled'}>Vrati u nepregledane</button>`:`<button class="btn small" data-iz="rev" data-id="${esc(r.id)}" ${canWrite?'':'disabled'}>Označi kao pregledano</button>`}</div>`:''}</div>`; }).join('')}</div>`:`<div class="empty">Još nema izveštaja. Dok klijentska aplikacija ne proradi, trener unosi izveštaj dugmetom „Novi izveštaj".</div>`;
  return `<div class="cols"><div class="left">${h}</div></div>`; }
function izSel(id,v,max,min){ const cur=v==null?'':String(v); return `<div class="seg${max-(min==null?1:min)+1>8?' g5':''}" role="group"><input type="hidden" id="${id}" value="${esc(cur)}">${Array.from({length:max-(min==null?1:min)+1},(_,i)=>i+(min==null?1:min)).map(n=>`<button type="button" class="${cur===String(n)?'on':''}" data-seg="${id}" data-v="${n}" aria-pressed="${cur===String(n)}">${n}</button>`).join('')}</div>`; }
function vIzForm(){ const k=klijenti.find(x=>x.id===iz.cid), r=iz.edit, f=k&&k.sex==='m', sc=r.sc||{}, a=activeOf?activeOf(k.id):null;
  const seven=(pre,arr,ph)=>`<div class="iz7">${izLabs(r).map((d,i)=>`<div><div class="sub">${d}</div><input id="${pre}${i}" inputmode="decimal" aria-label="${d}" value="${esc((arr||[])[i]??'')}" placeholder="${ph}" style="min-height:44px;padding:8px;text-align:center"></div>`).join('')}</div>`;
  let h=topBar(`${r.id?'Izmena izveštaja':'Novi izveštaj'}: ${esc(k.name)}`,`<button data-iz="all">Izveštaji</button><span>›</span><button data-iz="client" data-id="${esc(k.id)}">${esc(k.name)}</button><span>›</span><span>Izveštaj</span>`,'');
  h+=`<div class="card" style="max-width:820px;gap:16px">
  <div class="f"><label for="izDate">Datum izveštaja</label><input type="date" id="izDate" value="${esc(r.date||todayStr())}"></div>
  <div class="f"><label>Telesna masa po danima (kg), jutro, posle toaleta</label>${seven('izw',r.w,'kg')}<div class="sub imp">Upiši najmanje 3 merenja. Prosek se računa sam i on se prati na grafiku.</div>${blLinkBtn('masa','Kako se pravilno meri telesna masa')}</div>
  <div class="f"><label for="izWaist">Obim struka oko pupka (cm)</label><input id="izWaist" inputmode="decimal" value="${esc(r.waist??'')}">${blLinkBtn('struk','Kako se pravilno meri obim struka')}</div>
  <div class="f"><label>Koraci po danima</label>${seven('izs',r.steps,'')}<div class="sub">Upis svakog dana je najbolji, jer drži odgovornost. Ako nema po danima, upiši samo prosek ispod.</div></div>
  <div class="two"><div class="f"><label for="izStepsAvg">Koraci, prosek (ako nema po danima)</label><input id="izStepsAvg" inputmode="numeric" value="${esc(r.stepsAvg??'')}"></div><div class="f"><label for="izSleep">San, sati u proseku</label><input id="izSleep" inputmode="decimal" value="${esc(r.sleepH??'')}"></div></div>
  <div class="two">${IZ_SC.map(([key,l])=>`<div class="f"><label>${l} (${({glad:'1 bez gladi, 5 jaka glad',stres:'1 bez stresa, 5 veliki stres'})[key]||'1 loše, 5 odlično'})</label>${izSel('izsc_'+key,sc[key],5)}</div>`).join('')}</div>
  <div class="f"><label for="izIntens">Intenzitet treninga (1 do 10)</label>${izSel('izIntens',r.intens,10)}</div>
  <div class="hint">Readiness se ne upisuje ovde. Klijent ga ocenjuje u aplikaciji na početku svakog treninga, a prosek se sam pojavljuje u izveštaju.</div>
  <div class="two"><div class="f"><label for="izTrDone">Odrađeno treninga</label>${izSel('izTrDone',r.trDone,izPer(r),0)}</div><div class="f"><label for="izTrPlan">Planirano treninga</label>${izSel('izTrPlan',r.trPlan??(a?(a.days||[]).length:''),izPer(r),0)}</div></div>
  <div class="two"><div class="f"><label for="izDiet">Koliko dana je ishrana bila po planu</label>${izSel('izDiet',r.dietDays,izPer(r),0)}</div><div class="f"><label for="izOff">Šta je bilo van plana</label><input id="izOff" value="${esc(r.offplan||'')}"></div></div>
  <div class="f"><label for="izPain">Bolovi ili povrede ove nedelje</label><input id="izPain" value="${esc(r.pain||'')}"></div>
  <div class="f"><label for="izDis">Namirnica ili obrok koji klijentu ne odgovara</label><input id="izDis" value="${esc(r.dislike||'')}"></div>
  ${k.sex==='m'?'':`<label class="pf-ml"><input type="checkbox" id="izPms" ${r.pms?'checked':''}><span><b>PMS ili ciklus ove nedelje</b><small>Masa iz ove nedelje se ne koristi za odluku o izmenama.</small></span></label><div class="f"><label for="izCycle">Faza ciklusa, ako želiš da navedeš</label><select id="izCycle"><option value="">Ne navodim</option>${['Menstruacija','Posle menstruacije','Ovulacija','Pred menstruaciju'].map(x=>`<option ${r.cycle===x?'selected':''}>${x}</option>`).join('')}</select><div class="sub">Pomaže da se skok kilaže pred ciklus ne tumači kao zastoj.</div></div>`}
  <div class="f"><label for="izProud">Na koje 3 stvari si ${f?'najponosniji':'najponosnija'} u protekloj nedelji</label><textarea id="izProud">${esc(r.proud||'')}</textarea></div>
  <div class="f"><label for="izBetter">Šta možeš da uradiš bolje u narednoj nedelji</label><textarea id="izBetter">${esc(r.better||'')}</textarea></div>
  <div class="f"><label for="izHard">Šta ti je bilo najteže</label><textarea id="izHard">${esc(r.hard||'')}</textarea></div>
  <div class="f"><label for="izNote">Napomena ili pitanje za trenera</label><textarea id="izNote">${esc(r.note||'')}</textarea></div>
  <div class="hint">Fotografije napretka se za sada šalju na Telegram.</div>
  <div class="f"><label for="izTnote">Komentar trenera (klijent ga ne vidi)</label><textarea id="izTnote">${esc(r.tnote||'')}</textarea></div>
  <div class="foot">${r.id?`<button class="btn danger" data-iz="del">Obriši</button>`:''}<button class="btn ghost" data-iz="cancel">Odustani</button><button class="btn" data-iz="save">Sačuvaj izveštaj</button></div></div>`;
  return `<div class="cols"><div class="left">${h}</div></div>`; }
function izPanel(k){ if((k.type||'ind')==='sam') return ''; const rs=izOf(k.id), st=izStatus(k), l=rs[rs.length-1], pend=rs.filter(r=>!r.rev).length; return `<h2>Izveštaji</h2><div class="kv"><span>Stanje</span><span class="sub ${pend&&st.cls==='green'?'':st.cls}" style="font-size:13px">${esc(st.txt)}</span></div><div class="kv"><span>Ukupno izveštaja</span><span>${rs.length}${pend?', '+pend+' čeka pregled':''}</span></div><div class="acts"><button class="btn small" data-iz="${pend?'openRep':'client'}" data-id="${esc(pend?rs.filter(r=>!r.rev).slice(-1)[0].id:k.id)}">${pend?'Otvori izveštaj koji čeka':'Otvori izveštaje ('+rs.length+')'}</button>${pend?`<button class="btn ghost small" data-iz="client" data-id="${esc(k.id)}">Svi izveštaji (${rs.length})</button>`:''}</div>`; }
function izGo(o){ iz={...iz,edit:null,open:null,...o}; route={v:'izvestaji',list:null}; selId=null; render(); window.scrollTo(0,0); }
function izClick(t){ const a=t.dataset.iz, id=t.dataset.id; if(a==='menu'){ iz.menu=!iz.menu; return render(); } iz.menu=false;
  if(a==='all') return izGo({cid:null});
  if(a==='client') return izGo({cid:id});
  if(a==='openRep'){ const r=izvestaji.find(x=>x.id===id); if(r) izGo({cid:r.clientId,open:r.id}); return; }
  if(a==='rev'||a==='unrev'){ const r=izvestaji.find(x=>x.id===id); if(!r) return; return guard(async()=>{ const {id:rid,...d}=r; if(a==='rev') d.rev={by:meName||'trener',at:Date.now()}; else delete d.rev; d.updatedAt=Date.now(); await saveDoc('izvestaji',rid,d,izvestaji); render(); toast(a==='rev'?'Označeno kao pregledano':'Vraćeno u nepregledane'); }); }
  if(a==='toggle'){ iz.open=iz.open===id?null:id; return render(); }
  if(a==='cur'){ if(!id) return; iz.open=id; render(); window.scrollTo(0,0); return; }
  if(a==='tok'){ iz.tok=!iz.tok; return render(); }
  if(a==='det'){ iz.det=!iz.det; return render(); }
  if(a==='mac'){ const k=klijenti.find(x=>x.id===iz.cid); if(k&&typeof pfMacOpen==='function') pfMacOpen(k); return; }
  if(a==='new') return izGo({edit:{date:todayStr(),w:[],steps:[],sc:{}}});
  if(a==='edit'){ const r=izvestaji.find(x=>x.id===id); if(r) izGo({edit:JSON.parse(JSON.stringify(r))}); return; }
  if(a==='cancel') return izGo({});
  if(a==='del'){ const r=iz.edit; return confirmBox('Obriši izveštaj',`Izveštaj od ${dmy(r.date)} se trajno briše.`,'Obriši izveštaj',()=>guard(async()=>{ await delDoc('izvestaji',r.id,izvestaji); izGo({}); toast('Izveštaj obrisan'); })); }
  if(a==='save'){ const r=iz.edit; const v=i=>($(i)?$(i).value.trim():''); const arr=p=>izLabs(r).map((_,i)=>v(p+i)); const date=v('izDate'); if(!date){ toast('Upiši datum izveštaja'); return; }
    const sc={}; IZ_SC.forEach(([key])=>{ const x=v('izsc_'+key); if(x) sc[key]=+x; });
    const data={pms:!!($('izPms')&&$('izPms').checked),moreSteps:r.moreSteps||'',moreCardio:r.moreCardio||'',dislike:v('izDis'),clientId:iz.cid,date,w:arr('izw'),waist:v('izWaist').replace(',','.'),steps:arr('izs'),stepsAvg:v('izStepsAvg'),sleepH:v('izSleep').replace(',','.'),sc,ready:r.ready||'',intens:v('izIntens'),trDone:v('izTrDone'),trPlan:v('izTrPlan'),dietDays:v('izDiet'),offplan:v('izOff'),pain:v('izPain'),cycle:v('izCycle'),proud:v('izProud'),better:v('izBetter'),hard:v('izHard'),note:v('izNote'),tnote:v('izTnote'),createdAt:r.createdAt||Date.now(),updatedAt:Date.now()}; if(r.rev) data.rev=r.rev; if(r.from){ data.per=izPer(r); data.from=r.from; }
    const nW=izNums(data.w).length; return guard(async()=>{ const nid=await saveDoc('izvestaji',r.id||null,data,izvestaji); izGo({open:r.id||nid}); toast(nW&&nW<3?'Sačuvano, ali za prosek mase trebaju najmanje 3 merenja':'Izveštaj sačuvan'); }); }
}
document.addEventListener('input',e=>{ if(e.target.id==='izq'){ iz.q=e.target.value; render(); } });

// meni sa tri tacke na izvestaju se zatvara kad se dodirne bilo gde drugde
document.addEventListener('click',e=>{ if(!iz.menu||e.target.closest('[data-iz]')) return; iz.menu=false; if(route.v==='izvestaji') render(); });
