// ================= UPITNIK (prototip) =================
// Učitava se pre glavne skripte: ovde su samo deklaracije.
var uq={cid:null,step:0,a:{}};
var UQ_MIN={prot:10,uh:10,mast:5,voce:0,povrce:0};
var UQ_FOODS={
  prot:[['Meso',['Piletina (belo meso)','Pileći batak i karabatak','Ćuretina','Junetina','Teletina','Svinjetina (but, file)','Mleveno meso','Džigerica','Pileća ili ćureća šunka','Dimljena pečenica']],
        ['Riba i plodovi mora',['Tunjevina','Sardina','Skuša','Oslić','Losos','Pastrmka','Lignje','Gambori ili škampi']],
        ['Jaja i mlečni proizvodi',['Jaja','Belanca','Skyr','Grčki jogurt','Posni sir','Zrnasti sir (cottage)','Mladi sir','Mocarela','Jogurt','Kefir']],
        ['Proteinski dodaci',['Whey protein','Proteinski puding','Proteinski jogurt ili napitak','Proteinska čokoladica']],
        ['Biljni proteini',['Tofu','Sočivo','Pasulj','Leblebije','Grašak']]],
  uh:[['Žitarice i kaše',['Ovsene pahuljice','Pirinač','Heljda','Kuskus ili bulgur','Palenta','Kinoa','Kornfleks','Musli ili granola','Griz']],
      ['Hleb, testenina i testa',['Integralni hleb','Beli hleb','Tortilja','Lepinja ili pita hleb','Testenina','Pirinčane galete','Kukuruzne galete']],
      ['Krompir i skrobno povrće',['Krompir','Batat','Kukuruz šećerac']],
      ['Slatki dodaci',['Med','Džem','Suvo voće']]],
  mast:[['Ulja i masnoće',['Maslinovo ulje','Kokosovo ulje','Maslac','Pavlaka']],
        ['Orašasti plodovi i semenke',['Bademi','Orasi','Lešnici','Indijski orah','Kikiriki','Kikiriki puter','Semenke (chia, lan, suncokret, bundeva)','Susam ili tahini']],
        ['Ostali izvori masti',['Avokado','Masline','Crna čokolada','Kačkavalj i tvrdi sirevi']]],
  voce:[['',['Banana','Jabuka','Kruška','Pomorandža ili mandarina','Kivi','Jagode','Borovnice','Maline','Višnje','Grožđe','Lubenica ili dinja','Breskva ili kajsija','Šljiva','Ananas','Limun']]],
  povrce:[['',['Paradajz','Krastavac','Paprika','Zelena salata','Rukola','Kupus','Šargarepa','Cvekla','Brokoli','Karfiol','Tikvice','Patlidžan','Spanać','Blitva','Boranija','Pečurke','Crni luk','Beli luk']]]
};
var UQ_G=['prot','uh','mast','voce','povrce'];
var UQ_FL={prot:'Izvori proteina',uh:'Izvori ugljenih hidrata',mast:'Izvori masti',voce:'Voće',povrce:'Povrće'};
// polje: [ključ, pitanje, tip, opcije ili placeholder, objašnjenje]
var UQ_STEPS=[
 {t:'Osnovno',f:[
  ['pol','Pol','sel',['Ženski','Muški']],
  ['god','Godine','num','npr. 34'],
  ['vis','Visina (cm)','num','npr. 168'],
  ['tez','Trenutna težina (kg)','num','npr. 72'],
  ['ctez','Željena težina (kg), ako je imaš','num',''],
  ['job','Čime se baviš i kako ti izgleda radni dan','area','npr. kancelarija od 8 do 16, sedim ceo dan']]},
 {t:'Cilj',f:[
  ['cilj','Glavni cilj','sel',['Skidanje masnih naslaga','Povećanje mišićne mase','Zategnuto telo bez velike promene kilaže','Više energije i bolje zdravlje']],
  ['fokus','Na koji deo tela želiš najviše da se fokusiramo','text','npr. stomak i noge'],
  ['bol','Opiši 3 situacije u kojima te trenutno stanje najviše frustrira','area','npr. kad obučem farmerke od prošle godine, kad se zadišem uz stepenice, kad izbegavam slikanje','Piši slobodno i konkretno. Što jasnije opišeš, bolje razumemo šta ti je zaista važno.'],
  ['vizija','Kako izgleda tvoj dan kad ostvariš cilj? Šta radiš, šta nosiš, kako se osećaš','area','','Opiši to kao da se već desilo.'],
  ['zasto','Zašto baš sada','area',''],
  ['proba','Šta si do sada {probao|probala} i zašto nije potrajalo','area',''],
  ['sprem','Koliko si {spreman|spremna} da menjaš navike, od 1 do 10','sel',['1','2','3','4','5','6','7','8','9','10']],
  ['rok','Imaš li neki datum ili događaj do kog želiš rezultat','text','npr. svadba u junu']]},
 {t:'Zdravlje',f:[
  ['bolest','Da li imaš nešto od ovoga','multi',['Hashimoto ili problem sa štitnom žlezdom','Insulinska rezistencija','Dijabetes','Anemija ili nisko gvožđe','PCOS','Povišen pritisak','Problemi sa varenjem','Ništa od navedenog']],
  ['bolest2','Druga stanja ili dijagnoze','area',''],
  ['lek','Lekovi koje redovno piješ','area',''],
  ['alerg','Alergije i intolerancije na hranu','area','npr. laktoza, gluten, orašasti plodovi'],
  ['povreda','Povrede ili bolovi koji utiču na trening','area',''],
  ['zena','Trudnoća, dojenje ili neredovan ciklus','text','preskoči ako se ne odnosi na tebe']]},
 {t:'Ishrana sada',f:[
  ['obroci','Koliko obroka dnevno ti najviše odgovara','sel',['2','3','4','5']],
  ['ishrana','Opiši kako izgleda tvoj tipičan dan ishrane','area','doručak, ručak, večera, užine i u koje vreme'],
  ['napolju','Koliko često jedeš napolju ili naručuješ','sel',['Skoro nikad','1 do 2 puta nedeljno','3 do 5 puta nedeljno','Skoro svaki dan']],
  ['junk','Šta od slatkog ili brze hrane voliš','area','npr. čokolada uz kafu, sladoled, pica vikendom, burger','Ne izbacujemo sve što voliš. U plan ubacujemo zamene sa sličnim ukusom i ulogom, koje se uklapaju u tvoj cilj.'],
  ['poroci','Alkohol, cigarete, gazirano, kafa: šta i koliko','text',''],
  ['supl','Suplementi koje koristiš','text',''],
  ['whey','Da li koristiš ili želiš da koristiš whey protein','sel',['Da','Ne','{Nisam siguran|Nisam sigurna}']],
  ['dorucak','Kakav doručak voliš','sel',['Svejedno','Slan','Sladak']],
  ['post','Da li postiš','sel',['Ne','Samo veliki postovi','Sreda i petak','Sve postove']]]},
 {t:'Namirnice',f:[
  ['__foods','','foods'],
  ['nevoli','Šta izričito ne voliš da jedeš','area','nabroj sve, i sitnice','Ovo se nikad neće naći u tvom planu.'],
  ['smeta','Šta ti smeta posle jela (nadimanje, gorušica, težina u stomaku)','area','npr. mleko, pasulj, kupus'],
  ['top5','Tvojih 5 omiljenih obroka','area','']]},
 {t:'Praktično',f:[
  ['budzet','Koliko novca dnevno možeš da izdvojiš za hranu','sel',['Do 7 € dnevno','7 do 10 € dnevno','10 do 15 € dnevno','Preko 15 € dnevno']],
  ['vreme','Koliko vremena možeš da izdvojiš za pripremu hrane','sel',['Do 15 minuta dnevno','15 do 30 minuta dnevno','30 do 60 minuta dnevno','Više od sat vremena dnevno']],
  ['kuva','Ko kod tebe najčešće sprema hranu','sel',['Ja','Partner ili član porodice','Podjednako','Uglavnom kupujem gotovo']],
  ['nosi','Da li možeš da nosiš hranu na posao','sel',['Da, imam gde da podgrejem','Da, ali samo hladno','Ne']],
  ['oprema','Šta imaš u kuhinji','multi',['Rerna','Air fryer','Blender','Kuhinjska vaga','Mikrotalasna']],
  ['porod','Da li želiš da u plan povremeno uklopimo zdrav porodični ručak','sel',['Ne, spremam samo za sebe','Da, 1 do 2 puta nedeljno','Da, vikendom','Da, skoro svaki dan'],'Ako želiš, biramo recepte iz naše baze koje jede cela porodica, a tvoja porcija se uklapa u plan.'],
  ['porodn','Za koliko osoba spremaš i ima li dece','text','npr. nas četvoro, dvoje dece 6 i 9 godina']]},
 {t:'Trening i dan',f:[
  ['gde','Gde ćeš trenirati','sel',['Teretana','Kod kuće sa bučicama ili trakama','Kod kuće bez opreme','Kombinovano']],
  ['tren','Koliko puta nedeljno realno možeš da treniraš','sel',['2','3','4','5']],
  ['trenmin','Koliko minuta imaš po treningu','sel',['Do 45 minuta','45 do 60 minuta','60 do 75 minuta','Više od 75 minuta']],
  ['iskustvo','Iskustvo sa treningom','sel',['{Početnik|Početnica}','{Trenirao|Trenirala} sam ranije, pa pauza','Treniram redovno do godinu dana','Treniram redovno više godina']],
  ['kor','Koliko koraka dnevno praviš','sel',['Ne znam','Do 4.000','4.000 do 7.000','7.000 do 10.000','Preko 10.000']],
  ['raspored','Kada ustaješ, kada radiš, kada bi {trenirao|trenirala}, kada ležeš','area',''],
  ['san','Koliko sati spavaš i kakav ti je san','text','npr. 6 sati, budim se noću'],
  ['izazov','Šta ti najčešće pokvari plan','multi',['Vikendi','Večernje jedenje','Stres','Putovanja','Društvo i izlasci','Nedostatak vremena','Slatkiši']],
  ['pristup','Kakav pristup trenera ti više odgovara','sel',['Blag i strpljiv','Direktan, bez ulepšavanja','Zavisi od situacije']],
  ['jos','Još nešto što treba da znam','area','']]}
];
// rod: {muški oblik|ženski oblik}; dok pol nije izabran prikazuju se oba
function uqSex(){ const p=uq.a.pol; return p==='Muški'?'m':p==='Ženski'?'f':''; }
function uqT(t){ const x=uqSex(); return String(t??'').replace(/\{([^|}]*)\|([^}]*)\}/g,(_,m,f)=>x==='m'?m:x==='f'?f:m+'/'+f); }
function uqK(){ return uq.cid?klijenti.find(k=>k.id===uq.cid):null; }
function uqOpen(cid){ const k=cid?klijenti.find(x=>x.id===cid):null; uq={cid:cid||null,step:0,a:k&&k.upit?JSON.parse(JSON.stringify(k.upit)):{}}; if(k&&!uq.a.pol&&k.sex) uq.a.pol=k.sex==='m'?'Muški':'Ženski'; route={v:'upitnik',list:null}; selId=null; render(); window.scrollTo(0,0); }
function uqCount(g){ return (uq.a[g]||[]).length; }
function uqFoods(){ return `<div class="imp box">Od ovog koraka najviše zavisi koliko će plan biti prilagođen tebi. Označi sve što zaista jedeš. Što više izabereš, plan je raznovrsniji i lakše ga je pratiti.</div>`+UQ_G.map(g=>{ const mn=UQ_MIN[g], c=uqCount(g); return `<div class="uqg"><div class="uqh"><span class="nm" style="font-size:15px">${UQ_FL[g]}</span><span class="sub">${mn?'izaberi najmanje '+mn:'izaberi sve što jedeš'} · <b id="uqc_${g}" class="${c>=mn?'sub green':'sub amber'}">izabrano ${c}</b></span></div>${UQ_FOODS[g].map(([sub,items])=>`${sub?`<div class="uqs">${esc(sub)}</div>`:''}<div class="tags">${items.map(n=>`<label class="tag"><input type="checkbox" data-qf="${g}" value="${esc(n)}" ${(uq.a[g]||[]).includes(n)?'checked':''}><span>${esc(n)}</span></label>`).join('')}</div>`).join('')}<div class="f"><label for="uq_${g}_x" class="imp">Navedi još namirnica iz ove grupe koje jedeš, a nisu ponuđene</label><input id="uq_${g}_x" data-q="${g}_x" value="${esc(uq.a[g+'_x']||'')}" placeholder="upiši, odvoji zarezom"></div></div>`; }).join(''); }
function uqField(f){ let [k,l,ty,o,h]=f; const v=uq.a[k]; if(k==='zena'&&uqSex()==='m') return ''; l=uqT(l); h=h?uqT(h):h; o=Array.isArray(o)?o.map(uqT):(o?uqT(o):o);
  if(ty==='foods') return uqFoods();
  let inp;
  if(ty==='sel') inp=`<select id="uq_${k}" data-q="${k}"><option value="">Izaberi</option>${o.map(x=>`<option ${v===x?'selected':''}>${esc(x)}</option>`).join('')}</select>`;
  else if(ty==='multi') inp=`<div class="tags wide">${o.map(x=>`<label class="tag"><input type="checkbox" data-qm="${k}" value="${esc(x)}" ${(v||[]).includes(x)?'checked':''}><span>${esc(x)}</span></label>`).join('')}</div>`;
  else if(ty==='area') inp=`<textarea id="uq_${k}" data-q="${k}" placeholder="${esc(o||'')}">${esc(v||'')}</textarea>`;
  else inp=`<input id="uq_${k}" data-q="${k}" ${ty==='num'?'type="number" inputmode="decimal"':''} placeholder="${esc(o||'')}" value="${esc(v??'')}">`;
  return `<div class="f"><label ${ty==='multi'?'':`for="uq_${k}"`}>${esc(l)}</label>${inp}${h?`<div class="sub${k==='nevoli'?' imp':''}">${esc(h)}</div>`:''}</div>`; }
