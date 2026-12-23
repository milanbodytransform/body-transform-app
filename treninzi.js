// ================= TRENINZI (faza 2) =================
// Učitava se pre glavne skripte: ovde su samo deklaracije, pomoćne funkcije iz index.html koriste se tek pri pozivu.
var sabloni=[], dodele=[], vezbex=[], VXB=null, vxLoading=false;
var tv={view:'home',kind:'sabloni',id:null,day:0,edit:false,draft:null,tq:'',folder:'*',vq:'',vg:'',vn:60};
var TECH={
  std:{n:'Standardne serije',f:[]},
  super:{n:'Superserija',f:[['grp','Grupa (A, B, C)','text','A']]},
  klaster:{n:'Klaster set',norep:1,f:[['n','Broj mini setova','number',4],['mrep','Ponavljanja u mini setu','text','3'],['mp','Pauza između mini setova (s)','number',15]]},
  myo:{n:'Myo-reps',norep:1,f:[['akt','Aktivaciona ponavljanja','text','12 do 15'],['mrep','Ponavljanja u mini setu','text','3 do 5']]},
  drop:{n:'Drop set',f:[['n','Broj spuštanja težine','number',2],['pad','Smanjenje težine (%)','number',20]]},
  meh:{n:'Mehanički drop set',f:[['vars','Varijante redom','text','']]},
  rp:{n:'Rest-pause',f:[['mp','Pauza pre nastavka (s)','number',15]]},
  izo:{n:'Izometrija',norep:1,f:[['hold','Trajanje zadržavanja (s)','number',30]]},
  kint:{n:'Kardio, intervali',norep:1,cardio:1,f:[['n','Ponavljanja u seriji','number',4],['rad','Interval rada (s)','number',20],['odm','Interval odmora (s)','number',40]]},
  kard:{n:'Kardio, trajanje',norep:1,cardio:1,f:[['min','Trajanje (min)','number',30],['opis','Opis (tempo, puls, nagib)','text','']]}
};
// predlog broja serija kad se doda nova vezba ili promeni tip serije (trener ga menja sa minus i plus)
var TECH_SETS={std:2,super:2,klaster:2,myo:1,drop:1,meh:1,rp:1,izo:2,kint:1,kard:1};
var MUS=['Grudi','Prednje rame','Bočno rame','Zadnje rame','Gornja leđa','Latissimus','Biceps','Triceps','Core i stabilnost','Gluteus','Gluteus medius','Kvadriceps','Zadnja loža','Aduktori','Listovi'];
var MUS_K={'Grudi':['grudi'],'Prednje rame':['ramP'],'Bočno rame':['ramB'],'Zadnje rame':['ramZ'],'Gornja leđa':['gled'],'Latissimus':['lat'],'Leđa':['lat','gled'],'Biceps':['bic'],'Triceps':['tri'],'Core i stabilnost':['core'],'Gluteus':['glut'],'Gluteus medius':['glutM'],'Kvadriceps':['kvad'],'Zadnja loža':['loza'],'Aduktori':['adukt'],'Listovi':['list'],'Noge':['kvad','loza','glut','list'],'Ramena':['ramP','ramB','ramZ'],'Ruke':['bic','tri']};
// crtež tela spreda i otpozadi, primarni mišići puni, sekundarni bleđi
function musSvg(p,s){ const st={}; (s||[]).forEach(n=>(MUS_K[n]||[]).forEach(k=>st[k]=2)); (p||[]).forEach(n=>(MUS_K[n]||[]).forEach(k=>st[k]=1)); if(!Object.keys(st).length) return '';
  const c=k=>`class="mu${st[k]===1?' p':st[k]===2?' s':''}"`, both=h=>h+`<g transform="translate(100,0) scale(-1,1)">${h}</g>`;
  const body=`<circle cx="50" cy="13" r="9"/><rect x="46" y="20" width="8" height="9" rx="3"/><path d="M33,30 Q50,25 67,30 L65,70 Q63,84 66,98 L34,98 Q37,84 35,70 Z"/>`+both(`<ellipse cx="29" cy="35" rx="8.5" ry="7.5"/><ellipse cx="25.5" cy="52" rx="6.5" ry="16" transform="rotate(6 25.5 52)"/><ellipse cx="21" cy="82" rx="5" ry="15" transform="rotate(5 21 82)"/><circle cx="19" cy="101" r="4.2"/><ellipse cx="41" cy="124" rx="10" ry="29"/><ellipse cx="40" cy="177" rx="6.8" ry="23"/><ellipse cx="39" cy="204" rx="6.5" ry="3.6"/>`);
  const front=`<rect ${c('core')} x="43.5" y="51" width="13" height="38" rx="5"/>`+both(`<ellipse ${c('ramP')} cx="31.5" cy="35" rx="4.6" ry="6"/><ellipse ${c('ramB')} cx="24.5" cy="36" rx="3.2" ry="6.4"/><rect ${c('grudi')} x="36.5" y="33.5" width="12.6" height="14.5" rx="5.5"/><ellipse ${c('bic')} cx="26" cy="53" rx="4.3" ry="10.5" transform="rotate(6 26 53)"/><ellipse ${c('core')} cx="38.8" cy="68" rx="2.8" ry="12"/><ellipse ${c('kvad')} cx="40.2" cy="126" rx="7.2" ry="22"/><ellipse ${c('adukt')} cx="47.2" cy="113" rx="2.3" ry="11"/>`);
  const back=`<path ${c('gled')} d="M50,25 L37.5,32 L41.5,49 L50,55 L58.5,49 L62.5,32 Z"/><rect ${c('core')} x="45" y="77" width="10" height="13" rx="4"/>`+both(`<ellipse ${c('ramZ')} cx="31" cy="36" rx="4.6" ry="5.6"/><ellipse ${c('ramB')} cx="24.5" cy="36" rx="3.2" ry="6.4"/><path ${c('lat')} d="M36,47 L48.6,58 L48.6,77 L38,70 Z"/><ellipse ${c('tri')} cx="26" cy="53" rx="4.3" ry="10.5" transform="rotate(6 26 53)"/><ellipse ${c('glutM')} cx="37.5" cy="92.5" rx="4.6" ry="3.6"/><ellipse ${c('glut')} cx="42" cy="103" rx="7.6" ry="8"/><ellipse ${c('loza')} cx="41" cy="133" rx="6.8" ry="18.5"/><ellipse ${c('list')} cx="40" cy="173" rx="5" ry="14"/>`);
  const fig=(m,l)=>`<figure><svg viewBox="8 0 84 212" role="img" aria-label="${l}"><g class="mu-b">${body}</g>${m}</svg><figcaption>${l}</figcaption></figure>`;
  return `<div class="mus">${fig(front,'Spreda')}${fig(back,'Otpozadi')}</div><div class="mus-leg"><span><i class="p"></i>Primarni</span>${Object.values(st).includes(2)?'<span><i class="s"></i>Sekundarni</span>':''}</div>`; }
