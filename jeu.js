{
/* ---------- Petits outils ---------- */
const $=s=>document.querySelector(s),app=$("#app");
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
const rnd=n=>Math.floor(Math.random()*n);
const mix=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=rnd(i+1);[a[i],a[j]]=[a[j],a[i]]}return a};
const load=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}};
const save=(k,v)=>{try{v===null?localStorage.removeItem(k):localStorage.setItem(k,JSON.stringify(v))}catch{}};
const clean=(s,n)=>String(s??"").replace(/\s+/g," ").trim().slice(0,n);
const pl=(n,w)=>n+" "+w+(n>1?"s":"");
const nb=n=>n.toLocaleString("fr-FR");
const MAX=40,PRET=3500,SUITE=9000;

/* ---------- Règles (tournent sur l'ordi de l'owner) ---------- */
const newGame=code=>({code,v:1,at:Date.now(),seq:1,phase:"lobby",players:[],round:0,queue:[],votes:{},set:{themes:["80"],n:10,dur:20,auto:true,fond:true,niv:2,...load("bl-set")}});
/* Un film ou une série peut avoir plusieurs extraits : chacun compte, mais le tirage ne reprend une œuvre qu'une fois toutes les autres passées */
const dispo=set=>new Set(set.themes.flatMap(k=>THEMES[k].l.map(s=>s[1]+s[2]))).size;
const total=set=>Math.min(set.n,dispo(set));

/* Difficulté : 1 = réponses bien différentes et extraits les plus connus, 2 = réponses pièges,
   3 = pièges les plus proches, sans le nom de l'artiste, et extraits moins connus des films et séries */