function vUpit(){ const k=uqK(), n=UQ_STEPS.length, s=UQ_STEPS[uq.step];
  let h=topBar(k?`Upitnik: ${esc(k.name)}`:'Upitnik, pregled',`<button data-nav="home">Početna</button><span>›</span><span>Upitnik</span>`,'');
  h+=`<div class="hint">Prototip. Ovako će upitnik videti klijent pri prvoj prijavi. Do tada ga trener može popuniti umesto klijenta, a odgovori se čuvaju u profilu.${k?'':' Otvoren je bez klijenta, pa se ništa ne čuva.'}</div>`;
  h+=`<div class="acts">${UQ_STEPS.map((x,i)=>`<button class="btn small ${i===uq.step?'':'ghost'}" data-uq="step" data-i="${i}">${i+1}. ${esc(x.t)}</button>`).join('')}</div>`;
  h+=`<div class="card" style="max-width:820px;gap:16px"><div class="nm">${uq.step+1}. ${esc(s.t)} <span class="sub">korak ${uq.step+1} od ${n}</span></div>${s.f.map(uqField).join('')}
    ${uq.step===n-1?`<div class="checks"><label><input type="checkbox" id="uqOk" ${uq.a.ok?'checked':''}>${uqT('{Saglasan|Saglasna}')} sam da se moji odgovori, uključujući podatke o zdravlju, koriste za izradu plana i čuvaju u mom profilu</label></div>`:''}
    <div class="foot">${uq.step>0?`<button class="btn ghost" data-uq="prev">Nazad</button>`:''}${k&&canWrite?`<button class="btn ghost" data-uq="save">Sačuvaj i izađi</button>`:''}${uq.step<n-1?`<button class="btn" data-uq="next">Dalje</button>`:(k&&canWrite?`<button class="btn" data-uq="done">Završi upitnik</button>`:'')}</div></div>`;
  return `<div class="cols"><div class="left">${h}</div></div>`; }
