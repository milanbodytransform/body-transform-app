// Prevod klijentske strane na engleski. Srpski tekst ostaje u kodu, a ovde se prevodi ono sto je vec nacrtano.
// Recnik je u i18n_en.json: "s" su tacni tekstovi, "p" su obrasci sa brojevima i imenima.
(function(){
  let D=null, P=[], loading=false; const miss=new Set(); window.__i18nMiss=miss;
  const norm=s=>String(s).replace(/\s+/g,' ').trim();
  const LET=/[A-Za-zčćžšđČĆŽŠĐ]/;
  function client(){ try{ if(typeof ka==='undefined'||!ka||!ka.cid) return null; return klijenti.find(x=>x.id===ka.cid)||null; }catch(e){ return null; } }
  function on(){ const k=client(); return !!k&&k.lang==='en'; }
  window.kaLang=()=>{ const k=client(); return k&&k.lang==='en'?'en':'sr'; };
  function roots(){ const r=[]; ['kapp','toast','sheet'].forEach(id=>{ const e=document.getElementById(id); if(e) r.push(e); }); try{ if(typeof route!=='undefined'&&route&&route.v==='upitnik'){ const m=document.getElementById('main'); if(m) r.push(m); } }catch(e){} return r; }
  function load(){ if(D||loading) return; loading=true; Promise.all([fetch('i18n_en.json').then(r=>r.json()),fetch('i18n_en2.json').then(r=>r.json()).catch(()=>({s:{}}))]).then(([j,j2])=>{ D=Object.assign({},j2.s||{},j.s||{}); P=(j2.p||[]).concat(j.p||[]).map(x=>[new RegExp(x[0]),x[1]]); sweep(); }).catch(()=>{ loading=false; }); }
  // Nazivi namirnica u nizu ("Jaja, avokado, spanać") i priprema od vise recenica: prevodi se deo po deo.
  const cap=s=>s.charAt(0).toUpperCase()+s.slice(1), low=s=>/^[A-Z][a-z]/.test(s)?s.charAt(0).toLowerCase()+s.slice(1):s;
  function part(p){ if(D[p]!=null) return D[p]; const c=cap(p); if(c!==p&&D[c]!=null) return low(D[c]); const q=p.match(/^(.+?) ([\d.,½]+ (?:g|kg|ml|kom))$/); if(q){ const e=part(q[1]); if(e!=null) return e+' '+q[2].replace(/kom$/,'pcs'); } return null; }
  function trList(n){ if(n.length>160||/[.!?:]$/.test(n)) return null; const ps=n.split(', '); if(ps.length<2) return null; const out=[]; for(const p of ps){ const e=part(p); if(e==null) return null; out.push(e); } out[0]=cap(out[0]); return out.join(', '); }
  function trSent(n){ const ps=n.replace(/([.!?])\s+/g,'$1\u0001').split('\u0001'); if(ps.length<2) return null; let hit=0; const out=ps.map(p=>{ let e=tr(p,1); if(e==null) e=trList(p); if(e!=null){ hit++; return e; } return p; }); return hit?out.join(' '):null; }
  function tr(t,deep){ const n=norm(t); if(!n) return null; const hit=D[n]; if(hit!=null) return hit;
    for(const [re,rep] of P){ const m=n.match(re); if(!m) continue; return rep.replace(/\$(t?)(\d)/g,(_,tt,i)=>{ const g=m[+i]==null?'':m[+i]; if(!tt) return g; let x=(deep||0)<3?tr(g,(deep||0)+1):null; if(x==null) x=trList(g); if(x==null) x=part(g); return x==null?g:x; }); }
    if(!deep){ const l=trList(n); if(l!=null) return l; const ss=trSent(n); if(ss!=null) return ss; }
    return null; }
  window.kaTr=s=>{ if(!on()||!D) return s; const r=tr(s); return r==null?s:r; };
  function doText(n){ const p=n.parentElement; if(!p||/^(SCRIPT|STYLE|TEXTAREA)$/.test(p.tagName)||p.closest('[data-noi18n]')) return; const v=n.nodeValue; if(n.__en===v||!LET.test(v)) return; const r=tr(v); if(r==null){ if(miss.size<4000) miss.add(norm(v)); return; }
    if(p.tagName==='OPTION'&&!p.hasAttribute('value')) p.setAttribute('value',p.value); const lead=v.match(/^\s*/)[0], tail=v.match(/\s*$/)[0]; n.__en=lead+r+tail; n.nodeValue=n.__en; }
  const ATTR=['placeholder','title','aria-label','alt'];
  function doEl(e){ ATTR.forEach(a=>{ if(!e.hasAttribute||!e.hasAttribute(a)) return; const v=e.getAttribute(a); e.__ia=e.__ia||{}; if(e.__ia[a]===v||!LET.test(v)) return; const r=tr(v); if(r==null){ if(miss.size<4000) miss.add('@'+norm(v)); return; } e.__ia[a]=r; e.setAttribute(a,r); }); }
  function walk(root){ if(!root) return; if(root.nodeType===3){ doText(root); return; } if(root.nodeType!==1) return; doEl(root); const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT); let n; while((n=w.nextNode())){ if(n.nodeType===3) doText(n); else doEl(n); } }
  function inRoots(n,R){ const e=n.nodeType===1?n:n.parentElement; return !!e&&R.some(r=>r===e||r.contains(e)); }
  function sweep(){ if(!on()){ if(document.documentElement.lang!=='sr') document.documentElement.lang='sr'; return; } if(!D){ load(); return; } if(document.documentElement.lang!=='en') document.documentElement.lang='en'; roots().forEach(walk); }
  window.kaI18n=sweep;
  let busy=false;
  const mo=new MutationObserver(list=>{ if(busy||!on()) return; if(!D){ load(); return; } busy=true; try{ const R=roots(); for(const m of list){ if(m.type==='characterData'){ if(inRoots(m.target,R)) doText(m.target); } else if(m.type==='attributes'){ if(inRoots(m.target,R)) doEl(m.target); } else { m.addedNodes.forEach(n=>{ if(inRoots(n,R)) walk(n); }); } } }finally{ busy=false; } });
  function start(){ mo.observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:ATTR}); sweep(); }
  if(document.body) start(); else document.addEventListener('DOMContentLoaded',start);
})();
