// Ishrana: preneto iz Evidencije. Sve je u jednoj funkciji da se imena ne sudare sa ostatkom panela.
(function(){
const fmt0=n=>Math.round(n||0).toLocaleString('sr-RS');
const MONTHS=['jan','feb','mar','apr','maj','jun','jul','avg','sep','okt','nov','dec'];
const splitList=s=>String(s||'').split(',').map(x=>x.trim()).filter(Boolean);
function openModal(id){ $(id).classList.add('open'); }
function closeModal(id){ $(id).classList.remove('open'); }
document.querySelectorAll('#ishWrap .modal-bg').forEach(m=>m.addEventListener('click',e=>{ if(e.target===m) closeModal(m.id); }));
function fillSelect(sel,opts,val){ sel.innerHTML=''; opts.forEach(o=>{ const e=document.createElement('option'); if(Array.isArray(o)){e.value=o[0];e.textContent=o[1];} else {e.value=o;e.textContent=o;} sel.appendChild(e); }); if(val!==undefined) sel.value=val; }
let view='ishrana'; const sub={ishrana:'novi'}; let downloads=null; let pclients=[], members=[], clients=[];
const pg={get trainers(){ return cfg.trainers; }}; function pgTrainerRemember(){}
function renderAll(){ try{ renderIshrana(); }catch(e){ console.error(e); } }
function setView(v,s){ if(s) sub.ishrana=s; document.querySelectorAll('#ishWrap > .view').forEach(e=>e.classList.toggle('on',e.id==='is-'+sub.ishrana||(['sabloni','brzi'].includes(sub.ishrana)&&e.id==='is-novi'))); ishModeApply(); uniBar(); renderAll(); }
// ================= generic form =================
let formCtx=null;
function openForm(cfg){
  formCtx=cfg; $('mFormTitle').textContent=cfg.title; $('mFormSave').textContent=cfg.saveLabel||'Sačuvaj'; $('mFormSave').classList.toggle('danger',!!cfg.danger); const body=$('mFormBody'); body.innerHTML='';
  let grid=null;
  cfg.fields.forEach(f=>{
    const wrap=document.createElement('div');
    if(f.half){ if(!grid){ grid=document.createElement('div'); grid.className='grid2'; body.appendChild(grid);} grid.appendChild(wrap);} else { grid=null; body.appendChild(wrap); }
    const v=cfg.data?.[f.key];
    if(f.type==='custom'){ wrap.innerHTML=f.html; return; }
    wrap.innerHTML=`<label>${esc(f.label)}</label>`;
    let el;
    if(f.type==='select'){ el=document.createElement('select'); (f.options||[]).forEach(o=>{ const e=document.createElement('option'); if(Array.isArray(o)){e.value=o[0];e.textContent=o[1];} else {e.value=o;e.textContent=o;} el.appendChild(e); }); if(v!==undefined && v!=='' && ![...el.options].some(o=>o.value===v)){ const e=document.createElement('option'); e.value=v; e.textContent=v; el.appendChild(e);} el.value=v??(f.default??''); }
    else if(f.type==='textarea'){ el=document.createElement('textarea'); el.rows=2; el.value=v??''; }
    else { el=document.createElement('input'); el.type=f.type||'text'; if(f.type==='number') el.inputMode='decimal'; el.value=v??(f.default??''); if(f.placeholder) el.placeholder=f.placeholder; }
    el.id='ff_'+f.key; wrap.appendChild(el);
    if(f.hint){ const h=document.createElement('div'); h.className='hint'; h.textContent=f.hint; wrap.appendChild(h); }
  });
  $('mFormDel').style.display=cfg.onDelete?'':'none'; $('mFormDel').dataset.confirm='0'; $('mFormDel').textContent='Obriši';
  $('mFormSave').disabled=!canWrite; $('mFormDel').disabled=!canWrite;
  if(cfg.after) cfg.after();
  openModal('mForm'); setTimeout(()=>{ const first=body.querySelector('input,select'); if(first) first.focus(); },50);
}
function readForm(){ const o={}; formCtx.fields.forEach(f=>{ if(f.type==='custom') return; const el=$('ff_'+f.key); if(!el) return; o[f.key]= f.type==='number'? (el.value===''?0:+el.value) : el.value.trim(); }); return o; }
$('mFormCancel').onclick=()=>closeModal('mForm');
$('mFormSave').onclick=async()=>{ const d=readForm(); const err=formCtx.validate?formCtx.validate(d):null; if(err){ toast(err); return; } $('mFormSave').disabled=true; try{ await formCtx.onSave(d); closeModal('mForm'); }catch(e){ toast('Greška: '+(e.message||e.code||'')); console.error(e);} $('mFormSave').disabled=false; };
// ================= ISHRANA =================
let FOODS=null, FMAP={}, RECIPES=[], QRESP=null, mealplans=[], foodsx=[], recipesx=[], ishLoading=null, sampleFn=null;
let ishRecN=60; let draft=null, ishCtl=null, ishBusy=false, ishFoodPage=1;
const SLOTS=[['d','Doručak'],['u1','Užina'],['r','Ručak'],['u2','Užina 2'],['r2','Obrok 3'],['v','Večera'],['v2','Obrok 5'],['u3','Užina pre spavanja']];
const SLOT_BASE=Object.fromEntries(SLOTS), SLOT_NUM={d:'Obrok 1',r:'Obrok 2',r2:'Obrok 3',v:'Obrok 4',v2:'Obrok 5'};
let SLOT_MANY=false, SLOT_ONE=false;
const SLOT_L=new Proxy(SLOT_BASE,{get:(t,k)=>SLOT_MANY&&SLOT_NUM[k]?SLOT_NUM[k]:(SLOT_ONE&&(k==='u1'||k==='u2'||k==='u3')?'Užina':t[k])});
function slotCtx(x){ try{ let a=null; if(Array.isArray(x)) a=x; else if(x&&Array.isArray(x.meals)) a=x.meals.map(m=>m.slot); else if(x&&x.params&&Array.isArray(x.params.slots)&&x.params.slots.length) a=x.params.slots; else if(x&&Array.isArray(x.days)&&x.days.length&&x.days[0]&&x.days[0].meals) a=x.days.flatMap(d=>(d.meals||[]).map(m=>m.slot)); else if(x&&Array.isArray(x.slots)) a=x.slots; SLOT_MANY=!!(a&&a.includes('r2')); SLOT_ONE=!!(a&&new Set(a.filter(x=>String(x)[0]==='u')).size===1); }catch(e){ SLOT_MANY=false; SLOT_ONE=false; } }
const MAIN_SLOTS=['d','r','r2','v','v2'];
const prL=k=>k==='r2'?'Drugi ručak (glavni obrok, jelo kao za ručak)':k==='v2'?'Druga večera (glavni obrok, jelo kao za večeru)':SLOT_BASE[k];
const rk=sl=>{ sl=String(sl||''); return sl[0]==='u'?'u':sl[0]||''; };
const SL_MAIN={2:['d','v'],3:['d','r','v'],4:['d','r','r2','v'],5:['d','r','r2','v','v2']}, SL_SN={0:[],1:['u2'],2:['u1','u2'],3:['u1','u2','u3']};
const DIETS=[['mrsno','Mrsno'],['posno_riba','Posno sa ribom'],['posno_ulje','Posno na ulju'],['posno_voda','Posno na vodi'],['vege','Vegetarijansko (bez mesa i ribe)']];
const DIET_L=Object.fromEntries(DIETS);
const dietOfDay=(P,i)=>P.diet==='mix'?((P.dayDiets||[])[i]||'mrsno'):(P.diet||'mrsno');
function dietSummary(P,n){ if(P.diet!=='mix') return DIET_L[P.diet]||''; const c={}; for(let i=0;i<n;i++){ const d=dietOfDay(P,i); c[d]=(c[d]||0)+1; } return Object.entries(c).map(([d,k])=>`${k}× ${DIET_L[d]}`).join(', '); }
let ishDayDietSel=[];
function ishRenderDayDiets(){ const box=$('ishDayDiets'); const mix=$('ishDiet').value==='mix'; box.style.display=mix?'':'none'; if(!mix) return; const n=Math.max(1,Math.min(14,mixGen()||5)); for(let i=0;i<n;i++) if(!ishDayDietSel[i]) ishDayDietSel[i]=i<Math.ceil(n/2)?'mrsno':'posno_ulje'; box.innerHTML=Array.from({length:n},(_,i)=>`<div><label>Dan ${i+1}</label><select data-dd="${i}">${DIETS.map(([k,l])=>`<option value="${k}" ${ishDayDietSel[i]===k?'selected':''}>${l.replace(' (bez mesa i ribe)','')}</option>`).join('')}</select></div>`).join(''); }
const CATS=['meso','riba','jaja','mlecni','proteinski proizvodi','suplementi','zitarice','hleb','mahunarke','povrce','voce','orasasti','masti','ostalo','slatkisi','napici'];
const TOL={k:50,p:10,c:10,f:10};
const r0=n=>Math.round(n||0);
const normS=s=>String(s||'').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g,'').replace(/đ/g,'dj').replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();

async function ishLoad(){
  if(ishLoading) return ishLoading;
  ishLoading=(async()=>{
    try{ const [f,r]=await Promise.all([fetch('foods.json').then(x=>x.json()),fetch('recipes.json').then(x=>x.json())]); FOODS=f; RECIPES=r; rebuildFoods(); }catch(e){ console.error(e); toast('Baza namirnica nije učitana'); }
    renderAll();
    QRESP=[]; // stari Google upitnici se u novoj aplikaciji više ne koriste (Milan, 21.12.), podaci idu samo iz upitnika u aplikaciji
    ishFillQ(); renderAll();
  })();
  return ishLoading;
}
function rebuildFoods(){ FMAP={}; (FOODS||[]).forEach(x=>FMAP[x.id]={...x}); foodsx.forEach(x=>{ const id=x.id; if(x.deleted){ if(FMAP[id]){ FMAP[id].use=0; FMAP[id].cr=0; } return; } FMAP[id]={...(FMAP[id]||{}),...x,id}; }); try{ Object.values(FMAP).forEach(f=>{ if(f&&!f.pk&&!f.pc&&!f.po&&f.cat==='zitarice'&&/rice cake|galet/.test(normS(f.gn||f.n||''))) f.pk={s:[9],n:'galeta',h:0,m:8,g:1,x:1}; }); }catch(e){} }
const fd=id=>FMAP[id];
function dispName(f){ return String(f?.gn||f?.n||'?').replace(/,\s*(sirov[aoi]?|suv[aoi]?|nekuvan[aoi]?|svež[aoi]?)\s*$/i,'').replace(/\s*\((sirovo|suvo|prah)\)\s*$/i,m=>/prah/.test(m)?m:''); }
function isAnimal(x){ const n=normS(x.n), c=x.cat;
  if(c==='meso'||c==='jaja') return true;
  if(c==='mlecni') return !/soj|bilj|ovsen|bademov|kokosov|pirinc|tofu|vegan/.test(n);
  if(c==='proteinski proizvodi') return !/vegan|bilj|soj|tofu|seitan|grasak/.test(n);
  if(c==='suplementi') return /whey|milk|kazein|casein|surutk/.test(n) || (!/vegan|bilj|soj|plant|grask/.test(n) && /protein/.test(n));
  if(c==='masti') return /maslac|puter od|ghee|mast|pavlak|slanin|majonez/.test(n) && !/kikiriki|badem|susam|kakao|bilj|soj|posn|kokos/.test(n);
  if(c==='hleb'||c==='zitarice') return (/jaj|mlecn|sir|plazma|keks/.test(n) && !/sirk|posn/.test(n));
  return false; }
function dietOk(x,d){ if(!x) return false; if(d==='mrsno') return true; const c=x.cat;
  if(d==='vege') return c!=='meso'&&c!=='riba';
  if(c==='riba') return d==='posno_riba';
  if(isAnimal(x)) return false;
  if(d==='posno_voda'&&(c==='masti'||/ulje/.test(normS(x.n)))) return false;
  return true; }
// ---- Hashimoto i gluten ----
const HASHI_RX=/hashi|ha[sš]i?moto|hasimot|tiroiditis|thyroiditis/i;
const GLUTEN_BAD_RX=/celijak|celiak|bez glutena|ne podnosi gluten|intoleranc\w* na gluten|osetljiv\w* na gluten|gluten intoler/i;
const BRAZIL_ID='c77';
const G_FREE=/bez glutena|bezglutensk|gluten.?free|schar|kvasac/; const G_GRAIN=/pirin|kukuruz|heljd|proso|kinoa|quinoa|rice|corn|amarant|kokos|tapiok|krompir|batat|leblebij|sociv|linsen|kichererbsen/;
const G_HARD=/hleb|ciabatt|pecivo|kifl|zemick|\bbun|tost|toast|psen|spelt|\braz|rye|jecam|bulgur|kuskus|seitan|plazma|keks|biscott|grisin|dvopek|wasa|mlinc|\bkore|listovi za pit|tortil|wrap|spatzle|njok|gnocchi|vitte|pohovan|panko|prezl|kruh|dinkel|\bpita\b|bread|brot|paratha|cracker|knacke|flat ?b\w{0,3}d/;
const G_AMB=/brasn|testenin|makaron|spaget|penne|fusilli|griz|rezanc|pancake|musli|muesli|kornfleks|zito|ovsen|oat|porridge|boom box|pahuljic/;
function hasGluten(f){ if(!f) return false; const n=normS(f.gn||f.n); if(G_FREE.test(n)) return false; return G_HARD.test(n)||(G_AMB.test(n)&&!G_GRAIN.test(n)); }
const CRUC_RX=/kupus|brokol|karfiol|kelj|prokelj|rukol|rotkv|\brepa|kale|bok choy|potocark/;
function isCruc(f){ return !!f&&f.cat==='povrce'&&CRUC_RX.test(normS(f.gn||f.n)); }
const MALE_A=/^(nikola|luka|sasa|sava|ilija|andrija|jovica|mica|mića|pera|djura|đura|toma|vanja|mihajlo|aca|raca|steva|cvija|kosta|vuka|bora|mija|mrdja|gaga|zika|baja|maca|joca|dača|daca|duca|bogdana?)$/;
function guessSex(name){ const fn=normS(String(name||'').trim().split(/\s+/)[0]||''); if(!fn) return ''; if(/a$/.test(fn)&&!MALE_A.test(fn)) return 'z'; if(/(e|i)$/.test(fn)&&/^(ivone|irene|nives|ines|ruth|ivet|zoe|noemi|naomi|nadi|mimi|beti|keti|meri|sofi|eli)$/.test(fn)) return 'z'; return 'm'; }
function ishSetSex(v,how){ $('ishSex').value=v||''; if(v) $('tdSex').value=v; $('ishSexHint').textContent=how||''; }
function ishHashiHint(){ const el=$('ishHashiHint'); if(!el) return; const on=$('ishHashi').value==='1'; el.style.display=on?'':'none'; if(on) el.textContent='Hashimoto: aplikacija sama dodaje 1 brazilski orah (5 g) u doručak svakog dana, ograničava kupusnjače i soju, i pravi plan u antiinflamatornom duhu (riba, maslinovo ulje, bobičasto voće, manje suhomesnatog i šećera). Gluten biraš posebno.'; }
function ishDetectHashi(){ const q=curQ(); const txt=[q?.bolest,q?.alerg,q?.ishrana,$('ishNote').value].filter(Boolean).join(' ');
  if(HASHI_RX.test(txt)&&$('ishHashi').value!=='1'&&$('ishHashi').dataset.man!=='1'){ $('ishHashi').value='1'; if($('ishGluten').value==='norm'&&$('ishGluten').dataset.man!=='1') $('ishGluten').value='manje'; toast('Prepoznat Hashimoto: uključena pravila za štitnu žlezdu'); }
  if(GLUTEN_BAD_RX.test(txt)&&$('ishGluten').dataset.man!=='1') $('ishGluten').value='bez';
  if(ANEM_RX.test(txt+' '+(q?.supl||''))&&$('ishAnem').value!=='1'&&$('ishAnem').dataset.man!=='1'){ $('ishAnem').value='1'; toast('Prepoznata anemija: uključena pravila za gvožđe'); }
  if($('ishIR')&&IR_RX.test(txt)&&$('ishIR').value!=='1'&&$('ishIR').dataset.man!=='1'){ $('ishIR').value='1'; toast('Prepoznata insulinska rezistencija: uključena pravila'); }
  ishHashiHint(); ishAnemHint(); try{ zdrRender(); irMacHint(); }catch(e){} }
const ANEM_RX=/anemi|malokrv|sideropen|manjak gvo[zž]|nedostatak gvo[zž]|niz[ae]k\w* (nivo )?(gvo[zž]|feritin|hemoglobin)|nisko gvo[zž]|slab\w* krvn\w* slik|feritin\w* (niz|nis|slab|los)/i;
const VITC_RX=/paprik|paradajz|limun|kivi|narandz|pomorandz|mandarin|grejp|jagod|malin|ribizl|borovnic|kupin|visnj|brokol|karfiol|kupus|kelj|persun|krompir|batat|ananas|mango|lubenic|dinj|povrce po izboru|vitaminska|ajvar/;
const isLiver=f=>!!f&&/dziger|jetr/.test(normS(f.gn||f.n))&&!/pastet/.test(normS(f.gn||f.n));
const isRedMeat=f=>!!f&&f.cat==='meso'&&/june|gove|tele|svinj|jagnj|biftek|ramstek|dziger|jetr|srce|divljac/.test(normS(f.gn||f.n))&&!/sunk|slanin|kobas|pecenic|prsut|salam|virsl|pastet/.test(normS(f.gn||f.n));
const isHeme=f=>!!f&&(f.cat==='meso'||f.cat==='riba');
function ironMeal(m){ const fs=m.items.map(it=>fd(it.id)).filter(Boolean); return fs.some(f=>isRedMeat(f)||f.cat==='mahunarke'||/spanac|blitv/.test(normS(f.n))); }
function ishAnemHint(){ const el=$('ishAnemHint'); if(!el) return; const on=$('ishAnem').value==='1'; el.style.display=on?'':'none'; if(on) el.textContent='Anemija: plan dobija crveno meso 3 do 4 puta, džigericu jednom (može da se isključi u smernicama), izvor vitamina C uz svaki obrok sa gvožđem i mlečne proizvode odvojeno od tih obroka. Suplemente gvožđa određuje lekar.'; }
const NOLIVER_RX=/bez d[zž]igeric|ne (jede|voli|zeli|želi) d[zž]igeric|d[zž]igeric\w* (ne|nikako)|trudn/i;
const IRONVEG_RX=/spanac|blitv|rukol|brokol|cvekl|kelj|matovilac|persun/;
const VITC2_RX=/kivi|narandz|pomorandz|mandarin|limun|grejp|jagod|paprik|brokol|kupus|karfiol/;
function anemLayout(P){ const n=+P.days||5; const veg=P.diet==='vege'; const noLiver=veg||NOLIVER_RX.test(P.note||''); const mr=i=>dietOfDay(P,i)==='mrsno'; const idx=[...Array(n).keys()].filter(mr);
  const liver=noLiver||!idx.length?-1:idx[Math.min(idx.length-1,idx.length>=3?2:idx.length-1)]; const rest=idx.filter(i=>i!==liver); const nRed=Math.min(rest.length,Math.max(1,Math.round(n*0.6))); const red=rest.slice(0,nRed); return {liver,red,noLiver}; }
function anemDays(P,idxs){ if(!P.anem) return ''; const L=anemLayout(P); const w=P.sex!=='m'; const pm=w?'120 do 150':'150 do 200';
  return `\nANEMIJA, OBAVEZAN RASPORED (ovo je glavni zahtev plana, važnije od raznovrsnosti i ostalih pravila o ponavljanju, ali NIJE važnije od obroka koje je trener tačno zadao u smernicama ili u zahtevu: zadati obroci ostaju tačno kakvi jesu, a raspored primeni samo na obroke koje trener nije zadao):\n`+idxs.map(i=>{ const mrs=dietOfDay(P,i)==='mrsno'; let t=`- Dan ${i+1}: `;
    if(!mrs) t+='posni dan, gvožđe iz mahunarki (sočivo, pasulj, leblebija), ribe ako je dozvoljena, spanaća i semenki bundeve';
    else if(i===L.liver) t+=`DŽIGERICA (juneća ili pileća) ${w?'120 do 150':'150'} g za ručak ili večeru, sa lukom, uz papriku ili paradajz`;
    else if(L.red.includes(i)) t+=`CRVENO MESO (junetina, juneće mleveno, teletina ili svinjski file) ${pm} g u ručku ili večeri`;
    else t+='riba ili živinsko meso u ručku i večeri';
    return t+'; uz to tog dana obavezno bar 1 zeleno ili tamno povrće (spanać, blitva, rukola, brokoli, cvekla, zelena salata) i bar 1 jak izvor vitamina C (kivi, narandža, mandarina, sveža paprika, kupus salata, limun preko mesa ili salate)'; }).join('\n')+`\nU celom planu koristi spanać, rukolu, cveklu, brokoli i zelenu salatu u više dana, a limun pomeni u pripremi uz meso, ribu i salatu.${L.noLiver?' Džigericu NE stavljaj.':''}\n`; }
function anemRules(P){ if(!P.anem) return ''; const veg=P.diet==='vege'||String(P.diet).startsWith('posno'); return `
- ANEMIJA (klijent ima anemiju ili nisko gvožđe; cilj je više gvožđa koje se dobro apsorbuje):
  • Hem gvožđe svaki dan: meso ili riba u bar 1 glavnom obroku, a najbolje u ručku i večeri.${veg?' U posnim i danima bez mesa gvožđe ide iz mahunarki, ribe (ako je dozvoljena), semenki bundeve, spanaća i ovsenih, uvek uz vitamin C.':` Crveno meso i džigerica idu tačno po rasporedu ANEMIJA, OBAVEZAN RASPORED sa početka. Porcija crvenog mesa nije manja od ${P.sex==='m'?150:120} g.`}
  • Vitamin C u SVAKOM obroku koji ima meso, ribu, mahunarke, jaja ili žitarice: sveža paprika, paradajz, kupus salata, brokoli, limun preko salate ili mesa, ili voće (kivi, narandža, mandarina, jagode, maline). Bar 1 takva namirnica po obroku, ne samo zelena salata.
  • Biljni izvori gvožđa dodatno, nekoliko puta u planu: sočivo, pasulj, leblebija, spanać, semenke bundeve, ovsene pahuljice. Najbolje u obroku gde ima i mesa ili ribe i vitamina C.
  • Mlečni proizvodi (jogurt, skyr, mleko, sir, puding) NE idu u obrok sa crvenim mesom, džigericom ili mahunarkama, jer kalcijum u istom obroku smanjuje apsorpciju gvožđa. Stavi ih u doručak ili užinu. Malo sira (do 30 g) je u redu.
  • Kakao i crna čokolada ne idu u obrok sa crvenim mesom ili mahunarkama (polifenoli). U kaši ili užini mogu.
  • U pripremi ne pominji kafu ni čaj uz obrok. Ako pominješ piće, neka bude voda ili voda sa limunom.
  • Ne preporučuj suplemente gvožđa, to određuje lekar.`; }
function addBrazil(day,P){ if(!P?.hashi||!fd(BRAZIL_ID)||!day?.meals?.length) return day; let found=false;
  day.meals.forEach(m=>m.items.forEach(it=>{ if(it.id===BRAZIL_ID){ if(found){ it._del=1; } else { found=true; it.g=5; it.lock=1; } } })); day.meals.forEach(m=>{ m.items=m.items.filter(it=>!it._del); });
  if(!found){ const m=day.meals.find(x=>x.slot==='d')||day.meals[0]; m.items.push({id:BRAZIL_ID,g:5,lock:1}); } return day; }
const IR_RX=/insulinsk\w*\s+rezisten|inzulinsk\w*\s+rezisten|predijabet|hiperinsulin/i;
const IR_BAD=/\bsok\b|nektar|gazirani|koka kola|ledeni caj|energetsk|cedevita|\bbeli hleb|hleb \(?beli|hleb beli|beli tost|tost hleb beli|kajzeric|lepinj|somun|\bkifl|pogacic|kroasan|kornfleks|corn ?flakes|\bgriz\b|psenicni griz|pirincani griz|^med$|\bmed\b|dzem|pekmez|marmelad|\bsecer\b|sirup|plazma|\bkeks/;
function irBad(f){ if(!f) return false; const n=normS(f.gn||f.n); if(/paradajz sok|sok od paradajz|limunov sok|bez dodatog secera|bez kalorija|zero/.test(n)) return false; return f.cat==='slatkisi'||IR_BAD.test(n)||irButter(f); }
function irDark(f){ if(!f) return false; const n=normS(f.gn||f.n); return /crna cokolad|dark choc|edelbitter|extra dark/.test(n)&&!/mlecn|bela/.test(n); }
function irButter(f){ if(!f) return false; const n=normS(f.gn||f.n); return /^maslac\b|\bghee\b/.test(n); }
const SF_CAT={mlecni:0.63,meso:0.36,riba:0.22,orasasti:0.11,masti:0.15,jaja:0.31,slatkisi:0.5,zitarice:0.2,hleb:0.2,mahunarke:0.16,povrce:0.14,voce:0.2,'proteinski proizvodi':0.45,suplementi:0.5,napici:0.6,ostalo:0.3};
function satOf(it){ const f=fd(it.id); if(!f) return 0; const m=f.po?(it.pc||0):(it.g||0)/100; const s=(f.sf!=null)?f.sf:(f.f||0)*(SF_CAT[f.cat]||0.3); return s*m; }
function fatSplit(day){ let s=0,ft=0,k=0; const by={}; day.meals.forEach(m=>m.items.forEach(it=>{ const f=fd(it.id); if(!f) return; const mc=itemMac(it), v=satOf(it); s+=v; ft+=mc.f||0; k+=mc.k||0; if(v>=1){ const nm=(f.gn||f.n).replace(/\s*[,(].*$/,''); by[nm]=(by[nm]||0)+v; } })); const top=Object.entries(by).sort((a,b)=>b[1]-a[1]).slice(0,3).map(x=>x[0].toLowerCase()); return {s,f:ft,k,pct:k>0?s*9/k*100:0,top}; }
function satGoal(P){ return P&&P.kcal?Math.round(P.kcal*0.10/9):0; }
function irRules(P){ if(!P||!P.ir) return ''; return `
- INSULINSKA REZISTENCIJA (pravila za ovog klijenta):
  • Svaki obrok ima izvor proteina (glavni obroci bar 25 g) i izvor vlakana (povrće, mahunarke, ovsene, integralne žitarice, semenke, voće sa korom).
  • Ugljeni hidrati samo iz čvrstih, sporijih izvora: ovsene pahuljice, ječam, heljda, integralni pirinač, kinoa, mahunarke, krompir ili batat, ražani ili integralni hleb. NE koristi: sokove i zaslađena pića, beli hleb i belo pecivo, kornfleks, griz, med, džem, šećer, slatkiše.
  • Ugljeni hidrati nikad sami: uvek u istom obroku sa proteinom i malo masti. Rasporedi ih kroz dan, bez jednog velikog obroka punog skroba.
  • Doručak slan ili proteinski (jaja, sir, skyr, ovsene sa proteinom i orašastim), nikad sladak sam za sebe.
  • Voće ceo komad, uz protein ili orašaste plodove, ne samo i ne kao sok.
  • Uz ručak i večeru uvek salata ili povrće.
  • Ishrana je više low carb: masti su visoke, a ugljeni hidrati umereni, porcije skroba drži manjim.
  • NEZASIĆENE MASTI MORAJU DA DOMINIRAJU: glavni izvori masti su maslinovo ulje, orašasti plodovi i semenke, avokado, masline i masna riba (losos, skuša, sardina, pastrmka). MASLAC NE KORISTI UOPŠTE (nema ga u listi namirnica; ako ga naš recept traži, stavi maslinovo ulje umesto njega). Ostale zasićene masti drži na minimumu: pavlaka, kajmak, slanina, masni sirevi, kokosovo ulje, masno crveno meso i suhomesnato najviše JEDAN takav izvor dnevno i u maloj količini. Kad treba podići masti, dodaj orašaste, semenke, avokado ili maslinovo ulje, a ne sir ili pavlaku.
  • CILJ ZA ZASIĆENE MASTI: najviše 10 % dnevnih kalorija${satGoal(P)?`, za ovaj plan to je do ${satGoal(P)} g dnevno`:''}. U listi NAMIRNICE masnije namirnice imaju oznaku zas=, to su grami zasićenih masti na 100 g (kod namirnica po komadu, po komadu). Uz recepte piše koliko zasićenih masti ima jedna porcija. Saberi ih za ceo dan i ostani ispod cilja. Jaja, sir i meso su dozvoljeni, ali ako dan već ima sir i jaja, ostatak masti uzmi iz ulja, orašastih, semenki, avokada ili ribe.
  • Kao dodatak: jabukovo sirće u salati i cimet u kašama (ne pišu se kao namirnice, pomeni u pripremi).`; }
function zdrRender(){ const el=$('ishZdr'); if(!el) return; const L=[['ishHashi','Hashimoto'],['ishAnem','Anemija'],['ishIR','Insulinska rezistencija']]; el.innerHTML=L.map(([id,l])=>`<span class="chip tg ${$(id)&&$(id).value==='1'?'on':''}" data-zdr="${id}" role="button" tabindex="0">${l}</span>`).join(''); }
function hashiRules(P){ if(!P.hashi) return ''; return `
- HASHIMOTO (klijent ima Hashimoto tireoiditis):
  • Brazilski orah 5 g (1 orah, zbog selena) aplikacija SAMA dodaje u doručak svakog dana. Ti ga NE dodaj i ne računaj na njega. Ostale orašaste plodove smeš normalno.
  • Plan pravi u antiinflamatornom duhu, bez preterivanja: masna riba (skuša, sardina, pastrmka, a losos po budžetu) 2 do 3 puta u planu od 5 dana; maslinovo ulje kao glavna masnoća (u okviru pravila za ulje); svaki dan povrće raznih boja i bar 1 porcija voća, sa prednošću bobičastom voću (borovnice, maline, jagode, višnje); izvori selena i cinka (jaja, riba, ćuretina, junetina, mahunarke, semenke bundeve); lan ili chia povremeno 5 do 10 g; začini kurkuma, đumbir i beli luk su slobodni i dobrodošli u pripremi.
  • Manje: suhomesnato najviše 2 puta u planu, bez dodatog šećera i slatkiša (osim ako ih smernice traže), manje prženog i belog brašna.
  • Kupusnjače (kupus, brokoli, karfiol, kelj, prokelj, rukola, rotkvice) smeju, ali umereno: najviše 1 obrok dnevno sa njima, prednost kuvanim, na pari ili pečenim. Sirove (salata od kupusa, rukola) samo male porcije, do oko 100 g. Ukupno do oko 200 g dnevno.
  • Soja i tofu najviše 1 obrok dnevno i ne svaki dan. Bez algi i morskih trava.`; }
function glutenRule(P){ const g=P.gluten||'norm'; if(g==='bez') return '\n- BEZ GLUTENA: ne koristi pšenicu, raž, ječam, speltu, ovsene pahuljice (osim ako piše "bez glutena"), hleb, testeninu, tortilje, kuskus, bulgur, keks, pohovano. Ugljeni hidrati iz pirinča, krompira, batata, heljde, prosa, kinoe, kukuruza, palente, pirinčanih i kukuruznih galeta, voća i mahunarki. ZA DORUČAK uz jaja NE stavljaj krompir ni batat: uz jaja idu hleb bez glutena, pirinčane ili kukuruzne galete ili palenta. Krompir i batat su prilozi za ručak i večeru.'; if(g==='manje') return '\n- GLUTEN SMANJEN: namirnice sa glutenom (hleb, testenina, tortilja, kuskus, bulgur, ovsene, keks) najviše u 1 obroku dnevno. Ostale obroke pravi sa pirinčem, krompirom, batatom, heljdom, prosom, kinoom, kukuruzom, palentom ili galetama od pirinča i kukuruza. ZA DORUČAK uz jaja NE stavljaj krompir ni batat: uz jaja idu hleb bez glutena, pirinčane ili kukuruzne galete ili palenta. Krompir i batat su prilozi za ručak i večeru.'; return ''; }
function foodsFor(diet,all){ return Object.values(FMAP).filter(x=>x.use&&(all||x.cr)&&dietOk(x,diet)); }

// ---- pravila kombinovanja i raznovrsnosti ----
const EXP_RX=/losos|brancin|orad|gambor|škamp|skamp|lign|hobotnic|biftek|ramstek|juneći file|junetina file|pršut|prsut|bresaol|pistać|pistac|makadam|indijsk|avokad|dimljeni losos|tuna stek/i;
const isExp=f=>f&&EXP_RX.test(f.gn||f.n);
function fam(f){ if(!f) return ''; const n=normS(f.gn||f.n);
  const M=[['tofu',/tofu/],['jogurt',/jogurt|kiselo mleko|skyr|kefir|sojin jogurt/],['sir',/posni sir|mladi sir|cottage|zrnast|sirni namaz|krem sir|quark|feta|mocarel|mozzarel|kackavalj|gauda|cedar|parmezan|sir\b/],['losos',/losos/],['tunjevina',/tun/],['jaja',/jaj|belan/],['whey',/whey|protein .*prah|biljni protein/],['piletina',/pilec|piletin|pileci/],['curetina',/curec|curetin/],['junetina',/junec|junetin|govedj/],['svinjetina',/svinj/],['ovsene',/ovsen/],['avokado',/avokad/],['banana',/banan/],['kikiriki puter',/kikiriki puter|kikiriki maslac/],['tofu',/tofu/],['pirinac',/pirinac/],['testenina',/testenin|makaron|spaget|taljatel/],['krompir',/krompir|batat/],['hleb',/hleb|tost|lepinj|kajzer|tortilj|wasa|galet|dvopek/]];
  for(const [k,rx] of M) if(rx.test(n)) return k; return dispName(f).toLowerCase(); }
function starchGroup(f){ if(!f) return ''; const n=normS(f.gn||f.n);
  if(f.cat==='hleb'||/hleb|tost|lepinj|kajzer|tortilj|wasa|galet|dvopek|pecivo/.test(n)) return 'hleb';
  if(/krompir|batat|njok|pire/.test(n)) return 'krompir';
  if(/pirinac|testenin|makaron|spaget|taljatel|kus kus|kuskus|kinoa|heljd|bulgur|proso|palent|griz|risoni|rezanc/.test(n)) return 'zitarica';
  return ''; }
const BAKED_DISH=/musak|zapec|gratin|gibanic|tepsij|rolat|pohov|cufte|pljeskav|lazanj|punjen|sarm|burek/;
const DOUGH_RX=/palacink|pancake|proja|projic|mafin|muffin|mug|kolac|brownie|cookie|vafl|pogac|hlepcic|keks|ustipc/;
const CURED_RX=/salam|sunk|pecenic|prsut|kulen|slanin|mortadel|bresaol|kobasic|virsl|hrenov|cajn|budjol|sudzuk|u omotu|dimlj|suva |suvi |suvo |prsa|grudi|narezak|pancet|smoked|pastet/;
function isCured0(f){ if(!f||f.cat!=='meso') return false; const n=normS(f.gn||f.n); return CURED_RX.test(n+' ')&&!/sirov|belo meso|mleven|batak|karabatak/.test(n)&&!(/file/.test(n)&&!/dimlj/.test(n)); }
function isFreshMeat(f){ return !!f&&f.cat==='meso'&&!isCured(f); }
function isEggWhite(f){ return !!f&&/belan/.test(normS(f.gn||f.n)); }
function isWholeEgg(f){ return !!f&&fam(f)==='jaja'&&!isEggWhite(f); }
function isDough(f){ if(!f) return false; const n=normS(f.gn||f.n); return fam(f)==='jaja'||fam(f)==='whey'||f.cat==='zitarice'||/brasn|smesa|griz|palent|prasak za pecivo|mleko|jogurt|kefir|kisela voda/.test(n); }
function isFamTitle(t){ return /porodicni rucak\s*$/.test(normS(t||'')); }
function doughLocked(m,it){ if(!m) return false; if(isFamTitle(m.title)){ const f=fd(it.id); return !!f&&!FAM_SOLO.test(dispName(f)); } return DOUGH_RX.test(normS(m.title||''))&&isDough(fd(it.id)); }
const SWEET_T=/ovsena kas|kasa|griz|puding|musli|granol|kornfleks|smuti|smoothie|mafin|mug|kolac|brownie|cokolad|vafl|chia|overnight/, SWEET_F=/dzem|marmelad|\bmed\b|cokolad|kakao|puding|griz|kornfleks|musli|granol|nutel|sirup|keks|plazma/;
function isSweetMeal(m){ const fs=(m.items||[]).map(it=>({it,f:fd(it.id)})).filter(x=>x.f); const t=normS(m.title||''), dough=DOUGH_RX.test(t), nn=f=>normS(f.gn||f.n);
  const sav=fs.some(({it,f})=>f.cat==='meso'||f.cat==='riba'||(f.cat==='povrce'&&(+it.g||0)>=50)||(!dough&&fam(f)==='jaja')||/feta|kackavalj|gauda|trapist|edamer|mocarel|mozzarel|ajvar|kajmak|senf|maslin|avokad/.test(nn(f)));
  if(sav) return false; return SWEET_T.test(t)||fs.some(({f})=>(f.cat==='voce'&&!/avokad|maslin|limun|paradajz/.test(nn(f)))||f.cat==='slatkisi'||fam(f)==='whey'||SWEET_F.test(nn(f))); }
function bfRule(P){ return P&&P.bf==='slan'?'\n- DORUČAK SAMO SLAN: klijent ne jede sladak doručak. Doručak nikad ovsena kaša, griz, kornfleks, musli, puding, palačinke sa slatkim filom, whey sa voćem, džem ni med. Doručak su jaja, sir, suhomesnato, tunjevina, hleb ili tost, povrće, slane palačinke ili proja. Užine smeju da budu slatke.':P&&P.bf==='sladak'?'\n- Klijent voli sladak doručak: većina doručaka neka bude slatka (ovsena kaša, palačinke, griz, skyr sa voćem).':''; }
const BF_ISS='sladak, a klijent ne jede sladak doručak';
let _ourT=null, _ourN=-1;
function ourTitles(){ const n=RECIPES.length+recipesx.length+(TPL&&TPL.groups?TPL.groups.length:0); if(_ourT&&_ourN===n) return _ourT; const S=new Set(); const add=t=>{ const k=normS(t||'').replace(/[^a-z0-9]+/g,' ').trim(); if(k.length>3) S.add(k); };
  [...RECIPES,...recipesx.filter(r=>!r.hidden)].forEach(r=>add(r.t)); ((TPL&&TPL.groups)||[]).forEach(g=>g.plans.forEach(p=>p.meals.forEach(m=>add(m.title)))); ((TPL&&TPL.meals)||[]).forEach(m=>add(m.title||m.t)); _ourT=S; _ourN=n; return S; }
function isOurMeal(m){ const k=normS(m.title||'').replace(/[^a-z0-9]+/g,' ').trim(); if(!k) return false; const S=ourTitles(); if(S.has(k)) return true; for(const t of S){ if(t.length>=12&&(k.startsWith(t)||t.startsWith(k)&&k.length>=12)) return true; } return false; }
function ourShare(d){ const ms=(d.meals||[]).filter(m=>m.items&&m.items.length); return {n:ms.filter(isOurMeal).length,t:ms.length}; }
// ===== ZAKON BROJ 1: alergije i ono sto klijent ne jede =====
const BAN_STOP=new Set('nista nema nemam nije nisam sve svi jedem jede volim voli mnogo malo bas posebno kuvano kuvana kuvani kuvane peceno pecena przeno przena masno masna ljuto ljuta slatko slano kiselo zacin zacini zacinjeno jela jelo hrana hranu namirnice namirnica vrste vrsta razne neke nekad takodje mozda inace uglavnom problem stomak nadima nadimanje gorusica posle teska tesko tesku osim izuzev samo kada kad jako previse ukus miris tekstura obrok obroke obroci alergija alergije alergican alergicna intolerancija intolerancije podnosi podnosim smeta smetaju izbaci izbaciti izbegava nikako uopste svez sveze sveza sirov sirovo sirova polen prasina penicilin lekove lekovi jedem volim mogu nisam znam nesto mislim imam toga generalno zbog vise ljubitelj ostalo tako stvari jedino proizvode proizvodi proizvod manje sada slabo prija pijem pada izbegavam koju pamet ponekad koliko intoleranciju neki dosta trenutno postoji koji zato moram bilo mora drugo iako mogao poput kravlje kravljeg nadutost nadimaju koje pojedem zeludac izaziva jednom jesti povrce povrca voce vocu salate salata salatu belo beli bela bele crni crna crno crne crveno crvena crveni zeleni zelena zeleno zuti zuta mladi mlada mlado kiseli kisela kisele mleveno mlevena mleveni plodove plodovi plodova morske morski morskih mlecne mlecni mlecnih pahuljice svemu uzivam gluten glutena meso mesa mesom masno masnog masnu integralni integralno integralna dimljeno dimljena dimljeni suvo suva suvi domace domaca domaci sveze veliki velika mali male razlicite neku neka nekih ovih onih ovo ono tome cemu cega dobro lose volela voleo jela jeo probala probao nikad nikada uvek cesto retko'.split(' '));
const BAN_SOFT=[[/\bmes[oau]\b|\bmesom\b/,'meso'],[/povrc/,'povrće'],[/\bvoc[eau]\b/,'voće'],[/gluten/,'gluten (uključi polje Gluten)'],[/salat/,'salata']];
const BAN_ALLOW=/ipak\s+jede|sme\s+da\s+jede|mo[zž]e\s+da\s+jede|dozvoljeno/i;
const BAN_MAP=[
 [/\brib[aeuo]\b|\bribom\b|\bribe\b/, (f,n)=>f.cat==='riba', 'riba'],
 [/plodov\w* mora|morsk\w* plod/, (f,n)=>/skamp|gambor|lignj|dagnj|hobotnic|\bsipa|\brak\b|morski plod|surimi/.test(n), 'plodovi mora'],
 [/\btun[aeuo]\b|tunjevin|\btunom\b/, (f,n)=>/\btun/.test(n), 'tunjevina'],
 [/svinj/, (f,n)=>/svinj|slanin|kulen|cvarc|budjol|pancet|mortadel|pecenic|prsut(?!.*(govedj|curec))/.test(n)&&!/pilec|curec|purec|govedj|junec/.test(n), 'svinjetina'],
 [/junet|junec|govedj|govedin|crven\w* mes/, (f,n)=>/junec|junet|govedj|govedsk|telec|teletin|biftek|ramstek/.test(n), 'junetina'],
 [/pilet|pilec/, (f,n)=>/pilec|piletin|pileci|\bpile\b/.test(n), 'piletina'],
 [/curet|curec/, (f,n)=>/curec|curetin|cureci|purec/.test(n), 'ćuretina'],
 [/dzigeric|iznutric|\bjetr/, (f,n)=>/dzigeric|jetr|\bsrc|zeluc|jezik|bubac/.test(n), 'iznutrice'],
 [/\bjaj[aeu]\b|\bjaje\b|\bjajima\b/, (f,n)=>fam(f)==='jaja', 'jaja'],
 [/laktoz|mlecn\w* proizvod/, (f,n)=>/mleko|jogurt|kiselo mleko|kefir|pavlak|mladi sir|cottage|posni sir|sitni sir|svjezi sir|sirni namaz|krem sir|sladoled|puding|skyr|surutk|mileram|kajmak|rikot|maskarpone/.test(n)&&!/bez laktoz|sojin|soja|bademov|ovsen|kokos|pirincan|biljn|vege|vegan/.test(n), 'laktoza'],
 [/\bmlek[oau]\b|\bmlekom\b/, (f,n)=>/\bmleko\b|\bmleka\b/.test(n)&&!/sojin|bademov|ovsen|kokos|pirincan|biljn|proteinsko/.test(n), 'mleko'],
 [/\bsir\b|\bsira\b|\bsirom\b|\bsireve\b|\bsirevi\b/, (f,n)=>fam(f)==='sir', 'sir'],
 [/jogurt/, (f,n)=>/jogurt|kiselo mleko/.test(n), 'jogurt'],
 [/whey|protein\w* u prahu/, (f,n)=>fam(f)==='whey', 'whey'],
 [/orasast|kostunjav/, (f,n)=>f.cat==='orasasti'&&!/seme|semenk|susam|lan\b|cija|golic|kokos|mak\b/.test(n), 'orašasti plodovi'],
 [/kikirik/, (f,n)=>/kikirik|peanut/.test(n), 'kikiriki'],
 [/\bsoj[aeu]\b|\bsojom\b|tofu/, (f,n)=>/soj|tofu|edamame|tempeh/.test(n), 'soja'],
 [/pecurk|gljiv|sampinj/, (f,n)=>/pecurk|sampinj|bukovac|sitake|vrganj/.test(n), 'pečurke'],
 [/\bluk\b|\bluka\b|\blukom\b/, (f,n)=>/\bluk\b|praziluk/.test(n)&&!/beli luk u prahu/.test(n), 'luk'],
 [/\bmed\b|\bmedom\b/, (f,n)=>/^med\b|\bmed$/.test(n), 'med'],
 [/maslin[eau]\b|maslinke/, (f,n)=>/maslin/.test(n)&&!/ulje/.test(n), 'masline'],
 [/mahunark/, (f,n)=>f.cat==='mahunarke', 'mahunarke'],
];
const BAN_TRIG=/ne\s*voli|ne\s*jede|ne\s*podnosi|ne\s*sme\b|alerg|intoleranc|smeta|izbaci|izbegava/i;
let _banC={k:null,v:null};
let _banN=null; function banNames(){ if(_banN&&_banN.n===Object.keys(FMAP).length) return _banN.s; const S=new Set(); Object.values(FMAP).forEach(f=>{ const w=normS(dispName(f)).split(/[^a-z0-9]+/)[0]||''; if(w.length>=4) S.add(w.slice(0,5)); }); _banN={n:Object.keys(FMAP).length,s:S}; return S; }
function banParse(texts){ const out=[]; const seen=new Set(); const addT=(raw)=>{ let t=normS(raw); let exc=''; const mx=t.match(/\b(osim|sem|izuzev)\b(.*)$/); if(mx){ exc=mx[2]; t=t.slice(0,mx.index); }
    const ex=[]; if(exc){ BAN_MAP.forEach(([rx,test])=>{ if(rx.test(exc)) ex.push(test); }); exc.split(/[^a-z0-9]+/).forEach(w=>{ if(w.length>=4&&!BAN_STOP.has(w)){ const st=w.slice(0,Math.min(5,w.length)); ex.push((f,n)=>n.split(/[^a-z0-9]+/).some(x=>x.startsWith(st))); } }); }
    const push=(key,label,test0)=>{ if(seen.has(key)) return; seen.add(key); const test=ex.length?(f,n)=>test0(f,n)&&!ex.some(e=>e(f,n)):test0; out.push({key,label:label+(ex.length?' (uz izuzetak iz smernica)':''),test}); };
    if(/bel\w+ luk/.test(t)){ push('m:beli luk','beli luk',(f,n)=>/beli luk/.test(n)); t=t.replace(/bel\w+ luk\w*/g,' '); }
    BAN_MAP.forEach(([rx,test,label])=>{ if(rx.test(t)&&!(exc&&rx.test(exc))) push('m:'+label,label,test); });
    t.split(/[^a-z0-9]+/).forEach(w=>{ if(w.length<4||BAN_STOP.has(w)||/^\d+$/.test(w)) return; if(BAN_MAP.some(([rx])=>rx.test(w))) return; const st=w.slice(0,Math.min(5,w.length)); if(exc&&exc.includes(st)) return; if(!banNames().has(st)) return;
      push('s:'+st,w,(f,n)=>n.split(/[^a-z0-9]+/).some(x=>x.startsWith(st))&&!(st==='masli'&&/ulje/.test(n))); }); };
  texts.forEach(addT); return out; }
function banSoft(P){ if(!P) return []; const q=P.qi!==''&&P.qi!=null&&typeof QRESP!=='undefined'&&QRESP?QRESP[+P.qi]:null; const t=normS([String(P.note||'').split('\n').filter(l=>BAN_TRIG.test(l)).join(' '),q?q.nevoli:'',q?q.alerg:''].join(' ')); return BAN_SOFT.filter(([rx])=>rx.test(t)).map(x=>x[1]); }
function banOf(P){ if(!P) return []; const q=P.qi!==''&&P.qi!=null&&typeof QRESP!=='undefined'&&QRESP?QRESP[+P.qi]:null; const parts=[];
  String(P.note||'').split(/\n|\.(?=\s|$)/).forEach(line=>{ const m=line.match(BAN_TRIG); if(!m) return; const ci=line.indexOf(':'); let rest=ci>=0&&ci<60?line.slice(ci+1):line.slice(m.index+m[0].length); if(/^\s*(ni[sš]ta|nema|nemam|ne|\/|-)?\s*$/i.test(rest)) return; parts.push(rest); });
  if(q){ [q.nevoli,q.alerg].forEach(v=>{ if(v&&!/^\s*(ni[sš]ta|nema|nemam|ne|ne znam|\/|-|x)\s*\.?\s*$/i.test(String(v))) parts.push(String(v)); }); }
  if(P.ax&&Array.isArray(P.ax.ne_jede)&&P.ax.ne_jede.length) parts.push(P.ax.ne_jede.join(', '));
  const allow=normS(String(P.note||'').split(/\n/).filter(l=>BAN_ALLOW.test(l)).join(' '));
  const key=parts.join('|')+'#'+allow; if(_banC.k===key) return _banC.v; const okA=b=>{ if(!allow) return true; const st=normS(b.label).slice(0,4); return !allow.includes(st); }; const v=banParse(parts).filter(okA).filter(b=>FOODS&&Object.values(FMAP).some(f=>b.test(f,normS(f.gn||f.n)))); _banC={k:key,v}; return v; }
function banHit(f,P){ if(!f) return null; const B=banOf(P); if(!B.length) return null; const n=normS(f.gn||f.n); const b=B.find(x=>x.test(f,n)); return b?b.label:null; }
function banRule(P){ const B=banOf(P); return B.length?`\n- ZAKON BROJ 1, BEZ IZUZETKA: klijent NE JEDE ili je alergičan na: ${B.map(b=>b.label).join(', ')}. Te namirnice i sve što ih sadrži NIKAD ne stavljaj ni u jedan obrok, ni u maloj količini, ni kao deo recepta. Ako ih naš recept sadrži, izaberi drugi recept. Ovo je jače od svih ostalih pravila i od recepata.`:''; }
let ishBanP=null;
const SWEET_BAKE=/palacink|mafin|muffin|mug|kolac|brownie|cookie|pancake|proja|keks|plasm|omlet od|pita/;
function dayIssues(day,P,allDays,di){ const out=[]; const famDay={}; if(P&&Array.isArray(P.slots)) slotCtx(P.slots);
  try{ const kinds=new Set(); day.meals.forEach(m=>(m.items||[]).forEach(it=>{ const f=fd(it.id); if(f&&f.cat==='meso'&&!isCured(f)&&!isLiver(f)){ const n=normS(f.gn||f.n||''); kinds.add(/pilet|pilec|chicken/.test(n)?'piletina':/curet|curec|purec|turkey/.test(n)?'ćuretina':/svinj/.test(n)?'svinjetina':/june|gove|tele|biftek|ramstek|pljeskav|cevap/.test(n)?'junetina':/jagnj/.test(n)?'jagnjetina':'drugo meso'); } })); if(kinds.size>2) out.push(`Dan: ${kinds.size} vrste mesa (${[...kinds].join(', ')}), najviše dve u danu, zbog spremanja`); }catch(e){}
  try{ const si=sideIssue(day,P); if(si) out.push(si); }catch(e){}
  day.meals.forEach(m=>{ const fs=m.items.map(it=>fd(it.id)).filter(Boolean);
    try{ if(!m.ed){ const SL0=SLOT_L[m.slot]||m.slot, tt=normS(m.title||''), dough=DOUGH_RX.test(tt)||BAKED_DISH.test(tt)||/palacink|mafin|mug|kolac|pita|hleb|prženic|przenic|frikadel|sendvic od jaja|tortilja od jaja/.test(tt); if(fs.some(f=>isCured(f))&&fs.some(f=>f.cat==='meso'&&!isCured(f))) out.push(`${SL0}: narezak i sveže meso u istom obroku, ostavi samo jedno`); const oats=fs.some(f=>f.cat==='zitarice'&&/ovsen|kornfleks|musli|pahuljic/.test(normS(f.gn||f.n||''))); if(oats&&!dough){ if(fs.some(f=>isWholeEgg(f))) out.push(`${SL0}: ovsene i jaja u istom obroku, to ide zajedno samo u palačinki ili testu`); if(fs.some(f=>/mladi sir|sitni sir|posni sir|cottage/.test(normS(f.gn||f.n||'')))) out.push(`${SL0}: mladi sir i pahuljice ne idu zajedno`); } } }catch(e){}
    m.items.forEach(it=>{ const f=fd(it.id), bl=f&&banHit(f,P); if(bl) out.push(`${SLOT_L[m.slot]||m.slot}: ${dispName(f)}, a klijent ne jede: ${bl}. ZAMENI, ovo je zabranjeno`); });
    if(P&&P.ir){ m.items.forEach(it=>{ const f=fd(it.id); if(f&&irDark(f)){ if((+it.g||0)>15) out.push(`${SLOT_L[m.slot]||m.slot}: crna čokolada ${it.g} g je previše kod insulinske rezistencije, najviše 10 do 15 g`); return; } if(f&&irBad(f)) out.push(`${SLOT_L[m.slot]||m.slot}: ${dispName(f)} ne ide kod insulinske rezistencije, ${irButter(f)?'zameni maslinovim uljem':'zameni čvrstim izvorom ugljenih hidrata'}`); }); if(m.slot==='d'&&isSweetMeal(m)) out.push('Doručak: sladak doručak ne ide kod insulinske rezistencije, zameni slanim ili proteinskim'); }
    if(P&&P.bf==='slan'&&m.slot==='d'&&isSweetMeal(m)) out.push('Doručak: '+BF_ISS);
    { const dish=BAKED_DISH.test(normS(m.title||'')), egg=fs.some(isWholeEgg), wht=fs.some(isEggWhite), SL=SLOT_L[m.slot]||m.slot; { const og=oatMeal(m); if(og){ const ml=m.items.reduce((q,it)=>{ const f=fd(it.id); return q+(f&&isPlainMilk(f)?(+it.g||0):0); },0); const lo=Math.round(og*3/10)*10, hi=Math.round(og*4/10)*10; if(ml>0&&(ml<lo-5||ml>hi+5)) out.push(`${SL}: ${og} g ovsenih i ${ml} ml mleka, mleka treba 3 do 4 puta više od ovsenih (${lo} do ${hi} ml)`); } } m.items.forEach(it=>{ const f=fd(it.id); if(f&&minX(f,m)===150&&(+it.g||0)<150) out.push(`${SL}: krompir ${it.g} g, kao prilog ide najmanje 150 g`); });
      if((egg||wht)&&!dish&&fs.some(f=>/krompir|batat/.test(normS(f.gn||f.n)))) out.push(`${SL}: jaja i krompir u istom obroku, zameni krompir hlebom, tostom, galetama ili palentom`);
      if(egg&&wht) out.push(`${SL}: cela jaja i belanca zajedno, ostavi samo cela jaja, a protein dopuni suhomesnatim, sirom ili skyrom`);
      if((egg||wht)&&!dish){ const fm=fs.find(isFreshMeat); if(fm) out.push(`${SL}: jaja i ${dispName(fm)} u istom obroku, uz jaja ide samo suhomesnato (pileća ili ćureća prsa, pečenica, pršuta, šunka)`); }
      if(/palacink|pancake/.test(normS(m.title||''))){ const sumG=t=>m.items.reduce((x,it)=>{ const f=fd(it.id); return x+(f&&t(f)?(+it.g||0):0); },0); const fl=sumG(f=>f.cat==='zitarice'||/brasn|smesa/.test(normS(f.gn||f.n))), wh=sumG(f=>fam(f)==='whey'); if(!fl&&!m.items.some(it=>fam(fd(it.id))==='hleb')) out.push(`${SL}: palačinke bez brašna ili ovsenih, smesa neće moći da se ispeče (30 do 60 g po porciji)`); else if(wh>fl) out.push(`${SL}: u palačinkama ima više whey-a (${wh} g) nego brašna (${fl} g), smesa je pregusta`); } }
    m.items.forEach(it=>{ const f=fd(it.id); if(f&&!pkVals(f)&&!f.pc&&!f.po&&it.g>maxG(f)&&!(it.lock&&isFamTitle(m.title))) out.push(`${SLOT_L[m.slot]}: ${dispName(f)} ${it.g} g je prevelika porcija (okvirno najviše ${maxG(f)} g)`); });
    m.items.forEach(it=>{ const f=fd(it.id); if(f&&!pkVals(f)&&!f.pc&&!f.po&&it.g<minG(f)&&!it.lock) out.push(`${SLOT_L[m.slot]}: ${dispName(f)} ${it.g} g je premala porcija (najmanje oko ${minG(f)} g)`); });
    { const ch=[...new Set(fs.filter(f=>fam(f)==='sir').map(f=>f.id))]; if(ch.length>1&&!isOurMeal(m)) out.push(`${SLOT_L[m.slot]}: ${ch.length} vrste sira u istom obroku (najviše 1)`); const jg=[...new Set(fs.filter(f=>fam(f)==='jogurt').map(f=>f.id))]; if(jg.length>1) out.push(`${SLOT_L[m.slot]}: ${jg.map(id=>dispName(fd(id))).join(' i ')} u istom obroku (najviše 1 vrsta jogurta ili skyra)`); }
    if(/palacink|pancake/.test(normS(m.title))){ const w=(P.sex||'z')!=='m'; const eggs=m.items.reduce((a,it)=>{ const f=fd(it.id); return a+(f&&fam(f)==='jaja'&&!/belan/.test(normS(f.n))?(it.pc||1):0); },0); const fl=m.items.reduce((a,it)=>{ const f=fd(it.id); return a+(f&&(f.cat==='zitarice'||/brasn|smesa/.test(normS(f.gn||f.n)))?(+it.g||0):0); },0); if(eggs>(w?2:3)) out.push(`${SLOT_L[m.slot]}: ${eggs} cela jaja u palačinkama (najviše ${w?2:3}, za više proteina whey ili fil od sira)`); if(fl>(w?60:80)) out.push(`${SLOT_L[m.slot]}: ${fl} g brašna/ovsenih u palačinkama (okvirno ${w?'30 do 60':'40 do 80'} g po porciji)`); }
    const sg=[...new Set(fs.map(starchGroup).filter(Boolean))]; if(sg.length>=2&&!isOurMeal(m)) out.push(`${SLOT_L[m.slot]}: ${sg.join(' i ')} u istom obroku`);
    const hasEgg=fs.some(f=>fam(f)==='jaja'), hasWhey=fs.some(f=>fam(f)==='whey'); if(hasEgg&&hasWhey&&!SWEET_BAKE.test(normS(m.title))) out.push(`${SLOT_L[m.slot]}: jaja i whey zajedno (dozvoljeno samo u proteinskim palačinkama i sličnom pecivu)`);
    new Set(fs.filter(f=>!['povrce','masti','voce','ostalo'].includes(f.cat)&&f.id!==BRAZIL_ID).map(fam)).forEach(k=>{ famDay[k]=(famDay[k]||0)+1; }); });
  { const lim=prepLim(P); if(lim&&!day.tpl&&!(P.src==='sablon'||P.src==='brzi')) day.meals.forEach(m=>{ const t=recTmOf(m.title); if(t!=null&&t>lim+5&&!isFamTitle(m.title)) out.push(`${SLOT_L[m.slot]||m.slot}: priprema traje oko ${t} min, a klijent traži do ${lim} min`); }); }
  if(!day.tpl&&!day.man&&ourTitles().size>50){ const nc=day.meals.filter(m=>m.items.length&&!isOurMeal(m)); if(nc.length>1) out.push(`${nc.length} obroka nisu naši recepti (${nc.map(m=>SLOT_L[m.slot]||m.slot).join(', ')}), dozvoljeno je najviše jedno Claude jelo dnevno: zameni ih našim receptima`); }
  if(P&&P.ir){ const fs2=fatSplit(day); if(fs2.k>600&&fs2.pct>11&&fs2.s>8) out.push(`Zasićene masti su oko ${Math.round(fs2.s)} g, to je ${Math.round(fs2.pct)} % kalorija (cilj je do 10 %).${fs2.top.length?' Najviše ih daju: '+fs2.top.join(', ')+'.':''} Zameni deo maslinovim uljem, orašastim, avokadom ili ribom`); }
  if(!(P.src==='sablon'||P.src==='brzi'||day.tpl)) Object.entries(famDay).forEach(([k,n])=>{ if(n>1&&k!=='jaja'&&!(k==='sir'&&n<=2)) out.push(`${k} u ${n} obroka istog dana`); });
  const TPLM=P.src==='sablon'||P.src==='brzi'||!!day.tpl;
  if(allDays&&di>0&&!TPLM){ const LIM={hleb:2,jogurt:2,sir:3,whey:1,ovsene:1}; const tgt=f=>{ const k=fam(f); if(k==='hleb'&&/tortilj/.test(normS(f.gn||f.n))) return 'tortilja'; if(k==='hleb'&&/galet|wasa|dvopek/.test(normS(f.gn||f.n))) return ''; return k; }; const lim2=k=>k==='tortilja'?1:LIM[k];
    const seen={}; allDays.slice(0,di).forEach(d=>d&&d.meals.forEach(m=>m.items.forEach(it=>{ const f=fd(it.id); const k=f&&tgt(f); if(k&&lim2(k)) (seen[k]=seen[k]||new Set()).add(f.id); })));
    const extra={}; day.meals.forEach(m=>m.items.forEach(it=>{ const f=fd(it.id); const k=f&&tgt(f); if(!k||!lim2(k)) return; const S=(seen[k]=seen[k]||new Set()); if(!S.has(f.id)){ if(S.size>=lim2(k)) (extra[k]=extra[k]||[]).push(dispName(f)); else S.add(f.id); } }));
    Object.entries(extra).forEach(([k,a])=>out.push(`nova vrsta (${k}): ${[...new Set(a)].join(', ')}; u planu već ima ${lim2(k)} ${lim2(k)===1?'vrsta':'vrste'}, koristi iste kao ranije`)); }
  if(!(P.src==='sablon'||P.src==='brzi'||day.tpl)){ const ol=oilLim(P); const tot=day.meals.reduce((a,m)=>a+m.items.reduce((b,it)=>b+(isOil(fd(it.id))?(+it.g||0):0),0),0); if(tot>ol.day) out.push(`ulje ukupno ${tot} g dnevno (za ovaj unos najviše ${ol.day} g)`); const nm=day.meals.filter(m=>m.items.some(it=>isOil(fd(it.id)))).length; if(nm>ol.n) out.push(`ulje u ${nm} obroka (za ovaj unos najviše ${ol.n===1?'1 obrok':ol.n+' obroka'})`); }
  if(P.anem&&!(P.src||day.tpl)){ const mrs=dietOfDay(P,di||0)==='mrsno';
    if(mrs&&!day.meals.some(m=>m.items.some(it=>isHeme(fd(it.id))))) out.push('anemija: dan nema meso ni ribu (hem gvožđe)');
    day.meals.forEach(m=>{ const fs=m.items.map(it=>fd(it.id)).filter(Boolean); if(!ironMeal(m)) return;
      if(!fs.some(f=>(f.cat==='voce'&&!/banan|jabuk|krusk|suv|urm|grozdj/.test(normS(f.n)))||VITC_RX.test(normS(f.gn||f.n)))) out.push(`${SLOT_L[m.slot]}: anemija, obrok sa gvožđem nema izvor vitamina C (paprika, paradajz, limun, kupus, kivi...)`);
      const dairy=m.items.reduce((a,it)=>{ const f=fd(it.id); if(!f) return a; const n=normS(f.gn||f.n); const d=f.cat==='mlecni'||/skyr|jogurt|puding|kefir/.test(n); if(!d) return a; return a+(/gaud|trapist|kackav|parmez|edam|emental/.test(n)?(+it.g||0)*4:(+it.g||0)); },0); if(dairy>=150) out.push(`${SLOT_L[m.slot]}: anemija, mlečno uz glavni izvor gvožđa (prebaci u drugi obrok)`);
 });
    const dfs=day.meals.flatMap(m=>m.items.map(it=>fd(it.id)).filter(Boolean)); const nn=f=>normS(f.gn||f.n);
    if(!dfs.some(f=>IRONVEG_RX.test(nn(f))||/zelena salata/.test(nn(f)))) out.push('anemija: dan nema zeleno povrće ni cveklu (spanać, rukola, brokoli, blitva)');
    if(!dfs.some(f=>VITC2_RX.test(nn(f)))) out.push('anemija: dan nema jak izvor vitamina C (kivi, narandža, paprika, kupus, limun)');
    if(allDays&&di===0){ const L=anemLayout(P); const hasL=allDays.some(d=>d.meals.some(m=>m.items.some(it=>isLiver(fd(it.id))))); if(!L.noLiver&&L.liver>=0&&!hasL) out.push('anemija: u planu nema džigerice (ako je klijent ne jede, upiši „bez džigerice” u smernice)');
      const rd=allDays.filter((d,i)=>dietOfDay(P,i)==='mrsno'&&d.meals.some(m=>m.items.some(it=>{ const f=fd(it.id); return isRedMeat(f)&&!isLiver(f); }))).length; if(rd<L.red.length) out.push(`anemija: crveno meso je u ${rd} dana, a treba u bar ${L.red.length}`); }
    if(allDays){ const lv=allDays.filter(d=>d.meals.some(m=>m.items.some(it=>isLiver(fd(it.id))))).length; if(lv>1&&day.meals.some(m=>m.items.some(it=>isLiver(fd(it.id))))&&allDays.findIndex(d=>d.meals.some(m=>m.items.some(it=>isLiver(fd(it.id)))))!==di) out.push('anemija: džigerica više od 1 put u planu'); } }
  if(P.hashi){ const cr=day.meals.reduce((a,m)=>a+m.items.reduce((b,it)=>b+(isCruc(fd(it.id))?(+it.g||0):0),0),0); const crm=day.meals.filter(m=>m.items.some(it=>isCruc(fd(it.id)))).length; if(cr>250) out.push(`kupusnjače ${cr} g dnevno (Hashimoto: do oko 200 g)`); if(crm>1) out.push(`kupusnjače u ${crm} obroka (Hashimoto: najviše 1)`); const soy=day.meals.filter(m=>m.items.some(it=>/soj|tofu|edamame|tempeh/.test(normS(fd(it.id)?.n||'')))).length; if(soy>1) out.push(`soja u ${soy} obroka (Hashimoto: najviše 1)`); }
  { const g=P.gluten||'norm'; if(g!=='norm'){ const gm=day.meals.filter(m=>m.items.some(it=>hasGluten(fd(it.id)))); if(g==='bez'&&gm.length) out.push(`gluten u planu bez glutena (${[...new Set(gm.flatMap(m=>m.items.map(it=>fd(it.id)).filter(hasGluten).map(dispName)))].join(', ')})`); if(g==='manje'&&gm.length>1) out.push(`gluten u ${gm.length} obroka (smanjen gluten: najviše 1)`); } }
  const budget=P.budget||'std';
  if(budget!=='free'&&!TPLM){ const exp=day.meals.flatMap(m=>m.items.map(it=>fd(it.id))).filter(isExp); if(exp.length){ if(budget==='eko') out.push(`skupe namirnice (${[...new Set(exp.map(f=>dispName(f)))].join(', ')}) a budžet je ekonomičan`);
    else { const before=(allDays||[]).slice(0,di).some(d=>d&&d.meals.some(m=>m.items.some(it=>isExp(fd(it.id))))); if(before) out.push(`skupe namirnice (${[...new Set(exp.map(f=>dispName(f)))].join(', ')}) već su korišćene ranije u planu`); } } }
  if(allDays&&allDays.length>2&&!TPLM){ const lim=Math.max(2,Math.ceil(allDays.length*0.5)); Object.keys(famDay).forEach(k=>{ if(['povrce'].includes(k)) return; const days=allDays.slice(0,di+1).filter(d=>d&&d.meals.some(m=>m.items.some(it=>{ const f=fd(it.id); return f&&!['povrce','masti','voce','ostalo'].includes(f.cat)&&fam(f)===k; }))).length; if(days>lim&&!['jaja','hleb','krompir','pirinac'].includes(k)) out.push(`${k} se ponavlja previše (${days}. dan sa ${k}, najviše ${lim} u planu)`); }); }
  try{ const tgp={p:+P.p||0}, fl=protFloor(tgp,P), dp=dayMac(day).p; if(fl&&dp<fl-0.5) out.push(`Proteini ${Math.round(dp)} g, ispod 1,5 g po kg (najmanje ${fl} g)`); }catch(e){}
  // Proteini po glavnom obroku (Milan, 22.12.): minimum 20, 25 ili 30 g prema dnevnom cilju, a razlika između glavnih obroka najviše 25 g. Obroke koje je trener sam upisao ili izmenio ne diramo.
  try{ const pm=protMealMin(P); if(pm){ const ms=day.meals.filter(m=>MAIN_SLOTS.includes(m.slot)&&m.items&&m.items.length&&!m.ed&&!m.fx).map(m=>({m,p:mealProt(m)})); ms.forEach(x=>{ if(x.p<pm-0.5) out.push(`${SLOT_L[x.m.slot]||x.m.slot}: ${Math.round(x.p)} g proteina, glavni obrok treba najmanje ${pm} g (povećaj ili dodaj izvor proteina)`); });
      if(ms.length>=2){ const lo=ms.reduce((a,b)=>b.p<a.p?b:a), hi=ms.reduce((a,b)=>b.p>a.p?b:a); if(hi.p-lo.p>PROT_SPREAD+0.5) out.push(`Proteini nisu ujednačeni: ${(SLOT_L[hi.m.slot]||hi.m.slot).toLowerCase()} ${Math.round(hi.p)} g, ${(SLOT_L[lo.m.slot]||lo.m.slot).toLowerCase()} ${Math.round(lo.p)} g (razlika najviše ${PROT_SPREAD} g)`); } } }catch(e){}
  return [...new Set(out)]; }
const PROT_SPREAD=25;
function protMealMin(P){ const p=+(P&&P.p)||0; return !p?0:p<110?20:p<150?25:30; }
function mealProt(m){ return (m.items||[]).reduce((a,it)=>a+itemMac(it).p,0); }
// Ujednačavanje proteina u danu koji je sastavila aplikacija: najjači glavni obrok ide korak niže (meso, riba, konzerva), najslabiji korak više (meso, riba, jaja, skyr, grčki jogurt), samo po dozvoljenim porcijama i samo ako dan ostane u makrosima.
function protEven(day,P,tg){ try{ const pm=protMealMin(P); if(!pm||!day||!day.meals) return false; const w=(P&&P.sex)!=='m'; let ch=false;
    const bad=()=>{ const ms=day.meals.filter(m=>MAIN_SLOTS.includes(m.slot)&&m.items&&m.items.length&&!m.ed&&!m.fx).map(m=>({m,p:mealProt(m)})); if(ms.length<2) return null; const lo=ms.reduce((a,b)=>b.p<a.p?b:a), hi=ms.reduce((a,b)=>b.p>a.p?b:a); return (hi.p-lo.p>PROT_SPREAD+0.5||lo.p<pm-0.5)?{lo,hi,ms}:null; };
    const within=()=>inTol(dayMac(day),tg);
    const down=it=>{ const f=fd(it.id); if(!f||(f.cat!=='meso'&&f.cat!=='riba')) return null; if(f.pc){ return (it.pc||1)>1?normItem({id:it.id,pc:it.pc-1}):null; } const ps=portionSet(f); if(ps){ const L=ps.filter(v=>v<(+it.g||0)); if(L.length) return normItem({id:it.id,g:L[L.length-1]}); } return null; };
    const up=it=>{ const f=fd(it.id); if(!f) return null; if(isWhey(f)&&!f.po&&!f.pc){ const H=(w?[20,25,30]:[25,30,40,50]).filter(v=>v>(+it.g||0)); return H.length?{id:it.id,g:H[0]}:null; } if(isWholeEgg(f)){ return (it.pc||0)<(w?3:4)?normItem({id:it.id,pc:(it.pc||1)+1}):null; } if(f.cat==='meso'||f.cat==='riba'){ if(f.pc) return null; const ps=portionSet(f); if(ps){ const H=ps.filter(v=>v>(+it.g||0)); if(H.length) return normItem({id:it.id,g:H[0]}); } return null; } if(!f.pc&&!f.po&&(isSkyr(f)||/grck|grcki|greek/.test(normS(f.gn||f.n||'')))){ const g=(+it.g||0)+50; if(g<=maxG(f)) return normItem({id:it.id,g}); } return null; };
    const step=(m,fnc)=>{ const its=m.items.map((it,i)=>({i,it,p:itemMac(it).p})).sort((a,c)=>c.p-a.p); for(const x of its){ const n=fnc(x.it); if(n){ m.items[x.i]=n; return true; } } return false; };
    for(let q=0;q<4;q++){ const b=bad(); if(!b) break; const bak=JSON.stringify(day.meals.map(m=>m.items)); const back=()=>{ const o=JSON.parse(bak); day.meals.forEach((m,i)=>{ m.items=o[i]; }); };
      const spread=b.hi.p-b.lo.p>PROT_SPREAD+0.5;
      const tryV=(dn,u)=>{ back(); let mv=false; if(dn===1&&step(b.hi.m,down)) mv=true; if(u&&step(b.lo.m,up)) mv=true; if(!mv) return false;
        if(dn===1){ for(let z=0;z<2&&dayMac(day).p<tg.p-6;z++){ const rest=b.ms.filter(x=>x.m!==b.hi.m).sort((a,c)=>mealProt(a.m)-mealProt(c.m)); if(!rest.some(x=>step(x.m,up))) break; } }
        const b2=bad(), better=!b2||(b2.hi.p-b2.lo.p)<(b.hi.p-b.lo.p)-0.5||b2.lo.p>b.lo.p+0.5; return within()&&better; };
      const V=spread?[[1,1],[1,0],[0,1]]:[[0,1],[1,1]]; let done=false; for(const v of V){ if(tryV(v[0],v[1])){ done=true; break; } }
      if(!done){ back(); break; } ch=true; }
    return ch; }catch(e){ try{ console.error(e); }catch(x){} return false; } }
// ---- macro math ----
function itemMac(it){ const f=fd(it.id); if(!f) return {k:0,p:0,c:0,f:0}; const m=f.po?(it.pc||0):(it.g||0)/100; return {k:f.k*m,p:f.p*m,c:f.c*m,f:f.f*m}; }
function sumMac(list){ const s={k:0,p:0,c:0,f:0}; list.forEach(m=>{ s.k+=m.k; s.p+=m.p; s.c+=m.c; s.f+=m.f; }); return s; }
const mealMac=m=>sumMac(m.items.map(itemMac));
const dayMac=d=>sumMac(d.meals.map(mealMac));
// Fleksibilniji makrosi (Milan, 22.12.): kalorije ±50 i proteini ±10 ostaju strogi, masti ±15 g ali ne ispod 0,7 g po kg, ugljeni hidrati popunjavaju ostatak. Aplikacija i dalje cilja zadate brojeve, ovo je samo koliko sme da odstupi.
const FAT_TOL=15;
function fatFloor(tg,P0){ try{ const P=P0||(draft&&draft.params)||ishParams(); const FR=fatRange(P); if(!FR||!tg||!tg.f) return 0; return tg.f>=FR.min?FR.min:0; }catch(e){ return 0; } }
function macBad(k,t,tg){ if(k==='c') return false; if(k==='f') return Math.abs(t.f-tg.f)>FAT_TOL||t.f<fatFloor(tg)-0.5; if(k==='p') return Math.abs(t.p-tg.p)>TOL.p||t.p<protFloor(tg)-0.5; return Math.abs(t[k]-tg[k])>TOL[k]; }
function protFloor(tg,P0){ try{ const P=P0||(draft&&draft.params)||ishParams(); const FR=fatRange(P); if(!FR||FR.obese||!tg||!tg.p) return 0; const fl=Math.round(1.5*FR.kg); return tg.p>=fl?fl:0; }catch(e){ return 0; } }
const inTol=(t,tg)=>!['k','p','f'].some(x=>macBad(x,t,tg));
function shares(slots){ const w=slots.map(s=>MAIN_SLOTS.includes(s)?3:1.3); const t=w.reduce((a,b)=>a+b,0)||1; const o={}; slots.forEach((s,i)=>o[s]=w[i]/t); return o; }
function pkVals(f){ const pk=f&&f.pk; if(!pk||!pk.s||!pk.s.length) return null; if(isSkyr(f)) return null; if(!pk.g&&!pk.x){ const mn=Math.min(...pk.s)/(pk.h?2:1); if(maxG(f)<mn-3) return null; } const out=new Set(); const mx=pk.m||2;
  pk.s.forEach(sz=>{ const step=pk.h?2:1; for(let k=1;k<=Math.round(mx*step);k++){ out.add(pk.x?sz*k:(Math.round(sz*k/step/5)*5||sz)); } }); return [...out].sort((a,b)=>a-b); }
function pkSnap(f,g){ const v=pkVals(f); if(!v) return null; let best=v[0]; v.forEach(x=>{ if(Math.abs(x-g)<Math.abs(best-g)) best=x; }); return best; }
function pkGen(n){ return /je$/.test(n)?n.slice(0,-1)+'a':/a$/.test(n)?n.slice(0,-1)+'e':n; }
function pkText(f,g){ const pk=f.pk; if(pk.g) return `${g} g`; const sizes=[...pk.s].sort((a,b)=>b-a);
  for(const sz of sizes){ const step=pk.h?2:1; const k=Math.round(g*step/sz); if(k>=1&&Math.abs(k*sz/step-g)<=3&&k<=Math.round((pk.m||2)*step)){ const w=Math.floor(k/step), h=step===2&&k%2===1; const lab=(w?w:'')+(h?'½':''); const one=(w===1&&!h); return `${lab} ${one?pk.n:pkGen(pk.n)} (${g} g)`; } }
  return `${g} g`; }
const rndG=g=>{ g=+g||0; return g>=100?Math.round(g/10)*10:Math.max(5,Math.round(g/5)*5); };
function normItem(it){ const f=fd(it.id); if(!f) return null; const o={id:it.id};
  if(f.po){ o.pc=Math.max(1,Math.round(+it.pc||1)); }
  else if(f.pc){ o.pc=Math.max(1,Math.round(+it.pc||((+it.g||f.pc)/f.pc))); o.g=o.pc*f.pc; }
  else if(isWhey(f)){ const w=(draft?.params?.sex||$('tdSex')?.value)!=='m'; const vals=w?[20,25,30]:[25,30,40,50]; const g=+it.g||30; o.g=vals.reduce((b,v)=>Math.abs(v-g)<Math.abs(b-g)?v:b,vals[0]); }
  else if(isOil(f)){ const vals=OIL_STEPS.filter(v=>v<=maxG(f)); const g=+it.g||5; o.g=vals.reduce((b,v)=>Math.abs(v-g)<Math.abs(b-g)?v:b,vals[0]); }
  else if(pudTopG(f,+it.g)){ o.g=Math.min(120,Math.max(50,Math.round((+it.g)/10)*10)); }
  else { const cap=maxG(f); const g=Math.max(Math.min(+it.g||0,cap),Math.min(minG(f),cap)); o.g=pkSnap(f,g)??(f.st?Math.max(f.st,Math.round(g/f.st)*f.st):rndG(g)); }
  return o; }
// ulje: 5 g kašičica, 10 g kašika, 13 g puna kašika; limit po obroku i danu zavisi od pola i unosa
const OIL_STEPS=[5,8,10,13];
function isWhey(f){ return !!f&&f.cat==='suplementi'&&/whey|protein|kazein|izolat/.test(normS(f.gn||f.n))&&!/bar|cokolin/.test(normS(f.gn||f.n)); }
function isOil(f){ return !!f&&f.cat!=='riba'&&/\bulje\b/.test(normS(f.gn||f.n)); }
// Milanovo pravilo: <1700 kcal 5 g dnevno (izuzetno 2x5); do 2000 do 10 g (muškarac u 1 obroku); do 2500 do 15 g (13 g ili 2x8); preko 2500 do 2x13
function oilLim(P){ P=P||draft?.params||{}; const r=oilLim0(P); if(P.noNuts&&r.day<10) return {meal:Math.max(r.meal,5),day:10,soft:10,n:2,txt:'klijent ne jede orašaste plodove, pa ulje može do 10 g dnevno (1 x 10 g ili 2 x 5 g) da bi se unelo dovoljno masti'}; return r; }
function oilLim0(P){ const sex=P.sex||$('tdSex')?.value; const k=+P.kcal||+$('ishK')?.value||0; const m=sex==='m';
  if(k&&k<1700) return {meal:5,day:10,soft:5,n:2,txt:'najčešće samo 5 g dnevno u jednom obroku; drugi obrok od 5 g samo ako u danu nema drugih izvora masti i ako ima smisla u tom jelu'};
  if(k&&k<2000) return m?{meal:10,day:10,soft:10,n:1,txt:'najviše 10 g dnevno, u jednom obroku'}:{meal:10,day:10,soft:10,n:2,txt:'najviše 10 g dnevno, u jednom obroku (10 g) ili u dva (2 x 5 g)'};
  if(!k||k<=2500) return {meal:13,day:16,soft:16,n:2,txt:'oko 15 g dnevno: najčešće 13 g u jednom obroku ili 2 x 8 g u dva obroka (npr. uz salatu), kako se bolje uklapa'};
  return {meal:13,day:26,soft:26,n:2,txt:'najviše 26 g dnevno, 2 x 13 g u dva obroka, da se lakše unesu masti'}; }
function oilTxt(g){ return g===5?'1 kašičica':g===8?'1 mala kašika':g===10?'1 kašika':g===13?'1 puna kašika':''; }
const isProc=f=>!!f&&f.cat==='meso'&&/salam|sunk|pecenic|prsut|kulen|slanin|mortadel|bresaol|kobasic|virsl|hrenov|cajn|budjol|sudzuk|pastet|narezak|dimljen/.test(normS(f.gn||f.n));
const isSalad=f=>!!f&&f.cat==='povrce'&&/povrce po izboru|vitaminska|zelena salata|rukol|matovil|iceberg|ajsberg|kristal|mesavina salat|mix salat|^salata/.test(normS(f.gn||f.n));
const isSkyr=f=>!!f&&(f.cat==='mlecni'||f.cat==='proteinski proizvodi')&&/skyr|grck/.test(normS(f.gn||f.n));
// skyr i grčki jogurt: mera zavisi od uloge u obroku (dodatak/namaz, uz whey, ili osnova obroka)
function skyrSet(m,it){ const w=(draft?.params?.sex||$('ishSex')?.value||$('tdSex')?.value)!=='m'; const oth=m.items.filter(o=>o!==it).map(o=>fd(o.id)).filter(Boolean);
  const side=oth.some(g=>g.cat==='meso'||g.cat==='riba'||g.cat==='jaja'||/tortilj|lepinj|pita hleb|wrap/.test(normS(g.gn||g.n)))||/tortilj|wrap|sendvic|burger|namaz|tzatziki|caciki|sos/.test(normS(m.title||''));
  const pal=(oth.some(g=>/palent|kukuruzno bras|kukuruzni griz|\bproj/.test(normS(g.gn||g.n)))||/palent|\bproj/.test(normS(m.title||'')))&&oth.some(g=>g.cat==='jaja');
  if(pal) return w?[100,150]:[100,150,200];
  if(side) return w?[30,40,50,60]:[30,40,50,60,80,100];
  if(oth.some(isWhey)) return w?[100,120,150]:[100,150,200];
  return w?[150,200]:[150,200,250]; }
const isTomJuice=f=>!!f&&/paradajz sok|sok od paradajza/.test(normS(f.gn||f.n));
const isDrySoy=f=>!!f&&/soj/.test(normS(f.gn||f.n||''))&&/odrez|ljuspic|komadic|snicl|granul|teksturat/.test(normS(f.gn||f.n||''));
function portionSet0(f){ if(!f) return null; if(isDrySoy(f)) return null; const w=(draft?.params?.sex||$('ishSex')?.value||$('tdSex')?.value)!=='m'; const n=normS(f.gn||f.n);
  if(isTomJuice(f)) return [100,150];
  if(isSalad(f)) return /rukol|matovil/.test(n)?[30,50]:[50,100];
  if(isLiver(f)) return w?[100,120,150]:[150];
  if(f.cat==='meso'&&!isProc(f)&&!isCured(f)) return w?[100,120,150]:[150,200,250];
  if(f.cat==='riba'&&!f.pk){ if(/losos|tunj|tuna|sardin|incun|dimlj|skus|haring/.test(n)) return w?[100,150]:[150,200,250,300]; return w?[150,200]:[200,250,300]; }
  return null; }
// ---- Ispravke klasa namirnica (pregled cele baze, 6.12.) ----
function isCured(f){ if(!f||f.cat!=='meso') return false; if(isCured0(f)) return true; const n=normS(f.gn||f.n||''); if(/cvarc/.test(n)) return true; if(+f.p>0&&+f.p<16&&+f.k<110&&!/dziger|jetr|src|zeluc|bubac/.test(n)) return true; return false; }
function fishSmall(f){ if(!f||f.cat!=='riba') return false; const n=normS(f.gn||f.n||''); return /incun|pastet/.test(n)||(+f.k>=250&&+f.p>=50); }
function portionSet(f){ if(fishSmall(f)) return null; return portionSet0(f); }
// proteinski puding kao preliv u receptu (do 120 g) ostaje slobodan, kao uzina ide celo pakovanje
function pudTopG(f,g){ try{ if(!f||!(+g>0)||+g>120) return false; const n=normS(f.gn||f.n||''); return /puding/.test(n)&&/protein/.test(n)&&(+f.k||0)<150; }catch(e){ return false; } }
function clsFix(f){ if(!f) return null; const n=normS(f.gn||f.n||''), c=f.cat, k=+f.k||0; const w=(draft?.params?.sex||$('ishSex')?.value||$('tdSex')?.value)!=='m'; const R=(mx,mn)=>({mx,mn});
  if(/puding/.test(n)&&/protein/.test(n)&&k<150) return R(200,180);
  if(/psilijum|psyllium|trputc/.test(n)) return R(10,5);
  if(c==='orasasti'&&/puter|pasta|tahini|krem|spread/.test(n)) return R(w?20:25,5);
  if(c==='riba'){ if(/incun/.test(n)) return R(50,10); if(/pastet/.test(n)) return R(50,10); if(k>=250&&+f.p>=50) return R(60,20); return null; }
  if(c==='meso') return null;
  if(c==='suplementi'){ if(/whey|protein/.test(n)&&k>=300&&!/cokoladic|\bbar\b/.test(n)) return R(45,20); return null; }
  if((c==='proteinski proizvodi'||c==='slatkisi')&&(/\bbar\b|riegel|chikabar/.test(n)||(/protein/.test(n)&&/cokoladic/.test(n)))) return R(60,30);
  if(c==='proteinski proizvodi'&&k<200&&/drink|napit|sejk|shake|mleko/.test(n)) return R(300,5);
  if(/cokolad/.test(n)&&k<400&&(c==='mlecni'||c==='proteinski proizvodi'||c==='napici')) return R(/mleko|napit|sejk|topla/.test(n)?300:(w?150:250),5);
  if(c==='proteinski proizvodi'){ if(k>=300) return R(/krem|pasta|puter/.test(n)?30:60,10); return null; }
  if(c==='mlecni'){ if(/kajmak|maskarpon|u prahu|kondenz/.test(n)||(/pavlak/.test(n)&&k>=300)) return R(30,5); if(k>=230&&!/zumanc|belanc|pavlak|mleko|mileram|namaz|krem sir|kackavalj|gauda|parmezan|feta|mocarel|mozzarel|cedar|edamer|trapist|tvrdi/.test(n)) return R(w?40:60,20); return null; }
  if(c==='zitarice'){ if(k>0&&k<200&&!/tortilj|wrap/.test(n)) return R(w?250:350,100); return null; }
  if(c==='mahunarke'){ if(/miso/.test(n)) return R(20,5); if(/spread|namaz/.test(n)) return R(60,10); if(k>=320&&!/tofu|tempeh|edamame|humus|soja komad|soja ljusp|sojini komad|sojine ljusp|soja odrez/.test(n)) return R(w?70:90,20); return null; }
  if(c==='povrce'){ if(/krompir/.test(n)&&k>=300) return R(60,20); if(/pomfrit|fries|wedges|vedges|kroket/.test(n)) return R(w?300:400,100); if(/ajvar|ljutenic|pindjur/.test(n)) return R(50,10); if(/koncentrat|susen/.test(n)) return R(30,10); if(/kapar|feferon|^ren\b/.test(n)) return R(20,5); if(/mirodj|^nana|persun|bosilj|vlasac|djumbir|aleva|u prahu/.test(n)) return R(10,5); if(/oliv/.test(n)) return R(40,10); return null; }
  if(c==='voce'){ if(/limunov sok|sok od limuna/.test(n)) return R(30,5); if(/^limun|^limet/.test(n)) return R(50,10); if(/avokad/.test(n)) return R(w?100:150,30); if(/dzem|pekmez|marmelad/.test(n)) return R(w?20:30,10); if(/kesten/.test(n)) return R(100,30); if(k>=170) return R(30,10); if(/smokv|brusnic/.test(n)) return R(w?200:250,50); return null; }
  if(c==='slatkisi'){ if(/cokolad/.test(n)&&k>=400) return null; if(/dzem|pekmez|marmelad|^med\b|nutel|eurokrem|eurocrem|milka krem|proteinella|cokoladni krem|krem beli|sirup|secer|melas/.test(n)) return R(w?20:30,5); if(/keks|plazma|piskot/.test(n)) return R(80,10); if(k>=300) return R(w?40:60,10); return R(150,30); }
  if(c==='napici'){ if(k>=300) return R(20,5); return null; }
  if(c==='ostalo'){ if(/kecap|ketchup|bbq|tartar|pesto|salsa/.test(n)) return R(30,5); if(/secer|sirup|dekstroz|stevij|eritritol|ksilitol|zasladjiv/.test(n)) return R(20,5); if(/soja sos|soy sauce/.test(n)) return R(50,5); if(/senf/.test(n)) return R(30,5); if(/sirce|balzamik|ljuti sos/.test(n)) return R(20,5); if(/nutritivni kvasac/.test(n)) return R(30,5); if(/kakao/.test(n)) return R(20,2); if(/aleva|zacin|origano|kari\b|kurkum/.test(n)) return R(10,2); if(/kakao|cimet|biber|lovor|kvasac|prasak za pecivo|soda bikarb|zelatin|skrob|kocka za supu/.test(n)) return R(10,2); if(/biljni kackavalj|vege parmezan|slices/.test(n)) return R(w?50:60,20); return null; }
  return null; }
function stepFix(f){ if(!f||f.cat!=='povrce'||f.pc||f.po||f.pk) return 0; const n=normS(f.gn||f.n||''); if(/kukuruz|maslin|oliv|beli luk|cesnjak/.test(n)) return 0; try{ const x=clsFix(f); if(x&&x.mx<=60) return 0; }catch(e){} return 50; }
function saladPrepFix(day,om){ if(!day||!Array.isArray(day.meals)) return 0; let n=0; day.meals.forEach((m,mi)=>{ if(!m||m.ed||(om!=null&&mi!==om)||!Array.isArray(m.items)) return; if(!m.items.some(it=>String(it.id)==='c566')) return; const p=String(m.prep||''); if(/biraš sam|po izboru:/i.test(p)) return; const oil=m.items.some(it=>isOil(fd(it.id))); m.prep=(p?p.replace(/\s+$/,'')+' ':'')+'Povrće biraš sam: krastavac, paradajz, paprika, kupus, zelena salata ili turšija.'+(oil?'':' Bez dodatog ulja.'); n++; }); return n; }
function hiMan(){ try{ const sx=(draft?.params?.sex||$('ishSex')?.value||$('tdSex')?.value); const kc=+(draft?.params?.kcal||$('ishK')?.value||0); return sx==='m'&&kc>=2400; }catch(e){ return false; } }
function maxG(f){ try{ const x=clsFix(f); if(x) return x.mx; }catch(e){} const v=maxG0(f); try{ if(f&&hiMan()){ const n=normS(f.gn||f.n||''); if(f.cat==='zitarice'&&+f.k>=300&&!/ovsen|musli|kornfleks|pahuljic|brasn/.test(n)) return Math.max(v,150); if(f.cat==='hleb') return Math.max(v,150); } }catch(e){} return v; }
function minG(f){ try{ const x=clsFix(f); if(x) return Math.min(x.mn,x.mx); }catch(e){} if(fishSmall(f)) return 10; return minG0(f); }
function maxG0(f){ if(isDrySoy(f)) return (draft?.params?.sex||$('ishSex')?.value||$('tdSex')?.value)==='m'?80:60; if(isLiver(f)) return 150; if(isSalad(f)) return 100; if(isTomJuice(f)) return 150; if(!f) return 9999; if(isOil(f)) return oilLim().meal; const n=normS(f.gn||f.n); const w=(draft?.params?.sex||$('tdSex')?.value)!=='m';
  if(f.cat==='mahunarke'){ if(/tofu|seitan|tempeh|edamame/.test(n)) return 250; if(/humus/.test(n)) return 60; if(/socivo|pasulj|leblebij|slanutak/.test(n)) return f.k>250?(w?70:90):(w?180:220); return 250; }
  if(f.cat==='meso'&&/salam|sunk|pecenic|prsut|kulen|slanin|mortadel|bresaol|kobasic|virsl|hrenov|cajn|budjol|sudzuk/.test(n)) return w?60:80;
  { const kc=+(draft?.params?.kcal||$('ishK')?.value||0); if(f.cat==='meso'&&isCured(f)) return w?60:80; if(f.cat==='meso') return w?150:250; if(f.cat==='riba') return w?(/losos|tunj|tuna|sardin|incun|dimlj|skus|haring/.test(n)?150:200):300; }
  if(f.cat==='zitarice'){ if(/ovsen/.test(n)) return w?60:80; if(/musli|kornfleks|pahuljic/.test(n)) return w?70:100; return w?80:110; }
  if(f.cat==='hleb') return w?100:130;
  if(/krompir|batat/.test(n)) return w?300:400;
  if(/cokolad/.test(n)) return w?15:20; if(/dzem|med\b|nutel|krem za maz/.test(n)) return w?20:30;
  if(f.cat==='masti') return 20; if(f.cat==='orasasti') return w?30:40;
  if(f.cat==='mlecni'||f.cat==='proteinski proizvodi'){ if(/kackavalj|gauda|parmezan|feta|mocarel|mozzarel|cedar|edamer|trapist|tvrdi/.test(n)) return w?40:60; if(/jogurt|skyr|kefir|grck/.test(n)) return w?150:250; if(/mleko|napitak/.test(n)) return 300; if(/sir|cottage|skut|krem|namaz|quark/.test(n)) return w?100:200; return w?150:250; }
  if(f.cat==='voce'){ if(/suv|susen|urm|smokv|brusnic|grozdic/.test(n)) return 30; return w?200:250; }
  if(f.cat==='povrce'){ if(/beli luk|cesnjak/.test(n)) return 10; if(/praziluk|crni luk|crveni luk|mladi luk|^luk/.test(n)) return 100; if(/kukuruz/.test(n)) return 50; if(/boranij/.test(n)) return 250; if(/grasak/.test(n)) return 250; if(/salata|sveze povrce|zelena salata|rukol|matovilac/.test(n)) return w?150:200; if(/cvekl|pasiran|pelat|paradajz sos/.test(n)) return w?150:200; if(/maslin/.test(n)) return 40; if(/krompir|batat/.test(n)) return w?300:400; return w?150:200; } if(f.cat==='suplementi') return 45; if(f.cat==='jaja') return 9999;
  return 350; }
const WHOLE_FRUIT=/jabuk|krusk|narandz|nektarin|breskv|kivi|grejp|dunj|mango|ananas|lubenic|dinj/;
function minG0(f){ if(!f) return 5; if(f.cat==='povrce'&&/kukuruz/.test(normS(f.gn||f.n||''))) return 20; if(isDrySoy(f)) return 20; if(/sirce|limunov sok|sok od limuna|koncentrat|senf|kecap|soja sos/.test(normS(f.gn||f.n||''))) return 5; if((draft?.params?.anem||$('ishAnem')?.value==='1')&&isRedMeat(f)&&!isLiver(f)) return (draft?.params?.sex||$('ishSex')?.value)==='m'?150:120; if(isLiver(f)) return 100; const n=normS(f.gn||f.n); const w=(draft?.params?.sex||$('tdSex')?.value)!=='m';
  if(f.cat==='voce'){ if(/suv|susen|urm|smokv|dzem|godzi/.test(n)) return 10; if(WHOLE_FRUIT.test(n)) return 100; if(/mandarin|sljiv|kajsij/.test(n)) return 70; if(/suv|susen|urm|smokv/.test(n)) return 10; return 50; }
  if(f.cat==='povrce'){ if(/maslin|luk beli|beli luk|persun|zacin/.test(n)) return 10; return 50; }
  if(/cokolad/.test(n)) return 10; if(/kackavalj|gauda|parmezan|feta|mocarel|mozzarel|cedar|edamer|trapist|tvrdi/.test(n)) return 20; if(f.cat==='suplementi') return 20;
  if(f.cat==='zitarice'&&/kornfleks|musli|pahuljic|ovsen/.test(n)) return 20; if(f.cat==='zitarice'&&/testenin|makaron|spaget|pirinac|kuskus|bulgur|heljd|kinoa|proso|palent|njok/.test(n)) return 40; if(f.cat==='zitarice'||f.cat==='hleb') return 25;
  if((f.cat==='meso'||f.cat==='riba')&&!/salam|sunk|pecenic|prsut|kulen|slanin|mortadel|bresaol|kobasic|virsl|hrenov|cajn|budjol|sudzuk/.test(n)&&!(f.cat==='meso'&&isCured(f))) return w?80:100;
  return 5; }
const isPlainMilk=f=>!!f&&f.cat==='mlecni'&&/mleko/.test(normS(f.gn||f.n||''))&&!/kiselo|prah|kondenz|cokoladn|konzerv|kokosovo/.test(normS(f.gn||f.n||''));
function oatMeal(m){ if(!m||!Array.isArray(m.items)) return 0; const t=normS(m.title||''); if(DOUGH_RX.test(t)||/mug|cookies|cookie|brownie|ciz u|keks|plocic|vafl|burger|falafel|frikadel|crumble|tortilj|sendvic|hleb/.test(t)) return 0; let g=0; m.items.forEach(it=>{ const f=fd(it.id); if(f&&f.cat==='zitarice'&&/ovsen/.test(normS(f.gn||f.n||''))) g+=(+it.g||0); }); return g>=30?g:0; }
const SIDE_DISH_RX=/corb|potaz|supa|musak|pita |pita$|pastet|cufte|variv|gulas|paprikas|pire|salat|tortilj|burek|punjen|sarm|zapec|gratin|rolat|kroket|njok|tepsij/;
function peaMain(m){ return /^grasak|pire\w* od grask|corb|variv|potaz/.test(normS((m&&m.title)||'').trim()); }
function maxX(f,m){ if(!f||!m) return 0; if(f.cat==='povrce'&&/grasak/.test(normS(f.gn||f.n||''))) return peaMain(m)?250:100; const og=oatMeal(m); if(!og) return 0; const n=normS(f.gn||f.n||''); if(isPlainMilk(f)) return Math.round(og*4/10)*10; if(f.cat==='zitarice'&&/kornfleks|corn ?flakes/.test(n)) return 30; if(/^med$|^med |pcelinji med/.test(n)) return 20; return 0; }
function oatFix(day,opt){ let ch=false; (day.meals||[]).forEach((m,mi)=>{ if(!m||m.ed) return; if(opt&&opt.meal!=null&&mi!==opt.meal) return; const og=oatMeal(m); if(!og) return; const ml=m.items.filter(it=>isPlainMilk(fd(it.id))); if(!ml.length) return; const cur=ml.reduce((a,it)=>a+(+it.g||0),0), lo=Math.round(og*3/10)*10, hi=Math.round(og*4/10)*10; if(cur>=lo&&cur<=hi) return; const want=cur<lo?lo:hi; ml[0].g=Math.max(10,want-(cur-(+ml[0].g||0))); ch=true; }); return ch; }
function oatRe(day,tg,opt){ const L=[]; (day.meals||[]).forEach(m=>{ if(!oatMeal(m)) return; m.items.forEach(it=>{ const f=fd(it.id); if(f&&(isPlainMilk(f)||(f.cat==='zitarice'&&/ovsen/.test(normS(f.gn||f.n||''))))){ L.push([it,it.lock]); it.lock=1; } }); }); let ok=false; try{ ok=optimizeDay0(day,tg,opt); }finally{ L.forEach(([it,v])=>{ if(v) it.lock=v; else delete it.lock; }); } return ok; }
function oatHelp(day,tg){ const t=dayMac(day); if(!(t.k<tg.k-TOL.k)) return false; const P=(draft&&draft.params)||{}; const mi=(day.meals||[]).findIndex(m=>m&&!m.ed&&oatMeal(m)); if(mi<0) return false; const m0=day.meals[mi];
  const has=rx=>m0.items.some(it=>{ const f=fd(it.id); return f&&rx.test(normS(f.gn||f.n||'')); }); const ok1=id=>{ const f=fd(id); if(!f) return false; try{ if(typeof dietOk==='function'&&!dietOk(f,day.diet||P.diet||'mrsno')) return false; }catch(e){} return true; };
  const B=()=>!has(/banan/)&&ok1('c7')?normItem({id:'c7',pc:1}):null, M=()=>!P.ir&&!has(/^med$|^med /)&&ok1('c15')?normItem({id:'c15',g:20}):null, K=()=>!P.ir&&P.gluten!=='bez'&&!has(/kornfleks/)&&ok1('c45')?normItem({id:'c45',g:30}):null;
  const sets=[[B],[M],[B,M],[K],[B,K],[M,K],[B,M,K]]; const dist=d=>{ const x=dayMac(d); return Math.abs(x.k-tg.k)/TOL.k+Math.abs(x.p-tg.p)/TOL.p+Math.abs(x.c-tg.c)/TOL.c+Math.abs(x.f-tg.f)/TOL.f; }; let best=null, bd=dist(day)-0.5;
  for(const S of sets){ const add=S.map(fn=>fn()); if(add.some(x=>!x)) continue; const c=JSON.parse(JSON.stringify(day)); add.forEach(x=>c.meals[mi].items.push(x)); c.meals.forEach(m=>m.items.forEach(it=>{ delete it.g0; delete it.pc0; })); let ok=optimizeDay0(c,tg); if(oatFix(c)) ok=oatRe(c,tg); if(ok){ day.meals=c.meals; return true; } const d=dist(c); if(d<bd){ bd=d; best=c; } }
  if(best) day.meals=best.meals; return false; }
function minX(f,m){ try{ if(f&&m&&f.cat==='zitarice'&&/ovsene pahuljice|ovsene$|^ovsene/.test(normS(f.gn||f.n||''))&&oatMeal(m)) return 40; }catch(e){} if(!f) return 0; const n=normS(f.gn||f.n||''), t=normS((m&&m.title)||'');
  if(f.cat==='povrce'&&/krompir|batat/.test(n)&&!/pire|kroket/.test(n)) return SIDE_DISH_RX.test(t)?0:150;
  if((f.cat==='mlecni'||f.cat==='proteinski proizvodi')&&/jogurt|kefir|kiselo mleko|skyr|grck/.test(n)){ if(BAKED_DISH.test(t)||DOUGH_RX.test(t)) return 0; const spread=!!m&&((m.items||[]).some(x=>{ const g=fd(x.id); return g&&/tortilj|lepinj|pita hleb|wrap/.test(normS(g.gn||g.n||'')); })||/tortilj|wrap|sendvic|burger|namaz/.test(t)); return spread?30:50; }
  if(f.cat==='zitarice'&&/rice cake|galet/.test(n)) return 36;
  if(isPlainMilk(f)&&m&&oatMeal(m)) return Math.round(oatMeal(m)*3/10)*10;
  return 0; }
function pcsTxt(f,g){ try{ const pk=f&&f.pk; if(!pk||!pk.s||!g) return ''; const sz=[...pk.s].sort((a,b)=>b-a).find(z=>g%z===0&&g/z<=10); if(!sz) return ''; const k=g/sz, F={'kriška':['kriška','kriške','kriški'],'galeta':['galeta','galete','galeta'],'čašica':['čašica','čašice','čašica'],'kom':['kom','kom','kom'],'tortilja':['tortilja','tortilje','tortilja'],'kriska':['kriška','kriške','kriški']}[pk.n]; if(!F) return k+' × '+pk.n; const i=k%10===1&&k%100!==11?0:(k%10>=2&&k%10<=4&&(k%100<10||k%100>=20)?1:2); return k+' '+F[i]; }catch(e){ return ''; } }
const NUT_OK_RX=/salat|kas|ovsen|jogurt|skyr|smuti|bowl|cinij|puding|griz|palacink|musli|granol|dezert|kolac|chia|cia |banan|krem|ciz|sladoled|vafl|mafin/;
const NUT_W='(orah|orasi|badem|lešnik|lesnik|indijsk|kikiriki|pistać|pistac|orašast|orasast|brazilsk|semenk|golic)';
function nutPrepFix(day,om){ if(!day||!Array.isArray(day.meals)) return 0; let n=0;
  const RX=new RegExp('(,?\\s*(pa|i|zatim|na kraju)?\\s*)(pospi|pospite|posipaj|posuti|posut[aoi]?|odozgo[^.;,]{0,20}|preko)\\s+((seckan|mleven|izlomljen|krupno|sitno|tucan|pečen|pecen)[^\\s.;,]*\\s+){0,2}'+NUT_W+'[^.;,]*','gi');
  day.meals.forEach((m,mi)=>{ if(m&&m.ed) return; if(om!=null&&mi!==om) return; if(!m||!m.prep||NUT_OK_RX.test(normS(m.title||''))) return; const before=String(m.prep); if(!RX.test(before)){ RX.lastIndex=0; return; } RX.lastIndex=0;
    const nuts=(m.items||[]).map(it=>fd(it.id)).filter(f=>f&&(f.cat==='orasasti'||/semenk|golic/.test(normS(f.gn||f.n||'')))).map(f=>dispName(f)); const who=nuts.length?nuts.join(' i '):'Orašaste';
    let t=before.replace(RX,'').replace(/\s+([.,;])/g,'$1').replace(/,\s*\./g,'.').replace(/\.(\s*\.)+/g,'.').replace(/\s{2,}/g,' ').trim(); if(t&&!/[.!?]$/.test(t)) t+='.';
    m.prep=(t?t+' ':'')+who.charAt(0).toUpperCase()+who.slice(1)+' pojedi uz obrok.'; n++; }); return n; }
function fruitPrepFix(day,om){ if(!day||!Array.isArray(day.meals)) return 0; let n=0;
  day.meals.forEach((m,mi)=>{ if(m&&m.ed) return; if(om!=null&&mi!==om) return; if(!m||!Array.isArray(m.items)) return; const t=normS(m.title||''); if(NUT_OK_RX.test(t)||DOUGH_RX.test(t)) return; const fs=m.items.map(it=>fd(it.id)).filter(Boolean); if(!fs.some(f=>f.cat==='meso'||f.cat==='riba'||fam(f)==='jaja')) return;
    const fr=fs.filter(f=>f.cat==='voce'&&!/limun|limet|avokad|maslin|sirce|dzem|sok/.test(normS(f.gn||f.n||''))); if(!fr.length) return; if(/posle obroka|nakon obroka|za desert|kao desert/.test(normS(m.prep||''))) return;
    let pr=String(m.prep||'').trim(); if(pr&&!/[.!?]$/.test(pr)) pr+='.'; m.prep=(pr?pr+' ':'')+'Voće ('+fr.map(f=>dispName(f).toLowerCase()).join(', ')+') pojedi posle obroka.'; n++; }); return n; }
let _recMk=null,_recMkN=-1; function recHasMilk(title){ const n=RECIPES.length+recipesx.length; const K=t=>normS(t||'').replace(/[^a-z0-9]+/g,' ').trim(); if(!_recMk||_recMkN!==n){ _recMk={}; [...RECIPES,...recipesx].forEach(r=>{ const k=K(r.t); if(k.length>3) _recMk[k]=(r.x||[]).some(it=>isPlainMilk(fd(String(it.id))))||/mlek/.test(normS(r.i||'')); }); _recMkN=n; } const k=K(title); if(!k) return null; if(k in _recMk) return _recMk[k]; for(const t in _recMk){ if(t.length>=12&&(k.startsWith(t)||t.startsWith(k)&&k.length>=12)) return _recMk[t]; } return null; }
function milkFix(day,om){ if(!day||day.tpl||day.man||!Array.isArray(day.meals)) return 0; if(/mlek/.test(normS((draft&&draft.params&&draft.params.note)||''))) return 0; let n=0; day.meals.forEach((m,mi)=>{ if(!m||m.ed||(om!=null&&mi!==om)||!oatMeal(m)) return; if(recHasMilk(m.title)) return; const b=m.items.length; m.items=m.items.filter(it=>it.lock||it.man||!isPlainMilk(fd(it.id))); if(m.items.length<b){ n++; if(m.prep) m.prep=m.prep.replace(/mlekom/gi,'vodom').replace(/mleku/gi,'vodi').replace(/mleka/gi,'vode').replace(/mleko/gi,'vodu'); } }); return n; }
function eggMeatFix(day,om){ if(!day||day.tpl||day.man||!Array.isArray(day.meals)) return 0; let n=0; const w=(draft?.params?.sex||$('ishSex')?.value||$('tdSex')?.value)!=='m';
  const pick=()=>{ if(FMAP['c217']&&!FMAP['c217'].deleted) return FMAP['c217']; const L=Object.values(FMAP).filter(f=>f&&f.cat==='meso'&&isCured(f)&&/pilec|curec/.test(normS(f.gn||f.n||''))&&/prsa|grudi/.test(normS(f.gn||f.n||''))); return L.sort((a,b)=>(b.cr||0)-(a.cr||0)||(b.use||0)-(a.use||0))[0]||null; };
  day.meals.forEach((m,mi)=>{ if(m&&m.ed) return; if(om!=null&&mi!==om) return; if(!m||!Array.isArray(m.items)||BAKED_DISH.test(normS(m.title||''))) return; const fs=m.items.map(it=>fd(it.id)).filter(Boolean); if(!fs.some(f=>isWholeEgg(f)||isEggWhite(f))) return; if(!m.items.some(it=>{ const f=fd(it.id); return f&&isFreshMeat(f)&&!it.lock; })) return;
    const c=pick(); if(!c) return; const had=fs.some(isCured); m.items=m.items.filter(it=>{ const f=fd(it.id); return !(f&&isFreshMeat(f)&&!it.lock); }); if(!had){ const x=normItem({id:String(c.id),g:w?50:70}); if(x) m.items.push(x); }
    const tur=/curec/.test(normS(c.gn||c.n||'')), ins=tur?'ćurećim prsima':'pilećim prsima', nom=tur?'ćureća prsa':'pileća prsa', RX=/(sa\s+)?(pilet[^\s,]*|pileć[^\s,]*\s+(file[^\s,]*|bel[^\s,]*\s+mes[^\s,]*|mes[^\s,]*)|ćuret[^\s,]*|curet[^\s,]*|junet[^\s,]*|svinjet[^\s,]*|mleven[^\s,]*\s+mes[^\s,]*|biftek[^\s,]*)/i;
    m.title=String(m.title||'').replace(RX,(x,sa)=>sa?sa+ins:nom); if(m.prep) m.prep=String(m.prep).replace(new RegExp(RX.source,'gi'),(x,sa)=>sa?sa+ins:nom); n++; });
  if(n){ try{ toast('Uz jaja je bilo sveže meso, zamenjeno je suhomesnatim. Pogledaj taj obrok.'); }catch(e){} } return n; }
try{ window.__ishT={cls:f=>({cur:isCured(f),proc:isProc(f),fresh:isFreshMeat(f),sal:isSalad(f),oil:isOil(f),whey:isWhey(f),milk:isPlainMilk(f),mx:maxG(f),mn:minG(f),ps:portionSet(f)}),dr:()=>draft,mcopy:k=>ishMealCopy(k),tplBuildDay:(a,b)=>tplBuildDay(a,b),tplLoad:()=>tplLoad(),tplAll:()=>TPL,optimizeDay:(d,t,o)=>optimizeDay(d,t,o),minX,eggMeatFix,nutPrepFix,fruitPrepFix,pcsTxt,fd:id=>fd(id),dayIssues:(...a)=>dayIssues(...a),dayMac:d=>dayMac(d),all:()=>Object.values(FMAP),setDraft:v=>{ draft=v; },appDay:(...a)=>appDay(...a),appAll:()=>appAll(),likeStems:p=>likeStems(p),tgOf:p=>tgOf(p),sideIssue:(d,p)=>sideIssue(d,p),noteSnack:()=>noteSnack(),setSlots:a=>ishSetSlots(a),slots:()=>ishSlotSel.slice()}; }catch(e){}
function bounds(it,m){ const f=fd(it.id); const mnX=minX(f,m);
  if(f.pc||f.po){ const p0=it.pc0??it.pc; const w=(draft?.params?.sex||$('tdSex')?.value)!=='m'; const capP=f.cat==='voce'?((m&&oatMeal(m)&&/banan/.test(normS(f.gn||f.n||'')))?1:2):f.cat==='jaja'?(w?4:6):99; if(f.cat==='jaja'&&!/belan/.test(normS(f.n))){ const mn=w?(p0<=1?1:2):(p0<=2?Math.max(1,p0):3), mx=w?3:5; if(it.pc>mx){ it.pc=mx; if(!f.po) it.g=mx*f.pc; } if(it.pc<mn){ it.pc=mn; if(!f.po) it.g=mn*f.pc; } return {pc:true,min:mn,max:mx}; } return {pc:true,min:Math.max(1,Math.min(p0,capP)-2),max:Math.max(1,Math.min(p0+2,capP))}; }
  if(isWhey(f)){ const w=(draft?.params?.sex||$('tdSex')?.value)!=='m'; const set=w?[20,30]:[30,40]; if(!set.includes(it.g)) it.g=set.reduce((b,v)=>Math.abs(v-it.g)<Math.abs(b-it.g)?v:b,set[0]); return {set}; }
  if(isOil(f)){ const set=OIL_STEPS.filter(v=>v<=maxG(f)); if(!set.includes(it.g)) it.g=set.reduce((b,v)=>Math.abs(v-it.g)<Math.abs(b-it.g)?v:b,set[0]); return {set}; }
  const g0=it.g0??it.g; if(pudTopG(f,g0)){ const set=[50,60,70,80,90,100,110,120]; if(!set.includes(it.g)) it.g=set.reduce((b,v)=>Math.abs(v-it.g)<Math.abs(b-it.g)?v:b,set[0]); return {set}; } const pv=pkVals(f); if(pv){ const gs=pkSnap(f,g0); it.g=pkSnap(f,it.g); const capP=maxG(f); let set=pv.filter(v=>v>=gs*0.45&&v<=gs*2.2+1&&v<=Math.max(capP,pv[0])); if(!set.includes(gs)) set.push(gs); if(!set.includes(it.g)) set.push(it.g); if(mnX){ const up=pv.filter(v=>v>=mnX); let s2=set.filter(v=>v>=mnX); if(!s2.length&&up.length) s2=[up[0]]; if(s2.length){ set=s2; if(it.g<mnX) it.g=set.slice().sort((a,b)=>a-b)[0]; } } return {set:set.sort((a,b)=>a-b)}; }
  { const ps0=portionSet(f); if(ps0){ const mnp=minG(f); let ps=ps0.filter(v=>v>=mnp); if(!ps.length) ps=[ps0[ps0.length-1]]; if(!ps.includes(it.g)) it.g=ps.reduce((b,v)=>Math.abs(v-it.g)<Math.abs(b-it.g)?v:b,ps[0]); return {set:ps}; } }
  const cap=Math.min(maxG(f),maxX(f,m)||Infinity); if(it.g>cap) it.g=rndG(cap); const mn=Math.min(Math.max(minG(f),mnX||0),cap); if(it.g<mn) it.g=rndG(mn); const g0c=Math.max(Math.min(g0,cap),mn); let lo=Math.max(5,mn,g0c*0.5), hi=Math.min(g0c*1.8+10,cap); if(hi<lo) hi=lo; { const st=f.st||stepFix(f); if(st){ const L=Math.max(st,Math.ceil(lo/st)*st), H=Math.max(L,Math.floor(hi/st)*st); it.g=Math.min(H,Math.max(L,Math.round(it.g/st)*st)); return {lo:L,hi:H,st}; } }
  const cap2={masti:25,orasasti:40,suplementi:50}[f.cat]; if(cap2) hi=Math.min(hi,Math.max(cap2,g0c));
  if(f.cat==='povrce') lo=Math.max(lo,Math.min(g0,50));
  // Zaokruživanje kao što ga treneri rade rukom (Milan, 22.12.): od 20 g naviše samo desetice, a voće, mleko i jogurt od 100 g naviše u koracima od 50 g.
  { const st=genStep(f,g0c,hi); if(st){ const L=Math.max(st,Math.ceil(lo/st)*st), H=Math.max(L,Math.floor(hi/st)*st); it.g=Math.min(H,Math.max(L,Math.round(it.g/st)*st)); return {lo:L,hi:H,st}; } }
  return {lo,hi}; }
function genStep(f,g0,hi){ try{ if(!f||f.pc||f.po||f.pk) return 0; const n=normS(f.gn||f.n||''); if(g0>=100&&((f.cat==='voce'&&!/suv|susen|urm|smokv|dzem|godzi/.test(n))||isPlainMilk(f)||(f.cat==='mlecni'&&/jogurt|kefir|kiselo mleko/.test(n)&&!isSkyr(f)&&!/grck|grcki|greek/.test(n)))) return 50; return hi>=20?10:0; }catch(e){ return 0; } }
function famSide(rec){ const t=normS(rec&&rec.t||''); if(/corb|podvarak|cufte|pljeskavic|salat/.test(t)) return null; if(/sarma/.test(t)) return fd('c30')?{id:'c30',g:100}:null; return fd('c566')?{id:'c566',g:100}:null; }
function famFix(day,tg){ if(!day||!day.meals) return; day.meals.forEach(m=>{ if(!isFamTitle(m.title)) return; const solo=[], pot=[]; m.items.forEach(it=>{ const f=fd(it.id); if(f&&FAM_SOLO.test(dispName(f))) solo.push(it); else pot.push(it); }); if(!m.ed) m.items.forEach(it=>{ const f=fd(it.id); if(!f||it.ed) return; if(starchGroup(f)==='hleb'&&!f.po&&!f.pc){ if(it.g>FAM_BREAD) it.g=FAM_BREAD; it.lock=1; } else if(String(it.id)==='c566'){ if(it.g<100) it.g=100; it.lock=1; } }); if(!pot.length||pot.every(it=>it.lock)) return;
  const key=t=>normS(t||'').replace(/porodicni rucak\s*$/,'').replace(/[^a-z0-9]+/g,' ').trim(); const k=key(m.title); const rec=famRecs().find(r=>key(r.t)===k)||famRecs().find(r=>{ const a=key(r.t); return a.length>=8&&(k.startsWith(a)||a.startsWith(k)&&k.length>=8); });
  if(!rec||!(rec.x||[]).length){ pot.forEach(it=>{ it.lock=1; }); return; }
  const kc=L=>L.reduce((a,it)=>a+(itemMac(it).k||0),0); { const ids=new Set(rec.x.map(x=>String(x.id))); solo.length=0; m.items.forEach(it=>{ const f=fd(it.id); if(f&&!ids.has(String(it.id))&&FAM_SOLO.test(dispName(f))) solo.push(it); }); } const rx=rec.x.filter(x=>fd(x.id)), rk=kc(rx.map(x=>normItem({id:String(x.id),g:x.g,pc:x.pc})||{id:x.id,g:0})); if(!rk) return; let fc=(kc(pot)||rk)/rk, famT=0; if(tg&&tg.k){ const sl=day.meals.map(x=>x.slot), sh=shares(sl)[m.slot]||0.35; famT=sh*tg.k-kc(solo); fc=famT/rk; } rx.forEach(x=>{ const f=fd(x.id); if(f&&x.g&&(f.cat==='meso'||f.cat==='riba'||starchGroup(f))){ const mx=maxG(f); if(mx&&mx<9999) fc=Math.min(fc,mx/x.g); } }); fc=Math.max(0.75,Math.min(2.25,Math.floor(fc*4+1e-6)/4));
  const fo=Math.max(1,fc), rnd=(g,st)=>Math.max(st,Math.round(g/st)*st), kindF=f=>(f.cat==='meso'||f.cat==='riba')?'m':(starchGroup(f)&&starchGroup(f)!=='hleb')?'s':'o', kd={};
  const its=rx.map(x=>{ const f=fd(x.id), n=normItem({id:String(x.id),g:x.g,pc:x.pc}); if(!n) return null; const K=kindF(f), k=K==='m'?fc:fo; kd[n.id]=K; if(f.po||f.pc){ n.pc=Math.max(1,Math.round((x.pc||n.pc||1)*k)); if(!f.po&&f.pc) n.g=n.pc*f.pc; } else { const g=(x.g||n.g||0)*k; n.g=K==='m'?rnd(g,10):K==='s'?(starchGroup(f)==='krompir'?rnd(g,50):rnd(g,5)):(f.cat==='povrce'&&g>=100?Math.ceil(g/50-1e-6)*50:rnd(g,5)); } n.lock=1; return n; }).filter(Boolean);
  if(famT){ const s1=its.find(n=>kd[n.id]==='s'&&!(fd(n.id).po||fd(n.id).pc)); if(s1){ const f=fd(s1.id), st=starchGroup(f)==='krompir'?50:5, rg=(rx.find(x=>String(x.id)===String(s1.id))||{}).g||s1.g, mx=starchGroup(f)==='krompir'?Math.min(400,Math.max(300,rg*2)):Math.min(maxG(f)||9999,rg*2); let gd=0; while(gd++<40&&s1.g+st<=mx&&kc(its)+(f.k*st/100)/2<=famT) s1.g+=st; } }
  { const side=famSide(rec); const hasVeg=solo.some(it=>{ const f=fd(it.id); return f&&(f.cat==='povrce'||/salat/i.test(dispName(f))); }); if(side&&!hasVeg){ const n=normItem({id:side.id,g:side.g}); if(n){ n.g=side.g; n.lock=1; solo.push(n); } } }
  m.items=[...its,...solo]; }); }
const BREAD_DISH=/sarm|paprik|musak|corb|podvarak|prebranac|potaz|gulas|paprikas|djuvec|pasulj|grasak sa/;
function breadHelp(day,tg){ const t=dayMac(day); if(!(t.k<tg.k-TOL.k&&t.c<tg.c-TOL.c/2)) return false; const P=(draft&&draft.params)||{}; if(P.ir) return false; const idB=P.gluten==='bez'?'c667':'c27'; if(!fd(idB)) return false;
  const mi=day.meals.findIndex(m=>m&&!m.ed&&m.slot!=='d'&&MAIN_SLOTS.includes(m.slot)&&BREAD_DISH.test(normS(m.title||''))&&!(m.items||[]).some(it=>{ const f=fd(it.id); return f&&starchGroup(f)==='hleb'; })); if(mi<0) return false;
  const dist=d=>{ const x=dayMac(d); return Math.abs(x.k-tg.k)/TOL.k+Math.abs(x.p-tg.p)/TOL.p+Math.abs(x.c-tg.c)/TOL.c+Math.abs(x.f-tg.f)/TOL.f; }; let best=null, bd=dist(day)-0.5;
  for(const g of (isFamTitle(day.meals[mi].title)?[FAM_BREAD]:[50,75,100])){ const c=JSON.parse(JSON.stringify(day)); const b=normItem({id:idB,g}); if(!b) return false; c.meals[mi].items.push(b); c.meals.forEach(m=>m.items.forEach(it=>{ delete it.g0; delete it.pc0; })); const ok=optimizeDay0(c,tg); if(ok){ day.meals=c.meals; return true; } const d=dist(c); if(d<bd){ bd=d; best=c; } }
  if(best) day.meals=best.meals; return false; }
const LEAN=[[/grck|greek|griech/,'c531',2.5],[/kiselo mleko/,'c234',1.5],[/^mleko|^kozje mleko/,'c193',2.5],[/jogurt|kefir/,'c28',2],[/mladi sir|cottage|svjezi sir|sveži sir|svezi sir/,'u1016',2.5],[/pavlak/,'c86',15],[/feta/,'c376',19],[/mocarel|mozzarel/,'u1028',18]];
function fatHelp(day,tg){ const t=dayMac(day); if(!(t.f>tg.f+TOL.f)) return false; const c=JSON.parse(JSON.stringify(day)); let n=0; c.meals.forEach(m=>{ if(!m||m.ed) return; m.items.forEach(it=>{ if(it.lock||it.man) return; const f=fd(it.id); if(!f||(f.cat!=='mlecni'&&f.cat!=='proteinski proizvodi')) return; const nm=normS(f.gn||f.n||''); const L=LEAN.find(x=>x[0].test(nm)); if(!L||!fd(L[1])||String(it.id)===L[1]||!(+f.f>L[2])) return; if(/protein|skyr|sojin|ovsen|badem|biljn/.test(nm)) return; it.id=L[1]; delete it.g0; delete it.pc0; delete it.pc; n++; }); }); if(!n) return false;
  const dist=d=>{ const x=dayMac(d); return Math.abs(x.k-tg.k)/TOL.k+Math.abs(x.p-tg.p)/TOL.p+Math.abs(x.c-tg.c)/TOL.c+Math.abs(x.f-tg.f)/TOL.f; }; const ok=optimizeDay0(c,tg); if(ok||dist(c)<dist(day)-0.3){ day.meals=c.meals; return ok; } return false; }
function optimizeDay(day,tg,opt){ let ok=optimizeDay0(day,tg,opt); try{ if(day&&!day.man&&oatFix(day,opt)) ok=oatRe(day,tg,opt); }catch(e){ console.error(e); } try{ if(!ok&&day&&!day.man&&!(opt&&opt.meal!=null)&&fatHelp(day,tg)) ok=true; }catch(e){ console.error(e); } if(ok||!day||day.man||day.tpl||(opt&&opt.meal!=null)) return ok; try{ if(oatHelp(day,tg)) return true; }catch(e){ console.error(e); } try{ if(breadHelp(day,tg)) return true; }catch(e){ console.error(e); } return ok; }
function optimizeDay0(day,tg,opt){ try{ famFix(day,tg); }catch(e){} { const om=opt&&opt.meal!=null?opt.meal:null; try{ eggMeatFix(day,om); }catch(e){ console.error(e); } try{ saladPrepFix(day,om); }catch(e){ console.error(e); } try{ milkFix(day,om); }catch(e){ console.error(e); } try{ nutPrepFix(day,om); }catch(e){ console.error(e); } try{ fruitPrepFix(day,om); }catch(e){ console.error(e); } }
  const sh=shares(day.meals.map(m=>m.slot)); const onlyMeal=opt&&opt.meal!=null?opt.meal:null;
  day.meals.forEach((m,mi)=>m.items.forEach(it=>{ const f=fd(it.id); if(f&&isTomJuice(f)&&!it.lock&&(onlyMeal==null||mi===onlyMeal)&&it.g>150) it.g=150; }));
  const isFixed=(it,f,mi)=>it.lock||f.cat==='slatkisi'||f.cat==='napici'||(onlyMeal!=null&&mi!==onlyMeal);
  const items=[]; day.meals.forEach((m,mi)=>m.items.forEach(it=>{ const f=fd(it.id); if(!f) return; if(isFixed(it,f,mi)){ return; } if(f.pc||f.po){ if(it.pc0==null) it.pc0=it.pc; } else if(it.g0==null) it.g0=it.g; const b=bounds(it,m);
    if(/palacink|pancake/.test(normS(m.title))){ const w=(draft?.params?.sex||$('tdSex')?.value)!=='m'; if(b.pc&&fam(f)==='jaja'&&!/belan/.test(normS(f.n))){ const cp=w?2:3; b.max=Math.min(b.max,cp); b.min=Math.min(b.min,cp); if(it.pc>cp){ it.pc=cp; if(!f.po) it.g=cp*f.pc; } } else if(!b.pc&&!b.set&&(f.cat==='zitarice'||/brasn|smesa/.test(normS(f.gn||f.n)))){ const cp=w?60:80; b.hi=Math.min(b.hi,cp); b.lo=Math.min(b.lo,cp); if(it.g>cp) it.g=cp; } }
    if(doughLocked(m,it)){ if(b.pc){ b.min=b.max=it.pc; } else if(b.set){ b.set=[it.g]; } else { const g0=it.g0??it.g; b.lo=Math.max(b.lo,rndG(g0*0.9)); b.hi=Math.min(b.hi,rndG(g0*1.1)); if(b.hi<b.lo) b.hi=b.lo; it.g=Math.max(b.lo,Math.min(b.hi,it.g)); } }
    if(isSkyr(f)&&!b.pc){ const ss=skyrSet(m,it); if(!ss.includes(it.g)) it.g=ss.reduce((x,v)=>Math.abs(v-it.g)<Math.abs(x-it.g)?v:x,ss[0]); delete b.lo; delete b.hi; delete b.st; b.set=ss; }
    if(isWhey(f)&&b.set&&MAIN_SLOTS.includes(m.slot)&&m.items.some(o=>{ const g=fd(o.id); return g&&g.cat==='zitarice'; })){ b.set=b.set.filter(v=>v>=20); if(!b.set.includes(it.g)) it.g=b.set.reduce((x,v)=>Math.abs(v-it.g)<Math.abs(x-it.g)?v:x,b.set[0]); }
    items.push({it,mi,b,f}); }));
  if(!items.length) return false;
  const fixed={k:0,p:0,c:0,f:0}, fixedMeal=day.meals.map(()=>0), fixedMP=day.meals.map(()=>0); const mainM=day.meals.map(m=>MAIN_SLOTS.includes(m.slot)); day.meals.forEach((m,mi)=>m.items.forEach(it=>{ const f=fd(it.id); if(f&&isFixed(it,f,mi)){ const q=itemMac(it); fixed.k+=q.k; fixed.p+=q.p; fixed.c+=q.c; fixed.f+=q.f; fixedMeal[mi]+=q.k; fixedMP[mi]+=q.p; } }));
  const per=items.map(x=>{ const f=x.f; const u=x.b.pc?(f.po?1:f.pc/100):0.01; return {k:f.k*u,p:f.p*u,c:f.c*u,f:f.f*u}; });
  const q0=items.map(x=>x.b.pc?x.it.pc0:x.it.g0);
  const mealT=day.meals.map(m=>tg.k*(sh[m.slot]||0));
  const OL=oilLim({kcal:tg.k,sex:draft?.params?.sex}); const oilDay=OL.day; const oilIx=items.map((x,i)=>isOil(x.f)?i:-1).filter(i=>i>=0); let oilFixed=0; day.meals.forEach((m,mi)=>m.items.forEach(it=>{ const f=fd(it.id); if(f&&isOil(f)&&isFixed(it,f,mi)) oilFixed+=+it.g||0; }));
  const h=(d,t)=>{ const a=Math.abs(d)/t; return a*a+(a>1?25*(a-1)*(a-1):0); };
  // Proteini po glavnom obroku i ujednačenost (Milan, 22.12.) važe u samom doterivanju gramaža, pa isto rade šablon, aplikacija i Claude.
  const FMIN=fatFloor(tg);
  const PMIN=protMealMin({p:tg.p})||20, mainHas=day.meals.map(m=>MAIN_SLOTS.includes(m.slot)&&!!(m.items&&m.items.length)&&!m.ed&&!m.fx);
  function cost(v){ let s0=0; let K=fixed.k,P=fixed.p,C=fixed.c,F=fixed.f; const mk=fixedMeal.slice(), mp=fixedMP.slice();
    for(let i=0;i<v.length;i++){ const u=per[i],q=v[i]; K+=u.k*q; P+=u.p*q; C+=u.c*q; F+=u.f*q; mk[items[i].mi]+=u.k*q; mp[items[i].mi]+=u.p*q; }
    for(let j=0;j<mp.length;j++) if(mainM[j]&&mp[j]<PMIN){ const r=(PMIN-mp[j])/3; s0+=2*r*r; }
    { let lo=1e9,hi=-1e9,nn=0; for(let j=0;j<mp.length;j++) if(mainHas[j]){ nn++; if(mp[j]<lo) lo=mp[j]; if(mp[j]>hi) hi=mp[j]; } if(nn>=2&&hi-lo>PROT_SPREAD){ const r=(hi-lo-PROT_SPREAD)/5; s0+=1.5*r*r; } }
    let s=s0+h(P-tg.p,5)+h(C-tg.c,25)+h(F-tg.f,7.5)+h(K-tg.k,50); if(FMIN&&F<FMIN){ const r=(FMIN-F)/3; s+=2*r*r; }
    for(let j=0;j<mk.length;j++) if(mealT[j]>0){ const r=(mk[j]-mealT[j])/(0.3*mealT[j]); s+=0.12*r*r; }
    for(let i=0;i<v.length;i++) if(q0[i]>0){ const r=(v[i]-q0[i])/q0[i]; s+=0.06*r*r; }
    if(oilIx.length){ let o=oilFixed; oilIx.forEach(i=>o+=v[i]); if(o>oilDay) s+=1000*(o-oilDay); else if(o>OL.soft) s+=4*(o-OL.soft); }
    return s; }
  const moves=(i,q)=>{ const b=items[i].b,o=[]; if(b.set){ const j=b.set.indexOf(q); if(j>0) o.push(b.set[j-1]); if(j>=0&&j<b.set.length-1) o.push(b.set[j+1]); return o; } if(b.pc){ if(q+1<=b.max) o.push(q+1); if(q-1>=b.min) o.push(q-1); } else { const up=b.st||(q>=100?10:5), dn=b.st||(q>100?10:5); if(q+up<=b.hi) o.push(q+up); if(q-dn>=b.lo) o.push(q-dn); } return o; };
  let val=items.map(x=>x.b.pc?x.it.pc:x.it.g), best=cost(val);
  for(let n=0;n<800;n++){ let bc=best,bv=null;
    for(let i=0;i<val.length;i++) for(const q of moves(i,val[i])){ const v=val.slice(); v[i]=q; const c=cost(v); if(c<bc-1e-9){ bc=c; bv=v; } }
    if(!bv) for(let i=0;i<val.length;i++) for(const qi of moves(i,val[i])) for(let j=i+1;j<val.length;j++) for(const qj of moves(j,val[j])){ const v=val.slice(); v[i]=qi; v[j]=qj; const c=cost(v); if(c<bc-1e-9){ bc=c; bv=v; } }
    if(!bv) break; val=bv; best=bc; }
  items.forEach((x,i)=>{ if(x.b.pc){ x.it.pc=val[i]; if(!x.f.po) x.it.g=val[i]*x.f.pc; } else x.it.g=val[i]; });
  return inTol(dayMac(day),tg);
}

// ---- questionnaire ----
function qLabel(q){ return `${q.nm||q.em||'?'}${q.d?' · '+dmy(q.d):''}${q.ig?' · '+String(q.ig).replace(/^@?/,'@').slice(0,25):''}`; }
function qHit(q,term){ if(!term) return true; const t=normS((q.nm||'')+' '+(q.em||'')+' '+(q.em2||'')+' '+(q.ig||'')); return term.split(' ').every(x=>t.includes(x)); }
function qMatches(name){ const t=normS(name).split(' ').filter(x=>x.length>=3); if(!t.length||!QRESP) return []; return QRESP.map((q,i)=>({q,i})).filter(({q})=>{ const qw=normS((q.nm||'')+' '+(q.em||'')+' '+(q.em2||'')+' '+(q.ig||'')).split(/[^a-z0-9]+/).filter(Boolean); return t.every(x=>qw.some(w=>w.startsWith(x))); }); }
function ishKl(){ const n=normS($('ishClient').value||''); if(!n||typeof klijenti==='undefined') return null; return klijenti.find(x=>!x.arch&&normS(x.name||'')===n)||klijenti.find(x=>normS(x.name||'')===n)||null; }
function ishUpitK(){ const k=ishKl(); return k&&k.upit&&k.upit.done?k:null; }
const ISH_UP='Iz upitnika u aplikaciji:';
function ishApplyUpit(k){ const u=k.upit; if(!u) return; const num=v=>{ const m=String(v==null?'':v).replace(',','.').match(/\d+(\.\d+)?/); return m?+m[0]:0; };
  const w=num(u.tez), h=num(u.vis), g=num(u.god); if(w>=35&&w<=250){ $('ishKg').value=w; $('tdW').value=w; } if(h>=140&&h<=215) $('tdH').value=h; if(g>14&&g<90) $('tdAge').value=g;
  if(k.sex) ishSetSex(k.sex,''); else if(u.pol) ishSetSex(u.pol==='Muški'?'m':'z','');
  if(u.whey) $('ishWhey').value=/^\s*ne/i.test(String(u.whey))?'ne':'da';
  if($('ishBf')){ $('ishBf').value=/^slan/i.test(String(u.dorucak||''))?'slan':/^sladak/i.test(String(u.dorucak||''))?'sladak':''; }
  const n=parseInt(String(u.obroci||'').match(/\d/)?.[0]||'0'); const map={2:['d','v'],3:['d','r','v'],4:['d','r','u2','v'],5:['d','u1','r','u2','v'],6:['d','u1','r','u2','v','u3']}; if(map[n]) ishSetSlots(map[n]);
  if(window.upitSmernice){ const t=upitSmernice(k), ta=$('ishNote'), v=ta.value.trim(); if(t){ const i=v.indexOf(ISH_UP); ta.value=(i>=0?v.slice(0,i).trim():v)+((i>=0?v.slice(0,i).trim():v)?'\n\n':'')+t; ishSmInfo(); } } setTimeout(ishDetectHashi,0); }
function ishSrc(){ const el=$('ishSrc'); if(!el) return; const nm=$('ishClient').value.trim(); if(!nm){ el.innerHTML=''; return; } const k=ishKl(), up=ishUpitK(), q=curQ(); let h='';
  if(up) h=`<b>Podaci su iz upitnika u aplikaciji</b>${up.upit.at?', popunjen '+dmy(toStr(new Date(up.upit.at))):'.'}`+(up.upitAsk?' Zatražen je novi upitnik, čim ga klijent popuni koristiće se on.':'');
  else if(q) h=`<b>Podaci su iz starog Google upitnika</b>${q.d?', od '+dmy(q.d):'.'} Klijent još nije popunio upitnik u aplikaciji.`;
  else if(ishPrevList.length) h=`<b>Nema upitnika.</b> Postoji jelovnik od ranije, kreni od njega. <button type="button" class="ghost small" data-pp="0:copy" style="padding:2px 8px">Prilagodi postojeći</button>`;
  else h=`<b>Nema upitnika ni ranijeg jelovnika.</b> ${k?'Zatraži od klijenta da popuni upitnik u aplikaciji, ili':'Klijent nije u bazi,'} upiši sve u napomenu.`;
  el.className='hint'; el.style.cssText='margin:0 0 8px;border-left:3px solid '+(up?'var(--green,#2e9e5b)':q?'var(--amber,#d99a1c)':'var(--red,#d9534f)')+';padding-left:8px'; if(el.dataset.h!==h){ el.dataset.h=h; el.innerHTML=h; } }
function ishFillQ(sel){ const s=$('ishQ'); if(!s) return; if(!QRESP){ s.innerHTML='<option value="">Učitavam upitnike...</option>'; return; }
  const term=normS($('ishQSearch')?.value||''); const m=term?[]:qMatches($('ishClient').value); const mi=new Set(m.map(x=>x.i)); const cur=sel!==undefined?sel:s.value; const hits=QRESP.map((q,i)=>({q,i})).filter(({q,i})=>!mi.has(i)&&qHit(q,term));
  s.innerHTML=`<option value="">— bez upitnika —</option>`+(m.length?`<optgroup label="Odgovara imenu">${m.map(({q,i})=>`<option value="${i}">${esc(qLabel(q))}</option>`).join('')}</optgroup>`:'')+`<optgroup label="${term?'Pronađeno ('+hits.length+')':'Svi upitnici ('+QRESP.length+')'}">${hits.map(({q,i})=>`<option value="${i}">${esc(qLabel(q))}</option>`).join('')}</optgroup>`;
  if(term&&hits.length&&(cur===''||cur==null||!hits.some(h=>String(h.i)===String(cur)))){ s.value=String(hits[0].i); ishRenderQ(); ishRenderPrev(); return; }
  if(cur!==''&&cur!=null&&QRESP[cur]) s.value=String(cur); else if(m.length&&!ishUpitK()) { s.value=String(m[0].i); ishApplyQ(QRESP[m[0].i]); }
  ishRenderQ(); ishRenderPrev(); }
function curQ(){ const v=$('ishQ')?.value; return v!==''&&QRESP?QRESP[+v]:null; }
const Q_SHOW=[['hw','Visina / težina'],['cilj','Cilj'],['bolest','Bolesti, lekovi'],['povreda','Povrede'],['alerg','Alergije'],['nevoli','Ne voli'],['top5','Top 5 namirnica'],['obroci','Broj obroka'],['ishrana','Trenutna ishrana'],['junk','Junk food'],['whey','Whey'],['raspored','Raspored'],['tren','Treninzi'],['kor','Koraci'],['poroci','Navike']];
let ishPrevList=[];
function ishRenderPrev(){ const box=$('ishPrevPlans'); if(!box) return; const q=curQ(); const nm=$('ishClient').value.trim(); const names=[nm,(q?.nm||'').split(',')[0].trim()].filter(Boolean).map(normS);
  ishPrevList=names.length?mealplans.filter(p=>names.some(n=>n&&normS(p.clientName)===n)).sort((a,b)=>(b.created||0)-(a.created||0)):[];
  const html=ishPrevList.length?`<div class="hint" style="margin-top:8px">Raniji planovi ishrane (${ishPrevList.length}):</div><div class="chips">${ishPrevList.slice(0,6).map((p,i)=>`<span class="chip">${dmy(toStr(new Date(p.created||0)))} · ${p.params?.kcal||''} kcal · ${p.days?.length||0} d. <button type="button" class="ghost small" data-pp="${i}:open" style="padding:2px 8px">otvori</button> <button type="button" class="ghost small" data-pp="${i}:copy" style="padding:2px 8px">kopiraj kao novi</button></span>`).join('')}</div>`:'';
  if(box.dataset.h!==html){ box.dataset.h=html; box.innerHTML=html; } ishSrc(); }
function ishRenderQ(){ try{ ishBanShow(); }catch(e){} const q=curQ(), b=$('ishQBox'), card=$('stQCard'), up=ishUpitK(); const neg=v=>/^(ne|nemam|nema|nista|ništa)\b/i.test(String(v).trim())&&String(v).trim().length<12;
  let top=[], rest=[];
  if(up){ const u=up.upit, j=v=>Array.isArray(v)?v.join(', '):(v==null?'':String(v)); const zd=[...(u.bolest||[]).filter(x=>!/^Ništa/.test(x)),u.bolest2].filter(Boolean).join(', ');
    top=[['Cilj',j(u.cilj)],['Visina, težina',[u.vis?u.vis+' cm':'',u.tez?u.tez+' kg':''].filter(Boolean).join(', ')],['Zdravlje',zd,1],['Alergije',j(u.alerg),1],['Ne voli',j(u.nevoli)],['Broj obroka',j(u.obroci)],['Vreme za pripremu',j(u.vreme)]];
    try{ rest=String(window.upitSmernice?upitSmernice(up):'').split('\n').filter(l=>/^- /.test(l)).map(l=>{ const m=l.slice(2).split(': '); return [m[0],m.slice(1).join(': ')]; }); }catch(e){} }
  else if(q){ const S=['cilj','hw','bolest','alerg','nevoli','obroci','tren']; const L=Object.fromEntries(Q_SHOW); top=S.map(k=>[L[k],q[k],['bolest','alerg'].includes(k)]); rest=Q_SHOW.filter(([k])=>!S.includes(k)&&q[k]).map(([k,l])=>[l,q[k],k==='povreda']); }
  top=top.filter(r=>r[1]&&String(r[1]).trim()); const row=r=>`<div class="qr"><span>${esc(r[0])}</span><b class="${r[2]&&!neg(r[1])?'red':''}">${esc(r[1])}</b></div>`;
  if(!top.length&&!rest.length){ if(card) card.hidden=!$('ishClient').value.trim(); b.innerHTML='<div class="hint">Nema upitnika za ovog klijenta. Sve što znaš upiši u smernice na sledećem koraku.</div>'; return; }
  if(card) card.hidden=false; const op=!!(b.querySelector('details')||{}).open;
  b.innerHTML=`<div class="st-q">${top.map(row).join('')}</div>`+(rest.length?`<details class="st-link"${op?' open':''}><summary>Ceo upitnik</summary><div class="st-q">${rest.map(row).join('')}</div></details>`:''); }
function ishApplyQ(q){ if(!q) return; tdFromQ(q); setTimeout(ishDetectHashi,0); if(q.whey) $('ishWhey').value=/^\s*ne/i.test(q.whey)?'ne':'da';
  const n=parseInt(String(q.obroci||'').match(/\d/)?.[0]||'0'); const map={2:['d','v'],3:['d','r','v'],4:['d','r','u2','v'],5:['d','u1','r','u2','v'],6:['d','u1','r','u2','v','u3']}; if(map[n]) ishSetSlots(map[n]); }
let ishSlotSel=['d','r','v'];
function ishSetSlots(a){ ishSlotSel=SLOTS.map(s=>s[0]).filter(s=>(a||[]).includes(s)); const el=$('ishSlots'); if(!el) return; const nm=ishSlotSel.filter(s=>MAIN_SLOTS.includes(s)).length, ns=ishSlotSel.length-nm; slotCtx(ishSlotSel);
  const st=(k,v,lab)=>`<div class="stp"><button type="button" data-sl="${k}-" aria-label="Manje">−</button><input value="${v}" readonly aria-label="${lab}"><button type="button" data-sl="${k}+" aria-label="Više">+</button></div>`;
  el.className='slst'; el.innerHTML=`<div class="mixrow"><div class="mixl"><b>Glavni obroci</b><span class="hint">Od 2 do 5, svaki dobija pun deo makrosa</span></div>${st('m',nm,'Broj glavnih obroka')}</div><div class="mixrow"><div class="mixl"><b>Užine</b><span class="hint">Od 0 do 3</span></div>${st('s',ns,'Broj užina')}</div><div class="hint" style="padding:8px 0 2px">Redosled: ${ishSlotSel.map(s=>esc(SLOT_L[s])).join(', ')||'izaberi bar jedan obrok'}</div>`; }
let _slotMan=false,_slotAuto=false; function slotAuto(){ try{ const kc=+($('ishK')?.value||0); if(_slotMan||!$('ishSlots')) return; const nm=ishSlotSel.filter(s=>MAIN_SLOTS.includes(s)).length, ns=ishSlotSel.length-nm; if(kc>=2400&&!_slotAuto&&nm===3&&ns===0){ _slotAuto=true; ishSetSlots([...SL_MAIN[3],...SL_SN[1]]); toast('Na ovom unosu dodata je užina, ukupno 4 obroka. Broj obroka menjaš u Sastavu.'); } else if(kc>0&&kc<2400&&_slotAuto&&nm===3&&ns===1){ _slotAuto=false; ishSetSlots([...SL_MAIN[3],...SL_SN[0]]); } }catch(e){} }
function ishSlotStep(code){ _slotMan=true; let nm=ishSlotSel.filter(s=>MAIN_SLOTS.includes(s)).length, ns=ishSlotSel.length-nm; if(code==='m+') nm++; if(code==='m-') nm--; if(code==='s+') ns++; if(code==='s-') ns--; nm=Math.max(2,Math.min(5,nm)); ns=Math.max(0,Math.min(3,ns)); ishSetSlots([...SL_MAIN[nm],...SL_SN[ns]]); }
function ishParams(){ return { kcal:+$('ishK').value||0, p:+$('ishP').value||0, c:+$('ishC').value||0, f:+$('ishF').value||0, days:Math.max(1,Math.min(14,mixGen()||5)), fam:mixFam(), diet:$('ishDiet').value, dayDiets:$('ishDiet').value==='mix'?ishDayDietSel.slice(0,Math.max(1,Math.min(14,mixGen()||5))):null, whey:$('ishWhey').value==='da', rep:$('ishRep').value==='1', budget:$('ishBudget').value, hashi:$('ishHashi').value==='1', anem:$('ishAnem').value==='1', ir:!!$('ishIR')&&$('ishIR').value==='1', gluten:$('ishGluten').value, sex:$('ishSex').value||$('tdSex').value, slots:ishSlotSel.slice(), bf:$('ishBf')?.value||'', note:$('ishNote').value.trim(), qi:$('ishQ').value, kg:+String($('tdW').value||'').replace(',','.')||0, noNuts:noNutsOf(), noAi:appNoAi() }; }
const NONUT_RX=/(ne jede|nece|neće|ne voli|bez|alerg\w*|ne sme|ne podnosi)[^.\n]{0,80}ora[sš]ast|ora[sš]ast\w*[^.\n]{0,30}(ne jede|ne voli|alerg|nece|neće)/i;
function noNutsOf(){ const q=curQ(); return NONUT_RX.test([$('ishNote').value,q?.nevoli,q?.alerg].filter(Boolean).join('\n')); }
function fatRange(P){ P=P||ishParams(); const kg=+P.kg||0; if(!kg) return null; const m=P.sex==='m'; const obese=m?kg>=120:kg>=90; return {kg,min:Math.round(0.7*kg),lo:Math.round((obese?0.7:0.9)*kg),hi:Math.round((obese?0.8:1.1)*kg),obese}; }
function irMacHint(){ const el=$('ishIrMac'); if(!el) return; const P=ishParams(); if(!P.ir){ el.style.display='none'; el.innerHTML=''; return; } el.style.display=''; const FR=fatRange(P); if(!P.kcal||!P.p){ el.innerHTML='<b>Insulinska rezistencija:</b> upiši kcal i proteine, pa ću predložiti masti i UH (više masti, manje UH).'; return; } if(!FR){ el.innerHTML='<b>Insulinska rezistencija:</b> upiši težinu klijenta, pa ću predložiti masti i UH.'; return; }
  const f=Math.round((FR.obese?0.9:1.2)*FR.kg), c=Math.max(0,Math.round((P.kcal-P.p*4-f*9)/4/5)*5); if(Math.abs(P.f-f)<=2&&Math.abs(P.c-c)<=5){ el.innerHTML=`<b>Insulinska rezistencija:</b> makrosi su podešeni, masti ${f} g, UH ${c} g.`; return; }
  el.innerHTML=`<b>Insulinska rezistencija:</b> predlog je masti <b>${f} g</b> (${FR.obese?'0,9':'1,2'} g po kg, za ${FR.kg} kg) i UH <b>${c} g</b>. <button type="button" class="ghost small" id="ishIrMacBtn" style="padding:2px 12px">Primeni</button>`; const b=$('ishIrMacBtn'); if(b) b.onclick=()=>{ $('ishF').value=f; $('ishC').value=c; ishMacHint(); toast('Makrosi podešeni: više masti, manje UH'); }; }
function ishMacHint(){ slotAuto(); try{ setTimeout(irMacHint,0); }catch(e){} const P=ishParams(); const el=$('ishMacHint'), sp=$('ishSplit'); const tol='Tolerancija: kcal ±50, P ±10 g, M ±15 g (ne ispod 0,7 g po kg). UH popunjavaju ostatak do kalorija.';
  if(!P.kcal){ const k=P.p*4+P.c*4+P.f*9; el.textContent=k?`Iz makrosa: ${r0(k)} kcal. ${tol}`:tol; el.style.color=''; sp.innerHTML=''; return; }
  const used=P.p*4+P.c*4+P.f*9, left=P.kcal-used;
  if(P.p&&P.c&&P.f){ el.textContent=`Iz makrosa: ${r0(used)} kcal (razlika ${left>0?'-':'+'}${Math.abs(r0(left))} od cilja). ${tol}`; el.style.color=Math.abs(left)>60?'var(--amber)':''; }
  else { const parts=[]; if(P.p) parts.push(`P ${P.p} g = ${P.p*4} kcal`); if(P.f) parts.push(`M ${P.f} g = ${P.f*9} kcal`); if(P.c) parts.push(`UH ${P.c} g = ${P.c*4} kcal`);
    el.textContent=`Ostaje ${r0(left)} kcal${parts.length?' (posle: '+parts.join(', ')+')':''}${!P.c&&P.f?` → UH oko ${Math.max(0,Math.round(left/4/5)*5)} g`:''}${!P.f&&P.c?` → M oko ${Math.max(0,Math.round(left/9))} g`:''}.`; el.style.color=left<0?'var(--red)':''; }
  { const FRp=fatRange(P); if(FRp&&!FRp.obese&&P.p&&P.p<Math.round(1.5*FRp.kg)){ el.textContent+=` ⚠️ Proteini ${P.p} g su ispod 1,5 g po kg (${FRp.kg} kg → najmanje ${Math.round(1.5*FRp.kg)} g).`; el.style.color='var(--amber)'; } }
  const FR=fatRange(P); if(FR&&P.f&&P.f<FR.min){ el.textContent+=` ⚠️ Masti ${P.f} g su ispod minimuma 0,7 g/kg (${FR.kg} kg → najmanje ${FR.min} g).`; el.style.color='var(--red)'; }
  if(P.p&&P.c&&P.f){ if(sp.dataset.h||sp.innerHTML){ sp.dataset.h=''; sp.innerHTML=''; } return; }
  if(P.p&&FR){ const fs=FR.obese?[0.7,0.8]:[0.9,1.0,1.1]; const html=fs.map(x=>{ const f=Math.round(FR.kg*x); const c=Math.max(0,Math.round((P.kcal-P.p*4-f*9)/4/5)*5); return `<span class="chip tg" data-split="${c}:${f}">M ${String(x).replace('.',',')} g/kg → UH ${c} g · M ${f} g</span>`; }).join('')+`<span class="hint" style="align-self:center">${FR.kg} kg${FR.obese?', jača gojaznost: masti bliže donjoj granici':''}; masti najmanje ${FR.min} g</span>`; if(sp.dataset.h!==html){ sp.dataset.h=html; sp.innerHTML=html; } return; }
  // predlozi raspodele kad su kcal i proteini upisani
  if(P.p){ const rest=P.kcal-P.p*4; const html=rest>0?[0.25,0.3,0.35].map(fp=>{ const f=Math.round(P.kcal*fp/9); const c=Math.max(0,Math.round((P.kcal-P.p*4-f*9)/4/5)*5); return `<span class="chip tg" data-split="${c}:${f}">M ${Math.round(fp*100)}% → UH ${c} g · M ${f} g</span>`; }).join('')+`<span class="chip" style="cursor:default">UH:M 50:50 → UH ${Math.round(rest*0.5/4/5)*5} g · M ${Math.round(rest*0.5/9)} g</span>`.replace('class="chip" style="cursor:default"',`class="chip tg" data-split="${Math.round(rest*0.5/4/5)*5}:${Math.round(rest*0.5/9)}"`):''; if(sp.dataset.h!==html){ sp.dataset.h=html; sp.innerHTML=html; } }
  else if(sp.dataset.h){ sp.dataset.h=''; sp.innerHTML=''; }
}
function ishAutoFill(changed){ // kad su kcal + dve vrednosti upisane, popuni treću
  const P=ishParams(); if(!P.kcal) return;
  if(changed!=='ishC'&&P.p&&P.f&&!$('ishC').value){ const c=Math.round((P.kcal-P.p*4-P.f*9)/4/5)*5; if(c>0) $('ishC').value=c; }
  else if(changed!=='ishF'&&P.p&&P.c&&!$('ishF').value){ const f=Math.round((P.kcal-P.p*4-P.c*4)/9); if(f>0) $('ishF').value=f; }
}
// ---- TDEE (Mifflin-St Jeor) ----
function tdCalc(){ const sex=$('tdSex').value, a=+$('tdAge').value, h=+$('tdH').value, w=+String($('tdW').value).replace(',','.'); if(!a||!h||!w) return null;
  const bmr=10*w+6.25*h-5*a+(sex==='m'?5:-161); const tdee=bmr*(+$('tdAct').value); const kcal=Math.round(tdee*(1+(+$('tdGoal').value))/10)*10;
  const p=Math.round(w*(+$('tdPkg').value)/5)*5; const f=Math.round(kcal*(+$('tdFpct').value)/9); const c=Math.max(0,Math.round((kcal-p*4-f*9)/4/5)*5);
  return {bmr:Math.round(bmr),tdee:Math.round(tdee),kcal,p,c,f}; }
function tdShow(){ const r=tdCalc(); try{ const ts=$('tdSum'); if(ts) ts.textContent=r?`: ${r.tdee} kcal održavanje`:''; }catch(e){} $('tdOut').innerHTML=r?`BMR <b>${r.bmr}</b> kcal · TDEE <b>${r.tdee}</b> kcal · cilj <b>${r.kcal}</b> kcal → P ${r.p} g · UH ${r.c} g · M ${r.f} g`:'Popuni pol, godine, visinu i težinu.'; }
function tdFromQ(q){ if(!q) return; const age=String(q.nm||'').match(/(\d{2})/); if(age&&+age[1]>14&&+age[1]<90) $('tdAge').value=age[1];
  const hw=String(q.hw||'').replace(',','.'); const nums=(hw.match(/\d+(\.\d+)?/g)||[]).map(Number); const h=nums.find(n=>n>=140&&n<=215); const w=nums.find(n=>n!==h&&n>=35&&n<=250); if(h) $('tdH').value=h; if(w){ $('tdW').value=w; if($('ishKg')) $('ishKg').value=w; }
  const tr=parseInt(String(q.tren||'').match(/\d/)?.[0]||'0'); if(tr) $('tdAct').value=tr<=2?'1.375':tr<=4?'1.55':'1.725';
  const cilj=normS(q.cilj); if(/masa|misic|povecanj/.test(cilj)) $('tdGoal').value='0.1'; else if(/skidanj|mrsav|masn|kilaz/.test(cilj)) $('tdGoal').value='-0.2';
  tdShow(); }

// ---- prompt building ----
let ishBudgetNow='std', ishGlutenNow='norm';
function foodLines(diet){ const ds=Array.isArray(diet)?diet:[diet]; const seen=new Set(); const list=[]; ds.forEach(d=>foodsFor(d,false).forEach(x=>{ if(ishBudgetNow==='eko'&&isExp(x)) return; if(ishGlutenNow==='bez'&&hasGluten(x)) return; if(ishBanP&&banHit(x,ishBanP)) return; if(ishBanP&&ishBanP.ir&&irBad(x)) return; if(!seen.has(x.id)){ seen.add(x.id); list.push(x); } }));
  list.sort((a,b)=>CATS.indexOf(a.cat)-CATS.indexOf(b.cat)||a.n.localeCompare(b.n)); let cat='', out=[];
  list.forEach(x=>{ if(x.cat!==cat){ cat=x.cat; out.push('# '+cat); } out.push(`${x.id}|${dispName(x)}|${r0(x.k)}|${x.p}|${x.c}|${x.f}${ishBanP&&ishBanP.ir&&(x.f||0)>=3?'|zas='+(Math.round(satOf({id:x.id,g:100,pc:1})*10)/10):''}${x.po?'|po komadu':x.pc?`|kom=${x.pc}g`:x.pk?(x.pk.g?`|korak=${x.pk.s.join(' ili ')}g (${x.pk.n})`:`|pak=${x.pk.s.join('/')}g ${x.pk.n}${x.pk.h?', može ½':''}`):''}`); }); return out.join('\n'); }
function treatLines(diet){ return Object.values(FMAP).filter(x=>(x.cat==='slatkisi'||x.cat==='napici')&&dietOk(x,diet)).sort((a,b)=>a.n.localeCompare(b.n)).map(x=>`${x.id}|${x.n}|${r0(x.k)}|${x.p}|${x.c}|${x.f}${x.po?'|po komadu':''}`).join('\n'); }
function prepLim(P){ if(!P) return 0; let lim=P.ax&&+P.ax.vreme_min>=5?+P.ax.vreme_min:0; if(!P.note) return lim; String(P.note).split(/\n|\.(?=\s)/).forEach(l=>{ const n=normS(l); if(/priprem|kuvanj|kuva|sprem|recept|jela|obro/.test(n)){ const m=n.match(/(?:do|najvise|max\w*|maks\w*|ispod|oko)\s*(\d{1,3})\s*min/); if(m){ const v=+m[1]; if(v>=5&&v<=120) lim=lim?Math.min(lim,v):v; } } if(!lim&&/nema vremena|malo vremena|brza jela|brzi obroci|brze obroke|brzu pripremu|brza priprema|ne voli da kuva|ne kuva|sto brze/.test(n)) lim=20; }); return lim; }
let _recTm=null,_recTmN=-1; function recTmOf(title){ const n=RECIPES.length+recipesx.length; if(!_recTm||_recTmN!==n){ _recTm={}; [...RECIPES,...recipesx.filter(r=>!r.hidden)].forEach(r=>{ if(r.tm!=null) _recTm[normS(r.t||'').replace(/[^a-z0-9]+/g,' ').trim()]=+r.tm; }); _recTmN=n; } const v=_recTm[normS(title||'').replace(/[^a-z0-9]+/g,' ').trim()]; return v==null?null:v; }
let ishFamNow=false;
function recPick(list){ const okB=r=>!(ishBanP&&(r.x||[]).some(it=>{ const f=fd(it.id); return f&&banHit(f,ishBanP); }))&&!(ishBanP&&ishBanP.bf==='slan'&&/^d$/.test(r.m||'')&&isSweetMeal({title:r.t,items:r.x||[]})); const lim=prepLim(ishBanP)||(ishFamNow?15:0); let L=list.filter(okB); if(lim){ const q=L.filter(r=>r.tm!=null&&r.tm<=lim), rest=L.filter(r=>!(r.tm!=null&&r.tm<=lim)).sort((a,b)=>(a.tm==null?99:a.tm)-(b.tm==null?99:b.tm)); const need=sl=>q.filter(r=>String(r.m||'').includes(sl)).length; L=[...q,...rest.filter(r=>['d','r','v','u'].some(sl=>String(r.m||'').includes(sl)&&need(sl)<8)).slice(0,24)]; } const out=[], seen=new Set(); ['d','r','v','u'].forEach(sl=>{ let n=0; for(const r of L){ if(n>=24) break; if(String(r.m||'').includes(sl)&&!seen.has(r)){ seen.add(r); out.push(r); n++; } } }); return out.length>=20?out:L.slice(0,Math.max(20,ishRecN)); }
function recipeLines(diet){ const all=[...RECIPES,...recipesx.filter(r=>!r.hidden)];
  const ok=r=>{ const g=r.g||[]; if(diet==='mrsno') return true; if(diet==='vege') return !g.includes('riba')&&!/piletin|junet|ćuret|svinj|meso|pršut|pečenic|šunk|lign/i.test(r.i); if(diet==='posno_riba') return g.some(x=>x.startsWith('posno')||x==='posno-riba')||(g.includes('riba')&&!/jaj|sir|jogurt|pavlak|mlek/i.test(r.i)); return g.includes('posno'); };
  let list=all.filter(ok); if(diet==='mrsno'){ const nonPost=list.filter(r=>!(r.g||[]).some(x=>x.startsWith('posno'))); if(nonPost.length>=60) list=nonPost; }
  for(let i=list.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [list[i],list[j]]=[list[j],list[i]]; }
  const xl=r=>{ const its=(r.x||[]).filter(it=>fd(it.id)); if(!its.length) return r.mk?` | 1 porcija: ${r.mk.k} kcal, P ${r.mk.p}, UH ${r.mk.c}, M ${r.mk.f}`:''; const m=sumMac(its.map(itemMac)); return ` | iz baze za 1 porciju (${Math.round(m.k)} kcal, P ${Math.round(m.p)}, UH ${Math.round(m.c)}, M ${Math.round(m.f)}${ishBanP&&ishBanP.ir?', zasićene '+Math.round(its.reduce((t,it)=>t+satOf(it),0))+' g':''}): ${its.map(it=>it.id+' '+(fd(it.id).po?it.pc+' kom':it.g+' g')).join(', ')}`; };
  const lim0=prepLim(ishBanP), lim=lim0||(ishFamNow?15:0); return (lim0?`VREME PRIPREME: klijent ima malo vremena za kuvanje. Biraj recepte čija je priprema do ${lim} min (vreme piše uz svaki recept). I jelo koje sam sastaviš mora da se spremi za najviše ${lim} min.${ishFamNow?' Porodični ručak je izuzetak, on može da traje duže.':''}\n`:lim?`VREME PRIPREME: ovo je dan sa porodičnim ručkom, pa su doručak, večera i užine brzi i jednostavni: biraj recepte do ${lim} min (vreme piše uz svaki recept). Porodični ručak se bira sa svoje liste i može da traje duže.\n`:'(Uz svaki recept piše vreme pripreme u minutima.)\n')+'(Uz recept su id i gramaže namirnica iz liste NAMIRNICE za jednu porciju. Kad koristiš recept, uzmi baš te namirnice po id i prilagodi gramaže makrosima klijenta i pravilima porcija, bez menjanja sastava jela.)\n'+recPick(list).map(r=>`- ${r.t} [${(r.m||'').split('').map(x=>({d:'doručak',r:'ručak',v:'večera',u:'užina'}[x]||x)).join('/')}${r.tm!=null?', '+r.tm+' min':''}]: ${r.i}${xl(r)}`).join('\n'); }
function clientLines(P){ const q=P.qi!==''&&QRESP?QRESP[+P.qi]:null; const L=[];
  if(q){ [['cilj','Cilj'],['hw','Visina/težina'],['bolest','Bolesti/lekovi'],['alerg','Alergije/intolerancije'],['nevoli','NE VOLI'],['top5','Omiljene namirnice'],['ishrana','Trenutna ishrana (iz upitnika, informacija)'],['junk','Junk food koji voli'],['raspored','Dnevni raspored (iz upitnika, informacija)']].forEach(([k,l])=>{ if(q[k]) L.push(`${l}: ${String(q[k]).slice(0,700)}`); }); }
  if(P.sex) L.unshift(`Pol: ${P.sex==='m'?'muškarac':'žena'}`);
  if(P.note) L.push(`SMERNICE TRENERA (dogovoreno sa klijentom i odobreno, važe kao PRAVILO za ovaj plan):\n${P.note}`);
  return L.join('\n')||'Nema dodatnih podataka.'; }
function tplMealLines(P,DD,dayNo,per){ if(!TPL||!TPL.meals) return '(nije učitano)'; const posno=DD.startsWith('posno');
  const okM=m=>m.items.every(it=>{ const f=fd(it.id); return f&&dietOk(f,DD); });
  const pool={}; const seen=new Set(); const add=m=>{ const k=m.title; if(seen.has(k)||!okM(m)) return; seen.add(k); (pool[m.slot]=pool[m.slot]||[]).push(m); };
  (TPL.groups||[]).filter(g=>posno?/^p[rv]$/.test(g.id):['osn','ub'].includes(g.id)).forEach(g=>g.plans.forEach(pl=>pl.meals.forEach(add)));
  const out=[]; P.slots.forEach(s=>{ const L=pool[s]||pool[rk(s)]||pool[s==='u1'?'u2':s==='u2'?'u1':'r']||[]; if(!L.length) return; const n=Math.min(L.length,per||(MAIN_SLOTS.includes(s)?7:5)); const st=(dayNo*7+s.length*3)%L.length;
    for(let i=0;i<n;i++){ const m=L[(st+i*Math.max(1,Math.floor(L.length/n)))%L.length]; out.push(`- ${s} ${m.title}: `+m.items.map(it=>{ const f=fd(it.id); return f?`${dispName(f)} ${it.pc?it.pc+' kom':it.g+' g'}`:''; }).filter(Boolean).join(', ')); } });
  return out.join('\n'); }
function dayPrompt(P,dayNo,prevTitles){ ishBanP=P; ishFamNow=famDays(P).includes(dayNo-1); const DD=dietOfDay(P,dayNo-1); const sh=shares(P.slots); const tg={k:P.kcal,p:P.p,c:P.c,f:P.f};
  const mt=P.slots.map(s=>`- ${s} = ${prL(s)}: oko ${r0(tg.k*sh[s])} kcal, P ${r0(tg.p*sh[s])} g, UH ${r0(tg.c*sh[s])} g, M ${r0(tg.f*sh[s])} g`).join('\n');
  return `Ti si nutricionista tima Body Transform Fitness (Srbija). Napravi jelovnik za JEDAN dan (dan ${dayNo} od ${P.days}) za klijenta online mentorstva.

CILJ DANA: ${tg.k} kcal, proteini ${tg.p} g, ugljeni hidrati ${tg.c} g, masti ${tg.f} g.
OBROCI, tačno ovim redom, sa okvirnim ciljem:
${mt}
TIP ISHRANE ZA OVAJ DAN: ${DIET_L[DD]}.${DD.startsWith('posno')?' Strogo poštuj post (bez mesa, mleka, sira, jaja'+(DD==='posno_riba'?'; riba je dozvoljena':'')+(DD==='posno_voda'?'; bez ulja':'')+').':''}
WHEY PROTEIN: ${DD.startsWith('posno')||DD==='posno_riba'?(P.whey?'umesto whey-a koristi biljni protein (prah) ako treba':'ne koristi proteinske praškove'):P.whey?`da, može u kašama, šejkovima, pudinzima (najviše 1-2 puta dnevno), količina prema obroku: obrok treba da ima bar 20 g proteina (najčešće oko 30 g), pa whey ide ${P.sex==='m'?'25, 30 ili 40 g (kod većeg unosa i 50 g)':'20, 25 ili 30 g'}, nikad 15 g`:'NE koristi whey ni proteinske praškove'}.

${anemDays(P,[dayNo-1])}
PODACI O KLIJENTU:
${clientLines(P)}

${prevTitles.length?`JELA IZ PRETHODNIH DANA (${P.rep?'doručak i užine smeš da ponoviš, ručak i večeru promeni':'ne ponavljaj ih, variraj izvore proteina i ugljenih hidrata'}):\n${prevTitles.join('; ')}\n`:''}
PRAVILA:
${banRule(P).trim()?banRule(P).trim()+'\n':''}- TRENER JE ZADAO OBROK: ako smernice trenera navode sastav nekog obroka (namirnice za doručak, ručak, užinu ili večeru, sa gramima ili bez), taj obrok napravi TAČNO od tih namirnica. Ne dodaj nijednu drugu namirnicu (ni jaja, ni meso, ni voće, ni povrće, ni ulje), nijednu ne izbacuj i ne menjaj. Grame koje je trener napisao stavi tačno i na tu stavku dodaj "lock":1. Na taj obrok dodaj "fix":1. Za takav obrok NE važe pravila o minimumu proteina po obroku, o kombinacijama i o porcijama. Makrose pogađaj samo količinama namirnica kojima trener nije dao grame i ostalim obrocima. Ako dan ni tako ne ulazi u cilj, ostavi ga takvog, trener će sam odlučiti. Ono što je trener napisao je glavni zakon plana: zadati obrok je i iznad zdravstvenih rasporeda (ANEMIJA, Hashimoto, insulinska rezistencija). U zadati obrok ne ubacuj džigericu, crveno meso ni bilo šta drugo zbog tih rasporeda. Ako su svi obroci dana zadati, raspored tog dana se preskače. Ako zbog toga neko zdravstveno pravilo ostane neispunjeno, ništa ne menjaj, samo to kratko navedi. Iznad zadatih obroka su jedino alergije, intolerancije, post i ono što klijent ne jede. Ako smernice navode užinu, dan mora da ima užinu.
- PRIORITET: 1) alergije, intolerancije i post; 2) SMERNICE TRENERA, one su ispred makrosa: prati ih tačno (broj i raspored obroka, vreme oko treninga, jednostavnost, šta se ponavlja, priprema, namirnice koje želi ili ne želi). Ako smernica izričito odobri izuzetak od nekog pravila ispod (npr. isti doručak svaki dan, jaja i whey zajedno, veća porcija), smernica važi; 3) cilj makrosa; 4) ostala pravila ispod; 5) trenutna ishrana i raspored iz upitnika su samo informacija: uzmi ih u obzir koliko se uklapaju u naša pravila, a doslovno ih prati tek kad ih smernice trenera potvrde.
- OMILJENI SLATKIŠI I BRZA HRANA: ako upitnik ili smernice navode šta klijent voli od slatkog ili brze hrane, u plan od 5 ili više dana ubaci 1 do 2 puta obrok ili užinu koja ispunjava istu ulogu, a uklapa se u makrose i sva pravila porcija (u kraćem planu najviše jednom). Primeri: čokolada ili nešto slatko uz kafu → skyr ili proteinski puding sa kakaom i 10 do 15 g crne čokolade; sladoled → zamrznut skyr ili grčki jogurt sa bobičastim voćem; palačinke i kolači → proteinske palačinke od ovsenih pahuljica, jaja i whey-a; pica → pica na tortilji sa piletinom ili šunkom i mocarelom; burger → domaći burger od mlevene junetine u lepinji sa salatom; giros ili ćevapi u lepinji → tortilja sa mesom, povrćem i sosom od grčkog jogurta; pomfrit, čips i slane grickalice → pomfrit od krompira iz air fryera ili rerne, bez ulja. Koristi samo namirnice iz baze. U naslovu obroka napiši šta zamenjuje (npr. \"Pica na tortilji, zamena za picu\"). Pravi slatkiš ili brzu hranu ne dodaji, osim ako to smernice trenera izričito odobravaju.${famRule(P)}
- Koristi ISKLJUČIVO namirnice sa liste ispod, preko njihovog id. Ne izmišljaj id.
- SVAKI OBROK JE NAŠ RECEPT: svaki obrok u planu uzmi iz liste NAŠI RECEPTI ili iz OBROKA NAŠEG TIMA, sa istim sastavom jela i tačno tim nazivom. Namirnice uzmi po id iz recepta, a gramaže prilagodi cilju obroka i pravilima porcija (kalorije iz recepta ne prepisuj, sve se računa iz liste namirnica). Svoje jelo smeš da smisliš SAMO kad nijedan naš recept ne može da prođe za ovog klijenta (ne jede ili alergija, post, tip ishrane, ili makrosi dana nikako ne mogu da se uklope), i to najviše JEDAN takav obrok dnevno, u našem stilu.
- Gramaža je za sirovu, nekuvanu namirnicu (pirinač, testenina, ovsene, meso, krompir sirovi). Grami u koracima od 5 g, a preko 100 g u koracima od 10 g.
- Namirnice označene "kom=" (jaja i slično) daj u celim komadima preko polja "pc". Namirnice "po komadu" isto preko "pc".
- Namirnice označene "pak=" imaju prirodno pakovanje (konzerva, tortilja, čašica, merica, kuglica). Gramaža mora biti celo pakovanje ili polovina ako piše "može ½", npr. tunjevina 60, 120 ili 240 g, tortilja 40, 65 ili 80 g (ili dve), proteinski puding kao užina ili deo užine ide samo kao celo pakovanje (180 ili 200 g, prema pakovanju koje piše uz namirnicu), nikad pola pakovanja. Jedini izuzetak je kad je puding preliv u receptu (na primer preko palačinki), tada ide 50 do 100 g. Nikad usputne gramaže tipa 150 g tortilje ili 90 g pudinga.
- Namirnice označene "korak=" (hleb po kriškama, galete, wasa, dvopek) pišu se u gramima, ali količina prati broj kriški ili komada: hleb npr. 50, 60 ili 75 g, galete 9, 18 ili 27 g. Bez cepkanja.
- Suhomesnato (šunka, pečenica, salama, pršuta) najviše ${P.sex==='m'?'80':'60'} g po obroku, u koracima od 10 g. Banana i drugo voće u komadima najviše 2 komada po obroku, najčešće 1.
- Realne porcije po obroku (okvirno, ${P.sex==='m'?'muškarac':'žena'}): meso (sve vrste) tačno ${P.sex==='m'?'150, 200 ili 250':'100, 120 ili 150'} g, sveža riba tačno ${P.sex==='m'?'150, 200, 250 ili 300':'100 ili 150'} g, cela jaja ${P.sex==='m'?'3 ili 4':'2 ili 3'} komada kad su glavni izvor proteina (u palačinkama i testu manje); salata ili sveže povrće uz obrok 50 ili 100 g, nikad više; paradajz sok 100 ili 150 ml; skyr i grčki jogurt prema ulozi u obroku: kao namaz, preliv ili dodatak uz meso, ribu, jaja ili u tortilji samo ${P.sex==='m'?'30 do 100 g (najčešće 30, 40, 50 ili 60 g)':'30, 40, 50 ili 60 g, nikad više'}, u proji ili uz palentu sa jajima, gde je jogurt deo recepta, ${P.sex==='m'?'100, 150 ili 200':'100 ili 150'} g, u kaši ili činiji zajedno sa whey proteinom ${P.sex==='m'?'100, 150 ili 200 g (najčešće 100 ili 150)':'100, 120 ili 150 g'}, a kao osnova užine ili obroka bez drugog izvora proteina (uz voće, orašaste, med, ovsene) ${P.sex==='m'?'150, 200 ili 250':'150 ili 200'} g; običan jogurt ili kefir ${P.sex==='m'?'do 250':'do 150 (najčešće 100)'} g; samo 1 vrsta jogurta po obroku; mladi ili posni sir ${P.sex==='m'?'do 200':'do 100'} g; pirinač, testenina i slične žitarice ${P.sex==='m'?'do 110':'do 80'} g suvo; ovsene ${P.sex==='m'?'do 100':'do 70'} g; krompir ${P.sex==='m'?'do 400':'do 300'} g; suve mahunarke (pasulj, sočivo, leblebija) ${P.sex==='m'?'do 90':'do 70'} g pre kuvanja, kuvane iz konzerve ${P.sex==='m'?'do 220':'do 180'} g; tvrdi sirevi (mocarela, kačkavalj, feta) ${P.sex==='m'?'do 60':'do 40'} g; orašasti ${P.sex==='m'?'do 40':'do 30'} g; ulje do 20 g. Ako treba više kalorija, dodaj još jednu namirnicu umesto ogromne porcije jedne.
- Mahunarke: pazi da li je na listi "suv" ili "kuvan". Za kuvana jela (pasulj, prebranac, čorbe) koristi suvu varijantu i meri se pre kuvanja; kuvanu iz konzerve koristi za salate i brza jela.
- Jaja: žene 2 do 3 cela jaja po obroku, muškarci 3 do 4, to je standard. Jedno više (4 za žene, 5 za muškarce) samo ponekad, pre svega na većim kalorijskim unosima ili kad obrok drugačije ne može da se uklopi u makrose. Jaja smeju svaki dan, osim ako klijent ili trener kažu drugačije.
- Svaki obrok mora imati jasan izvor proteina.
- U istom obroku NE kombinuj hleb (ili tortilju, galete, pecivo) sa krompirom, niti hleb ili krompir sa pirinčem ili testeninom. Jedan izvor skroba po obroku.
- JAJA: uz jaja (omlet, kajgana, kuvana, na oko) NIKAD krompir ni batat i NIKAD sveže meso (piletina, ćuretina, junetina, svinjetina, mleveno meso). Od mesa uz jaja ide samo suhomesnato: pileća ili ćureća prsa (narezak), pileće ili ćureće grudi u omotu, pečenica, pršuta, šunka. Tunjevina uz jaja je dozvoljena u obrok salati. Izuzetak su zapečena jela gde su jaja samo sastojak (musaka, pohovano).
- Cela jaja i belanca NIKAD u istom obroku. Belanca ne koristi za dopunu proteina, jer klijent ne baca žumanca. Protein dopuni suhomesnatim, sirom ili skyrom. Belanca samo u receptu koji je ceo od belanaca.
- SMESE (palačinke, proja, mafini, mug cake, pecivo): drži srazmeru iz recepta. Kad povećavaš ili smanjuješ porciju, SVE namirnice smese (jaja, brašno, mleko, jogurt, whey) menjaj istim faktorom, razlika među njima najviše 20%. Makrose doteruj filom i prilogom (voće, sir, jogurt, namaz), ne smesom. Palačinke uvek imaju brašno ili ovsene, a whey-a nikad više od brašna.
${bfRule(P).trim()?bfRule(P).trim()+'\n':''}- Jaja i whey ne stavljaj u isti obrok, osim kad je jelo proteinske palačinke, mafini, mug cake i slično pecivo.
- Raznovrsnost: ista namirnica (npr. jogurt, skyr, tunjevina, jaja, piletina) najviše u jednom obroku dnevno i ne u većini dana plana. Izuzetak su doručak i užine koje klijent voli (npr. ovsene), oni smeju da se ponavljaju. Ne oslanjaj se stalno na iste 2 do 3 namirnice. SIR je izuzetak: sme u najviše 2 obroka dnevno, i to u različitim obrocima i najbolje različite vrste (npr. ujutru mladi sir, uveče feta), u jednom obroku samo jedna vrsta. Jogurt ili skyr i sir smeju istog dana, u različitim obrocima.
- Budžet: ${P.budget==='eko'?'EKONOMIČAN. Ne koristi skupe namirnice (losos, brancin, orada, gambori, lignje, biftek, pršuta, avokado, indijski orah, pistaći). Koristi pristupačne: piletina, ćuretina, junetina, jaja, mladi sir, jogurt, tunjevina iz konzerve, skuša, oslić, pasulj, sočivo.':P.budget==='free'?'bez ograničenja, ali i dalje raznovrsno.':'skupe namirnice (losos, brancin, orada, gambori, lignje, biftek, pršuta, avokado, indijski orah, pistaći) najviše jednom u celom planu, osim ako ih klijent ili trener izričito traže. Prednost daj pristupačnim namirnicama.'}
${hashiRules(P)}${anemRules(P)}${irRules(P)}${glutenRule(P)}
- Jela realna, domaća, laka za pripremu, kakva jede prosečna porodica u Srbiji. Pre odgovora proveri svaki obrok: da li bi ga normalna osoba ovako skuvala i pojela u ovoj količini? Ako ne, popravi.
- DORUČAK I UŽINE: prati ono što klijent voli i bira (npr. ovsene, kornfleks, hleb). Ponavljanje je u redu, npr. 3 dana ovsene i 1 dan kornfleks. Ne menjaj izvor ugljenih hidrata iz dana u dan bez razloga.
- Svaki glavni obrok (doručak, ručak, večera) mora da ima bar ${protMealMin(P)||20} g proteina. Glavni obroci neka budu ujednačeni: razlika u proteinima između najjačeg i najslabijeg glavnog obroka najviše ${PROT_SPREAD} g.
- OBROCI NAŠEG TIMA (lista ispod) su isto naši provereni obroci i računaju se kao naš recept, koristi ih ravnopravno sa receptima.
- MALO VRSTA, KAO U STVARNOJ KUPOVINI: za ceo plan najviše 2 vrste hleba, 1 vrsta tortilje, 2 vrste jogurta/skyra/kefira, 2 do 3 vrste sira, 1 whey i 1 vrsta mleka. Iste proizvode ponavljaj kroz dane. Raznovrsnost pravi kroz različita jela i načine pripreme, ne kroz različite brendove i varijante iste namirnice.
- MASTI NE SMEJU DA FALE: dnevni cilj masti mora da se ispuni pravim izvorima masti, ne velikim porcijama mesa ili sira. Ako klijent ne jede orašaste plodove ili ih ima malo, masti nadoknadi kombinacijom: maslinovo ulje (u okviru pravila za ulje), cela jaja, punomasni sir u maloj porciji (gauda, trapist, feta, punomasna mocarela), punomasni jogurt, avokado, masline, masnija riba ili meso ako ih jede, kikiriki puter ako ga jede.
- NE GOMILAJ OMILJENO: ako klijent voli npr. sir i jaja, stavi ih redovno, ali razumno: jaja najviše u 1 obroku dnevno, sir najviše 1 vrsta po obroku i najviše u 2 obroka dnevno. Isto važi za svaku namirnicu koju voli.
- REALNE PORCIJE POVRĆA I VOĆA: salata ili sveže povrće uz obrok 50 ili 100 g (trener sam doda ako treba više); povrće za kuvanje ili pečenje (brokoli, karfiol, tikvice, paprika, šargarepa, spanać) ${P.sex==='m'?'100 do 200':'100 do 150'} g po obroku, nikad 300 g; kukuruz šećerac 20 do 50 g, nikad više; grašak 50 do 100 g; voće u komadu kao ceo komad (jabuka, kruška, narandža 120 do 200 g), bobičasto 50 do 150 g. Povrće i voće ne služe da se "dopune" kalorije.
- ODNOSI U RECEPTIMA (1 porcija): palačinke 1 do 2 jaja, 30 do 50 g brašna ili ovsenih, 50 do 100 ml mleka ili vode, po želji 15 do 30 g whey-a; omlet ili kajgana 2 do 3 jaja za žene, 3 do 4 za muškarce, bez dodatih belanaca; ovsena kaša 40 do 70 g ovsenih i 150 do 250 ml mleka ili vode; galete 2 do 4 komada; sendvič 2 kriške hleba. Svaki obrok je naš recept (pravilo gore), svoje jelo samo kad baš nijedan recept ne može, najviše jedno dnevno.
- Začini, so, biber, limun, sirće, beli luk, crni luk u malim količinama, soja sos, senf, kafa i čaj bez šećera su slobodni i NE pišu se kao namirnice.
- Ulje ili maslinovo ulje piši kao posebnu namirnicu u gramima kad se koristi. Ulje ide samo kao 5 g (kašičica), 8 g, 10 g (kašika) ili 13 g (puna kašika). Za ovog klijenta: ${oilLim(P).txt}. Ne stavljaj ulje u svaki obrok: masti neka dolaze i iz hrane (jaja, meso, sir, orašasti plodovi), a ulje tamo gde se stvarno koristi (salata, prženje, pečenje).
- Poštuj alergije, ono što klijent ne voli i smernice trenera.
- Zbir dana neka bude što bliži cilju. Aplikacija će sama fino doterati grame, ali sastav mora da omogući pogodak (dovoljno proteina, ugljenih hidrata i masti).
- SLATKIŠI I PIĆA: ubaci ih SAMO ako smernice trenera to traže (npr. "1 Mars posle treninga ponedeljkom", "30 g Milke", "kugla sladoleda"), tačno u traženom danu, obroku i količini. Za to traženo jelo smeš da navedeš i ime proizvoda. Redosled izvora vrednosti: 1) id sa liste SLATKIŠI I PIĆA; 2) ako ga nema, vrednosti koje je trener napisao u napomeni (npr. "to ima oko 250 kcal"); 3) ako ni toga nema, zvanične vrednosti sa deklaracije tog proizvoda kako ih znaš. Za 2) i 3) napiši ga kao novu stavku {"new":{"n":"naziv","cat":"slatkisi","k":kcal,"p":P,"c":UH,"f":M},"g":grama} sa vrednostima na 100 g (ako trener da kcal za ceo komad, preračunaj na 100 g). Ostatak dana prilagodi da zbir ostane u cilju.
- Ako trener traži neku drugu namirnicu koje nema na listi, napiši je isto kao novu stavku sa "new" i realnim vrednostima na 100 g.
- "title" je kratak naziv jela na srpskom. "prep" je priprema u 1 do 3 kratke rečenice. Bez naziva brendova.

FORMAT: odgovori SAMO JSON objektom, bez ikakvog drugog teksta:
{"meals":[{"slot":"d","title":"Omlet sa sirom i povrćem","items":[{"id":"c4","pc":3},{"id":"u1015","g":100}],"prep":"..."}]}

NAMIRNICE po kategorijama (id|naziv|kcal|P|UH|M na 100 g):
${foodLines(DD)}

SLATKIŠI I PIĆA (samo na zahtev trenera; id|naziv|kcal|P|UH|M na 100 g):
${treatLines(DD)}

OBROCI NAŠEG TIMA (uzor; slot naziv: namirnice i gramaže za prosečnu ženu oko 1600 kcal; za svaku namirnicu uzmi id iste ili najbliže namirnice sa liste NAMIRNICE):
${tplMealLines(P,DD,dayNo)}

NAŠI RECEPTI (svaki obrok biraj odavde ili iz obroka našeg tima, svoje jelo samo kad baš ništa ne može, najviše jedno dnevno):
${recipeLines(DD)}`; }
function revisePrompt(P,day,tg,di){ ishBanP=P; const DD=dietOfDay(P,di||0); const t=dayMac(day);
  const cur=day.meals.map(m=>`${m.slot} "${m.title}": `+m.items.map(it=>{ const f=fd(it.id); return `${it.id} ${dispName(f)} ${f.pc||f.po?it.pc+' kom':it.g+' g'}`; }).join(', ')).join('\n');
  const d=k=>{ const x=r0(t[k]-tg[k]); return (x>0?'+':'')+x; };
  return `Ti si nutricionista. Ovaj dnevni jelovnik ne može da se uklopi u cilj samo menjanjem gramaže. Promeni SASTAV (dodaj, ukloni ili zameni pojedine namirnice) tako da cilj bude dostižan. Zadrži obroke, redosled i ideju jela koliko god možeš. Kad promeniš namirnice u obroku, uskladi i naziv i pripremu sa novim namirnicama.

CILJ: ${tg.k} kcal, P ${tg.p} g, UH ${tg.c} g, M ${tg.f} g.
TRENUTNO (posle doterivanja grama): ${r0(t.k)} kcal (${d('k')}), P ${r0(t.p)} (${d('p')}), UH ${r0(t.c)} (${d('c')}), M ${r0(t.f)} (${d('f')}).
TIP ISHRANE: ${DIET_L[DD]}. WHEY: ${P.whey&&!DD.startsWith('posno')?'da':'ne'}.
PODACI O KLIJENTU:
${clientLines(P)}

TRENUTNI DAN:
${cur}

Ista pravila: samo id sa liste, sirova gramaža u koracima od 5 g (preko 100 g od 10 g), komadi preko "pc", protein u svakom obroku, začini se ne pišu. Realne porcije (salata uz obrok 50 ili 100 g, kukuruz najviše 50 g, voće ceo komad 120 do 200 g), najviše 1 vrsta sira po obroku, u planu najviše 2 vrste hleba i 2 vrste jogurta/skyra, palačinke 1 do 2 jaja i 30 do 50 g brašna po porciji. Voće ne mešaj u slano jelo: ako je u obroku sa mesom, ribom ili jajima, u pripremi napiši da se pojede posle obroka. Orašaste plodove i semenke NE posipaj preko jaja, mesa, ribe ni kuvanih jela, u pripremi napiši da se pojedu uz obrok. Posipanje je u redu samo preko salate, kaše, jogurta i slatkih činija. Suva soja (odresci, ljuspice, komadići) najviše 60 g po obroku za žene i 80 g za muškarce. Bela riba (oslić, pastrmka, brancin) kao glavni protein: žene 150 do 200 g, muškarci 200 do 300 g. Hleb uz kuvana jela dodaj samo ako danu fale kalorije i ugljeni hidrati. Narezak (pileća i ćureća prsa, pečenica, šunka, pršuta) i sveže meso NIKAD u istom obroku. Ovsene pahuljice i cela jaja ne idu u isti obrok, osim kad su zajedno u palačinki, mafinu ili drugom testu. Mladi, sitni i posni sir ne idu sa pahuljicama. Povrće, krompir i batat piši u okruglim količinama: 50, 100, 150, 200, 250 g. Whey ide 20 ili 30 g za žene, 30 ili 40 g za muškarce, ništa između. Za salatu uz obrok koristi stavku „Salata/sveže povrće po izboru” kad god konkretno povrće nije deo recepta. Kikiriki puter i drugi puteri od orašastih idu najviše 20 g po obroku za žene i 25 g za muškarce. U ovsenoj kaši ovsenih ide najmanje 40 g. U jednom danu najviše DVE vrste svežeg mesa, a najbolje jedna (na primer piletina i za ručak i za večeru), da se klijentu olakša spremanje. Doručak je uvek jedno od ovoga: jaja u nekoj varijanti, kaša ili obrok sa proteinom (whey, skyr, grčki jogurt, posni sir), tunjevina ili sardina sa hlebom, a kod posta na vodi tofu. Jela kao punjene paprike, pasulj, musaka, pite i slična kuvana jela ne idu za doručak. Skupe namirnice (losos, lignje, brancin, orada, gambori, biftek) ne stavljaj, osim ako ih je klijent sam naveo kao omiljene, ako u smernicama piše da je budžet za hranu visok (preko 15 € dnevno ili „skupo”), ili ih trener traži. Proja i gibanica mogu za doručak samo povremeno, ne kao redovan doručak. Pašteta od oslića sa hlebom ide samo u posnim jelovnicima. Isti prilog (krompir ili batat, pirinač, testenina) ide najviše jednom u danu; samo kod 5 obroka ili unosa od 2500 kcal i više za muškarce, odnosno 2000 kcal i više za žene, pirinač ili testenina smeju u dva obroka istog dana. Namirnice koje je klijent naveo kao omiljene imaju prioritet: svaka treba da se pojavi u bar polovini dana (na primer omiljeni integralni pirinač kao prilog umesto krompira). Kad dan ima previše masti, biraj nemasne mlečne proizvode (grčki jogurt 0%, mleko 1,5%, mladi sir 1%, pavlaka 12%) umesto punomasnih. Za muškarce na 2400 kcal i više pirinač, testenina i hleb smeju do 150 g po obroku. Grašak kao dodatak jelu ide najviše 100 g. Više (do 250 g) sme samo kad je grašak glavni prilog i stoji u nazivu jela (grašak sa piletinom, pire od graška) ili je jelo čorba ili varivo. Ovsena kaša se kuva na vodi. Mleko u kašu NE dodaješ sam, ide samo ako ga naš recept već ima ili ako ga smernice trenera traže. Tada mleka ide tačno 3 do 4 puta više od ovsenih (na 50 g ovsenih 150 do 200 ml), nikad manje. Ovsenih najviše 60 g za žene i 80 g za muškarce: ako kaši treba više kalorija, dodaj bananu, med do 20 g ili kornfleks 20 do 30 g, ne više ovsenih. Krompir i batat kao prilog najmanje 150 g, jogurt uz obrok najmanje 50 g (kao namaz u tortilji najmanje 30 g), pirinčane galete najmanje 4 komada. Uz jaja nikad krompir ni sveže meso (samo suhomesnato, tunjevina sme u salati), cela jaja i belanca nikad zajedno, a u smesama (palačinke, proja, mafini) sve namirnice smese menjaj istim faktorom.${bfRule(P)}${banRule(P)}${hashiRules(P)}${anemRules(P)}${irRules(P)}${glutenRule(P)}
FORMAT: SAMO JSON {"meals":[{"slot":"d","title":"...","items":[{"id":"...","g":100}],"prep":"..."}]}

NAMIRNICE po kategorijama (id|naziv|kcal|P|UH|M na 100 g):
${foodLines(DD)}`; }
function parseDay(res,P){ const meals=Array.isArray(res?.meals)?res.meals:Array.isArray(res)?res:[]; const warn=[];
  const out=P.slots.map((s,i)=>{ const m=meals.find(x=>x&&x.slot===s)||meals[i]||{}; const items=(Array.isArray(m.items)?m.items:[]).filter(it=>it&&typeof it==='object').map(it=>{ if(it&&it.new&&!fd(it.id)) it.id=addEstFood(it.new); const n=normItem({id:String(it.id||''),g:it.g,pc:it.pc}); if(n&&fd(n.id)?.est) n.lock=1; if(n&&it.lock){ const f=fd(n.id); n.lock=1; if(f.pc||f.po){ if(it.pc){ n.pc=Math.max(1,Math.round(+it.pc)); if(!f.po) n.g=n.pc*f.pc; } } else if(it.g) n.g=Math.max(1,Math.round(+it.g)); } if(!n) warn.push('nepoznat id '+it.id); return n; }).filter(Boolean);
    const o={slot:s,title:String(m.title||SLOT_L[s]).slice(0,90),prep:String(m.prep||'').slice(0,500),items}; if(m.fix){ o.ed=1; o.fx=1; } return o; });
  return addBrazil({meals:out,warn},P); }
function addEstFood(o){ const n=String(o.n||'Namirnica').slice(0,60); const key=normS(n); const ex=Object.values(FMAP).find(x=>x.est&&normS(x.n)===key); if(ex) return ex.id; const id='e'+Date.now().toString(36)+Math.random().toString(36).slice(2,5); FMAP[id]={id,n,cat:CATS.includes(o.cat)?o.cat:'slatkisi',k:+o.k||0,p:+o.p||0,c:+o.c||0,f:+o.f||0,use:0,est:1}; return id; }
function sampleErr(e){ const c=e?.code; return {not_granted:'Nisi dozvolio korišćenje Claude-a u ovoj aplikaciji.',sampling_disabled:'Claude nije dostupan za ovaj nalog.',rate_limited:'Previše zahteva ili je dostignut limit korišćenja. Probaj malo kasnije.',session_expired:'Prijavi se ponovo.',invalid_json:'Claude nije vratio ispravan format. Probaj ponovo.',refused:'Claude je odbio zahtev.',cancelled:'Zaustavljeno.'}[c]||('Greška: '+(e&&e.message&&!c?errTxt(e):(e?.message||c||e))); }

function planPrompt(P,idxs,prevTitles){ ishBanP=P; ishFamNow=false; const sh=shares(P.slots); const tg={k:P.kcal,p:P.p,c:P.c,f:P.f};
  const diets=[...new Set(idxs.map(i=>dietOfDay(P,i)))];
  const mt=P.slots.map(s=>`- ${s} = ${prL(s)}: oko ${r0(tg.k*sh[s])} kcal, P ${r0(tg.p*sh[s])} g, UH ${r0(tg.c*sh[s])} g, M ${r0(tg.f*sh[s])} g`).join('\n');
  const dl=idxs.map(i=>{ const DD=dietOfDay(P,i); return `- Dan ${i+1}: ${DIET_L[DD]}${DD.startsWith('posno')?' (bez mesa, mleka, sira, jaja'+(DD==='posno_riba'?'; riba dozvoljena':'')+(DD==='posno_voda'?'; bez ulja':'')+')':''}`; }).join('\n');
  const anyPost=diets.some(d=>d.startsWith('posno'));
  const tmp=dayPrompt(P,idxs[0]+1,prevTitles);
  const rules=tmp.slice(tmp.indexOf('PRAVILA:'),tmp.indexOf('FORMAT:'));
  return `Ti si nutricionista tima Body Transform Fitness (Srbija). Napravi jelovnik za ${idxs.length===1?'1 dan':idxs.length+' dana'} (dani ${idxs.map(i=>i+1).join(', ')} od ukupno ${P.days}) za klijenta online mentorstva. Svaki dan je poseban i treba da bude raznovrstan u odnosu na ostale.

CILJ SVAKOG DANA: ${tg.k} kcal, proteini ${tg.p} g, ugljeni hidrati ${tg.c} g, masti ${tg.f} g.
OBROCI U SVAKOM DANU, tačno ovim redom, sa okvirnim ciljem:
${mt}
TIP ISHRANE PO DANIMA:
${dl}
${anemDays(P,idxs)}WHEY PROTEIN: ${P.whey?`mrsnim danima može whey u kašama, šejkovima, pudinzima (najviše 1-2 puta dnevno), količina prema obroku: obrok treba da ima bar 20 g proteina (najčešće oko 30 g), pa whey ide ${P.sex==='m'?'25, 30 ili 40 g (kod većeg unosa i 50 g)':'20, 25 ili 30 g'}, nikad 15 g`+(anyPost?'; posnim danima umesto whey-a biljni protein (prah)':''):'NE koristi whey ni proteinske praškove'}.

PODACI O KLIJENTU:
${clientLines(P)}

${prevTitles.length?`JELA IZ RANIJIH DANA OVOG PLANA (${P.rep?'doručak i užine smeš da ponoviš, ručak i večeru promeni':'ne ponavljaj ih'}):\n${prevTitles.join('; ')}\n`:''}${P.rep?'Doručak i užine mogu da se ponavljaju između dana, ručak i večera neka budu različiti.\n':'Ne ponavljaj ista jela između dana, variraj izvore proteina i ugljenih hidrata.\n'}
${rules}
FORMAT: odgovori SAMO JSON objektom, bez ikakvog drugog teksta:
{"days":[{"day":${idxs[0]+1},"meals":[{"slot":"${P.slots[0]}","title":"Naziv jela","items":[{"id":"c4","pc":3},{"id":"u1015","g":100}],"prep":"..."}]}]}

NAMIRNICE po kategorijama (id|naziv|kcal|P|UH|M na 100 g):
${foodLines(diets)}

SLATKIŠI I PIĆA (samo na zahtev trenera; id|naziv|kcal|P|UH|M na 100 g):
${treatLines(diets.includes('mrsno')?'mrsno':diets[0])}

OBROCI NAŠEG TIMA (uzor; slot naziv: namirnice i gramaže za prosečnu ženu oko 1600 kcal; za svaku namirnicu uzmi id iste ili najbliže namirnice sa liste NAMIRNICE):
${tplMealLines(P,diets.includes('mrsno')?'mrsno':diets[0],idxs[0]+1,idxs.length>2?12:8)}

NAŠI RECEPTI (svaki obrok biraj odavde ili iz obroka našeg tima, svoje jelo samo kad baš ništa ne može, najviše jedno dnevno):
${recipeLines(diets.includes('mrsno')?'mrsno':diets[0])}`; }
function revisePlanPrompt(P,bad){ ishBanP=P; const tg={k:P.kcal,p:P.p,c:P.c,f:P.f}; const diets=[...new Set(bad.map(b=>dietOfDay(P,b.i)))];
  const d=(t,k)=>{ const x=r0(t[k]-tg[k]); return (x>0?'+':'')+x; };
  const cur=bad.map(({i,day})=>{ const t=dayMac(day); const iss=(day.iss||[]).length?`\nPROBLEMI ZA ISPRAVKU: ${day.iss.join('; ')}`:''; return `DAN ${i+1} (${DIET_L[dietOfDay(P,i)]})${iss}\nPosle doterivanja grama: ${r0(t.k)} kcal (${d(t,'k')}), P ${r0(t.p)} (${d(t,'p')}), UH ${r0(t.c)} (${d(t,'c')}), M ${r0(t.f)} (${d(t,'f')})\n`+day.meals.map(m=>`${m.slot} "${m.title}": `+m.items.map(it=>{ const f=fd(it.id); return `${it.id} ${dispName(f)} ${f.pc||f.po?it.pc+' kom':it.g+' g'}`; }).join(', ')).join('\n'); }).join('\n\n');
  return `Ti si nutricionista. Ovi dnevni jelovnici imaju problem: ili ne mogu da se uklope u cilj samo menjanjem gramaže, ili krše pravila kombinovanja (navedeno kod svakog dana). Za svaki dan promeni SASTAV (dodaj, ukloni ili zameni pojedine namirnice) tako da cilj bude dostižan i da navedeni problemi nestanu. Pravila: jedan izvor skroba po obroku (bez hleba uz krompir, pirinač ili testeninu); jaja i whey ne zajedno osim u proteinskim palačinkama; uz jaja nikad krompir ni sveže meso (samo suhomesnato, tunjevina sme u salati, izuzetak zapečena jela kao musaka); cela jaja i belanca nikad zajedno; u smesama (palačinke, proja, mafini) sve namirnice smese menjaj istim faktorom i ne razbijaj srazmeru recepta;${banOf(P).length?' ZAKON BROJ 1: klijent ne jede '+banOf(P).map(b=>b.label).join(', ')+', to nikad ne stavljaj;':''}${P.bf==='slan'?' doručak samo slan, klijent ne jede sladak doručak;':''} ista namirnica najviše jednom dnevno i ne u većini dana; ${P.budget==='eko'?'bez skupih namirnica':P.budget==='free'?'':'skupe namirnice najviše jednom u planu'}. Zadrži obroke, redosled i ideju jela koliko možeš. Kad promeniš namirnice u obroku, uskladi i naziv i pripremu sa novim namirnicama. Smernice trenera imaju prednost: ako je neki navedeni problem izričito dozvoljen smernicama, njega ne menjaj.

CILJ SVAKOG DANA: ${tg.k} kcal, P ${tg.p} g, UH ${tg.c} g, M ${tg.f} g. WHEY: ${P.whey?'da (posnim danima biljni protein)':'ne'}.
PODACI O KLIJENTU:
${clientLines(P)}

${cur}

Ista pravila: samo id sa liste, sirova gramaža u koracima od 5 g (preko 100 g od 10 g), komadi preko "pc", protein u svakom obroku, poštuj post, začini se ne pišu. Realne porcije (salata uz obrok 50 ili 100 g, kukuruz najviše 50 g, voće ceo komad 120 do 200 g), najviše 1 vrsta sira po obroku, u planu najviše 2 vrste hleba i 2 vrste jogurta/skyra, palačinke 1 do 2 jaja i 30 do 50 g brašna po porciji. Voće ne mešaj u slano jelo: ako je u obroku sa mesom, ribom ili jajima, u pripremi napiši da se pojede posle obroka. Orašaste plodove i semenke NE posipaj preko jaja, mesa, ribe ni kuvanih jela, u pripremi napiši da se pojedu uz obrok. Posipanje je u redu samo preko salate, kaše, jogurta i slatkih činija. Suva soja (odresci, ljuspice, komadići) najviše 60 g po obroku za žene i 80 g za muškarce. Bela riba (oslić, pastrmka, brancin) kao glavni protein: žene 150 do 200 g, muškarci 200 do 300 g. Hleb uz kuvana jela dodaj samo ako danu fale kalorije i ugljeni hidrati. Narezak (pileća i ćureća prsa, pečenica, šunka, pršuta) i sveže meso NIKAD u istom obroku. Ovsene pahuljice i cela jaja ne idu u isti obrok, osim kad su zajedno u palačinki, mafinu ili drugom testu. Mladi, sitni i posni sir ne idu sa pahuljicama. Povrće, krompir i batat piši u okruglim količinama: 50, 100, 150, 200, 250 g. Whey ide 20 ili 30 g za žene, 30 ili 40 g za muškarce, ništa između. Za salatu uz obrok koristi stavku „Salata/sveže povrće po izboru” kad god konkretno povrće nije deo recepta. Kikiriki puter i drugi puteri od orašastih idu najviše 20 g po obroku za žene i 25 g za muškarce. U ovsenoj kaši ovsenih ide najmanje 40 g. U jednom danu najviše DVE vrste svežeg mesa, a najbolje jedna (na primer piletina i za ručak i za večeru), da se klijentu olakša spremanje. Doručak je uvek jedno od ovoga: jaja u nekoj varijanti, kaša ili obrok sa proteinom (whey, skyr, grčki jogurt, posni sir), tunjevina ili sardina sa hlebom, a kod posta na vodi tofu. Jela kao punjene paprike, pasulj, musaka, pite i slična kuvana jela ne idu za doručak. Skupe namirnice (losos, lignje, brancin, orada, gambori, biftek) ne stavljaj, osim ako ih je klijent sam naveo kao omiljene, ako u smernicama piše da je budžet za hranu visok (preko 15 € dnevno ili „skupo”), ili ih trener traži. Proja i gibanica mogu za doručak samo povremeno, ne kao redovan doručak. Pašteta od oslića sa hlebom ide samo u posnim jelovnicima. Isti prilog (krompir ili batat, pirinač, testenina) ide najviše jednom u danu; samo kod 5 obroka ili unosa od 2500 kcal i više za muškarce, odnosno 2000 kcal i više za žene, pirinač ili testenina smeju u dva obroka istog dana. Namirnice koje je klijent naveo kao omiljene imaju prioritet: svaka treba da se pojavi u bar polovini dana (na primer omiljeni integralni pirinač kao prilog umesto krompira). Kad dan ima previše masti, biraj nemasne mlečne proizvode (grčki jogurt 0%, mleko 1,5%, mladi sir 1%, pavlaka 12%) umesto punomasnih. Za muškarce na 2400 kcal i više pirinač, testenina i hleb smeju do 150 g po obroku. Grašak kao dodatak jelu ide najviše 100 g. Više (do 250 g) sme samo kad je grašak glavni prilog i stoji u nazivu jela (grašak sa piletinom, pire od graška) ili je jelo čorba ili varivo. Ovsena kaša se kuva na vodi. Mleko u kašu NE dodaješ sam, ide samo ako ga naš recept već ima ili ako ga smernice trenera traže. Tada mleka ide tačno 3 do 4 puta više od ovsenih (na 50 g ovsenih 150 do 200 ml), nikad manje. Ovsenih najviše 60 g za žene i 80 g za muškarce: ako kaši treba više kalorija, dodaj bananu, med do 20 g ili kornfleks 20 do 30 g, ne više ovsenih. Krompir i batat kao prilog najmanje 150 g, jogurt uz obrok najmanje 50 g (kao namaz u tortilji najmanje 30 g), pirinčane galete najmanje 4 komada. Uz jaja nikad krompir ni sveže meso (samo suhomesnato, tunjevina sme u salati), cela jaja i belanca nikad zajedno, a u smesama (palačinke, proja, mafini) sve namirnice smese menjaj istim faktorom.${bfRule(P)}${banRule(P)}${hashiRules(P)}${anemRules(P)}${irRules(P)}${glutenRule(P)}
FORMAT: SAMO JSON {"days":[{"day":${bad[0].i+1},"meals":[{"slot":"d","title":"...","items":[{"id":"...","g":100}],"prep":"..."}]}]}

NAMIRNICE po kategorijama (id|naziv|kcal|P|UH|M na 100 g):
${foodLines(diets)}`; }
function parsePlan(res,P,idxs){ const arr=Array.isArray(res?.days)?res.days:Array.isArray(res)?res:[]; const out={};
  idxs.forEach((i,k)=>{ const r=arr.find(x=>+x?.day===i+1)||arr[k]; if(!r) return; const day=parseDay(r,P); const DD=dietOfDay(P,i);
    day.meals.forEach(m=>{ m.items=m.items.filter(it=>{ const f=fd(it.id); return f&&(f.est||it.lock||f.cat==='slatkisi'||f.cat==='napici'||dietOk(f,DD)); }); }); out[i]=day; });
  return out; }
async function ishGenChunk(P,idxs,prevTitles,signal,log){ const tg={k:P.kcal,p:P.p,c:P.c,f:P.f};
  if(appOn(P)){ await tplLoad(); const res={}; const prev=(prevTitles||[]).slice(); const keep=draft.days.length; const canAi=!(P.noAi||P.ax.skip); const acc=[...((draft&&draft.days)||[])]; for(const i of idxs){ const d=appDay(P,i,prev,{ctx:acc}); if(d&&(!(d.iss&&d.iss.length)||!canAi)){ res[i]=d; acc[i]=d; d.meals.forEach(m=>prev.push(m.title)); } else break; } return res; }
  sampleFn=sampleFn||await claude.use('sample'); if(!sampleFn) throw new Error('Claude nije dostupan u ovom prikazu');
  await tplLoad(); const res=await sampleFn.json(planPrompt(P,idxs,prevTitles),{modelTier:'default',signal,cache:false});
  const days=parsePlan(res,P,idxs); const bad=[];
  const ctx=[...(draft?.days||[])]; idxs.forEach(i=>{ const d=days[i]; if(!d||!d.meals.some(m=>m.items.length)){ days[i]=null; return; } d.ok=optimizeDay(d,tg); ctx[i]=d; });
  idxs.forEach(i=>{ const d=days[i]; if(!d) return; d.iss=dayIssues(d,P,ctx,i); if((!d.ok||d.iss.length)&&!d.meals.some(m=>m.fx)) bad.push({i,day:d}); else if(!d.ok&&d.meals.some(m=>m.fx)) log(`Dan ${i+1}: obroci su po smernicama trenera, ništa nije dodato. Dan nije u makrosima, pogledaj ga.`); });
  if(bad.length){ log(`Doterujem sastav za ${bad.length===1?'dan '+(bad[0].i+1):bad.length+' dana'}...`);
    try{ const r2=await sampleFn.json(revisePlanPrompt(P,bad),{modelTier:'default',signal,cache:false}); const fixed=parsePlan(r2,P,bad.map(b=>b.i));
      const dist=d=>{ const t=dayMac(d); return Math.abs(t.p-tg.p)/5+Math.abs(t.c-tg.c)/5+Math.abs(t.f-tg.f)/5+Math.abs(t.k-tg.k)/50; };
      bad.forEach(({i,day})=>{ const d2=fixed[i]; if(!d2||!d2.meals.some(m=>m.items.length)) return; const ok2=optimizeDay(d2,tg); const ctx2=[...ctx]; ctx2[i]=d2; const iss2=dayIssues(d2,P,ctx2,i); const score=(d,ok,iss)=>(ok?0:dist(d))+iss.length*2; if(score(d2,ok2,iss2)<score(day,day.ok,day.iss)){ d2.ok=ok2; d2.iss=iss2; days[i]=d2; ctx[i]=d2; } }); }catch(e){ if(e?.code==='cancelled') throw e; } }
  return days; }
async function ishAddRec(di,mi){ const m=draft&&draft.days[di]&&draft.days[di].meals[mi]; if(!m||!m.items.length) return; const t=String(m.title||'').trim(); if(t.length<4){ toast('Prvo upiši naziv jela'); return; } if(isOurMeal(m)){ toast('Ovo jelo je već u receptima'); return; }
  const dd=dietOfDay(draft.params,di)||'mrsno', g=[dd.startsWith('posno')?'posno':'mrsno']; if(dd==='posno_voda') g.push('posno_voda'); if(dd==='vege') g.push('vege'); if(isSweetMeal(m)) g.push('slatko');
  const x=m.items.filter(it=>fd(it.id)).map(it=>({id:it.id,...(it.g!=null?{g:it.g}:{}),...(it.pc!=null?{pc:it.pc}:{})})); const ing=m.items.map(it=>{ const f=fd(it.id); return f?dispName(f)+' '+qtyText(it):''; }).filter(Boolean).join(', ');
  const data={t,m:m.slot[0]==='u'?'u':m.slot,g,i:ing,p:m.prep||'',x,src:'claude',updatedAt:Date.now()};
  try{ await saveDoc('recipes',null,data,recipesx); _ourT=null; toast('Dodato u naše recepte: '+t); renderDraft(); }catch(e){ console.error(e); toast('Recept nije sačuvan'); } }
async function ishBfFix(di){ if(ishBusy||!draft) return; const day=draft.days[di]; if(!day) return; sampleFn=sampleFn||await claude.use('sample'); if(!sampleFn){ toast('Claude nije dostupan u ovom prikazu. Na doručku klikni „Zameni jelo".'); return; }
  const P=draft.params, tg={k:P.kcal,p:P.p,c:P.c,f:P.f}; ishBusy=true; toast('Claude pravi slan doručak, oko pola minuta...');
  try{ const d0=JSON.parse(JSON.stringify(day)); d0.iss=['Doručak je sladak, a klijent ne jede sladak doručak. Zameni SAMO doručak slanim jelom (jaja, sir, suhomesnato, tunjevina, hleb ili tost, povrće). Ostale obroke ne menjaj.'];
    const r=await sampleFn.json(revisePlanPrompt({...P,bf:'slan'},[{i:di,day:d0}]),{modelTier:'default',cache:false}); const fx=parsePlan(r,P,[di])[di]; const nb=fx&&fx.meals.find(m=>m.slot==='d'&&m.items.length); if(!nb) throw new Error('nema');
    const bi=day.meals.findIndex(m=>m.slot==='d'); if(bi<0) throw new Error('nema'); day.meals[bi]=nb; day.ok=optimizeDay(day,tg); toast(isSweetMeal(nb)?'Claude je opet dao sladak doručak. Probaj ponovo ili klikni „Zameni jelo".':'Doručak je zamenjen slanim, ostali obroci su isti.'); }
  catch(e){ toast(e&&e.message==='nema'?'Zamena nije uspela, probaj ponovo':sampleErr(e)); }
  ishBusy=false; renderDraft(); }
// ---- Aplikacija sastavlja dan iz recepata, Claude samo kad mora ----
const AX_STOP=new Set('klijent klijentkinja klijentu njemu njoj njega ona onaj ovaj taj koji koja koje sto sta kako gde ali ili niti ako jer pa te da je su se bi bih sam smo ste nije nisu ima imaju ima imam moze mogu treba trebalo bude budu biti kao kod iz za na sa bez od do po uz pre posle oko pri u i a ni o to ovo ono ove ovi tako vrlo dosta malo mnogo bas veoma cesto retko ponekad nekad uvek nikad nikada inace uglavnom takodje jos vec samo cak sve svi sva nista nesto neke neki razne razni vrste vrsta stvari stvar tipa npr itd itd. generalno realno znaci pored toga tome ovoga molim hvala stavi stavis stavite ubaci ubacis dodaj dodas neka nek mu joj im ga je ih mi me ti te nam vam si'.split(' '));
const AX_TRIGW=/^(meso|mesa|proizvod\w*|voli|vole|volim|jede|jedu|jedem|podnosi|podnosim|sme|smem|alerg\w*|intoleranc\w*|smeta\w*|izbaci\w*|izbegava\w*|ipak|dozvoljen\w*|omiljen\w*|obozava\w*|preferira\w*|najvise|najradije|rado|zabranjen\w*|nikako|uopste|namirnic\w*|hran\w*|jel\w*|obrok\w*)$/;
const AX_PREPW=/^(priprem\w*|kuvanj\w*|kuva\w*|sprem\w*|recept\w*|min|minut\w*|vremen\w*|nema|brz\w*|najvise|max\w*|maks\w*|ispod|oko|jednostavn\w*|lak\w*|posao|posla)$/;
const AX_HEALTHW=/^(hashi\w*|hasimot\w*|tiroid\w*|stitn\w*|zlezd\w*|insulin\w*|rezistenc\w*|anemi\w*|gvozd\w*|gluten\w*|celijak\w*|celiak\w*|dijagnoz\w*|ima|zbog)$/;
const AX_LIKE=/\b(voli|vole|omiljen\w*|obo[zž]ava\w*|preferira\w*|najradije|rado jede|najvi[sš]e jede)\b/i;
const AX_STYLE=/^(kuvan\w*|pecen\w*|przen\w*|dinstan\w*|grilovan\w*|pohovan\w*|baren\w*)$/;
function axIsFood(w){ try{ if(BAN_MAP.some(([rx])=>rx.test(w))) return true; return banNames().has(w.slice(0,Math.min(5,w.length))); }catch(e){ return false; } }
function axSegs(P){ const out=[]; const add=(t,src)=>String(t||'').split(/\n|[.;!?](?=\s|$)/).forEach(s=>{ s=s.replace(/^[\s\-–•*\d.)]+/,'').trim(); if(s.length>=3) out.push({t:s,src}); });
  add(P&&P.note,'smernice'); try{ const q=P&&P.qi!==''&&P.qi!=null&&typeof QRESP!=='undefined'&&QRESP?QRESP[+P.qi]:null; if(q){ [q.nevoli,q.alerg].forEach(v=>{ if(v&&!/^\s*(ni[sš]ta|nema|nemam|ne|ne znam|\/|-|x)\s*\.?\s*$/i.test(String(v))) add('ne jede: '+v,'upitnik'); }); } }catch(e){}
  return out; }
// vraca recenice koje aplikacija ne ume da procita
function noteRest(P){ const rest=[]; let fam=''; try{ fam=famLineOf(P)||''; }catch(e){}
  axSegs(P).forEach(({t})=>{ if(fam&&fam.includes(t)) return; const n=normS(t); if(!n) return; let W=n.split(' ').filter(w=>w.length>=3&&!AX_STOP.has(w)&&!/^\d+$/.test(w));
    const neg=BAN_TRIG.test(t), allow=BAN_ALLOW.test(t), like=!neg&&AX_LIKE.test(t); let nut=false; try{ nut=NONUT_RX.test(t); }catch(e){}
    let prep=0; try{ prep=prepLim({note:t}); }catch(e){}
    if(prep) W=W.filter(w=>!AX_PREPW.test(w));
    if(neg||allow||like){ W=W.filter(w=>!AX_TRIGW.test(w)&&!(axIsFood(w)&&!AX_STYLE.test(w))&&!(nut&&/^(oras\w*|plod\w*|kikiriki\w*)$/.test(w))); }
    if(HASHI_RX.test(t)||GLUTEN_BAD_RX.test(t)||/insulin|anemij|rezistenc/i.test(t)) W=W.filter(w=>!AX_HEALTHW.test(w));
    if(!(neg||allow||like||prep)){ if(!W.length) return; rest.push(t); return; }
    if(W.filter(w=>w.length>=4).length) rest.push(t); });
  return rest; }
// sta klijent voli, procitano bez Claude-a
function likeStems(P){ const S=new Set(); try{ const q=P&&P.qi!==''&&P.qi!=null&&typeof QRESP!=='undefined'&&QRESP?QRESP[+P.qi]:null; if(q&&q.top5) normS(q.top5).split(' ').forEach(w=>{ if(w.length>=4&&!AX_STOP.has(w)&&axIsFood(w)) S.add(w.slice(0,Math.min(5,w.length))); }); }catch(e){} axSegs(P).forEach(({t})=>{ if(BAN_TRIG.test(t)||!AX_LIKE.test(t)) return; normS(t).split(' ').forEach(w=>{ if(w.length>=4&&!AX_STOP.has(w)&&!AX_TRIGW.test(w)&&axIsFood(w)) S.add(w.slice(0,Math.min(5,w.length))); }); });
  try{ ((P&&P.ax&&P.ax.voli)||[]).forEach(x=>normS(x).split(' ').forEach(w=>{ if(w.length>=4) S.add(w.slice(0,Math.min(5,w.length))); })); }catch(e){} return S; }
function appNoAi(){ const e=$('ishNoAi'); return !!(e&&e.checked); }
function appOn(P){ return !!(P&&P.ax&&!P.ax.full); }
const _axC={};
async function appRead(rest,signal){ const key=rest.join('|'); if(_axC[key]) return _axC[key];
  const pr=`Ti si pomoćnik nutricioniste. Trener je napisao smernice za plan ishrane klijenta. Aplikacija sama sastavlja jelovnik iz gotovih recepata i ume da primeni SAMO ova pravila:
- ne_jede: namirnice ili jela koja klijent ne jede (lista reči, po jedna namirnica)
- voli: namirnice koje klijent voli ili treba češće da dobija (lista reči)
- vreme_min: najduže vreme pripreme obroka u minutima (broj ili null)
- obrok: šta mora da bude u kom obroku, ključne reči sastojka ili vrste jela. Ključevi: d (doručak), r (ručak), v (večera), u (užina). Primer: {"d":["šejk"]}
- ostalo: SVE što se ne može izraziti gornjim pravilima (tačan raspored jela po danima, količine, broj obroka, načini pripreme, posebni zahtevi). Prepiši takvu rečenicu u ovu listu.

Pretvori sledeće rečenice u ta pravila. Ne izmišljaj ništa čega nema u tekstu. Ako nisi siguran, stavi rečenicu u "ostalo".

REČENICE:
${rest.map((r,i)=>(i+1)+'. '+r).join('\n')}

Vrati SAMO JSON: {"ne_jede":[],"voli":[],"vreme_min":null,"obrok":{},"ostalo":[]}`;
  const r=await sampleFn.json(pr,{modelTier:'default',signal,cache:false}); const arr=v=>(Array.isArray(v)?v:[]).map(x=>String(x||'').trim()).filter(Boolean).slice(0,40);
  const ob={}; if(r&&r.obrok&&typeof r.obrok==='object') ['d','r','v','u'].forEach(k=>{ const a=arr(r.obrok[k]); if(a.length) ob[k]=a; });
  const ax={ne_jede:arr(r&&r.ne_jede),voli:arr(r&&r.voli),vreme_min:r&&+r.vreme_min>=5&&+r.vreme_min<=120?Math.round(+r.vreme_min):null,obrok:ob,ostalo:arr(r&&r.ostalo),src:key.slice(0,600)}; _axC[key]=ax; return ax; }
function appAll(){ return [...RECIPES,...recipesx.filter(r=>!r.hidden)].filter(r=>Array.isArray(r.x)&&r.x.length&&r.x.every(x=>fd(x.id))); }
function appHintOk(P){ try{ const ob=P.ax&&P.ax.obrok||{}; const all=appAll(); return Object.keys(ob).every(k=>all.some(r=>String(r.m||'').includes(k)&&appHit(r,ob[k]))); }catch(e){ return false; } }
function appHit(r,words){ const n=normS(r.t+' '+(r.i||'')); return (words||[]).some(w=>normS(w).split(' ').filter(x=>x.length>=3).some(x=>n.includes(x.slice(0,Math.min(5,x.length))))); }
// odlucuje ko pravi dane: aplikacija sama, aplikacija uz Claude citanje, ili ceo Claude
async function appPrep(P,log,signal){ P.noAi=appNoAi(); let rest=[]; try{ rest=noteRest(P); }catch(e){ rest=[]; }
  if(!rest.length){ P.ax={}; log('Dane sastavlja aplikacija iz recepata, bez Claude-a.'); return; }
  if(P.noAi){ P.ax={skip:rest.slice(0,12)}; log('Dane sastavlja aplikacija, Claude je isključen. Deo smernica nije pročitan, proveri dane.'); return; }
  sampleFn=sampleFn||await claude.use('sample'); if(!sampleFn){ P.ax={skip:rest.slice(0,12)}; log('Claude nije dostupan, dane sastavlja aplikacija. Deo smernica nije pročitan, proveri dane.'); return; }
  log(`Claude čita ${rest.length===1?'jednu rečenicu':rest.length+' rečenice'} iz smernica...`);
  let ax=null; try{ ax=await appRead(rest,signal); }catch(e){ if(e?.code==='cancelled'||signal?.aborted) throw e; try{ console.error(e); }catch(x){} }
  if(!ax){ P.ax={full:1}; log('Čitanje smernica nije uspelo, dane pravi Claude.'); return; }
  P.ax=ax; try{ _banC.k=null; }catch(e){}
  if(ax.ostalo.length||!appHintOk(P)){ P.ax={...ax,full:1}; log('Smernice imaju poseban zahtev, dane pravi Claude.'); return; }
  log('Smernice su pročitane, dane sastavlja aplikacija.'); }
const PRICEY_RX=/losos|lignj|brancin|orad[ae]|gambor|skamp|kozic|biftek|ramstek/;
function budgetHi(P){ try{ return /bud[zž]et[^\n.]{0,40}(preko 15|skup|visok|neograni|nije problem|nije bitan)/i.test(String((P&&P.note)||'')); }catch(e){ return false; } }
function isPricey(f){ return !!f&&PRICEY_RX.test(normS(f.gn||f.n)); }
function sideMax(P,slots){ try{ const k=+tgOf(P).k||0; return ((slots&&slots.length>=5)||(P&&P.sex==='m'?k>=2500:k>=2000))?2:1; }catch(e){ return 1; } }
const SIDE_B=[['pirin','pirinac'],['teste','testenina'],['makar','testenina'],['spage','testenina'],['kromp','krompir'],['batat','batat'],['kusku','kuskus'],['kinoa','kinoa'],['heljd','heljda'],['bulgu','bulgur']];
const SIDE_F={pirinac:['pirinač','pirinčem'],testenina:['testenina','testeninom'],krompir:['krompir','krompirom'],batat:['batat','batatom'],kuskus:['kuskus','kuskusom'],kinoa:['kinoa','kinoom'],heljda:['heljda','heljdom'],bulgur:['bulgur','bulgurom']};
const SIDE_TRX=/((mladim|mladi|pečenim|pečeni|kuvanim|kuvani|restovanim|restovani|integralnim|integralni|integralnom|integralna|basmati|belim|beli|pire)\s+)*(krompirom|krompirima|krompira|krompir|batatom|batata|batat|pirinčem|pirinča|pirinač|testeninom|testenine|testenina|makaronama|makarone|špagetama|špagete|taljatelama|taljatele|kuskusom|kuskus|kinoom|kinoa|heljdom|heljda|bulgurom|bulgur)/i;
const SIDE_NOSWAP=/rizot|pilav|bolonj|karbonar|lazanj|pasta|njok|corb|supa|gulas|paprikas|variv|salata od|tortilj|musak|zapec|gratin|punjen|sarm|pire/;
function sideFam(f){ if(!f||f.cat==='hleb') return ''; const g=starchGroup(f); if(g!=='krompir'&&g!=='zitarica') return ''; const n=normS(f.gn||f.n); for(const [st,fm] of SIDE_B) if(n.includes(st)) return fm; return ''; }
function likeRaw(P){ let t=''; try{ t=axSegs(P).filter(x=>AX_LIKE.test(x.t)&&!BAN_TRIG.test(x.t)).map(x=>x.t).join(' '); }catch(e){} try{ const q=P&&P.qi!==''&&P.qi!=null&&typeof QRESP!=='undefined'&&QRESP?QRESP[+P.qi]:null; if(q&&q.top5) t+=' '+q.top5; }catch(e){} try{ t+=' '+((P&&P.ax&&P.ax.voli)||[]).join(' '); }catch(e){} return normS(t); }
function likeSide(P,like){ if(!like||!like.size) return null; const hit=SIDE_B.filter(([st])=>like.has(st)); if(!hit.length) return null; return {fams:[...new Set(hit.map(x=>x[1]))],integ:/integral/.test(likeRaw(P))}; }
function sideFood(fm,integ){ const st=SIDE_B.find(x=>x[1]===fm)[0]; let L=Object.values(FMAP).filter(f=>f&&f.use!==0&&f.cr!==0&&!f.pc&&!f.po&&sideFam(f)===fm&&normS(f.gn||f.n).includes(st)&&!/kuvan|gotov|instant|brasn|pahulj|rezanc|pomfrit|cips|kroket|wedges/.test(normS(f.n))); const I=L.filter(f=>/integral/.test(normS(f.n))); if(integ&&(fm==='pirinac'||fm==='testenina')&&I.length) L=I; else { const L2=L.filter(f=>!/integral/.test(normS(f.n))); if(L2.length) L=L2; } L.sort((a,b)=>String(a.n).length-String(b.n).length); return L[0]||null; }
function likeSideSwap(day,P,like,tg){ try{ const ls=likeSide(P,like); if(!ls) return false; const good=f=>{ const fm=sideFam(f); return !!fm&&ls.fams.includes(fm)&&(!ls.integ||(fm!=='pirinac'&&fm!=='testenina')||/integral/.test(normS(f.n))); };
  const ms=day.meals.filter(m=>m.slot==='r'||m.slot==='v'); if(ms.some(m=>m.items.some(it=>good(fd(it.id))))) return false;
  const cand=[]; ms.forEach(m=>{ const ix=m.items.findIndex(it=>sideFam(fd(it.id))); if(ix<0) return; const of=fd(m.items[ix].id), same=ls.fams.includes(sideFam(of)); if(!same&&SIDE_NOSWAP.test(normS(m.title))) return; cand.push({m,ix,of,same}); }); cand.sort((a,b)=>(b.same?1:0)-(a.same?1:0));
  for(const c of cand){ const tfm=c.same?sideFam(c.of):ls.fams[0]; const nf=sideFood(tfm,ls.integ); if(!nf||String(nf.id)===String(c.of.id)) continue; const bak=JSON.stringify(day); const og=+c.m.items[c.ix].g||100; const g=Math.max(30,Math.round((og*(+c.of.k||100)/(+nf.k||100))/10)*10); const ni=normItem({id:String(nf.id),g}); if(!ni) continue; c.m.items[c.ix]=ni;
    const fo=SIDE_F[tfm]||[String(nf.n).toLowerCase(),String(nf.n).toLowerCase()], pre=ls.integ&&(tfm==='pirinac'||tfm==='testenina'), nom=(pre?(tfm==='pirinac'?'integralni ':'integralna '):'')+fo[0], ins=(pre?(tfm==='pirinac'?'integralnim ':'integralnom '):'')+fo[1];
    c.m.title=String(c.m.title||'').replace(SIDE_TRX,x=>/(om|em|ama|ima)$/i.test(x)?ins:nom).slice(0,90); c.m.prep=(String(c.m.prep||'').trim()+' Prilog u ovom obroku je '+nom+', umesto onog iz recepta'+((tfm==='krompir'||tfm==='batat')?', skuvaj ga ili ispeci.':', skuvaj po uputstvu sa pakovanja.')).trim().slice(0,560); c.m.sw=1;
    let ok=false; try{ ok=!!optimizeDay(day,tg); }catch(e){} if(ok) return true; const o=JSON.parse(bak); Object.keys(day).forEach(k=>delete day[k]); Object.assign(day,o); return false; }
  return false; }catch(e){ return false; } }
function sideIssue(day,P){ try{ const slots=(P&&P.slots)||day.meals.map(m=>m.slot), mx=sideMax(P,slots), cnt={}; day.meals.forEach(m=>{ const s=new Set(); (m.items||[]).forEach(it=>{ const fm=sideFam(fd(it.id)); if(fm==='batat') s.add('krompir'); else if(fm==='krompir'||fm==='pirinac'||fm==='testenina') s.add(fm); }); s.forEach(k=>cnt[k]=(cnt[k]||0)+1); }); const L={krompir:'krompir',pirinac:'pirinač',testenina:'testenina'}; const bad=Object.keys(cnt).filter(k=>cnt[k]>mx); return bad.length?`Dan: ${bad.map(k=>L[k]).join(', ')} u ${cnt[bad[0]]} obroka, isti prilog ide najviše ${mx===1?'jednom':'dva puta'} u danu`:''; }catch(e){ return ''; } }
function appDay(P,idx,prevTitles,opt){ try{ const slots=(P.slots&&P.slots.length?P.slots:['d','r','v']), tg=tgOf(P), diet=dietOfDay(P,idx), isFam=famDays(P).includes(idx);
    let famRec=null; if(isFam){ const want=P.famPick&&P.famPick[idx]; famRec=want?famRecs().find(r=>r.t===want):null; }
    const lim=prepLim(P)||(isFam?15:0), like=likeStems(P), ob=(P.ax&&P.ax.obrok)||{};
    const used=new Set((prevTitles||[]).map(t=>normS(t)));
    const base=appAll().filter(r=>!r.fam&&r.x.every(x=>dietOk(fd(x.id),diet))&&!r.x.some(x=>banHit(fd(x.id),P))&&(P.whey||!r.x.some(x=>isWhey(fd(x.id))))&&(!P.noNuts||!r.x.some(x=>fd(x.id).cat==='orasasti'))&&!(diet==='mrsno'&&(r.g||[]).includes('samo-posno'))&&(budgetHi(P)||!r.x.some(x=>isPricey(fd(x.id)))||r.x.some(x=>isPricey(fd(x.id))&&[...like].some(st=>normS(fd(x.id).gn||fd(x.id).n).includes(st)))||Object.keys(ob).some(k=>ob[k]&&appHit(r,ob[k]))));
    const SMX=sideMax(P,slots), sideCnt={}; try{ ((opt&&opt.ctx)||(draft&&draft.days)||[]).forEach((d,i)=>{ if(!d||i===idx) return; const s=new Set(); (d.meals||[]).forEach(m=>(m.items||[]).forEach(it=>{ const fm=sideFam(fd(it.id)); if(fm) s.add(fm==='batat'?'krompir':fm); })); s.forEach(k=>sideCnt[k]=(sideCnt[k]||0)+1); }); }catch(e){}
    const likeN=r=>{ if(r._lk!=null&&r._lkS===like) return r._lk; const n=normS(r.t+' '+(r.i||'')); let c=0; like.forEach(st=>{ if(n.includes(st)) c++; }); r._lk=c; r._lkS=like; return c; };
    const sc=(r,k)=>{ let s=Math.random()*1.5; const n=normS(r.t+' '+(r.i||'')); s+=Math.min(likeN(r),2)*3; try{ if(k==='r'||k==='v'){ const sf=new Set(); r.x.forEach(x=>{ const fm=sideFam(fd(x.id)); if(fm) sf.add(fm==='batat'?'krompir':fm); }); sf.forEach(fm=>{ if((sideCnt[fm]||0)>=2&&!like.has((SIDE_B.find(b=>b[1]===fm)||[''])[0])) s-=2; }); } }catch(e){} if(ob[k]&&appHit(r,ob[k])) s+=6; if(diet==='mrsno'&&(r.g||[]).some(x=>String(x).startsWith('posno'))) s-=1.5; if(used.has(normS(r.t))) s-=4; if((r.g||[]).includes('retko')) s-=3; try{ if(MAIN_SLOTS.includes(k)){ if(r._pp==null){ let kk=0,pp=0; r.x.forEach(x=>{ const mc=itemMac(normItem({id:String(x.id),g:x.g,pc:x.pc})||{id:x.id,g:0}); kk+=mc.k; pp+=mc.p; }); r._pp=kk?pp*4/kk:0; } if(r._pp<0.15) s-=5; else if(r._pp<0.19) s-=2; } }catch(e){} return s; };
    const C=slots.map(sl=>{ const k=rk(sl); if(sl==='r'&&famRec) return [famRec];
      let L=base.filter(r=>String(r.m||'').includes(k)); if(k==='d'&&P.bf==='slan') { const L2=L.filter(r=>!isSweetMeal({title:r.t,items:r.x})); if(L2.length>=3) L=L2; }
      if(diet==='mrsno'){ const L2=L.filter(r=>!(r.g||[]).some(x=>String(x).startsWith('posno'))&&!r.x.some(x=>/tofu|tempeh|seitan|sejtan|soj/.test(normS(fd(x.id).gn||fd(x.id).n)))); if(L2.length>=3) L=L2; }
      if(ob[k]){ const L2=L.filter(r=>appHit(r,ob[k])); if(L2.length) L=L2; }
      if(lim){ const L2=L.filter(r=>r.tm!=null&&r.tm<=lim); if(L2.length>=3) L=L2; }
      const fresh=L.filter(r=>!used.has(normS(r.t))); if(fresh.length>=3&&!(P.rep&&k!=='r'&&k!=='v'&&false)) L=fresh;
      return L.map(r=>({r,s:sc(r,k)})).sort((a,b)=>b.s-a.s).map(x=>x.r); });
    const ctxP=[...((opt&&opt.ctx)||(draft&&draft.days)||[])];
    const locBad=(r,sl)=>{ try{ const m={slot:sl,title:r.t,prep:'',items:r.x.map(x=>normItem({id:String(x.id),g:x.g,pc:x.pc})).filter(Boolean)}; const one={meals:[m]}; const c=[...ctxP]; c[idx]=one; return (dayIssues(one,P,c,idx)||[]).some(x=>/ne ide kod|ZAMENI|zabranjen|bez glutena|sadrži gluten|gluten|ponavlja previše|već su korišćene|u planu već ima/i.test(x)); }catch(e){ return false; } };
    C.forEach((L,i)=>{ if(slots[i]==='r'&&famRec) return; const L2=L.filter(r=>!locBad(r,slots[i])); if(L2.length>=2) C[i]=L2; });
    const KEYC=new Set(['meso','riba','jaja','mlecni','hleb','zitarice','mahunarke','suplementi','orasasti','proteinski proizvodi']);
    const keysOf=r=>{ if(r._ak3) return r._ak3; const k=new Set(); r.x.forEach(x=>{ const f=fd(x.id); if(f&&f.cat!=='hleb'&&starchGroup(f)==='krompir'){ k.add('krompir'); return; } if(!f||['povrce','masti','voce','ostalo'].includes(f.cat)||f.id===BRAZIL_ID) return; let fm=''; try{ fm=fam(f)||''; }catch(e){} if(fm&&fm!=='jaja') k.add(fm); }); r._ak3=k; return k; };
    const clash=(r,U)=>[...keysOf(r)].some(k=>(U.get(k)||0)>=(k==='sir'?2:(k==='krompir'||k==='pirinac'||k==='testenina')?SMX:1));
    if(C.some(L=>!L.length)) return null;
    const prot=r=>{ let b=null,bg=0; r.x.forEach(x=>{ const f=fd(x.id); if(f&&(f.cat==='meso'||f.cat==='riba')){ const g=+x.g||0; if(g>bg){ bg=g; b=normS(f.gn||f.n).split(' ').slice(0,2).join(' '); } } }); return b; };
    const dist=d=>{ const t=dayMac(d); return Math.abs(t.p-tg.p)/5+Math.abs(t.c-tg.c)/5+Math.abs(t.f-tg.f)/5+Math.abs(t.k-tg.k)/50; };
    const ctx0=[...((opt&&opt.ctx)||(draft&&draft.days)||[])]; let best=null;
    const evalPick=pick=>{ const day={src:'Aplikacija',app:1,meals:slots.map((sl,i)=>{ const r=pick[i]; return {slot:sl,title:(r===famRec?r.t+', porodični ručak':r.t).slice(0,90),prep:String(r.p||'').slice(0,500),items:r.x.map(x=>normItem({id:String(x.id),g:x.g,pc:x.pc})).filter(Boolean)}; }),warn:[]};
      addBrazil(day,P); if(isFam) day.fam=1; let ok=false; try{ ok=!!optimizeDay(day,tg); }catch(e){ return null; } if(ok){ try{ protEven(day,P,tg); }catch(e){} }
      const ctx=[...ctx0]; ctx[idx]=day; let iss=[]; try{ iss=dayIssues(day,P,ctx,idx)||[]; }catch(e){}
      const lk=!like.size||pick.some(r=>likeN(r)>0); return {s:(ok?0:40+dist(day))+iss.length*2+(lk?0:1),day,ok,iss,lk,pick:pick.slice()}; }; const N=(opt&&opt.tries)||120;
    for(let t=0;t<N;t++){ const pick=[], seen=new Set(), usedK=new Map(); let bad=false;
      slots.forEach((sl,i)=>{ const L=C[i]; const span=Math.min(L.length,6+Math.floor(t/1.5)); let r=null; for(let q=0;q<10&&!r;q++){ const c=L[Math.floor(Math.pow(Math.random(),1.6)*span)]; if(c&&!seen.has(c.t)&&(t>=95||!clash(c,usedK))) r=c; } if(!r) r=L.find(c=>!seen.has(c.t)&&!clash(c,usedK))||L.find(c=>!seen.has(c.t))||L[0]; seen.add(r.t); keysOf(r).forEach(k=>usedK.set(k,(usedK.get(k)||0)+1)); pick.push(r); });
      const ri=slots.indexOf('r'), vi=slots.indexOf('v'); if(ri>=0&&vi>=0&&t<95){ const a=prot(pick[ri]), b=prot(pick[vi]); if(a&&b&&a===b) bad=true; } if(bad) continue;
      const ev=evalPick(pick); if(!ev) continue; if(!best||ev.s<best.s) best=ev; if(ev.ok&&!ev.iss.length&&(ev.lk||t>=70)) break; continue;
      const day={src:'Aplikacija',app:1,meals:slots.map((sl,i)=>{ const r=pick[i]; return {slot:sl,title:(r===famRec?r.t+', porodični ručak':r.t).slice(0,90),prep:String(r.p||'').slice(0,500),items:r.x.map(x=>normItem({id:String(x.id),g:x.g,pc:x.pc})).filter(Boolean)}; }),warn:[]};
      addBrazil(day,P); if(isFam) day.fam=1; let ok=false; try{ ok=!!optimizeDay(day,tg); }catch(e){ continue; }
      const ctx=[...ctx0]; ctx[idx]=day; let iss=[]; try{ iss=dayIssues(day,P,ctx,idx)||[]; }catch(e){}
      const s=(ok?0:5+dist(day))+iss.length*2; if(!best||s<best.s) best={s,day,ok,iss}; if(ok&&!iss.length) break; }
    // popravka: ako je dan uklopljen ali ima napomenu, menjaj po jedan obrok dok napomena ne nestane
    if(best&&best.ok&&best.iss.length){ for(let q=0;q<160&&best.iss.length;q++){ let i=Math.floor(Math.random()*slots.length); try{ if(Math.random()<0.7&&best.iss.some(x=>/proteina, glavni obrok|Proteini nisu ujednačeni/.test(x))){ const mp=best.day.meals.map((m,j)=>({j,p:mealProt(m),main:MAIN_SLOTS.includes(m.slot)})).filter(x=>x.main); if(mp.length>=2){ const lo=mp.reduce((a,b)=>b.p<a.p?b:a), hi=mp.reduce((a,b)=>b.p>a.p?b:a); i=(Math.random()<0.5?lo:hi).j; } } }catch(e){} if(slots[i]==='r'&&famRec) continue; const others=new Map(); best.pick.forEach((r,j)=>{ if(j!==i) keysOf(r).forEach(k=>others.set(k,(others.get(k)||0)+1)); }); const names=new Set(best.pick.map(r=>r.t));
        const alt=C[i].filter(r=>!names.has(r.t)&&!clash(r,others)); if(!alt.length) continue; const r=alt[Math.floor(Math.pow(Math.random(),1.4)*Math.min(alt.length,14))]; const p2=best.pick.slice(); p2[i]=r; const ev=evalPick(p2); if(ev&&ev.ok&&ev.s<best.s) best=ev; } }
    if(best&&best.ok){ try{ const bak=JSON.stringify(best.day); if(likeSideSwap(best.day,P,like,tg)){ const c=[...ctx0]; c[idx]=best.day; let i2=[]; try{ i2=dayIssues(best.day,P,c,idx)||[]; }catch(e){} if(i2.length>best.iss.length){ const o=JSON.parse(bak); Object.keys(best.day).forEach(k=>delete best.day[k]); Object.assign(best.day,o); } else best.iss=i2; } }catch(e){} }
    if(!best) return null; best.day.ok=best.ok; best.day.iss=best.iss; if(best.ok||(opt&&opt.force)) return best.day; return null; }catch(e){ try{ console.error(e); }catch(x){} return null; } }
function appInfo(){ try{ if(!(mixAi()+mixFam())) return ''; const P=ishParams(); const n=noteRest(P).length; if(!n) return ''; const d=n===1?'jedan deo smernica':n+' dela smernica';
    if(appNoAi()) return `Claude je isključen, a ${d} aplikacija ne ume da pročita. Te dane proveri sam.`;
    return `Claude čita ${d}, dane sastavlja aplikacija.`; }catch(e){ return ''; } }
let ishMiss=null;
function ishMissSet(P,rem){ try{ rem=Math.max(0,rem|0); if(!rem||!draft||!draft.days.length){ ishMiss=null; return; } const nd=draft.days.length; const fam=Math.min(rem,(Array.isArray(P.famIdx)?P.famIdx:[]).filter(i=>i>=nd).length); ishMiss={ai:rem-fam,fam}; }catch(e){ ishMiss=null; } }
function ishMissApply(){ const m=ishMiss; ishMiss=null; if(!m||!uniOpen()) return; try{ if($('ishDays')) $('ishDays').value=m.ai; if($('ishFam')) $('ishFam').value=m.fam; try{ ishRenderDayDiets(); }catch(e){} mixSum(); uniBar(); const k=m.ai+m.fam; const el=$('ishProg'); if(el) el.textContent=(el.textContent?el.textContent+'\n':'')+`Fali još ${k} ${k===1?'dan':'dana'}. Klikni dugme i dodajem ${k===1?'ga':'ih'} u isti plan.`; }catch(e){} }
async function ishGenDayR(P,dayNo,prevTitles,signal,log){ try{ return await ishGenDay(P,dayNo,prevTitles,signal,log); }catch(e){ if(e?.code==='cancelled'||signal?.aborted) throw e; try{ console.error(e); }catch(x){} log(`Dan ${dayNo}: nije uspelo iz prve, pokušavam ponovo...`); return await ishGenDay(P,dayNo,prevTitles,signal,log); } }
async function ishGenDay(P,dayNo,prevTitles,signal,log){
  await tplLoad(); let alt=null;
  if(appOn(P)){ const canAi=!(P.noAi||P.ax.skip); const d=appDay(P,dayNo-1,prevTitles);
    if(d&&(!(d.iss&&d.iss.length)||!canAi)) return d;
    if(!d&&!canAi){ const d2=appDay(P,dayNo-1,prevTitles,{force:1}); if(d2) return d2; throw new Error('Nema dovoljno recepata za ovaj dan. Smanji zabrane ili uključi Claude.'); }
    alt=d; log(d?`Dan ${dayNo}: aplikacija ga je uklopila uz napomenu, proba i Claude...`:`Dan ${dayNo}: recepti ne mogu da se uklope u makrose, pravi ga Claude...`); }
  if(!alt) return ishGenDayAi(P,dayNo,prevTitles,signal,log);
  let cd=null; try{ cd=await ishGenDayAi(P,dayNo,prevTitles,signal,log); }catch(e){ if(e?.code==='cancelled'||signal?.aborted) throw e; try{ console.error(e); }catch(x){} }
  if(cd&&cd.ok){ let ci=[]; try{ const ctx=[...((draft&&draft.days)||[])]; ctx[dayNo-1]=cd; ci=dayIssues(cd,P,ctx,dayNo-1)||[]; }catch(e){} if(ci.length<alt.iss.length) return cd; }
  log(`Dan ${dayNo}: ostaje napomena, pogledaj je i zameni jedan obrok.`); return alt; }
async function ishGenDayAi(P,dayNo,prevTitles,signal,log){
  await tplLoad(); const tg={k:P.kcal,p:P.p,c:P.c,f:P.f};
  sampleFn=sampleFn||await claude.use('sample'); if(!sampleFn) throw new Error('Claude nije dostupan u ovom prikazu');
  const res=await sampleFn.json(dayPrompt(P,dayNo,prevTitles),{modelTier:'default',signal,cache:false});
  let day=parseDay(res,P); let ok=optimizeDay(day,tg);
  if(!ok&&day.meals.some(m=>m.fx)){ log(`Dan ${dayNo}: obroci su po smernicama trenera, ništa nije dodato. Dan nije u makrosima, pogledaj ga.`); } else if(!ok){ log(`Dan ${dayNo}: doterujem sastav...`); try{ const r2=await sampleFn.json(revisePrompt(P,day,tg,dayNo-1),{modelTier:'default',signal,cache:false}); const d2=parseDay(r2,P); const ok2=optimizeDay(d2,tg); const dist=d=>{ const t=dayMac(d); return Math.abs(t.p-tg.p)/5+Math.abs(t.c-tg.c)/5+Math.abs(t.f-tg.f)/5+Math.abs(t.k-tg.k)/50; }; if(ok2||dist(d2)<dist(day)){ day=d2; ok=ok2; } }catch(e){ if(e?.code==='cancelled') throw e; } }
  day.ok=ok; return day; }

async function ishGenerate(){
  noteSnack(); const P=ishParams(); const name=$('ishClient').value.trim();
  if(!name){ toast('Upiši ime klijenta'); return; } if(!P.kcal||!P.p||!P.c||!P.f){ toast('Upiši kcal i sve makrose'); return; } if(!P.slots.length){ toast('Izaberi obroke'); return; }
  if(!$('ishSex').value){ toast('Izaberi pol klijenta (od njega zavise porcije)'); try{ $('stSet').open=true; if(ishStep!==2) stGo(2); }catch(e){} $('ishSex').focus(); return; }
  { const FR=fatRange(P); if(FR&&P.f<FR.min&&!ask2(`Masti ${P.f} g su ispod minimuma od 0,7 g po kilogramu (${FR.kg} kg → najmanje ${FR.min} g). Preporuka je ${FR.lo} do ${FR.hi} g. Ipak generisati?`)) return; }
  if(!FOODS){ toast('Baza namirnica se još učitava'); return; }
  try{ sampleFn=sampleFn||await claude.use('sample'); }catch(e){}
  const c=pclients.find(x=>x.name.toLowerCase()===name.toLowerCase());
  draft={clientName:name,clientId:c?.id||'',trainer:$('ishTrainer').value,params:P,qd:curQ()?.d||'',days:[],chat:[],created:Date.now()}; P.famIdx=famSpread(P.fam||0,P.days,0); P.famPick=famPickFor(P,P.famIdx,[],name); pgTrainerRemember(draft.trainer); ishSmSave(true,name,P.note).catch(()=>{});
  ishBudgetNow=P.budget||'std'; ishGlutenNow=P.gluten||'norm'; ishBusy=true; ishCtl=new AbortController(); $('ishGen').disabled=true; $('ishStop').style.display='';
  const lines=[]; const log=t=>{ lines.push(t); $('ishProg').textContent=lines.slice(-4).join('\n'); };
  try{
    await appPrep(P,log,ishCtl.signal);
    const all=[...Array(P.days).keys()]; const chunks=[]; const CH=P.days<=7?P.days:Math.ceil(P.days/Math.ceil(P.days/6)); for(let i=0;i<all.length;i+=CH) chunks.push(all.slice(i,i+CH));
    for(const idxs of chunks){
      log(`Pravim ${idxs.length===1?'dan '+(idxs[0]+1):'dane '+(idxs[0]+1)+' do '+(idxs[idxs.length-1]+1)} od ${P.days}...${appOn(P)?'':' (Claude razmišlja, obično 1 do 3 minuta)'}`);
      const prev=draft.days.flatMap(x=>x.meals.filter(m=>!P.rep||!['d','u1','u2','u3'].includes(m.slot)).map(m=>m.title));
      let res; try{ res=await ishGenChunk(P,idxs,prev,ishCtl.signal,log); }catch(e){ if(e?.code==='cancelled'||ishCtl.signal.aborted) throw e; try{ console.error(e); }catch(x){} log('Odgovor nije uspeo iz prve, pravim dan po dan...'); res={}; }
      for(const i of idxs){ let day=res[i]; if(!day){ if(!appOn(P)) log(`Dan ${i+1} nije stigao u odgovoru, pravim ga posebno...`); const prev2=draft.days.flatMap(x=>x.meals.map(m=>m.title)); day=await ishGenDayR(P,i+1,prev2,ishCtl.signal,log); } if(day&&!day.src) day.src='Claude'; if(day&&famDays(P).includes(i)){ day.fam=1; famForce(day,P,i); } draft.days.push(day); }
      renderDraft();
      log(`Dani ${idxs.map(i=>i+1).join(', ')}: `+idxs.map(i=>draft.days[i]?.ok?'✅':'⚠️').join(' ')+(idxs.some(i=>!draft.days[i]?.ok)?' (⚠️ proveri crvene brojke)':''));
    }
    log('Gotovo. Pregledaj, izmeni šta treba i sačuvaj plan.');
  }catch(e){ log(sampleErr(e)); if(e?.code!=='cancelled'&&draft&&draft.days.length){ const nd=draft.days.length, rem=P.days-nd; if(rem>0){ if(P.diet==='mix'&&Array.isArray(P.dayDiets)){ ishDayDietSel=P.dayDiets.slice(nd); P.dayDiets=P.dayDiets.slice(0,nd); } ishMissSet(P,rem); P.days=nd; } } }
  ishBusy=false; $('ishGen').disabled=false; $('ishStop').style.display='none'; renderDraft(); }
async function ishRegenDay(di){ if(ishBusy||!draft) return; sampleFn=sampleFn||await claude.use('sample'); if(!sampleFn){ toast('Claude nije dostupan'); return; }
  ishBusy=true; ishCtl=new AbortController(); const P=draft.params; ishBudgetNow=P.budget||'std'; ishGlutenNow=P.gluten||'norm'; const btn=document.querySelector(`[data-regen="${di}"]`); if(btn){ btn.disabled=true; btn.textContent='Pravim...'; }
  try{ const prev=draft.days.filter((x,i)=>i!==di).flatMap(x=>x.meals.map(m=>m.title)); { const wf=draft.days[di].fam, ws=draft.days[di].src; if(draft.days.some(x=>x.fam)){ const pk={}; draft.days.forEach((x,i)=>{ if(!x.fam) return; const m=x.meals.find(y=>isFamTitle(y.title)); const r=m&&famRecs().find(q=>famKey(q.t)===famKey(m.title)); if(r) pk[i]=r.t; }); P.famIdx=draft.days.map((x,i)=>x.fam?i:-1).filter(i=>i>=0); P.famPick=pk; } draft.days[di]=await ishGenDay(P,di+1,prev,ishCtl.signal,t=>toast(t)); if(wf){ draft.days[di].fam=1; famForce(draft.days[di],P,di); } if(ws&&!draft.days[di].src) draft.days[di].src='Claude'; } toast(draft.days[di].ok?'Novi dan ✅':'Novi dan, proveri tolerancije'); }catch(e){ toast(sampleErr(e)); }
  ishBusy=false; renderDraft(); }

// ---- šabloni (bez Claude-a) ----
let TPL=null, tplSel=[];
function mixAi(){ const v=$('ishDays')?.value; return Math.max(0,Math.min(14,v===''||v==null?0:(+v||0))); }
function mixFam(){ const v=$('ishFam')?.value; return Math.max(0,Math.min(7,v===''||v==null?0:(+v||0))); }
function mixGen(){ return Math.min(14,mixAi()+mixFam()); }
function mixMan(){ const v=$('ishMan')?.value; return Math.max(0,Math.min(7,v===''||v==null?0:(+v||0))); }
function famSpread(c,n,base){ c=Math.max(0,Math.min(c,n)); if(!c) return []; if(c>=n) return [...Array(n).keys()].map(i=>base+i); if(c===1) return [base+Math.min(n-1,1)]; return [...new Set([...Array(c).keys()].map(i=>base+Math.round(i*(n-1)/(c-1))))]; }
function ishMode(){ return (mixGen()>0||mixMan()>0)?'ai':'tpl'; }
async function tplLoad(){ if(TPL) return TPL; try{ TPL=await fetch('templates.json').then(x=>x.json()); }catch(e){ toast('Šabloni nisu učitani'); TPL={groups:[],meals:[]}; } try{ tplMerge(); }catch(e){} return TPL; }
function tplPlan(id){ for(const g of (TPL?.groups||[])) for(const p of g.plans) if(p.id===id) return p; return null; }
function tplKcal(p){ return Math.round(p.meals.reduce((a,m)=>a+m.items.reduce((b,it)=>b+itemMac(it).k,0),0)); }
function ishModeApply(){ const ai=mixGen()>0||mixMan()>0; if(!$('ishTplBox')) return; document.querySelectorAll('#ishFormBox .ai-only').forEach(e=>e.style.display=ai?'':'none'); $('ishTplBox').style.display='none'; $('ishTplGo').style.display='none'; $('ishTplAdd').style.display='none'; $('ishGen').style.display=''; if(!TPL) tplRender(); }
let mixOpen='';
function tplKindOf(id){ return tplGroupOf(id)?.kind==='brzi'?'brzi':'std'; }
async function tplRender(){ if(!$('mixStd')) return; if(!TPL){ await ishLoad(); await tplLoad(); }
  tplSel=tplSel.filter(id=>tplPlan(id));
  ['std','brzi'].forEach(kind=>{ const box=$(kind==='std'?'mixStd':'mixBrzi'); const groups=TPL.groups.filter(g=>g.kind===kind); const sel=tplSel.filter(id=>tplKindOf(id)===kind);
    $(kind==='std'?'mixStdL':'mixBrziL').innerHTML=sel.length?sel.map(id=>`<span class="mixchip">${esc(tplPlan(id).name)} <a href="#" data-mxrm="${id}" aria-label="Ukloni">✕</a></span>`).join(''):(kind==='std'?'Vaši gotovi jelovnici, grami se sami preračunaju':'Oko 10 minuta pripreme, bez kuvanja');
    const n=$(kind==='std'?'mixStdN':'mixBrziN'); n.textContent=sel.length; n.classList.toggle('on',sel.length>0);
    const btn=document.querySelector(`#mixBox [data-mx="${kind}"]`); if(btn){ btn.textContent=mixOpen===kind?'Gotovo':sel.length?'Izmeni':'Izaberi'; btn.classList.toggle('primary',mixOpen===kind); btn.classList.toggle('ghost',mixOpen!==kind); }
    box.hidden=mixOpen!==kind; if(mixOpen!==kind){ box.innerHTML=''; return; }
    const GS=tplSecSort(groups); box.innerHTML=`<div class="hint">Štikliraj jelovnike, svaki je jedan dan plana.</div>`+GS.map(([g,sec,rec],gi)=>(sec?`<div class="tpl-sec">${sec}</div>`:'')+`<details class="tpl-g${rec?' rec':''}" ${GS.length===1||gi===0||g.plans.some(p=>tplSel.includes(p.id))?'open':''}><summary>${esc(g.name)} <span class="hint">(${g.plans.length})</span>${rec?' <span class="st green">Preporučeno za ovaj unos</span>':''}${TPL_D[g.id]?`<div class="tpl-d">${TPL_D[g.id]}</div>`:''}</summary>`+
      g.plans.map(p=>`<label class="tpl-p"><input type="checkbox" data-tp="${p.id}" ${tplSel.includes(p.id)?'checked':''}><div><b>${esc(p.name)}</b> <span class="hint">${p.meals.length} obroka</span>${$('ishBf')?.value==='slan'&&p.meals.some(m=>m.slot==='d'&&isSweetMeal(m))?' <span class="st amber">sladak doručak</span>':''}<div class="tm">${p.meals.map(m=>`${esc(SLOT_L[m.slot]||'')}: ${esc(m.title)}`).join('<br>')}</div>${p.docId?`<a href="#" data-tpldel="${p.id}" style="font-size:12px;color:var(--red)">Obriši šablon</a>`:''}</div></label>`).join('')+`</details>`).join('')+`<div style="text-align:right;margin-top:8px"><button type="button" class="primary small" data-mx="${kind}">Gotovo</button></div>`; });
  mixSum(); }
function mixSum(){ const el=$('mixSum'); if(!el) return; { const fl=$('mixFamL'); if(fl){ let want=''; try{ want=famLineOf({note:$('ishNote').value}); }catch(e){} fl.innerHTML=want&&!mixFam()?'<b style="color:var(--amber,#d9a441)">Klijent je tražio porodični ručak.</b> Dodaj broj dana.':'Tradicionalno jelo za ručak, ostali obroci brzi i jednostavni'; } } const ai0=mixAi(), fm=mixFam(), ai=mixGen(), st=tplSel.filter(id=>tplKindOf(id)==='std').length, br=tplSel.length-st, mn=mixMan(), tot=ai+st+br+mn; const parts=[ai0?`${ai0} ${ai0===1?'nov':'novih'}`:'',mn?`${mn} ručno`:'',fm?`${fm} sa porodičnim ručkom`:'',st?`${st} ${st===1?'šablon':'šablona'}`:'',br?`${br} ultra ${br===1?'brz':'brza'}`:''].filter(Boolean);
  el.innerHTML=tot?`Ukupno <b>${tot} ${tot===1?'dan':'dana'}</b>${parts.length>1?': '+parts.join(' + '):''}`:(uniOpen()?'':'<span style="color:var(--red)">Dodaj bar jedan dan</span>'); document.querySelectorAll('#ishFormBox .ai-only').forEach(e=>e.style.display=ai?'':'none'); { const h=$('mixHow'); if(h){ const t=appInfo(); h.innerHTML=t; h.style.display=t?'':'none'; } } try{ uniBar(); }catch(e){} }
const TPL_D={osn:'Srednji i viši unos',lak:'Žene do 1.500 kcal, masti do 50 g',lakm:'Žene do 1.500 kcal, masti 50 do 70 g, manje UH'};
const TPL_SEC={osn:0,lak:0,lakm:0,veg:1,pr:1,pv:1,keto:1,isl:1,anem:2,hash:2,ins:2,rak:2};
function tplLowW(){ try{ const sx=$('ishSex')?$('ishSex').value:(draft?.params?.sex||''); const kc=+($('ishK')?.value||draft?.params?.kcal||0); const ft=+($('ishF')?.value||draft?.params?.f||0); return sx==='z'&&kc>0&&kc<=1500?(ft>50?'lakm':'lak'):''; }catch(e){ return false; } }
function tplSecSort(groups){ if(groups.length<2) return groups.map(g=>[g,'',false]); const N=['Po unosu','Po načinu ishrane','Po zdravlju','Ostalo']; const low=tplLowW(); const L=groups.map((g,i)=>({g,i,s:TPL_SEC[g.id]??3})); L.sort((a,b)=>a.s-b.s||((low&&a.s===0)?((b.g.id===low)-(a.g.id===low)):0)||a.i-b.i); let last=-1; return L.map(x=>{ const sec=x.s!==last?N[x.s]:''; last=x.s; return [x.g,sec,!!low&&x.g.id===low]; }); }
function mixTot(){ return mixGen()+tplSel.length+mixMan(); }
function tplAppendBtn(){}
function tplCountUpd(){ mixSum(); }
function tplScaleDay(day,tg){ const k0=day.meals.reduce((a,m)=>a+m.items.reduce((b,it)=>b+itemMac(it).k,0),0); if(!k0||!tg.k) return; const r=Math.max(0.5,Math.min(2,tg.k/k0));
  day.meals.forEach(m=>{ m.items=m.items.map(it=>{ const f=fd(it.id); if(!f) return null; if(f.po||f.pc) return normItem({id:it.id,pc:Math.max(1,Math.round((it.pc||1)*r))}); if(isOil(f)||f.cat==='ostalo'&&(it.g||0)<=20) return normItem(it); if(isTomJuice(f)) return normItem({id:it.id,g:Math.min(150,Math.max(50,Math.round((it.g||0)*r/50)*50))}); return normItem({id:it.id,g:(it.g||0)*r}); }).filter(Boolean); }); }
function ensureMix(P,n){ if(P.diet!=='mix'){ P.dayDiets=Array.from({length:n},()=>P.diet||'mrsno'); P.diet='mix'; } P.dayDiets=P.dayDiets||[]; while(P.dayDiets.length<n) P.dayDiets.push('mrsno'); }
function tplBuildDay(pl,P){ const tg=tgOf(P); const d={src:(tplGroupOf(pl.id)?.kind==='brzi'?'Ultra brzi: ':'Šablon: ')+pl.name,tpl:1,meals:JSON.parse(JSON.stringify(pl.meals)).map(m=>({slot:m.slot,title:m.title,prep:m.prep||'',items:m.items.map(it=>normItem(it)).filter(Boolean)}))}; tplScaleDay(d,tg); addBrazil(d,P); d.ok=optimizeDay(d,tg); if(d.ok){ try{ protEven(d,P,tg); }catch(e){} } return d; }
function tplGroupOf(id){ return (TPL?.groups||[]).find(g=>g.plans.some(p=>p.id===id)); }
// ================= ručni dani =================
function manDay(P){ const sl=(P&&Array.isArray(P.slots)&&P.slots.length?P.slots:(ishSlotSel&&ishSlotSel.length?ishSlotSel:['d','r','v'])).slice(); return {src:'Ručno',man:1,meals:sl.map(slot=>({slot,title:'',prep:'',items:[]}))}; }
function uniAddMan(n){ if(!draft||!n) return; const P=draft.params, sel=$('ishDiet')?.value; for(let i=0;i<n;i++){ ensureMix(P,draft.days.length); const diet=sel&&sel!=='mix'?sel:(P.dayDiets[P.dayDiets.length-1]||'mrsno'); draft.days.push(manDay(P)); P.dayDiets.push(diet); } P.days=draft.days.length; if($('ishMan')) $('ishMan').value=0; try{ mixSum(); }catch(e){} renderDraft(); toast(`${n===1?'Dodat je prazan dan':'Dodato je '+n+' prazna dana'}. Dodaj recepte ili namirnice, pa „Uklopi u makrose".`); setTimeout(()=>{ const b=$('ishDraft'); if(b) b.scrollIntoView({behavior:'smooth'}); },80); }
async function ishManStart(n){ await ishLoad(); const P=ishParams(), name=$('ishClient').value.trim(); if(!name){ toast('Upiši ime klijenta'); return; } if(!$('ishSex').value){ toast('Izaberi pol klijenta (od njega zavise porcije)'); try{ $('stSet').open=true; if(ishStep!==2) stGo(2); }catch(e){} $('ishSex').focus(); return; }
  if(!P.kcal||!P.p||!P.c||!P.f){ toast('Upiši kcal, proteine, UH i masti'); return; }
  const sel=$('ishDiet')?.value, diet=sel&&sel!=='mix'?sel:'mrsno'; P.days=0; P.diet='mix'; P.dayDiets=[]; P.slots=(ishSlotSel&&ishSlotSel.length?ishSlotSel:['d','r','v']).slice(); P.src='rucno'; P.famIdx=[]; P.fam=0;
  const c=pclients.find(x=>normS(x.name)===normS(name)); draft={clientName:name,clientId:c?.id||'',trainer:$('ishTrainer').value,params:P,qd:(typeof curQ==='function'&&curQ()?.d)||'',days:[],chat:[],created:Date.now()}; ishBudgetNow=P.budget||'std'; ishGlutenNow=P.gluten||'norm';
  for(let i=0;i<n;i++){ draft.days.push(manDay(P)); P.dayDiets.push(diet); } P.days=draft.days.length; if($('ishMan')) $('ishMan').value=0; try{ mixSum(); }catch(e){} renderDraft(); toast('Prazan plan je otvoren. Dodaj recepte ili namirnice, pa „Uklopi u makrose".'); setTimeout(()=>{ const b=$('ishDraft'); if(b) b.scrollIntoView({behavior:'smooth'}); },80); }
function addManDay(){ if(!draft) return; const P=draft.params; ensureMix(P,draft.days.length); draft.days.push(manDay(P)); P.dayDiets.push($('addDiet')?.value||P.dayDiets[P.dayDiets.length-1]||'mrsno'); P.days=draft.days.length; renderDraft(); toast(`Dodat je prazan dan ${draft.days.length}`); }
function manLeft(t,tg){ const one=(k,l,u)=>{ const d=tg[k]-t[k], over=d<-TOL[k], v=Math.round(d); return `<span class="${over?'bad':''}">${l} ${v>=0?v:'+'+(-v)}${u}${over?' preko':''}</span>`; }; return `<div class="ish-left"><b>Ostalo još:</b> ${one('k','','&nbsp;kcal')}${one('p','P ','&nbsp;g')}${one('c','UH ','&nbsp;g')}${one('f','M ','&nbsp;g')}</div>`; }
// ---- šabloni koje trener sam sačuva ----
let tplx=[];
function tplMerge(){ if(!TPL||!TPL.groups) return; TPL.groups=TPL.groups.filter(g=>g.id!=='custom'); const L=(tplx||[]).filter(t=>t&&Array.isArray(t.meals)&&t.meals.length); if(L.length) TPL.groups.unshift({id:'custom',name:'Naši sačuvani šabloni',kind:'std',plans:L.slice().sort((a,b)=>(b.createdAt||0)-(a.createdAt||0)).map(t=>({id:'x'+t.id,name:t.name||'Šablon',diet:t.diet||'mrsno',note:'',meals:t.meals,docId:t.id}))}); }
function ishTplSave(di){ if(!draft) return; const d=draft.days[di]; if(!d) return; const has=x=>x.meals.some(m=>m.items.length); if(!has(d)){ toast('Dan je prazan, nema šta da se sačuva'); return; } const many=draft.days.filter(has).length>1;
  openForm({ title:'Sačuvaj kao šablon', data:{name:''}, fields:[{key:'name',label:'Naziv šablona',placeholder:'npr. Ručni, piletina i pirinač'},{type:'custom',html:(many?`<label style="display:flex;gap:8px;align-items:center;text-transform:none;letter-spacing:0;font-size:13px;margin-top:8px"><input type="checkbox" id="ffx_all" style="width:auto"> Sačuvaj sve dane ovog plana, svaki kao poseban šablon</label>`:'')+`<div class="hint">Šablon se pojavi u „Naši šabloni" u sastavu plana. Kad ga izabereš za drugog klijenta, grami se sami preračunaju na njegove makrose.</div>`}],
    validate:v=>String(v.name||'').trim()?null:'Upiši naziv šablona',
    onSave:async v=>{ const all=!!($('ffx_all')&&$('ffx_all').checked), base=String(v.name).trim(); const L=all?draft.days.map((x,i)=>[x,i]).filter(([x])=>has(x)):[[d,di]]; let n=0;
      for(const [x,i] of L){ const meals=x.meals.filter(m=>m.items.length).map(m=>({slot:m.slot,title:m.title||SLOT_L[m.slot]||'Obrok',prep:m.prep||'',items:m.items.map(it=>({id:it.id,...(it.g!=null?{g:it.g}:{}),...(it.pc!=null?{pc:it.pc}:{})}))})); const t=dayMac(x);
        await saveDoc('ishtpl',null,{name:all?`${base}, dan ${++n}`:base,diet:dietOfDay(draft.params,i),meals,kcal:Math.round(t.k),by:draft.trainer||'',createdAt:Date.now()+n},tplx); }
      tplMerge(); try{ tplRender(); }catch(e){} toast(all?`Sačuvano ${L.length} šablona`:'Šablon je sačuvan'); } }); }
function ishTplDel(pid){ const p=tplPlan(pid); if(!p||!p.docId) return; if(!ask2(`Obrisati šablon „${p.name}"? Planovi koji su već napravljeni iz njega ostaju.`)) return; delDoc('ishtpl',p.docId,tplx).then(()=>{ tplSel=tplSel.filter(x=>x!==pid); tplMerge(); tplRender(); toast('Šablon je obrisan'); }).catch(()=>toast('Šablon nije obrisan')); }
function addDayBar(){ if(!TPL){ tplLoad().then(()=>{ if(draft) renderDraft(); }); return ''; }
  const og=TPL.groups.map(g=>`<optgroup label="${esc(g.name)}">${g.plans.map(p=>`<option value="${p.id}">${esc(p.name)} · ${p.meals.length} obroka</option>`).join('')}</optgroup>`).join('');
  return `<div class="ish-day"><h3 style="margin:0 0 4px">➕ Dodaj dan u ovaj plan</h3><div class="hint">Jedan plan može da ima i Claude dane, i dane iz šablona, i ultra brze. Sve ide u isti plan i isti PDF, pa ne praviš ništa iz početka.</div>
   <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:8px"><select id="addTpl" style="flex:2;min-width:220px"><option value="">Šablon ili ultra brzi jelovnik...</option>${og}</select><button class="ghost" id="addTplBtn">+ Dodaj iz šablona</button></div>
   <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:8px"><select id="addDiet" style="flex:1;min-width:160px">${DIETS.map(([k,l])=>`<option value="${k}" ${k===(dietOfDay(draft.params,draft.days.length-1))?'selected':''}>${esc(l)}</option>`).join('')}</select><button class="ghost" id="addAiBtn">+ Claude dan (troši limit)</button><button class="ghost" id="addManBtn">+ Prazan dan (ručno)</button></div></div>`; }
function addTplDay(){ const id=$('addTpl').value; if(!id){ toast('Izaberi šablon'); return; } const pl=tplPlan(id); if(!pl||!draft) return; const P=draft.params; ensureMix(P,draft.days.length); ishBudgetNow=P.budget||'std'; ishGlutenNow=P.gluten||'norm';
  const d=tplBuildDay(pl,P); draft.days.push(d); P.dayDiets.push(pl.diet||'mrsno'); P.days=draft.days.length; toast(`Dodat dan ${draft.days.length}: ${pl.name}${d.ok?'':' (proveri tolerancije)'}`); renderDraft(); }
async function addAiDay(){ if(!draft||ishBusy) return; sampleFn=sampleFn||await claude.use('sample'); if(!sampleFn){ toast('Claude nije dostupan'); return; }
  const P=draft.params; ensureMix(P,draft.days.length); P.dayDiets.push($('addDiet').value||'mrsno'); P.days=draft.days.length+1; ishBudgetNow=P.budget||'std'; ishGlutenNow=P.gluten||'norm';
  const btn=$('addAiBtn'); btn.disabled=true; btn.textContent='Claude pravi dan...'; ishBusy=true; ishCtl=new AbortController();
  try{ const prev=draft.days.flatMap(x=>x.meals.map(m=>m.title)); const d=await ishGenDay(P,draft.days.length+1,prev,ishCtl.signal,t=>toast(t)); d.src='Claude'; draft.days.push(d); toast(d.ok?`Dodat dan ${draft.days.length} ✅`:'Dodat dan, proveri tolerancije'); }
  catch(e){ P.dayDiets.pop(); P.days=draft.days.length; toast(sampleErr(e)); }
  ishBusy=false; renderDraft(); }
async function ishFromTpl(append){ await ishLoad(); await tplLoad(); const P=ishParams(); const name=$('ishClient').value.trim();
  if(!name){ toast('Upiši ime klijenta'); return; } if(!$('ishSex').value){ toast('Izaberi pol klijenta (od njega zavise porcije)'); try{ $('stSet').open=true; if(ishStep!==2) stGo(2); }catch(e){} $('ishSex').focus(); return; }
  if(!P.kcal||!P.p||!P.c||!P.f){ toast('Upiši kcal, proteine, UH i masti'); return; } if(!tplSel.length){ toast('Čekiraj bar jedan jelovnik'); return; }
  { const FR=fatRange(P); if(FR&&P.f<FR.min&&!ask2(`Masti ${P.f} g su ispod minimuma od 0,7 g po kilogramu (${FR.kg} kg → najmanje ${FR.min} g). Ipak napraviti?`)) return; }
  const plans=tplSel.map(tplPlan).filter(Boolean);
  if(append===true&&draft&&normS(draft.clientName)===normS(name)){ const DP=draft.params; ensureMix(DP,draft.days.length); ishBudgetNow=DP.budget||'std'; ishGlutenNow=DP.gluten||'norm'; plans.forEach(pl=>{ draft.days.push(tplBuildDay(pl,DP)); DP.dayDiets.push(pl.diet||'mrsno'); }); DP.days=draft.days.length; toast(`Dodato ${plans.length} ${plans.length===1?'dan':'dana'} u otvoren plan`); renderDraft(); setTimeout(()=>$('ishDraft').scrollIntoView({behavior:'smooth'}),80); return; }
  P.days=plans.length; P.diet='mix'; P.dayDiets=plans.map(p=>p.diet||'mrsno'); P.slots=[...new Set(plans.flatMap(p=>p.meals.map(m=>m.slot)))]; P.src=plans.every(p=>tplKindOf(p.id)==='brzi')?'brzi':'sablon'; P.tpl=plans.map(p=>p.id);
  const c=pclients.find(x=>normS(x.name)===normS(name));
  draft={clientName:name,clientId:c?.id||'',trainer:$('ishTrainer').value,params:P,qd:curQ()?.d||'',days:[],chat:[],created:Date.now()}; pgTrainerRemember(draft.trainer); ishBudgetNow=P.budget||'std'; ishGlutenNow=P.gluten||'norm';
  const tg=tgOf(P);
  draft.days=plans.map(pl=>tplBuildDay(pl,P));
  const okN=draft.days.filter(d=>d.ok).length; toast(`Plan iz šablona: ${okN} od ${draft.days.length} dana u toleranciji`); renderDraft(); setTimeout(()=>$('ishDraft').scrollIntoView({behavior:'smooth'}),80); }

// ---- smernice trenera (pamte se uz klijenta) ----
let ishsmer=[], ishSmFor='';
function smKey(name){ return normS(name||'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,80); }
function smGet(name){ const k=smKey(name); return k?ishsmer.find(x=>x.id===k):null; }
function ishSmLoad(force){ const nm=$('ishClient').value.trim(); const k=smKey(nm); if(!force&&k===ishSmFor){ ishSmInfo(); return; } const s=smGet(nm); const ta=$('ishNote'); const typed=ta.value.trim();
  // tekst je pripadao prethodnom klijentu -> zameni; tekst je kucan pre izbora klijenta -> spoji sa sačuvanim
  if(force||ishSmFor||!typed) ta.value=s?.text||(force?typed:'');
  else if(s?.text&&typed!==s.text) ta.value=s.text+'\n'+typed;
  ishSmFor=k; ishSmInfo(); }
function ishBanShow(){ try{ mixSum(); }catch(e){} const el=$('ishBanInfo'); if(!el) return; let B=[]; try{ B=banOf(ishParams()); }catch(e){} let S=[]; try{ S=banSoft(ishParams()); }catch(e){} let TL=0; try{ TL=prepLim(ishParams()); }catch(e){} el.innerHTML=(TL?`<b>Vreme pripreme:</b> recepti do ${TL} min. `:'')+(B.length?`<b>Ne ubacuje se u plan:</b> ${B.map(b=>esc(b.label)).join(', ')}. `:'')+(S.length?`<b>Proveri sam, klijent pominje:</b> ${S.map(esc).join(', ')}. `:'')+(B.length||S.length?`<span style="opacity:.8">Iz upitnika i smernica. Da dodaš, napiši u smernice „ne jede ...". Da skineš zabranu, napiši „ipak jede ...".</span>`:''); el.style.display=B.length||S.length||TL?'':'none'; }
function ishSmInfo(){ try{ ishBanShow(); }catch(e){} const el=$('ishSmInfo'); if(!el) return; const nm=$('ishClient').value.trim(); const s=smGet(nm); const v=$('ishNote').value.trim();
  if(!nm){ el.textContent='Upiši klijenta: sačuvane smernice se učitavaju same.'; el.style.color=''; return; }
  if(s&&s.text===v&&v){ el.textContent=`✓ Sačuvane smernice za ${s.name||nm}: ${dmy(toStr(new Date(s.updatedAt||0)))}${s.by?', '+s.by:''}${(s.hist||[]).length?` · ranijih verzija: ${s.hist.length}`:''}`; el.style.color='var(--green, #2e9e5b)'; return; }
  if(s&&s.text!==v){ el.textContent='Izmenjeno, još nije sačuvano (sačuva se i kad generišeš ili sačuvaš plan).'; el.style.color='var(--amber)'; return; }
  el.textContent=v?'Nove smernice: sačuvaće se uz klijenta kad generišeš ili sačuvaš plan.':'Nema sačuvanih smernica za ovog klijenta.'; el.style.color=''; }
async function ishSmSave(silent,name,text){ name=(name||'').trim(); const k=smKey(name); if(!k) return; const s=smGet(name); text=(text||'').trim();
  if(s&&s.text===text){ if(!silent) toast('Smernice su već sačuvane'); return; } if(!s&&!text) return;
  if(!canWrite){ if(!silent) toast('Nemaš pravo unosa'); return; }
  const hist=[...(s?.hist||[]),...(s&&s.text?[{text:s.text,at:s.updatedAt||0,by:s.by||''}]:[])].slice(-10);
  const data={name,text,updatedAt:Date.now(),by:$('ishTrainer')?.value||'',hist};
  await saveDoc('ishsmer',k,data,ishsmer); if(!db){ const i=ishsmer.findIndex(x=>x.id===k); if(i<0) ishsmer.push({id:k,...data}); }
  if(normS($('ishClient').value)===normS(name)) ishSmFor=k;
  ishSmInfo(); if(!silent) toast('Smernice sačuvane uz klijenta ✅'); }

// ---- dorada plana kroz razgovor ----
function chatPlanText(days,P){ return days.map((d,i)=>`DAN ${i+1} (${DIET_L[dietOfDay(P,i)]}):\n`+d.meals.map((m,mi)=>`  obrok ${mi+1} ${m.slot} "${m.title}": `+m.items.map(it=>{ const f=fd(it.id); return `${it.id} ${dispName(f)} ${f&&(f.pc||f.po)?it.pc+' kom':it.g+' g'}${it.lock?' 🔒':''}`; }).join(', ')+(m.prep?` | priprema: ${m.prep}`:'')+(famInfo(P,days,d,m)?' | PORODIČNI RUČAK (ostaje tradicionalno jelo za celu porodicu)':'')).join('\n')).join('\n'); }
function chatPrompt(P,days,chat,msg){ ishBanP=P; const tg=tgOf(P); const diets=[...new Set(days.map((d,i)=>dietOfDay(P,i)))]; const anyPost=diets.some(d=>d.startsWith('posno'));
  const tmp=dayPrompt(P,1,[]); const rules=tmp.slice(tmp.indexOf('PRAVILA:'),tmp.indexOf('FORMAT:'));
  const hist=(chat||[]).slice(-8).map(c=>`${c.r==='t'?'TRENER':'TI'}: ${c.text}`).join('\n');
  return `Ti si nutricionista tima Body Transform Fitness (Srbija). Trener dorađuje gotov plan ishrane za klijenta online mentorstva. Uradi tačno ono što trener traži, u skladu sa pravilima i smernicama.

CILJ SVAKOG DANA: ${tg.k} kcal, proteini ${tg.p} g, ugljeni hidrati ${tg.c} g, masti ${tg.f} g.
${anemDays(P,days.map((d,i)=>i))}WHEY PROTEIN: ${P.whey?'može'+(anyPost?' (posnim danima biljni protein)':''):'NE koristi whey ni proteinske praškove'}.
OZNAKE OBROKA: ${SLOTS.map(([k])=>k+'='+prL(k)).join(', ')}

PODACI O KLIJENTU:
${clientLines(P)}

TRENUTNI PLAN:
${chatPlanText(days,P)}

${hist?`DOSADAŠNJI RAZGOVOR O DORADI:\n${hist}\n\n`:''}NOVI ZAHTEV TRENERA: ${msg}

KAKO DA DORADIŠ:
- Menjaj samo dane i obroke na koje se zahtev odnosi. Ako zahtev važi za ceo plan ili za sve dane, promeni sve dane.
- Obrok koji ne menjaš vrati kao {"keep":N}, gde je N broj obroka u tom danu. Dan koji ne menjaš uopšte ne vraćaj.
- Smeš da dodaš, ukloniš ili premestiš obrok ako zahtev to traži (npr. obrok pre treninga). Svaki obrok ima "slot" iz oznaka obroka.
- Kad promeniš namirnice u obroku, uskladi i naziv i pripremu sa njima.
- Stavke sa 🔒 je trener ručno podesio: vrati ih sa istom količinom i "lock":1, osim ako zahtev kaže drugačije.
- Obroke koje zahtev ne pominje NE diraj, ni namirnice ni grame: vrati ih kao {"keep":N}. To važi i kad neko pravilo ili zdravstveni raspored (anemija, džigerica, crveno meso i slično) zbog izmene ostane neispunjen: tada NE menjaj i NE premeštaj ništa u druge obroke, samo to napiši u "msg". Zahtev trenera je iznad zdravstvenih rasporeda.
- Aplikacija posle tebe NE doteruje grame. U obroku koji menjaš sam stavi realne količine, tako da dan ostane što bliže cilju. Ako dan zbog zahteva izađe iz cilja, ostavi tako i reci to u "msg".
- Kad trener navede sastav obroka, napravi ga tačno od tih namirnica i ne dodaj nijednu drugu. Grame koje trener napiše stavi tačno i dodaj "lock":1.
- Ako zahtev krši naša pravila, a smernice ga ne odobravaju, uradi najbliže što pravila dozvoljavaju i to kratko objasni u "msg".
- Ako je zahtev samo pitanje, odgovori u "msg", a "days" ostavi prazno.

${rules}
FORMAT: odgovori SAMO JSON objektom, bez ikakvog drugog teksta:
{"msg":"1 do 3 rečenice: šta si promenio i zašto","days":[{"day":2,"meals":[{"keep":1},{"slot":"r","title":"Naziv jela","items":[{"id":"c4","pc":3},{"id":"u1015","g":100,"lock":1}],"prep":"..."},{"keep":3}]}]}

NAMIRNICE po kategorijama (id|naziv|kcal|P|UH|M na 100 g):
${foodLines(diets)}

SLATKIŠI I PIĆA (samo na zahtev trenera; id|naziv|kcal|P|UH|M na 100 g):
${treatLines(diets.includes('mrsno')?'mrsno':diets[0])}`; }
function chatParseDay(r,old,P,i){ const DD=dietOfDay(P,i); const meals=[];
  (Array.isArray(r?.meals)?r.meals:[]).forEach(m=>{ if(!m) return; if(m.keep!=null){ const o=old?.meals?.[+m.keep-1]; if(o) meals.push(JSON.parse(JSON.stringify(o))); return; }
    const slot=SLOT_L[m.slot]?m.slot:'u2';
    const items=(Array.isArray(m.items)?m.items:[]).filter(it=>it&&typeof it==='object').map(it=>{ if(it&&it.new&&!fd(it.id)) it.id=addEstFood(it.new); const n=normItem({id:String(it?.id||''),g:it?.g,pc:it?.pc}); if(!n) return null; const f=fd(n.id); if(!(f.est||it.lock||f.cat==='slatkisi'||f.cat==='napici'||dietOk(f,DD))) return null; if(it.lock||f.est){ n.lock=1; if(it.lock){ if(f.pc||f.po){ if(it.pc) { n.pc=Math.max(1,Math.round(+it.pc)); if(!f.po) n.g=n.pc*f.pc; } } else if(it.g) n.g=Math.max(1,Math.round(+it.g)); } } return n; }).filter(Boolean);
    meals.push({slot,title:String(m.title||SLOT_L[slot]).slice(0,90),prep:String(m.prep||'').slice(0,500),items,ed:1}); });
  return meals.length&&meals.some(m=>m.items.length)?addBrazil({meals},P):null; }
function old_tpl(d){ return !!(d&&d.tpl); }
const CH_SL={d:/doru[cč]\w*|prvi obrok|prvom obroku|obrok 1\b/i,r:/ru[cč]a?k\w*|drugi obrok|drugom obroku|obrok 2\b/i,v:/ve[cč]er\w*|tre[cć]i obrok|tre[cć]em obroku|obrok 3\b/i,u:/u[zž]in\w*/i};
function chatSlots(msg){ const t=String(msg||''); if(/(ceo|celi|citav|čitav|cijeli) dan|sve obroke|svi obroci|svaki obrok|svakom obroku|sve jelovnike|ceo jelovnik|ostal\w* obro|ostal\w* jelovni|u makros|makrose/i.test(t)) return null; const S=new Set(); Object.keys(CH_SL).forEach(k=>{ if(CH_SL[k].test(t)) S.add(k); }); return S.size?S:null; }
function chatKeep(nd,od,msg){ try{ const S=chatSlots(msg); if(!S||!od||!nd||!Array.isArray(nd.meals)||!Array.isArray(od.meals)) return 0; let n=0; const sig=m=>JSON.stringify([m.title,(m.items||[]).map(i=>[i.id,i.g,i.pc])]); const k0=m=>{ const s=String(m.slot||''); return s[0]==='u'?'u':s[0]; };
  nd.meals=nd.meals.map(m=>{ if(S.has(k0(m))) return m; const o=od.meals.find(x=>x.slot===m.slot); if(o&&sig(o)!==sig(m)){ n++; return JSON.parse(JSON.stringify(o)); } return m; });
  let add=0; od.meals.forEach(o=>{ if(!S.has(k0(o))&&!nd.meals.some(m=>m.slot===o.slot)){ nd.meals.push(JSON.parse(JSON.stringify(o))); n++; add++; } });
  if(add){ const ord=SLOTS.map(s=>s[0]); nd.meals.sort((a,b)=>ord.indexOf(a.slot)-ord.indexOf(b.slot)); } return n; }catch(e){ return 0; } }
const SNACK_NO=/(bez|nema|ne[cć]e|ne (zeli|želi|jede|treba|ide)|izbaci\w*|ukloni\w*|nikakv\w*)\s+(\w+\s+){0,2}u[zž]in/i;
function noteSnack(){ try{ const t=String($('ishNote')?.value||''); if(!/u[zž]in/i.test(t)||SNACK_NO.test(t)||!$('ishSlots')) return false; if(ishSlotSel.some(s=>String(s)[0]==='u')) return false; const mains=ishSlotSel.filter(s=>MAIN_SLOTS.includes(s)); ishSetSlots([...mains,...SL_SN[1]]); toast('U smernicama je navedena užina, pa je dodata u plan.'); return true; }catch(e){ return false; } }
async function ishChatSend(){ if(!draft||ishBusy) return; const msg=$('ishChatIn').value.trim(); if(!msg){ toast('Napiši šta želiš da se promeni'); return; }
  sampleFn=sampleFn||await claude.use('sample'); if(!sampleFn){ toast('Claude nije dostupan u ovom prikazu'); return; }
  const P=draft.params; const tg=tgOf(P); const by=$('ishTrainer').value||draft.trainer||'Trener'; const mem=$('ishChatMem').checked;
  if(normS($('ishClient').value)===normS(draft.clientName)) P.note=$('ishNote').value.trim();
  if(mem){ const ta=$('ishNote'); const base=(normS($('ishClient').value)===normS(draft.clientName)?ta.value.trim():(smGet(draft.clientName)?.text||P.note||'')); const nt=(base?base+'\n':'')+'- '+msg; P.note=nt; if(normS($('ishClient').value)===normS(draft.clientName)) ta.value=nt; ishSmSave(true,draft.clientName,nt).then(()=>toast('Dodato u trajne smernice klijenta')).catch(()=>{}); }
  draft.chat=draft.chat||[]; const prevChat=draft.chat.slice(); draft.chat.push({r:'t',text:msg,by,at:Date.now()}); draft._chatIn=''; draft._chatMem=false;
  ishBusy=true; ishBudgetNow=P.budget||'std'; ishGlutenNow=P.gluten||'norm'; ishCtl=new AbortController(); renderDraft(); const btn=$('ishChatSend'); btn.disabled=true; btn.textContent='Claude radi...'; $('ishChatHint').textContent='Claude dorađuje plan, obično 30 sekundi do 2 minuta...';
  try{ const res=await sampleFn.json(chatPrompt(P,draft.days,prevChat,msg),{modelTier:'default',signal:ishCtl.signal,cache:false});
    const before=JSON.parse(JSON.stringify(draft.days)); const changed=[]; let kept=0;
    (Array.isArray(res?.days)?res.days:[]).forEach(r=>{ const i=(+r?.day||0)-1; if(i<0||i>=draft.days.length) return; const d=chatParseDay(r,draft.days[i],P,i); if(!d) return; d.meals.forEach(m=>m.items.forEach(it=>{ delete it.g0; delete it.pc0; })); d.ok=inTol(dayMac(d),tg); const kp=chatKeep(d,draft.days[i],msg); if(kp){ kept+=kp; d.ok=inTol(dayMac(d),tg); } if(old_tpl(draft.days[i])) d.tpl=draft.days[i].tpl; if(draft.days[i].src) d.src=draft.days[i].src; draft.days[i]=d; changed.push(i); });
    const okN=changed.filter(i=>inTol(dayMac(draft.days[i]),tg)).length;
    let txt=String(res?.msg||'').trim()||(changed.length?'Plan je izmenjen.':'Nisam ništa menjao.'); if(kept) txt+=`\n\nAplikacija je vratila na staro ${kept} ${kept===1?'obrok koji nisi pomenuo':'obroka koje nisi pomenuo'}, menjano je samo ono što si naveo.`;
    if(changed.length){ draft._undo=before; txt+=`\n\nIzmenjeni dani: ${changed.map(i=>i+1).join(', ')}. U toleranciji: ${okN} od ${changed.length}.${okN<changed.length?' Ostali obroci nisu dirani. Ako želiš da aplikacija izravna grame, otvori dan i dodirni „Doteraj grame”.':''}${draft.id?' Klikni „Pošalji izmene klijentu” ili „Sačuvaj za kasnije” da se upiše.':''}`; }
    draft.chat.push({r:'c',text:txt,at:Date.now()}); toast(changed.length?`Dorađeno: ${changed.length} ${changed.length===1?'dan':'dana'}`:'Claude je odgovorio');
  }catch(e){ draft.chat.push({r:'c',text:'⚠️ '+sampleErr(e),at:Date.now()}); draft._chatIn=msg; }
  ishBusy=false; renderDraft(); }

// ---- draft editor ----
function tgOf(p){ return {k:p.kcal,p:p.p,c:p.c,f:p.f}; }
function totChips(t,tg){ const one=(k,l,u)=>{ const d=t[k]-tg[k]; return `<span class="${macBad(k,t,tg)?'bad':''}">${l} ${r0(t[k])}${u} / ${tg[k]} (${d>=0?'+':''}${r0(d)})</span>`; }; return one('k','kcal ','')+one('p','P ',' g')+one('c','UH ',' g')+one('f','M ',' g'); }
function qtyText(it){ const f=fd(it.id); if(!f) return ''; if(isOil(f)&&oilTxt(it.g)) return `${it.g} g (${oilTxt(it.g)})`; if(it.id===BRAZIL_ID&&it.g===5) return '1 orah (5 g)'; if(f.po) return `${it.pc} kom`; if(f.pc) return `${it.pc} kom (${it.g} g)`; if(f.pk) return pkText(f,it.g); return `${it.g} ${f.ml?'ml':'g'}`; }
function baseMeal(di,mi){ return draft&&draft._base&&draft._base[di]&&draft._base[di].meals[mi]; }
function mealChgKind(di,mi,m){ if(!draft._base) return ''; const b=baseMeal(di,mi); if(!b) return 'nov'; const ids=x=>x.items.map(i=>i.id).sort().join(); if(ids(b)!==ids(m)) return 'zam'; return m.items.some(it=>{ const o=b.items.find(x=>x.id===it.id); return o&&(o.g!==it.g||(o.pc||0)!==(it.pc||0)); })?'kol':'isto'; }
function mealChgTag(di,mi,m){ const k=mealChgKind(di,mi,m); return k==='nov'?' <span class="st amber">nov obrok</span>':k==='zam'?' <span class="st amber">zamenjen</span>':k==='kol'?' <span class="st blue">nove količine</span>':k==='isto'?' <span class="st gray">isto</span>':''; }
function itemWas(di,mi,it){ const b=baseMeal(di,mi); if(!b) return ''; const o=b.items.find(x=>x.id===it.id); if(!o) return '<b style="color:var(--amber)">novo</b> · '; const f=fd(it.id), pcs=f&&(f.pc||f.po), a=pcs?o.pc:o.g, n=pcs?it.pc:it.g; return a!==n?`<b style="color:var(--amber)">bilo ${a}${pcs?' kom':' g'}</b> · `:''; }
function chgSummary(){ if(!draft._base) return ''; const tg=tgOf(draft.params); let z=0,k=0,s=0; draft.days.forEach((d,di)=>d.meals.forEach((m,mi)=>{ const x=mealChgKind(di,mi,m); if(x==='zam'||x==='nov') z++; else if(x==='kol') k++; else s++; })); const bad=draft.days.filter(d=>!inTol(dayMac(d),tg)).length;
  return `<div class="ish-warn" style="border-left:4px solid var(--pri)"><b>Izmena plana, pregled pre čuvanja.</b> Zamenjenih obroka: ${z}. Sa novim količinama: ${k}. Bez promene: ${s}. ${bad?`Dana van tolerancije: ${bad}, pogledaj crvene brojke i klikni „Doteraj grame" ili ručno ispravi.`:'Svi dani su u toleranciji.'} Uz svaku promenjenu namirnicu piše koliko je bilo. Stari plan ostaje sačuvan dok ne klikneš Sačuvaj plan.</div>`; }
// ---- Dnevnik ispravki trenera: šta je posle pravljenja dana menjano rukom ----
const FXB={}; function fxSnap(d){ return (d.meals||[]).map(m=>({s:m.slot,t:m.title||'',it:(m.items||[]).map(it=>({id:String(it.id),g:it.pc?it.pc+'kom':(+it.g||0)}))})); }
function fxSeen(){ try{ if(!draft||!Array.isArray(draft.days)||ishBusy) return; draft.days.forEach(d=>{ if(!d||d.man) return; if(!d._u){ Object.defineProperty(d,'_u',{value:'d'+Math.random().toString(36).slice(2),enumerable:false,writable:true}); } if(!FXB[d._u]) FXB[d._u]=fxSnap(d); }); }catch(e){} }
function fxDiff(){ const out=[]; try{ const by=draft.trainer||''; const nm=id=>{ const f=fd(id); return f?(f.gn||f.n):String(id); }; draft.days.forEach((d,di)=>{ const b=d&&d._u&&FXB[d._u]; if(!b) return; const src=d.tpl?'šablon':(d.src||'');
    d.meals.forEach((m,mi)=>{ const o=b[mi]; if(!o||o.s!==m.slot) return; const E=(k,a,x)=>out.push({at:Date.now(),by,d:di+1,src,s:m.slot,m:(m.title||'').slice(0,60),k,a:String(a||'').slice(0,60),b:String(x||'').slice(0,60)});
      const oi=o.it.map(x=>x.id), ni=m.items.map(x=>String(x.id)); const rem=o.it.filter(x=>!ni.includes(x.id)), add=m.items.filter(x=>!oi.includes(String(x.id)));
      if((o.t||'')!==(m.title||'')&&rem.length+add.length>=Math.max(2,Math.ceil(o.it.length/2))){ E('jelo',o.t,m.title); return; }
      if(rem.length===1&&add.length===1) E('zamena',nm(rem[0].id)+' '+rem[0].g,nm(add[0].id)+' '+(add[0].pc?add[0].pc+'kom':add[0].g)); else { rem.forEach(x=>E('izbačeno',nm(x.id)+' '+x.g,'')); add.forEach(x=>E('dodato','',nm(x.id)+' '+(x.pc?x.pc+'kom':x.g))); }
      m.items.forEach(it=>{ if(!(it.man||it.lock)) return; const q=o.it.find(x=>x.id===String(it.id)); if(!q) return; const g=it.pc?it.pc+'kom':(+it.g||0); if(String(q.g)!==String(g)) E('grami',nm(it.id)+' '+q.g,g); }); }); }); }catch(e){ console.error(e); } return out.slice(0,80); }
function fxCommit(){ try{ draft.days.forEach(d=>{ if(d&&d._u) FXB[d._u]=fxSnap(d); }); }catch(e){} }
function renderDraft(){ fxSeen(); const box=$('ishDraft'); if(!box) return; slotCtx(draft||ishSlotSel); setTimeout(()=>{ try{ const c=draft&&draft._open!=null&&box.querySelector('.dsk-l [data-dopen="'+draft._open+'"]'); if(c) c.classList.add('cur'); }catch(e){} },0); setTimeout(()=>{ try{ stSync(); }catch(e){} },0); setTimeout(()=>{ try{ tplAppendBtn(); }catch(e){} },0); if(draft){ if(!Array.isArray(draft.days)) draft.days=[]; draft.days=draft.days.filter(Boolean); draft.days.forEach(d=>{ d.meals=(Array.isArray(d.meals)?d.meals:[]).filter(Boolean); d.meals.forEach(m=>{ m.items=(Array.isArray(m.items)?m.items:[]).filter(Boolean); if(m.title==null) m.title=''; if(m.prep==null) m.prep=''; }); }); if(draft.params&&!Array.isArray(draft.params.slots)) draft.params.slots=[...new Set(draft.days.flatMap(d=>d.meals.map(m=>m.slot)))]; } if(!draft||!draft.days.length){ box.innerHTML=''; return; }
  const tg=tgOf(draft.params); const okAll=draft.days.every(d=>inTol(dayMac(d),tg));
  box.innerHTML=`${draft.id&&!ishPrevNav()?`<button type="button" class="ghost small ish-back" onclick="ishBack()">← Nazad na sačuvane planove</button>`:''}${ishStHtml()}${chgSummary()}`+
  (draft._open!=null&&draft.days[draft._open]?((typeof dskOn==='function'&&dskOn())?`<div class="dsk2"><div class="dsk-l">${dayListHtml()}</div><div class="dsk-r">${dayOpenHtml(draft._open)}</div></div>`:dayOpenHtml(draft._open)):dayListHtml())+
  `<div class="ish-tail"${draft._open!=null&&draft.days[draft._open]?' hidden':''}>`+
  `<details class="ish-more"${window.__ishMore?' open':''} ontoggle="window.__ishMore=this.open"><summary>Dorada celog plana sa Claude-om i korekcija posle check-ina</summary>`+
  `<div class="ish-day"><h3 style="margin:0">💬 Dorada plana sa Claude-om</h3>
    <div class="ish-chlog" id="ishChatLog">${(draft.chat||[]).map(c=>`<div class="ish-cm ${c.r}"><b>${c.r==='t'?esc(c.by||'Trener'):'Claude'}</b> <span class="hint">${new Date(c.at||0).toLocaleString('sr-RS',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}</span><div>${esc(c.text)}</div></div>`).join('')}</div>
    <textarea id="ishChatIn" rows="3" placeholder="Napiši šta želiš da se promeni, npr.&#10;- ručak nosi na posao, neka bude nešto što se spremi uveče&#10;- utorkom i četvrtkom trening u 7 ujutru, dodaj mali obrok pre treninga&#10;- previše kuvanja, pojednostavi sve večere">${esc(draft._chatIn||'')}</textarea>
    <div class="actions" style="margin-top:8px;flex-wrap:wrap"><label style="display:flex;gap:8px;align-items:center;font-size:13px;text-transform:none;letter-spacing:0;margin:0"><input type="checkbox" id="ishChatMem" style="width:auto" ${draft._chatMem?'checked':''}> Zapamti i kao trajnu smernicu za klijenta</label><div class="spacer"></div>${draft._undo?'<button class="ghost" id="ishChatUndo">↶ Vrati pre poslednje dorade</button>':''}<button class="primary" id="ishChatSend">Pošalji</button></div>
    <div class="hint" id="ishChatHint">Claude menja samo ono što tražiš, a ceo plan ako tako napišeš. Ručno podešene količine (🔒) ne dira osim ako ih pomeneš. Grame posle doteruje aplikacija.</div></div>`+
  `<details class="ish-day" id="ishCorrBox" ${draft._corrOpen?'open':''}><summary style="cursor:pointer;font-weight:700">🔁 Korekcija posle check-ina (samo količine, isti obroci i namirnice)</summary>
    <div class="ish-mac" style="margin-top:8px"><div><label>kcal</label><input id="icK" type="number" value="${draft.params.kcal||''}"></div><div><label>Proteini g</label><input id="icP" type="number" value="${draft.params.p||''}"></div><div><label>UH g</label><input id="icC" type="number" value="${draft.params.c||''}"></div><div><label>Masti g</label><input id="icF" type="number" value="${draft.params.f||''}"></div></div>
    <div class="hint" id="icHint">Upiši nove makrose. Aplikacija samo menja grame postojećih namirnica, ništa ne zove Claude-a.</div>
    <label style="display:flex;gap:8px;align-items:center;margin-top:8px;font-size:13px;text-transform:none;letter-spacing:0"><input type="checkbox" id="icNew" ${draft.id?'checked':''} style="width:auto"> Sačuvaj kao novi plan (stari ostaje u istoriji)</label>
    <div class="actions" style="margin-top:8px"><div class="spacer"></div><button class="primary" id="icApply">Preračunaj količine</button></div></details>`+
  `</details><div class="ish-bar st-save"><button class="primary st-big" id="ishSave" ${canWrite?'':'disabled'}>${ishCurSt()==='n'?'Pošalji klijentu':'Pošalji izmene klijentu'}</button><button class="ghost st-big" id="ishLater" ${canWrite?'':'disabled'}>Sačuvaj za kasnije</button><div class="st-sec"><button class="ghost small" id="ishOptAll">Doteraj sve dane</button>${draft.id?`<span class="tx-mw"><button type="button" class="ghost small pl-dots" data-ishm="1" aria-label="Još radnji">⋯</button><div class="tx-menu" hidden><button type="button" id="ishCopyOther">Za drugog klijenta</button><button type="button" id="ishDel" style="color:var(--red)">Obriši plan</button></div></span>`:''}</div></div>${okAll?'':'<div class="ish-warn">Neki dani su van tolerancije (crveno). Otvori dan sa oznakom „van makrosa” i dodirni „Doteraj grame” ili zameni jelo.</div>'}</div>`;
  $('ishOptAll').onclick=()=>{ let n=0; draft.days.forEach(d=>{ d.meals.forEach(m=>m.items.forEach(it=>{ delete it.g0; delete it.pc0; })); if(optimizeDay(d,tg)) n++; }); renderDraft(); toast(`${n} od ${draft.days.length} dana u toleranciji`); };
  $('ishSave').onclick=()=>ishSave(true); if($('ishLater')) $('ishLater').onclick=()=>ishSave(false); if($('ishPdf')) $('ishPdf').onclick=()=>ishPdf(draft);
  $('ishChatIn').oninput=()=>{ draft._chatIn=$('ishChatIn').value; }; $('ishChatMem').onchange=()=>{ draft._chatMem=$('ishChatMem').checked; };
  if($('addTplBtn')) $('addTplBtn').onclick=addTplDay; if($('addAiBtn')) $('addAiBtn').onclick=addAiDay; if($('addManBtn')) $('addManBtn').onclick=addManDay;
  $('ishChatSend').onclick=ishChatSend; if($('ishChatUndo')) $('ishChatUndo').onclick=()=>{ if(!draft._undo) return; draft.days=draft._undo; draft._undo=null; draft.chat.push({r:'c',text:'Vraćeno na stanje pre poslednje dorade.',at:Date.now()}); renderDraft(); toast('Vraćeno'); };
  { const lg=$('ishChatLog'); if(lg) lg.scrollTop=lg.scrollHeight; }
  $('icApply').onclick=ishCorrect; $('ishCorrBox').ontoggle=()=>{ draft._corrOpen=$('ishCorrBox').open; };
  const icH=()=>{ const v=['icK','icP','icC','icF'].map(i=>+$(i).value||0); const k=v[1]*4+v[2]*4+v[3]*9; $('icHint').textContent=v[0]&&k?`Iz makrosa ${r0(k)} kcal (razlika ${r0(k-v[0])>0?'+':''}${r0(k-v[0])}). Menjaju se samo grami postojećih namirnica, Claude se ne poziva.`:'Upiši nove makrose. Menjaju se samo grami postojećih namirnica, Claude se ne poziva.'; };
  ['icK','icP','icC','icF'].forEach(i=>$(i).addEventListener('input',icH));
  if($('ishDel')) $('ishDel').onclick=()=>ishDeletePlan(mealplans.find(x=>x.id===draft.id)||draft);
  if($('ishCopyOther')) $('ishCopyOther').onclick=()=>ishCopyForClient({...draft,foods:planFoods(draft)});
}
// ---- novi trenerski pregled: lista dana i jedan otvoren dan ----
function daySrcLbl(d,di){ let s=String(d.src||'').trim(); let l=d.man?'ručno':/^Aplikacija/i.test(s)?'aplikacija':/^Claude/i.test(s)?'Claude':/^Ultra/i.test(s)?'ultra brzi':/^Šablon/i.test(s)||d.tpl?'šablon':s?s.toLowerCase():''; if(d.fam) l=(l?l+', ':'')+'porodični ručak'; try{ if(draft.params.diet==='mix') l=(l?l+', ':'')+String(DIET_L[dietOfDay(draft.params,di)]||'').toLowerCase().replace(' (bez mesa i ribe)',''); }catch(e){} return l; }
function dayState(d,di){ const tg=tgOf(draft.params), t=dayMac(d); if(!d.meals.some(m=>m.items.length)) return ['prazan','wr',[]]; let iss=[]; try{ iss=dayIssues(d,draft.params,draft.days,di)||[]; }catch(e){} const ok=inTol(t,tg); return !ok?['van makrosa','bd',iss]:iss.length?[iss.length+(iss.length===1?' napomena':iss.length<5?' napomene':' napomena'),'wr',iss]:['u makrosima','ok',iss]; }
function dayListHtml(){ const n=draft.days.length; return `<p class="dl-sub">Plan do sada, ${n} ${n===1?'dan':'dana'}${draft.id?' · sačuvan':''}</p>`+draft.days.map((d,di)=>{ const st=dayState(d,di), l=daySrcLbl(d,di); const sum=d.meals.filter(m=>m.items.length).map(m=>m.title).join(', ');
    return `<button type="button" class="dl-row" data-dopen="${di}"><span class="n">${di+1}</span><span class="t"><b>Dan ${di+1}${l?', '+esc(l):''}</b><span>${esc(sum||'Još nema obroka')}</span></span><span class="dot ${st[1]}">${st[0]}</span><span class="ar">›</span></button>`; }).join(''); }
function dayBarHtml(t,tg){ const one=(k,l,u)=>{ const d=r0(t[k])-tg[k], bad=macBad(k,t,tg), pc=tg[k]?Math.max(4,Math.min(100,Math.round(t[k]/tg[k]*100))):0; return `<div class="${bad?'bad':''}"><b>${r0(t[k])}${u}</b><span>${l} ${tg[k]}</span><em>${d>0?'+':''}${d}</em><i><u style="width:${pc}%"></u></i></div>`; }; return one('k','od',' kcal')+one('p','P od',' g')+one('c','UH od',' g')+one('f','M od',' g'); }
function itemLine(it){ const f=fd(it.id), im=itemMac(it), pcs=f&&(f.pc||f.po); const pt=!pcs&&f?pcsTxt(f,it.g):''; return `${pcs&&!f.po?it.g+' g · ':''}${pt?pt+' · ':''}${r0(im.k)} kcal · P ${r0(im.p)} · UH ${r0(im.c)} · M ${r0(im.f)}`; }
function dayOpenHtml(di){ const d=draft.days[di], tg=tgOf(draft.params), t=dayMac(d), st=dayState(d,di), l=daySrcLbl(d,di), last=di===draft.days.length-1;
  let mo=draft._meal; if(mo==null) mo=d.man?Math.max(0,d.meals.findIndex(m=>m.items.length)):-1; if(mo>=0&&!d.meals[mo]) mo=-1; draft._meal=mo;
  const menu=draft._menu?`<div class="do-menu">${d.man?'':`<button type="button" class="ghost" data-regen="${di}">Napravi ovaj dan ponovo</button>`}${draft.days.length>1?`<button type="button" class="ghost" data-dmv="${di}:-1" ${di===0?'disabled':''}>Pomeri dan ranije</button><button type="button" class="ghost" data-dmv="${di}:1" ${last?'disabled':''}>Pomeri dan kasnije</button>`:''}${d.tpl?'':`<button type="button" class="ghost" data-tplsave="${di}">Sačuvaj dan kao šablon</button>`}${draft.days.length>1?`<button type="button" class="ghost" data-deld="${di}" style="color:var(--red)">Obriši dan</button>`:''}</div>`:'';
  const notes=st[2].length?`<div class="do-note">${st[2].map(esc).join('<br>')}${st[2].some(x=>x.includes(BF_ISS))?`<br><button class="ghost small" data-bffix="${di}" style="margin-top:8px">Zameni doručak slanim</button>`:''}</div>`:'';
  const meals=d.meals.map((m,mi)=>{ const mm=mealMac(m), open=mi===mo; const head=`<button type="button" class="do-mh" data-mopen="${mi}"><span><small>${esc(SLOT_L[m.slot]||m.slot)}</small>${open?'':`<b>${esc(m.title||'Bez naziva')}</b>`}</span><span class="mm" data-mm="${mi}">${r0(mm.k)} kcal · P ${r0(mm.p)}${open?'':' ›'}</span></button>`;
    if(!open){ const rows=m.items.map((it,ii)=>{ const f=fd(it.id), pcs=f&&(f.pc||f.po); return `<div class="do-ci"><span class="nm" data-swap="${di}:${mi}:${ii}" title="Zameni namirnicu">${esc(dispName(f))}${it.lock||it.man?' 🔒':''}</span><span class="q"><input type="number" inputmode="decimal" step="${pcs?1:5}" value="${pcs?it.pc:it.g}" data-q="${di}:${mi}:${ii}" aria-label="Količina"><i>${pcs?'kom':f&&f.ml?'ml':'g'}</i></span></div>`; }).join(''); return `<div class="do-meal cmp">${head}${rows}</div>`; }
    const claudeTag=!d.tpl&&!d.man&&m.items.length&&ourTitles().size>50&&!isOurMeal(m)?`<div class="do-cl"><span class="st amber">Claude jelo</span><button class="ghost small" data-addrec="${di}:${mi}">+ u naše recepte</button></div>`:'';
    const items=m.items.map((it,ii)=>{ const f=fd(it.id), pcs=f&&(f.pc||f.po); return `<div class="do-it"><span class="nm" data-swap="${di}:${mi}:${ii}" title="Zameni namirnicu">${esc(dispName(f))}${f?.est?' (van baze)':''}<small data-im="${di}:${mi}:${ii}">${itemLine(it)}</small></span><span class="q"><input type="number" inputmode="decimal" step="${pcs?1:5}" value="${pcs?it.pc:it.g}" data-q="${di}:${mi}:${ii}" aria-label="Količina"><i>${pcs?'kom':f&&f.ml?'ml':'g'}</i></span>${it.lock?`<button class="x lk on" data-unlock="${di}:${mi}:${ii}" aria-label="Otključaj količinu" title="Zaključano, aplikacija ne menja ovu količinu">🔒</button>`:(it.man?`<button class="x lk" data-lock="${di}:${mi}:${ii}" aria-label="Zaključaj količinu" title="Zaključaj količinu, da je aplikacija ne menja">🔓</button>`:'')}<button class="x" data-rm="${di}:${mi}:${ii}" aria-label="Izbaci namirnicu">✕</button></div>`; }).join('');
    let fi=''; try{ const x=famInfo(draft.params,draft.days,d,m); if(x) fi=`<div class="ish-fam"><b>Porodični ručak.</b> ${esc(x.txt)}</div>`; }catch(e){}
    return `<div class="do-meal open">${head}<input class="do-title" value="${esc(m.title)}" data-title="${di}:${mi}" placeholder="Naziv obroka" aria-label="Naziv obroka">${claudeTag}${items||'<p class="dl-sub" style="margin:8px 0 0">Obrok je prazan. Dodaj recept ili namirnicu.</p>'}<div class="do-acts"><button type="button" class="ghost" data-add="${di}:${mi}">+ Namirnica</button><button type="button" class="ghost" data-mrec="${di}:${mi}">${m.items.length?'Zameni jelo':'+ Recept'}</button><button type="button" class="ghost" data-ask="${di}:${mi}">Pitaj Claude</button>${m.items.length&&draft.days.length>1?`<button type="button" class="ghost" data-mcopy="${di}:${mi}">Kopiraj</button>`:''}</div><details class="ish-prepd"><summary>Priprema za klijenta</summary><textarea class="ish-prep" rows="3" data-prep="${di}:${mi}" placeholder="Priprema">${esc(m.prep)}</textarea></details>${fi}</div>`; }).join('');
  return `<div class="do-top"><button type="button" class="do-b" data-dclose="1" aria-label="Nazad na listu dana">←</button><div class="tt"><h3>Dan ${di+1}${l?', '+esc(l):''}</h3><p>${esc(draft.clientName)} · dan ${di+1} od ${draft.days.length}</p></div><button type="button" class="do-b" data-dmenu="1" aria-label="Još radnji za ovaj dan">⋯</button></div>${menu}${draft.days.length>1?`<div class="do-days">${draft.days.map((x,i)=>{ let ok=false; try{ ok=inTol(dayMac(x),tg)&&!dayState(x,i)[2].length; }catch(e){} return `<button type="button" class="${i===di?'cur':ok?'ok':'wr'}" data-dopen="${i}" aria-label="Dan ${i+1}${ok?', u redu':', pogledaj'}">Dan ${i+1}</button>`; }).join('')}</div>`:''}<div class="do-bar" id="doBar">${dayBarHtml(t,tg)}</div>${d.man?manLeft(t,tg):''}${notes}${meals}<div class="do-foot"><button type="button" class="ghost" data-opt="${di}">${d.man?'Uklopi u makrose':'Doteraj grame'}</button><button type="button" class="primary" data-dnext="1">${last?'Gotovo, nazad na listu':'Gotovo, sledeći dan'}</button></div>`; }
function dayAsk(di,mi){ const d=draft.days[di], m=d&&d.meals[mi]; if(!m) return; window.openModal(`<h3>Pitaj Claude: ${esc(SLOT_L[m.slot]||'obrok')}, dan ${di+1}</h3><div class="sub">Sada: ${esc(m.title||'')}. Napiši šta da promeni u ovom obroku. Ostale obroke ne dira.</div><textarea id="askT" rows="4" placeholder="npr. zameni tunjevinu piletinom, ili neka bude nešto što se nosi na posao" style="margin:8px 0;width:100%"></textarea><div class="foot"><button class="btn ghost" data-m="cancel">Odustani</button><button class="btn" id="askGo">Pošalji</button></div>`);
  const go=$('askGo'); if(!go) return; go.onclick=()=>{ const v=($('askT').value||'').trim(); if(!v){ toast('Napiši šta da promeni'); return; } window.closeModal(); const inp=$('ishChatIn'), btn=$('ishChatSend'); if(!inp||!btn){ toast('Dorada trenutno nije dostupna'); return; } inp.value=`Dan ${di+1}, ${SLOT_L[m.slot]||m.slot} („${m.title}”): ${v}. Menjaj samo taj obrok u tom danu, ostalo ne diraj.`; draft._chatIn=inp.value; toast('Claude radi na izmeni, obično oko minut...'); btn.click(); }; }
function dayNav(e){ const c=e.target.closest('[data-dopen],[data-dclose],[data-dmenu],[data-mopen],[data-dnext],[data-ask]'); if(!c||!draft) return false; const ds=c.dataset; const top=()=>{ const b=$('ishDraft'); if(b) b.scrollIntoView({block:'start'}); };
  if(ds.dopen!=null){ draft._open=+ds.dopen; draft._meal=null; draft._menu=false; renderDraft(); top(); return true; }
  if(ds.dclose!=null){ draft._open=null; draft._menu=false; renderDraft(); top(); return true; }
  if(ds.dmenu!=null){ draft._menu=!draft._menu; renderDraft(); return true; }
  if(ds.mopen!=null){ draft._meal=(draft._meal===+ds.mopen)?-1:+ds.mopen; renderDraft(); return true; }
  if(ds.dnext!=null){ const i=draft._open; draft._menu=false; draft._meal=null; draft._open=i!=null&&i<draft.days.length-1?i+1:null; renderDraft(); top(); return true; }
  if(ds.ask){ const [a,b]=ds.ask.split(':').map(Number); dayAsk(a,b); return true; }
  return false; }
// makrosi se menjaju dok trener kuca kolicinu
function dayLive(e){ const t=e.target; if(!draft||!t||!t.dataset||!t.dataset.q||draft._open==null) return; const [a,b,c]=t.dataset.q.split(':').map(Number); const d=draft.days[a]; if(!d||a!==draft._open) return; const it=d.meals[b]&&d.meals[b].items[c]; if(!it) return; const f=fd(it.id); const v=+t.value||0; if(!f||v<=0) return;
  const tmp={...it}; if(f.pc||f.po){ tmp.pc=Math.max(1,Math.round(v)); if(!f.po) tmp.g=tmp.pc*f.pc; } else if(f.pk&&!f.pk.g&&v<=6&&Math.min(...f.pk.s)>=20) return; else tmp.g=Math.max(1,Math.round(v));
  const day2={...d,meals:d.meals.map((m,mi)=>mi!==b?m:{...m,items:m.items.map((x,ii)=>ii===c?tmp:x)})}; const bar=$('doBar'); if(bar) bar.innerHTML=dayBarHtml(dayMac(day2),tgOf(draft.params));
  const sm=document.querySelector(`#ishDraft [data-im="${a}:${b}:${c}"]`); if(sm) sm.textContent=itemLine(tmp); const mm=document.querySelector(`#ishDraft [data-mm="${b}"]`); if(mm){ const x=mealMac(day2.meals[b]); mm.textContent=`${r0(x.k)} kcal · P ${r0(x.p)}`; } }
function ishDraftEvent(e){ if(!draft) return; if(e.type==='click'&&dayNav(e)) return; if(e.type==='input'){ dayLive(e); return; } const t=e.target; const ds=t.dataset; const ix=s=>s.split(':').map(Number); const tg=tgOf(draft.params);
  if(e.type==='click'){
    if(ds.mrec!=null){ ishMealRec(ds.mrec); return; }
    if(ds.mcopy!=null){ ishMealCopy(ds.mcopy); return; }
    if(ds.tplsave!=null){ ishTplSave(+ds.tplsave); return; }
    if(ds.opt!=null){ const d=draft.days[+ds.opt]; d.meals.forEach(m=>m.items.forEach(it=>{ delete it.g0; delete it.pc0; })); if(d.man&&!d.meals.some(m=>m.items.length)){ toast('Dan je prazan. Prvo dodaj recepte ili namirnice.'); return; } const ok=optimizeDay(d,tg); renderDraft(); const nl=d.meals.reduce((n,m)=>n+m.items.filter(i=>i.lock).length,0); toast((ok?'U toleranciji ✅':'Ne može samo gramima, zameni ili dodaj namirnicu')+(nl?` · ${nl} zaključanih (🔒) nije dirano`:'')); }
    else if(ds.regen!=null) ishRegenDay(+ds.regen);
    else if(ds.dmv){ const [i,dv]=ds.dmv.split(':').map(Number), j=i+dv; if(j<0||j>=draft.days.length) return; ensureMix(draft.params,draft.days.length); const sw=a=>{ const x=a[i]; a[i]=a[j]; a[j]=x; }; sw(draft.days); sw(draft.params.dayDiets); if(draft._open===i) draft._open=j; renderDraft(); }
    else if(ds.bffix!=null){ ishBfFix(+ds.bffix); return; }
    else if(ds.addrec){ const [a,b]=ix(ds.addrec); ishAddRec(a,b); return; }
    else if(ds.deld!=null){ const i=+ds.deld; ensureMix(draft.params,draft.days.length); draft.params.dayDiets.splice(i,1); draft.days.splice(i,1); draft.params.days=draft.days.length; draft._open=null; draft._menu=false; renderDraft(); }
    else if(ds.lock){ const [a,b,c]=ix(ds.lock); const it=draft.days[a].meals[b].items[c]; it.lock=1; renderDraft(); }
    else if(ds.unlock){ const [a,b,c]=ix(ds.unlock); const it=draft.days[a].meals[b].items[c]; delete it.lock; delete it.man; renderDraft(); toast('Otključano: „Doteraj grame” sada sme da menja ovu namirnicu'); return; }
    else if(ds.rm){ const [a,b,c]=ix(ds.rm); draft.days[a].meals[b].items.splice(c,1); draft.days[a].meals[b].ed=1; renderDraft(); }
    else if(ds.swap){ const [a,b,c]=ix(ds.swap); ishPickFood(draft.days[a].meals[b].items[c],f=>{ const it=draft.days[a].meals[b].items[c]; const old=fd(it.id); const kOld=itemMac(it).k; const n={id:f.id}; if(f.po) n.pc=1; else if(f.pc){ n.pc=Math.max(1,Math.round(kOld/(f.k*f.pc/100)||1)); n.g=n.pc*f.pc; } else n.g=rndG(f.k?kOld/f.k*100:it.g||100); n.man=1; draft.days[a].meals[b].items[c]=n; draft.days[a].meals[b].ed=1; renderDraft(); },fd(draft.days[a].meals[b].items[c].id)?.cat,a); }
    else if(ds.add){ const [a,b]=ix(ds.add); ishPickFood(null,f=>{ const n=normItem({id:f.id,g:f.pc?f.pc:(f.cat==='masti'?5:50),pc:1}); n.man=1; draft.days[a].meals[b].items.push(n); draft.days[a].meals[b].ed=1; renderDraft(); },null,a); }
  } else if(e.type==='change'){
    if(ds.q){ const [a,b,c]=ix(ds.q); const it=draft.days[a].meals[b].items[c]; const f=fd(it.id); const v=+t.value||0; if(f.pc||f.po){ it.pc=Math.max(1,Math.round(v)); if(!f.po) it.g=it.pc*f.pc; it.pc0=it.pc; } else if(f.pk&&!f.pk.g&&v>0&&v<=6&&Math.min(...f.pk.s)>=20){ const per=f.pk.s.find(z=>it.g%z===0&&it.g/z<=6)||f.pk.s.reduce((b,z)=>Math.abs(z-it.g)<Math.abs(b-it.g)?z:b,f.pk.s[0]); it.g=Math.round(v)*per; it.g0=it.g; toast(`Upisano ${Math.round(v)} kom × ${per} g = ${it.g} g (polje je u gramima)`); } else { it.g=Math.max(1,Math.round(v)); it.g0=it.g; } it.man=1; draft.days[a].meals[b].ed=1; renderDraft(); }
    else if(ds.title){ const [a,b]=ix(ds.title); draft.days[a].meals[b].title=t.value; }
    else if(ds.prep){ const [a,b]=ix(ds.prep); draft.days[a].meals[b].prep=t.value; }
  } }
let ishBackState=null;
window.ishBack=function(){ const b=ishBackState; try{ if(b&&b.v){ route={v:b.v,list:b.list||null}; selId=b.selId||null; render(); window.scrollTo(0,0); return; } }catch(e){} const t=document.querySelector('#uniNav [data-u=planovi]'); if(t) t.click(); window.scrollTo(0,0); };
function ishPickFood(it,cb,cat,di){ const diet=draft?dietOfDay(draft.params,di||0):'mrsno'; const list=foodsFor(diet,true).sort((a,b)=>(b.cr||0)-(a.cr||0)||a.n.localeCompare(b.n));
  const row=x=>`<button type="button" class="mrec-r" data-fi="${esc(x.id)}"><b>${esc(dispName(x))}</b><span>${x.po?'1 kom':'100 '+(x.ml?'ml':'g')}: ${r0(x.k)} kcal · P ${r0(x.p)} · UH ${r0(x.c)} · M ${r0(x.f)}</span></button>`;
  const show=q=>{ const n=normS(q||''); let L=n?list.filter(x=>normS(dispName(x)+' '+x.n).includes(n)):(cat?[...list.filter(x=>x.cat===cat),...list.filter(x=>x.cat!==cat)]:list); if(n) L=[...L.filter(x=>normS(dispName(x)).startsWith(n)),...L.filter(x=>!normS(dispName(x)).startsWith(n))]; { const seen=new Set(); L=L.filter(x=>{ const k=normS(dispName(x))+'|'+r0(x.k)+'|'+r0(x.p); if(seen.has(k)) return false; seen.add(k); return true; }); } L=L.slice(0,80); return L.length?L.map(row).join(''):'<div class="sub">Nema namirnice za ovu pretragu.</div>'; };
  window.openModal(`<h3>${it?'Zameni namirnicu':'Dodaj namirnicu'}</h3><div class="sub">${it?'Sada: '+esc(dispName(fd(it.id)))+'. ':''}Kucaj naziv pa dodirni namirnicu. Ostale količine se ne menjaju. Ako treba, posle dodirni „Doteraj grame”.</div><input id="fpkQ" placeholder="Pretraži namirnice" aria-label="Pretraga namirnica" autocomplete="off" style="margin:8px 0"><div id="fpkL" class="mrec-l">${show('')}</div><div class="foot"><button class="btn ghost" data-m="cancel">Odustani</button></div>`);
  const L=$('fpkL'), Q=$('fpkQ'); if(!L||!Q) return; Q.addEventListener('input',()=>{ L.innerHTML=show(Q.value); L.scrollTop=0; });
  L.addEventListener('click',e=>{ const b=e.target.closest('[data-fi]'); if(!b) return; const f=fd(b.dataset.fi); if(!f) return; window.closeModal(); try{ cb(f); }catch(x){ toast('Greška: '+(x.message||x)); } }); }

// ---- save / list ----
function planFoods(p){ const o={}; p.days.forEach(d=>d.meals.forEach(m=>m.items.forEach(it=>{ const f=fd(it.id); if(f) o[it.id]={...(f.est?{est:1}:{}),n:f.n,...(f.gn?{gn:f.gn}:{}),cat:f.cat,k:f.k,p:f.p,c:f.c,f:f.f,...(f.pc?{pc:f.pc}:{}),...(f.po?{po:1}:{}),...(f.ml?{ml:1}:{}),...(f.pk?{pk:f.pk}:{})}; }))); return o; }
function cleanDays(days){ return days.map(d=>({...(d.src?{src:d.src}:{}),...(d.tpl?{tpl:1}:{}),...(d.fam?{fam:1}:{}),...(d.man?{man:1}:{}),meals:(d.man?d.meals.filter(m=>m.items.length||(m.title||'').trim()):d.meals).map(m=>({slot:m.slot,title:m.title,prep:m.prep,items:m.items.map(it=>({id:it.id,...(it.lock?{lock:1}:{}),...(it.g!=null?{g:it.g}:{}),...(it.pc!=null?{pc:it.pc}:{})}))}))})); }
function planTotals(days){ return days.map(d=>{ const t=dayMac(d); return {k:r0(t.k),p:r0(t.p),c:r0(t.c),f:r0(t.f)}; }); }
async function ishSave(send){ send=send!==false; if(!draft) return; { const e=draft.days.findIndex(d=>d.man&&!d.meals.some(m=>m.items.length)); if(e>=0){ toast(`Dan ${e+1} je prazan. Popuni ga ili ga obriši pre čuvanja.`); return; } } const b=$(send?'ishSave':'ishLater')||$('ishSave'); b.disabled=true;
  try{ let cid=draft.clientId; if(!cid){ const c=pclients.find(x=>x.name.toLowerCase()===draft.clientName.toLowerCase()); if(c) cid=c.id; }
    const data={clientId:cid||'',clientName:draft.clientName,trainer:draft.trainer||'',params:draft.params,qd:draft.qd||'',days:cleanDays(draft.days),totals:planTotals(draft.days),foods:planFoods(draft),chat:(draft.chat||[]).slice(-40),created:draft.created||Date.now(),updatedAt:Date.now()}; try{ const prev=(draft.id&&(mealplans.find(x=>x.id===draft.id)||{}).fx)||draft.fx||[]; const add=fxDiff(); draft.fx=[...prev,...add].slice(-200); if(draft.fx.length) data.fx=draft.fx; fxCommit(); }catch(e){ console.error(e); }
    const cur=draft.id?mealplans.find(x=>x.id===draft.id):null, wasSent=!!(cur&&cur.st!=='n');
    if(send){ data.sentAt=Date.now(); }
    else if(wasSent){ const {id:_i,dr:_d,...keep}=cur; const dr={params:data.params,qd:data.qd,days:data.days,totals:data.totals,foods:data.foods,chat:data.chat}; Object.keys(data).forEach(k=>delete data[k]); Object.assign(data,keep,{dr,updatedAt:Date.now()}); }
    else { data.st='n'; }
    if(draft.id){ await saveDoc('mealplans',draft.id,data,mealplans); } else { await saveDoc('mealplans',null,data,mealplans); draft.id=data.id; if(!draft.id){ await new Promise(r=>setTimeout(r,500)); const n=[...mealplans].reverse().find(x=>x.created===data.created&&x.clientName===data.clientName); if(n) draft.id=n.id; } }
    if(normS($('ishClient').value)===normS(draft.clientName)) ishSmSave(true,draft.clientName,$('ishNote').value.trim()).catch(()=>{});
    draft._saved={at:Date.now(),cid:!!cid,send}; toast(send?(cid?'Poslato klijentu':'Sačuvano, ali klijent nije pronađen u bazi'):'Sačuvano za kasnije, klijent ga ne vidi'); renderDraft(); setTimeout(()=>{ const e=$('ishStBox'); if(e) e.scrollIntoView({behavior:'smooth',block:'center'}); },80); }catch(e){ toast('Greška: '+(e.message||'')); }
  b.disabled=false; }
function planSt(p){ return !p?'n':p.st==='n'?'n':p.dr?'d':'p'; }
function planSentDate(p){ const t=+(p&&(p.sentAt||p.updatedAt||p.created))||Date.now(); const d=dmy(toStr(new Date(t))); return d.replace(/\.\d{4}\.?$/,'.'); }
function planTag(p){ const st=planSt(p); return st==='n'?'<span class="pl-tag n">Nacrt</span>':st==='d'?'<span class="pl-tag n">Izmene nisu poslate</span>':`<span class="pl-tag p">Poslato ${planSentDate(p)}</span>`; }
function ishOpenPlan(p0){ const p=p0.dr?{...p0,...p0.dr}:p0; Object.entries(p.foods||{}).forEach(([id,f])=>{ if(!FMAP[id]) FMAP[id]={id,...f,use:0}; }); draft={id:p.id,clientName:p.clientName,clientId:p.clientId,trainer:p.trainer,params:p.params,qd:p.qd,created:p.created,chat:(p.chat||[]).slice(),days:JSON.parse(JSON.stringify(p.days||[]))}; setView('ishrana','novi'); ishPrefillForm(p); ishSmLoad(true); mixReset(); ishStep=2; try{ const pr=window.__prevRoute; ishBackState=pr&&pr.v&&pr.v!=='ishrana'&&Date.now()-pr.at<4000?{v:pr.v,list:pr.list,selId:pr.selId}:null; }catch(e){ ishBackState=null; } renderDraft(); setTimeout(()=>$('ishDraft').scrollIntoView({behavior:'smooth'}),80); }
function ishDeletePlan(p){ if(!p?.id){ toast('Plan još nije sačuvan'); return; }
  openForm({ title:'Brisanje plana ishrane', saveLabel:'🗑 Obriši zauvek', danger:true, data:{}, fields:[{type:'custom',html:`<div class="hint" style="font-size:14px;color:var(--txt)">Brišeš plan za <b>${esc(p.clientName)}</b> od ${dmy(toStr(new Date(p.created||0)))} (${p.params?.kcal||''} kcal, ${p.days?.length||0} dana). Ovo ne može da se vrati.</div>`},{key:'c',label:'Za potvrdu upiši OBRIŠI'}],
    validate:v=>['OBRISI','OBRIŠI'].includes(String(v.c||'').trim().toUpperCase())?null:'Upiši OBRIŠI za potvrdu',
    onSave:async()=>{ await delDoc('mealplans',p.id,mealplans); if(draft&&draft.id===p.id){ draft=null; renderDraft(); } toast('Plan obrisan'); renderAll(); } }); }
function ishCopyForClient(p){ const src=p.days?p:null; if(!src) return;
  openForm({ title:'Kopiraj plan za drugog klijenta', saveLabel:'Kopiraj', data:{}, fields:[{type:'custom',html:`<label>Novi klijent</label><input id="ffx_cl" list="ishClientList2" placeholder="Ime i prezime"><datalist id="ishClientList2">${[...pclients].sort((a,b)=>a.name.localeCompare(b.name)).map(c=>`<option value="${esc(c.name)}">`).join('')}</datalist><div class="hint">Isti obroci, namirnice i količine, menja se samo ime. Posle možeš da uradiš korekciju makrosa.</div>`}],
    onSave:async()=>{ const nm=$('ffx_cl').value.trim(); if(!nm) throw new Error('Upiši ime klijenta'); const c=pclients.find(x=>x.name.toLowerCase()===nm.toLowerCase());
      Object.entries(src.foods||{}).forEach(([id,f])=>{ if(!FMAP[id]) FMAP[id]={id,...f,use:0}; });
      draft={id:null,clientName:nm,clientId:c?.id||'',trainer:src.trainer||$('ishTrainer').value,params:{...(src.params||{}),qi:''},qd:'',created:Date.now(),days:JSON.parse(JSON.stringify(src.days||[]))};
      setView('ishrana','novi'); ishPrefillForm({...draft}); $('ishQSearch').value=''; ishFillQ(''); renderDraft(); await ishSave(); setTimeout(()=>$('ishDraft').scrollIntoView({behavior:'smooth'}),80); } }); }
function ishCorrect(){ if(!draft) return; const g=id=>+$(id).value||0; const np={kcal:g('icK'),p:g('icP'),c:g('icC'),f:g('icF')};
  if(!np.kcal||!np.p||!np.c||!np.f){ toast('Upiši kcal i sve makrose'); return; }
  const asNew=$('icNew').checked; const oldId=draft.id;
  draft.params={...draft.params,...np};
  let n=0; draft.days.forEach(d=>{ d.meals.forEach(m=>m.items.forEach(it=>{ delete it.g0; delete it.pc0; })); if(optimizeDay(d,tgOf(draft.params))) n++; });
  if(asNew&&oldId){ draft.id=null; draft.created=Date.now(); draft.corrOf=oldId; }
  ['K','P','C','F'].forEach((x,i)=>$('ish'+x).value=[np.kcal,np.p,np.c,np.f][i]); ishMacHint();
  renderDraft(); toast(`Količine preračunate: ${n} od ${draft.days.length} dana u toleranciji${asNew&&oldId?'. Klikni Sačuvaj plan (stari ostaje)':''}`); }
function ishPrefillForm(p){ const P=p.params||{}; if($('ishBf')) $('ishBf').value=P.bf||''; $('ishClient').value=p.clientName||''; if(p.trainer) $('ishTrainer').value=p.trainer; $('ishK').value=P.kcal||''; $('ishP').value=P.p||''; $('ishC').value=P.c||''; $('ishF').value=P.f||''; { const fm=Array.isArray(P.famIdx)?P.famIdx.length:0; if($('ishFam')) $('ishFam').value=fm; $('ishDays').value=fm?Math.max(0,(P.days||5)-fm):(P.days||5); } $('ishDiet').value=P.diet||'mrsno'; ishDayDietSel=(P.dayDiets||[]).slice(); ishRenderDayDiets(); $('ishWhey').value=P.whey===false?'ne':'da'; $('ishRep').value=P.rep?'1':'0'; $('ishBudget').value=P.budget||'std'; ishSetSex(P.sex||guessSex(p.clientName),P.sex?'':'(po imenu, proveri)'); $('tdW').value=P.kg||''; $('ishKg').value=P.kg||''; $('ishHashi').value=P.hashi?'1':'0'; $('ishAnem').value=P.anem?'1':'0'; if($('ishIR')) $('ishIR').value=P.ir?'1':'0'; try{ zdrRender(); }catch(e){} $('ishGluten').value=P.gluten||'norm'; ishHashiHint(); ishAnemHint(); $('ishNote').value=P.note||''; ishSetSlots(P.slots||['d','r','v']); ishFillQ(P.qi??''); ishMacHint(); }
function plansFor(c){ return mealplans.filter(p=>(c.id&&p.clientId===c.id)||(p.clientName||'').toLowerCase()===c.name.toLowerCase()).sort((a,b)=>(b.created||0)-(a.created||0)); }
function ishCurSt(){ const cur=draft&&draft.id?mealplans.find(x=>x.id===draft.id):null; return cur?planSt(cur):'n'; }
function ishStHtml(){ if(!draft) return ''; const cur=draft.id?mealplans.find(x=>x.id===draft.id):null, st=cur?planSt(cur):'n'; const nocid=draft._saved&&draft._saved.send&&!draft._saved.cid; return `<div class="pl-st" id="ishStBox">${st==='n'?'<span class="pl-tag n">Nacrt</span><span>Klijent ga još ne vidi.</span>':st==='d'?`<span class="pl-tag n">Izmene nisu poslate</span><span>Klijent i dalje vidi verziju od ${planSentDate(cur)}</span>`:`${planTag(cur)}<span>${nocid?'Klijent nije pronađen u bazi klijenata, pa plan nije vezan za njegov nalog.':'Klijent vidi plan u delu Ishrana, a u dnevniku su mu novi makrosi.'}</span>`}</div>`; }
function planRowHtml(p){ const P=(p.dr&&p.dr.params)||p.params||{}, n=((p.dr&&p.dr.days)||p.days||[]).length; return `<div class="pl-nm"><b>${esc(p.clientName)}</b><small>${P.kcal||''} kcal, ${n} ${n===1?'dan':'dana'}</small></div>${planTag(p)}<span class="tx-mw"><button type="button" class="ghost small pl-dots" data-ishm="1" aria-label="Još radnji">⋯</button><div class="tx-menu" hidden><button type="button" data-a="corr">Korekcija</button><button type="button" data-a="copy">Kopiraj kao novi</button><button type="button" data-a="other">Za drugog klijenta</button><button type="button" data-a="del" style="color:var(--red)">Obriši plan</button></div></span>`; }
function renderIshrana(){
  ishLoad();
  if(['novi','sabloni','brzi'].includes(sub.ishrana)){ const dl=$('ishClientList'); if(dl.dataset.n!=pclients.length){ dl.dataset.n=pclients.length; dl.innerHTML=[...pclients].sort((a,b)=>a.name.localeCompare(b.name)).map(c=>`<option value="${esc(c.name)}">`).join(''); }
    const ts=$('ishTrainer'); if(ts.dataset.n!==pg.trainers.join()){ const v=ts.value||(typeof pgTrainerDefault==='function'?pgTrainerDefault():''); fillSelect(ts,pg.trainers,pg.trainers.includes(v)?v:pg.trainers[0]); ts.dataset.n=pg.trainers.join(); }
    if(!$('ishDiet').options.length) fillSelect($('ishDiet'),[...DIETS,['mix','Kombinovano po danima']],'mrsno');
    if(!$('ishSlots').innerHTML) ishSetSlots(ishSlotSel);
    if(QRESP&&$('ishQ').options.length<=1) ishFillQ();
    ishRenderPrev();
  }
  if(sub.ishrana==='planovi'){ const q=normS($('ishPlanSearch').value); const l=$('ishPlanList'); const rows=[...mealplans].filter(p=>!q||normS(p.clientName).includes(q)).sort((a,b)=>((planSt(a)==='p')-(planSt(b)==='p'))||((b.updatedAt||b.created||0)-(a.updatedAt||a.created||0))).slice(0,150);
    l.innerHTML=rows.length?'':'<div class="empty">Još nema sačuvanih planova</div>';
    rows.forEach(p=>{ const d=document.createElement('div'); d.className='pl-it'; d.innerHTML=planRowHtml(p); d.onclick=e=>{ if(e.target.closest('[data-ishm]')) return; const a=e.target.dataset.a; if(a==='pdf') ishPdf(p); else if(a==='del') ishDeletePlan(p); else if(a==='other') ishCopyForClient(p); else if(a==='corr'){ ishOpenPlan(p); draft._corrOpen=true; renderDraft(); setTimeout(()=>$('ishCorrBox')?.scrollIntoView({behavior:'smooth'}),120); } else if(a==='copy'){ ishOpenPlan(p); draft.id=null; draft.created=Date.now(); renderDraft(); } else ishOpenPlan(p); }; l.appendChild(d); }); }
  if(sub.ishrana==='namirnice') renderFoodsTab();
  if(sub.ishrana==='recepti') renderRecTab();
}
function renderFoodsTab(){ const cs=$('ishFoodCat'); if(!cs.options.length) fillSelect(cs,[['','Sve kategorije'],['__gen','Samo u generatoru'],...CATS.map(c=>[c,c])],'');
  const q=normS($('ishFoodSearch').value), c=cs.value; const all=Object.values(FMAP).filter(x=>(!q||normS(x.n).includes(q))&&(!c||(c==='__gen'?x.cr:x.cat===c))).sort((a,b)=>(b.cr||0)-(a.cr||0)||a.n.localeCompare(b.n));
  const rows=all.slice(0,ishFoodPage*100);
  $('ishFoodTable').innerHTML=`<tr><th>Namirnica</th><th>Kat.</th><th>kcal</th><th>P</th><th>UH</th><th>M</th><th>Kom / pak.</th><th>Gen.</th></tr>`+rows.map(x=>`<tr data-id="${esc(x.id)}" style="cursor:pointer${x.use?'':';opacity:.45'}"><td>${esc(x.n)}${x.gn?` <span style="color:var(--mut2)">→ ${esc(x.gn)}</span>`:''}</td><td>${esc(x.cat)}</td><td>${r0(x.k)}</td><td>${x.p}</td><td>${x.c}</td><td>${x.f}</td><td>${x.po?'po kom':x.pc?x.pc+' g':x.pk?x.pk.s.join('/')+' '+esc(x.pk.n)+(x.pk.h?' ½':''):''}</td><td>${x.cr?'✓':''}</td></tr>`).join('');
  $('ishFoodMore').innerHTML=all.length>rows.length?`<button class="ghost small" id="ishFoodMoreB">Još (${all.length-rows.length})</button>`:`<span class="hint">${all.length} namirnica</span>`; if($('ishFoodMoreB')) $('ishFoodMoreB').onclick=()=>{ ishFoodPage++; renderFoodsTab(); }; }
function openFood(id,pre){ const x=id?fd(id):null; const d=x?{...x,use:x.use?'1':'0',cr:x.cr?'1':'0',pkt:x.pk?`${x.pk.s.join('/')} ${x.pk.n}${x.pk.g?' g':''}${x.pk.h?' ½':''}`:''}:{cat:'ostalo',use:'1',cr:'1',...(pre||{})};
  openForm({ title:x?'Izmeni namirnicu':'Nova namirnica', data:d, fields:[
    {key:'n',label:'Naziv'},{key:'gn',label:'Naziv u planu (bez brenda, ako se razlikuje)'},{key:'cat',label:'Kategorija',type:'select',options:CATS},
    {key:'k',label:'kcal / 100 g',type:'number',half:1},{key:'p',label:'Proteini / 100 g',type:'number',half:1},{key:'c',label:'UH / 100 g (bez vlakana)',type:'number',half:1},{key:'f',label:'Masti / 100 g',type:'number',half:1},
    {key:'pc',label:'Grama po komadu (ako se daje u komadima)',type:'number',hint:'npr. jaje 50. Ostavi prazno za grame.'},
    {key:'pkt',label:'Pakovanje (opciono)',placeholder:'npr. 120 konzerva ½   ili   40/65/80 tortilja',hint:'Veličine u gramima, naziv, i ½ ako sme pola. Npr. 120 konzerva ½. Za hleb i galete koje se pišu u gramima ali idu po kriški/komadu dodaj „g”: 25/30 kriška g'},
    {key:'use',label:'Aktivna',type:'select',options:[['1','Da'],['0','Ne']],half:1},{key:'cr',label:'U generatoru',type:'select',options:[['1','Da'],['0','Ne']],half:1}],
    validate:v=>!v.n?'Upiši naziv':(!v.k&&!v.p&&!v.c&&!v.f)?'Upiši vrednosti':null,
    onSave:async v=>{ const data={n:v.n,gn:v.gn||'',cat:v.cat,k:+v.k,p:+v.p,c:+v.c,f:+v.f,use:v.use==='1'?1:0,cr:v.cr==='1'?1:0,src:x?.src||'tim',updatedAt:Date.now()}; if(+v.pc>0) data.pc=+v.pc; else if(x&&x.pc) data.pc=x.pc;
      const pm=String(v.pkt||'').match(/^\s*([\d\/.,\s]+)\s*([^½]*?)\s*(½)?\s*$/); if(pm&&pm[1].trim()){ const gOnly=/\sg$/.test((pm[2]||'').trim()); const nmm=(pm[2]||'pakovanje').trim().replace(/\s+g$/,'')||'pakovanje'; data.pk={s:pm[1].split('/').map(z=>+z.replace(',','.')).filter(z=>z>0),n:nmm,h:pm[3]?1:0,m:gOnly?5:2,...(gOnly?{g:1,x:1}:{})}; } else data.pk=null;
      const fid=id||('n'+Date.now().toString(36)); if(db) await db.doc('foodsx/'+fid).set(data); else { foodsx=foodsx.filter(z=>z.id!==fid).concat([{id:fid,...data}]); rebuildFoods(); } toast('Sačuvano'); renderAll(); },
    onDelete:x&&String(id).startsWith('n')?async()=>{ if(db) await db.doc('foodsx/'+id).delete(); }:null }); }
async function foodFromPhoto(file){ sampleFn=sampleFn||await claude.use('sample'); if(!sampleFn){ toast('Claude nije dostupan'); return; }
  toast('Čitam deklaraciju...');
  try{ const r=await sampleFn.json('Ovo je slika deklaracije (nutritivne tabele) prehrambenog proizvoda. Pročitaj vrednosti NA 100 g (ili 100 ml). Ugljeni hidrati: uzmi ukupne ugljene hidrate sa deklaracije (EU deklaracije već ne uključuju vlakna). Naziv napiši generički na srpskom, BEZ brenda (npr. "Proteinski puding čokolada"). Kategorija je jedna od: '+CATS.join(', ')+'. Odgovori samo JSON: {"n":"...","cat":"...","k":0,"p":0,"c":0,"f":0}',{images:[file],modelTier:'default',cache:false});
    openFood(null,{n:r.n||'',cat:CATS.includes(r.cat)?r.cat:'ostalo',k:+r.k||0,p:+r.p||0,c:+r.c||0,f:+r.f||0}); }catch(e){ toast(e?.code==='images_unavailable'?'Slike nisu dostupne u ovom prikazu':sampleErr(e)); } }
function renderRecTab(){ const ts=$('ishRecTag'); if(!ts.options.length) fillSelect(ts,[['','Sve grupe'],['__chk','Za proveru makrosa']].concat(REC_G),'');
  const q=normS($('ishRecSearch').value), t=ts.value; const all=[...recipesx.map(r=>({...r,own:1})),...RECIPES].filter(r=>!r.hidden&&(!q||normS(r.t+' '+r.i).includes(q))&&(!t||(t==='__chk'?(r.xn||[]).length>0:recGroups(r).includes(t))));
  const l=$('ishRecList'); l.innerHTML=all.length?'':'<div class="empty">Nema recepata</div>';
  all.slice(0,200).forEach(r=>{ const d=document.createElement('div'); d.className='row'; d.style.cursor=r.own?'pointer':'default'; d.innerHTML=`<div class="nm">${esc(r.t)}${r.own?' <span class="st blue">tim</span>':''}</div><div class="amt"><small>${(r.m||'').split('').map(x=>({d:'doručak',r:'ručak',v:'večera',u:'užina'}[x])).filter(Boolean).join(', ')}</small></div><div class="meta">${esc(r.i)}${r.p?'<br><span style="color:var(--mut2)">'+esc(r.p)+'</span>':''}<br>${recGroups(r).map(g=>`<span class="st gray" style="margin:4px 4px 0 0">${esc(REC_GL[g])}</span>`).join('')}${(r.x||[]).length?(()=>{ const m=sumMac(r.x.map(itemMac)); return `<br><b style="color:var(--tx)">1 porcija${r.por?' (od '+r.por+')':''}: ${Math.round(m.k)} kcal · P ${Math.round(m.p)} · UH ${Math.round(m.c)} · M ${Math.round(m.f)}</b><br><span style="color:var(--mut2)">Iz baze: ${esc(r.x.map(it=>dispName(fd(it.id))+' '+qtyText(it)).join(', '))}</span>`; })():r.mk&&r.mk.k?`<br><b style="color:var(--tx)">1 porcija: ${r.mk.k} kcal · P ${r.mk.p} · UH ${r.mk.c} · M ${r.mk.f}</b> <span style="color:var(--mut2)">(upisano ručno)</span>`:'<br><b style="color:var(--amber)">Makrosi nisu upisani, otvori recept i dopuni ih.</b>'}${(r.xn||[]).map(n=>`<br><span style="color:var(--amber)">Proveri: ${esc(n)}</span>`).join('')}</div>`; if(r.own) d.onclick=()=>openRecipe(r.id); l.appendChild(d); }); }
function openRecipe(id){ const r=id?recipesx.find(x=>x.id===id):null;
  openForm({ title:r?'Izmeni recept':'Novi recept', data:r?{...r,g:(r.g||[]).join(', '),mk_k:r.mk?r.mk.k:'',mk_p:r.mk?r.mk.p:'',mk_c:r.mk?r.mk.c:'',mk_f:r.mk?r.mk.f:''}:{m:'r'}, fields:[{key:'t',label:'Naziv'},{key:'m',label:'Obroci (slova: d doručak, r ručak, v večera, u užina)',placeholder:'npr. rv'},{key:'g',label:'Oznake (zarezom)',placeholder:'mrsno, zimsko, riba, posno, tradicionalno'},{key:'i',label:'Sastojci za 1 porciju',type:'textarea'},{key:'p',label:'Priprema',type:'textarea'},{key:'mk_k',label:'Kalorije za 1 porciju (kcal)',type:'number'},{key:'mk_p',label:'Proteini (g)',type:'number'},{key:'mk_c',label:'Ugljeni hidrati (g)',type:'number'},{key:'mk_f',label:'Masti (g)',type:'number'}],
    validate:v=>!v.t||!v.i?'Upiši naziv i sastojke':(!(+v.mk_k>0)?'Upiši kalorije i makrose za jednu porciju, da klijent može da doda recept u dnevnik':null),
    onSave:async v=>{ const num=x=>Math.round((+String(x||0).replace(',','.')||0)*10)/10; const data={t:v.t,m:v.m.replace(/[^druv]/g,''),g:splitList(v.g),i:v.i,p:v.p,mk:{k:Math.round(num(v.mk_k)),p:num(v.mk_p),c:num(v.mk_c),f:num(v.mk_f)},updatedAt:Date.now()}; await saveDoc('recipes',id,data,recipesx); toast('Recept sačuvan'); renderAll(); },
    onDelete:r?async()=>{ await delDoc('recipes',id,recipesx); }:null }); }

// ---- PDF ----
let h2pLoading=null;
function loadH2P(){ if(window.html2pdf) return Promise.resolve(); if(h2pLoading) return h2pLoading; h2pLoading=new Promise((res,rej)=>{ const s=document.createElement('script'); s.src='https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js'; s.onload=res; s.onerror=()=>{ h2pLoading=null; rej(new Error('PDF biblioteka nije učitana')); }; document.head.appendChild(s); }); return h2pLoading; }
const PDF_CSS=`
.pdf{width:794px;background:#fff;color:#1c2430;font-family:Inter,Arial,sans-serif;--a:#2563eb;--dark:#0f1b2d;--muted:#6b7686;--line:#e3e7ee;--soft:#f4f6f9;--p:#2563eb;--uh:#e0a52c;--m:#d9534f}
.pdf *{box-sizing:border-box}
.pdf .page{padding:42px 46px 30px;position:relative}
.pdf .newpage{page-break-before:always}
.pdf .ptop{display:flex;justify-content:space-between;align-items:center;font-size:10px;letter-spacing:.14em;text-transform:uppercase;color:var(--muted);font-weight:700;border-bottom:2px solid var(--a);padding-bottom:8px;margin-bottom:22px}
.pdf .brand{display:flex;align-items:center;gap:8px;color:var(--dark)}
.pdf .dot{width:10px;height:10px;border-radius:50%;background:var(--a);display:inline-block}
.pdf .cover{background:var(--dark);color:#fff;border-radius:18px;padding:46px 38px 38px;margin-top:6px}
.pdf .cover .kick{font-size:11px;letter-spacing:.2em;text-transform:uppercase;color:#9fb3d1;font-weight:700}
.pdf .cover h1{font-size:44px;line-height:1.05;margin:14px 0 8px;font-weight:900;letter-spacing:-.02em}
.pdf .cover h1 span{color:#6aa0ff}
.pdf .cover .who{font-size:15px;color:#cbd5e3;margin-top:6px}
.pdf .targets{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-top:26px}
.pdf .tg{border:1px solid var(--line);border-radius:14px;padding:14px 14px 12px;background:#fff}
.pdf .tg .k{font-size:10px;letter-spacing:.12em;text-transform:uppercase;color:var(--muted);font-weight:700}
.pdf .tg .v{font-size:26px;font-weight:900;color:var(--dark);margin-top:4px}
.pdf .tg .v small{font-size:13px;color:var(--muted);font-weight:700;margin-left:2px}
.pdf .tg.g{background:var(--a);border-color:var(--a)}.pdf .tg.g .k{color:#dbe6ff}.pdf .tg.g .v,.pdf .tg.g .v small{color:#fff}
.pdf h2{font-size:13px;letter-spacing:.16em;text-transform:uppercase;color:var(--dark);margin:30px 0 12px;font-weight:800;display:flex;align-items:center;gap:10px}
.pdf h2:after{content:"";flex:1;height:2px;background:var(--a);opacity:.35}
.pdf .rules{list-style:none;padding:0;margin:0;font-size:13px;line-height:1.55}
.pdf .rules li{position:relative;padding-left:20px;margin:7px 0}
.pdf .rules li:before{content:"";position:absolute;left:2px;top:7px;width:8px;height:8px;border-radius:50%;background:var(--a)}
.pdf .cover-foot{margin-top:34px;font-size:11px;color:var(--muted);border-top:1px solid var(--line);padding-top:12px;display:flex;justify-content:space-between}
.pdf .ov{display:grid;grid-template-columns:repeat(2,1fr);gap:10px}
.pdf .ov-card{border:1px solid var(--line);border-radius:14px;padding:12px 14px;background:var(--soft)}
.pdf .ov-n{font-size:11px;font-weight:900;letter-spacing:.14em;color:var(--a);text-transform:uppercase}
.pdf .ov-card div.m{font-size:12px;margin-top:5px;line-height:1.35}
.pdf .ov-card div.m b{color:var(--muted);font-weight:700;font-size:10px;text-transform:uppercase;letter-spacing:.06em;margin-right:4px}
.pdf table.sum{width:100%;border-collapse:collapse;font-size:12.5px;margin-top:6px;border-radius:12px;overflow:hidden}
.pdf table.sum th{background:var(--dark);color:#fff;font-size:10px;letter-spacing:.1em;text-transform:uppercase;padding:9px 10px;text-align:right}
.pdf table.sum td{padding:8px 10px;border-bottom:1px solid var(--line);text-align:right;font-variant-numeric:tabular-nums}
.pdf table.sum th:first-child,.pdf table.sum td:first-child{text-align:left}
.pdf table.sum tr.tgt td{font-weight:800;background:#eaf1ff;color:var(--a)}
.pdf .day-head{display:flex;gap:14px;align-items:stretch;margin-bottom:16px}
.pdf .day-num{background:var(--dark);color:#fff;border-radius:14px;padding:12px 18px;display:flex;flex-direction:column;justify-content:center;min-width:96px}
.pdf .day-num small{font-size:10px;letter-spacing:.18em;color:#9fb3d1;font-weight:800}
.pdf .day-num b{font-size:34px;font-weight:900;line-height:1}
.pdf .day-stats{flex:1;border:1px solid var(--line);border-radius:14px;padding:10px 14px;display:grid;grid-template-columns:110px 1fr;gap:4px 16px;align-items:center}
.pdf .kc{grid-row:1/4;font-size:28px;font-weight:900;color:var(--dark);line-height:1}
.pdf .kc small{display:block;font-size:10px;letter-spacing:.12em;color:var(--muted);font-weight:800;margin-top:4px}
.pdf .mbar{display:grid;grid-template-columns:30px 1fr 62px;gap:8px;align-items:center;font-size:11px;font-weight:700}
.pdf .mbar .tr{height:7px;background:var(--soft);border-radius:5px;overflow:hidden}
.pdf .mbar .tr i{display:block;height:100%;border-radius:5px}
.pdf .mbar span:last-child{text-align:right;font-variant-numeric:tabular-nums}
.pdf .meal{border:1px solid var(--line);border-radius:14px;padding:12px 16px 14px;margin-top:10px;border-left:4px solid var(--a)}
.pdf .meal-top{display:flex;justify-content:space-between;align-items:baseline;gap:10px}
.pdf .meal-tag{font-size:10px;font-weight:900;letter-spacing:.16em;color:var(--a);text-transform:uppercase}
.pdf .meal-mac{font-size:10.5px;color:var(--muted);font-weight:600}
.pdf .meal h3{margin:3px 0 8px;font-size:16px;color:var(--dark)}
.pdf .meal-body{display:grid;grid-template-columns:1fr 1fr;gap:16px}
.pdf .meal-body table{width:100%;border-collapse:collapse;font-size:12.5px}
.pdf .meal-body td{padding:4px 0;border-bottom:1px dashed var(--line)}
.pdf .meal-body td.q{text-align:right;font-weight:800;white-space:nowrap;padding-left:10px;color:var(--dark)}
.pdf .prep{font-size:12px;line-height:1.5;color:#3a4453;background:var(--soft);border-radius:10px;padding:8px 10px}
.pdf .prep b{display:block;font-size:9.5px;letter-spacing:.14em;text-transform:uppercase;color:var(--muted);margin-bottom:3px}
.pdf .foot{margin-top:16px;font-size:10px;color:var(--muted);text-align:center;letter-spacing:.06em}`;
function pdfHtml(p){ const P=p.params||{}, name=p.clientName||''; const tg=tgOf(P); const date=dmy(toStr(new Date(p.created||Date.now())));
  const top=`<div class="ptop"><div class="brand"><span class="dot"></span>Body Transform Fitness</div><div>${esc(name)}</div></div>`;
  const foot=`<div class="foot">Body Transform Fitness · Plan ishrane · ${esc(name)}</div>`;
  const cover=`<div class="page">${top}<div class="cover"><div class="kick">Personalni plan ishrane</div><h1>Plan ishrane<br><span>${esc(name)}</span></h1><div class="who">${p.days.length} ${p.days.length===1?'dan':'dana'} · ${esc(dietSummary(P,(p.days||[]).length))} · ${date}</div></div>
    <div class="targets"><div class="tg g"><div class="k">Kalorije</div><div class="v">${tg.k}<small>kcal</small></div></div><div class="tg"><div class="k">Proteini</div><div class="v">${tg.p}<small>g</small></div></div><div class="tg"><div class="k">Ugljeni hidrati</div><div class="v">${tg.c}<small>g</small></div></div><div class="tg"><div class="k">Masti</div><div class="v">${tg.f}<small>g</small></div></div></div>
    <h2>Pravila plana</h2><ul class="rules"><li>Sve gramaže su za <b>sirove, nekuvane</b> namirnice (meso, pirinač, testenina, ovsene, krompir, suve mahunarke). Meri pre kuvanja. Izuzetak su namirnice gde u nazivu piše „kuvan”, npr. pasulj iz konzerve.</li><li>Jaja se računaju u komadima (srednje jaje, oko 50 g).</li><li>Začini, so, biber, limun, sirće, beli luk, soja sos, senf, kafa i čaj bez šećera su slobodni.</li><li>Pij najmanje 2 litra vode dnevno.</li><li>Dane možeš da menjaš redosledom kako ti odgovara, ali obroke unutar dana ne mešaj između dana.</li><li>Ako neka namirnica ne može da se nabavi, javi treneru za zamenu.</li></ul>
    <div class="cover-foot"><span>Body Transform Fitness · Plan ishrane</span><span>${date}</span></div></div>`;
  const ov=`<div class="page newpage">${top}<h2 style="margin-top:0">Pregled po danima</h2><div class="ov">${p.days.map((d,i)=>`<div class="ov-card"><div class="ov-n">Dan ${i+1}${P.diet==='mix'?' · '+esc(DIET_L[dietOfDay(P,i)].replace(' (bez mesa i ribe)','')):''}</div>${d.meals.map(m=>`<div class="m"><b>${SLOT_L[m.slot]||''}</b>${esc(m.title)}</div>`).join('')}</div>`).join('')}</div>
    <h2>Makrosi po danima</h2><table class="sum"><tr><th>Dan</th><th>kcal</th><th>Proteini</th><th>UH</th><th>Masti</th></tr>${p.days.map((d,i)=>{ const t=dayMac(d); return `<tr><td>Dan ${i+1}</td><td>${r0(t.k)}</td><td>${r0(t.p)} g</td><td>${r0(t.c)} g</td><td>${r0(t.f)} g</td></tr>`; }).join('')}<tr class="tgt"><td>Cilj</td><td>${tg.k}</td><td>${tg.p} g</td><td>${tg.c} g</td><td>${tg.f} g</td></tr></table>${foot}</div>`;
  const days=p.days.map((d,i)=>{ const t=dayMac(d); const bar=(l,v,max,col)=>`<div class="mbar"><span>${l}</span><div class="tr"><i style="width:${Math.min(100,v/Math.max(1,max)*100)}%;background:${col}"></i></div><span>${r0(v)} g</span></div>`;
    return `<div class="page newpage">${top}<div class="day-head"><div class="day-num"><small>DAN</small><b>${i+1}</b>${P.diet==='mix'?`<small style="margin-top:8px;letter-spacing:.06em">${esc(DIET_L[dietOfDay(P,i)].replace(' (bez mesa i ribe)','').toUpperCase())}</small>`:''}</div><div class="day-stats"><div class="kc">${r0(t.k)}<small>KCAL</small></div>${bar('P',t.p,tg.p,'var(--p)')}${bar('UH',t.c,tg.c,'var(--uh)')}${bar('M',t.f,tg.f,'var(--m)')}</div></div>
      ${d.meals.map(m=>{ const mm=mealMac(m); return `<div class="meal"><div class="meal-top"><span class="meal-tag">${SLOT_L[m.slot]||''}</span><span class="meal-mac">${r0(mm.k)} kcal · P ${r0(mm.p)} g · UH ${r0(mm.c)} g · M ${r0(mm.f)} g</span></div><h3>${esc(m.title)}</h3><div class="meal-body"><table>${m.items.map(it=>`<tr><td>${esc(dispName(fd(it.id)))}</td><td class="q">${qtyText(it)}</td></tr>`).join('')}</table><div class="prep"><b>Priprema</b>${esc(m.prep||'')}</div>${(()=>{ const fi=famInfo(P,p.days,d,m); return fi?`<div class="prep" style="margin-top:8px"><b>Porodični ručak, tvoj deo</b>${esc(fi.txt)}</div>`:''; })()}</div></div>`; }).join('')}${foot}</div>`; }).join('');
  const anemPg=P.anem?`<div class="page newpage">${top}<h2 style="margin-top:0">Napomene zbog gvožđa (anemija)</h2><ul class="rules"><li><b>Kafa i čaj:</b> pij ih najmanje 1 sat pre ili 2 sata posle doručka, ručka i večere, nikako uz obrok. Isto važi za crni i zeleni čaj, nes kafu, kakao i toplu čokoladu. Uz obrok pij vodu ili vodu sa limunom.</li><li><b>Vitamin C uz obrok:</b> povrće i voće iz plana ne preskači, jer pomažu da se gvožđe iskoristi. Preko mesa i salate slobodno cedi limun. Možeš da dodaš i vitamin C u tableti, 500 mg uz ručak ili večeru.</li><li><b>Mlečni proizvodi:</b> jogurt, skyr, mleko i sir jedi u obrocima gde su navedeni u planu. Ne dodaji ih uz obrok sa crvenim mesom, džigericom ili mahunarkama.</li><li><b>Suplementi kalcijuma, magnezijuma i cinka:</b> ako ih piješ, uzimaj ih u drugo doba dana, ne uz glavne obroke i ne zajedno sa gvožđem.</li><li><b>Gvožđe u tabletama:</b> pij ga samo ako ti ga je prepisao lekar, onako kako je rekao. Najčešće se uzima na prazan stomak ili uz vitamin C, bez kafe, čaja i mlečnog dva sata pre i posle.</li><li><b>Meso i džigerica:</b> ne zamenjuj crveno meso piletinom na svoju ruku, jer je ono glavni izvor gvožđa u planu. Ako ti džigerica ne prija, javi treneru za zamenu.</li><li><b>Mahunarke:</b> suvi pasulj, sočivo i leblebiju potopi preko noći i prospi tu vodu pre kuvanja, tako se gvožđe bolje iskoristi.</li><li><b>Alkohol i crno vino uz obrok</b> izbegavaj, vino koči apsorpciju isto kao čaj.</li><li><b>Kontrola:</b> krvnu sliku i feritin ponovi za 8 do 12 nedelja, po dogovoru sa lekarom. Javi treneru rezultate.</li><li><b>Javi se lekaru</b> ako imaš obilne cikluse, jak umor, vrtoglavicu ili lupanje srca. Ishrana pomaže, ali ne zamenjuje terapiju.</li></ul>${foot}</div>`:'';
  return `<style>${PDF_CSS}</style><div class="pdf">${cover}${anemPg}${ov}${days}</div>`; }
async function ishPdf(p){ if(!p||!p.days?.length){ toast('Plan je prazan'); return; } slotCtx(p); Object.entries(p.foods||{}).forEach(([id,f])=>{ if(!FMAP[id]) FMAP[id]={id,...f,use:0}; });
  if(!downloads){ toast('Preuzimanje nije dostupno u ovom prikazu'); return; }
  toast('Pravim PDF...');
  const host=document.createElement('div'); host.style.cssText='position:fixed;left:0;top:0;width:794px;z-index:-5;pointer-events:none'; host.innerHTML=pdfHtml(p); document.body.appendChild(host);
  try{ await loadH2P(); try{ await document.fonts.ready; }catch(e){}
    const blob=await window.html2pdf().set({margin:0,image:{type:'jpeg',quality:0.95},html2canvas:{scale:2,useCORS:true,backgroundColor:'#ffffff',windowWidth:794,scrollX:0,scrollY:0,x:0,y:0},jsPDF:{unit:'px',format:[794,1123],orientation:'portrait',hotfixes:['px_scaling']},pagebreak:{mode:['css'],before:'.newpage',avoid:['.meal','.ov-card','tr','.day-head']}}).from(host.querySelector('.pdf')).outputPdf('blob');
    const fn=`Plan ishrane - ${String(p.clientName||'klijent').replace(/[\\/:*?"<>|]/g,'')}.pdf`;
    await downloads.save({filename:fn,data:blob}); toast('PDF spreman ✅');
  }catch(e){ if(e?.code!=='declined') toast('PDF: '+(e?.message||e?.code||'greška')); console.error(e); }
  host.remove(); }

function initIshrana(){
  ['ishK','ishP','ishC','ishF'].forEach(id=>{ $(id).addEventListener('focus',()=>$(id).select()); $(id).addEventListener('input',ishMacHint); $(id).addEventListener('change',()=>{ ishAutoFill(id); ishMacHint(); }); });
  $('ishSplit').addEventListener('click',e=>{ const c=e.target.closest('[data-split]'); if(!c) return; const [uh,m]=c.dataset.split.split(':'); $('ishC').value=uh; $('ishF').value=m; ishMacHint(); });
  ['tdSex','tdAge','tdH','tdW','tdAct','tdGoal','tdPkg','tdFpct'].forEach(id=>$(id).addEventListener('input',tdShow));
  $('tdApply').onclick=()=>{ const r=tdCalc(); if(!r){ toast('Popuni pol, godine, visinu i težinu'); return; } $('ishK').value=r.kcal; $('ishP').value=r.p; $('ishC').value=r.c; $('ishF').value=r.f; ishMacHint(); toast('Makrosi popunjeni, možeš da ih menjaš'); };
  $('ishSlots').addEventListener('click',e=>{ const c=e.target.closest('[data-sl]'); if(!c) return; ishSlotStep(c.dataset.sl); });
  $('ishClient').addEventListener('change',()=>{ $('ishQSearch').value=''; ['ishHashi','ishGluten','ishAnem','ishIR'].forEach(i=>{ if($(i)) delete $(i).dataset.man; }); $('ishHashi').value='0'; $('ishAnem').value='0'; if($('ishIR')) $('ishIR').value='0'; $('ishGluten').value='norm'; if($('ishBf')) $('ishBf').value=''; { const g=guessSex($('ishClient').value); ishSetSex(g,g?'(po imenu, proveri)':''); } $('tdW').value=''; $('ishKg').value=''; $('tdH').value=''; $('tdAge').value=''; ishFillQ(''); const q=curQ(); if(q) ishApplyQ(q); ishSmLoad(); { const uk=ishUpitK(); if(uk) ishApplyUpit(uk); } ishSrc(); ishDetectHashi(); });
  $('ishClient').addEventListener('input',()=>{ try{ tplAppendBtn(); }catch(e){} });
  $('ishNote').addEventListener('input',ishSmInfo); { let _mh; $('ishNote').addEventListener('input',()=>{ clearTimeout(_mh); _mh=setTimeout(()=>{ try{ mixSum(); }catch(e){} },500); }); const na=$('ishNoAi'); if(na) na.addEventListener('change',()=>{ try{ mixSum(); }catch(e){} }); } $('ishNote').addEventListener('change',ishDetectHashi);
  $('ishKg').addEventListener('input',()=>{ $('tdW').value=$('ishKg').value; try{ tdShow(); }catch(e){} ishMacHint(); }); $('tdW').addEventListener('input',()=>{ $('ishKg').value=$('tdW').value; ishMacHint(); });
  $('ishSex').addEventListener('change',()=>{ ishSetSex($('ishSex').value,''); try{ tdShow(); }catch(e){} }); $('tdSex').addEventListener('change',()=>ishSetSex($('tdSex').value,''));
  $('ishZdr').addEventListener('click',e=>{ const c=e.target.closest('[data-zdr]'); if(!c) return; const el=$(c.dataset.zdr); el.value=el.value==='1'?'0':'1'; el.dataset.man='1'; el.dispatchEvent(new Event('change')); zdrRender(); try{ irMacHint(); }catch(e){} }); zdrRender(); $('ishKg').addEventListener('input',()=>{ try{ irMacHint(); }catch(e){} });
  $('ishHashi').addEventListener('change',()=>{ $('ishHashi').dataset.man='1'; if($('ishHashi').value==='1'&&$('ishGluten').value==='norm'&&$('ishGluten').dataset.man!=='1') $('ishGluten').value='manje'; ishHashiHint(); }); $('ishGluten').addEventListener('change',()=>{ $('ishGluten').dataset.man='1'; }); $('ishAnem').addEventListener('change',()=>{ $('ishAnem').dataset.man='1'; ishAnemHint(); }); $('ishSmSave').onclick=async()=>{ const nm=$('ishClient').value.trim(); if(!nm){ toast('Prvo upiši ime klijenta'); return; } try{ await ishSmSave(false,nm,$('ishNote').value.trim()); }catch(e){ toast('Greška: '+(e.message||'')); } };
  $('ishSmQ').onclick=()=>{ const q=curQ(); if(!q){ toast('Prvo izaberi upitnik'); return; } const add=[['obroci','Broj obroka'],['raspored','Raspored dana'],['ishrana','Kako sada jede']].filter(([k])=>q[k]&&String(q[k]).trim()).map(([k,l])=>`- ${l} (iz upitnika): ${String(q[k]).trim().replace(/\s+/g,' ')}`).join('\n'); if(!add){ toast('U upitniku nema opisa rasporeda ni ishrane'); return; } const ta=$('ishNote'); ta.value=(ta.value.trim()?ta.value.trim()+'\n':'')+add; ishSmInfo(); ta.focus(); toast('Prebačeno. Izmeni ili obriši šta ne odobravaš, pa sačuvaj'); };
  $('ishQ').addEventListener('change',()=>{ ishRenderQ(); ishApplyQ(curQ()); ishRenderPrev(); });
  $('ishSrc').addEventListener('click',e=>{ if(e.target.closest('[data-pp]')) $('ishPrevPlans').querySelector('[data-pp="0:copy"]')?.click(); });
  $('ishPrevPlans').addEventListener('click',e=>{ const a=e.target.closest('[data-pp]'); if(!a) return; const [i,act]=a.dataset.pp.split(':'); const p=ishPrevList[+i]; if(!p) return; ishOpenPlan(p); if(act==='copy'){ draft.id=null; draft.created=Date.now(); renderDraft(); toast('Kopija plana: promeni makrose ili dane pa klikni Doteraj sve dane'); } });
  let qT; $('ishQSearch').addEventListener('input',()=>{ clearTimeout(qT); qT=setTimeout(()=>{ ishFillQ(); const q=curQ(); if(q){ ishApplyQ(q); if(!$('ishClient').value.trim()) $('ishClient').value=(q.nm||'').split(',')[0].trim(); } },250); });
  $('ishDiet').addEventListener('change',ishRenderDayDiets); $('ishDays').addEventListener('input',ishRenderDayDiets); $('ishDayDiets').addEventListener('change',e=>{ const i=e.target.dataset.dd; if(i!=null) ishDayDietSel[+i]=e.target.value; });
  $('ishTplGo').onclick=()=>ishFromTpl(false).catch(e=>toast('Greška: '+errTxt(e))); $('ishTplAdd').onclick=()=>ishFromTpl(true).catch(e=>toast('Greška: '+errTxt(e)));
  $('ishGen').onclick=ishGenerate; $('ishStop').onclick=()=>ishCtl?.abort();
window.ask2=function(m){ const n=Date.now(); if(ask2.m===m&&n-(ask2.t||0)<8000){ ask2.m=''; const t0=document.getElementById('toast'); if(t0) t0.classList.remove('show'); return true; } ask2.m=m; ask2.t=n; const t=document.getElementById('toast'); if(t){ t.textContent=m+' Dodirni još jednom da potvrdiš.'; t.classList.add('show'); clearTimeout(ask2.h); ask2.h=setTimeout(()=>t.classList.remove('show'),7000); } return false; };
  $('ishReset').onclick=()=>{ if(draft&&draft.days&&draft.days.length&&!draft._saved&&!ask2(draft.id?'Zatvoriti ovaj plan? Izmene koje nisi sačuvao se gube.':'Plan nije sačuvan. Obrisati ga i krenuti iz početka?')) return; draft=null; ishStep=1; stHad=false; if($('ishMan')) $('ishMan').value=0; if($('ishFam')) $('ishFam').value=0; if($('ishBf')) $('ishBf').value=''; tplSel=[]; mixOpen=''; setTimeout(()=>{ try{ tplRender(); }catch(e){} },0); ishSmFor=''; ishSetSex('',''); ['ishQSearch','ishClient','ishK','ishP','ishC','ishF','ishNote'].forEach(id=>$(id).value=''); $('ishDays').value=5; ishSetSlots(['d','r','v']); ishFillQ(''); ishMacHint(); $('ishProg').textContent=''; renderDraft(); };
  $('ishDraft').addEventListener('click',ishDraftEvent); $('ishDraft').addEventListener('change',ishDraftEvent); $('ishDraft').addEventListener('input',ishDraftEvent);
  $('ishPlanSearch').addEventListener('input',()=>renderIshrana());
  $('ishFoodSearch').addEventListener('input',()=>{ ishFoodPage=1; renderFoodsTab(); }); $('ishFoodCat').addEventListener('change',()=>{ ishFoodPage=1; renderFoodsTab(); });
  $('ishFoodTable').addEventListener('click',e=>{ const tr=e.target.closest('tr[data-id]'); if(tr) openFood(tr.dataset.id); });
  $('ishFoodPhoto').onclick=()=>$('ishFoodFile').click(); $('ishFoodFile').onchange=e=>{ const f=e.target.files[0]; e.target.value=''; if(f) foodFromPhoto(f); };
  $('ishRecSearch').addEventListener('input',renderRecTab); $('ishRecTag').addEventListener('change',renderRecTab);
}
initIshrana();
window.__ish={slotSel:()=>ishSlotSel.join(','),dayIssues,fdx:id=>({...fd(id),fam:fam(fd(id))}),axIsFood,appDay,noteRest,appInfo,appPrep,likeStems,manDay,tplMerge,setTplx:v=>{ tplx=v; tplMerge(); },famPickFor,famForce,famFix,famRecs,famRule,famInfo,famDays,famSpread,cleanDays,recipeLines2:(d,f)=>{ ishFamNow=!!f; const r=recipeLines(d); ishFamNow=false; return r; },prepLim,recTmOf,fatSplit,foodLines,recipeLines,irRules,setBanP:v=>{ishBanP=v;},optimizeDay,dayMac,getDraft:()=>draft,dayIssues,FM:()=>FMAP,setDraft:d=>{draft=d;renderDraft();},pdfHtml,ishLoad};
// ================= veza sa novim panelom =================
const _saveDoc=saveDoc, _delDoc=delDoc;
// (lokalni režim bez baze: posle upisa osveži i prikaz ishrane)
function uniOpen(){ return !!(draft&&draft.days&&draft.days.length&&normS(draft.clientName)===normS($('ishClient').value.trim())); }
let ishStep=1, stHad=false, stT=0;
function stGo(n){ ishStep=n; stSync(); window.scrollTo(0,0); }
function stSoon(){ clearTimeout(stT); stT=setTimeout(stSync,60); }
function stSync(){ const v=$('is-novi'); if(!v||!$('stName')) return; try{ const has=!!(draft&&draft.days&&draft.days.length), open=!!(has&&draft._open!=null&&draft.days[draft._open]); if(has&&!stHad){ ishStep=2; try{ $('stNoteBox').open=false; $('stSet').open=false; $('mixMore').open=false; }catch(e){} } stHad=has; const st=open?3:ishStep; v.dataset.step=st; try{ const pg=$('ishProg'); if(pg&&has&&!ishBusy&&pg.textContent){ const keep=pg.textContent.split('\n').filter(l=>/Greška|Fali još|⚠️|nije pročitan|nije dostupan|ostaje napomena/.test(l)); const t=keep.join('\n'); if(t!==pg.textContent) pg.textContent=t; } }catch(e){}
  const nm=$('ishClient').value.trim(), P=ishParams(), n=has?draft.days.length:0; $('stName').textContent=nm||'Novi plan ishrane';
  const mac=P.kcal?`${P.kcal} kcal, P ${P.p}, UH ${P.c}, M ${P.f}`:'Makrosi nisu upisani';
  $('stSub').textContent=st===1?(has?`Otvoren plan za „${draft.clientName}”, ${n} ${n===1?'dan':'dana'}`:'Klijent i makrosi'):mac;
  $('stBack').hidden=st!==2; try{ const mm=$('mixMore'), need=!!(mixFam()||mixMan()||tplSel.some(id=>tplKindOf(id)!=='std')||/Klijent je tražio/.test($('mixFamL').textContent)); if(mm&&need&&!stSync.mmAuto) mm.open=true; stSync.mmAuto=need; }catch(e){} [...$('stProg').children].forEach((e,i)=>{ e.className=i<st?'on':''; });
  $('stMixT').textContent=has?'Koliko dana da dodam':'Koliko dana da napravim'; $('stNext').textContent=has?'Dalje, plan i dani':'Dalje, sastav plana';
  const txt=id=>{ const e=$(id); return e&&e.selectedIndex>=0&&e.options[e.selectedIndex]?e.options[e.selectedIndex].text:''; };
  const bits=[txt('ishDiet'),P.sex==='m'?'muškarac':P.sex==='z'?'žena':'pol nije izabran',$('ishKg').value?$('ishKg').value+' kg':'',(()=>{ const nm=P.slots.filter(x=>MAIN_SLOTS.includes(x)).length, ns=P.slots.length-nm; return `${nm} ${nm<5?'glavna obroka':'glavnih obroka'}`+(ns?` i ${ns} ${ns===1?'užina':'užine'}`:''); })(),'whey '+(P.whey?'da':'ne'),P.bf==='slan'?'slan doručak':P.bf==='sladak'?'sladak doručak':'',P.gluten==='bez'?'bez glutena':P.gluten==='manje'?'manje glutena':'',P.budget==='eko'?'ekonomično':''].filter(Boolean);
  $('stSetSum').textContent=bits.join(', '); $('stSetSum').style.color=$('ishSex').value?'':'var(--red)';
  const ln=$('ishNote').value.split('\n').filter(l=>l.trim()).length; $('stNoteSum').textContent=ln?`Smernice trenera, ${ln} ${ln===1?'red':ln<5?'reda':'redova'}`:'Smernice trenera, prazno';
  }catch(e){ console.error(e); } }
function stInit(){ if(stInit.done||!$('stNext')) return; stInit.done=1;
  $('stNext').onclick=()=>{ const P=ishParams(); if(!$('ishClient').value.trim()){ toast('Upiši ime klijenta'); $('ishClient').focus(); return; } if(!P.kcal||!P.p||!P.c||!P.f){ toast('Upiši kcal i sve makrose'); return; } const nb=$('stNoteBox'); if(nb&&draft&&draft.days&&draft.days.length) nb.open=false; stGo(2); };
  $('stBack').onclick=()=>stGo(1);
  const fb=$('ishFormBox'); fb.addEventListener('input',stSoon); fb.addEventListener('change',stSoon); fb.addEventListener('click',stSoon);
  stSync(); }
function ishPrevNav(){ try{ return [...navStack].reverse().find(x=>x&&x.route&&x.route.v!=='ishrana')||null; }catch(e){ return null; } }
function uniBar(){ try{ stInit(); stSoon(); }catch(e){} try{ const tb=$('ishTopBack'); if(tb){ const p=ishPrevNav(); tb.style.display=p?'':'none'; tb.textContent=p&&p.selId?'← Nazad na klijenta':'← Nazad'; } }catch(e){} const s=sub.ishrana, plan=['novi','sabloni','brzi'].includes(s);
  document.querySelectorAll('#uniNav button').forEach(b=>b.classList.toggle('on',b.dataset.u===(plan?'plan':s)));
  document.querySelectorAll('#uniMode button').forEach(b=>b.classList.toggle('on',b.dataset.um===s));
  const open=uniOpen(), tot=mixTot();
  $('uniHint').textContent=open?`Dodaje se u otvoren plan za „${draft.clientName}”. Za potpuno nov plan dodirni „Očisti”.`:'';
  if(!ishBusy){ const g=$('ishGen'); g.textContent=!tot?'Napravi plan':open?`Dodaj ${tot} ${tot===1?'dan':'dana'}`:`Napravi plan, ${tot} ${tot===1?'dan':'dana'}`; g.style.opacity=tot?'':'.5'; g.style.display=open&&!tot?'none':''; } }
function mixReset(){ try{ if(!uniOpen()) return; ['ishDays','ishFam','ishMan'].forEach(id=>{ const e=$(id); if(e) e.value=0; }); try{ ishRenderDayDiets(); }catch(e){} mixSum(); uniBar(); }catch(e){} }
function errTxt(e){ try{ window.__lastErr=e; console.error(e); const f=String(e&&e.stack||'').split('\n').find(l=>/:\d+:\d+/.test(l))||''; const m=f.match(/:(\d+):(\d+)\)?\s*$/); const fn=(f.match(/at\s+(?:async\s+)?([A-Za-z_$][\w$.]*)\s*\(/)||[])[1]||''; return (e&&e.message||String(e))+(m?' [mesto '+(fn?fn+' ':'')+m[1]+':'+m[2]+']':''); }catch(x){ return String(e&&e.message||e); } }
async function mixGo(){ const n0=uniOpen()?draft.days.length:0; ishMiss=null; await mixGo0(); if(uniOpen()&&!ishBusy&&(draft.days.length>n0||ishMiss)){ mixReset(); ishMissApply(); } ishMiss=null; }
async function mixGo0(){ if(ishBusy) return; const ai=mixGen(), name=$('ishClient').value.trim(); if(!name){ toast('Prvo izaberi klijenta'); $('ishClient').focus(); return; }
  const man=mixMan();
  if(!ai&&!tplSel.length&&man) return uniOpen()?uniAddMan(man):ishManStart(man);
  if(!ai&&!tplSel.length){ toast('Dodaj bar jedan dan u sastav plana'); $('mixBox').scrollIntoView({behavior:'smooth',block:'center'}); return; }
  if(!tplSel.length){ await (uniOpen()?uniAddAi():ishGenerate()); if(man&&uniOpen()) uniAddMan(man); return; }
  if(ai){ if(!ishSlotSel.length){ toast('Izaberi obroke za Claude dane'); return; } try{ sampleFn=sampleFn||await claude.use('sample'); }catch(e){} }
  const slots=ishSlotSel.slice(), note=$('ishNote').value.trim(), was=uniOpen(), n0=was?draft.days.length:0;
  await ishFromTpl(was); if(!draft||normS(draft.clientName)!==normS(name)||draft.days.length<=n0) return;
  if(!was&&ai){ draft.params.slots=slots; draft.params.note=note; ishSmSave(true,name,note).catch(()=>{}); }
  tplSel=[]; mixOpen=''; tplRender();
  if(ai) await uniAddAi();
  if(man&&uniOpen()) uniAddMan(man); }
async function uniAddAi(){ if(ishBusy||!draft) return; const n=mixGen(); if(!n) return; { const fm=Math.min(mixFam(),n), P0=draft.params; if(fm){ const keep=Array.isArray(P0.famIdx)?P0.famIdx.filter(i=>i<draft.days.length):[], add=famSpread(fm,n,draft.days.length); const pk={}; keep.forEach(i=>{ if(P0.famPick&&P0.famPick[i]) pk[i]=P0.famPick[i]; }); const taken=draft.days.filter(x=>x.fam).map(x=>((x.meals.find(m=>isFamTitle(m.title))||{}).title||'')).filter(Boolean); Object.assign(pk,famPickFor(P0,add,taken,draft.clientName)); P0.famIdx=[...keep,...add]; P0.famPick=pk; P0.fam=P0.famIdx.length; } else P0.famIdx=Array.isArray(P0.famIdx)?P0.famIdx.filter(i=>i<draft.days.length):[]; } try{ sampleFn=sampleFn||await claude.use('sample'); }catch(e){}
  const dietSel=$('ishDiet').value, P=draft.params; ishBudgetNow=P.budget||'std'; ishGlutenNow=P.gluten||'norm'; ishBusy=true; ishCtl=new AbortController(); $('ishGen').disabled=true; $('ishStop').style.display='';
  const lines=[]; const log=t=>{ lines.push(t); $('ishProg').textContent=lines.slice(-4).join('\n'); }; let added=0;
  try{ await appPrep(P,log,ishCtl.signal); for(let i=0;i<n;i++){ const diet=dietSel==='mix'?(ishDayDietSel[i]||'mrsno'):(dietSel||'mrsno'); ensureMix(P,draft.days.length); P.dayDiets.push(diet); P.days=draft.days.length+1; log(`Pravim dan ${draft.days.length+1} (${DIET_L[diet]||diet})...${appOn(P)?'':' Claude razmišlja, obično oko minut.'}`);
      try{ const prev=draft.days.flatMap(x=>x.meals.map(m=>m.title)); const d=await ishGenDayR(P,draft.days.length+1,prev,ishCtl.signal,log); d.src=d.src||'Claude'; if(famDays(P).includes(draft.days.length)){ d.fam=1; famForce(d,P,draft.days.length); } draft.days.push(d); added++; renderDraft(); }catch(e){ P.dayDiets.pop(); P.days=draft.days.length; throw e; } }
    log(`Dodato ${added} ${added===1?'dan':'dana'} u plan. Pregledaj, izmeni šta treba i sačuvaj.`); }catch(e){ log(sampleErr(e)); if(e?.code!=='cancelled'){ if(dietSel==='mix') ishDayDietSel=ishDayDietSel.slice(added); ishMissSet(P,n-added); if(!draft.days.length||!added&&!ishMiss) ishMiss=null; } }
  ishBusy=false; $('ishGen').disabled=false; $('ishStop').style.display='none'; renderDraft(); }
{ const _rd=renderDraft; renderDraft=function(){ _rd.apply(this,arguments); try{ uniBar(); }catch(e){} }; }
$('ishGen').onclick=()=>mixGo().catch(e=>toast('Greška: '+errTxt(e)));
$('mixBox').addEventListener('click',e=>{ const td=e.target.closest('[data-tpldel]'); if(td){ e.preventDefault(); e.stopPropagation(); ishTplDel(td.dataset.tpldel); return; } const r=e.target.closest('[data-mxrm]'); if(r){ e.preventDefault(); tplSel=tplSel.filter(x=>x!==r.dataset.mxrm); tplRender(); return; } const b=e.target.closest('[data-mx]'); if(!b) return; const a=b.dataset.mx;
  if(a==='m+'||a==='m-'){ const i=$('ishMan'); i.value=Math.max(0,Math.min(7,mixMan()+(a==='m+'?1:-1))); try{ ishModeApply(); }catch(e){} mixSum(); return; }
  if(a==='f+'||a==='f-'){ const i=$('ishFam'); i.value=Math.max(0,Math.min(7,mixFam()+(a==='f+'?1:-1))); mixSum(); try{ ishRenderDayDiets(); }catch(e){} return; }
  if(a==='+'||a==='-'){ const i=$('ishDays'); i.value=Math.max(0,Math.min(14,mixAi()+(a==='+'?1:-1))); i.dispatchEvent(new Event('input',{bubbles:true})); return; }
  mixOpen=mixOpen===a?'':a; tplRender(); if(mixOpen) setTimeout(()=>$(a==='std'?'mixStd':'mixBrzi').scrollIntoView({behavior:'smooth',block:'nearest'}),50); });
$('mixBox').addEventListener('change',e=>{ const cb=e.target.closest('[data-tp]'); if(!cb) return; const id=cb.dataset.tp; if(cb.checked){ if(!tplSel.includes(id)) tplSel.push(id); } else tplSel=tplSel.filter(x=>x!==id); const y=window.scrollY; tplRender(); window.scrollTo(0,y); });
$('ishDays').addEventListener('input',()=>{ mixSum(); });
$('ishBf').addEventListener('change',()=>{ try{ tplRender(); if(uniOpen()){ draft.params.bf=$('ishBf').value; renderDraft(); } }catch(e){} });
$('ishDays').addEventListener('blur',()=>{ $('ishDays').value=mixAi(); mixSum(); });
if($('ishFam')){ $('ishFam').addEventListener('input',()=>{ mixSum(); }); $('ishFam').addEventListener('blur',()=>{ $('ishFam').value=mixFam(); mixSum(); }); }
$('uniNav').addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b) return; setView('ishrana',b.dataset.u==='plan'?(['novi','sabloni','brzi'].includes(sub.ishrana)?sub.ishrana:'novi'):b.dataset.u); });

['ishClient','ishDays'].forEach(id=>$(id).addEventListener('input',()=>{ try{ uniBar(); }catch(e){} }));
function syncClients(){ pclients=klijenti.filter(k=>!k.arch).map(k=>({id:k.id,name:k.name||''})); const dl=$('ishClientList'); if(dl){ const names=[...new Set([...pclients.map(c=>c.name),...mealplans.map(p=>p.clientName)].filter(Boolean))].sort((a,b)=>a.localeCompare(b)); dl.innerHTML=names.map(n=>`<option value="${esc(n)}">`).join(''); }
  const ts=$('ishTrainer'); if(ts&&!ts.options.length) fillSelect(ts,cfg.trainers); }
let ishSubbed=false;
function ishSubs(){ if(ishSubbed||!db) return; ishSubbed=true; const s=(c,set)=>db.collection(c).onSnapshot(x=>{ set(x.docs.map(d=>({id:d.id,...JSON.parse(JSON.stringify(d.data()))}))); if(route.v==='ishrana') renderAll(); else render(); },e=>console.error(c,e));
  s('mealplans',v=>mealplans=v); s('ishtpl',v=>{ tplx=v; try{ tplMerge(); if(TPL) tplRender(); }catch(e){} }); s('ishsmer',v=>{ ishsmer=v; try{ ishSmInfo(); }catch(e){} }); s('foodsx',v=>{ foodsx=v; rebuildFoods(); }); s('recipes',v=>recipesx=v);
  claude.use('downloads').then(d=>downloads=d).catch(()=>{}); }
window.ishSubs=ishSubs;
window.ishShow=function(){ ishLoad(); syncClients(); setView('ishrana'); };
window.ishAdjustPlan=function(p,np,o){ o=o||{}; Promise.resolve(ishLoad()).then(()=>{ syncClients(); ishOpenPlan(p); if(!np&&!o.msg&&!o.copy) return; const oldId=draft.id; draft._base=JSON.parse(JSON.stringify(draft.days)); let n=draft.days.length;
    if(np){ draft.params={...draft.params,...np}; n=0; if(!o.manual){ const k0=+p.params.kcal||0, dn=+np.kcal<k0-20, up=+np.kcal>k0+20, tg=tgOf(draft.params), kg=+draft.params.kg||+draft.params.w||0; draft.days.forEach(d=>{ d.meals.forEach(m=>m.items.forEach(it=>{ delete it.g0; delete it.pc0; })); const ok=dn?seqDown(d,tg.k,tg.p,kg?Math.ceil(0.7*kg):0):up?seqUp(d,tg.k):optimizeDay(d,tg); d.meals.forEach(m=>{ m.items=m.items.filter(it=>!it._rm); m.items.forEach(it=>{ delete it._old; delete it._kept; delete it._n0; }); }); if(ok) n++; }); } ['K','P','C','F'].forEach((x,i)=>$('ish'+x).value=[np.kcal,np.p,np.c,np.f][i]); ishMacHint(); }
    if(oldId){ draft.id=null; draft.created=Date.now(); draft.corrOf=oldId; }
    renderDraft(); toast(o.manual?'Novi makrosi su postavljeni kao cilj. Količine nisu menjane, podesi ih ručno.':np?`Količine preračunate: ${n} od ${draft.days.length} dana u toleranciji.${o.msg?' Sada menjam obroke po napomeni...':''}`:o.msg?'Menjam obroke po napomeni...':'Plan je otvoren kao nova verzija. Na obroku klikni „Zameni jelo", pa sačuvaj plan.');
    setTimeout(()=>{ const e=$('ishDraft'); if(e) e.scrollIntoView({behavior:'smooth'}); if(o.msg){ const ci=$('ishChatIn'), cm=$('ishChatMem'); if(ci){ ci.value=o.msg; if(cm) cm.checked=!!o.mem; ishChatSend(); } } },200); }).catch(e=>{ console.error(e); toast('Plan nije mogao da se otvori'); }); };
window.ishOpenFor=function(k){ ishLoad(); syncClients(); setView('ishrana','novi'); try{ if(!(draft&&draft.days&&draft.days.length)) ishStep=1; stSoon(); }catch(e){} const el=$('ishClient'); el.value=k.name||''; el.dispatchEvent(new Event('change')); if(k.sex) ishSetSex(k.sex,''); uniBar();
  setTimeout(()=>{ try{ const u=k.upit; if(!u||u.done) return; if(u.tez&&!$('ishKg').value){ $('ishKg').value=u.tez; $('tdW').value=u.tez; } if(!$('ishSex').value&&u.pol) ishSetSex(u.pol==='Muški'?'m':'z',''); if(!$('ishNote').value.trim()&&window.upitSmernice){ const t=upitSmernice(k); if(t){ $('ishNote').value=t; ishSmInfo(); ishDetectHashi(); } } }catch(e){ console.error(e); } },400); };
window.ishPlansOf=function(name){ const n=normS(name); return mealplans.filter(p=>p.st!=='n'&&normS(p.clientName)===n).sort((a,b)=>(b.created||0)-(a.created||0)); };
ishSubs();

// ================= porodični ručak =================
// Dani sa porodičnim ručkom dolaze iz reda "Porodični ručak" u sastavu plana (P.famIdx, oznaka d.fam), a kod starijih planova iz smernica.
function famLineOf(P){ return String(P&&P.note||'').split('\n').find(l=>/porodi[čc]n/i.test(l)&&!/^\W*(bez|ne)\b[^:]*porodi[čc]n/i.test(l))||''; }
function famN(P){ const l=famLineOf(P); if(!l) return 0; let m=l.match(/(\d+)\s*(porcij|osob|član)/i)||l.match(/(?:nas|za)\s+(\d+)\b/i); if(m){ const n=+m[1]; if(n>=2&&n<=10) return n; }
  const W=[['dvoje',2],['troje',3],['četvoro',4],['cetvoro',4],['petoro',5],['šestoro',6],['sestoro',6],['sedmoro',7]]; const low=l.toLowerCase(); let best=null; W.forEach(([w,n])=>{ const i=low.indexOf(w); if(i>=0&&(best===null||i<best.i)) best={i,n}; }); return best?best.n:0; }
function famDays(P){ if(!P) return []; if(Array.isArray(P.famIdx)) return P.famIdx; const l=famLineOf(P); if(!l) return []; const n=Math.max(1,+P.days||5); let c=Math.min(n,3); const m=l.match(/(\d+)\s*dana/i); if(m&&+m[1]>=1) c=Math.min(n,+m[1]); else if(/svaki dan|svakog dana/i.test(l)) c=n;
  if(c>=n) return [...Array(n).keys()]; if(c===1) return [0]; return [...new Set([...Array(c).keys()].map(i=>Math.round(i*(n-1)/(c-1))))]; }
function famRecs(){ const all=[...RECIPES,...recipesx.filter(r=>!r.hidden)]; const f=all.filter(r=>r.fam); return f.length?f:all.filter(r=>(r.g||[]).includes('tradicionalno')&&/[rv]/.test(r.m||'')); }
function famKey(t){ return normS(t||'').replace(/porodicni rucak\s*$/,'').replace(/[^a-z0-9]+/g,' ').trim(); }
function famPrevTitles(name){ try{ const n=normS(name||''); if(!n) return new Set(); const pl=mealplans.filter(p=>normS(p.clientName)===n).sort((a,b)=>(b.created||0)-(a.created||0))[0]; const s=new Set(); (pl&&pl.days||[]).forEach(d=>(d.meals||[]).forEach(m=>s.add(famKey(m.title)))); return s; }catch(e){ return new Set(); } }
// Redosled: 1. i 2. porodični dan iz prve grupe, 3. iz druge, 4. čorba, pa ukrug. Sarma i punjene paprike ne idu u isti plan.
function famPickFor(P,idxs,taken,name){ const prev=famPrevTitles(name); const used=new Set((taken||[]).map(famKey)); const out={}; const PAT=[1,1,2,3]; let pos=(taken||[]).length;
  const kind=k=>/^sarma|^punjene paprike/.test(k)?'A':/^musaka/.test(k)?'B':'';
  const ok=(r,i)=>{ const d=dietOfDay(P,i); return (r.x||[]).length&&(r.x||[]).every(it=>{ const f=fd(it.id); return f&&dietOk(f,d)&&!banHit(f,P); }); };
  idxs.forEach(i=>{ const g=PAT[pos%PAT.length]; pos++; const order=[g,...[1,2,3].filter(x=>x!==g)]; let pick=null;
    for(const allowRepeat of [false,true]){ for(const gg of order){ let C=famRecs().filter(r=>r.fam===gg&&ok(r,i)); if(!allowRepeat) C=C.filter(r=>{ const k=famKey(r.t); if(used.has(k)) return false; const kd=kind(k); return !(kd&&[...used].some(u=>kind(u)===kd)); }); if(!C.length) continue;
        C=C.map(r=>({r,s:(prev.has(famKey(r.t))?1:0)+Math.random()*0.9})).sort((a,b)=>a.s-b.s); pick=C[0].r; break; } if(pick) break; }
    if(pick){ out[i]=pick.t; used.add(famKey(pick.t)); } });
  return out; }
function famForce(day,P,i){ const want=P&&P.famPick&&P.famPick[i]; if(!want||!day||!day.meals) return false; const rec=famRecs().find(r=>r.t===want); if(!rec) return false; const m=day.meals.find(x=>x.slot==='r')||day.meals[1]||day.meals[0]; if(!m) return false; day.fam=1;
  if(isFamTitle(m.title)&&famKey(m.title)===famKey(want)) return false;
  m.title=want+', porodični ručak'; m.prep=rec.p||m.prep||''; m.items=rec.x.map(x=>normItem({id:String(x.id),g:x.g,pc:x.pc})).filter(Boolean); try{ optimizeDay(day,tgOf(P)); }catch(e){} return true; }
function famRule(P){ const ds=famDays(P); if(!ds.length) return '';
  if(P.famPick&&ds.some(i=>P.famPick[i])){ const line=i=>{ const r=famRecs().find(x=>x.t===P.famPick[i]); if(!r) return ''; const its=(r.x||[]).filter(it=>fd(it.id)); const m=sumMac(its.map(itemMac)); return `  · Dan ${i+1}: ${r.t} (1 porcija: ${Math.round(m.k)} kcal, P ${Math.round(m.p)} g): ${its.map(it=>it.id+' '+(fd(it.id).po?it.pc+' kom':it.g+' g')).join(', ')}`; };
    return `\n- PORODIČNI RUČAK: u ${ds.length===1?'danu':'danima'} ${ds.map(i=>i+1).join(', ')} ovog plana ručak (slot r, a ako ga nema drugi obrok u danu) je tradicionalno domaće jelo koje jede cela porodica. Jelo je već izabrano, NE BIRAJ drugo:\n${ds.map(line).filter(Boolean).join('\n')}\n  Uzmi baš te namirnice po id i ne dodaj nove u jelo. Povrće u jelu i preliv (jaje, mleko, sir, pavlaka) ostaju najmanje kao u receptu, ne smanjuj ih. Količinu mesa prilagodi klijentu. Ugljene hidrate ručka nosi prilog u samom jelu (krompir, pirinač): kad fale, povećaj njega, krompir nikad ispod količine iz recepta. Hleb je sporedan: uz jelo najviše 40 g (jedno parče), ostatak ugljenih hidrata rasporedi u druge obroke. Salatu ne dodaj, nju aplikacija sama dodaje. U "prep" opiši pripremu u 2 do 4 rečenice, bez količina. Naslov tog obroka je naziv jela i na kraju ", porodični ručak". Ostali obroci tog dana su jednostavni, osnovni i brzi (priprema do 15 min), i preko njih uklopi makrose dana.`; }
  const soup=r=>/corb/.test(normS(r.t||'')); const L=famRecs().filter(r=>!(r.x||[]).some(it=>{ const f=fd(it.id); return f&&banHit(f,P); })).filter(r=>ds.length>=3||!soup(r)).sort((a,b)=>(soup(a)?1:0)-(soup(b)?1:0));
  const line=r=>{ const its=(r.x||[]).filter(it=>fd(it.id)); const m=sumMac(its.map(itemMac)); return `  · ${r.t} (1 porcija: ${Math.round(m.k)} kcal, P ${Math.round(m.p)} g): ${its.map(it=>it.id+' '+(fd(it.id).po?it.pc+' kom':it.g+' g')).join(', ')}`; };
  return `\n- PORODIČNI RUČAK: u ${ds.length===1?'danu':'danima'} ${ds.map(i=>i+1).join(', ')} ovog plana ručak (slot r, a ako ga nema drugi obrok u danu) je tradicionalno domaće jelo koje jede cela porodica, svaki put drugo jelo. Izaberi ga sa ove liste naših porodičnih recepata (uz svaki su id i gramaže namirnica za jednu porciju):\n${L.map(line).join('\n')||'  (lista je prazna)'}\n  Uzmi baš te namirnice po id. ZADRŽI ODNOS SASTOJAKA iz recepta: celu porciju povećaj ili smanji istim faktorom da odgovara ručku ovog klijenta, ne menjaj sastojke pojedinačno i ne dodaj nove u jelo. Uz jelo može još samo hleb. Salatu ne dodaj, nju aplikacija sama dodaje uz jelo.${ds.length>=3?' Čorbe su na kraju liste: prednost daj ostalim jelima, a čorbu uzmi najviše jednom u celom planu.':''} Ako nijedno jelo sa liste ne odgovara tipu ishrane tog dana ili onome što klijent ne jede, uzmi drugo domaće kuvano jelo sa liste RECEPTI. U "prep" opiši pripremu u 2 do 4 rečenice, bez količina. Naslov tog obroka završi sa ", porodični ručak". Ostali obroci tog dana su jednostavni, osnovni i brzi (priprema do 15 min), i preko njih uklopi makrose dana.`; }
const FAM_BREAD=40; const FAM_SOLO=/hleb|lepinj|tortilj|galet|somun|pogač|dvopek|salata|jogurt|kefir|skyr|kiselo mleko|^voda|kisela voda|(?<!paradajz )\bsok\b/i;
const FAM_NOTE='Količine su prikazane za tvoj obrok. Ako kuvaš za porodicu, pomnoži sve sastojke sa brojem osoba za koje spremaš, pa uzmi svoj deo. Primer: ako množiš sa 4, tvoj deo je četvrtina gotovog jela.';
function famInfo(P,days,d,m){ if(!P||!d||d.tpl||!days) return null; const anyFlag=days.some(x=>x&&x.fam); if(anyFlag?!d.fam:!famDays(P).includes(days.indexOf(d))) return null;
  const target=d.meals.find(x=>x.slot==='r')||d.meals[1]; if(target!==m||!m.items.length) return null; const N=famN(P); if(!N) return {N:0,txt:FAM_NOTE}; const pot=[], solo=[];
  const kg=g=>g>=1000?String(Math.round(g/100)/10).replace('.',',')+' kg':g+' g';
  const anyLock=m.items.some(it=>it.lock);
  m.items.forEach(it=>{ const f=fd(it.id); if(!f) return; const nm=dispName(f); if(anyLock?!it.lock:FAM_SOLO.test(nm)){ solo.push(`${nm} ${f.pc||f.po?it.pc+' kom':it.g+' g'}`); return; }
    pot.push(`${nm} ${f.pc||f.po?(it.pc*N)+' kom':kg(isOil(f)?it.g*N:Math.round(it.g*N/10)*10)}`); });
  if(!pot.length) return null;
  return {N,txt:`Kuva se za ${N} porcije: ${pot.join(', ')}. Tvoj deo je 1/${N} gotovog jela. Ne moraš da meriš na vagi: podeli jelo na ${N<5?N+' jednaka dela':N+' jednakih delova'} i uzmi jedan.${solo.length?` Samo za tebe, uz jelo: ${solo.join(', ')}.`:''}`.replace(/za (\d+) porcije/,(s,n)=>+n>=5?`za ${n} porcija`:s)}; }

document.addEventListener('click',e=>{ const b=e.target.closest&&e.target.closest('[data-ishm]'); document.querySelectorAll('#ishWrap .tx-menu').forEach(m=>{ if(!b||m!==b.nextElementSibling) m.hidden=true; }); if(b){ e.stopPropagation(); const m=b.nextElementSibling; if(m) m.hidden=!m.hidden; } },true);
window.__fam={famDays,famN,famRule,famInfo,dayPrompt,get draft(){return draft;},set draft(v){draft=v;},renderDraft,fd:()=>Object.values(FMAP)};

// Smanjenje kalorija po Milanovom redosledu: ulje, punomasni sir u posniji, orašasti i puteri, prilozi pomalo iz više obroka, voće. Meso, riba, jaja i povrće se ne diraju.
function seqLean(){ const F=Object.values(FMAP); return F.find(f=>normS(f.n)==='mladi sir')||F.find(f=>/mladi sir|cottage/.test(normS(f.n))&&f.f<=5.5&&f.f>=3)||null; }
function seqDown(day,tgK,tgP,minF){ const live=m=>m.items.filter(it=>!it._rm&&!it.lock&&fd(it.id)&&!doughLocked(m,it)), K=()=>dayMac({meals:day.meals.map(m=>({...m,items:m.items.filter(it=>!it._rm)}))}), mk=m=>sumMac(m.items.filter(it=>!it._rm).map(itemMac)).k;
  let need=K().k-tgK; const kc=it=>itemMac(it).k, fatOk=df=>!minF||K().f-df>=minF, tryCut=(it,g2,fat)=>{ const f=fd(it.id), was=kc(it), now=g2<=0?0:kc(f.pc&&!f.po?{...it,g:g2,pc:Math.round(g2/f.pc)}:{...it,g:g2}), sv=was-now; if(sv<=0||need<sv*0.5) return false; if(fat&&!fatOk((it.g-Math.max(0,g2))*f.f/100)) return false; if(g2<=0) it._rm=true; else { it.g=g2; if(f.pc&&!f.po) it.pc=Math.round(g2/f.pc); } need-=sv; return true; };
  const isKasa=m=>m.items.some(it=>isWhey(fd(it.id)))&&m.items.some(it=>{ const f=fd(it.id); return f&&f.cat==='zitarice'; });
  const meals=()=>day.meals.slice().sort((a,b)=>(isKasa(a)?1:0)-(isKasa(b)?1:0)||mk(b)-mk(a));
  // 1. ulje
  for(let g=0;g<8&&need>20;g++){ const o=day.meals.flatMap(live).filter(it=>isOil(fd(it.id))&&!it._kept).sort((a,b)=>b.g-a.g)[0]; if(!o) break; const st=[0,5,8,10,13].filter(v=>v<o.g); if(!tryCut(o,st[st.length-1],1)) break; if(o.g===5&&!o._rm) o._kept=1; }
  // 2. punomasni sir u posniji
  const lean=seqLean(); if(lean&&need>20) meals().forEach(m=>live(m).forEach(it=>{ const f=fd(it.id); if(need<=20||f.id===lean.id||fam(f)!=='sir'||f.f<15||f.po) return; const g2=it.g<=30?50:it.g<=50?80:100, sv=kc(it)-lean.k*g2/100; if(sv<=0||need<sv*0.5||!fatOk(it.g*f.f/100-g2*lean.f/100)) return; it._old={id:it.id,g:it.g,pc:it.pc}; it.id=lean.id; it.g=g2; delete it.pc; need-=sv; }));
  // 3. orašasti plodovi i puteri: samo kad ih je 20 g i više, nikad ispod 10 g
  for(let r=0;r<3&&need>20;r++) meals().forEach(m=>live(m).forEach(it=>{ const f=fd(it.id); if(need<=20||it.id===BRAZIL_ID||f.pc||f.po) return; if(!(f.cat==='orasasti'||fam(f)==='kikiriki puter')) return; if(it._n0==null) it._n0=it.g; if(it._n0>=20&&it.g-5>=10) tryCut(it,it.g-5,1); }));
  // 4. prilozi: po jedan korak po obroku, prvo obrok sa najviše kalorija, kaša posle treninga poslednja
  const stOf=(f,deep)=>{ const sg=starchGroup(f), n=normS(f.gn||f.n); if(sg==='krompir') return {st:50,min:150}; if(sg==='zitarica') return {st:10,min:40}; if(sg==='hleb') return f.pc?{st:f.pc,min:f.pc}:{st:25,min:deep?25:50}; if(f.cat==='zitarice'&&/ovsen|kornfleks|cornflakes|pahuljic|musli|granol/.test(n)) return {st:10,min:40}; return null; };
  for(const [ks,deep] of [[false,false],[false,true],[true,true]]) for(let r=0;r<6&&need>20;r++){ let any=false; meals().forEach(m=>{ if(need<=20||isKasa(m)!==ks) return; const c=live(m).map(it=>({it,s:stOf(fd(it.id),deep)})).filter(x=>x.s&&!fd(x.it.id).po&&x.it.g-x.s.st>=x.s.min).sort((a,b)=>kc(b.it)-kc(a.it))[0]; if(c&&tryCut(c.it,c.it.g-c.s.st)) any=true; }); if(!any) break; }
  // 5. voće: izbaci jedno ako ostaje drugo, inače smanji
  if(need>20) meals().forEach(m=>{ const fr=live(m).filter(it=>fd(it.id).cat==='voce'); if(need<=20||!fr.length) return; if(fr.length>=2){ const c=fr.slice().sort((a,b)=>Math.abs(kc(a)-need)-Math.abs(kc(b)-need))[0]; if(kc(c)<=need*1.4&&tryCut(c,0)) return; }
    const b=fr.slice().sort((x,y)=>kc(y)-kc(x))[0], f=b&&fd(b.id); if(!b||f.po) return; const st=f.pc||30, mn=f.pc||minG(f); for(let q=0;q<3&&need>20&&b.g-st>=mn;q++) if(!tryCut(b,b.g-st)) break; });
  // 6. poslednje: ulje koje je ostalo na 5 g
  if(need>20) day.meals.flatMap(live).filter(it=>isOil(fd(it.id))).forEach(o=>{ if(need>20) tryCut(o,0,1); });
  // proteini: dopuna tek kad dan padne više od 10 g ispod cilja
  let t=K(); if(tgP&&t.p<tgP-10){ const wh=day.meals.flatMap(live).find(it=>isWhey(fd(it.id))), meat=day.meals.flatMap(live).filter(it=>{ const f=fd(it.id); return (f.cat==='meso'||f.cat==='riba')&&!f.pc&&!f.po; }).sort((a,b)=>a.g-b.g)[0];
    if(meat){ const ps=portionSet(fd(meat.id)), nx=ps?ps.find(v=>v>meat.g):meat.g+20; if(nx) meat.g=nx; } else if(wh&&wh.g<40) wh.g+=5; t=K(); }
  return Math.abs(t.k-tgK)<=TOL.k; }
// Povećanje kalorija: prvo prilozi ujednačeno po obrocima (manji obroci prvi), pa voće, orašasti plodovi i na kraju ulje u okviru pravila. Meso se ne dira.
function seqUp(day,tgK){ const live=m=>m.items.filter(it=>!it.lock&&fd(it.id)&&!doughLocked(m,it)), K=()=>dayMac(day), mk=m=>sumMac(m.items.map(itemMac)).k, kc=it=>itemMac(it).k; let need=tgK-K().k;
  const add=(it,g2)=>{ const f=fd(it.id), sv=kc(f.pc&&!f.po?{...it,g:g2,pc:Math.round(g2/f.pc)}:{...it,g:g2})-kc(it); if(sv<=0||need<sv*0.5) return false; it.g=g2; if(f.pc&&!f.po) it.pc=Math.round(g2/f.pc); need-=sv; return true; };
  const stOf=f=>{ const sg=starchGroup(f), n=normS(f.gn||f.n); if(sg==='krompir') return {st:50,max:450}; if(sg==='zitarica') return {st:10,max:130}; if(sg==='hleb') return f.pc?{st:f.pc,max:f.pc*2}:{st:25,max:100}; if(f.cat==='zitarice'&&/ovsen|kornfleks|cornflakes|pahuljic|musli|granol/.test(n)) return {st:10,max:100}; return null; };
  const meals=()=>day.meals.slice().sort((a,b)=>mk(a)-mk(b));
  const pril=n=>{ for(let r=0;r<n&&need>20;r++){ let any=false; meals().forEach(m=>{ if(need<=20) return; const c=live(m).map(it=>({it,s:stOf(fd(it.id))})).filter(x=>x.s&&!fd(x.it.id).po&&x.it.g+x.s.st<=Math.min(x.s.max,maxG(fd(x.it.id)))).sort((a,b)=>kc(a.it)-kc(b.it))[0]; if(c&&add(c.it,c.it.g+c.s.st)) any=true; }); if(!any) break; } };
  pril(3);
  if(need>20) meals().forEach(m=>{ const b=live(m).filter(it=>fd(it.id).cat==='voce'&&!fd(it.id).po).sort((x,y)=>kc(x)-kc(y))[0]; if(!b||need<=20) return; const f=fd(b.id), st=f.pc||30; if(b.g+st<=(f.pc?f.pc*2:200)) add(b,b.g+st); });
  if(need>20) meals().forEach(m=>live(m).forEach(it=>{ const f=fd(it.id); if(need<=20||it.id===BRAZIL_ID||f.pc||f.po) return; if((f.cat==='orasasti'||fam(f)==='kikiriki puter')&&it.g+5<=30) add(it,it.g+5); }));
  if(need>20) day.meals.flatMap(live).filter(it=>isOil(fd(it.id))).forEach(o=>{ const nx=OIL_STEPS.find(v=>v>o.g&&v<=maxG(fd(o.id))); if(nx&&need>20) add(o,nx); });
  pril(6);
  return Math.abs(K().k-tgK)<=TOL.k; }
// Zamena celog obroka receptom iz baze: trener bira jelo, količine se uklapaju u makrose dana (prvo samo taj obrok, pa po potrebi ceo dan).
let mrF={rg:null,rk:'',rd:'',rs:'fit',ban:false,key:''};
function ishMealCopy(key){ const [di,mi]=key.split(':').map(Number), d=draft&&draft.days[di], m=d&&d.meals[mi]; if(!m||!m.items.length) return; slotCtx(draft); const nm=SLOT_L[m.slot]||'obrok'; const sel=new Set();
  const tgt=j=>{ const dd=draft.days[j]; let k=dd.meals.findIndex(x=>x.slot===m.slot); return k; };
  const draw=()=>{ const rows=draft.days.map((dd,j)=>{ if(j===di) return `<div class="mc-day off"><b>Dan ${j+1}</b><span>odavde kopiraš</span></div>`; const k=tgt(j); if(k<0) return `<div class="mc-day off"><b>Dan ${j+1}</b><span>nema ovaj obrok</span></div>`; const on=sel.has(j); return `<button type="button" class="mc-day${on?' on':''}" data-mcd="${j}" aria-pressed="${on}"><b>${on?'✓ ':''}Dan ${j+1}</b><span>sada: ${esc(dd.meals[k].title||'prazno')}</span></button>`; }).join(''); const n=sel.size; const L=[...sel].sort((a,b)=>a-b).map(j=>j+1);
    $('mcopyBody').innerHTML=`<div class="mc-grid">${rows}</div><p class="dl-sub" style="margin:12px 0">${n?`U ${n===1?'danu':'danima'} ${L.join(', ')} obrok „${esc(nm)}” biće zamenjen ovim. Ostali obroci ostaju isti.`:'Dodirni dane u koje želiš ovaj obrok.'}</p><div class="mc-acts"><button type="button" class="ghost" data-mcx="1">Otkaži</button><button type="button" class="primary" data-mcgo="1" ${n?'':'disabled'}>${n?`Kopiraj u ${n===1?'dan':'dane'} ${L.join(', ')}`:'Kopiraj'}</button></div>`; };
  window.openModal(`<div id="mcopyBox"><h3>Kopiraj: ${esc(nm)}, dan ${di+1}</h3><div class="sub">${esc(m.title||'')}</div><div id="mcopyBody"></div></div>`); draw();
  $('mcopyBox').addEventListener('click',e=>{ const b=e.target.closest('[data-mcd],[data-mcx],[data-mcgo]'); if(!b) return; if(b.dataset.mcx){ window.closeModal(); return; } if(b.dataset.mcd!=null){ const j=+b.dataset.mcd; sel.has(j)?sel.delete(j):sel.add(j); draw(); return; }
    if(b.dataset.mcgo&&sel.size){ const tg=tgOf(draft.params); const L=[...sel].sort((a,b)=>a-b); L.forEach(j=>{ const k=tgt(j); if(k<0) return; const c=JSON.parse(JSON.stringify(m)); c.slot=draft.days[j].meals[k].slot; c.ed=1; c.items.forEach(it=>{ delete it.g0; delete it.pc0; }); draft.days[j].meals[k]=c; draft.days[j].ok=inTol(dayMac(draft.days[j]),tg); }); window.closeModal(); renderDraft(); toast(`Obrok je kopiran u ${L.length===1?'dan':'dane'} ${L.map(j=>j+1).join(', ')}. Ostali obroci nisu dirani.`); } }); }
function ishMealRec(key){ const [di,mi]=key.split(':').map(Number), d=draft&&draft.days[di], m=d&&d.meals[mi]; if(!m) return; slotCtx(draft);
  const P=draft.params||{}, tg=tgOf(P), sh=shares(d.meals.map(x=>x.slot))[m.slot]||(1/Math.max(1,d.meals.length)), tk=tg.k*sh, tp=tg.p*sh, diet=dietOfDay(P,di);
  const all=[...recipesx.filter(r=>!r.hidden),...RECIPES].filter(r=>Array.isArray(r.x)&&r.x.length&&r.x.every(x=>fd(x.id)));
  const grp=r=>{ try{ return typeof recGroups==='function'?recGroups(r):[]; }catch(e){ return []; } };
  const mkOf=r=>{ if(r._mk2) return r._mk2; let v=null; try{ v=sumMac(r.x.map(x=>normItem({id:String(x.id),g:x.g,pc:x.pc})).filter(Boolean).map(itemMac)); }catch(e){} try{ Object.defineProperty(r,'_mk2',{value:v,enumerable:false,writable:true}); }catch(e){} return v; };
  const banOfR=r=>{ try{ const b=r.x.map(x=>banHit(fd(x.id),P)).find(Boolean); if(b) return 'klijent ne jede: '+b; if(!r.x.every(x=>dietOk(fd(x.id),diet))) return 'nije za '+String(DIET_L[diet]||diet).toLowerCase().replace(' (bez mesa i ribe)',''); if(P.whey===false&&r.x.some(x=>isWhey(fd(x.id)))) return 'sadrži whey'; if(P.noNuts&&r.x.some(x=>fd(x.id).cat==='orasasti')) return 'sadrži orašaste'; if(P.gluten==='bez'&&typeof isGluten==='function'&&r.x.some(x=>isGluten(fd(x.id)))) return 'sadrži gluten'; }catch(e){} return ''; };
  const fitOf=r=>{ const q=mkOf(r); if(!q||!q.k||!tk) return {v:1,s:9}; const sc=tk/q.k, po=tp?Math.abs(q.p*sc-tp)/tp:0; return {v:(sc<0.5||sc>2.2)?2:(po>0.4?1:0),s:Math.abs(Math.log(sc))+po}; };
  const inPlan=new Set(draft.days.flatMap(x=>x.meals.map(y=>normS(y.title||''))).filter(Boolean));
  const kind={d:'dorucak',r:'rucak',v:'vecera',u:'uzina'}[rk(m.slot)]||''; if(mrF.key!==key){ mrF={rg:kind,rk:'',rd:'',rs:'fit',ban:false,key}; }
  const MEAL=typeof REC_MEAL!=='undefined'?REC_MEAL:[['','Svi'],['dorucak','Doručak'],['rucak','Ručak'],['vecera','Večera'],['uzina','Užina']], KIND=typeof REC_KIND!=='undefined'?REC_KIND:[['','Sve vrste jela']], DIET=typeof REC_DIET!=='undefined'?REC_DIET:[['','Sva ishrana']], SORT=[['fit','Najbliže makrosima'],['tm','Najbrže'],['p','Najviše proteina'],['k','Najmanje kalorija']];
  const sel=(k,o,lab)=>`<select data-mrs="${k}" aria-label="${lab}">${o.map(x=>`<option value="${x[0]}" ${(mrF[k]||'')===x[0]?'selected':''}>${x[1]}</option>`).join('')}</select>`;
  let shown=[];
  const body=q=>{ const n=normS(q||''); let L=all.filter(r=>(!n||normS(r.t+' '+(r.i||'')).includes(n))&&[n?'':mrF.rg,mrF.rk,mrF.rd].every(g=>!g||grp(r).includes(g))); const B=new Map(L.map(r=>[r,banOfR(r)])); const nb=L.filter(r=>B.get(r)).length; if(!mrF.ban) L=L.filter(r=>!B.get(r));
    const F=new Map(L.map(r=>[r,fitOf(r)])); const val=r=>{ const q2=mkOf(r)||{k:0,p:0}; return mrF.rs==='tm'?(r.tm||999):mrF.rs==='p'?-q2.p:mrF.rs==='k'?(q2.k||99999):F.get(r).s; };
    L=L.map((r,i)=>[r,i]).sort((a,b)=>(B.get(a[0])?1:0)-(B.get(b[0])?1:0)||val(a[0])-val(b[0])||a[1]-b[1]).map(x=>x[0]).slice(0,150); shown=L;
    const row=(r,i)=>{ const q2=mkOf(r), b=B.get(r), f=F.get(r), bits=[r.tm?r.tm+' min':'',q2?Math.round(q2.p)+' g proteina':'',inPlan.has(normS(r.t))?'već u planu':''].filter(Boolean);
      return `<button type="button" class="dn-e mrx${b?' ban':''}" data-ri="${i}"><span><b>${esc(r.t)}</b><small>${esc(bits.join(' · '))}</small>${b?`<small class="mrx-b">${esc(b)}</small>`:''}</span><span class="dn-ek">${q2?Math.round(q2.k)+'<small>kcal</small>':''}${b?'':`<em class="mrx-f f${f.v}">${f.v===0?'uklapa se':f.v===1?'doteraj':'daleko'}</em>`}</span></button>`; };
    return `<div class="sub mrx-c">${L.length} ${L.length%10===1&&L.length%100!==11?'jelo':'jela'}${n?', pretraga kroz sve obroke':''}. Cilj obroka oko ${r0(tk)} kcal i ${r0(tp)} g proteina.${nb?` <button type="button" class="mrx-t" data-mrb="1">${mrF.ban?'Sakrij':'Prikaži i'} ono što klijent ne jede (${nb})</button>`:''}</div>`+(L.length?`<div class="dn-list">${L.map(row).join('')}</div>`:'<div class="sub">Nema jela za ovaj izbor. Promeni filter ili pretragu.</div>'); };
  const chips=()=>`<div class="ka-days dn-chips">${MEAL.map(g=>`<button type="button" class="${(mrF.rg||'')===g[0]?'on':''}" data-mrg="${g[0]}">${g[1]}</button>`).join('')}</div>`;
  window.openModal(`<div id="mrecBox"><h3>${d.man&&!m.items.length?'Dodaj recept':'Zameni jelo'}: ${esc(SLOT_L[m.slot]||'obrok')}, dan ${di+1}</h3><div class="sub">${d.man?'Izaberi jelo. Ulazi sa količinama za jednu porciju, a ti posle dodirneš „Uklopi u makrose”.':`Sada: ${esc(m.title||'')}. Izaberi jelo. Uklapaju se samo količine tog jela, ostali obroci se ne menjaju.`}</div><input id="mrecQ" placeholder="Pretraži jela i sastojke" aria-label="Pretraga jela" style="margin:8px 0 8px"><div id="mrecC">${chips()}</div><div class="rec-sel mrx-sel">${sel('rk',KIND,'Vrsta jela')}${sel('rd',DIET,'Ishrana')}${sel('rs',SORT,'Sortiranje')}</div><div id="mrecL" class="mrec-l">${body('')}</div><div class="foot"><button class="btn ghost" data-m="cancel">Odustani</button></div></div>`);
  const Bx=$('mrecBox'), L=$('mrecL'), Q=$('mrecQ'); const re=()=>{ L.innerHTML=body(Q.value); };
  Q.addEventListener('input',re); Bx.addEventListener('change',e=>{ const t=e.target.closest('[data-mrs]'); if(!t) return; mrF[t.dataset.mrs]=t.value; re(); });
  Bx.addEventListener('click',e=>{ const g=e.target.closest('[data-mrg]'); if(g){ mrF.rg=g.dataset.mrg; $('mrecC').innerHTML=chips(); re(); return; } if(e.target.closest('[data-mrb]')){ mrF.ban=!mrF.ban; re(); return; }
    const b=e.target.closest('[data-ri]'); if(!b) return; const r=shown[+b.dataset.ri]; if(!r) return; const bn=banOfR(r); if(bn&&!ask2('Ovo jelo ne odgovara klijentu ('+bn+'). Ipak ga ubaciti?')) return; const tg2=tgOf(draft.params);
    m.title=r.t; m.prep=r.p||''; m.items=r.x.map(x=>normItem({id:String(x.id),g:x.g,pc:x.pc})).filter(Boolean);
    if(d.man){ window.closeModal(); renderDraft(); toast('Recept je dodat. Kad završiš sa danom, dodirni „Uklopi u makrose”.'); return; }
    optimizeDay(d,tg2,{meal:mi}); const ok=inTol(dayMac(d),tg2), whole=false;
    window.closeModal(); renderDraft(); toast(ok?(whole?'Jelo je zamenjeno, a i ostali obroci tog dana su prilagođeni. Pogledaj dan pre čuvanja.':'Jelo je zamenjeno i uklopljeno u makrose dana.'):'Jelo je zamenjeno. Ostali obroci nisu dirani, pa dan nije u makrosima. Dodirni „Doteraj grame” ili ispravi ručno.'); }); }
function ishCalcAdjust(p,np,opt){ Object.entries(p.foods||{}).forEach(([id,f])=>{ if(!FMAP[id]) FMAP[id]={id,...f,use:0}; });
  const keep=draft, down=+np.kcal<+p.params.kcal, up=+np.kcal>+p.params.kcal; let params={...p.params,...np}, days, rows; draft={params,days:JSON.parse(JSON.stringify(p.days||[]))};
  try{ days=draft.days; const tg=tgOf(params); rows=days.map((d,di)=>{ d.meals.forEach(m=>m.items.forEach(it=>{ delete it.g0; delete it.pc0; })); const old=(p.days||[])[di]||{meals:[]}; const ok=down?seqDown(d,tg.k,tg.p,opt&&opt.minF):up?seqUp(d,tg.k):!!optimizeDay(d,tg);
      const meals=d.meals.map((m,mi)=>({slot:m.slot,title:m.title,items:m.items.map((it,ii)=>{ const o=it._old||((old.meals[mi]||{}).items||[])[ii]||{}, f=fd(it.id), fo=fd(o.id); if(it._rm) return {n:f?dispName(f):'',was:qtyText(it._old||o),now:'izbačeno',ch:true};
        return {n:(fo&&o.id!==it.id?dispName(fo)+' → ':'')+(f?dispName(f):''),now:qtyText(it),was:fo?qtyText(o):'',ch:o.id!==it.id||o.g!==it.g||o.pc!==it.pc}; })}));
      d.meals.forEach(m=>{ m.items=m.items.filter(it=>!it._rm); m.items.forEach(it=>{ delete it._old; delete it._kept; delete it._n0; }); }); const t=dayMac(d);
      return {ok,t:{k:r0(t.k),p:r0(t.p),c:r0(t.c),f:r0(t.f)},meals}; });
    if((down||up)&&rows.length){ const av=k=>r0(rows.reduce((s,x)=>s+x.t[k],0)/rows.length); params={...params,p:av('p'),c:av('c'),f:av('f')}; } }
  finally{ draft=keep; }
  return {params,days,rows,seq:down,up}; }
async function ishSaveAdjusted(p,res){ const data={clientId:p.clientId||'',clientName:p.clientName,trainer:p.trainer||'',params:res.params,qd:p.qd||'',days:cleanDays(res.days),totals:planTotals(res.days),foods:planFoods({days:res.days}),chat:(p.chat||[]).slice(-40),created:Date.now(),updatedAt:Date.now(),corrOf:p.id||''}; await saveDoc('mealplans',null,data,mealplans); return data; }
window.ishK={famSolo:n=>FAM_SOLO.test(n||''),addPlan:data=>saveDoc('mealplans',null,data,mealplans),adjust:ishCalcAdjust,saveAdjusted:ishSaveAdjusted,itemMac,foods:()=>Object.values(FMAP),recipes:()=>[...recipesx.filter(r=>!r.hidden),...RECIPES],fd,dispName,qtyText,dayMac,famInfo,SLOT_L,slotCtx,ready:()=>!!FOODS,load:()=>ishLoad(),_plans:v=>{ mealplans=v; }};

})();