function uqFoodsOk(){ const bad=UQ_G.filter(g=>uqCount(g)<UQ_MIN[g]); if(!bad.length) return true; toast(`Izaberi još: ${bad.map(g=>UQ_FL[g].toLowerCase()+' ('+uqCount(g)+' od '+UQ_MIN[g]+')').join(', ')}`); return false; }
async function uqSave(done){ const k=uqK(); if(!k) return; const {id,...d}=k; const up={...uq.a,at:Date.now()}; if(done) up.done=true; const nd={...d,upit:up,updatedAt:Date.now()}; if(done) nd.upitAsk=false; await saveDoc('klijenti',id,nd,klijenti); }
function upitClick(t){ const a=t.dataset.uq, k=uqK(); const onFoods=UQ_STEPS[uq.step].f.some(f=>f[2]==='foods');
  if(a==='open') return uqOpen(t.dataset.id||null);
  if(a==='ask'||a==='askOff'){ const c=klijenti.find(x=>x.id===t.dataset.id); if(!c) return; const run=()=>guard(async()=>{ const {id,...d}=c; await saveDoc('klijenti',id,{...d,upitAsk:a==='ask',updatedAt:Date.now()},klijenti); render(); toast(a==='ask'?'Klijent će dobiti poziv za novi upitnik':'Otkazano'); }); return a==='ask'?confirmBox('Zatraži novi upitnik',`„${c.name}" će pri sledećem otvaranju aplikacije dobiti poziv da ponovo popuni upitnik, na primer kad se vraća na mentorstvo.`,'Zatraži novi upitnik',run):run(); }
  if(a==='step'){ uq.step=+t.dataset.i; render(); return window.scrollTo(0,0); }
  if(a==='prev'){ uq.step=Math.max(0,uq.step-1); render(); return window.scrollTo(0,0); }
  if(a==='next'){ if(k&&onFoods&&!uqFoodsOk()) return; uq.step=Math.min(UQ_STEPS.length-1,uq.step+1); render(); return window.scrollTo(0,0); }
  if(a==='save') return guard(async()=>{ await uqSave(false); toast('Sačuvano'); route={v:'home',list:null}; selId=k.id; render(); });
  if(a==='done'){ if(!uqFoodsOk()){ uq.step=UQ_STEPS.findIndex(s=>s.f.some(f=>f[2]==='foods')); return render(); } if(!uq.a.ok){ toast('Potrebna je saglasnost na dnu upitnika'); return; } return guard(async()=>{ await uqSave(true); toast('Upitnik je završen'); route={v:'home',list:null}; selId=k.id; render(); }); }
}
// kratak pregled u profilu i smernice za ishranu iz upitnika
function upitPanel(k){ const u=k.upit; const st=k.upitAsk?'Čeka se novi upitnik od klijenta':u?(u.done?'Popunjen':'Započet')+(u.at?', '+dmy(toStr(new Date(u.at))):''):'Nije popunjen';
  return `<h2>Upitnik</h2><div class="kv"><span>Stanje</span><span>${st}</span></div>${u&&u.cilj?`<div class="kv"><span>Cilj</span><span>${esc(u.cilj)}</span></div>`:''}${u&&u.budzet?`<div class="kv"><span>Budžet za hranu</span><span>${esc(u.budzet)}</span></div>`:''}${u&&u.vreme?`<div class="kv"><span>Vreme za pripremu</span><span>${esc(u.vreme)}</span></div>`:''}${u&&u.porod&&!/^Ne/.test(u.porod)?`<div class="kv"><span>Porodični ručak</span><span>${esc(u.porod)}</span></div>`:''}<div class="acts"><button class="btn ghost small" data-uq="open" data-id="${esc(k.id)}">${u?'Otvori upitnik':'Popuni upitnik'}</button>${u&&u.done&&canWrite&&!k.arch?`<button class="btn ghost small" data-uq="${k.upitAsk?'askOff':'ask'}" data-id="${esc(k.id)}">${k.upitAsk?'Otkaži novi upitnik':'Zatraži novi upitnik'}</button>`:''}</div>${k.upitAsk?`<div class="sub">Klijent će pri sledećem otvaranju aplikacije videti poziv da ponovo popuni upitnik. Stari odgovori ostaju upisani dok ne pošalje nove.</div>`:''}`; }
