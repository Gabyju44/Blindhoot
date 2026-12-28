/* LE MOTEUR : règles, connexion, son, sauvegarde. Aucun dessin ici.
   Il prépare les données de chaque écran (MODELES) ; design/ecrans.js les met en page. */
{
/* ---------- Petits outils ---------- */
const $=s=>document.querySelector(s),app=$("#app");
const rnd=n=>Math.floor(Math.random()*n);
const mix=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=rnd(i+1);[a[i],a[j]]=[a[j],a[i]]}return a};
const load=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}};
const save=(k,v)=>{try{v===null?localStorage.removeItem(k):localStorage.setItem(k,JSON.stringify(v))}catch{}};
const clean=(s,n)=>String(s??"").replace(/\s+/g," ").trim().slice(0,n);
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
 s.theme=themeManche(g);s.cat=categorie(g);
 if(["play","reveal"].includes(g.phase)){s.o=c.o;s.der=g.round+1>=g.queue.length;s.voted=Object.keys(g.votes).map(Number)}
 if(g.phase==="reveal"){s.ok=c.ok;s.votes=g.votes;s.detail=c.s[2];s.oeuvre=!c.s[6]}
 return s}

/* ---------- L'atelier : les thèmes créés par l'owner, gardés sur cet ordi ---------- */
const PERSO=load("bl-themes")||{},MAXT=30;for(const[k,t]of Object.entries(PERSO))if(t?.l?.length)THEMES[k]=t;
/* Les listes retirées de l'écran des réglages : cachées sur cet ordi, jamais effacées */
let CACHES=(load("bl-caches")||[]).filter(k=>THEMES[k]),tri=false,sur="";
const visibles=()=>Object.keys(THEMES).filter(k=>!CACHES.includes(k));
const RAYONS=[["Époques","epoques","60 70 80 90 2000 2010 2020"],["Chansons françaises","france","fr60 fr70 fr80 fr90 fr2000 fr2010 fr2020 variete rockfr rap"],["Films","films","film f60 f70 f80 f90 f2000 f2010 f2020 heros horreur comedie"],["Séries","series","serie s60 s70 s80 s90 s2000 s2010 s2020"],["Dessins animés et jeux","dessins","dessin disney anime tele d60 d70 d80 d90 d2000 d2010 d2020 enfants jeu"],["Styles","styles","rock punk indie disco soul rnb rapus electro dance90 country latino italien afro reggae kpop jazz classique"],["Ambiances","ambiances","fete ete viral slow duo bands noel eurovision"]].map(([n,c,l])=>[n,l.split(" "),c]);
/* La catégorie à montrer en décor : celle de la chanson en cours, sinon celle des thèmes choisis s'ils sont tous de la même */
const categorie=g=>{const c=k=>RAYONS.find(r=>r[1].includes(k))?.[2]||"",m=["ready","play","reveal"].includes(g.phase)&&g.queue[g.round],l=new Set((m?[m.k]:g.set.themes).map(c));return l.size===1?[...l][0]:""};
const rayons=()=>{const v=visibles(),r=RAYONS.map(([n,l])=>[n,l.filter(k=>v.includes(k))]),mis=new Set(RAYONS.flatMap(x=>x[1])),a=v.filter(k=>!mis.has(k)),mes=a.filter(k=>PERSO[k]),autres=a.filter(k=>!PERSO[k]);return[["Mes thèmes",mes],...r,["Autres",autres]].filter(x=>x[1].length)};
let at={v:0,mode:"liste"},fab=0,essaiCle=false;
const garderThemes=()=>{save("bl-themes",PERSO);return Object.keys(load("bl-themes")||{}).join()===Object.keys(PERSO).join()};
const atelier=o=>{Object.assign(at,o);at.v++;if(screen==="atelier")render()};
async function fabriquer(){
 const phrase=clean(draft.demande,160);if(!phrase)return atelier({err:"Écris d'abord ce que tu veux écouter."});
 if(Object.keys(PERSO).length>=MAXT)return atelier({err:`Tu as déjà ${MAXT} thèmes : supprimes-en un d'abord.`});
 const my=++fab;atelier({mode:"cours",err:"",etape:"Je lis ta demande",part:0,phrase});const outil=IA.prete?IA:ATELIER;
 const suivi=[(etape,part)=>{at.etape=etape;at.part=Math.max(at.part,part);ECRANS.vif.avance(at)},()=>my===fab];
 try{let r;try{r=await outil.creer(phrase,...suivi)}catch(e){
   /* L'IA de Google ne veut pas : on fait sans elle */
   if(outil===ATELIER||my!==fab)throw e;at.part=0;r=await ATELIER.creer(phrase,...suivi);r.note=["L'IA de Google n'a pas pu répondre : le thème a été fait sans elle.",r.note].filter(Boolean).join(" ")}
  if(my!==fab)return;draft.nomt=nomLibre(r.n);atelier({mode:"fini",neuf:r,liste:false})}
 catch(e){if(my===fab)atelier({mode:"liste",err:e instanceof ATELIER.Souci?e.message:"La création a échoué. Réessaie dans un instant."})}}