const NIVEAUX=[[1,"Facile","Des réponses bien différentes et les extraits les plus connus."],[2,"Normal","Des réponses qui se ressemblent, pour te piéger."],[3,"Difficile","Les pièges les plus proches, sans le nom de l'artiste, et des extraits moins connus pour les films, séries et dessins animés."]];
const niveau=set=>NIVEAUX.find(x=>x[0]===set.niv)||NIVEAUX[1];
const nu=x=>x.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/^(les?|la|the|l')\s*/,"").replace(/[^a-z0-9]/g,"");
/* Facile : même thème, mais ni un piège prévu, ni le même artiste, ni la même saga ; pour les œuvres, un autre genre d'abord */
function loin(k,s){
 const non=new Set((s[7]||[]).flat().map(x=>x.split("|")[0])),arts=new Set([s[2]]),debuts=new Set([nu(s[1]).slice(0,6)]),out=[],l=mix(THEMES[k].l);
 for(const x of[...l.filter(x=>s[6]?x[3]===s[3]:x[3]!==s[3]),...l]){if(out.length===3)break;const d=nu(x[1]).slice(0,6);
  if(!non.has(x[1])&&!arts.has(x[2])&&!debuts.has(d)){arts.add(x[2]);debuts.add(d);out.push([x[1],x[6]?x[2]:""])}}
 return out}

/* Trois mauvaises réponses qui ressemblent à la bonne : un des jeux de pièges préparés pour cette chanson, tiré au hasard */
function propositions(k,s,niv=2){
 const lib=x=>[x[1],x[6]&&niv<3?x[2]:""],vu=new Set([s[1]]),out=[],jeux=s[7]||[],pieges=niv===1?loin(k,s):(niv===3?jeux:mix(jeux)).slice(0,1).flatMap(g=>(niv===3?g:mix(g)).map(x=>x.split("|"))).map(([t,a])=>[t,niv<3?a:""]);
 for(const[t,a=""]of[...pieges,...mix(THEMES[k].l.filter(x=>x[3]===s[3])).map(lib),...mix(THEMES[k].l).map(lib)]){if(out.length===3)break;if(!vu.has(t)){vu.add(t);out.push([t,a])}}
 const o=mix([lib(s),...out]);return{o,ok:o.findIndex(x=>x[0]===s[1])}}

/* Tire les chansons en alternant les thèmes ; celles déjà passées sur cet ordi reviennent en dernier */
function tirage(set){
 const vu=load("bl-vu")||[],pile=mix(set.themes).map(k=>{
  /* Le premier extrait d'une œuvre est le plus connu : d'abord en facile, en dernier en difficile */
  const l=THEMES[k].l,un=new Map;for(const s of l)if(!s[6]&&!un.has(s[1]))un.set(s[1],s);
  const apres=s=>s[6]||set.niv===2?0:set.niv===3?+(un.get(s[1])===s):+(un.get(s[1])!==s),deja=s=>+vu.includes(s[0]);
  return mix(l).sort((a,b)=>deja(a)-deja(b)||apres(a)-apres(b)||vu.indexOf(a[0])-vu.indexOf(b[0])).map(s=>[k,s])});
 const q=[],pris=new Set,reste=pile.map(()=>[]),n=total(set);
 for(const[tas,cle]of[[pile,s=>s[1]+(s[6]?s[2]:"")],[reste,s=>s[1]+s[2]]])
  while(q.length<n&&tas.some(p=>p.length))for(const[i,p]of tas.entries()){if(q.length>=n)break;
   while(p.length){const[k,s]=p.shift(),c=cle(s);if(!pris.has(c)){pris.add(c).add(s[1]+s[2]);q.push({k,s,...propositions(k,s,set.niv)});break}if(tas===pile)reste[i].push([k,s])}}
 return mix(q)}

const points=(t,dur)=>Math.round(1000*(1-Math.min(1,Math.max(0,t/dur))/2)); // 1000 tout de suite, 500 à la dernière seconde
const pos=(ps,p)=>1+ps.filter(q=>q.score>p.score).length; // ex æquo au même rang
const classe=ps=>[...ps].sort((a,b)=>b.score-a.score||a.id-b.id);

/* Le thème de la chanson en cours, quand la partie en mélange plusieurs */
const themeManche=g=>g.set.themes.length>1&&["ready","play","reveal"].includes(g.phase)&&g.queue[g.round]?THEMES[g.queue[g.round].k].n:"";

const toutes=set=>set.themes.length===visibles().length;
/* Ce que voient les téléphones : la bonne réponse n'y est qu'à la révélation */
function pub(g){
 const c=g.queue[g.round],s={v:g.v,at:Date.now(),phase:g.phase,round:g.round,total:g.queue.length||total(g.set),themes:toutes(g.set)?["Tous les thèmes"]:g.set.themes.map(k=>THEMES[k].n),
  dur:g.set.dur*1000,left:Math.max(0,fin-Date.now()),players:g.players.map(({id,name,av,score,serie})=>({id,name,av,score,serie}))};
 s.theme=themeManche(g);
 if(["play","reveal"].includes(g.phase)){s.o=c.o;s.voted=Object.keys(g.votes).map(Number)}
 if(g.phase==="reveal"){s.ok=c.ok;s.votes=g.votes;s.detail=c.s[2];s.oeuvre=!c.s[6]}
 return s}

/* ---------- L'atelier : les thèmes créés par l'owner, gardés sur cet ordi ---------- */
const PERSO=load("bl-themes")||{},MAXT=30;for(const[k,t]of Object.entries(PERSO))if(t?.l?.length)THEMES[k]=t;
/* Les listes retirées de l'écran des réglages : cachées sur cet ordi, jamais effacées */
let CACHES=(load("bl-caches")||[]).filter(k=>THEMES[k]),tri=false,sur="";
const visibles=()=>Object.keys(THEMES).filter(k=>!CACHES.includes(k));
const RAYONS=[["Époques","60 70 80 90 2000 2010 2020"],["Chansons françaises","fr60 fr70 fr80 fr90 fr2000 fr2010 fr2020 variete rockfr rap"],["Films","film f60 f70 f80 f90 f2000 f2010 f2020 heros horreur comedie"],["Séries","serie s60 s70 s80 s90 s2000 s2010 s2020"],["Dessins animés et jeux","dessin disney anime tele d60 d70 d80 d90 d2000 d2010 d2020 enfants jeu"],["Styles","rock punk indie disco soul rnb rapus electro dance90 country latino italien afro reggae kpop jazz classique"],["Ambiances","fete ete viral slow duo bands noel eurovision"]].map(([n,l])=>[n,l.split(" ")]);
const rayons=()=>{const v=visibles(),r=RAYONS.map(([n,l])=>[n,l.filter(k=>v.includes(k))]),mis=new Set(RAYONS.flatMap(x=>x[1])),a=v.filter(k=>!mis.has(k)),mes=a.filter(k=>PERSO[k]),autres=a.filter(k=>!PERSO[k]);return[["Mes thèmes",mes],...r,["Autres",autres]].filter(x=>x[1].length)};
const EXEMPLES=["Rock français","Goldman, Balavoine et Cabrel","Chansons tristes","Rap US des années 2010 sans Drake","Génériques manga","Zouk"];
let at={v:0,mode:"liste"},fab=0;
const garderThemes=()=>{save("bl-themes",PERSO);return Object.keys(load("bl-themes")||{}).join()===Object.keys(PERSO).join()};
const atelier=o=>{Object.assign(at,o);at.v++;if(screen==="atelier")render()};
async function fabriquer(){
 const phrase=clean(draft.demande,160);if(!phrase)return atelier({err:"Écris d'abord ce que tu veux écouter."});
 if(Object.keys(PERSO).length>=MAXT)return atelier({err:`Tu as déjà ${MAXT} thèmes : supprimes-en un d'abord.`});
 const my=++fab;atelier({mode:"cours",err:"",etape:"Je lis ta demande",part:0,phrase});
 try{const r=await ATELIER.creer(phrase,(etape,part)=>{at.etape=etape;at.part=Math.max(at.part,part);const e=$("#etape"),b=$("#avance");if(e&&e.textContent!==etape)e.textContent=etape;if(b)b.style.transform=`scaleX(${at.part})`},()=>my===fab);
  if(my!==fab)return;draft.nomt=nomLibre(r.n);atelier({mode:"fini",neuf:r,liste:false})}
 catch(e){if(my===fab)atelier({mode:"liste",err:e instanceof ATELIER.Souci?e.message:"La création a échoué. Réessaie dans un instant."})}}
const nomLibre=(n,sauf)=>{const pris=Object.entries(THEMES).filter(([k])=>k!==sauf).map(([,t])=>t.n.toLowerCase());let x=n,i=2;while(pris.includes(x.toLowerCase()))x=n.slice(0,25)+" "+i++;return x};
const chansonsDe=l=>`<ul class="titres">${l.map((s,i)=>`<li><span><b>${esc(s[1])}</b> ${esc(s[2])}</span>${btn("retirer","Retirer","txt",i,`aria-label="Retirer ${esc(s[1])}" ${l.length<=ATELIER.MIN?"disabled":""}`)}</li>`).join("")}</ul>`;

/* ---------- Session ---------- */
let role=null; // "host" | "player"
let G=null,S=null,moi=0,salon=null,run=0,fin=0,debut=0,pend=null,hostUp=true,err="",screen="home",timer,joinT=0,essais=0,muet=false,rangs={};
const ME=load("bl-me")||{},draft={name:ME.name||"",code:"",demande:"",nomt:""};
if(!ME.sec)ME.sec=rid(16);if(!PELUCHES.ok(ME.av))ME.av=PELUCHES.hasard();save("bl-me",ME);
const vue=new URLSearchParams(location.search).get("vue"); // ?vue=ordi ou ?vue=tel pour forcer l'affichage
const TEL=window.TEL??(vue?vue==="tel":/^#[A-Za-z0-9]{6}$/.test(location.hash)||matchMedia("(max-width:760px),(pointer:coarse) and (max-width:1100px)").matches);
const bar=t=>{$("#net").textContent=t};
const statut=()=>bar(!salon?"":!salon.up?"Connexion perdue, on se reconnecte…":role==="player"&&!hostUp?"L'ordi de l'owner est déconnecté, on l'attend…":"");
let lock;const awake=async()=>{try{if(role&&(!lock||lock.released))lock=await navigator.wakeLock.request("screen")}catch{}};
document.addEventListener("visibilitychange",()=>{if(!document.hidden)reveil()});
const reveil=()=>{salon?.sonde();awake()};for(const e of["online","pageshow","focus"])addEventListener(e,reveil);navigator.connection?.addEventListener?.("change",reveil);
const secure=()=>{if(crypto.subtle)return true;role=null;screen="home";err="Le jeu a besoin d'une adresse en https://.";render();return false};

/* ---------- Owner ---------- */
let envoi;
function push(){clearTimeout(envoi);envoi=0;if(salon?.up)salon.tx("/state",JSON.stringify(pub(G)),true)}
function commit(doux){G.v++;G.at=Date.now();save("bl-host",G);if(doux)envoi||=setTimeout(push,120);else push();render()}
const adieu=(sec,m)=>salon.tx("/p/"+sec,JSON.stringify(m));

async function host(resume){
 if(!secure())return;role="host";err="";screen="wait";render();const my=++run;
 const lettres=Object.keys(BROKERS);
 G=resume||newGame(lettres[essais%lettres.length]+rid(5));G.set.themes=G.set.themes.filter(k=>THEMES[k]&&!CACHES.includes(k));tri=false;sur="";
 const d=await derive(G.code);if(my!==run)return;
 if(!resume)timer=setTimeout(()=>{run++;salon?.end();salon=G=null;role=null;if(++essais%lettres.length)host();else{screen="home";err="Impossible de joindre le relais de jeu. Vérifie ta connexion.";bar("");render()}},7000);
 salon=new Salon(G.code[0],d,{subs:["/in","/state"], // il écoute son propre envoi pour savoir si le relais transmet
  will:["/host","0"],ondown:statut,
  onup(){clearTimeout(timer);salon.clair("/host","1",true);statut();if(screen==="wait")screen=resume?"game":"setup";push();render()},
  onmsg(t,x){if(t!=="/in")return;let m;try{m=JSON.parse(x)}catch{return}if(!m||typeof m.sec!=="string"||!/^[A-Z0-9]{16}$/.test(m.sec))return;recu(m)}});
 awake();if(resume&&["ready","play"].includes(G.phase)){screen="game";lancer()}}

function recu(m){
 let p=G.players.find(q=>q.sec===m.sec);
 if(m.t==="join"){
  if(!p){if(G.players.length>=MAX)return adieu(m.sec,{non:"Le salon est complet."});
   const nom=clean(m.name,16)||"Mystère";let n=nom,i=2;while(G.players.some(q=>q.name.toLowerCase()===n.toLowerCase()))n=nom+" "+i++;
   p={id:G.seq++,name:n,sec:m.sec,av:PELUCHES.ok(m.av)?m.av:PELUCHES.hasard(),score:0,serie:0};G.players.push(p);commit(true)}
  adieu(m.sec,{id:p.id});push();return}
 if(!p)return adieu(m.sec,{non:"Tu n'es plus dans ce salon."});
 if(m.t==="leave")return sortir(p.id);
 if(m.t==="av"){if(PELUCHES.ok(m.av)){p.av=m.av;if(G.phase==="lobby")commit(true)}return}
 if(m.t==="vote"){
  const c=G.queue[G.round];
  if(G.phase!=="play"||m.r!==G.round||G.votes[p.id]||!Number.isInteger(m.x)||m.x<0||m.x>=c.o.length)return push();
  /* Le téléphone mesure son temps de réponse ; on le croit à 1,5 s près, pour ne pas punir une connexion lente */
  const h=Date.now()-debut,t=Math.min(h,Math.max(Number(m.e)||0,h-1500));
  G.votes[p.id]=[m.x,Math.round(t),0];
  if(G.players.every(q=>G.votes[q.id]))reveler();else commit(true)}}

function sortir(id){const p=G.players.find(q=>q.id===id);if(!p)return;adieu(p.sec,{non:"Tu as quitté le salon."});
 G.players=G.players.filter(q=>q!==p);delete G.votes[id];
 if(G.phase==="play"&&G.players.length&&G.players.every(q=>G.votes[q.id]))reveler();else commit()}

function demarrer(){G.queue=tirage(G.set);G.round=0;G.players.forEach(p=>{p.score=p.serie=0});save("bl-set",G.set);rangs={};lancer()}

/* Le son : un seul lecteur, débloqué par le clic de l'owner */
const son=new Audio;son.preload="auto";son.loop=true;son.volume=(load("bl-vol")??80)/100;let bloque=false;
const lien=s=>"https://audio-ssl.itunes.apple.com/itunes-assets/"+s[4];
const charge=url=>new Promise((ok,ko)=>{const t=setTimeout(()=>f(ko),9000),f=g=>{clearTimeout(t);son.oncanplay=son.onerror=null;g()};son.oncanplay=()=>f(ok);son.onerror=()=>f(ko);son.src=url;son.load()});
async function prepare(s){
 if(!s[4]){const u=await ATELIER.extrait(s[0]);if(!u)throw 0;return charge(u)} // thème créé : extrait Deezer
 try{return await charge(lien(s))}catch{}
 /* L'extrait a peut-être changé d'adresse : on redemande à Apple */
 const r=await(await fetch("https://itunes.apple.com/lookup?country=FR&id="+s[0])).json(),u=r.results?.[0]?.previewUrl;
 if(!u)throw 0;await charge(u)}
/* La musique de fond : le générique du Top 50, en boucle partout sauf pendant qu'une chanson passe (écoute et réponse). En pause, elle garde sa place. */
const fond=new Audio;fond.loop=true;fond.preload="auto";let monte=0,secours=false;
const FOND="https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview126/v4/43/a3/55/43a35593-c8ca-1731-ed65-66af75fb9448/mzaf_13624185946191925591.plus.aac.p.m4a";
fond.onerror=async()=>{if(secours)return;secours=true;try{const u=await ATELIER.extrait("d1673333267");if(u){fond.src=u;ambiance()}}catch{}}; // même titre chez Deezer
const taire=()=>{monte=0;if(!fond.paused)fond.pause()};
function ambiance(){
 if(role!=="host"||G&&(screen==="game"&&(G.phase==="play"||G.phase==="reveal"&&!son.paused)||G.set.fond===false))return taire();
 if(!fond.src)fond.src=FOND;if(fond.paused){dose();fond.play().catch(()=>{})}}
/* Plus basse que les chansons, elle revient en douceur et s'efface au raccord de la boucle */
function dose(){if(!fond.paused)monte=Math.min(1,monte+.08);const t=fond.currentTime,d=fond.duration||30;fond.volume=son.volume*.25*monte*Math.max(0,Math.min(1,(t+.1)/.6,(d-t)/.8))}
setInterval(dose,100);
let tour=0;
async function lancer(){
 const my=++tour;G.phase="ready";G.votes={};bloque=false;fin=Date.now()+PRET;son.pause();commit();
 const c=G.queue[G.round],t=new Promise(r=>setTimeout(r,PRET));
 try{await prepare(c.s)}catch{
  if(my!==tour)return;
  const deja=new Set(G.queue.map(q=>q.s[1])),x=mix(G.set.themes.flatMap(k=>THEMES[k].l.map(s=>({k,s})))).find(x=>!deja.has(x.s[1]));
  rate=(rate||0)+1;
  if(!x||rate>4){rate=0;G.phase="lobby";err="Les extraits ne se chargent pas. Vérifie la connexion de l'ordi puis relance.";screen="game";return commit()}
  G.queue[G.round]={...x,...propositions(x.k,x.s,G.set.niv)};return lancer()}
 rate=0;await t;if(my!==tour||!G)return;
 taire();try{son.currentTime=0;await son.play()}catch{if(my===tour){bloque=true;render()}return}
 if(my===tour)jouer()}
let rate=0;
function jouer(){bloque=false;G.phase="play";debut=Date.now();fin=debut+G.set.dur*1000;save("bl-vu",[...(load("bl-vu")||[]).filter(i=>i!==G.queue[G.round].s[0]),G.queue[G.round].s[0]].slice(-250));commit()}

function reveler(){
 if(G.phase!=="play")return;const c=G.queue[G.round];
 rangs=Object.fromEntries(classe(G.players).map((p,i)=>[p.id,i]));
 for(const p of G.players){const v=G.votes[p.id];if(v&&v[0]===c.ok){v[2]=points(v[1],G.set.dur*1000);p.score+=v[2];p.serie++}else p.serie=0}
 G.phase="reveal";fin=Date.now()+SUITE;commit()}
function suivante(){if(G.phase!=="reveal")return;son.pause();if(G.round+1>=G.queue.length){G.phase="end";tour++;return commit()}G.round++;lancer()}
function fermer(){tour++;son.pause();for(const p of G.players)salon.tx("/p/"+p.sec,JSON.stringify({non:"L'owner a fermé le salon."}));salon.tx("/state","",true);const s=salon;s.q.then(()=>s.clair("/host","",true));save("bl-host",null);quit()}

/* ---------- Joueur ---------- */
async function join(code){
 code=clean(code,8).toUpperCase().replace(/[^A-Z0-9]/g,"");ME.name=clean(draft.name,16);
 if(!ME.name){err="Écris d'abord ton prénom.";return render()}
 if(!BROKERS[code[0]]||code.length!==6){err="Ce code n'est pas valide : il fait 6 caractères.";return render()}
 if(!secure())return;role="player";err="";S=null;moi=0;ME.code=code;save("bl-me",ME);screen="wait";render();
 const my=++run,d=await derive(code);if(my!==run)return;hostUp=true;joinT=Date.now();const p="/p/"+ME.sec;
 const hello=()=>salon.tx("/in",JSON.stringify({t:"join",sec:ME.sec,name:ME.name,av:ME.av}));
 salon=new Salon(code[0],d,{subs:["/state","/host",p],ondown:statut,onup(){statut();hello()},
  onmsg(t,x){
   if(!x){if(t==="/state")quit("Le salon est fermé.");return}
   if(t==="/host"){hostUp=x==="1";statut();if(hostUp)hello();return}
   let m;try{m=JSON.parse(x)}catch{return}
   if(t===p){if(m.non)return quit(m.non);moi=m.id}
   else if(Array.isArray(m.players)&&Date.now()-m.at<1728e5){ // large : l'horloge d'un téléphone peut être déréglée
    if(!hostUp&&m.at>(S?.at||0)&&S){hostUp=true;statut()}
    if(S&&m.v<S.v)return;
    if(!S||S.phase!==m.phase||S.round!==m.round){fin=1/0}
    fin=Math.min(fin,Date.now()+m.left);debut=fin-m.dur
    S=m}
   if(S&&moi&&S.players.some(q=>q.id===moi)){if(pend&&(S.round!==pend.r||S.phase!=="play"||S.voted.includes(moi)))pend=null;
    if(S.phase==="reveal"&&vibre!==S.round){vibre=S.round;navigator.vibrate?.(S.votes[moi]?.[2]?[60,60,60]:200)}
    screen="game";render()}}});
 clearInterval(timer);timer=setInterval(()=>{if(!S||!moi){if(Date.now()-joinT>25e3)return quit("Aucun salon trouvé avec le code "+code+".");hello()}else if(pend)salon.tx("/in",pend.m)},2000);
 awake()}
let mon=null,vibre=-1,perso=false,onglet=0;
function voter(x){if(pend||S.phase!=="play"||S.voted.includes(moi))return;
 const e=Date.now()-debut;mon={r:S.round,x,e};pend={r:S.round,x,m:JSON.stringify({t:"vote",r:S.round,x,e,sec:ME.sec})};navigator.vibrate?.(30);salon.tx("/in",pend.m);render()}

function quit(msg=""){clearInterval(timer);clearTimeout(timer);salon?.end();salon=null;run++;role=null;G=S=pend=null;moi=0;vibre=-1;draft.code=msg?ME.code||"":"";delete ME.code;save("bl-me",ME);
 if(location.hash&&!msg)history.replaceState(null,"",location.pathname+location.search);screen="home";err=msg;hostUp=true;bar("");render()}

/* ---------- Dessins ---------- */
const FORMES=['<path d="m12 1.8 3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.900l-6.400 3.500L7 14.300l-5.300-5 7.200-.9z"/>','<path d="M12 21.500C4 15.500 1.500 12 1.500 8a5.500 5.500 0 0 1 10.500-2.300A5.500 5.500 0 0 1 22.500 8c0 4-2.500 7.500-10.500 13.500z"/>','<path d="M14 1 3.500 14H11l-1.500 9L20.500 9.500H13z"/>','<path d="M20.500 15.500A9.700 9.700 0 0 1 9 2.500a10 10 0 1 0 11.500 13z"/>'];
const NOMS_FORMES=["Étoile","Cœur","Éclair","Lune"];
/* Les thèmes joués, en une ligne */
const annonce=t=>t?`<p class="annonce"><small>Thème de la manche</small><b>${esc(t)}</b></p>`:"";
const bandeau=(b,manche,tous)=>`<${b} class="theme${manche?" manche":""}">${esc(manche?"Thème : "+manche:listeThemes(tous))}</${b}>`;
const listeThemes=l=>role==="host"&&l.length>1&&toutes(G.set)?"Tous les thèmes":l.length>4?l.slice(0,3).join(", ")+` et ${l.length-3} autres`:l.join(", ");
const forme=i=>`<svg class="f" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">${FORMES[i]}</svg>`;
const NOTE='<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M9 3.500v11.100A3.800 3.800 0 1 0 11.200 18V8.200l8-1.700v6.100a3.800 3.800 0 1 0 2.200 3.400V1z"/></svg>';
const VISEUR='<svg class="f" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M3 8V5a2 2 0 0 1 2-2h3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3M7 12h10"/></svg>';
const av=(p,c="",o={})=>PELUCHES.dessine(p.av,{c,...o});
const vinyle=(img,x="",c="")=>`<div class="vinyle ${c}"><div class="disque"><div class="rond">${img?`<img src="${esc(img)}" alt="">`:NOTE}</div></div>${x}</div>`;
const anneau='<svg class="anneau" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="48"/><circle id="arc" cx="50" cy="50" r="48" pathLength="1" stroke-dasharray="1"/></svg>';
const btn=(a,l,c="",x="",d="")=>`<button data-a="${a}" data-x="${esc(x)}" class="${c}" ${d}>${l}</button>`;
const url=()=>location.origin+location.pathname.replace(/index\.html$/,"");
const qr=t=>{const q=qrcode(0,"M");q.addData(t);q.make();return q.createSvgTag({cellSize:4,margin:16,scalable:true,alt:"QR code pour rejoindre le salon"})};
function podium(ps){const c=(p,k)=>p?`<div class="p${k}">${av(p,"grand",{roi:k===1&&p.score>0})}<b>${esc(p.name)}</b><span>${nb(p.score)} pts</span><i>${k}</i></div>`:"<div></div>";return `<div class="pod">${c(ps[1],2)}${c(ps[0],1)}${c(ps[2],3)}</div>`}
const alerte=()=>err?`<p class="alerte" role="alert">${esc(err)}</p>`:"";

/* ---------- Écrans de l'ordi ---------- */
const H={
home(){const r=load("bl-host"),ok=r&&r.code?.length===6&&Date.now()-r.at<432e5&&r.players;
 return `<div class="accueil"><div>${vinyle("avatars/couronne.webp","","tourne")}</div><div class="col"><h1>Blindhoot</h1><p class="gros">Lance les chansons ici, tes amis répondent sur leur téléphone. Le plus rapide prend la couronne.</p>${alerte()}
 ${btn("create","Créer un salon","go")}${ok?btn("rhost",`Reprendre le salon ${esc(r.code)}`):""}
 <p>Pour jouer, scanne le QR code du salon avec ton téléphone.</p></div></div>`},
setup(){const s=G.set,d=dispo(s),tous=toutes(s);
 return `${tete("Nouveau salon")}<div class="reglage"><section class="col"><div class="ligne"><h2>${tri?"Quelle liste retirer ?":"Quels thèmes ?"}</h2><div class="ligne">${tri?btn("trier","Terminé","mini jaune"):btn("atelier","Créer un thème","mini jaune")+btn("tous",tous?"Tout décocher":"Tout mélanger","mini")+btn("trier","Retirer des listes","mini")}</div></div>${tri?`<p>Clique sur une liste pour la retirer. Tu pourras la remettre quand tu veux.</p>${CACHES.length?`<h3>Listes retirées</h3><div class="puces">${CACHES.map(k=>btn("remettre","Remettre "+esc(THEMES[k].n),"",k)).join("")}</div>`:""}`:""}
 ${rayons().map(([n,l])=>`<h3>${n}</h3><div class="themes${tri?" tri":""}">${l.map(k=>{const t=THEMES[k],x=`<b>${esc(t.n)}</b><small>${t.l.length} chansons</small>`;return tri?btn("enlever",x,"",k,`aria-label="Retirer ${esc(t.n)}"`):btn("theme",x,s.themes.includes(k)?"sel":"",k,`aria-pressed="${s.themes.includes(k)}"`)}).join("")}</div>`).join("")}</section>
 <section class="col cote"><h2>Combien de chansons ?</h2><div class="nombre">${btn("moins","−","",1,`aria-label="Une chanson de moins" ${s.n<=1?"disabled":""}`)}<output>${s.n}</output>${btn("plus","+","",1,`aria-label="Une chanson de plus" ${s.n>=100?"disabled":""}`)}</div>
 <div class="puces">${[5,10,15,20,30].map(n=>btn("n",n,s.n===n?"sel":"",n)).join("")}</div>${d&&d<s.n?`<p>Il y a ${pl(d,"chanson")} dans ta sélection : la partie en aura ${d}.</p>`:""}
 <h3>Difficulté</h3><div class="puces">${NIVEAUX.map(([v,l])=>btn("niv",l,niveau(s)[0]===v?"sel":"",v,`aria-pressed="${niveau(s)[0]===v}"`)).join("")}</div><p>${niveau(s)[2]}</p>
 <h3>Temps pour répondre</h3><div class="puces">${[10,15,20,30].map(n=>btn("dur",n+" s",s.dur===n?"sel":"",n)).join("")}</div>
 <h3>Chanson suivante</h3><div class="puces">${btn("auto","Toute seule",s.auto?"sel":"",1)}${btn("auto","Quand je clique",s.auto?"":"sel",0)}</div>
 <h3>Musique de fond</h3><div class="puces">${btn("fond","Top 50",s.fond===false?"":"sel",1)}${btn("fond","Aucune",s.fond===false?"sel":"",0)}</div>
 ${btn("ouvrir",s.themes.length?"Ouvrir le salon":"Choisis un thème","go","",s.themes.length?"":"disabled")}</section></div>${sur?`<div class="voile"><div class="avis" role="alertdialog" aria-modal="true" aria-labelledby="avist"><h2 id="avist">Retirer « ${esc(THEMES[sur].n)} » ?</h2><p>Cette liste de ${THEMES[sur].l.length} chansons ne sera plus proposée sur cet ordi. Rien n'est effacé : tu pourras la remettre.</p><div class="ligne">${btn("garder","Non, la garder","go")}${btn("oui","Oui, la retirer","rouge")}</div></div></div>`:""}`},
atelier(){const mes=Object.entries(PERSO),haut=`<header><span class="marque">Blindhoot</span><span class="ou">Mes thèmes</span><div>${btn("retour","Retour aux réglages","mini")}</div></header>`;
 if(at.mode==="cours")return `${haut}<div class="centre">${vinyle("","","tourne")}<h2 id="etape" role="status">${esc(at.etape)}</h2><div class="avance"><i id="avance" style="transform:scaleX(${at.part})"></i></div><p>« ${esc(at.phrase)} »</p>${btn("stopper","Annuler","txt")}</div>`;
 if(at.mode==="fini"||at.mode==="voir"){const neuf=at.mode==="fini",r=neuf?at.neuf:PERSO[at.k];
  return `${haut}<div class="atelier"><section class="col"><h1>${neuf?"Ton thème est prêt":"Ton thème"}</h1><p class="gros">${r.l.length} chansons, chacune avec ses réponses pièges.</p>${r.note?`<p>${esc(r.note)}</p>`:""}${at.err?`<p class="alerte" role="alert">${esc(at.err)}</p>`:""}
  <label>Nom du thème<input id="nomt" value="${esc(draft.nomt)}" maxlength="28" autocomplete="off"></label>
  <div class="ligne">${btn("ajouter",neuf?"Ajouter au jeu":"Enregistrer","go")}${neuf?btn("refaire","Changer ma demande"):btn("oter",at.sur?"Supprimer pour de bon ?":"Supprimer ce thème")}</div></section>
  <section class="col"><div class="ligne entre"><h2>Les chansons</h2>${btn("liste",at.liste?"Cacher":"Voir la liste","mini")}</div>${at.liste?`<p>${r.l.length>ATELIER.MIN?"Retire celles qui ne vont pas":"Tu es au minimum"} : il en faut au moins ${ATELIER.MIN}.</p>${chansonsDe(r.l)}`:"<p>La liste est cachée pour ne rien te dévoiler si tu joues aussi.</p>"}</section></div>`}
 return `${haut}<div class="atelier"><section class="col"><h1>Crée ton thème</h1><p class="gros">Décris ce que tu veux écouter. Le jeu trouve les chansons et prépare les réponses pièges.</p>${at.err?`<p class="alerte" role="alert">${esc(at.err)}</p>`:""}
 <label>Ta demande<textarea id="demande" rows="3" maxlength="160" placeholder="Par exemple : du rock français des années 80">${esc(draft.demande)}</textarea></label>
 <div class="idees">${EXEMPLES.map(x=>btn("idee",esc(x),"mini",x)).join("")}</div>${btn("fabriquer","Créer le thème","go")}
 <p>Un style, une époque, une ambiance ou des artistes. Tu peux aussi écrire « sans » suivi d'un artiste. Il faut environ 20 secondes.</p></section>
 <section class="col"><h2>${mes.length?pl(mes.length,"thème")+(mes.length>1?" créés":" créé"):"Aucun thème créé"}</h2>${mes.length?`<div class="themes">${mes.map(([k,t])=>btn("voir",`<b>${esc(t.n)}</b><small>${t.l.length} chansons</small>`,"",k)).join("")}</div><p>Clique sur un thème pour le renommer, trier ses chansons ou le supprimer.</p>`:"<p>Tes thèmes apparaîtront ici et parmi les autres dans les réglages. Ils restent sur cet ordi, dans ce navigateur.</p>"}</section></div>`},
lobby(){const n=G.players.length,s=G.set,local=/^(localhost|127\.|\[::1)/.test(location.hostname);
 return `${tete(listeThemes(s.themes.map(k=>THEMES[k].n)))}${alerte()}<div class="salon"><section class="invite"><div class="qr">${qr(url()+"#"+G.code)}</div><p>Scanne, ou va sur <b>${esc(url().replace(/^https?:\/\/|\/$/g,""))}</b> et tape</p><div class="code">${G.code}</div>${local?"<p><b>Adresse de test : les téléphones ne peuvent pas l'ouvrir.</b></p>":""}</section>
 <section class="col"><h2>${n?pl(n,"joueur")+(n>1?" prêts":" prêt"):"On attend les joueurs…"}</h2><div class="gens ${n>9?"serre":""}">${G.players.map(p=>btn("kick",`${av(p)}<b>${esc(p.name)}</b>`,"qui",p.id,`title="Retirer ${esc(p.name)}" aria-label="Retirer ${esc(p.name)}"`)).join("")}</div>
 <div class="bas"><p>Niveau ${niveau(s)[1].toLowerCase()}, ${pl(total(s),"chanson")}, ${s.dur} s pour répondre${n?". Clique sur un joueur pour le retirer.":""}</p><div class="ligne">${btn("regler","Changer les réglages")}${btn("start","Lancer la partie","go","",n?"":"disabled")}</div></div></section></div>`},
ready(){return `${tete(chanson())}<div class="centre">${vinyle("",bloque?"":`<div class="chiffre" id="sec"></div>`)}${annonce(themeManche(G))}<h2>${bloque?"Le navigateur a bloqué le son":"Prêts à écouter ?"}</h2>${bloque?btn("son","Lancer la chanson","go"):""}</div>`},
play(){const c=G.queue[G.round];return `${tete(chanson())}<div class="ecoute">${vinyle("",anneau+'<div class="chiffre" id="sec"></div>',"tourne")}<div class="ont"><h2>${c.k==="classique"?"Quel est ce morceau ?":c.s[6]||c.k==="comedie"||c.k==="enfants"?"Quelle est cette chanson ?":"D'où vient cette musique ?"}</h2><div class="petits" id="qui"></div>${btn("reveal","Révéler maintenant","mini")}</div><div class="votes" role="status"><p><b id="nb"></b><span id="nbt"></span></p><div class="tube"><i id="plein"></i></div><p><b id="reste"></b><span id="restet"></span></p></div></div>
 <div class="reps">${c.o.map((o,i)=>`<div class="rep r${i}">${forme(i)}<span><b>${esc(o[0])}</b>${o[1]?`<small>${esc(o[1])}</small>`:""}</span></div>`).join("")}</div>`},
reveal(){const c=G.queue[G.round],vs=Object.values(G.votes),ps=classe(G.players),der=G.round+1>=G.queue.length;
 return `${tete(chanson())}<div class="bilan"><section class="col sol">${vinyle(c.s[5])}<div><h2>${esc(c.s[1])}</h2><p class="gros">${esc(c.s[2])}</p></div>
 <ul class="compte">${c.o.map((o,i)=>{const n=vs.filter(v=>v[0]===i).length;return `<li class="r${i} ${i===c.ok?"ok":"non"}">${forme(i)}<span>${esc(o[0])}</span><b>${n}</b></li>`}).join("")}</ul></section>
 <section class="col"><h2>${der?"Dernier classement":"Classement"}</h2><ol class="table">${ps.slice(0,8).map((p,i)=>{const g=G.votes[p.id]?.[2]||0,d=(rangs[p.id]??i)-i;
  return `<li style="--d:${d}"><b>${pos(ps,p)}</b>${av(p)}<span>${esc(p.name)}${p.serie>1?`<small>${p.serie} bonnes réponses de suite</small>`:""}</span><em>${g?"+"+nb(g):""}</em><strong>${nb(p.score)}</strong></li>`}).join("")}</ol>${ps.length>8?`<p>Et ${pl(ps.length-8,"autre joueur").replace("autre joueurs","autres joueurs")} : chacun voit sa place sur son téléphone.</p>`:""}
 <div class="ligne fin">${btn("next",der?"Voir le podium":"Chanson suivante","go")}${G.set.auto&&fin?`<span id="auto">Suite dans <b id="dans"></b> s ${btn("pause","Attendre","txt")}</span>`:""}</div></section></div>`},
end(){const ps=classe(G.players);return `${tete("Fin de la partie")}<div class="final"><h1>${ps[0]?.score?esc(ps[0].name)+" prend la couronne !":"Personne n'a trouvé !"}</h1>${podium(ps)}
 ${ps.length>3?`<ol class="table suite">${ps.slice(3).map(p=>`<li><b>${pos(ps,p)}</b>${av(p)}<span>${esc(p.name)}</span><strong>${nb(p.score)}</strong></li>`).join("")}</ol>`:""}
 <div class="ligne">${btn("regler","Changer les thèmes")}${btn("start","Rejouer","go","",ps.length?"":"disabled")}</div></div>`}};
const chanson=()=>`Chanson ${G.round+1} sur ${G.queue.length}`;
const tete=t=>`<header><span class="marque">Blindhoot</span><span class="ou">${esc(t)}</span>${screen==="game"&&G.phase!=="lobby"?bandeau("span",themeManche(G),G.set.themes.map(k=>THEMES[k].n)):""}<div>${["ready","play","reveal","end"].includes(G.phase)&&screen==="game"?`<span class="rappel">Code ${G.code}</span>`:""}<label class="vol">Volume<input type="range" id="vol" min="0" max="100" value="${Math.round(son.volume*100)}"></label>${btn("fermer",quitte?"Fermer pour tous ?":"Quitter","mini")}</div></header>`;
let quitte=false;

/* ---------- Écrans du téléphone ---------- */
const mien=()=>S.players.find(p=>p.id===moi),place=()=>pos(S.players,mien());
const rang=n=>n===1?"1er":n+"e";
const haut=()=>`${bandeau("p",S.theme,S.themes)}<div class="haut">${av(mien())}<b>${esc(mien().name)}</b><strong>${nb(mien().score)}</strong></div>`;
const T={
home(){const h=location.hash.slice(1).toUpperCase(),inv=/^[A-Z0-9]{6}$/.test(h);if(inv&&!draft.code)draft.code=h;
 return `<div class="hero"><h1>Blindhoot</h1><p>Écoute la chanson sur l'ordi, réponds ici le plus vite possible.</p>${btn("perso",av(ME,"geant")+"<span>Personnaliser ma peluche</span>","mapeluche")}</div>${alerte()}
 <label>Ton prénom<input id="name" value="${esc(draft.name)}" maxlength="16" autocomplete="off" enterkeyhint="done"></label>
 ${btn("scan",VISEUR+"Scanner le QR code","scanner")}
 <label>Code du salon<input id="code" class="gcode" value="${esc(draft.code)}" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go"></label>
 ${btn("join","Rejoindre","go")}${install()}<p class="note">Pour créer un salon, ouvre cette page sur un ordinateur.</p>`},
lobby(){return `${haut()}<div class="milieu">${av(mien(),"geant")}<h2>Tu es dans le salon !</h2><p class="gros">${pl(S.players.length,"joueur")}. La partie démarre depuis l'ordi.</p></div>${btn("perso","Changer ma peluche")}${btn("leave","Quitter le salon","txt")}`},
perso(){const[,noms]=PELUCHES.ONGLETS[onglet];
 return `<div class="hero"><h2>Ta peluche</h2>${av(ME,"geant bond")}${btn("hasard","Au hasard","mini")}</div>
 <div class="onglets">${PELUCHES.ONGLETS.map(([n],i)=>btn("onglet",n,i===onglet?"sel":"",i,`aria-pressed="${i===onglet}"`)).join("")}</div>
 <div class="options">${noms.map((n,i)=>{const s=ME.av[onglet]===i,a=[...ME.av];a[onglet]=i;return btn("piece",onglet===1?`<i style="background:${n}"></i>`:av({av:a})+`<small>${esc(n)}</small>`,s?"sel":"",i,`aria-pressed="${s}"${onglet===1?` aria-label="Couleur ${i+1}"`:""}`)}).join("")}</div>${btn("fini","C'est bon","go")}`},
ready(){return `${haut()}<div class="milieu"><p class="gros">Chanson ${S.round+1} sur ${S.total}</p><div class="chiffre nu" id="sec"></div>${annonce(S.theme)}<h2>Tends l'oreille</h2></div>`},
play(){
 if(pend||S.voted.includes(moi)){const m=mon?.r===S.round?mon:null,q=m?m.e/S.dur:1;
  return `${haut()}<div class="jauge"><i id="jauge"></i></div><div class="milieu patiente">${av(mien(),"geant danse")}<h1>${q<.2?"Trop rapide ?":q<.6?"Sûr de toi ?":"Juste à temps !"}</h1><p class="gros">On attend les autres<span class="points3" aria-hidden="true"><i></i><i></i><i></i></span></p>
  ${m?`<div class="mienne r${m.x}" role="img" aria-label="Ta réponse : ${NOMS_FORMES[m.x]}">${forme(m.x)}</div>`:""}<p id="att" role="status"></p></div>`}
 return `${haut()}<div class="jauge"><i id="jauge"></i></div><div class="choix">${S.o.map((_,i)=>btn("vote",forme(i),"r"+i,i,`aria-label="${NOMS_FORMES[i]}"`)).join("")}</div>`},
reveal(){const v=S.votes[moi],g=v?.[2]||0,p=place(),dev=classe(S.players).filter(q=>q.score>mien().score).pop();
 return `${haut()}<div class="milieu ${g?"gagne":"perdu"}">${av(mien(),"moyen "+(g?"bond":""),{regard:g?8:9})}<h1>${g?"Bien joué !":v?"Raté":"Trop tard"}</h1>${g?`<p class="points">+${nb(g)}</p><p class="gros">en ${(v[1]/1000).toLocaleString("fr-FR",{maximumFractionDigits:1})} s${mien().serie>1?`, ${mien().serie} de suite`:""}</p>`:""}
 <div class="carte"><b>${esc(S.o[S.ok][0])}</b><span>${esc(S.detail)}</span></div>
 <p class="gros"><b>${rang(p)}</b> sur ${S.players.length}${dev?`, à ${nb(dev.score-mien().score)} points de ${esc(dev.name)}`:""}</p></div>`},
end(){const p=place();return `${haut()}<div class="milieu">${p<4?`<img class="medaille" src="avatars/medaille-${p}.webp" alt="">`:av(mien(),"geant")}<h1>${p===1&&mien().score?"Tu gagnes !":"Tu finis "+rang(p)}</h1><p class="gros">${nb(mien().score)} points</p><ol class="table">${classe(S.players).slice(0,5).map(q=>`<li class="${q.id===moi?"moi":""}"><b>${pos(S.players,q)}</b>${av(q)}<span>${esc(q.name)}</span><strong>${nb(q.score)}</strong></li>`).join("")}</ol><p>L'owner peut relancer une partie.</p></div>${btn("leave","Quitter le salon","txt")}`}};
const attente=()=>`<div class="milieu centre">${vinyle("","","tourne")}<h2>Connexion…</h2><p>${role==="player"?"On cherche le salon "+esc(ME.code)+".":"On prépare ton salon."}</p>${btn("annuler","Annuler","txt")}</div>`;

/* Installation en appli */
let invite=null,aide=false;const pose=matchMedia("(display-mode:standalone)").matches||navigator.standalone,ios=/iPhone|iPad/.test(navigator.userAgent);
addEventListener("beforeinstallprompt",e=>{e.preventDefault();invite=e;if(screen==="home")render()});
const install=()=>pose||!invite&&!ios?"":btn("install","Installer l'appli")+(aide?`<p class="alerte">Touche le bouton Partager de Safari, puis « Sur l'écran d'accueil ».</p>`:"");

/* ---------- Affichage ---------- */
let cle="",dessin="";
function render(){
 const hote=role==="host"||!role&&!TEL,E=hote?H:T,ph=hote?G?.phase:S?.phase;
 if(perso&&(role?ph!=="lobby":screen!=="home"))perso=false;
 const nom=perso?"perso":screen==="game"?ph:screen;document.body.className=(hote?"ordi ":"tel ")+"e-"+nom;
 /* Pendant l'écoute, on ne redessine pas tout à chaque vote : le vinyle tourne sans à-coup */
 const k=screen==="game"&&["play","ready"].includes(ph)?[hote,ph,hote?G.round:S.round,bloque,quitte,hote||!!pend||S.voted?.includes(moi),hote?G.queue[G.round].s[0]:0].join():screen==="atelier"?"atelier"+at.v:"";
 if(!k||k!==cle){const a=document.activeElement,f=a?.id?"#"+a.id:a?.dataset?.a?`[data-a="${a.dataset.a}"][data-x="${a.dataset.x}"]`:"",y=scrollY;
  /* Un écran identique n'est pas redessiné : moins de travail pour les téléphones, et aucun toucher perdu */
  const h=screen==="wait"?attente():E[nom]();
  if(h!==dessin||nom!==vuAvant){app.innerHTML=dessin=h;if(f)document.querySelector(f)?.focus({preventScroll:true});if(cle!==k||nom===vuAvant)scrollTo(0,nom===vuAvant?y:0)}}
 cle=k;vuAvant=nom;
 if(hote&&ph==="play"&&screen==="game"){const n=Object.keys(G.votes).length;const m=G.players.length,r=m-n;$("#nb").textContent=n;$("#nbt").textContent=n>1?"ont voté":"a voté";$("#reste").textContent=r;$("#restet").textContent=r>1?"restants":"restant";$("#plein").style.transform=`scaleY(${m?n/m:0})`;const q=$("#qui");for(const p of G.players)if(G.votes[p.id]&&!q.querySelector(`[data-p="${p.id}"]`))q.insertAdjacentHTML("beforeend",`<span data-p="${p.id}">${av(p)}</span>`)}
 const att=!hote&&$("#att");if(att){const n=S.voted.length+(S.voted.includes(moi)?0:1),t=n>=S.players.length?"Tout le monde a répondu !":`${n} sur ${S.players.length} ${n>1?"ont":"a"} répondu`;if(att.textContent!==t)att.textContent=t}
 ambiance();tic()}
let vuAvant="";
function tic(){
 const ph=role==="host"?G?.phase:S?.phase;if(screen!=="game"||!ph)return;
 const r=Math.max(0,fin-Date.now()),s=Math.ceil(r/1000),e=$("#sec");if(e&&e.textContent!==String(s))e.textContent=ph==="ready"?Math.min(3,Math.max(1,s)):s;
 const dur=role==="host"?G.set.dur*1000:S.dur;
 if(ph==="play"){const p=r/dur;$("#arc")?.setAttribute("stroke-dashoffset",1-p);const j=$("#jauge");if(j)j.style.transform=`scaleX(${p})`}
 if(role==="host"){
  if(ph==="play"&&!r)reveler();
  else if(ph==="reveal"&&G.set.auto&&fin){const a=$("#dans");if(a)a.textContent=s;if(!r)suivante()}}}
setInterval(tic,100);
setInterval(()=>{if(role==="host"&&G&&screen!=="wait")push()},3000);
setInterval(()=>salon?.surveille(),1000);

/* ---------- Actions ---------- */
const regle=f=>{f(G.set);save("bl-set",G.set);commit(true)};
const A={
create(){essais=0;host()},rhost(){host(load("bl-host"))},
atelier(){at.v++;if(at.mode!=="fini")at={v:at.v,mode:"liste"}; // un thème prêt mais pas encore ajouté reste là
 screen="atelier";render()},retour(){fab++;screen="setup";render()},stopper(){fab++;atelier({mode:"liste",err:""})},
idee(x){draft.demande=x;atelier({err:""});$("#demande").focus()},fabriquer,refaire(){atelier({mode:"liste",err:""});$("#demande").focus()},
liste(){atelier({liste:!at.liste})},voir(k){draft.nomt=PERSO[k].n;atelier({mode:"voir",k,liste:false,sur:false,err:""})},
retirer(i){const r=at.mode==="fini"?at.neuf:PERSO[at.k];if(r.l.length<=ATELIER.MIN)return;r.l.splice(+i,1);if(at.mode==="voir")garderThemes();atelier({})},
ajouter(){const neuf=at.mode==="fini",k=neuf?"p"+rid(8):at.k,n=nomLibre(clean(draft.nomt,28)||(neuf?at.neuf.n:PERSO[k].n),k);
 if(!neuf){PERSO[k].n=n;garderThemes();return atelier({mode:"liste",err:""})}
 PERSO[k]={n,l:at.neuf.l,note:at.neuf.note};if(!garderThemes()){delete PERSO[k];garderThemes();return atelier({err:"Il n'y a plus de place sur ce navigateur : supprime un ancien thème, puis réessaie."})}
 THEMES[k]=PERSO[k];draft.demande="";screen="setup";regle(s=>s.themes=[k])},
oter(){if(!at.sur){atelier({sur:true});return}const k=at.k;CACHES=CACHES.filter(x=>x!==k);save("bl-caches",CACHES);delete PERSO[k];delete THEMES[k];garderThemes();G.queue=[];regle(s=>s.themes=s.themes.filter(x=>x!==k));atelier({mode:"liste",err:""})},
theme(x){regle(s=>s.themes=s.themes.includes(x)?s.themes.filter(k=>k!==x):[...s.themes,x])},
tous(){regle(s=>s.themes=toutes(s)?[]:visibles())},
trier(){tri=!tri;sur="";render()},enlever(k){if(visibles().length>1){sur=k;render();$('[data-a="garder"]').focus()}},garder(){sur="";render()},
oui(){const k=sur;sur="";CACHES=[...CACHES,k];save("bl-caches",CACHES);regle(s=>s.themes=s.themes.filter(x=>x!==k))},
remettre(k){CACHES=CACHES.filter(x=>x!==k);save("bl-caches",CACHES);regle(()=>{})},
n(x){regle(s=>s.n=+x)},moins(){regle(s=>s.n=Math.max(1,s.n-1))},plus(){regle(s=>s.n=Math.min(100,s.n+1))},
dur(x){regle(s=>s.dur=+x)},niv(x){regle(s=>s.niv=+x)},auto(x){regle(s=>s.auto=x==="1")},fond(x){regle(s=>s.fond=x==="1")},
ouvrir(){err="";G.phase="lobby";screen="game";commit()},regler(){err="";G.phase="lobby";screen="setup";commit()},
kick(x){sortir(+x)},start(){if(G.players.length&&G.set.themes.length){err="";demarrer()}},
son(){taire();son.play().then(jouer).catch(()=>{})},reveal:reveler,next:suivante,pause(){fin=0;$("#auto")?.remove()},
fermer(){if(quitte){quitte=false;return fermer()}quitte=true;render();setTimeout(()=>{if(quitte){quitte=false;if(role)render()}},4000)},
perso(){perso=true;onglet=0;render();scrollTo(0,0)},onglet(x){onglet=+x;render()},piece(x){ME.av[onglet]=+x;save("bl-me",ME);render()},hasard(){ME.av=PELUCHES.hasard();save("bl-me",ME);render()},
fini(){perso=false;if(role)salon.tx("/in",JSON.stringify({t:"av",av:ME.av,sec:ME.sec}));render()},join(){join(draft.code)},vote(x){voter(+x)},
leave(){salon.tx("/in",JSON.stringify({t:"leave",sec:ME.sec}));quit()},annuler(){quit()},
install(){if(invite){invite.prompt();invite=null}else aide=true;render()},scan(){scanner()}};
app.addEventListener("click",e=>{const b=e.target.closest("[data-a]");if(b&&!b.disabled)A[b.dataset.a](b.dataset.x)});
app.addEventListener("input",e=>{const t=e.target;if(t.id==="vol"){son.volume=t.value/100;save("bl-vol",+t.value)}else if(t.id in draft)draft[t.id]=t.value});
app.addEventListener("keydown",e=>{if(e.key==="Escape"&&sur)return A.garder();if(e.key==="Enter"&&e.target.matches("#name,#code")){e.target.blur();if(e.target.id==="code"||draft.code)A.join()}});

/* Scanner : caméra arrière, lecteur du téléphone s'il existe, sinon jsQR (iPhone) */
const boite=$("#scan"),oeil=boite.querySelector("video"),dit=t=>{boite.querySelector("p").textContent=t};let flux=null,vise=0;
const coupe=()=>{vise++;flux?.getTracks().forEach(t=>t.stop());flux=oeil.srcObject=null},range=()=>{coupe();boite.close()};
async function lecteur(){
 if("BarcodeDetector"in window)try{if((await BarcodeDetector.getSupportedFormats()).includes("qr_code")){const d=new BarcodeDetector({formats:["qr_code"]});return async()=>(await d.detect(oeil)).map(q=>q.rawValue)}}catch{}
 if(!window.jsQR)await new Promise((ok,ko)=>{const e=document.createElement("script");e.src="jsqr.js";e.onload=ok;e.onerror=()=>{e.remove();ko(Error("lecteur"))};document.head.append(e)});
 const c=document.createElement("canvas"),g=c.getContext("2d",{willReadFrequently:true});
 return async()=>{const k=Math.min(1,640/Math.max(oeil.videoWidth,oeil.videoHeight));c.width=oeil.videoWidth*k;c.height=oeil.videoHeight*k;g.drawImage(oeil,0,0,c.width,c.height);const q=jsQR(g.getImageData(0,0,c.width,c.height).data,c.width,c.height,{inversionAttempts:"dontInvert"});return q?[q.data]:[]}}
async function scanner(){
 const n=++vise;dit("On ouvre l'appareil photo…");boite.showModal();
 try{if(!navigator.mediaDevices?.getUserMedia)throw Error("caméra");
  const f=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:"environment"},width:{ideal:1280},height:{ideal:720}}});
  if(n!==vise)return f.getTracks().forEach(t=>t.stop());
  flux=f;oeil.srcObject=f;await oeil.play();const lire=await lecteur();if(n!==vise)return;dit("Vise le QR code affiché sur l'ordi.");
  while(n===vise){
   const l=oeil.videoWidth?await lire().catch(()=>[]):[];if(n!==vise)return;
   const m=l.map(x=>x.match(/#([A-Z0-9]{6})$/i)?.[1].toUpperCase()).find(x=>x&&BROKERS[x[0]]);
   if(m){navigator.vibrate?.(60);range();draft.code=m;if(clean(draft.name,16))return join(m);err="Salon trouvé ! Écris ton prénom, puis touche Rejoindre.";render();return $("#name")?.focus()}
   if(l.length)dit("Ce QR code n'est pas celui d'un salon Blindhoot.");
   await new Promise(r=>setTimeout(r,150))}
 }catch(e){if(n!==vise)return;coupe();dit(e.name==="NotAllowedError"?"L'appareil photo est bloqué. Autorise-le pour ce site dans les réglages du navigateur, ou tape le code du salon.":"Impossible d'ouvrir l'appareil photo ici. Tape plutôt le code du salon.")}}
boite.addEventListener("close",()=>{if(!boite.open)coupe()});boite.querySelector("button").onclick=range;
document.addEventListener("visibilitychange",()=>{if(document.hidden&&boite.open)range()});

addEventListener("hashchange",()=>{if(!role)location.reload()});
if("serviceWorker"in navigator&&location.protocol==="https:")navigator.serviceWorker.register("sw.js");
render();
if(ME.code&&TEL&&(!location.hash||location.hash.slice(1).toUpperCase()===ME.code))join(ME.code); // page rechargée en pleine partie
}
