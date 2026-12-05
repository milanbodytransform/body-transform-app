// ================= Milan SOS: unapred pripremljeni odgovori na česta pitanja =================
// Nema AI. Pretraga traži najbliže pitanje u bazi, odgovor je uvek onaj koji je trener napisao.
var sos=[], sosmiss=[], SOSIMP=null, sosImpL=false, sosBusy='', sv={q:'',cat:''};
var SOS_STOP=new Set('da li je se i u na za sa od do mi me ti te to sta kako kada koji koja koje ili ali ako ne mogu moze moram treba imam sam si su bi kad gde zasto koliko nesto neki neka'.split(' '));
function sosInit(){ sub_('sos',v=>sos=v); sub_('sosmiss',v=>sosmiss=v); }
function sosItems(){ return sos.filter(x=>x.kind!=='cfg'&&x.q).sort((a,b)=>(a.ord||999)-(b.ord||999)||(a.createdAt||0)-(b.createdAt||0)); }
function sosCfg(){ return sos.find(x=>x.id==='cfg')||{}; }
function sosCats(){ const out=[]; sosItems().forEach(x=>{ const c=(x.cat||'Ostalo').trim(); if(!out.includes(c)) out.push(c); }); return out; }
function sosNorm(s){ return normS(s).replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim(); }
function sosStems(s){ return sosNorm(s).split(' ').filter(w=>(w.length>=3||/\d/.test(w))&&!SOS_STOP.has(w)).map(w=>w.length>5?w.slice(0,5):w.length>4?w.slice(0,4):w); }
function sosHas(set,st){ if(set.has(st)) return true; if(st.length<4) return false; for(const x of set){ if(x.length>=4&&(x.startsWith(st.slice(0,4))||st.startsWith(x.slice(0,4)))) return true; } return false; }
function sosFind(qq,max){ const st=[...new Set(sosStems(qq))]; if(!st.length) return [];
  return sosItems().map(x=>{ const a=new Set(sosStems(x.q+' '+(x.alt||''))), b=new Set(sosStems(x.a||'')); let sc=0, hit=0; st.forEach(s=>{ if(sosHas(a,s)){ sc+=3; hit++; } else if(sosHas(b,s)){ sc+=1; hit++; } }); return {x,sc,hit}; })
    .filter(r=>r.sc>=3&&r.hit>=Math.ceil(st.length/2)).sort((p,q)=>q.sc-p.sc||q.hit-p.hit).slice(0,max||4).map(r=>r.x); }
// {muški|ženski} oblik u odgovoru bira se po polu klijenta
function sosTxt(t,k){ const sx=k&&k.sex; return esc(t||'').replace(/\{([^|{}]*)\|([^{}]*)\}/g,(m,a,b)=>sx==='m'?a:sx==='z'?b:(a&&b?a+'/'+b:a||b)); }

// ---------- klijent ----------
function kaSosCard(){ return `<button class="ka-drow ka-sosb" data-sos="kOpen"><span class="sos-bdg" aria-hidden="true">SOS</span><span style="flex:1;display:flex;flex-direction:column;gap:2px;min-width:0"><span class="ka-big">Milan SOS</span><span class="sub">Brz odgovor na česta pitanja, bez čekanja</span></span><span class="ka-chev" aria-hidden="true">›</span></button>`; }
function kaSosItem(x,k){ const op=ka.so===x.id; return `<div class="sos-i${op?' on':''}"><button class="sos-q" data-sos="kQ" data-id="${esc(x.id)}" aria-expanded="${op}"><span>${esc(x.q)}</span><i aria-hidden="true">${op?'−':'+'}</i></button>${op?`<div class="sos-a">${sosTxt(x.a,k)}${x.link?`<a class="btn ghost small" href="${esc(x.link)}" target="_blank" rel="noopener">${/youtu/.test(x.link)?'Pogledaj video':'Otvori link'}</a>`:''}</div>`:''}</div>`; }
function kaSosList(k){ const q=(ka.sq||'').trim(), tg=String(sosCfg().tg||'').replace(/^@/,'').trim();
  const ask=`<div class="sos-ask"><span class="sub">${q?'Nema odgovora koji ti treba?':'Ne nalaziš svoje pitanje?'}</span><button class="btn ${q?'':'ghost '}small" data-sos="kAsk">Pitaj trenera na Telegramu</button>${ka.sAsk&&tg?`<a class="btn ghost small" href="https://t.me/${encodeURIComponent(tg)}" target="_blank" rel="noopener">Otvori Telegram</a>`:''}${ka.sAsk?`<span class="sub green">${q?'Pitanje je kopirano, samo ga nalepi u poruku.':'Piši mi na Telegramu.'}</span>`:''}</div>`;
  if(q){ const r=sosFind(q,4); return (r.length?`<div class="sub">Najbliži odgovori</div>${r.map(x=>kaSosItem(x,k)).join('')}`:`<div class="empty">Za ovo još nemam spreman odgovor.</div>`)+ask; }
  const cats=sosCats(), cur=ka.sc&&cats.includes(ka.sc)?ka.sc:null;
  return `<div class="sos-cats">${cats.map(c=>`<button class="chip${cur===c?' on':''}" data-sos="kCat" data-id="${esc(c)}">${esc(c)}</button>`).join('')}</div>${cur?sosItems().filter(x=>(x.cat||'Ostalo').trim()===cur).map(x=>kaSosItem(x,k)).join(''):(cats.length?`<div class="sub">Izaberi temu ili ukucaj pitanje svojim rečima.</div>`:`<div class="empty">Odgovori se upravo pripremaju. Do tada mi piši na Telegramu.</div>`)}${ask}`; }
