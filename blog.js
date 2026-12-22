// ================= BLOG I OBAVEŠTENJA (faza 6) =================
// Učitava se pre glavne skripte: ovde su samo deklaracije.
var blog=[], bl={open:null,img:null,imgRm:false,covers:{},f:''};
var BL_TYPES=[['edu','Edukacija'],['kljucno','Ključno obaveštenje'],['novost','Novost'],['promo','Promocija']];
var BL_AUD=[['svi','Svi klijenti'],['z','Samo žene'],['m','Samo muškarci'],['ind','Samo individualni (mentorstvo)'],['sam','Samo samostalni']];
var BL_LINK=[['','Nigde, samo u blogu'],['rir','RIR u treningu'],['masa','Merenje telesne mase u izveštaju'],['struk','Merenje obima struka u izveštaju'],['izvestaj','Vrh nedeljnog izveštaja'],['ishrana','Plan ishrane'],['trening','Početak treninga']];
function blAud(a){ return (BL_AUD.find(x=>x[0]===a)||BL_AUD[0])[1]; }
function blLinkL(a){ const x=BL_LINK.find(x=>x[0]===a); return x&&x[0]?x[1]:''; }
// zakazan post: objavljen, ali mu vreme objave još nije došlo (klijent ga vidi tek tada)
function blSched(p){ return p.status==='pub'&&(+p.pubAt||0)>Date.now(); }
function blLive(p){ return p.status==='pub'&&!blSched(p); }
function blWhen(ms){ const d=new Date(ms); return dmy(toStr(d))+' u '+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0'); }
function blLocalDT(ms){ const d=new Date(ms); return toStr(d)+'T'+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0'); }
function blYt(u){ const m=String(u||'').match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/))([A-Za-z0-9_-]{11})/); return m?m[1]:''; }
// ko treba da vidi post (aktivni klijenti po izabranoj publici)
function blTargets(p){ const a=p.aud||'svi'; return klijenti.filter(k=>!k.arch&&(a==='svi'||(a==='z'&&k.sex==='z')||(a==='m'&&k.sex==='m')||(a==='ind'&&(k.type||'ind')==='ind')||(a==='sam'&&k.type==='sam'))); }
function blReadN(p){ const r=p.reads||{}; return blTargets(p).filter(k=>r[k.id]).length; }
// post vezan za mesto u aplikaciji (npr. RIR): koristi ga i trening i izveštaj
function blLinked(key){ return blog.filter(p=>p.link===key&&blLive(p)).sort((a,b)=>(b.pubAt||0)-(a.pubAt||0))[0]||null; }
function blLinkBtn(key,label){ const p=blLinked(key); return p?`<button type="button" class="bl-more" data-b="peek" data-id="${esc(p.id)}">${esc(label||'Pročitaj objašnjenje')}</button>`:''; }
function blInit(){ sub_('blog',v=>blog=v); }
function blType(t){ return (BL_TYPES.find(x=>x[0]===t)||BL_TYPES[0])[1]; }
function blMins(txt){ const w=String(txt||'').trim().split(/\s+/).filter(Boolean).length; return Math.max(1,Math.round(w/200)); }
function blSorted(){ return blog.slice().sort((a,b)=>((b.pin?1:0)-(a.pin?1:0))||((a.status==='pub'?1:0)-(b.status==='pub'?1:0))||((b.pubAt||b.updatedAt||0)-(a.pubAt||a.updatedAt||0))); }
function blDate(ms){ return ms?dmy(toStr(new Date(ms))):''; }
// tekst posta: pasusi, a linkovi koji počinju sa https:// postaju klik
function blBody(txt){ return String(txt||'').split(/\n\s*\n/).map(p=>p.trim()).filter(Boolean).map(p=>'<p>'+esc(p).replace(/https:\/\/[^\s<]+/g,u=>{ const m=u.match(/[.,;:!?)]+$/); const tail=m?m[0]:''; const url=tail?u.slice(0,-tail.length):u; return `<a href="${url}" target="_blank" rel="noopener">${url}</a>${tail}`; }).replace(/\n/g,'<br>')+'</p>').join(''); }
function blTags(p){ return `${p.pin?'<span class="chip bl-key">Zakačeno na vrh</span>':''}<span class="chip">${esc(blType(p.type))}</span>${p.status==='pub'?(blSched(p)?`<span class="chip bl-draft">Zakazano za ${blWhen(p.pubAt)}</span>`:''):'<span class="chip bl-draft">Nacrt</span>'}${p.must?'<span class="chip bl-key">Obavezno pročitaj</span>':''}${p.aud&&p.aud!=='svi'?`<span class="chip bl-draft">${esc(blAud(p.aud))}</span>`:''}`; }
function blCard(p){ return `<button class="bl-card" data-b="open" data-id="${esc(p.id)}"><div class="bl-tx"><div class="bl-tags">${blTags(p)}</div><div class="bl-t">${esc(p.title||'Bez naslova')}</div><div class="sub">${p.mins||blMins(p.body)} min${blLive(p)&&p.pubAt?' · objavljeno '+blDate(p.pubAt):''}${p.video?' · video':''}${p.must&&blLive(p)?` · pročitalo ${blReadN(p)} od ${blTargets(p).length}`:''}</div></div>${p.thumb?`<img src="${esc(p.thumb)}" alt="">`:`<div class="bl-noimg">${ic('blog')}</div>`}</button>`; }
function vBlog(){
  const p=bl.open&&blog.find(x=>x.id===bl.open); if(p) return vBlogPost(p);
  const all=blSorted(), list=bl.f?all.filter(x=>bl.f==='draft'?!blLive(x):x.type===bl.f):all;
  let h=topBar(`Blog <span class="n">(${blog.length})</span>`,'',`<button class="btn" data-b="new" ${canWrite?'':'disabled'}>Dodaj novi post</button>`);
  if(blog.length){ const fs=[['','Sve']].concat(BL_TYPES.filter(t=>blog.some(x=>x.type===t[0]))); if(blog.some(x=>!blLive(x))) fs.push(['draft','Nacrti i zakazani']);
    if(fs.length>2) h+=`<div class="acts">${fs.map(f=>`<button class="btn small ${bl.f===f[0]?'':'ghost'}" data-b="f" data-id="${f[0]}">${esc(f[1])}</button>`).join('')}</div>`; }
  h+=list.length?`<div class="bl-list">${list.map(blCard).join('')}</div>`:`<div class="empty" style="max-width:760px">${blog.length?'Nema postova za ovaj izbor.':'Još nema postova. Prvi dodaješ dugmetom „Dodaj novi post". Post ostaje nacrt dok ga ne objaviš.'}</div>`;
  return h;
}
function vBlogPost(p){
  const cov=bl.covers[p.id];
  if(p.hasImg&&cov===undefined) blLoadCover(p.id);
  let h=topBar(esc(p.title||'Bez naslova'),`<button data-b="back">Blog</button><span>›</span><span>${esc(p.title||'')}</span>`,canWrite?`<button class="btn ${p.status==='pub'?'ghost':''}" data-b="${p.status==='pub'?'unpub':'pub'}">${p.status==='pub'?'Vrati u nacrt':'Objavi post'}</button><button class="btn ghost" data-b="edit">Izmeni post</button><button class="icon-btn bl-del" data-b="del" aria-label="Obriši post">${ic('trash')}</button>`:'');
  h+=`<div class="bl-post"><div class="bl-tags">${blTags(p)}<span class="sub">${p.mins||blMins(p.body)} min čitanja${blLive(p)&&p.pubAt?' · objavljeno '+blDate(p.pubAt):''}${p.by?' · '+esc(p.by):''}</span></div>`;
  if(p.hasImg) h+=cov?`<img class="bl-cover" src="${esc(cov)}" alt="">`:(p.thumb?`<img class="bl-cover" src="${esc(p.thumb)}" alt="">`:'');
  const yt=blYt(p.video); if(yt) h+=`<div class="bl-video"><iframe src="https://www.youtube-nocookie.com/embed/${yt}" title="Video" loading="lazy" allow="accelerometer; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div><div class="sub">Ako se video ne vidi u ovom prikazu, <a href="https://www.youtube.com/watch?v=${yt}" target="_blank" rel="noopener" style="color:var(--acc)">otvori ga na YouTube-u</a>. U klijentskoj aplikaciji se pušta u samom postu.</div>`;
  h+=`<div class="bl-body">${blBody(p.body)||'<p class="sub">Post još nema tekst.</p>'}</div>`;
  const info=[]; info.push(['Ko vidi post',blAud(p.aud)+' ('+blTargets(p).length+')']); if(blLinkL(p.link)) info.push(['Otvara se iz aplikacije',blLinkL(p.link)]); if(blSched(p)) info.push(['Zakazano za',blWhen(p.pubAt)]);
  h+=`<div class="card">${info.map(x=>`<div class="kv"><span>${esc(x[0])}</span><span>${esc(x[1])}</span></div>`).join('')}</div>`;
  if(p.must){ const ts=blTargets(p).slice().sort((a,b)=>normS(a.name).localeCompare(normS(b.name))), r=p.reads||{}; const no=ts.filter(k=>!r[k.id]), yes=ts.filter(k=>r[k.id]);
    h+=`<div class="card"><h2>Obavezno pročitaj: potvrdilo ${yes.length} od ${ts.length}</h2><div class="sub">Klijent potvrđuje dugmetom „Pročitao sam" u svojoj aplikaciji. Dok klijentska aplikacija ne krene, potvrdu možeš da upišeš i ručno, klikom na ime.</div>${no.length?`<div class="sub imp">Nisu potvrdili (${no.length})</div><div class="acts">${no.map(k=>`<button class="btn ghost small" data-b="read" data-id="${esc(k.id)}" ${canWrite?'':'disabled'}>${esc(k.name)}</button>`).join('')}</div>`:''}${yes.length?`<div class="sub green">Potvrdili (${yes.length})</div><div class="acts">${yes.map(k=>`<button class="btn small" data-b="read" data-id="${esc(k.id)}" ${canWrite?'':'disabled'}>${esc(k.name)} · ${blDate(r[k.id])}</button>`).join('')}</div>`:''}</div>`; }
  h+=`</div>`;
  return h;
}
function blLoadCover(id){ bl.covers[id]=null; if(!db) return; db.doc('blogimg/'+id).get().then(s=>{ if(s&&s.exists){ bl.covers[id]=(s.data()||{}).data||null; if(bl.open===id&&route.v==='blog') render(); } }).catch(e=>console.error(e)); }
function blForm(p){ p=p||{}; bl.img=null; bl.imgRm=false;
  openModal(`<h3>Post</h3>
  <div class="f"><label for="bTitle">Naslov posta</label><input id="bTitle" value="${esc(p.title||'')}" maxlength="140"></div>
  <div class="f"><label for="bType">Tip posta</label><select id="bType">${BL_TYPES.map(t=>`<option value="${t[0]}">${t[1]}</option>`).join('')}</select></div>
  <div class="f"><label for="bBody">Sadržaj</label><textarea id="bBody" style="min-height:200px">${esc(p.body||'')}</textarea><div class="sub" id="bMins"></div></div>
  <div class="f"><div id="bImgBox">${p.thumb?`<img class="bl-prev" src="${esc(p.thumb)}" alt="">`:''}</div><div class="acts"><label class="bl-file">${p.hasImg?'Zameni naslovnu sliku':'Dodaj naslovnu sliku'}<input type="file" id="bFile" accept="image/*"></label>${p.hasImg?`<button type="button" class="btn ghost small" data-b="rmImg">Ukloni sliku</button>`:''}</div></div>
  <div class="f"><label for="bVideo">Video (YouTube link, nije obavezno)</label><input id="bVideo" value="${esc(p.video||'')}" placeholder="https://www.youtube.com/watch?v=..."></div>
  <div class="two"><div class="f"><label for="bAud">Ko vidi post</label><select id="bAud">${BL_AUD.map(t=>`<option value="${t[0]}">${t[1]}</option>`).join('')}</select></div><div class="f"><label for="bLink">Otvara se iz aplikacije</label><select id="bLink">${BL_LINK.map(t=>`<option value="${t[0]}">${t[1]}</option>`).join('')}</select></div></div>
  <div class="f"><label for="bAt">Zakaži objavu (prazno znači odmah)</label><input id="bAt" type="datetime-local" value="${p.status==='pub'&&(+p.pubAt||0)>Date.now()?blLocalDT(p.pubAt):''}"></div>
  <label class="bl-chk"><input type="checkbox" id="bPin" ${p.pin?'checked':''}><span>Zakači na vrh (klijent ga vidi prvog)</span></label>
  <label class="bl-chk"><input type="checkbox" id="bMust" ${p.must?'checked':''}><span>Obavezno pročitaj (klijent potvrđuje, ti vidiš ko nije)</span></label>
  <div class="foot"><button class="btn ghost" data-m="cancel">Odustani</button><button class="btn ghost" data-b="saveDraft">Sačuvaj kao nacrt</button><button class="btn" data-b="savePub">${p.status==='pub'?'Sačuvaj izmene':'Objavi post'}</button></div>`,{id:p.id||null,prev:p});
  $('bType').value=p.type||'edu'; $('bAud').value=p.aud||'svi'; $('bLink').value=p.link||''; blMinsShow(); }