function upitSmernice(k){ const u=k&&k.upit; if(!u) return ''; const L=[]; const add=(l,v)=>{ if(Array.isArray(v)) v=v.join(', '); if(v&&String(v).trim()) L.push(`- ${l}: ${String(v).trim().replace(/\s+/g,' ')}`); };
  add('Zdravstveno stanje',[...(u.bolest||[]).filter(x=>!/^Ništa/.test(x)),u.bolest2].filter(Boolean)); const wx=g=>[...(u[g]||[]),u[g+'_x']].filter(Boolean); add('Jede od proteina',wx('prot')); add('Jede od ugljenih hidrata',wx('uh')); add('Jede od masti',wx('mast')); add('Voće koje jede',wx('voce')); add('Povrće koje jede',wx('povrce')); add('Izričito ne voli',u.nevoli); add('Smeta mu posle jela',u.smeta); add('Alergije i intolerancije',u.alerg); add('Omiljeni obroci',u.top5);
  add('Broj obroka',u.obroci); add('Doručak',u.dorucak&&u.dorucak!=='Svejedno'?(u.dorucak==='Slan'?'samo slan, ne jede sladak doručak':'voli sladak doručak'):''); add('Budžet za hranu',u.budzet); add('Vreme za pripremu dnevno',u.vreme); add('Nosi hranu na posao',u.nosi); add('Kuhinja',u.oprema); if(u.porod&&!/^Ne/.test(u.porod)) add('Porodični ručak',u.porod+(u.porodn?' ('+u.porodn+')':'')); add('Posti',u.post&&u.post!=='Ne'?u.post:''); add('Voli od slatkog i brze hrane (ubaci zamene sa istom ulogom)',u.junk);
  return L.length?'Iz upitnika u aplikaciji:\n'+L.join('\n'):''; }
document.addEventListener('input',e=>{ const t=e.target; if(t.dataset&&t.dataset.q&&route.v==='upitnik') uq.a[t.dataset.q]=t.value; });
document.addEventListener('change',e=>{ if(e.target.id==='uq_pol'&&route.v==='upitnik') render(); });
document.addEventListener('change',e=>{ const t=e.target; if(!t.dataset||route.v!=='upitnik') return;
  if(t.id==='uqOk'){ uq.a.ok=t.checked; return; }
  const g=t.dataset.qf||t.dataset.qm; if(!g) return; const arr=new Set(uq.a[g]||[]); if(t.checked) arr.add(t.value); else arr.delete(t.value); uq.a[g]=[...arr];
  if(t.dataset.qf){ const c=$('uqc_'+g); if(c){ c.textContent='izabrano '+uq.a[g].length; c.className=uq.a[g].length>=UQ_MIN[g]?'sub green':'sub amber'; } } });