function kaSos(k){ return `<h1 class="ka-t">Milan SOS</h1><div class="sos-intro">${typeof trAv==='function'&&trAv()?`<div class="tr-h" style="margin-bottom:8px">${trAv()}<b>Milan</b></div>`:''}<b>Kada ti treba brz odgovor, a ne želiš da čekaš.</b> Ovde su moji odgovori na pitanja koja mi klijenti najčešće postavljaju. Dobijaš isti odgovor koji bih ti i sam napisao, samo odmah. Za sve što je važno za tvoj proces i dalje mi piši na Telegramu.</div><label><span style="position:absolute;left:-9999px">Tvoje pitanje</span><input class="search" id="sosq" placeholder="npr. kako se meri hrana" value="${esc(ka.sq||'')}" autocomplete="off"></label><div id="sosList" class="sos-l">${kaSosList(k)}</div>`; }
function kaSosRefresh(){ const e=$('sosList'), k=kaK(); if(e&&k) e.innerHTML=kaSosList(k); }

// ---------- admin ----------
function sosImpLoad(){ if(SOSIMP||sosImpL) return; sosImpL=true; fetch('sos_uvoz.json').then(r=>r.json()).then(d=>{ SOSIMP=d; }).catch(e=>{ console.error(e); SOSIMP=[]; }).finally(()=>{ sosImpL=false; render(); }); }
function sosImpPend(){ return (SOSIMP||[]).filter(x=>!sos.some(s=>s.id===x.id)); }
function sosMissGroups(){ const M={}; sosmiss.forEach(m=>{ const key=sosNorm(m.q); if(!key) return; (M[key]=M[key]||{q:m.q,n:0,ids:[],last:0,who:new Set()}); M[key].n++; M[key].ids.push(m.id); M[key].last=Math.max(M[key].last,m.at||0); if(m.clientId) M[key].who.add(m.clientId); }); return Object.values(M).sort((a,b)=>b.n-a.n||b.last-a.last); }
function vSos(){ const items=sosItems(), cats=sosCats(), can=canWrite; if(can&&!SOSIMP) sosImpLoad();
  let h=topBar('Milan SOS','',`<button class="btn" data-sos="new" ${can?'':'disabled'}>Novo pitanje</button>`);
  h+=`<div class="sub">Klijent ukuca pitanje i odmah dobije odgovor koji si ti napisao. Ne odgovara AI. Ako odgovora nema, klijent te pita na Telegramu, a pitanje se pojavi ovde da ga dodaš u bazu.</div>`;
  const pend=can?sosImpPend():[]; if(pend.length) h+=`<div class="card"><div class="nm">Uvoz iz e-booka „Mentorstvo, najčešća pitanja"</div><div class="sub">${sosBusy?'Uvozim, '+sosBusy+'...':pend.length+' pitanja sa odgovorima čeka uvoz. Tekst je tvoj, sređen za aplikaciju, a uz svako pitanje su dodate reči po kojima ga pretraga nalazi.'}</div><div class="acts"><button class="btn" data-sos="imp" ${sosBusy?'disabled':''}>Uvezi sve (${pend.length})</button></div></div>`;
  const miss=sosMissGroups(); if(miss.length) h+=`<h2>Pitali su, a odgovora nema (${miss.length})</h2><div class="list">${miss.slice(0,20).map((m,i)=>`<div class="row" style="flex-wrap:wrap"><span style="flex:1;min-width:180px"><span class="nm" style="font-size:14px">${esc(m.q)}</span><span class="sub" style="display:block">${m.n>1?m.n+' puta · ':''}${[...m.who].map(id=>{ const k=klijenti.find(x=>x.id===id); return k?k.name:''; }).filter(Boolean).slice(0,3).join(', ')}${m.last?' · '+dmy(toStr(new Date(m.last))):''}</span></span><span class="acts"><button class="btn small" data-sos="missAdd" data-id="${i}" ${can?'':'disabled'}>Dodaj odgovor</button><button class="btn ghost small" data-sos="missRm" data-id="${i}" ${can?'':'disabled'}>Skloni</button></span></div>`).join('')}</div>`;
  h+=`<label><span style="position:absolute;left:-9999px">Pretraga pitanja</span><input class="search" id="sosaq" placeholder="Isprobaj pretragu kao klijent, npr. meri hrana" value="${esc(sv.q)}" autocomplete="off"></label><div id="sosAdm">${sosAdmList()}</div>`;
  h+=`<div class="card" style="max-width:720px"><h2>Telegram za pitanja</h2><div class="sub">Korisničko ime na koje klijent piše kada nema odgovora. Bez njega klijent dobija samo poruku da ti piše na Telegramu.</div><div class="acts"><input id="sosTg" class="search" placeholder="npr. milanbodytransform" value="${esc(sosCfg().tg||'')}" style="max-width:320px;margin-bottom:10px;color:var(--tx,inherit)" aria-label="Telegram korisničko ime"><button class="btn ghost small" data-sos="tgSave" ${can?'':'disabled'}>Sačuvaj</button></div></div>`;
  return `<div class="cols"><div class="left">${h}</div></div>`; }