function blMinsShow(){ const e=$('bMins'), b=$('bBody'); if(e&&b){ const w=b.value.trim().split(/\s+/).filter(Boolean).length; e.textContent=w?`${w} reči, oko ${blMins(b.value)} min čitanja`:'Prazan red između pasusa pravi novi pasus. Link koji počinje sa https:// postaje klik.'; } }
// slika se smanjuje u pregledaču pre čuvanja: mala za listu, veća za sam post
function blScale(img,maxW,q){ const s=Math.min(1,maxW/img.naturalWidth); const c=document.createElement('canvas'); c.width=Math.max(1,Math.round(img.naturalWidth*s)); c.height=Math.max(1,Math.round(img.naturalHeight*s)); c.getContext('2d').drawImage(img,0,0,c.width,c.height); return c.toDataURL('image/jpeg',q); }
function blPick(file){ if(!file) return; if(!/^image\//.test(file.type)){ toast('Izaberi sliku'); return; }
  const r=new FileReader(); r.onerror=()=>toast('Slika nije učitana');
  r.onload=()=>{ const img=new Image(); img.onerror=()=>toast('Ovaj format slike ne može da se učita');
    img.onload=()=>{ let w=1100, cover=blScale(img,w,.78); while(cover.length>260000&&w>500){ w-=150; cover=blScale(img,w,.72); }
      bl.img={thumb:blScale(img,360,.7),cover}; bl.imgRm=false; const b=$('bImgBox'); if(b) b.innerHTML=`<img class="bl-prev" src="${bl.img.thumb}" alt="">`; };
    img.src=r.result; };
  r.readAsDataURL(file); }
async function blSave(status){ const title=$('bTitle').value.trim(); if(!title){ toast('Upiši naslov'); return; }
  const p=mCtx.prev||{}, body=$('bBody').value.trim(); if(status==='pub'&&!body){ toast('Post bez teksta ne može da se objavi'); return; }
  const video=$('bVideo').value.trim(); if(video&&!blYt(video)){ toast('Video link nije prepoznat, treba YouTube link'); return; }
  const atV=$('bAt').value, at=atV?new Date(atV).getTime():0; if(atV&&!isFinite(at)){ toast('Vreme objave nije ispravno'); return; }
  const wasLive=p.status==='pub'&&(+p.pubAt||0)<=Date.now(); const pubAt=status==='pub'?(at>Date.now()?at:(wasLive?p.pubAt:Date.now())):(p.pubAt||null);
  const link=$('bLink').value; const clash=link&&status==='pub'?blog.find(x=>x.id!==mCtx.id&&x.link===link&&x.status==='pub'):null;
  const data={title,type:$('bType').value,body,mins:blMins(body),pin:$('bPin').checked,must:$('bMust').checked,aud:$('bAud').value,link,video,reads:p.reads||{},status,pubAt,by:p.by||meName||'',thumb:bl.imgRm?'':(bl.img?bl.img.thumb:(p.thumb||'')),hasImg:bl.imgRm?false:(bl.img?true:!!p.hasImg),createdAt:p.createdAt||Date.now(),updatedAt:Date.now()};
  const id=await saveDoc('blog',mCtx.id,data,blog);
  if(id){ if(bl.img){ if(db) await db.doc('blogimg/'+id).set({data:bl.img.cover,updatedAt:Date.now()}); bl.covers[id]=bl.img.cover; }
    else if(bl.imgRm){ if(db&&p.hasImg) await db.doc('blogimg/'+id).delete(); delete bl.covers[id]; } }
  bl.img=null; bl.imgRm=false; closeModal(); if(id) bl.open=id; render(); toast(status==='pub'?(pubAt>Date.now()?'Zakazano za '+blWhen(pubAt):clash?'Sačuvano. Isto mesto u aplikaciji ima i post „'+clash.title+'", prikazuje se noviji':(wasLive?'Sačuvano':'Post je objavljen')):'Sačuvano kao nacrt'); }
function blClick(t){ const a=t.dataset.b, id=t.dataset.id; const p=bl.open&&blog.find(x=>x.id===bl.open);
  if(a==='open'){ bl.open=id; render(); window.scrollTo(0,0); return; }
  if(a==='back'){ bl.open=null; render(); return; }
  if(a==='f'){ bl.f=id||''; render(); return; }
  if(a==='new') return blForm(null);
  if(a==='peek'){ const x=blog.find(z=>z.id===id); if(!x) return; const yt=blYt(x.video); return openModal(`<h3>${esc(x.title||'')}</h3><div class="bl-body" style="max-height:60vh;overflow:auto">${blBody(x.body)}</div>${yt?`<a class="bl-more" href="https://www.youtube.com/watch?v=${yt}" target="_blank" rel="noopener">Pogledaj video</a>`:''}<div class="foot"><button class="btn" data-m="cancel">Zatvori</button></div>`); }
  if(a==='read'&&p) return guard(async()=>{ const {id:pid,...d}=p; const r={...(d.reads||{})}; if(r[id]) delete r[id]; else r[id]=Date.now(); await saveDoc('blog',pid,{...d,reads:r,updatedAt:Date.now()},blog); render(); });
  if(a==='edit'){ if(p) blForm(p); return; }
  if(a==='rmImg'){ bl.imgRm=true; bl.img=null; const b=$('bImgBox'); if(b) b.innerHTML='<div class="sub">Slika se uklanja kad sačuvaš.</div>'; return; }
  if(a==='saveDraft') return guard(()=>blSave('draft'));
  if(a==='savePub') return guard(()=>blSave('pub'));
  if((a==='pub'||a==='unpub')&&p) return guard(async()=>{ if(a==='pub'&&!String(p.body||'').trim()){ toast('Post bez teksta ne može da se objavi'); return; } const {id:pid,...d}=p; await saveDoc('blog',pid,{...d,status:a==='pub'?'pub':'draft',pubAt:a==='pub'?Date.now():d.pubAt||null,updatedAt:Date.now()},blog); render(); toast(a==='pub'?'Post je objavljen':'Vraćeno u nacrt'); });
  if(a==='del'&&p) return confirmBox('Obriši post',`Post „${p.title||''}" se trajno briše. Ovo ne može da se vrati.`,'Obriši post',()=>guard(async()=>{ if(db&&p.hasImg){ try{ await db.doc('blogimg/'+p.id).delete(); }catch(e){ console.error(e); } } await delDoc('blog',p.id,blog); delete bl.covers[p.id]; bl.open=null; render(); toast('Post obrisan'); }));
}
document.addEventListener('change',e=>{ if(e.target.id==='bFile') blPick(e.target.files&&e.target.files[0]); });
document.addEventListener('input',e=>{ if(e.target.id==='bBody') blMinsShow(); });

// ---------- Obaveštenja za tim: sve što traži reakciju, na jednom mestu ----------
function obGroups(){ if(typeof ofPromote==='function') ofPromote(); const act=klijenti.filter(k=>!k.arch); const g=[];
  const rep=izPending(); if(rep.length) g.push({u:1,r:0,p:'izveštaj čeka pregled, ',t:'Izveštaji koji čekaju pregled',rows:rep.map(r=>{ const k=klijenti.find(x=>x.id===r.clientId); return {attr:`data-iz="openRep" data-id="${esc(r.id)}"`,nm:k?k.name:'Klijent',sub:'poslat '+dmy(r.date),cls:'amber'}; })});
  const late=act.map(k=>({k,s:izStatus(k)})).filter(x=>x.s.ord<=1).sort((a,b)=>a.s.ord-b.s.ord); if(late.length) g.push({u:1,p:'',t:'Izveštaji: rok je prošao',rows:late.map(x=>({attr:`data-user="${esc(x.k.id)}"`,nm:x.k.name,sub:x.s.missed?'rok za izveštaj je prošao danas':x.s.txt,cls:x.s.cls}))});
  if(typeof anMidAll==='function'){ const md=anMidAll(); if(md.length) g.push({p:'pola perioda: ',t:'Kontrola na pola perioda',rows:md.map(x=>({attr:`data-an="midOpen" data-id="${esc(x.k.id)}"`,nm:x.k.name,sub:x.flags.join(', '),cls:'amber'}))}); }
  const mem=act.map(k=>({k,mb:memb(k)})).filter(x=>x.mb.days!=null&&x.mb.days<=14).sort((a,b)=>a.mb.days-b.mb.days); if(mem.length) g.push({u:1,p:'članarina ',t:'Članarine: istekle ili ističu za 14 dana',rows:mem.map(x=>({attr:`data-user="${esc(x.k.id)}"`,nm:x.k.name,sub:(x.mb.days<0?'istekla pre '+(-x.mb.days)+' d.':x.mb.days===0?'ističe danas':'još '+x.mb.days+' d.')+' · '+dmy(x.k.mTo),sub2:ponudaTxt(x.k),cls:x.mb.days<0?'red':'amber'}))});
  const due=act.map(k=>({k,pc:payCalc(k)})).filter(x=>x.pc.next&&x.pc.days<=7).sort((a,b)=>a.pc.days-b.pc.days); if(due.length) g.push({u:1,p:'rata ',t:'Rate: kasne ili dospevaju za 7 dana',rows:due.map(x=>({attr:`data-user="${esc(x.k.id)}"`,nm:x.k.name,sub:eur(x.pc.next.amount)+' · '+dueTxt(x.pc.days)+' · '+dmy(x.pc.next.date),cls:x.pc.days<0?'red':'amber'}))});
  blog.filter(p=>p.must&&blLive(p)).forEach(p=>{ const r=p.reads||{}; const no=blTargets(p).filter(k=>!r[k.id]).sort((a,b)=>normS(a.name).localeCompare(normS(b.name))); if(no.length) g.push({p:'nije potvrđeno čitanje „'+(p.title||'')+'", ',t:'Nisu potvrdili da su pročitali „'+(p.title||'')+'"',rows:no.map(k=>({attr:`data-user="${esc(k.id)}"`,nm:k.name,sub:'objavljeno '+blDate(p.pubAt),cls:'amber'}))}); });
  { const na=napAttention(); if(na.length) g.push({p:'vežbe: ',t:'Vežbe koje stagniraju ili padaju',rows:na.map(x=>({attr:`data-np="open" data-id="${esc(x.k.id)}"`,nm:x.k.name,sub:x.ex.map(e=>e.name+' ('+NAP_ST[e.status][1].toLowerCase()+')').join(', '),cls:x.ex.some(e=>e.status==='dole')?'red':'amber'}))}); }
  { const os=smernice.filter(s=>s.status!=='done'&&act.some(k=>k.id===s.clientId)).sort((x,y)=>(x.createdAt||0)-(y.createdAt||0)); if(os.length) g.push({p:'smernica, ',t:'Otvorene smernice za trening',rows:os.map(s=>{ const k=act.find(x=>x.id===s.clientId); const d=Math.max(0,dayDiff(toStr(new Date(s.createdAt||Date.now())),todayStr())); return {attr:`data-np="open" data-id="${esc(k.id)}"`,nm:k.name,sub:s.ex+': '+(s.label||'')+', '+(d===0?'danas':'pre '+d+' d.'),cls:d>=7?'amber':''}; })}); }
  if(typeof prList==='function'){ const L=prList(); if(L.length) g.push({p:'vreme za pregled programa, ',t:'Vreme za pregled programa',rows:L.map(x=>({attr:`data-an="prOpen" data-id="${esc(x.a.id)}"`,nm:x.k.name,sub:(x.a.name||'Program')+' · '+prWeeks(x.a)+' nedelja',cls:'amber'}))}); }
  const noq=act.filter(k=>(k.type||'ind')==='ind'&&!k.upit&&k.oldId==null).sort((a,b)=>normS(a.name).localeCompare(normS(b.name))); if(noq.length) g.push({t:'Bez popunjenog upitnika',rows:noq.map(k=>({attr:`data-user="${esc(k.id)}"`,nm:k.name,sub:'upitnik nije popunjen',cls:''}))});
  const nop=act.filter(k=>(k.type||'ind')==='ind'&&!dodele.some(d=>d.clientId===k.id&&d.active!==false)).sort((a,b)=>normS(a.name).localeCompare(normS(b.name))); if(nop.length) g.push({t:'Bez aktivnog programa treninga',rows:nop.map(k=>({attr:`data-user="${esc(k.id)}"`,nm:k.name,sub:'nema dodeljen program',cls:''}))});
  return g; }
var homeAll=false;
function homeTodo(){ const R=[]; obGroups().forEach((g,gi)=>g.rows.forEach(r=>{ const c=g.r===0?'red':r.cls; R.push({attr:r.attr,nm:r.nm,sub2:r.sub2||'',sub:g.p?g.p+r.sub.charAt(0).toLowerCase()+r.sub.slice(1):r.sub,cls:c,o:(g.r===0?0:c==='red'?1:c==='amber'?2:3)*100+gi}); })); R.sort((a,b)=>a.o-b.o);
  if(!R.length) return `<div class="pf-ok" style="margin-bottom:4px">Ništa ne čeka tvoju reakciju.</div>`;
  const N=dskOn()?6:5, sh=homeAll?R:R.slice(0,N);
  return `<h2>Čeka te (${R.length})</h2><div class="pf-attn hm-todo" role="list">${sh.map(r=>`<button role="listitem" class="${r.cls||''}" ${r.attr}><span><b>${esc(r.nm)}</b><small>${esc(r.sub)}</small>${r.sub2?`<small class="hm-of"><b>Ponuda:</b> ${esc(r.sub2)}</small>`:''}</span><i aria-hidden="true">›</i></button>`).join('')}</div>${R.length>N?`<button class="btn ghost small hm-more" data-act="homeAll">${homeAll?'Prikaži manje':'Prikaži još '+(R.length-N)}</button>`:''}`; }
function obCount(){ return obGroups().filter(g=>g.u).reduce((s,g)=>s+g.rows.length,0); }
function vObav(){ const g=obGroups(); let h=topBar('Obaveštenja','');
  h+=g.length?`<div class="ob-cols">`+g.map(x=>`<div class="dq-c"><h2>${esc(x.t)} (${x.rows.length})</h2><div class="list">${x.rows.map(r=>`<button class="row" ${r.attr}><span class="nm" style="font-size:14px">${esc(r.nm)}</span><span class="sub ${r.cls}" style="font-size:13px">${esc(r.sub)}</span></button>`).join('')}</div></div>`).join('')+`</div>`:`<div class="empty">Trenutno nema ničega što traži reakciju.</div>`;
  return wrapPanel(h); }