function musSum(sel){ return (sel||[]).length?esc(sel.join(', ')):'Izaberi'; }
function musChips(id,sel){ const all=[...new Set(MUS.concat(sel||[]))]; return `<details class="vx-dd" id="${id}"><summary><span class="vx-dd-v">${musSum(sel)}</span><span class="vx-dd-a">▾</span></summary><div class="vx-dd-l">${all.map(m=>`<button type="button" class="vx-dd-i" data-t="vxM" data-on="${(sel||[]).includes(m)?1:''}" data-id="${esc(m)}"><i></i>${esc(m)}</button>`).join('')}</div></details>`; }
var VX_G=['Grudi','Leđa','Ramena','Ruke','Noge','Stabilnost','Mobilnost','Repozicija','Kardio'], VX_E=['Šipka','Bučice','Mašina','Sajla','Telesna težina','Elastična traka','Rekvizit','Bez opreme'];
function vxSegs(id,list,val){ const all=[...new Set(list.concat(val?[val]:[]))]; return `<select id="${id}"><option value="">Izaberi</option>${all.map(v=>`<option value="${esc(v)}"${v===val?' selected':''}>${esc(v)}</option>`).join('')}</select>`; }
var WD=['','Ponedeljak','Utorak','Sreda','Četvrtak','Petak','Subota','Nedelja'];
var RIR_DEF={w1:'3 do 1',comp:'2 do 0',iso:'2 do 0',url:''};
function rirCfg(){ return {...RIR_DEF,...((typeof cfg!=='undefined'&&cfg.rir)||{})}; }
var COMP_O=['cucanj','pregib u kuku','horizontalni potisak','horizontalno povlacenje','vertikalni potisak','vertikalno povlacenje','iskorak'];
function exKind(x){ const v=x.vid?vxGet(x.vid):null; if(!v) return 'iso'; const o=normS(v.o||''), e=normS(v.e||''); if(o==='mobilnost'||o==='kondicija') return 'none'; return (COMP_O.includes(o)&&(e==='sipka'||e==='bucice'))?'comp':'iso'; }
// RIR: ručno upisan važi za sve nedelje; inače 1. nedelja po podešavanju, kasnije prema vrsti vežbe
function exRir(x){ if((x.tech||'std')==='izo'||(TECH[x.tech]||{}).cardio) return null; if(x.rirM) return {w1:x.rirM,later:x.rirM,man:true}; const k=exKind(x); if(k==='none') return null; const c=rirCfg(); return {w1:c.w1,later:k==='comp'?c.comp:c.iso,kind:k}; }
function rirTxt(x){ const r=exRir(x); if(!r) return ''; return `RIR ${r.later}`; }
function rirInfo(){ const c=rirCfg(); const u=/^https:\/\//.test(c.url||'')?c.url:''; openModal(`<h3>Šta je RIR</h3><div style="color:var(--tx2)">RIR je broj ponavljanja koji ti ostaje u rezervi na kraju serije. RIR 2 znači da seriju završavaš kad bi mogao još dva čista ponavljanja.</div>
  <div class="kv"><span>Prva nedelja, sve vežbe</span><span>RIR ${esc(c.w1)}</span></div><div class="kv"><span>Kasnije, složene vežbe sa slobodnim tegovima</span><span>RIR ${esc(c.comp)}</span></div><div class="kv"><span>Kasnije, izolacione i ostale vežbe</span><span>RIR ${esc(c.iso)}</span></div>
  <div style="color:var(--tx2)">U prvoj nedelji se ide lakše da bi se uhodala tehnika, pronašle prave kilaže i telo naviklo na program bez prevelike upale mišića.</div>
  ${blLinked('rir')?blLinkBtn('rir','Pročitaj ceo tekst na blogu'):u?`<a href="${esc(u)}" target="_blank" rel="noopener" style="color:var(--acc)">Pročitaj više na blogu</a>`:`<div class="sub">Ovde se sam pojavljuje post sa bloga kome je izabrano „Otvara se iz aplikacije: RIR u treningu".</div>`}<div class="foot"><button class="btn" data-m="cancel">Zatvori</button></div>`,{}); }
function trenInit(){ sub_('sabloni',v=>{ sabloni=v; vxNmSync(); }); sub_('dodele',v=>{ dodele=v; vxNmSync(); }); sub_('vezbex',v=>{ vezbex=v; vxNmSync(); }); vxLoad(); }
// Ime vežbe u programu prati ime u bazi (veza je skriveni broj, vid). Staro ime ostaje u "al", da istorija treninga ostane spojena.
function vxNmSync(){ if(!VXB) return; const M={}; vxAll().forEach(v=>{ M[v.key]=v.n; }); [sabloni,dodele].forEach(L=>(L||[]).forEach(d=>(d.days||[]).forEach(z=>(z.ex||[]).forEach(x=>{ if(x&&x.vid){ const kk=vxKey(x.vid); if(kk!==x.vid) x.vid=kk; } const n=x&&x.vid?M[x.vid]:null; if(n&&x.n!==n){ if(x.n){ x.al=x.al||[]; if(!x.al.includes(x.n)) x.al.push(x.n); } x.n=n; } })))); }
// sva imena koja je vežba iz baze ikada imala
function vxAliases(){ const BA={}; (VXB||[]).forEach(b=>{ BA['b'+b.id]=[b.n].concat(b.al||[]); }); (VXB||[]).forEach(b=>{ if(b.to!=null) BA['b'+b.id]=BA['b'+b.id].concat(BA['b'+b.to]||[]); }); (vezbex||[]).forEach(o=>{ const key=o.baseId!=null?'b'+o.baseId:'c'+o.id; BA[key]=(BA[key]||[]).concat(o.n?[o.n]:[],o.al||[]); }); return BA; }
async function vxLoad(){ if(VXB||vxLoading) return; vxLoading=true; try{ const r=await fetch('vezbe.json'); VXB=await r.json(); }catch(e){ console.error(e); VXB=[]; } vxLoading=false; vxNmSync(); render(); }
function vxAll(){ if(!VXB&&!vxLoading) vxLoad(); const ov={}; vezbex.forEach(x=>{ if(x.baseId!=null) ov[x.baseId]=x; }); const out=[]; (VXB||[]).forEach(b=>{ if(b.to!=null) return; const o=ov[b.id]; if(o){ if(!o.hidden) out.push({...b,...o,key:'b'+b.id,docId:o.id}); } else out.push({...b,key:'b'+b.id}); }); vezbex.filter(x=>x.baseId==null&&!x.hidden).forEach(x=>out.push({...x,key:'c'+x.id,docId:x.id})); return out.sort((a,b)=>normS(a.n).localeCompare(normS(b.n))); }
function exU(x){ if(!x) return ''; if(x.u) return x.u; const v=x.vid?vxGet(x.vid):null; return (v&&v.u)||''; }
// duplikat sklonjen iz baze i dalje vodi na vežbu koja je ostala (polje "to")
function vxKey(key){ if(key&&key[0]==='b'&&VXB){ const b=VXB.find(z=>'b'+z.id===key); if(b&&b.to!=null) return 'b'+b.to; } return key; }
function vxGet(key){ key=vxKey(key); return vxAll().find(x=>x.key===key)||null; }
function vxHit(x,qq){ if(!qq) return true; const t=normS([x.n,x.g,x.e,(x.p||[]).join(' ')].join(' ')); return normS(qq).split(/\s+/).every(w=>t.includes(w)); }
// ---- tekst propisa ----
function exSets(x,intro,w1){ const s=Math.max(1,+x.sets||1); return (w1&&intro&&intro.on&&s>=3)?Math.max(1,s-(+intro.minus||1)):s; }
function exRx(x,intro,w1){ const s=exSets(x,intro,w1), p=x.tp||{}, t=x.tech||'std'; let r;
  if(t==='klaster') r=`${s} × (${p.n||4} × ${p.mrep||'3'}), ${p.mp||15} s između mini setova`;
  else if(t==='myo') r=`${s} × ${p.akt||'12 do 15'} + 3 do 5 mini setova po ${p.mrep||'3 do 5'}, mini pauza 25 do 30 s`;
  else if(t==='drop') r=`${s} × ${x.rep||''} + ${p.n||2} spuštanja po ${p.pad||20}%`;
  else if(t==='meh') r=`${s} × ${x.rep||''}${p.vars?', '+p.vars:''}`;
  else if(t==='rp') r=`${s} × ${x.rep||''} + 3 do 5 nastavaka, pauza ${p.mp||15} s`;
  else if(t==='izo') r=`${s} × ${p.hold||30} s zadržavanja`;
  else if(t==='kint') r=`${s} × ${p.n||4} × ${p.rad||20}/${p.odm||40} s`;
  else if(t==='kard') return `${p.min||30} min${p.opis?', '+p.opis:''}`;
  else r=`${s} × ${x.rep||''}${exU(x)?' '+exU(x):''}`;
  return r+(x.pauza?` · pauza ${x.pauza} s`:''); }
// superserija: vezba sa istim slovom grupe sama staje odmah ispod poslednje vezbe te grupe (A2 ispod A1), da trener ne pomera rucno
function superJoin(day,x){ if(!day||x.tech!=='super') return; const g=String((x.tp||{}).grp||'A').toUpperCase(), L=day.ex, i=L.indexOf(x); if(i<0) return; const same=y=>y!==x&&y.tech==='super'&&String((y.tp||{}).grp||'A').toUpperCase()===g;
  if(!L.some(same)) return; if((L[i-1]&&same(L[i-1]))||(L[i+1]&&same(L[i+1]))) return; L.splice(i,1); let j=-1; L.forEach((y,q)=>{ if(same(y)) j=q; }); L.splice(j+1,0,x); }
function exLabels(list){ let n=0; const cnt={}; return list.map((x,i)=>{ if(x.tech==='super'){ const g=String((x.tp||{}).grp||'A').toUpperCase(); const prev=list[i-1]; if(!(prev&&prev.tech==='super'&&String((prev.tp||{}).grp||'A').toUpperCase()===g)) cnt[g]=0; cnt[g]=(cnt[g]||0)+1; return g+cnt[g]; } n++; return String(n); }); }
function progStats(p){ const d=(p.days||[]); return `${d.length} ${d.length===1?'trening':(d.length>=2&&d.length<=4?'treninga':'treninga')} · ${d.reduce((s,x)=>s+(x.ex||[]).length,0)} vežbi`; }
function activeOf(cid){ return dodele.find(d=>d.clientId===cid&&d.active!==false)||null; }
// Deload: 7 dana na istom programu, sve vežbe po 2 serije, RIR 2 do 4, bez tehnika intenziteta. Posle toga se program sam vraća.
function dlOn(d){ const x=d&&d.deload; return !!(x&&x.from&&x.until&&todayStr()>=x.from&&todayStr()<x.until); }
function dlApply(d){ const hard=['myo','klaster','meh','drop','mini']; return {...d,dl:true,intro:{on:false,minus:1},days:(d.days||[]).map(day=>({...day,ex:(day.ex||[]).map(x=>{ const t=x.tech||'std'; if((TECH[t]||{}).cardio) return x; const h=hard.includes(t); const p=x.tp||{}; return {...x,sets:h?2:Math.min(2,Math.max(1,+x.sets||1)),rep:h?(x.rep||p.akt||(t==='klaster'?'6 do 10':'8 do 12')):x.rep,rirM:t==='izo'?x.rirM:'2 do 4',tech:h?'std':t,tp:h?{}:x.tp,dl0:h?t:''}; })}))}; }
function weekOf(d){ if(!d.start) return null; const n=dayDiff(d.start,todayStr()); return n<0?0:Math.floor(n/7)+1; }
function folders(){ return [...new Set(sabloni.map(s=>(s.folder||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b)); }
function curDoc(){ return (tv.kind==='dodele'?dodele:sabloni).find(x=>x.id===tv.id)||null; }
function clone(o){ return JSON.parse(JSON.stringify(o)); }
function tGo(view,o){ tv={...tv,view,edit:false,draft:null,day:0,vn:60,...(o||{})}; route={v:'treninzi',list:null}; selId=null; render(); window.scrollTo(0,0); }

// ---- prikazi ----
function vTren(){ if(!VXB) vxLoad(); return tv.view==='vezbe'?vVezbe(): tv.view==='tpl'?vTpl(): vTrenHome(); }
var IMP=null, impL=false, impBusy='';
async function impLoad(){ if(IMP||impL) return; impL=true; try{ IMP=await fetch('sabloni_uvoz.json').then(r=>r.json()); }catch(e){ console.error(e); IMP=[]; } impL=false; render(); }
function impPend(){ return (IMP||[]).filter(x=>!sabloni.some(s=>s.id===x.id)); }
async function impRun(list){ let n=0; for(const x of list){ const {id,...d}=clone(x); d.createdAt=d.updatedAt=Date.now(); impBusy=(n+1)+' od '+list.length; render(); if(db) await db.doc('sabloni/'+id).set(d); else sabloni.push({id,...d}); n++; } impBusy=''; render(); return n; }
function vTrenHome(){
  const fs=folders(); const list=sabloni.filter(s=>(tv.folder==='*'||(s.folder||'')===tv.folder)&&(!tv.tq||normS(s.name+' '+(s.folder||'')).includes(normS(tv.tq)))).sort((a,b)=>normS(a.name).localeCompare(normS(b.name),undefined,{numeric:true}));
  let h=topBar('Treninzi','',`<button class="btn" data-t="newTpl" ${canWrite?'':'disabled'}>Novi šablon</button>`);
  h+=`<button class="strip" data-t="goVezbe" style="width:100%;text-align:left;color:var(--tx);cursor:pointer"><i></i><div style="flex:1;display:flex;justify-content:space-between;align-items:center"><span style="font-size:18px;font-weight:600">Baza vežbi</span><span class="sub">${VXB?vxAll().length+' vežbi':'učitavam...'} ›</span></div></button>`;
  if(canWrite){ if(!IMP) impLoad(); const pend=impPend(); if(pend.length) h+=`<div class="card"><div class="nm">Uvoz iz starog panela</div><div class="sub">${impBusy?'Uvozim, '+impBusy+'...':pend.length+' od '+IMP.length+' šablona čeka uvoz. Svaki je cela nedelja, sa folderom, danima, superserijama, myo-reps i pauzama.'}</div><div class="acts"><button class="btn ghost" data-t="impOne" ${impBusy?'disabled':''}>Uvezi jedan za probu</button><button class="btn" data-t="impAll" ${impBusy?'disabled':''}>Uvezi sve (${pend.length})</button></div></div>`; }
  h+=`<h2>Sačuvani šabloni (${sabloni.length})</h2><label><span style="position:absolute;left:-9999px">Pretraga šablona</span><input class="search" id="tq" data-keep="1" placeholder="Pretraži šablone" value="${esc(tv.tq)}"></label>`;
  const cardOf=s=>{ const n=dodele.filter(d=>d.tplId===s.id&&d.active!==false).length; return `<button class="card" data-t="openTpl" data-id="${esc(s.id)}">${ic('train')}<div class="nm">${esc(s.name||'Bez naziva')}</div><div class="sub">${esc(progStats(s))}</div><div>${(tv.tq||tv.folder==='*')&&s.folder?`<span class="chip">${esc(s.folder)}</span> `:''}${n?`<span class="sub">dodeljen: ${n}</span>`:''}</div></button>`; };
  if(tv.tq){ h+=`<div class="sub">${list.length?'Rezultata: '+list.length:''}</div>`+(list.length?`<div class="grid">${list.map(cardOf).join('')}</div>`:`<div class="empty">Nema šablona za ovu pretragu.</div>`); }
  else if(tv.folder==='*'&&fs.length){
    const cnt=f=>sabloni.filter(s=>(s.folder||'').trim()===f).length; const nof=sabloni.filter(s=>!(s.folder||'').trim()).length;
    const grp=f=>/^kućni/i.test(f)?'Kućni treninzi':/^žene/i.test(f)?'Žene, teretana':/^muškarci/i.test(f)?'Muškarci, teretana':'Ostalo';
    const G=['Žene, teretana','Muškarci, teretana','Kućni treninzi','Ostalo'];
    const short=f=>f.replace(/, teretana$/i,'').replace(/^Kućni, /i,'').replace(/^./,c=>c.toUpperCase());
    h+=`<div class="tf-wrap">`;
    for(const g of G){ let ff=fs.filter(f=>grp(f)===g).sort((a,b)=>(a==='Za proveru')-(b==='Za proveru')||a.localeCompare(b,undefined,{numeric:true})); if(!ff.length&&!(g==='Ostalo'&&nof)) continue;
      h+=`<div class="tf-col"><div class="tf-g">${esc(g)}</div><div class="tf-grid">${ff.map(f=>`<button class="tf ${f==='Za proveru'?'warn':''}" data-t="folder" data-id="${esc(f)}"><span class="tf-n">${esc(short(f))}</span><span class="tf-c">${cnt(f)}</span></button>`).join('')}${g==='Ostalo'&&nof?`<button class="tf" data-t="folder" data-id=""><span class="tf-n">Bez foldera</span><span class="tf-c">${nof}</span></button>`:''}</div></div>`; }
    h+=`</div>`;
  } else {
    if(fs.length) h+=`<div class="acts" style="align-items:center"><button class="btn small ghost" data-t="folder" data-id="*">‹ Svi folderi</button><span style="font-weight:600;font-size:17px">${esc(tv.folder||'Bez foldera')}</span><span class="sub">${list.length} ${list.length===1?'šablon':'šablona'}</span></div>`;
    h+= list.length?`<div class="grid">${list.map(cardOf).join('')}</div>`:`<div class="empty">${sabloni.length?'Nema šablona u ovom folderu.':'Još nema šablona. Napravi prvi dugmetom „Novi šablon".'}</div>`;
  }
  return `<div class="cols"><div class="left">${h}</div></div>`; }
function vVezbe(){
  const all=vxAll(); const gs=[...new Set(all.map(x=>x.g).filter(Boolean))].sort(); const list=all.filter(x=>(!tv.vg||x.g===tv.vg)&&vxHit(x,tv.vq));
  let h=topBar(`Baza vežbi <span class="n">(${all.length})</span>`,`<button data-t="goTren">Treninzi</button><span>›</span><span>Baza vežbi</span>`,`<button class="btn" data-t="newVx" ${canWrite?'':'disabled'}>Nova vežba</button>`);
  h+=`<div class="two"><label><span style="position:absolute;left:-9999px">Pretraga vežbi</span><input class="search" id="vq" data-keep="1" placeholder="Pretraži vežbe" value="${esc(tv.vq)}"></label><label><span style="position:absolute;left:-9999px">Mišićna grupa</span><select class="search" id="vg"><option value="">Sve grupe</option>${gs.map(g=>`<option ${tv.vg===g?'selected':''}>${esc(g)}</option>`).join('')}</select></label></div>`;
  h+= list.length?`<div class="grid">${list.slice(0,tv.vn).map(x=>`<button class="card" data-t="openVx" data-id="${esc(x.key)}"><div class="nm" style="font-size:15px">${esc(x.n)}</div><div class="sub">${esc([x.g,x.e].filter(Boolean).join(' · '))}</div></button>`).join('')}</div>${list.length>tv.vn?`<button class="btn ghost" data-t="moreVx" style="align-self:center">Prikaži još (${list.length-tv.vn})</button>`:''}`:`<div class="empty">${VXB?'Nema vežbi za ovu pretragu.':'Učitavam bazu vežbi...'}</div>`;
  return `<div class="cols"><div class="left">${h}</div></div>`; }
function vTpl(){
  const doc=curDoc(); if(!doc&&!tv.draft){ tv.view='home'; return vTrenHome(); }
  const p=tv.edit?tv.draft:doc; const isD=tv.kind==='dodele'; const cl=isD?klijenti.find(k=>k.id===p.clientId):null;
  const crumb=isD?`<button data-nav="home">Početna</button><span>›</span><span>${esc(cl?cl.name:'Klijent')}</span><span>›</span><span>Program</span>`:`<button data-t="goTren">Treninzi</button><span>›</span><span>Šablon</span>`;
  let acts='';
  if(tv.edit) acts='';
  else if(isD) acts=`<button class="btn ghost" data-t="moreTpl" ${canWrite?'':'disabled'}>Još opcija</button><button class="btn" data-t="editTpl" ${canWrite?'':'disabled'}>Izmeni program</button>`;
  else acts=`<button class="btn ghost" data-t="moreTpl" ${canWrite?'':'disabled'}>Još opcija</button><button class="btn ghost" data-t="editTpl" ${canWrite?'':'disabled'}>Izmeni</button><button class="btn" data-t="assign" ${canWrite?'':'disabled'}>Dodeli klijentu</button>`;
  let h=(tv.edit?`<div class="t-back"><button class="btn ghost small" data-t="tBack">← Nazad</button><span class="sub">Izmene nisu sačuvane dok ne klikneš Sačuvaj.</span></div>`:'')+topBar(esc(p.name||(tv.edit?'Novi šablon':'Bez naziva')),crumb,acts);
  const intro=p.intro||{on:false,minus:1};
  if(isD&&!tv.edit&&typeof prBanner==='function') h+=prBanner(p);
  if(isD&&!tv.edit&&dlOn(p)) h+=`<div class="an-todo" style="margin-bottom:8px"><span><b>Deload je uključen do ${dmy(p.deload.until)}</b><small>Klijent vidi po 2 serije, RIR 2 do 4, bez tehnika intenziteta. Ovde je prikazan normalan program, na koji se sam vraća.</small></span><button class="btn ghost small" data-t="dlOff" ${canWrite?'':'disabled'}>Prekini deload</button></div>`;
  if(tv.edit){
    h+=`<div class="card"><div class="two"><div class="f"><label for="dName">Naziv ${isD?'programa':'šablona'}</label><input id="dName" data-d="name" value="${esc(p.name||'')}"></div>${isD?`<div class="f"><label for="dStart">Početak</label><input type="date" id="dStart" data-d="start" value="${esc(p.start||'')}"></div>`:`<div class="f"><label for="dFolder">Folder ili level</label><input id="dFolder" data-d="folder" list="dFolders" value="${esc(p.folder||'')}" placeholder="npr. Level 1 žene"><datalist id="dFolders">${folders().map(f=>`<option value="${esc(f)}">`).join('')}</datalist></div>`}</div>
    <div class="checks"><label><input type="checkbox" id="dIntro" ${intro.on?'checked':''}>Uvodna nedelja sa manje serija</label>${intro.on?`<label>Manje za <select id="dMinus" style="min-height:32px;border-radius:8px;border:1px solid var(--line);background:var(--card);padding:0 8px">${[1,2].map(n=>`<option value="${n}" ${+intro.minus===n?'selected':''}>${n}</option>`).join('')}</select> po vežbi</label>`:''}</div></div>`;
  } else {
    h+=`<div class="acts">${p.folder?`<span class="chip">${esc(p.folder)}</span>`:''}<span class="sub">${esc(progStats(p))}</span>${intro.on?`<span class="chip">Uvodna nedelja: ${intro.minus||1} serija manje</span>`:''}${isD?`<span class="sub">${p.active===false?'završen':(p.start?'počinje '+dmy(p.start)+(weekOf(p)?', '+weekOf(p)+'. nedelja':''):'bez datuma početka')}</span>`:''}</div>`;
  }
  const days=p.days||[]; if(tv.day>=days.length) tv.day=Math.max(0,days.length-1);
  if(!tv.edit&&dskOn()&&days.length){ h+=`<div class="wk">${days.map((d,di)=>{ const ex=d.ex||[], lab=exLabels(ex); return `<div class="wk-d"><div class="wk-h"><b>${esc(d.name||('Trening '+(di+1)))}</b><span>${esc([WD[+d.wd]||'',ex.length+' '+(ex.length===1?'vežba':'vežbi')].filter(Boolean).join(' · '))}</span></div>${d.title?`<div class="sub">${esc(d.title)}</div>`:''}${ex.map((x,i)=>{ const v=x.vid?vxGet(x.vid):null, yt=v&&v.yt, w1=intro.on&&exSets(x,intro,true)!==exSets(x,intro,false); return `<div class="wk-x"><i>${esc(lab[i])}</i><div><b>${esc(x.n||'Vežba')}</b> ${x.tech&&x.tech!=='std'?`<em>${esc((TECH[x.tech]||TECH.std).n)}</em>`:''}<small>${esc(exRx(x,intro,false))}${w1?' · 1. ned. '+exSets(x,intro,true):''}</small>${x.note?`<small>${esc(x.note)}</small>`:''}</div>${yt?`<a href="https://youtu.be/${encodeURIComponent(yt)}" target="_blank" rel="noopener" aria-label="Video: ${esc(x.n||'')}">▶</a>`:'<span></span>'}</div>`; }).join('')||'<div class="sub">Nema vežbi.</div>'}</div>`; }).join('')}</div><div class="sub">RIR: ${esc(RIR_DEF.comp)}, u 1. nedelji ${esc(RIR_DEF.w1)}. <button data-t="rirInfo" style="border:none;background:none;padding:0;color:var(--acc);text-decoration:underline;font:inherit">Šta je RIR</button></div>`; return `<div class="cols"><div class="left">${h}</div></div>`; }
  h+=`<div class="acts">${days.map((d,i)=>`<button class="btn small ${i===tv.day?'':'ghost'}" data-t="day" data-i="${i}">${+d.wd?`<span style="opacity:.75;font-weight:500">${WD[+d.wd].slice(0,3)} · </span>`:''}${esc(d.name||('Trening '+(i+1)))}</button>`).join('')}${tv.edit?`<button class="btn small ghost" data-t="addDay">+ Trening</button>`:''}</div>`;
  const d=days[tv.day];
  if(!d) h+=`<div class="empty">${tv.edit?'Dodaj prvi trening dugmetom „+ Trening".':'Šablon još nema treninga.'}</div>`;
  else {
    if(tv.edit) h+=`<div class="card"><div class="two"><div class="f"><label for="dDay">Naziv treninga</label><input id="dDay" data-dd="name" value="${esc(d.name||'')}" placeholder="npr. Ponedeljak ili Trening A"></div><div class="f"><label for="dTitle">Opis</label><input id="dTitle" data-dd="title" value="${esc(d.title||'')}" placeholder="npr. Gornji deo tela"></div></div><div class="f" style="max-width:260px"><label for="dWd">Dan u nedelji (klijent ga vidi u rasporedu)</label><select id="dWd" data-dd="wd">${WD.map((n,i)=>`<option value="${i||''}" ${String(d.wd||'')===String(i||'')?'selected':''}>${n||'Bez dana, redom'}</option>`).join('')}</select></div><div class="acts"><button class="btn small ghost" data-t="dupDay">Dupliraj trening</button><button class="btn small danger" data-t="delDay">Obriši trening</button></div></div>`;
    else if(d.title) h+=`<div class="nm">${esc(d.title)}</div>`;
    const ex=d.ex||[], lab=exLabels(ex);
    h+= ex.length?`<div class="list">${ex.map((x,i)=>{ const v=x.vid?vxGet(x.vid):null; const yt=v&&v.yt; return `<div class="row" style="align-items:flex-start;flex-wrap:wrap"><div style="flex:1;min-width:200px"><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span class="av" style="width:32px;height:32px;font-size:12px">${esc(lab[i])}</span><span class="nm" style="font-size:15px">${esc(x.n||'Vežba')}</span>${tv.edit||(x.tech||'std')==='std'?'':`<span class="chip">${esc((TECH[x.tech]||TECH.std).n)}</span>`}${tv.edit?`<span class="tx-mw"><button type="button" class="icon-btn" data-t="exMenu" data-i="${i}" aria-label="Još radnji za vežbu" aria-expanded="${tv.menuI===i}">⋯</button>${tv.menuI===i?`<span class="tx-menu" role="menu"><button type="button" role="menuitem" data-t="exSwap" data-i="${i}">Zameni vežbu</button><button type="button" role="menuitem" data-t="exNote" data-i="${i}">Napomena za klijenta</button><button type="button" role="menuitem" class="red" data-t="exDel" data-i="${i}">Ukloni iz treninga</button></span>`:''}</span>`:''}</div>${tv.edit?'':`<div style="margin-top:8px">${esc(exRx(x,intro,false))}${rirTxt(x)?` · <button data-t="rirInfo" style="border:none;background:none;padding:0;color:var(--acc);text-decoration:underline;font:inherit">${esc(rirTxt(x))}</button>`:''}</div>`}${x.note?`<div class="sub" style="white-space:pre-wrap">${esc(x.note)}</div>`:''}${!tv.edit&&yt?`<a class="sub" style="color:var(--acc)" href="https://youtu.be/${encodeURIComponent(yt)}" target="_blank" rel="noopener">Pogledaj video</a>`:''}</div>${tv.edit?`<div class="tx-ed"><div class="tx-tr"><button type="button" class="tx-tip" data-t="exEdit" data-i="${i}"><span><small>Tip serije</small><b>${esc((TECH[x.tech]||TECH.std).n)}</b></span><i aria-hidden="true">›</i></button><button class="icon-btn" data-t="exUp" data-i="${i}" aria-label="Pomeri gore" ${i>0?'':'disabled'}>↑</button><button class="icon-btn" data-t="exDown" data-i="${i}" aria-label="Pomeri dole" ${i<ex.length-1?'':'disabled'}>↓</button></div><div class="tx-q"><div class="tx-f tx-st"><small>Serije</small><div class="tx-step" role="group" aria-label="Broj serija"><button type="button" data-t="exSetM" data-i="${i}" aria-label="Jedna serija manje" ${(+x.sets||1)>1?'':'disabled'}>−</button><span><b>${+x.sets||1}</b></span><button type="button" data-t="exSetP" data-i="${i}" aria-label="Jedna serija više">+</button></div></div>${(TECH[x.tech]||TECH.std).norep?'':`<label class="tx-f"><small>Ponavljanja</small><input data-dx="${i}:rep" value="${esc(x.rep||'')}" placeholder="8 do 10"></label>`}${(TECH[x.tech]||{}).cardio&&x.tech==='kard'?'':`<label class="tx-f tx-s"><small>Pauza, s</small><input data-dx="${i}:pauza" inputmode="numeric" value="${esc(x.pauza??'')}"></label>`}</div></div>${tv.swapI===i?`<div class="sw-in"><div class="sub">Zamena za „${esc(x.n||'')}". Serije, ponavljanja i pauza ostaju isti.</div><label><span style="position:absolute;left:-9999px">Pretraga vežbi za zamenu</span><input class="search" id="swq" placeholder="Pretraži bazu vežbi" autocomplete="off"></label><div class="list" id="swList">${pickList('',8)}</div><div class="acts"><button class="btn ghost small" data-t="swNew">Nova vežba</button><button class="btn ghost small" data-t="swCancel">Odustani</button></div></div>`:''}`:''}</div>`; }).join('')}</div>`:`<div class="empty">U ovom treningu još nema vežbi.</div>`;
    if(tv.edit) h+=`<button class="btn ghost" data-t="exAdd" style="align-self:flex-start">Dodaj vežbu</button>`;

  }
  if(tv.edit) h+=`<div class="ir-foot t-foot"><button class="btn ghost" data-t="cancelEdit">Odustani</button><button class="btn" data-t="saveTpl">${isD?'Sačuvaj program':'Sačuvaj šablon'}</button></div>`;
  return `<div class="cols"><div class="left">${h}</div></div>`; }
// ---- profil klijenta: deo za trening ----
function trenPanel(k){ const a=activeOf(k.id); const w=a?weekOf(a):null; return `<h2>Trening</h2>${a?`<div class="kv"><span>Program</span><span>${esc(a.name||'Bez naziva')}</span></div><div class="kv"><span>Početak</span><span>${a.start?dmy(a.start)+(w?' ('+w+'. nedelja)':w===0?' (još nije počeo)':''):'Nije upisan'}</span></div>`:`<div class="sub">Nema dodeljen program.</div>`}<div class="acts">${a?`<button class="btn ghost small" data-t="openProg" data-id="${esc(a.id)}">Otvori program</button>`:''}<button class="btn small" data-t="assignTo" data-id="${esc(k.id)}" ${canWrite&&!k.arch?'':'disabled'}>${a?'Zameni program':'Dodeli trening'}</button><button class="btn ghost small" data-np="open" data-id="${esc(k.id)}">Napredak na treningu</button></div>`; }

// ---- modali ----
function exDyn(tech,tp){ const T=TECH[tech]||TECH.std; return T.f.map(([k,l,ty,df])=>`<div class="f"><label for="xf_${k}">${l}</label><input id="xf_${k}" ${ty==='number'?'type="number" inputmode="numeric" min="0"':''} value="${esc(tp&&tp[k]!=null?tp[k]:df)}"></div>`).join(''); }
function exForm(i){ const x=tv.draft.days[tv.day].ex[i]; const t=x.tech||'std';
  openModal(`<h3>${esc(x.n||'Vežba')}</h3><div class="f"><label for="xTech">Tip serije</label><select id="xTech">${Object.entries(TECH).map(([k,v])=>`<option value="${k}" ${k===t?'selected':''}>${v.n}</option>`).join('')}</select></div>
  <div class="two"><div class="f"><label for="xSets">Broj serija</label><input id="xSets" type="hidden" value="${esc(x.sets||TECH_SETS[t]||2)}"><div class="tx-step tx-stf" role="group" aria-label="Broj serija"><button type="button" data-t="xSetM" aria-label="Jedna serija manje">−</button><span><b id="xSetsB">${esc(x.sets||TECH_SETS[t]||2)}</b></span><button type="button" data-t="xSetP" aria-label="Jedna serija više">+</button></div></div><div class="f" id="xRepBox" ${TECH[t].norep?'style="display:none"':''}><label for="xRep">${exU(x)?'Broj udaha':'Ponavljanja'}</label><input id="xRep" value="${esc(x.rep||'')}" placeholder="npr. 8 do 10"></div></div>
  <div id="xDyn" style="display:flex;flex-direction:column;gap:12px">${exDyn(t,x.tp)}</div>
  <div class="two"><div class="f"><label for="xPauza">Pauza posle serije (s)</label><input id="xPauza" type="number" inputmode="numeric" min="0" value="${esc(x.pauza??90)}"></div><div class="f"><label for="xRir">RIR (prazno je automatski)</label><input id="xRir" value="${esc(x.rirM||'')}" placeholder="${esc((()=>{ const r=exRir({...x,rirM:''}); return r?'automatski: '+r.later:'ne prikazuje se'; })())}"></div></div>
  <div class="f"><label for="xTempo">Tempo izvođenja (nije obavezno)</label><input id="xTempo" value="${esc(x.tempo||'')}" placeholder="npr. 3-1-3" maxlength="20"></div>
  <div class="f"><label for="xNote">Napomena za klijenta</label><textarea id="xNote">${esc(x.note||'')}</textarea></div>
  <div class="foot"><button class="btn ghost" data-m="cancel">Odustani</button><button class="btn" data-t="exSave">Sačuvaj</button></div>`,{i}); }
function pickList(qq,max){ const l=vxAll().filter(x=>vxHit(x,qq)).slice(0,max||40); return l.length?l.map(x=>`<button class="row" data-t="pick" data-id="${esc(x.key)}"><span>${esc(x.n)}</span><span class="sub">${esc(x.g||'')}</span></button>`).join(''):`<div class="empty">Nema vežbi za ovu pretragu.</div>`; }
function pickForm(swap){ openModal(`<h3>${swap!=null?'Zameni vežbu':'Dodaj vežbu'}</h3>${swap!=null?'<div class="sub">Serije, ponavljanja i ostala podešavanja ostaju ista, menja se samo vežba.</div>':''}<label><span style="position:absolute;left:-9999px">Pretraga vežbi</span><input class="search" id="pq" placeholder="Pretraži bazu vežbi"></label><div class="list" id="pList" style="max-height:50vh;overflow:auto">${pickList('')}</div><div class="foot"><button class="btn ghost" data-t="pickNew" ${canWrite?'':'disabled'}>Nova vežba</button><button class="btn ghost" data-m="cancel">Zatvori</button></div>`,{swap}); }
function vxForm(x,pick,swap){ x=x||{}; openModal(`<h3>${x.key?'Izmeni vežbu':'Nova vežba'}</h3><div class="f"><label for="vN">Naziv</label><input id="vN" value="${esc(x.n||'')}"></div>
  <div class="f"><label for="vY">YouTube link ili ID videa</label><input id="vY" value="${esc(x.yt||'')}" placeholder="https://youtu.be/..."></div>
  <div class="f"><label for="vD">Opis izvođenja (klijent ga vidi uz vežbu)</label><textarea id="vD" placeholder="Početni položaj, pokret, na šta da pazi">${esc(x.d||'')}</textarea></div>
  <div class="f"><label>Mišićna grupa</label>${vxSegs('vG',VX_G,x.g||'')}</div>
  <div class="f"><label>Primarni mišići (boje se na crtežu tela)</label>${musChips('vP',x.p)}</div>
  <div class="f"><label>Sekundarni mišići</label>${musChips('vS',x.s)}</div>
  <div class="f"><label>Oprema</label>${vxSegs('vE',VX_E,x.e||'')}</div>
  <div class="foot">${x.key?`<button class="btn danger" data-t="vxDel">Obriši</button>`:''}<button class="btn ghost" data-m="cancel">Odustani</button><button class="btn" data-t="vxSave">${pick?'Sačuvaj i dodaj u trening':'Sačuvaj'}</button></div>`,{x,pick,swap}); }
function vxView(x){ openModal(`<h3>${esc(x.n)}</h3>${musSvg(x.p,x.s)}<div class="kv"><span>Mišićna grupa</span><span>${esc(x.g||'Nije upisano')}</span></div><div class="kv"><span>Primarni mišići</span><span>${esc((x.p||[]).join(', ')||'Nije upisano')}</span></div><div class="kv"><span>Sekundarni mišići</span><span>${esc((x.s||[]).join(', ')||'Nema')}</span></div><div class="kv"><span>Oprema</span><span>${esc(x.e||'Nije upisano')}</span></div>${x.d?`<div class="np-msg">${esc(x.d)}</div>`:`<div class="sub">Opis nije dodat.</div>`}${x.yt?`<a href="https://youtu.be/${encodeURIComponent(x.yt)}" target="_blank" rel="noopener" style="color:var(--acc)">Pogledaj video</a>`:`<div class="sub">Video nije dodat.</div>`}<div class="foot"><button class="btn ghost" data-m="cancel">Zatvori</button><button class="btn" data-t="vxEdit" ${canWrite?'':'disabled'}>Izmeni</button></div>`,{x}); }
function ytId(s){ s=String(s||'').trim(); const m=s.match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([A-Za-z0-9_-]{6,})/); return m?m[1]:s.replace(/[^A-Za-z0-9_-]/g,''); }
function assignList(qq){ const l=klijenti.filter(k=>!k.arch&&(!qq||normS(k.name).includes(normS(qq)))).sort((a,b)=>normS(a.name).localeCompare(normS(b.name))); const sel=mCtx&&mCtx.sel||new Set(); return l.length?l.map(k=>{ const a=activeOf(k.id); return `<label class="row" style="cursor:pointer"><span style="display:flex;gap:8px;align-items:center"><input type="checkbox" data-c="${esc(k.id)}" ${sel.has(k.id)?'checked':''} style="width:20px;height:20px"><span>${esc(k.name)}</span></span><span class="sub">${a?'sada: '+esc(a.name||''):'bez programa'}</span></label>`; }).join(''):`<div class="empty">Nema klijenata.</div>`; }
function assignForm(){ const doc=curDoc(); openModal(`<h3>Dodeli: ${esc(doc.name||'')}</h3><div class="f"><label for="aStart">Početak programa</label><input type="date" id="aStart" value="${todayStr()}"></div>
  <div class="acts"><button class="btn small ghost" data-t="aAll" data-id="ind">Svi individualni</button>${grupe.map(g=>`<button class="btn small ghost" data-t="aAll" data-id="g:${esc(g.id)}">Grupa: ${esc(g.name)}</button>`).join('')}<button class="btn small ghost" data-t="aAll" data-id="none">Poništi izbor</button></div>
  <label><span style="position:absolute;left:-9999px">Pretraga klijenata</span><input class="search" id="aq" placeholder="Pretraži klijente"></label>
  <div class="list" id="aList" style="max-height:40vh;overflow:auto"></div><div class="sub" id="aCount"></div>
  <div class="hint">Svaki klijent dobija svoju kopiju programa. Kasnije je menjaš samo njemu, šablon ostaje isti. Klijentu koji već ima program, stari se završava.</div>
  <div class="foot"><button class="btn ghost" data-m="cancel">Odustani</button><button class="btn" data-t="aSave">Dodeli</button></div>`,{sel:new Set()}); $('aList').innerHTML=assignList(''); aCount(); }
function aCount(){ const n=mCtx.sel.size; $('aCount').textContent=n?`Izabrano: ${n}`:'Niko nije izabran'; }
function assignToForm(cid){ const k=klijenti.find(x=>x.id===cid); if(!k) return;
  openModal(`<h3>Dodeli trening: ${esc(k.name)}</h3><div class="f"><label for="bTpl">Šablon</label><select id="bTpl"><option value="">Bez šablona, sastavljam program od nule</option>${[...folders(),''].map(f=>{ const l=sabloni.filter(x=>(x.folder||'').trim()===f).sort((a,b)=>normS(a.name).localeCompare(normS(b.name),undefined,{numeric:true})); return l.length?`<optgroup label="${esc(f||'Bez foldera')}">${l.map(x=>`<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('')}</optgroup>`:''; }).join('')}</select></div><div class="f"><label for="bStart">Početak programa</label><input type="date" id="bStart" value="${todayStr()}"></div>
  <div class="checks"><label><input type="checkbox" id="bEdit" checked>Odmah otvori za prilagođavanje ovom klijentu</label></div>${activeOf(cid)?`<div class="hint">Klijent već ima program „${esc(activeOf(cid).name||'')}". Dodelom novog, stari se završava.</div>`:''}
  <div class="foot"><button class="btn ghost" data-m="cancel">Odustani</button><button class="btn" data-t="bSave">Dodeli</button></div>`,{cid}); }
async function doAssign(tpl,cid,start){ for(const o of dodele.filter(d=>d.clientId===cid&&d.active!==false)){ const {id,...d}=o; await saveDoc('dodele',id,{...d,active:false,endedAt:todayStr(),updatedAt:Date.now()},dodele); }
  return await saveDoc('dodele',null,{clientId:cid,tplId:tpl.id,name:tpl.name||'',folder:tpl.folder||'',days:clone(tpl.days||[]),intro:clone(tpl.intro||{on:false,minus:1}),start:start||'',active:true,createdAt:Date.now(),updatedAt:Date.now()},dodele); }
function draftOk(){ const d=tv.draft; if(!String(d.name||'').trim()){ toast('Upiši naziv'); return false; } return true; }

// ---- događaji ----
function trenClick(t){ const a=t.dataset.t, id=t.dataset.id, i=+t.dataset.i; const D=tv.draft, day=D&&D.days&&D.days[tv.day]; if(a!=='exMenu'&&a!=='exNote'&&a!=='exDel') tv.menuI=null;
  if(a==='rirInfo') return rirInfo();
  if(a==='goTren') return tGo('home'); if(a==='goVezbe') return tGo('vezbe');
  if(t.dataset.cm) closeModal();
  if(a==='moreTpl'){ const d=curDoc(); if(!d) return; const o=(act,nm,ds,dng)=>`<button class="tf mo" data-t="${act}" data-cm="1"><span><span class="tf-n" ${dng?'style="color:var(--red)"':''}>${nm}</span><br><span class="tf-c">${ds}</span></span></button>`;
    return openModal(`<h3>${esc(d.name||'')}</h3><div class="tf-grid">${tv.kind==='dodele'?(d.active!==false?(dlOn(d)?o('dlOff','Prekini deload','Program se odmah vraća na normalan broj serija i tehnike.'):o('dlOn','Deload, lakša nedelja','7 dana: sve vežbe po 2 serije, RIR 2 do 4, bez otkaza i bez myo, drop i klaster setova. Posle se program sam vraća.')):'')+o('saveAsTpl','Sačuvaj kao šablon','Ovaj program postaje novi šablon za druge klijente.')+(d.active!==false?o('endProg','Završi program','Program se zatvara i ostaje u istoriji klijenta.',1):''):o('dupTpl','Dupliraj','Pravi kopiju koju menjaš, original ostaje isti.')+o('delTpl','Obriši šablon','Trajno brisanje. Programi već dodeljeni klijentima ostaju.',1)}</div><div class="foot"><button class="btn ghost" data-m="cancel">Zatvori</button></div>`); }
  if(a==='dlOn'||a==='dlOff'){ const d=curDoc(); if(!d) return; return guard(async()=>{ const {id:did,...r}=d; let dl=null; if(a==='dlOn'){ const u=parseD(todayStr()); u.setDate(u.getDate()+7); dl={from:todayStr(),until:toStr(u),by:meName||''}; } await saveDoc('dodele',did,{...r,deload:dl,updatedAt:Date.now()},dodele); render(); toast(a==='dlOn'?'Deload je uključen do '+dmy(dl.until)+', klijent ga odmah vidi':'Deload je prekinut'); }); }
  if(a==='folder'){ tv.folder=id; return render(); }
  if(a==='impOne'){ const p=impPend(); const x=p.find(y=>y.name==='Žene 3x, Level 1')||p[0]; if(!x) return; return guard(async()=>{ await impRun([x]); toast('Uvezen šablon za probu'); tGo('tpl',{kind:'sabloni',id:x.id}); }); }
  if(a==='impAll'){ const p=impPend(); if(!p.length) return; return confirmBox('Uvezi sve šablone',`U šablone se dodaje ${p.length} nedeljnih programa iz starog panela. Postojeći šabloni se ne menjaju, a stari panel ostaje netaknut.`,'Uvezi sve',()=>guard(async()=>{ const n=await impRun(p); toast('Uvezeno šablona: '+n); })); }
  if(a==='moreVx'){ tv.vn+=60; return render(); }
  if(a==='openTpl') return tGo('tpl',{kind:'sabloni',id});
  if(a==='openProg') return tGo('tpl',{kind:'dodele',id});
  if(a==='newTpl') return tGo('tpl',{kind:'sabloni',id:null,edit:true,draft:{name:'',folder:tv.folder!=='*'?tv.folder:'',intro:{on:true,minus:1},days:[{name:'Trening A',title:'',ex:[]}]}});
  if(a==='editTpl'){ const d=curDoc(); if(!d) return; tv.edit=true; tv.draft=clone(d); if(!tv.draft.intro) tv.draft.intro={on:false,minus:1}; if(!tv.draft.days) tv.draft.days=[]; return render(); }
  if(a==='tBack'){ if(tv.edit&&tv.id){ tv.edit=false; tv.draft=null; return render(); } const d=curDoc(); if(tv.kind==='dodele'&&d&&d.clientId){ go('home'); selId=d.clientId; render(); return; } return tGo('home'); }
  if(a==='cancelEdit'){ if(!tv.id) return tGo('home'); tv.edit=false; tv.draft=null; return render(); }
  if(a==='saveTpl'){ if(!draftOk()) return; return guard(async()=>{ const {id,...d}=D; d.name=String(d.name).trim(); d.folder=String(d.folder||'').trim(); d.updatedAt=Date.now(); if(!d.createdAt) d.createdAt=Date.now(); const nid=await saveDoc(tv.kind,tv.id,d,tv.kind==='dodele'?dodele:sabloni); tv.id=tv.id||nid; tv.edit=false; tv.draft=null; render(); toast('Sačuvano'); }); }
  if(a==='dupTpl'){ const d=curDoc(); if(!d) return; return guard(async()=>{ const {id:_,...c}=clone(d); c.name=(c.name||'')+' (kopija)'; c.createdAt=c.updatedAt=Date.now(); const nid=await saveDoc('sabloni',null,c,sabloni); tGo('tpl',{kind:'sabloni',id:nid}); toast('Šablon dupliran'); }); }
  if(a==='delTpl'){ const d=curDoc(); if(!d) return; const n=dodele.filter(x=>x.tplId===d.id&&x.active!==false).length; return confirmBox('Obriši šablon',`Šablon „${d.name}" se trajno briše.${n?' Programi koji su već dodeljeni klijentima ('+n+') ostaju kod njih.':''}`,'Obriši šablon',()=>guard(async()=>{ await delDoc('sabloni',d.id,sabloni); tGo('home'); toast('Šablon obrisan'); })); }
  if(a==='saveAsTpl'){ const d=curDoc(); if(!d) return; return guard(async()=>{ const nid=await saveDoc('sabloni',null,{name:(d.name||'Program')+' (iz programa klijenta)',folder:d.folder||'',days:clone(d.days||[]),intro:clone(d.intro||{on:false,minus:1}),createdAt:Date.now(),updatedAt:Date.now()},sabloni); tGo('tpl',{kind:'sabloni',id:nid}); toast('Sačuvano kao novi šablon'); }); }
  if(a==='endProg'){ const d=curDoc(); if(!d) return; return confirmBox('Završi program',`Program „${d.name}" se označava kao završen. Ostaje sačuvan u istoriji klijenta.`,'Završi program',()=>guard(async()=>{ const {id,...x}=d; await saveDoc('dodele',id,{...x,active:false,endedAt:todayStr(),updatedAt:Date.now()},dodele); render(); toast('Program završen'); })); }
  if(a==='day'){ tv.day=i; tv.swapI=null; return render(); }
  if(a==='addDay'){ D.days.push({name:'Trening '+String.fromCharCode(65+D.days.length%26),title:'',ex:[]}); tv.day=D.days.length-1; return render(); }
  if(a==='dupDay'){ const c=clone(day); c.name=(c.name||'Trening')+' (kopija)'; D.days.splice(tv.day+1,0,c); tv.day++; return render(); }
  if(a==='delDay') return confirmBox('Obriši trening',`Trening „${day.name||''}" i sve njegove vežbe se uklanjaju iz ovog ${tv.kind==='dodele'?'programa':'šablona'}.`,'Obriši trening',()=>{ D.days.splice(tv.day,1); tv.day=Math.max(0,tv.day-1); render(); });
  if(a==='dayUp'||a==='dayDown'){ const j=tv.day+(a==='dayUp'?-1:1); if(j<0||j>=D.days.length) return; [D.days[tv.day],D.days[j]]=[D.days[j],D.days[tv.day]]; tv.day=j; return render(); }
  if(a==='exAdd') return pickForm();
  if(a==='exSetP'||a==='exSetM'){ const x=day.ex[i]; x.sets=Math.max(1,(+x.sets||1)+(a==='exSetP'?1:-1)); return render(); }
  if(a==='exSwap'){ tv.swapI=tv.swapI===i?null:i; render(); const e=$('swq'); if(e){ e.focus(); e.closest('.row').scrollIntoView({block:'nearest',behavior:'smooth'}); } return; }
  if(a==='swCancel'){ tv.swapI=null; return render(); }
  if(a==='swNew'){ const q=$('swq')?$('swq').value.trim():'', sw=tv.swapI; tv.swapI=null; return vxForm({n:q},true,sw); }
  if(a==='editProg'){ tGo('tpl',{kind:'dodele',id}); const d=curDoc(); if(!d) return; tv.edit=true; tv.draft=clone(d); if(!tv.draft.intro) tv.draft.intro={on:false,minus:1}; if(!tv.draft.days) tv.draft.days=[]; return render(); }
  if(a==='pick'){ const v=vxGet(id); if(!v) return; if(tv.swapI!=null&&t.closest('.sw-in')&&day.ex[tv.swapI]){ Object.assign(day.ex[tv.swapI],{vid:v.key,n:v.n}); tv.swapI=null; toast('Vežba zamenjena'); return render(); } if(mCtx&&mCtx.swap!=null&&day.ex[mCtx.swap]){ Object.assign(day.ex[mCtx.swap],{vid:v.key,n:v.n}); closeModal(); toast('Vežba zamenjena'); return render(); } day.ex.push({vid:v.key,n:v.n,tech:'std',sets:2,rep:'8 do 12',pauza:90,rirM:'',tp:{},note:''}); closeModal(); render(); return exForm(day.ex.length-1); }
  if(a==='exEdit') return exForm(i);
  if(a==='exMenu'){ tv.menuI=tv.menuI===i?null:i; return render(); }
  if(a==='exNote'){ const x=day.ex[i]; tv.menuI=null; render(); return openModal(`<h3>Napomena za klijenta</h3><div class="sub">${esc(x.n||'Vežba')}</div><div class="f"><label for="nNote">Šta klijent treba da zna za ovu vežbu</label><textarea id="nNote">${esc(x.note||'')}</textarea></div><div class="foot"><button class="btn ghost" data-m="cancel">Odustani</button><button class="btn" data-t="exNoteSave">Sačuvaj</button></div>`,{i}); }
  if(a==='exNoteSave'){ day.ex[mCtx.i].note=$('nNote').value.trim(); closeModal(); return render(); }
  if(a==='exDel'){ tv.menuI=null; day.ex.splice(i,1); return render(); }
  if(a==='exUp'||a==='exDown'){ const j=i+(a==='exUp'?-1:1); if(j<0||j>=day.ex.length) return; [day.ex[i],day.ex[j]]=[day.ex[j],day.ex[i]]; return render(); }
  if(a==='xSetP'||a==='xSetM'){ const e=$('xSets'), v=Math.max(1,(+e.value||1)+(a==='xSetP'?1:-1)); e.value=v; $('xSetsB').textContent=v; return; }
  if(a==='exSave'){ const x=day.ex[mCtx.i]; const tech=$('xTech').value; const sets=Math.max(1,+$('xSets').value||1); const tp={}; (TECH[tech]||TECH.std).f.forEach(([k,l,ty])=>{ const v=$('xf_'+k).value.trim(); tp[k]=ty==='number'?(+v||0):v; }); if(tech==='super') tp.grp=String(tp.grp||'A').toUpperCase().slice(0,1)||'A';
    Object.assign(x,{tech,sets,rep:$('xRep').value.trim(),pauza:+$('xPauza').value||0,rirM:$('xRir').value.trim(),tp,tempo:$('xTempo').value.trim(),note:$('xNote').value.trim()}); superJoin(day,x); closeModal(); return render(); }
  if(a==='newVx') return vxForm(null);
  if(a==='pickNew'){ const q=$('pq')?$('pq').value.trim():''; const sw=mCtx&&mCtx.swap; closeModal(); return vxForm({n:q},true,sw); }
  if(a==='vxM'){ const on=!t.dataset.on; t.dataset.on=on?1:''; const dd=t.closest('.vx-dd'); if(dd) dd.querySelector('.vx-dd-v').textContent=[...dd.querySelectorAll('[data-on="1"]')].map(b=>b.dataset.id).join(', ')||'Izaberi'; return; }
  if(a==='openVx'){ const v=vxGet(id); if(v) vxView(v); return; }
  if(a==='vxEdit'){ const x=mCtx.x; closeModal(); return vxForm(x); }
  if(a==='vxSave'){ const x=mCtx.x||{}; const n=$('vN').value.trim(); if(!n){ toast('Upiši naziv'); return; } const sp=id=>[...$(id).querySelectorAll('[data-on="1"]')].map(b=>b.dataset.id); const pick=mCtx.pick, swp=mCtx.swap; const data={n,g:$('vG').value.trim(),e:$('vE').value.trim(),p:sp('vP'),s:sp('vS').filter(m=>!sp('vP').includes(m)),yt:ytId($('vY').value),d:$('vD').value.trim(),updatedAt:Date.now()}; if(x.key&&x.n&&x.n!==n) data.al=[...new Set([...(x.al||[]),x.n])]; else if(x.al&&x.al.length) data.al=x.al; const base=x.baseId!=null?x.baseId:(x.key&&x.key[0]==='b'?x.id:null); if(base!=null){ data.baseId=base; if(x.o) data.o=x.o; }
    return guard(async()=>{ const nid=await saveDoc('vezbex',x.docId||null,data,vezbex); closeModal(); if(pick&&day&&nid&&swp!=null&&day.ex[swp]){ Object.assign(day.ex[swp],{vid:'c'+nid,n:data.n}); render(); toast('Vežba dodata u bazu i zamenjena'); return; }
      if(pick&&day&&nid){ day.ex.push({vid:'c'+nid,n:data.n,tech:'std',sets:2,rep:'8 do 12',pauza:90,rirM:'',tp:{},note:''}); render(); toast('Vežba dodata u bazu i u trening'); return exForm(day.ex.length-1); } render(); toast('Sačuvano'); }); }
  if(a==='vxDel'){ const x=mCtx.x; return confirmBox('Obriši vežbu',`Vežba „${x.n}" se uklanja iz baze. U programima gde je već upisana ostaje njen naziv.`,'Obriši vežbu',()=>guard(async()=>{ if(x.key[0]==='b'){ const bid=x.baseId!=null?x.baseId:x.id; await saveDoc('vezbex',x.docId||null,{baseId:bid,hidden:true,n:x.n,updatedAt:Date.now()},vezbex); } else await delDoc('vezbex',x.docId,vezbex); render(); toast('Vežba obrisana'); })); }
  if(a==='assign') return assignForm();
  if(a==='aAll'){ const s=mCtx.sel; if(id==='none') s.clear(); else klijenti.filter(k=>!k.arch&&(id==='ind'?(k.type||'ind')==='ind':(k.groups||[]).includes(id.slice(2)))).forEach(k=>s.add(k.id)); $('aList').innerHTML=assignList($('aq').value); return aCount(); }
  if(a==='aSave'){ const ids=[...mCtx.sel]; if(!ids.length){ toast('Izaberi bar jednog klijenta'); return; } const tpl=curDoc(), start=$('aStart').value; t.disabled=true; return guard(async()=>{ for(const cid of ids) await doAssign(tpl,cid,start); closeModal(); render(); toast(`Program dodeljen: ${ids.length}`); }); }
  if(a==='assignTo') return assignToForm(id);
  if(a==='bSave'){ const cid=mCtx.cid, start=$('bStart').value; const zero=!$('bTpl').value; const kl=klijenti.find(x=>x.id===cid); const tpl=zero?{id:null,name:'Program, '+(kl?kl.name:''),folder:'',days:[{name:'Trening A',title:'',wd:'',ex:[]}],intro:{on:true,minus:1}}:sabloni.find(s=>s.id===$('bTpl').value); if(!tpl) return; const ed=zero||$('bEdit').checked; t.disabled=true; return guard(async()=>{ const nid=await doAssign(tpl,cid,start); closeModal(); if(ed&&nid){ const d=dodele.find(x=>x.id===nid); if(d) tGo('tpl',{kind:'dodele',id:nid,edit:true,draft:clone(d)}); else tGo('tpl',{kind:'dodele',id:nid}); } else render(); toast(zero?'Prazan program je otvoren, dodaj vežbe':'Program dodeljen'); }); }
}
document.addEventListener('change',e=>{ const t=e.target;
  if(t.id==='xTech'){ { const v=TECH_SETS[t.value]||2; $('xSets').value=v; $('xSetsB').textContent=v; } $('xDyn').innerHTML=exDyn(t.value,{}); $('xRepBox').style.display=TECH[t.value].norep?'none':''; return; }
  if(t.id==='vg'){ tv.vg=t.value; tv.vn=60; return render(); }
  if(t.id==='dIntro'&&tv.draft){ tv.draft.intro={on:t.checked,minus:(tv.draft.intro||{}).minus||1}; return render(); }
  if(t.id==='dMinus'&&tv.draft){ tv.draft.intro.minus=+t.value||1; return render(); }
  if(t.dataset&&t.dataset.c&&mCtx&&mCtx.sel){ if(t.checked) mCtx.sel.add(t.dataset.c); else mCtx.sel.delete(t.dataset.c); return aCount(); }
});
document.addEventListener('input',e=>{ const t=e.target;
  if(t.id==='tq'){ tv.tq=t.value; return render(); }
  if(t.id==='vq'){ tv.vq=t.value; tv.vn=60; return render(); }
  if(t.id==='pq'){ $('pList').innerHTML=pickList(t.value); return; }
  if(t.id==='swq'){ $('swList').innerHTML=pickList(t.value,8); return; }
  if(t.id==='aq'){ $('aList').innerHTML=assignList(t.value); return; }
  if(t.dataset&&t.dataset.d&&tv.draft){ tv.draft[t.dataset.d]=t.value; return; }
  if(t.dataset&&t.dataset.dx&&tv.draft&&tv.draft.days[tv.day]){ const [xi,f]=t.dataset.dx.split(':'), x=tv.draft.days[tv.day].ex[+xi]; if(x) x[f]=f==='pauza'?(+t.value||0):t.value; return; }
  if(t.dataset&&t.dataset.dd&&tv.draft&&tv.draft.days[tv.day]){ const cur=tv.draft.days[tv.day]; cur[t.dataset.dd]=t.value;
    if(t.dataset.dd==='wd'){ const ds=tv.draft.days, k=x=>+x.wd||99; tv.draft.days=ds.map((x,i)=>[x,i]).sort((a,b)=>k(a[0])-k(b[0])||a[1]-b[1]).map(x=>x[0]); tv.day=tv.draft.days.indexOf(cur); tv.swapI=null; render(); } return; }
});

// meni sa tri tacke na vezbi se zatvara kad se dodirne bilo gde drugde
document.addEventListener('click',e=>{ if(tv.menuI==null||e.target.closest('[data-t]')) return; tv.menuI=null; if(route.v==='treninzi') render(); });