async function relier(){
 if(essaiCle)return;essaiCle=true;atelier({err:""});let e="";
 try{await IA.relier(draft.cleia);draft.cleia=""}catch(x){e=x instanceof ATELIER.Souci?x.message:"La clé n'a pas pu être enregistrée sur ce navigateur."}
 essaiCle=false;atelier({err:e});$(IA.prete?"#demande":"#cleia")?.focus()}
const nomLibre=(n,sauf)=>{const pris=Object.entries(THEMES).filter(([k])=>k!==sauf).map(([,t])=>t.n.toLowerCase());let x=n,i=2;while(pris.includes(x.toLowerCase()))x=n.slice(0,25)+" "+i++;return x};

/* ---------- Session ---------- */
let role=null; // "host" | "player"
let G=null,S=null,moi=0,salon=null,run=0,fin=0,debut=0,pend=null,hostUp=true,err="",screen="home",timer,joinT=0,essais=0,muet=false,rangs={};
const ME=load("bl-me")||{},draft={name:ME.name||"",code:"",demande:"",nomt:"",cleia:""};
if(!ME.sec)ME.sec=rid(16);if(!PELUCHES.ok(ME.av))ME.av=PELUCHES.hasard();save("bl-me",ME);
const vue=new URLSearchParams(location.search).get("vue"); // ?vue=ordi ou ?vue=tel pour forcer l'affichage
const TEL=window.TEL??(vue?vue==="tel":/^#[A-Za-z0-9]{6}$/.test(location.hash)||matchMedia("(max-width:760px),(pointer:coarse) and (max-width:1100px)").matches);
const bar=t=>{$("#net").textContent=t};
const statut=()=>bar(!salon?"":!salon.up?"Connexion perdue, on se reconnecte…":role==="player"&&!hostUp?"L'ordi de l'owner est déconnecté, on l'attend…":"");
let lock;const awake=async()=>{try{if(role&&(!lock||lock.released))lock=await navigator.wakeLock.request("screen")}catch{}};
document.addEventListener("visibilitychange",()=>{if(!document.hidden)reveil()});
const reveil=()=>{salon?.sonde();awake()};for(const e of["online","pageshow","focus"])addEventListener(e,reveil);navigator.connection?.addEventListener?.("change",reveil);
const secure=()=>{if(crypto.subtle)return true;role=null;screen="home";err="Le jeu a besoin d'une adresse en https://.";render();return false};

/* ---------- Les salons de cet ordi ----------
   Chaque salon a sa propre sauvegarde : plusieurs peuvent tourner en même temps, un par onglet ou par ordi.
   Un verrou du navigateur empêche d'ouvrir le même salon dans deux onglets. */
const CS="bl-s-",GARDE=1728e5; // gardés deux jours
{const v=load("bl-host");if(v?.code)save(CS+v.code,v);save("bl-host",null)}
const garderSalle=g=>save(CS+g.code,g);
function salons(){let l=[];try{l=Object.keys(localStorage).filter(k=>k.startsWith(CS))}catch{}
 return l.map(k=>{const g=load(k);if(g?.code?.length===6&&Array.isArray(g.players)&&g.set&&Date.now()-g.at<GARDE)return g;if(g)save(k,null)}).filter(Boolean).sort((a,b)=>b.at-a.at)}
let libere=null,occupes="";
const verrou=code=>new Promise(ok=>{if(!navigator.locks)return ok(true);navigator.locks.request("bl-"+code,{ifAvailable:true},l=>{ok(!!l);return l?new Promise(r=>{libere=r}):null}).catch(()=>ok(true))});
const lacher=()=>{libere?.();libere=null};
async function guetter(){if(role||TEL||screen!=="home"||!navigator.locks)return;const o=(await navigator.locks.query()).held.map(l=>l.name).filter(n=>n.startsWith("bl-")).join();if(o!==occupes){occupes=o;if(!role&&screen==="home")render()}}
/* Ferme un salon qui n'est plus ouvert : ses joueurs sont prévenus */
async function eteindre(g){save(CS+g.code,null);if(!crypto.subtle)return;const s=new Salon(g.code[0],await derive(g.code),{subs:["/in"],ondown(){},onmsg(){},onup(){for(const p of g.players)s.tx("/p/"+p.sec,JSON.stringify({non:"L'owner a fermé le salon."}));s.tx("/state","",true);s.q.then(()=>s.clair("/host","",true))}});setTimeout(()=>s.end(),9000)}

/* ---------- Owner ---------- */
let envoi;
function push(){clearTimeout(envoi);envoi=0;if(salon?.up)salon.tx("/state",JSON.stringify(pub(G)),true)}
function commit(doux){G.v++;G.at=Date.now();garderSalle(G);if(doux)envoi||=setTimeout(push,120);else push();render()}
const adieu=(sec,m)=>salon.tx("/p/"+sec,JSON.stringify(m));

async function host(resume){
 if(!secure())return;role="host";err="";screen="wait";render();const my=++run;
 const lettres=Object.keys(BROKERS);
 G=resume||newGame(lettres[essais%lettres.length]+rid(5));G.set.themes=G.set.themes.filter(k=>THEMES[k]&&!CACHES.includes(k));tri=false;sur="";fin=0;if(G.phase==="podium")G.phase="end";enFond();
 const libre=await verrou(G.code);if(my!==run){if(libre)lacher();return}if(!libre){role=null;G=null;screen="home";err="Ce salon est déjà ouvert dans un autre onglet.";return render()}
 const d=await derive(G.code);if(my!==run)return;
 if(!resume)timer=setTimeout(()=>{run++;salon?.end();lacher();salon=G=null;role=null;if(++essais%lettres.length)host();else{screen="home";err="Impossible de joindre le relais de jeu. Vérifie ta connexion.";bar("");render()}},7000);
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
/* La musique de fond, en boucle partout sauf pendant qu'une chanson passe (écoute et réponse). En pause, elle garde sa place.
   Pour en ajouter une : [clé, nom, morceau, extrait Apple, même titre chez Deezer si Apple ne répond pas]. Que des instrumentaux qui ne sont pas des réponses du jeu. */
const FONDS=[
["top50","Top 50","Dream, de P. Lion : la vraie musique du Top 50, en version instrumentale.","AudioPreview124/v4/1f/a9/ee/1fa9ee8d-9660-9f78-55cc-5107d6b8d9d8/mzaf_15624999945256728434.plus.aac.p.m4a","1084589212"],
["tele","Jeu télé","Le générique de Questions pour un champion.","AudioPreview62/v4/a1/56/9e/a1569e2d-f5b0-d1ac-69db-aca90736130c/mzaf_822902261257212668.plus.aac.p.m4a","71380369"],
["cabaret","Cabaret","The Entertainer, de Scott Joplin, au piano.","AudioPreview211/v4/13/1a/b5/131ab55c-aaa8-4af5-d96c-85a0512f689a/mzaf_15054894448054028062.plus.aac.p.m4a","143889612"],
["funk","Funk","Cissy Strut, de The Meters.","AudioPreview211/v4/7e/f6/26/7ef626be-79a4-fc68-928a-3da249ed062e/mzaf_16705754565630302660.plus.aac.p.m4a","735862"],
["bossa","Bossa nova","Soul Bossa Nova, de Quincy Jones.","AudioPreview221/v4/1d/2b/1e/1d2b1e7f-572d-7fbb-3047-1901e4694a82/mzaf_7184392200929826505.plus.aac.p.m4a","2507005"],
["electro","Électro rétro","Popcorn, de Hot Butter.","AudioPreview115/v4/a0/e5/90/a0e590ad-30d6-3857-656d-9f786327163f/mzaf_1086148281360802273.plus.aac.p.m4a","108312306"],
["surf","Surf rock","Walk, Don't Run, de The Ventures.","AudioPreview211/v4/43/a4/0b/43a40ba4-0cdc-eda8-a761-373a7ad477c8/mzaf_12041019832176519106.plus.aac.p.m4a","3998619"],
["rigolo","Rigolo","Spanish Flea, de Herb Alpert.","AudioPreview211/v4/9f/07/10/9f071044-ff94-66f5-5703-4506e1a78a6e/mzaf_10917745685248839014.plus.aac.p.m4a","1035133632"]];
/* Les anciens réglages gardaient seulement oui ou non : oui = Top 50 */
const fondDe=set=>!set||set.fond===true||set.fond===undefined?FONDS[0]:FONDS.find(f=>f[0]===set.fond)||null;
const fond=new Audio;fond.loop=true;fond.preload="auto";let monte=0,secours=false,enCours=null;
fond.onerror=async()=>{if(secours||!enCours)return;secours=true;const f=enCours;try{const u=await ATELIER.extrait("d"+f[4]);if(u&&f===enCours){fond.src=u;ambiance()}}catch{}};
const taire=()=>{monte=0;if(!fond.paused)fond.pause()};
function ambiance(){
 if(role!=="host"||G&&(screen==="game"&&(["play","podium"].includes(G.phase)||G.phase==="reveal"&&!son.paused)))return taire();
 const f=fondDe(G?.set||load("bl-set")||{});if(!f)return taire();
 if(f!==enCours){enCours=f;secours=false;monte=0;fond.src="https://audio-ssl.itunes.apple.com/itunes-assets/"+f[3]}if(fond.paused){dose();fond.play().catch(()=>{})}}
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
function suivante(){if(G.phase!=="reveal")return;son.pause();if(G.round+1>=G.queue.length){tour++;return ceremonie()}G.round++;lancer()}
/* ---------- Le podium : compte à rebours, puis la lumière cherche le 3e, le 2e et le 1er ---------- */
let scene=[],sceneA=0,sceneI=-1;
function ceremonie(){
 const n=Math.min(3,G.players.filter(p=>p.score).length);if(!n){G.phase="end";return commit()}
 scene=[["compte",5000,n]];for(let k=n;k;k--){if(k<n)scene.push(["cherche",k===1?4600:2800,k]);scene.push(["vu",k===1?5500:3000,k])}
 sceneA=Date.now();sceneI=-1;G.phase="podium";fin=sceneA+scene.reduce((s,x)=>s+x[1],0);commit()}
function ouEnEst(){let t=Date.now()-sceneA;for(const[i,[quoi,ms,place]]of scene.entries()){if(t<ms)return{i,quoi,place,sec:Math.ceil((ms-t)/1000),reste:ms-t,ms};t-=ms}return null}
function finCeremonie(){if(G?.phase!=="podium")return;TAMBOUR.stop();fin=0;G.phase="end";commit()}
function dansLaCeremonie(){const e=ouEnEst();if(!e)return finCeremonie();
 if(e.i!==sceneI){sceneI=e.i;e.quoi==="vu"?TAMBOUR.coup(e.place):TAMBOUR.roule(e.ms/1000)}
 ECRANS.vif.podium(e)}
/* Roulement de tambour et coup de cymbale, fabriqués par le navigateur */
const TAMBOUR=(()=>{let c,g,bruit;const pret=()=>{c||=new AudioContext;if(c.state==="suspended")c.resume();
  if(!bruit){bruit=c.createBuffer(1,c.sampleRate*2,c.sampleRate);const d=bruit.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}},
 stop=()=>{if(!g)return;const x=g;g=null;x.gain.cancelScheduledValues(c.currentTime);x.gain.setTargetAtTime(0,c.currentTime,.04);setTimeout(()=>x.disconnect(),400)},
 souffle=(type,f,ou)=>{const s=c.createBufferSource(),q=c.createBiquadFilter();s.buffer=bruit;s.loop=true;q.type=type;q.frequency.value=f;s.connect(q).connect(ou);s.start();return s};
 return{stop,
 roule(dur){try{pret();stop();const t=c.currentTime,v=son.volume,trem=c.createGain(),lfo=c.createOscillator(),prof=c.createGain();g=c.createGain();g.gain.setValueAtTime(.12*v,t);g.gain.linearRampToValueAtTime(.75*v,t+dur);
  trem.gain.value=.55;prof.gain.value=.45;lfo.type="sawtooth";lfo.frequency.setValueAtTime(15,t);lfo.frequency.linearRampToValueAtTime(23,t+dur);lfo.connect(prof).connect(trem.gain);lfo.start();trem.connect(g).connect(c.destination);
  const s=[souffle("lowpass",240,trem),souffle("bandpass",1700,trem),lfo];for(const x of s)x.stop(t+dur+1)}catch{}},
 coup(place){try{pret();stop();const t=c.currentTime,v=son.volume,m=c.createGain();m.connect(c.destination);g=m;const cy=c.createGain();cy.gain.setValueAtTime(.5*v,t);cy.gain.exponentialRampToValueAtTime(.001,t+1.6);cy.connect(m);souffle("highpass",5200,cy).stop(t+1.7);
  const accord=place===1?[[523,0],[659,.14],[784,.28],[1047,.42],[784,.42],[659,.42]]:[[392,0],[494,0],[587,0]];
  for(const[f,d]of accord){const o=c.createOscillator(),e=c.createGain(),l=place===1?2.2:1;o.type="triangle";o.frequency.value=f;e.gain.setValueAtTime(0,t+d);e.gain.linearRampToValueAtTime(.2*v,t+d+.02);e.gain.exponentialRampToValueAtTime(.001,t+d+l);o.connect(e).connect(m);o.start(t+d);o.stop(t+d+l+.1)}}catch{}}}})();
/* Quitter en gardant le salon : il attend sur l'accueil, et les téléphones restent en attente */
function partir(){tour++;son.pause();TAMBOUR.stop();G.at=Date.now();garderSalle(G);clearTimeout(envoi);envoi=0;const s=salon;s.clair("/host","0",true);quit()}
function fermer(){TAMBOUR.stop();const code=G.code;tour++;son.pause();for(const p of G.players)salon.tx("/p/"+p.sec,JSON.stringify({non:"L'owner a fermé le salon."}));salon.tx("/state","",true);const s=salon;s.q.then(()=>s.clair("/host","",true));save(CS+code,null);quit()}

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

function quit(msg=""){clearInterval(timer);clearTimeout(timer);salon?.end();salon=null;lacher();quitte=false;run++;role=null;G=S=pend=null;moi=0;vibre=-1;draft.code=msg?ME.code||"":"";delete ME.code;save("bl-me",ME);
 if(location.hash&&!msg)history.replaceState(null,"",location.pathname+location.search);screen="home";err=msg;hostUp=true;bar("");render()}

/* ---------- Ce que chaque écran reçoit ---------- */
const url=()=>location.origin+location.pathname.replace(/index\.html$/,"");
const noms=set=>set.themes.length>1&&toutes(set)?["Tous les thèmes"]:set.themes.map(k=>THEMES[k].n);
const liste=k=>({k,nom:THEMES[k].n,n:THEMES[k].l.length});
const fiche=({id,name,av,score,serie})=>({id,nom:name,av,score,serie});
const rangee=(ps,f=()=>({}))=>classe(ps).map((p,i)=>({...fiche(p),rang:pos(ps,p),...f(p,i)}));
const salonM=()=>({code:G.code,volume:Math.round(son.volume*100),quitte,erreur:err,partie:screen==="game"&&G.phase!=="lobby",manche:themeManche(G),themes:noms(G.set)});
const mancheM=()=>({...salonM(),numero:G.round+1,total:G.queue.length});
const mien=()=>S.players.find(p=>p.id===moi);
const telM=()=>({moi:fiche(mien()),manche:S.theme,themes:S.themes,numero:S.round+1,total:S.total});
const MODELES={
ordi:{
home(){const o=occupes.split(",");return{erreur:err,salons:salons().map(g=>({code:g.code,themes:noms({themes:g.set.themes.filter(k=>THEMES[k])}),joueurs:g.players.length,numero:g.round+1,total:g.queue.length,phase:g.phase,il:Date.now()-g.at,ouvert:o.includes("bl-"+g.code),sur:efface===g.code}))}},
setup(){const s=G.set;return{...salonM(),n:s.n,dur:s.dur,auto:s.auto,fond:fondDe(s)?.[0]||"",fonds:FONDS.map(([k,nom,morceau])=>({k,nom,morceau})),dispo:dispo(s),tous:toutes(s),pret:s.themes.length>0,niveaux:NIVEAUX,niveau:niveau(s),
 tri,retirees:CACHES.map(liste),confirme:sur?liste(sur):null,rayons:rayons().map(([nom,l])=>({nom,listes:l.map(k=>({...liste(k),sel:s.themes.includes(k)}))}))}},
atelier(){const r=at.mode==="fini"?at.neuf:at.mode==="voir"?PERSO[at.k]:null;
 return{mode:at.mode,erreur:at.err,etape:at.etape,part:at.part,phrase:at.phrase,demande:draft.demande,nom:draft.nomt,sur:at.sur,liste:at.liste,min:ATELIER.MIN,note:r?.note,surs:at.mode==="fini"&&r.surs<r.l.length?r.surs:0,ia:{prete:IA.prete,essai:essaiCle,cle:draft.cleia},chansons:r?.l.map(s=>({titre:s[1],detail:s[2]})),mes:Object.keys(PERSO).map(liste)}},
lobby(){return{...salonM(),joueurs:G.players.map(fiche),url:url(),local:/^(localhost|127\.|\[::1)/.test(location.hostname),total:total(G.set),dur:G.set.dur,niveau:niveau(G.set)[1]}},
ready(){return{...mancheM(),bloque}},
play(){const c=G.queue[G.round];return{...mancheM(),genre:c.k==="classique"?"morceau":c.s[6]||c.k==="comedie"||c.k==="enfants"?"chanson":"oeuvre",choix:c.o.map(([titre,artiste])=>({titre,artiste}))}},
reveal(){const c=G.queue[G.round],vs=Object.values(G.votes);
 return{...mancheM(),pochette:c.s[5],titre:c.s[1],detail:c.s[2],dernier:G.round+1>=G.queue.length,auto:!!(G.set.auto&&fin),choix:c.o.map(([titre],i)=>({titre,juste:i===c.ok,n:vs.filter(v=>v[0]===i).length})),
 classement:rangee(G.players,(p,i)=>({gain:G.votes[p.id]?.[2]||0,saut:(rangs[p.id]??i)-i}))}},
podium(){const c=rangee(G.players);return{...mancheM(),classement:c,scene:ouEnEst()||{quoi:"vu",place:1,sec:0}}},
end(){return{...mancheM(),classement:rangee(G.players)}},
wait(){return{code:""}}},
tel:{
home(){const h=location.hash.slice(1).toUpperCase(),inv=/^[A-Z0-9]{6}$/.test(h);if(inv&&!draft.code)draft.code=h;
 return{nom:draft.name,code:draft.code,av:ME.av,erreur:err,installer:!pose&&(!!invite||ios),aide}},
perso(){return{av:ME.av,onglet}},
lobby(){return{...telM(),joueurs:S.players.length}},
ready(){return telM()},
play(){const m=mon?.r===S.round?mon:null;return{...telM(),choix:S.o.length,repondu:!!pend||S.voted.includes(moi),reponse:m?m.x:null,vitesse:m?m.e/S.dur:1}},
reveal(){const v=S.votes[moi],p=mien(),dev=classe(S.players).filter(q=>q.score>p.score).pop();
 return{...telM(),dernier:!!S.der,vote:!!v,gain:v?.[2]||0,temps:v?.[1]||0,titre:S.o[S.ok][0],detail:S.detail,rang:pos(S.players,p),joueurs:S.players.length,devant:dev?{nom:dev.name,ecart:dev.score-p.score}:null}},
podium(){return telM()},
end(){return{...telM(),rang:pos(S.players,mien()),classement:rangee(S.players,p=>({moi:p.id===moi})).slice(0,5)}},
wait(){return{code:role==="player"?ME.code:""}}}};
let quitte=false,efface="";

/* Installation en appli */
let invite=null,aide=false;const pose=matchMedia("(display-mode:standalone)").matches||navigator.standalone,ios=/iPhone|iPad/.test(navigator.userAgent);
addEventListener("beforeinstallprompt",e=>{e.preventDefault();invite=e;if(screen==="home")render()});

/* ---------- Affichage ---------- */
let cle="",dessin="";
function render(){
 const hote=role==="host"||!role&&!TEL,cote=hote?"ordi":"tel",ph=hote?G?.phase:S?.phase;
 if(perso&&(role?ph!=="lobby":screen!=="home"))perso=false;
 const nom=perso?"perso":screen==="game"?ph:screen;document.body.className=(hote?"ordi ":"tel ")+"e-"+nom;
 document.body.dataset.cat=screen!=="game"||perso?"":hote?categorie(G):String(S.cat||"").replace(/[^a-z]/g,"");
 /* Pendant l'écoute, on ne redessine pas tout à chaque vote : le vinyle tourne sans à-coup */
 const k=screen==="game"&&["play","ready","podium"].includes(ph)?[hote,ph,hote?G.round:S.round,bloque,quitte,hote||!!pend||S.voted?.includes(moi),hote?G.queue[G.round]?.s[0]:0].join():screen==="atelier"?"atelier"+at.v:"";
 if(!k||k!==cle){const a=document.activeElement,f=a?.id?"#"+a.id:a?.dataset?.a?`[data-a="${a.dataset.a}"][data-x="${a.dataset.x}"]`:"",y=scrollY;
  /* Un écran identique n'est pas redessiné : moins de travail pour les téléphones, et aucun toucher perdu */
  const h=ECRANS[cote][nom](MODELES[cote][nom]());
  if(h!==dessin||nom!==vuAvant){const D=()=>app.querySelectorAll("[data-defile]"),ou=nom===vuAvant?Object.fromEntries([...D()].map(e=>[e.dataset.defile,e.scrollTop])):{}; // colonnes qui défilent seules : elles restent où elles étaient
   app.innerHTML=dessin=h;for(const e of D())e.scrollTop=ou[e.dataset.defile]||0;if(f)document.querySelector(f)?.focus({preventScroll:true});scrollTo(0,nom===vuAvant?y:0)}}
 cle=k;vuAvant=nom;
 if(screen==="game"&&ph==="play"){if(hote)ECRANS.vif.votes({joueurs:G.players.length,ont:G.players.filter(p=>G.votes[p.id]).map(fiche)});
  else if(pend||S.voted.includes(moi))ECRANS.vif.attente({n:S.voted.length+(S.voted.includes(moi)?0:1),joueurs:S.players.length})}
 ambiance();tic()}
let vuAvant="";
function tic(){
 const ph=role==="host"?G?.phase:S?.phase;if(screen!=="game"||!ph)return;
 if(role==="host"&&ph==="podium")return dansLaCeremonie();
 const r=Math.max(0,fin-Date.now()),s=Math.ceil(r/1000);
 ECRANS.vif.temps({phase:ph,sec:ph==="ready"?Math.min(3,Math.max(1,s)):s,part:r/(role==="host"?G.set.dur*1000:S.dur)});
 if(role==="host"){
  if(ph==="play"&&!r)reveler();
  else if(ph==="reveal"&&G.set.auto&&fin&&!r)suivante()}}
setInterval(tic,100);
setInterval(()=>{if(role==="host"&&G&&screen!=="wait")push()},3000);
setInterval(()=>salon?.surveille(),1000);setInterval(guetter,2000);
/* Un onglet caché est ralenti par le navigateur : une horloge à part garde la partie à l'heure quand plusieurs salons tournent sur le même ordi */
let horloge;function enFond(){if(horloge)return;try{horloge=new Worker(URL.createObjectURL(new Blob(["setInterval(()=>postMessage(0),100)"],{type:"text/javascript"})));let n=0;
 horloge.onmessage=()=>{if(!document.hidden||role!=="host"||!G)return;n++;tic();if(n%10===0)salon?.surveille();if(n%30===0&&screen!=="wait")push();if(n%40===0)salon?.nets.forEach(x=>x.battre())}}catch{}}

/* ---------- Actions ---------- */
const regle=f=>{f(G.set);save("bl-set",G.set);commit(true)};
const A={
create(){essais=0;host()},rhost(c){const g=load(CS+c);if(g)host(g);else render()},
effacer(c){if(efface!==c){efface=c;render();return setTimeout(()=>{if(efface===c){efface="";if(screen==="home")render()}},4000)}efface="";const g=load(CS+c);if(g)eteindre(g);render()},
atelier(){at.v++;if(at.mode!=="fini")at={v:at.v,mode:"liste"}; // un thème prêt mais pas encore ajouté reste là
 screen="atelier";render()},retour(){fab++;screen="setup";render()},stopper(){fab++;atelier({mode:"liste",err:""})},
idee(x){draft.demande=x;atelier({err:""});$("#demande").focus()},fabriquer,relier,delier(){IA.delier();atelier({err:""})},refaire(){atelier({mode:"liste",err:""});$("#demande").focus()},
liste(){atelier({liste:!at.liste})},voir(k){draft.nomt=PERSO[k].n;atelier({mode:"voir",k,liste:false,sur:false,err:""})},
retirer(i){const r=at.mode==="fini"?at.neuf:PERSO[at.k];if(r.l.length<=ATELIER.MIN)return;r.l.splice(+i,1);if(+i<r.surs)r.surs--;if(at.mode==="voir")garderThemes();atelier({})},
surs(){const r=at.neuf;r.l.length=r.surs;r.surs=0;r.note="";atelier({})},
ajouter(){const neuf=at.mode==="fini",k=neuf?"p"+rid(8):at.k,n=nomLibre(clean(draft.nomt,28)||(neuf?at.neuf.n:PERSO[k].n),k);
 if(!neuf){PERSO[k].n=n;garderThemes();return atelier({mode:"liste",err:""})}
 PERSO[k]={n,l:at.neuf.l,note:at.neuf.note};if(!garderThemes()){delete PERSO[k];garderThemes();return atelier({err:"Il n'y a plus de place sur ce navigateur : supprime un ancien thème, puis réessaie."})}
 THEMES[k]=PERSO[k];draft.demande="";at={v:at.v+1,mode:"liste"};screen="setup";regle(s=>s.themes=[k])},
oter(){if(!at.sur){atelier({sur:true});return}const k=at.k;CACHES=CACHES.filter(x=>x!==k);save("bl-caches",CACHES);delete PERSO[k];delete THEMES[k];garderThemes();G.queue=[];regle(s=>s.themes=s.themes.filter(x=>x!==k));atelier({mode:"liste",err:""})},
theme(x){regle(s=>s.themes=s.themes.includes(x)?s.themes.filter(k=>k!==x):[...s.themes,x])},
tous(){regle(s=>s.themes=toutes(s)?[]:visibles())},
trier(){tri=!tri;sur="";render()},enlever(k){if(visibles().length>1){sur=k;render();$('[data-a="garder"]').focus()}},garder(){sur="";render()},
oui(){const k=sur;sur="";CACHES=[...CACHES,k];save("bl-caches",CACHES);regle(s=>s.themes=s.themes.filter(x=>x!==k))},
remettre(k){CACHES=CACHES.filter(x=>x!==k);save("bl-caches",CACHES);regle(()=>{})},
n(x){regle(s=>s.n=+x)},moins(){regle(s=>s.n=Math.max(1,s.n-1))},plus(){regle(s=>s.n=Math.min(100,s.n+1))},
dur(x){regle(s=>s.dur=+x)},niv(x){regle(s=>s.niv=+x)},auto(x){regle(s=>s.auto=x==="1")},fond(x){regle(s=>s.fond=x||false)},
ouvrir(){err="";G.phase="lobby";screen="game";commit()},regler(){err="";G.phase="lobby";screen="setup";commit()},
kick(x){sortir(+x)},start(){if(G.players.length&&G.set.themes.length){err="";demarrer()}},
son(){taire();son.play().then(jouer).catch(()=>{})},reveal:reveler,next:suivante,pause(){fin=0;ECRANS.vif.pause()},
fermer(){quitte=true;render();$('[data-a="rester"]')?.focus()},rester(){quitte=false;render()},garderSalon:partir,fermerSalon:fermer,passer:finCeremonie,
perso(){perso=true;onglet=0;render();scrollTo(0,0)},onglet(x){onglet=+x;render()},piece(x){ME.av[onglet]=+x;save("bl-me",ME);render()},hasard(){ME.av=PELUCHES.hasard();save("bl-me",ME);render()},
fini(){perso=false;if(role)salon.tx("/in",JSON.stringify({t:"av",av:ME.av,sec:ME.sec}));render()},join(){join(draft.code)},vote(x){voter(+x)},
leave(){salon.tx("/in",JSON.stringify({t:"leave",sec:ME.sec}));quit()},annuler(){quit()},
install(){if(invite){invite.prompt();invite=null}else aide=true;render()},scan(){scanner()}};
app.addEventListener("click",e=>{const b=e.target.closest("[data-a]");if(b&&!b.disabled)A[b.dataset.a](b.dataset.x)});
app.addEventListener("input",e=>{const t=e.target;if(t.id==="vol"){son.volume=t.value/100;save("bl-vol",+t.value)}else if(t.id in draft)draft[t.id]=t.value});
app.addEventListener("keydown",e=>{if(e.key==="Escape"&&sur)return A.garder();if(e.key==="Escape"&&quitte)return A.rester();if(e.key==="Enter"&&e.target.id==="cleia")return A.relier();if(e.key==="Enter"&&e.target.matches("#name,#code")){e.target.blur();if(e.target.id==="code"||draft.code)A.join()}});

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
render();guetter();
if(ME.code&&TEL&&(!location.hash||location.hash.slice(1).toUpperCase()===ME.code))join(ME.code); // page rechargée en pleine partie
}
