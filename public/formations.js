// ============================================================
// 🎓 Espace formation (interface) : volet qui se tire depuis le bord droit.
// Utilise token, currentUser, apiCall (index.html) et sendToCloud (videos.js).
// ============================================================
(() => {
const root=document.createElement('div');root.id='acad';root.setAttribute('data-no-i18n','');
root.innerHTML=`<button id="acadTab" type="button" aria-label="Ouvrir l'Académie Ba Bembe"><b></b><b></b><b></b><i></i></button>
<div id="acadVeil"></div>
<div id="acadDrawer" role="dialog" aria-label="Académie Ba Bembe">
  <div class="ac-head"><strong>🎓 Académie Ba Bembe<small>Unis par nos racines</small></strong>
    <button type="button" class="ac-nav ac-round" id="help" aria-label="Aide">?</button>
    <button type="button" class="ac-nav ac-round" id="close" aria-label="Fermer">✕</button><span class="ac-break"></span>
    <button type="button" class="ac-nav" data-v="watch">Regarder</button>
    <button type="button" class="ac-nav" data-v="lib">Bibliothèque</button>
    <button type="button" class="ac-nav" data-v="admin" hidden>Admin</button></div>
  <div class="ac-scroll">
    <form id="gate" class="ac-box" hidden><label for="acadCode">Votre code d'accès personnel</label><input id="acadCode" placeholder="XXXX-XXXX" maxlength="12" autocomplete="off" autocapitalize="characters" spellcheck="false"><div class="ac-row"><button class="ac-btn gold">Valider le code</button></div><p class="hint" id="gateInfo"></p></form>
    <div id="watch"><div id="stage"></div><div id="bars"></div>
      <div class="ac-ctrl">
        <button type="button" class="ac-btn gold" id="play">Lire</button>
        <button type="button" class="ac-btn ghost" id="prev" aria-label="Séquence précédente">◀</button>
        <button type="button" class="ac-btn ghost" id="next" aria-label="Séquence suivante">▶</button>
        <button type="button" class="ac-btn ghost" id="cc" aria-pressed="true">Sous-titres : oui</button>
        <button type="button" class="ac-btn ghost" id="voice" aria-pressed="false">Voix : non</button>
        <button type="button" class="ac-btn ghost" id="full">Plein écran</button>
      </div>
      <div class="ac-meta"><h3 id="vt"></h3><p id="vd"></p></div></div>
    <div id="lib" hidden><input id="search" type="search" placeholder="Chercher une formation" aria-label="Chercher une formation"><div class="ac-grid" id="cards"></div></div>
    <div id="admin" hidden></div>
  </div></div>
<div id="acadGuide" role="dialog" aria-label="Comment utiliser l'académie" hidden></div>
<div id="acadMsg" role="status" hidden></div>`;
document.getElementById('mainSite').append(root);

const $=s=>root.querySelector(s);
const el=(tag,props={},...kids)=>{const n=document.createElement(tag);for(const[k,v]of Object.entries(props)){if(k in n&&k!=='list')n[k]=v;else n.setAttribute(k,v)}n.append(...kids.filter(x=>x!=null));return n};
let list=[],cur=null,idx=0,playing=false,t=0,last=0,view='watch',draft=null,sceneI=0,cc=true,voice=false,loaded=false;
function toast(s){const m=$('#acadMsg');m.textContent=s;m.hidden=false;clearTimeout(toast.h);toast.h=setTimeout(()=>m.hidden=true,4500)}

/* ---------- Volet : toucher ou tirer ---------- */
const tab=$('#acadTab'),drawer=$('#acadDrawer'),veil=$('#acadVeil');
function open(){drawer.style.transform='';drawer.classList.remove('drag');drawer.classList.add('open');veil.classList.add('open');tab.classList.add('on');show(view);load();firstVisit()}
function close(){$('#acadGuide').hidden=true;drawer.style.transform='';drawer.classList.remove('open','drag');veil.classList.remove('open');tab.classList.remove('on');pause()}
let sx=null,moved=0;
tab.addEventListener('pointerdown',e=>{sx=e.clientX;moved=0;tab.classList.add('on');tab.setPointerCapture(e.pointerId)});
tab.addEventListener('pointermove',e=>{if(sx==null)return;moved=Math.max(0,sx-e.clientX);if(moved>6){drawer.classList.add('drag');const w=drawer.offsetWidth;drawer.style.transform=`translateX(${Math.max(0,w-moved)}px)`}});
tab.addEventListener('pointerup',()=>{if(sx==null)return;sx=null;if(moved<=6||moved>70)open();else close()});
tab.addEventListener('pointercancel',()=>{sx=null;close()});
tab.addEventListener('click',e=>{if(e.detail===0)open()});
window.openFormation=open;window.closeFormation=close;$('#close').onclick=close;veil.onclick=close;
addEventListener('keydown',e=>{if(e.key==='Escape'&&drawer.classList.contains('open'))close()});
let hx=null;const head=$('.ac-head');
head.addEventListener('pointerdown',e=>hx=e.clientX);
head.addEventListener('pointerup',e=>{if(hx!=null&&e.clientX-hx>90)close();hx=null});

/* ---------- Fond intelligent ---------- */
const themes=[
 {re:/vent|argent|chiffre|croiss|march|financ|client|résultat/i,m:'bars',h:160},
 {re:/sécur|protég|risque|prudence|règle|danger/i,m:'rings',h:12},
 {re:/équipe|membre|ensemble|communi|réseau|partage/i,m:'net',h:265},
 {re:/idée|innov|créat|futur|lance|réuss|objectif/i,m:'stars',h:38},
 {re:/./,m:'waves',h:222}];
const lum=hex=>{const n=parseInt(hex.slice(1),16);return(.299*(n>>16)+.587*(n>>8&255)+.114*(n&255))/255};
let bg=null;
function draw(ms){
 if(!bg||!bg.c.isConnected)return;
 const{c,m,h,light}=bg,x=c.getContext('2d'),W=c.width,H=c.height,s=ms/1000;
 const g=x.createLinearGradient(0,0,W,H);
 g.addColorStop(0,`hsl(${h} 55% ${light?94:9}%)`);g.addColorStop(1,`hsl(${h+45} 60% ${light?80:23}%)`);
 x.fillStyle=g;x.fillRect(0,0,W,H);
 const col=a=>`hsla(${h+20},85%,${light?42:68}%,${a})`;x.lineWidth=2;x.strokeStyle=col(.25);x.fillStyle=col(.16);
 if(m==='bars')for(let i=0;i<14;i++){const bh=H*(.08+i/30+.04*Math.sin(s+i));x.fillRect(i*W/14+4,H-bh,W/14-8,bh)}
 else if(m==='rings')for(let i=0;i<7;i++){const r=((s*30+i*90)%630);x.globalAlpha=1-r/630;x.beginPath();x.arc(W*.82,H*.3,r,0,7);x.stroke();x.globalAlpha=1}
 else if(m==='net'){const p=[...Array(22)].map((_,i)=>[(i*137+30*Math.sin(s*.5+i))%W,(i*89+30*Math.cos(s*.4+i*2))%H]);p.forEach((a,i)=>{x.beginPath();x.arc(a[0],a[1],4,0,7);x.fill();p.slice(i+1).forEach(b=>{if(Math.hypot(a[0]-b[0],a[1]-b[1])<170){x.beginPath();x.moveTo(...a);x.lineTo(...b);x.stroke()}})})}
 else if(m==='stars')for(let i=0;i<70;i++){const y=H-((i*53+s*(14+i%5*9))%H);x.beginPath();x.arc((i*131)%W,y,1+i%4,0,7);x.fillStyle=col(.15+(i%5)/10);x.fill()}
 else for(let k=0;k<4;k++){x.beginPath();x.moveTo(0,H);for(let px=0;px<=W+20;px+=20)x.lineTo(px,H*(.55+k*.12)+Math.sin(px/110+s*.8+k)*H*.05);x.lineTo(W,H);x.fill()}
}

/* ---------- Illustrations tracées ---------- */
const ICONS={aucune:'',ampoule:'M9 18h6M10 21h4M12 3a6 6 0 0 0-3 11v2h6v-2a6 6 0 0 0-3-11',cible:'M12 2a10 10 0 1 0 .1 0M12 6a6 6 0 1 0 .1 0M12 11a1 1 0 1 0 .1 0',croissance:'M3 20h18M4 16l5-6 4 3 7-8M15 5h5v5',équipe:'M9 11a3 3 0 1 0-.1 0M3 20c0-8 12-8 12 0M17 11a2.5 2.5 0 1 0-.1 0M17 14c3 0 4 2 4 6',fusée:'M12 2c5 4 5 10 2 15h-4c-3-5-3-11 2-15M10 13l-4 5 4-1M14 13l4 5-4-1M12 18v4',bouclier:'M12 2l8 3v6c0 5-3 9-8 11-5-2-8-6-8-11V5zM8 12l3 3 5-6',validé:'M12 2a10 10 0 1 0 .1 0M7 12l4 4 6-8'};
const SIZES={Petit:.75,Moyen:1,Grand:1.25,'Très grand':1.5};
const ANIMS={rise:'Montée',zoom:'Zoom',slide:'Glissement',words:'Mot à mot',type:'Machine à écrire'};
const BGS={auto:'Automatique (selon le texte)',bars:'Graphique',rings:'Ondes',net:'Réseau',stars:'Étincelles',waves:'Vagues'};

function splitInto(node,text,mode,delay){
 if(mode!=='words'&&mode!=='type'){node.textContent=text;return}
 const parts=mode==='words'?text.split(/(\s+)/):[...text];let i=0;
 for(const p of parts){if(!p.trim()){node.append(p);continue}const s=el('span',{className:mode==='words'?'w':'c',textContent:p});s.style.animationDelay=(delay+i++*(mode==='words'?.12:.035))+'s';node.append(s)}
}
const isAdmin=()=>currentUser?.role==='admin';
// ---------- Modèles d'animation du texte : [nom, découpage] ----------
const MODELS={
 feuxor:['Feux d\'or','','feux'],flammes:['Flammes','','flammes'],fumee:['Fumée','','fumee'],foudre:['Foudre','','foudre'],
 energie:['Énergie','','energie'],pluieor:['Poussière d\'or','','poussiere'],projecteurs:['Projecteurs','','projecteurs'],rayons:['Rayons','','rayons'],
 etoiles:['Nuit d\'étoiles','','etoiles'],coeurs:['Cœurs','','coeurs'],neige:['Neige','','neige'],fete:['Grande fête','letters','fete'],
 or:['Or brillant'],argent:['Argent'],feu:['Feu'],glace:['Glace'],arcenciel:['Arc-en-ciel'],ocean:['Océan'],
 neon:['Néon'],neonrose:['Néon rose'],eclair:['Éclair'],glitch:['Glitch'],relief:['Relief 3D'],contour:['Contour'],
 bandeau:['Bandeau'],etiquette:['Étiquette'],surligne:['Surligneur'],bouton:['Bouton'],cadre:['Cadre'],souligne:['Soulignage'],
 tampon:['Tampon'],explosion:['Boum !'],cinema:['Cinéma'],elegant:['Élégant'],signature:['Signature'],craie:['Craie'],
 machine:['Machine','letters'],vague:['Vague','letters'],rebond:['Rebond','letters'],rotation:['Rotation','letters'],pluie:['Pluie','letters'],flou:['Flou net','letters'],
 cascade:['Cascade','words'],pop:['Pop','words'],volets:['Volets','words'],confettis:['Confettis','letters'],coeur:['Battement'],balance:['Balancier']
};
// ---------- Effets animés dessinés derrière le texte ----------
function startFx(host,kind,title){
 const c=el('canvas',{className:'fx'});host.append(c);
 const x=c.getContext('2d'),rnd=(i,k=1)=>{const v=Math.sin(i*127.1+k*311.7)*43758.5453;return v-Math.floor(v)};
 const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
 let time=.9,prev=0,seen=false,tries=0;
 const dot=(px,py,r,col,a)=>{x.globalAlpha=Math.max(0,Math.min(1,a));x.fillStyle=col;x.beginPath();x.arc(px,py,Math.max(.3,r),0,7);x.fill()};
 const halo=(px,py,r,col,a)=>{const g=x.createRadialGradient(px,py,0,px,py,Math.max(1,r));g.addColorStop(0,col);g.addColorStop(1,'transparent');x.globalAlpha=Math.max(0,Math.min(1,a));x.fillStyle=g;x.fillRect(px-r,py-r,r*2,r*2)};
 function paint(W,H,cx,cy,s){
  const u=Math.min(W,H)/100,many=W<150?.35:1,N=n=>Math.round(n*many);
  x.globalAlpha=1;x.globalCompositeOperation='source-over';x.clearRect(0,0,W,H);
  x.globalCompositeOperation=kind==='fumee'?'source-over':'lighter';x.lineCap='round';
  if(kind==='feux'||kind==='fete')for(let b=0;b<4;b++){
   const T=s/1.8+b/4,n=Math.floor(T),p=T-n;
   const ox=b?W*(.15+.7*rnd(n,b)):cx,oy=b?H*(.12+.6*rnd(n,b+9)):cy,hue=kind==='fete'?rnd(n,b+3)*360:38+rnd(n,b)*12;
   halo(ox,oy,u*30,`hsl(${hue} 100% 60%)`,.35*(1-p));
   for(let i=0;i<N(70);i++){const a=rnd(i,b)*6.283,d=u*(12+38*rnd(i,n+b))*(1-Math.pow(1-p,3)),g=u*18*p*p;
    const px=ox+Math.cos(a)*d,py=oy+Math.sin(a)*d+g;
    x.globalAlpha=1-p;x.strokeStyle=`hsl(${hue} 100% ${60+30*rnd(i,7)}%)`;x.lineWidth=u*.7;x.beginPath();x.moveTo(px,py);x.lineTo(px-Math.cos(a)*u*5*(1-p),py-Math.sin(a)*u*5*(1-p));x.stroke()}
  }
  else if(kind==='flammes')for(let i=0;i<N(150);i++){const p=(s*(.5+rnd(i))+rnd(i,2))%1,px=cx+(rnd(i,3)-.5)*W*.8+Math.sin(s*3+i)*u*3*p;
   halo(px,cy+u*10-p*u*38*(.5+rnd(i,4)),u*(9-7*p),`hsl(${48-46*p} 100% ${62-22*p}%)`,.75*(1-p))}
  else if(kind==='fumee')for(let i=0;i<N(40);i++){const p=(s*(.08+.08*rnd(i))+rnd(i,2))%1,px=cx+(rnd(i,3)-.5)*W*.9+Math.sin(s*.7+i)*u*12;
   halo(px,cy+u*22-p*u*55,u*(10+24*p),`hsl(${220+rnd(i,5)*80} 45% 70%)`,.32*Math.sin(p*3.14))}
  else if(kind==='foudre'){const n=Math.floor(s*6),on=rnd(n)>.35;
   if(on)for(let b=0;b<3;b++){let px=b===2?W:0,py=cy+(rnd(n,b)-.5)*u*50;x.beginPath();x.moveTo(px,py);
    for(let k=1;k<=12;k++){const f=k/12;x.lineTo(px+(cx-px)*f+(rnd(n*k,b)-.5)*u*9,py+(cy-py)*f+(rnd(n+k,b+4)-.5)*u*12)}
    x.globalAlpha=.35;x.strokeStyle='#5b7cff';x.lineWidth=u*3;x.stroke();x.globalAlpha=1;x.strokeStyle='#e6f0ff';x.lineWidth=u*.6;x.stroke()}
   halo(cx,cy,u*40,'#3452d6',on?.5:.15)}
  else if(kind==='energie'){for(let k=0;k<14;k++){x.beginPath();for(let px=0;px<=W;px+=Math.max(4,W/60)){const e=Math.sin(px/W*3.14),y=cy+Math.sin(px/(u*14)+s*(2+rnd(k)*3)+k)*u*14*e*rnd(k,2)+(rnd(k,3)-.5)*u*10*e;px?x.lineTo(px,y):x.moveTo(px,y)}
    x.globalAlpha=.35;x.strokeStyle=`hsl(${295+rnd(k,4)*45} 100% 62%)`;x.lineWidth=u*(.3+rnd(k,5));x.stroke()}
   for(let i=0;i<N(60);i++){const p=(s*.4+rnd(i))%1;dot(p*W,cy+(rnd(i,2)-.5)*u*30,u*.7,'#ffd6ff',Math.sin(p*3.14))}}
  else if(kind==='poussiere')for(let i=0;i<N(170);i++){const p=(s*(.07+.15*rnd(i))+rnd(i,2))%1,px=rnd(i,3)*W+Math.sin(s+i)*u*4,py=p*H,tw=.4+.6*Math.abs(Math.sin(s*3+i));
   dot(px,py,u*(.3+rnd(i,4)),'#ffd56b',tw*Math.sin(p*3.14));if(i%14===0)halo(px,py,u*5,'#ffcf4d',.5*tw)}
  else if(kind==='projecteurs'){for(const side of[-1,1]){const ox=cx+side*W*.35,end=cx+Math.sin(s*1.4+side)*W*.25,g=x.createLinearGradient(ox,0,end,cy+u*20);g.addColorStop(0,'rgba(220,235,255,.75)');g.addColorStop(1,'rgba(220,235,255,0)');
     x.globalAlpha=.8;x.fillStyle=g;x.beginPath();x.moveTo(ox-u*2,0);x.lineTo(ox+u*2,0);x.lineTo(end+u*18,cy+u*20);x.lineTo(end-u*18,cy+u*20);x.fill();halo(ox,u*2,u*9,'#fff',.9)}
   for(let i=0;i<N(50);i++)dot(cx+(rnd(i)-.5)*W*.7,(s*u*4+rnd(i,2)*H)%H,u*.35,'#fff',.6*rnd(i,3))}
  else if(kind==='rayons'){const R=Math.hypot(W,H);for(let i=0;i<18;i++){const a=i*6.283/18+s*.25;x.globalAlpha=.16;x.fillStyle='#ffc23d';x.beginPath();x.moveTo(cx,cy);x.arc(cx,cy,R,a,a+.14);x.fill()}halo(cx,cy,u*45,'#ffb000',.55+.15*Math.sin(s*3))}
  else if(kind==='etoiles')for(let i=0;i<N(90);i++){const px=rnd(i)*W,py=rnd(i,2)*H,tw=Math.pow(Math.abs(Math.sin(s*1.6+i)),3),r=u*(.8+2*rnd(i,3))*tw;
   x.globalAlpha=tw;x.fillStyle=i%3?'#fff':'#ffe38a';x.beginPath();for(let k=0;k<8;k++){const a=k*.785,q=k%2?r*.3:r*1.7;x.lineTo(px+Math.cos(a)*q,py+Math.sin(a)*q)}x.fill()}
  else if(kind==='coeurs')for(let i=0;i<N(30);i++){const p=(s*(.12+.12*rnd(i))+rnd(i,2))%1;x.globalAlpha=Math.sin(p*3.14);x.fillStyle=`hsl(${335+rnd(i,3)*30} 100% 62%)`;x.font=`${u*(4+7*rnd(i,4))}px sans-serif`;x.fillText('♥',rnd(i,5)*W+Math.sin(s*2+i)*u*5,H*(1-p))}
  else if(kind==='neige')for(let i=0;i<N(140);i++){const p=(s*(.05+.1*rnd(i))+rnd(i,2))%1;dot(rnd(i,3)*W+Math.sin(s+i)*u*6,p*H,u*(.3+1.1*rnd(i,4)),'#fff',.85)}
 }
 function frame(ms){
  if(c.isConnected)seen=true;else if(seen||++tries>300)return;
  const dt=prev?Math.min(.05,(ms-prev)/1000):0;prev=ms;
  const W=host.clientWidth,H=host.clientHeight;
  if(W&&H){
   const resized=c.width!==W||c.height!==H;if(resized){c.width=W;c.height=H}
   const paused=host.closest('.paused');if(!paused&&!still)time+=dt;
   if(resized||(!paused&&!still))paint(W,H,title.offsetLeft+title.offsetWidth/2||W/2,title.offsetTop+title.offsetHeight/2||H/2,time)
  }
  requestAnimationFrame(frame)
 }
 requestAnimationFrame(frame)
}
// Les lettres restent groupées par mot pour ne pas couper un mot en fin de ligne
function splitModel(node,text,mode,delay){
 if(!mode){node.append(el('span',{className:'tx',textContent:text}));return}
 let i=0;const piece=s=>{const n=el('span',{className:'l',textContent:s});n.style.animationDelay=(delay+i++*(mode==='words'?.16:.05))+'s';return n};
 for(const w of text.split(/(\s+)/)){
  if(!w.trim()){node.append(w);continue}
  node.append(mode==='words'?piece(w):el('span',{className:'wd'},...[...w].map(piece)))
 }
}
function gallery(sc){
 const grid=el('div',{className:'ac-models'});
 const tile=(id,name)=>{
  const mini=el('div',{className:'copy ac-mini'+(id?' m-'+id:'')}),h=el('h2');splitModel(h,id?'Abc 27':'Simple',MODELS[id]?.[1],.1);mini.append(h);const shot=el('span',{className:'ac-shot'});if(MODELS[id]?.[2])startFx(shot,MODELS[id][2],h);shot.append(mini);
  const b=el('button',{type:'button',className:'ac-tile'+((sc.model||'')===id?' sel':''),'aria-label':name},shot,el('small',{textContent:name}));
  b.onclick=()=>{sc.model=id;grid.querySelectorAll('.ac-tile').forEach(x=>x.classList.toggle('sel',x===b));preview();$('#pvw')?.scrollIntoView({block:'nearest',behavior:'smooth'})};
  return b
 };
 grid.append(tile('','Sans modèle'),...Object.entries(MODELS).map(([id,m])=>tile(id,m[0])));
 const both=el('input',{type:'checkbox',checked:!!sc.modelBody,onchange:e=>{sc.modelBody=e.target.checked;preview()}});
 const every=el('button',{type:'button',className:'ac-btn ghost',textContent:'Appliquer à toutes les séquences',onclick:()=>{for(const s of draft.scenes){s.model=sc.model||'';s.modelBody=!!sc.modelBody}toast('Modèle appliqué à toutes les séquences.')}});
 return el('div',{},el('label',{},'Modèles d\'animation (touchez pour appliquer)'),grid,el('label',{className:'ac-check'},both,' Appliquer aussi à l\'explication'),el('div',{className:'ac-row'},every))
}
function renderScene(stage,sc){
 stage.textContent='';stage.classList.remove('paused');
 if(!sc){stage.append(el('div',{className:'copy',style:'--k:.8;--tc:#fff;--ac:#ffc23d'},el('h2',{textContent:!loaded?'Chargement…':isAdmin()?'Aucune formation pour le moment':'Formation réservée'}),el('p',{textContent:!loaded?'':isAdmin()?'Créez la première dans l\'onglet Admin.':'Saisissez le code que l\'administrateur vous a remis.'})));return}
 if(sc.videoUrl){const v=el('video',{className:'media',src:sc.videoUrl,playsInline:true,controls:true,controlsList:'nodownload',disablePictureInPicture:true,oncontextmenu:e=>e.preventDefault(),preload:'metadata'});const cue=el('div',{id:'cue'});const cues=parseSubs(sc.subs||'');
  v.ontimeupdate=()=>{cue.textContent='';const c=cc&&cues.find(c=>v.currentTime>=c.a&&v.currentTime<=c.b);if(c)cue.append(el('span',{textContent:c.text}))};
  v.onended=()=>{if(playing&&stage.id==='stage')go(idx+1)};v.onplay=()=>{if(stage.id==='stage'){playing=true;label()}};v.onpause=()=>{if(!v.ended&&stage.id==='stage'){playing=false;label()}};
  stage.append(v,cue);return}
 const text=(sc.title||'')+' '+(sc.body||'');
 const tc=/^#[0-9a-f]{6}$/i.test(sc.color)?sc.color:'#ffffff',ac=/^#[0-9a-f]{6}$/i.test(sc.accent)?sc.accent:'#ffc23d';
 const light=!sc.imageUrl&&lum(tc)<.5;
 if(sc.imageUrl){stage.append(el('img',{className:'media',src:sc.imageUrl,alt:''}),el('div',{className:'shade'}))}
 else{const c=el('canvas',{width:800,height:stage.clientWidth>stage.clientHeight?450:1000});const th=themes.find(q=>q.re.test(text))||themes[4];bg={c,h:th.h,m:BGS[sc.bg]&&sc.bg!=='auto'?sc.bg:th.m,light};stage.append(c);draw(0)}
 const anim=ANIMS[sc.anim]?sc.anim:'rise';
 const model=Object.hasOwn(MODELS,sc.model)?sc.model:'';
 const box=el('div',{className:model?'copy m-'+model+(sc.modelBody?' m-both':''):'copy a-'+anim});box.style.setProperty('--k',SIZES[sc.size]||1);box.style.setProperty('--tc',sc.imageUrl&&lum(tc)<.5?'#ffffff':tc);box.style.setProperty('--ac',ac);
 if(ICONS[sc.icon]){const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),p=document.createElementNS(ns,'path');svg.setAttribute('viewBox','0 0 24 24');p.setAttribute('d',ICONS[sc.icon]);p.setAttribute('pathLength','100');svg.append(p);box.append(svg)}
 const h=el('h2'),p=el('p');if(model){splitModel(h,sc.title||'',MODELS[model][1],.15);splitModel(p,sc.body||'',sc.modelBody?MODELS[model][1]&&'words':'',.7)}
 else{splitInto(h,sc.title||'',anim,.15);splitInto(p,sc.body||'',anim,.7)}
 if(model&&MODELS[model][2])startFx(stage,MODELS[model][2],h);
 box.append(h,el('div',{className:'rule'}),p);stage.append(box);
 /* réduit le texte s'il déborde */
 let k=SIZES[sc.size]||1;for(let i=0;i<12&&box.clientHeight&&box.scrollHeight>box.clientHeight+2;i++){k*=.9;box.style.setProperty('--k',k)}
}

/* ---------- Sous-titres SRT / VTT ---------- */
function parseSubs(s){
 const sec=x=>x.replace(',','.').split(':').reduce((a,v)=>a*60+parseFloat(v),0);
 return s.replace(/\r/g,'').split(/\n\s*\n/).map(b=>{const l=b.split('\n'),i=l.findIndex(x=>x.includes('-->'));if(i<0)return null;const[a,c]=l[i].split('-->');return{a:sec(a.trim()),b:sec(c.trim().split(' ')[0]),text:l.slice(i+1).join('\n').replace(/<[^>]*>/g,'')}}).filter(Boolean)
}

/* ---------- Lecture ---------- */
const dur=sc=>Math.min(60,Math.max(3,+sc.seconds||6));
const scenes=()=>cur?.scenes||[];
function label(){$('#play').textContent=playing?'Pause':'Lire'}
function go(i){
 const n=scenes().length;
 if(n&&i>=n){idx=n-1;t=dur(scenes()[idx]);pause();bars();toast('Formation terminée. Choisissez la suivante dans la Bibliothèque.');return}
 idx=Math.max(0,i);t=0;renderScene($('#stage'),scenes()[idx]);
 const v=$('#stage video');if(playing){if(v)v.play().catch(()=>{});else speak()}else $('#stage').classList.toggle('paused',false);
 bars()
}
function speak(){if(!('speechSynthesis'in window))return;speechSynthesis.cancel();const sc=scenes()[idx];if(voice&&sc&&!sc.videoUrl){const u=new SpeechSynthesisUtterance((sc.title||'')+'. '+(sc.body||''));u.lang='fr-FR';speechSynthesis.speak(u)}}
function play(){if(!cur)return;playing=true;label();if(t>=dur(scenes()[idx]||{})&&idx===scenes().length-1)return go(0);$('#stage').classList.remove('paused');const v=$('#stage video');if(v)v.play().catch(()=>{});else speak()}
function pause(){playing=false;label();$('#stage').classList.add('paused');$('#stage video')?.pause();window.speechSynthesis?.cancel()}
function bars(){
 const b=$('#bars');if(b.children.length!==scenes().length){b.textContent='';scenes().forEach((_,i)=>b.append(el('button',{'aria-label':'Séquence '+(i+1),onclick:()=>go(i)},el('i',{},el('u')))))}
 [...b.children].forEach((c,i)=>{const v=$('#stage video');let f=i<idx?1:i>idx?0:v?(v.currentTime/v.duration||0):t/dur(scenes()[i]);c.querySelector('u').style.width=Math.min(100,f*100)+'%'})
}
function tick(ms){
 const d=Math.min(.1,(ms-last)/1000);last=ms;
 if(drawer.classList.contains('open')){
  if(!matchMedia('(prefers-reduced-motion:reduce)').matches||!ms)draw(ms);
  if(view==='watch'&&cur){if(playing&&!$('#stage video')){t+=d;const talking=voice&&window.speechSynthesis?.speaking;if(t>=dur(scenes()[idx])&&!talking)go(idx+1)}bars()}
 }
 requestAnimationFrame(tick)
}
requestAnimationFrame(tick);
function choose(f){cur=f;idx=0;t=0;$('#vt').textContent=f?.title||'';$('#vd').textContent=f?[f.category,f.description].filter(Boolean).join(' · '):'';$('#bars').textContent='';go(0)}
$('#play').onclick=()=>playing?pause():play();
$('#prev').onclick=()=>go(idx-1);$('#next').onclick=()=>go(Math.min(idx+1,scenes().length-1));
$('#cc').onclick=e=>{cc=!cc;e.target.textContent='Sous-titres : '+(cc?'oui':'non');e.target.setAttribute('aria-pressed',cc);const c=$('#cue');if(c&&!cc)c.textContent=''};
$('#voice').onclick=e=>{voice=!voice;e.target.textContent='Voix : '+(voice?'oui':'non');e.target.setAttribute('aria-pressed',voice);if(playing)speak();else window.speechSynthesis?.cancel()};
if(!('speechSynthesis'in window))$('#voice').hidden=true;
// Plein écran : le diaporama démarre seul ; toucher l'écran met en pause ou reprend
const fullStage=()=>document.fullscreenElement===$('#stage');
let wake=null;
async function keepAwake(){
 try{if(fullStage()&&playing){if(!wake||wake.released)wake=await navigator.wakeLock?.request('screen')}else{await wake?.release();wake=null}}catch{}
}
$('#full').onclick=async()=>{
 if(!cur)return;
 const refused=()=>toast('Plein écran indisponible sur cet appareil.'),stage=$('#stage');
 if(!stage.requestFullscreen)return refused();
 try{await stage.requestFullscreen()}catch{return refused()}
 // la séquence est redessinée à la taille de l'écran
 playing=true;label();
 if(idx===scenes().length-1&&t>=dur(scenes()[idx]))idx=0;
 go(idx);keepAwake()
};
$('#stage').addEventListener('click',e=>{
 if(!fullStage()||e.target.closest('video'))return;
 playing?pause():play();keepAwake()
});
document.addEventListener('fullscreenchange',()=>{if(cur&&view==='watch'&&!fullStage())go(idx);keepAwake()});

/* ---------- Navigation et bibliothèque ---------- */
function show(v){
 view=v;for(const s of['watch','lib','admin'])$('#'+s).hidden=s!==v;
 root.querySelectorAll('.ac-nav[data-v]').forEach(b=>b.setAttribute('aria-current',b.dataset.v===v));
 if(v!=='watch')pause();else go(idx);
 if(v==='lib')library();if(v==='admin'){admin();if(isAdmin())loadCodes()}
 gate();
}
root.querySelectorAll('.ac-nav[data-v]').forEach(b=>b.onclick=()=>show(b.dataset.v));
function library(){
 const q=$('#search').value.toLowerCase(),g=$('#cards');g.textContent='';
 const found=list.filter(f=>(f.title+' '+f.category+' '+f.description).toLowerCase().includes(q));
 for(const f of found){const th=themes.find(t=>t.re.test(f.title+' '+f.description))||themes[4];
  g.append(el('button',{className:'ac-card'+(cur?.id===f.id?' sel':''),onclick:()=>{cur=null;view='watch';choose(f);show('watch');play()}},
   el('div',{className:'th',textContent:f.category||'Formation',style:`background:linear-gradient(135deg,hsl(${th.h} 55% 18%),hsl(${th.h+45} 70% 42%))`}),
   el('div',{},el('b',{textContent:f.title||'Sans titre'}),el('small',{textContent:(f.scenes?.length||0)+' séquence(s)'}))))}
 if(!found.length)g.append(el('p',{className:'hint',textContent:list.length?'Aucun résultat. Essayez un autre mot.':isAdmin()?'La bibliothèque est vide pour le moment.':'Saisissez votre code dans l\'onglet Regarder.'}))
}
$('#search').oninput=library;

/* ---------- Administration ---------- */
const newScene=()=>({title:'Votre titre',body:'Votre explication.',size:'Moyen',color:'#ffffff',accent:'#ffc23d',anim:'rise',bg:'auto',icon:'aucune',seconds:6});
function field(label,obj,key,type='text',opts){
 let c;
 if(type==='select'){c=el('select');for(const[v,n]of Object.entries(opts))c.append(el('option',{value:v,textContent:n}))}
 else if(type==='area')c=el('textarea',{rows:3});else c=el('input',{type});
 c.value=obj[key]??'';c.oninput=()=>{obj[key]=c.value;preview()};
 return el('label',{},label,c)
}
let pv;function preview(){clearTimeout(pv);pv=setTimeout(()=>{const s=$('#pvw');if(s)renderScene(s,draft?.scenes[sceneI])},350)}
function fileField(label,accept,done){
 const i=el('input',{type:'file',accept});i.onchange=async()=>{const f=i.files[0];if(!f)return;await done(f);i.value=''};return el('label',{},label,i)
}
let codes=null,members=[],codeForm={formationId:'all',duration:'semaine',memberId:'all'};
const day=t=>new Date(t).toLocaleString('fr-FR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
async function loadCodes(){try{const r=await apiCall('GET','/api/formations-codes');codes=r.codes;members=r.members;if(view==='admin'&&!draft)admin()}catch(e){toast(e.message)}}
const message=c=>`Bonjour ${c.member}, voici votre code personnel pour la formation « ${c.formation} » sur Le Ba Bembe : ${c.code}. Il expire le ${day(c.expiresAt)}. Ne le partagez pas.`;
async function copy(text){try{await navigator.clipboard.writeText(text);toast('Copié.')}catch{toast('Copie impossible sur cet appareil.')}}
function codePanel(){
 const pick=(label,key,options)=>{const s=el('select');for(const[v,n]of options)s.append(el('option',{value:v,textContent:n}));s.value=codeForm[key];if(!s.value){s.selectedIndex=0;codeForm[key]=s.value}s.onchange=()=>codeForm[key]=s.value;return el('label',{},label,s)};
 const make=el('button',{type:'button',className:'ac-btn gold',textContent:'Générer les codes'});
 make.onclick=async()=>{make.disabled=true;try{const r=await apiCall('POST','/api/formations-codes',codeForm);codes=r.codes;admin();toast(r.created+' code(s) généré(s).')}catch(e){make.disabled=false;toast(e.message)}};
 const box=el('div',{className:'ac-box'},el('b',{textContent:'🔑 Codes d\'accès'}),
  el('div',{className:'ac-two'},pick('Formation','formationId',[['all','Toutes les formations'],...list.map(f=>[f.id,f.title])]),pick('Durée','duration',[['jour','1 jour (24 h)'],['semaine','1 semaine'],['mois','1 mois (30 jours)']]),pick('Pour','memberId',[['all','Tous les membres (un code chacun)'],...members.map(m=>[m.id,m.name])])),
  el('div',{className:'ac-row'},make));
 if(!codes){box.append(el('p',{className:'hint',textContent:'Chargement des codes…'}));return box}
 const active=codes.filter(c=>!c.expired);
 const search=el('input',{type:'search',placeholder:'Chercher un membre','aria-label':'Chercher un membre'}),rows=el('div');
 const draw=()=>{rows.textContent='';for(const c of codes.filter(c=>c.member.toLowerCase().includes(search.value.toLowerCase())).slice(0,50)){
  let armed=false;const del=el('button',{type:'button',className:'ac-btn danger',textContent:'Retirer'});
  del.onclick=async()=>{if(!armed){armed=true;del.textContent='Confirmer';return}try{codes=(await apiCall('DELETE','/api/formations-codes/'+encodeURIComponent(c.id))).codes;admin()}catch(e){toast(e.message)}};
  const phone=c.phone.replace(/\D/g,'');
  rows.append(el('div',{className:'ac-code'},el('b',{textContent:c.member}),el('code',{textContent:c.code}),
   el('small',{textContent:c.formation+' · '+(c.expired?'Expiré':(c.usedAt?'Activé':'Pas encore utilisé')+', expire le '+day(c.expiresAt))}),
   el('div',{className:'ac-row'},c.expired?null:el('button',{type:'button',className:'ac-btn ghost',textContent:'Copier',onclick:()=>copy(message(c))}),
    !c.expired&&c.phone.startsWith('+')?el('a',{className:'ac-btn ghost',textContent:'WhatsApp',target:'_blank',rel:'noopener',href:`https://wa.me/${phone}?text=${encodeURIComponent(message(c))}`}):null,del)))}};
 search.oninput=draw;draw();
 box.append(el('p',{className:'hint',textContent:active.length+' code(s) en cours, dont '+active.filter(c=>c.usedAt).length+' activé(s).'}),codes.length?search:'',rows);
 return box
}
async function upload(file,sc,kind){
 try{
  const{uploadUrl,fields,maxMb}=await apiCall('POST','/api/formations-sign',{kind});
  if(file.size>maxMb*1048576)return toast(`Fichier trop lourd : ${maxMb} Mo maximum.`);
  const form=new FormData();Object.entries(fields).forEach(([k,v])=>form.append(k,v));form.append('file',file);
  const r=await sendToCloud(uploadUrl,form,p=>toast(`Envoi : ${p} % (gardez la page ouverte)`));
  for(const k of['imageId','imageUrl','videoId','videoUrl'])delete sc[k];
  sc[kind+'Id']=r.public_id;sc[kind+'Url']=r.secure_url;toast('Fichier ajouté. Pensez à enregistrer.');admin()
 }catch(e){toast('Envoi refusé : '+e.message)}
}
function admin(){
 const a=$('#admin');a.textContent='';
 if(!draft){
  const top=el('div',{className:'ac-box'},el('button',{className:'ac-btn gold',textContent:'Nouvelle formation',onclick:()=>{draft={title:'',category:'',description:'',scenes:[newScene()]};sceneI=0;admin()}}));
  {const idea=el('textarea',{rows:3,placeholder:'Ex. : accueillir un nouveau client avec professionnalisme'});
   const b=el('button',{className:'ac-btn ghost',textContent:'Créer le montage avec l\'IA'});b.onclick=()=>generate(idea.value.trim(),b);
   top.append(el('label',{},'Décrivez votre idée, l\'IA écrit et met en scène les séquences',idea),el('div',{className:'ac-row'},b))}
  a.append(codePanel(),top);
  for(const f of list){let armed=false;const del=el('button',{className:'ac-btn danger',textContent:'Supprimer'});
   del.onclick=async()=>{if(!armed){armed=true;del.textContent='Confirmer la suppression';return}try{list=(await apiCall('DELETE','/api/formations/'+encodeURIComponent(f.id))).formations;draft=null;refresh();admin();toast('Formation supprimée.')}catch(e){toast('Suppression impossible : '+e.message)}};
   a.append(el('div',{className:'ac-box'},el('b',{textContent:f.title}),el('div',{className:'ac-row'},el('button',{className:'ac-btn ghost',textContent:'Modifier',onclick:()=>{draft=JSON.parse(JSON.stringify(f));draft.scenes=draft.scenes?.length?draft.scenes:[newScene()];sceneI=0;admin()}}),del)))}
  return
 }
 sceneI=Math.min(sceneI,draft.scenes.length-1);const sc=draft.scenes[sceneI];
 const info=el('div',{className:'ac-box'},field('Titre de la formation',draft,'title'),field('Catégorie',draft,'category'),field('Description',draft,'description','area'));
 const chips=el('div',{className:'ac-row'});draft.scenes.forEach((_,i)=>chips.append(el('button',{className:'ac-btn '+(i===sceneI?'gold':'ghost'),textContent:i+1,onclick:()=>{sceneI=i;admin()}})));
 chips.append(el('button',{className:'ac-btn ghost',textContent:'+ Séquence',onclick:()=>{draft.scenes.push(newScene());sceneI=draft.scenes.length-1;admin()}}));
 const move=d=>{const j=sceneI+d;if(j<0||j>=draft.scenes.length)return;[draft.scenes[sceneI],draft.scenes[j]]=[draft.scenes[j],sc];sceneI=j;admin()};
 const stageBox=el('div',{id:'pvw'});
 const ed=el('div',{className:'ac-box'},chips,el('div',{className:'ac-row'},stageBox),
  gallery(sc),field('Titre affiché',sc,'title'),field('Texte',sc,'body','area'),
  el('div',{className:'ac-two'},field('Taille du texte',sc,'size','select',Object.fromEntries(Object.keys(SIZES).map(k=>[k,k]))),field('Animation',sc,'anim','select',ANIMS),field('Couleur du texte',sc,'color','color'),field('Couleur d\'accent',sc,'accent','color'),field('Fond',sc,'bg','select',BGS),field('Illustration',sc,'icon','select',Object.fromEntries(Object.keys(ICONS).map(k=>[k,k]))),field('Durée (secondes)',sc,'seconds','number')),
  fileField('Image (remplace le fond animé)','image/png,image/jpeg,image/webp',f=>upload(f,sc,'image')),
  fileField('Vidéo MP4 ou WebM (100 Mo max.)','video/mp4,video/webm',f=>upload(f,sc,'video')),
  fileField('Sous-titres (.srt ou .vtt)','.srt,.vtt',async f=>{const s=await f.text();if(!parseSubs(s).length)return toast('Aucun sous-titre reconnu dans ce fichier.');if(s.length>50000)return toast('Fichier de sous-titres trop long.');sc.subs=s;admin();toast('Sous-titres ajoutés.')}),
  field('Ou écrivez les sous-titres (format SRT)',sc,'subs','area'),
  el('div',{className:'ac-row'},
   el('button',{className:'ac-btn ghost',textContent:'Monter',onclick:()=>move(-1)}),el('button',{className:'ac-btn ghost',textContent:'Descendre',onclick:()=>move(1)}),
   sc.imageUrl||sc.videoUrl?el('button',{className:'ac-btn ghost',textContent:'Retirer le média',onclick:()=>{for(const k of['imageId','imageUrl','videoId','videoUrl'])delete sc[k];admin()}}):null,
   draft.scenes.length>1?el('button',{className:'ac-btn danger',textContent:'Supprimer la séquence',onclick:()=>{draft.scenes.splice(sceneI,1);admin()}}):null));
 const save=el('button',{className:'ac-btn gold',textContent:'Enregistrer'});
 save.onclick=async()=>{if(!draft.title.trim())return toast('Donnez un titre à la formation.');save.disabled=true;
  const{id,...data}=draft;
  try{list=(await apiCall(id?'PUT':'POST','/api/formations'+(id?'/'+encodeURIComponent(id):''),data)).formations;draft=null;refresh();admin();toast('Formation enregistrée.')}
  catch(e){save.disabled=false;toast('Enregistrement impossible : '+e.message)}};
 a.append(info,ed,el('div',{className:'ac-row'},save,el('button',{className:'ac-btn ghost',textContent:'Annuler',onclick:()=>{draft=null;admin()}})));
 stageBox.style.width='100%';renderScene(stageBox,sc)
}
async function generate(idea,btn){
 if(!idea)return toast('Décrivez d\'abord votre idée.');
 btn.disabled=true;btn.textContent='Création en cours…';
 try{draft=(await apiCall('POST','/api/formations-ai',{idea})).formation;sceneI=0;admin();toast('Montage prêt. Relisez-le puis enregistrez.')}
 catch(e){btn.disabled=false;btn.textContent='Créer le montage avec l\'IA';toast(e.message)}
}
function refresh(){
 const same=cur&&list.find(f=>f.id===cur.id);
 if(!same||JSON.stringify(same)!==JSON.stringify(cur)){cur=null;const f=same||list[0];if(f){if(view==='watch'&&drawer.classList.contains('open'))choose(f);else{cur=f;idx=0;t=0;$('#vt').textContent=f.title;$('#vd').textContent=[f.category,f.description].filter(Boolean).join(' · ');$('#bars').textContent=''}}else{$('#vt').textContent=$('#vd').textContent='';$('#bars').textContent='';if(view==='watch')go(0)}}
 if(view==='lib')library();if(view==='admin'&&!draft)admin()
}
function gate(){
 const g=$('#gate');g.hidden=isAdmin()||view!=='watch';
 const end=cur?.expiresAt;$('#gateInfo').textContent=end?'Accès ouvert jusqu\'au '+day(end)+'.':'';
}
$('#gate').onsubmit=async e=>{e.preventDefault();const i=$('#acadCode');if(!i.value.trim())return;
 try{const r=await apiCall('POST','/api/formations-code',{code:i.value});i.value='';list=r.formations;refresh();gate();toast('Accès ouvert jusqu\'au '+day(r.expiresAt)+'.')}
 catch(err){toast(err.message)}};
// à l'expiration, la formation se ferme même si le volet est resté ouvert
setInterval(()=>{if(!isAdmin()&&drawer.classList.contains('open')&&list.some(f=>f.expiresAt<=Date.now())){pause();load()}},15000);
// ---------- Guide de première visite ----------
const STEPS=()=>[
 ['👋','Bienvenue à l\'Académie Ba Bembe','C\'est ici que la communauté apprend ensemble, avec des formations animées et des vidéos.'],
 ...(isAdmin()?[['⚙️','Vous êtes administrateur','Dans l\'onglet Admin, créez vos formations, puis générez un code personnel pour chaque membre : 24 h, une semaine ou un mois.']]
  :[['🔑','Votre code personnel','Demandez votre code à l\'administrateur, tapez-le dans l\'onglet Regarder, puis touchez « Valider le code ». Il ne marche que sur votre compte et il expire.']]),
 ['▶️','Regarder','Touchez « Lire ». Les flèches changent de séquence. Vous pouvez activer les sous-titres, la voix et le plein écran.'],
 ['📚','Choisir','La Bibliothèque regroupe vos formations ouvertes. Touchez-en une pour la lancer.'],
 ['↔️','Ouvrir et fermer','La ligne noire au bord droit ouvre l\'Académie. Le bouton ✕ la ferme. Le bouton ? réaffiche ce guide.']];
const seenKey=()=>'acadGuide-'+(currentUser?.id||'');
function guide(i){
 const g=$('#acadGuide'),steps=STEPS(),[icon,title,body]=steps[i],end=i===steps.length-1;
 const done=()=>{g.hidden=true;try{localStorage.setItem(seenKey(),'1')}catch{}};
 const next=el('button',{type:'button',className:'ac-btn gold',textContent:end?'J\'ai compris':'Suivant',onclick:()=>end?done():guide(i+1)});
 g.textContent='';g.hidden=false;
 g.append(el('div',{className:'ac-sheet'},el('div',{className:'ac-icon',textContent:icon}),el('h3',{textContent:title}),el('p',{textContent:body}),
  el('div',{className:'ac-dots'},...steps.map((_,k)=>el('i',{className:k===i?'on':''}))),
  el('div',{className:'ac-row'},i?el('button',{type:'button',className:'ac-btn ghost',textContent:'Retour',onclick:()=>guide(i-1)}):el('button',{type:'button',className:'ac-btn ghost',textContent:'Passer',onclick:done}),next)));
 next.focus({preventScroll:true})
}
function firstVisit(){let seen=false;try{seen=localStorage.getItem(seenKey())}catch{}if(!seen)guide(0)}
$('#help').onclick=()=>{pause();guide(0)};
async function load(){
 // un autre membre a pu se connecter sur ce téléphone
 root.querySelector('[data-v=admin]').hidden=currentUser?.role!=='admin';
 try{list=(await apiCall('GET','/api/formations')).formations;loaded=true;refresh();gate()}
 catch(e){loaded=true;toast('Impossible de lire les formations : '+e.message);if(view==='watch')go(0)}
}
})();