function sosAdmList(){ const items=sosItems(), q=sv.q.trim(), row=x=>`<button class="row" data-sos="edit" data-id="${esc(x.id)}"><span class="nm" style="font-size:14px;flex:1;text-align:left">${esc(x.q)}</span><span class="sub" style="white-space:nowrap">${x.views?x.views+' otvaranja':''}</span></button>`;
  if(!items.length) return `<div class="empty">Još nema pitanja. Uvezi ih iz e-booka ili dodaj prvo dugmetom „Novo pitanje".</div>`;
  if(q){ const r=sosFind(q,8); return `<h2>Šta bi klijent dobio (${r.length})</h2>${r.length?`<div class="list">${r.map(row).join('')}</div>`:`<div class="empty">Pretraga ne nalazi ništa. Dodaj te reči u polje „Drugi načini da se pita" na pravom pitanju.</div>`}`; }
  return sosCats().map(c=>{ const l=items.filter(x=>(x.cat||'Ostalo').trim()===c); return `<h2>${esc(c)} (${l.length})</h2><div class="list">${l.map(row).join('')}</div>`; }).join(''); }
function sosForm(x,missIds){ x=x||{}; openModal(`<h3>${x.id?'Izmeni pitanje':'Novo pitanje'}</h3>
  <div class="f"><label for="soQ">Pitanje</label><input id="soQ" value="${esc(x.q||'')}" placeholder="npr. Da li moram da merim hranu?"></div>
  <div class="f"><label for="soAlt">Drugi načini da se pita</label><input id="soAlt" value="${esc(x.alt||'')}" placeholder="reči odvojene zarezom, npr. vaga, merenje, odokativno"><div class="sub">Po ovim rečima pretraga nalazi pitanje i kad klijent napiše drugačije.</div></div>
  <div class="f"><label for="soCat">Tema</label><input id="soCat" list="soCats" value="${esc(x.cat||'')}" placeholder="npr. Ishrana"><datalist id="soCats">${sosCats().map(c=>`<option value="${esc(c)}">`).join('')}</datalist></div>
  <div class="f"><label for="soA">Odgovor</label><textarea id="soA" style="min-height:170px">${esc(x.a||'')}</textarea><div class="sub">Piši u prvom licu. Za muški i ženski oblik napiši {dobio|dobila}, aplikacija bira po polu klijenta.</div></div>
  <div class="f"><label for="soLink">Link (video ili tekst), nije obavezno</label><input id="soLink" value="${esc(x.link||'')}" placeholder="https://"></div>
  <div class="foot">${x.id?`<button class="btn danger" data-sos="del" data-id="${esc(x.id)}" style="margin-right:auto">Obriši</button>`:''}<button class="btn ghost" data-m="cancel">Odustani</button><button class="btn" data-sos="save">Sačuvaj</button></div>`,{sosId:x.id||null,missIds:missIds||null}); }
function sosClick(t){ const a=t.dataset.sos, id=t.dataset.id, k=typeof kaK==='function'&&ka.cid?kaK():null;
  // klijent
  if(a==='kOpen'){ ka.sq=''; ka.so=null; ka.sc=null; ka.sAsk=false; return kaGo('home','sos'); }
  if(a==='kCat'){ ka.sc=ka.sc===id?null:id; ka.so=null; return kaSosRefresh(); }
  if(a==='kQ'){ ka.so=ka.so===id?null:id; kaSosRefresh(); if(ka.so){ const x=sos.find(s=>s.id===id); if(x&&db){ const {id:sid,...d}=x; db.doc('sos/'+sid).set({...d,views:(+d.views||0)+1}).catch(e=>console.error(e)); } else if(x) x.views=(+x.views||0)+1; } return; }
  if(a==='kAsk'){ const q=(ka.sq||'').trim(); ka.sAsk=true; if(q){ const m={clientId:k?k.id:'',q,at:Date.now()}; if(db) db.collection('sosmiss').add(m).catch(e=>console.error(e)); else sosmiss.push({id:'l'+Date.now(),...m}); try{ navigator.clipboard.writeText(q).catch(()=>{}); }catch(e){} } return kaSosRefresh(); }
  // admin
  if(a==='new') return sosForm({cat:sv.cat||''});
  if(a==='edit') return sosForm(sos.find(x=>x.id===id));
  if(a==='missAdd'){ const m=sosMissGroups()[+id]; if(!m) return; return sosForm({q:m.q.charAt(0).toUpperCase()+m.q.slice(1)},m.ids); }
  if(a==='missRm'){ const m=sosMissGroups()[+id]; if(!m) return; return guard(async()=>{ for(const mid of m.ids) await delDoc('sosmiss',mid,sosmiss); render(); }); }
  if(a==='save'){ const q=$('soQ').value.trim(), ans=$('soA').value.trim(); if(!q||!ans){ toast('Upiši pitanje i odgovor'); return; } const c=mCtx||{}, old=c.sosId?sos.find(x=>x.id===c.sosId):null;
    const d={...(old?(({id,...r})=>r)(old):{ord:Math.max(0,...sosItems().map(x=>+x.ord||0))+1,createdAt:Date.now()}),q,a:ans,alt:$('soAlt').value.trim(),cat:$('soCat').value.trim()||'Ostalo',link:$('soLink').value.trim(),updatedAt:Date.now()};
    return guard(async()=>{ await saveDoc('sos',c.sosId,d,sos); if(c.missIds) for(const mid of c.missIds) await delDoc('sosmiss',mid,sosmiss); closeModal(); render(); toast('Sačuvano'); }); }
  if(a==='del') return confirmBox('Obriši pitanje','Pitanje i odgovor se trajno brišu iz Milan SOS.','Obriši',()=>guard(async()=>{ await delDoc('sos',id,sos); closeModal(); render(); }));
  if(a==='imp'){ const p=sosImpPend(); if(!p.length) return; return guard(async()=>{ let n=0; for(const x of p){ const {id:xid,...d}=x; d.createdAt=d.updatedAt=Date.now(); sosBusy=(++n)+' od '+p.length; if(n%5===1) render(); if(db) await db.doc('sos/'+xid).set(d); else sos.push({id:xid,...d}); } sosBusy=''; render(); toast('Uvezeno pitanja: '+n); }); }
  if(a==='tgSave'){ const tg=$('sosTg').value.trim().replace(/^@/,'').replace(/^https?:\/\/t\.me\//,''); return guard(async()=>{ if(db) await db.doc('sos/cfg').set({kind:'cfg',tg,updatedAt:Date.now()}); else { const i=sos.findIndex(x=>x.id==='cfg'); if(i>=0) sos[i].tg=tg; else sos.push({id:'cfg',kind:'cfg',tg}); } render(); toast('Sačuvano'); }); } }
document.addEventListener('input',e=>{ const t=e.target; if(t.id==='sosq'){ ka.sq=t.value; ka.so=null; ka.sAsk=false; kaSosRefresh(); } else if(t.id==='sosaq'){ sv.q=t.value; const el=$('sosAdm'); if(el) el.innerHTML=sosAdmList(); } });
