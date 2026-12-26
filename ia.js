/* L'IA des thèmes : Gemini lit la demande, l'analyse, choisit les chansons et écrit les réponses pièges.
   Chaque titre est ensuite vérifié sur Apple Music (secours : Deezer) : ce qui n'existe pas est écarté.
   La clé est celle de l'owner, collée par lui dans le jeu. Elle reste dans ce navigateur et ne part que chez Google. */
const IA=(()=>{
const{Souci,MIN,MAXI,nu,mots,coeur,meme,titre,net,dz,chacun,pieger,REJET,CRU}=ATELIER;
const GOOGLE="https://generativelanguage.googleapis.com/v1beta/",APPLE="https://itunes.apple.com/",RANGE="bl-ia";
const cle=()=>{try{return localStorage.getItem(RANGE)||""}catch{return""}};
const REFUS="Google refuse cette clé. Vérifie que tu l'as copiée en entier.";

/* ---------- Gemini ---------- */
let choixM=null;
async function appel(chemin,c,corps,delai=20e3){
 try{return await fetch(GOOGLE+chemin,{method:corps?"POST":"GET",headers:{"x-goog-api-key":c,...(corps?{"content-type":"application/json"}:{})},body:corps&&JSON.stringify(corps),signal:AbortSignal.timeout(delai)})}
 catch{throw new Souci("L'IA de Google ne répond pas. Vérifie la connexion de l'ordi, puis réessaie.")}}
/* Les modèles changent souvent de nom : on demande la liste, du plus récent au plus léger, parmi ceux que Google offre gratuitement */
async function modeles(c){
 const r=await appel("models?pageSize=200",c);if([400,401,403].includes(r.status))throw new Souci(REFUS);if(!r.ok)throw new Souci("L'IA de Google est indisponible pour l'instant. Réessaie dans un moment.");
 const force=n=>(/-lite/.test(n)?0:100)+(/latest/.test(n)?3.9:parseFloat(n.match(/gemini-(\d+(\.\d+)?)/)?.[1]||0));
 const l=((await r.json()).models||[]).filter(m=>m.supportedGenerationMethods?.includes("generateContent")).map(m=>m.name).filter(n=>/^models\/gemini-(\d+(\.\d+)?-)?(hydrogen|flash)(-lite)?(-latest)?$/.test(n)).sort((a,b)=>force(b)-force(a));
 if(!l.length)throw new Souci("Cette clé ne donne accès à aucune IA utilisable.");
 return l}
async function relier(c){c=String(c||"").trim();if(!/^[\w.-]{20,}$/.test(c))throw new Souci("Colle la clé en entier : c'est une longue suite de lettres et de chiffres.");choixM=await modeles(c);localStorage.setItem(RANGE,c)}
const delier=()=>{choixM=null;localStorage.removeItem(RANGE)};
/* La réponse peut être coupée en route : on garde les morceaux complets */
function lire(t){t=t.slice(t.indexOf("{"));try{return JSON.parse(t)}catch{}
 for(let i=t.lastIndexOf("}");i>0;i=t.lastIndexOf("}",i-1))try{return JSON.parse(t.slice(0,i+1)+"]}")}catch{}
 return null}
/* La réponse arrive au fil de l'eau. Un modèle saturé peut rester muet : 12 s sans rien recevoir, et on passe au suivant. */
async function ecouter(m,c,question,voir){
 const stop=new AbortController;let t,muet=false;const veille=()=>{clearTimeout(t);t=setTimeout(()=>{muet=true;stop.abort()},12e3)},fin=setTimeout(()=>{muet=true;stop.abort()},170e3);veille();
 try{const r=await fetch(GOOGLE+m+":streamGenerateContent?alt=sse",{method:"POST",signal:stop.signal,headers:{"x-goog-api-key":c,"content-type":"application/json"},
   body:JSON.stringify({contents:[{role:"user",parts:[{text:question}]}],generationConfig:{responseMimeType:"application/json",temperature:.8,maxOutputTokens:32768,...(/-lite/.test(m)?{}:{thinkingConfig:{includeThoughts:true}})}})});
  if(!r.ok)return{code:r.status,mot:await r.text()};
  let texte="",tampon="";const l=r.body.getReader(),d=new TextDecoder;
  try{for(;;){const{done,value}=await l.read();if(done)break;veille();tampon+=d.decode(value,{stream:true});const lignes=tampon.split("\n");tampon=lignes.pop();
   for(const x of lignes){if(!x.startsWith("data:"))continue;let j;try{j=JSON.parse(x.slice(5))}catch{continue}
    texte+=(j.candidates?.[0]?.content?.parts||[]).filter(p=>!p.thought).map(p=>p.text||"").join("")}
   voir((texte.match(/"t"\s*:/g)||[]).length)}}
  catch{if((texte.match(/"t"\s*:/g)||[]).length<30)return{code:0,muet}} // coupée tard : on garde ce qui est arrivé
  return{code:200,texte}}
 catch{return{code:0,muet}}finally{clearTimeout(t);clearTimeout(fin)}}
async function demander(question,voir=()=>{}){
 const c=cle();choixM||=await modeles(c);let quota=false,bouche=false,essais=0;
 const forts=choixM.filter(m=>!/-lite/.test(m)),legers=choixM.filter(m=>/-lite/.test(m)).slice(0,4);
 for(const m of[...(Date.now()<repos?[]:forts.slice(0,5)),...legers,...legers.slice(0,1)]){
  if(!/-lite/.test(m)&&(bouche||essais++>3))continue;voir(0);
  const r=await ecouter(m,c,question,voir);
  if(r.code===401||r.code===403||r.code===400&&/API_KEY/.test(r.mot))throw new Souci(REFUS);
  if(r.code===200){const j=lire(r.texte);if(Array.isArray(j?.morceaux)&&j.morceaux.length)return j;continue}
  if(r.code===429)quota=true;if(!r.code&&!navigator.onLine)throw new Souci("L'ordi n'est plus connecté à internet.");
  /* Un gros modèle muet : les autres le sont sans doute aussi, on prend les légers pendant dix minutes */
  if(!r.code&&!/-lite/.test(m)){bouche=true;repos=Date.now()+6e5}}
 throw new Souci(quota?"Tu as utilisé toutes les demandes gratuites de l'IA pour le moment. Réessaie dans quelques minutes, ou demain.":"L'IA de Google est débordée en ce moment. Réessaie dans quelques minutes.")}
let repos=0;

const PAR_ARTISTE=6; // sauf si la demande vise quelques artistes précis
const consigne=(phrase,n,deja,ratees,trop)=>`Tu prépares un thème de blind test musical pour des joueurs français.
Demande de l'organisateur : « ${phrase} »

1. Analyse la demande : style, époque, langue, pays, artistes, ambiance, exclusions, et ce qu'elle sous-entend. Respecte tout, surtout les exclusions.
2. Choisis ${n} morceaux qui correspondent vraiment, les plus reconnaissables d'abord.
 - Uniquement des morceaux qui existent, avec leur titre exact et leur interprète d'origine. En cas de doute, n'en parle pas. Ni reprise, ni live, ni remix.
 - Le lien avec la demande doit être réel et précis. Ne remplis pas avec des tubes sans rapport : mieux vaut moins de morceaux.
 - Chaque morceau une seule fois, et 4 au plus par artiste, sauf si la demande vise certains artistes.
3. Pour chaque morceau, écris 3 mauvaises réponses qui piègent : elles ressemblent à la bonne (titre proche, même artiste, même style ou même époque), elles existent, et aucune ne peut être jugée juste.

Si le joueur doit deviner un film, une série, un jeu, un dessin animé ou une émission, "genre" vaut "oeuvres", "o" est le nom français de l'œuvre et les pièges sont d'autres œuvres ; plusieurs morceaux par œuvre sont permis. Sinon "genre" vaut "chansons" et les pièges s'écrivent "Titre|Artiste".
${deja.length?`\nDéjà dans le thème, ne les redonne pas : ${deja.join(" ; ")}\n`:""}${trop.length?`\nAssez de titres de ces artistes, propose-en d'autres : ${trop.join(", ")}\n`:""}${ratees.length?`\nIntrouvables, ne les redonne pas : ${ratees.join(" ; ")}\n`:""}
Réponds en JSON, dans cet ordre :
{"nom":"nom court du thème, 28 caractères au plus","analyse":"une phrase simple, sans « je » ni « vous », qui décrit le thème","genre":"chansons","morceaux":[{"t":"titre","a":"artiste","o":"","p":["Titre|Artiste","Titre|Artiste","Titre|Artiste"]}]}`;

/* Relecture : l'IA repasse sur sa propre liste et ne garde que ce qui colle à la demande */
async function relire(phrase,l,oeuvres){
 if(!l.length)return new Set;
 try{const r=await demander(`Un organisateur de blind test demande : « ${phrase} »
Voici une liste de morceaux proposés. Certains n'ont rien à voir avec la demande. Garde ceux dont tu es sûr qu'ils ont un lien réel avec elle (si elle parle d'un film, d'une série ou d'une saga : le morceau s'y entend vraiment ou a été écrit pour). Écarte les autres, et ceux dont tu doutes.
${l.map(([w,x],i)=>`${i+1}. ${x.t} – ${x.a}${oeuvres?" → "+w.o:""}`).join("\n")}

Réponds en JSON avec les numéros gardés : {"morceaux":[1,2]}`);
  return new Set(r.morceaux.map(n=>l[+n-1]).filter(Boolean))}catch{return new Set(l)}}

/* ---------- Apple Music ---------- */
let annuaire,bloque=false,credit=[];
const artistes=()=>annuaire||=fetch("artistes.json").then(r=>r.json()).catch(()=>{annuaire=null;return{}});
async function apple(chemin,n=200){if(bloque)return[];
 try{const r=await fetch(APPLE+chemin+`&entity=song&limit=${n}&country=FR`,{signal:AbortSignal.timeout(15e3)});if(!r.ok)throw 0;return(await r.json()).results||[]}catch{bloque=true;return[]}}
/* Apple n'accepte qu'une vingtaine de recherches par minute : au-delà, on passe par Deezer */
async function chercher(mot,n){credit=credit.filter(t=>Date.now()-t<60e3);if(credit.length>=16)return[];credit.push(Date.now());return apple("search?term="+encodeURIComponent(mot),n)}
const fiche=x=>{
 if(x.kind!=="song"||!x.previewUrl?.includes("/itunes-assets/")||REJET.test(x.trackName)||/karaok|tribute|made famous|in the style/i.test(x.artistName+" "+x.collectionName))return null;
 return{id:x.trackId,t:titre(x.trackName),a:x.artistName,aid:x.artistId,al:x.collectionName||"",s:x.previewUrl.split("/itunes-assets/")[1],im:(x.artworkUrl100||"").replace("100x100bb","600x600bb")}};
const memeArt=(a,b)=>{const x=nu(a),y=nu(b);return x===y||Math.min(x.length,y.length)>2&&(x.includes(y)||y.includes(x))};
const premier=a=>a.split(/\s*(?:,|&|\/|\bfeat\.?\b|\bft\.?\b|\bavec\b|\bet\b| x )\s*/i)[0]||a;
/* 2 = même titre, 1 = titre plus long ou plus court, 0 = autre chose */
const pareil=(w,x)=>{const a=coeur(w.t),b=coeur(x.t),bon=memeArt(w.a,x.a)||memeArt(premier(w.a),x.a)||w.o&&nu(w.o).length>3&&nu(x.al||"").includes(nu(w.o));
 return!bon?0:a===b?2:Math.min(a.length,b.length)>5&&(a.startsWith(b)||b.startsWith(a))?1:0};
const prendre=(w,l)=>l.find(x=>pareil(w,x)===2)||l.find(x=>pareil(w,x)===1);

/* Les chansons des thèmes du jeu ont déjà leur extrait Apple */
let connues;
function connue(w){
 if(!connues){connues=new Map;for(const th of Object.values(THEMES))for(const s of th.l){if(!s[4])continue;const i=s[2].lastIndexOf(" – "),[t,a]=s[6]?[s[1],s[2]]:[s[2].slice(0,i),s[2].slice(i+3)],k=coeur(t);
  if(!connues.has(k))connues.set(k,[]);connues.get(k).push({id:s[0],t:titre(t),a,al:s[6]?"":s[1],s:s[4],im:s[5],jeux:s[6]?s[7]:null})}}
 return prendre(w,connues.get(coeur(w.t))||[])}

/* Retrouve chaque morceau proposé ; garde au passage le répertoire des artistes pour les pièges */
async function verifier(liste,rep,avance){
 const reste=[],ok=[];for(const w of liste){const x=connue(w);x?ok.push([w,x]):reste.push(w)}
 const an=await artistes(),qui=w=>an[nu(w.a)]||an[nu(premier(w.a))],parId=new Map,sans=new Map;
 for(const w of reste){const i=qui(w),m=i?parId:sans,k=i||nu(premier(w.a));if(!m.has(k))m.set(k,[]);m.get(k).push(w)}
 const ranger=l=>{for(const x of l){if(CRU.test(x.t))continue;if(!rep.has(x.aid))rep.set(x.aid,[]);const d=rep.get(x.aid);if(!d.some(y=>coeur(y.t)===coeur(x.t)))d.push({...x,r:1e6-d.length*5e3})}};
 let rates=[];const trier=(ws,l)=>{l=l.map(fiche).filter(Boolean);ranger(l);for(const w of ws){const x=prendre(w,l);x?ok.push([w,x]):rates.push(w)}};
 /* Les titres les plus connus de six artistes d'un coup */
 const lots=[],ids=[...parId.keys()];while(ids.length)lots.push(ids.splice(0,6));
 let fait=0;const trois=async(l,f)=>{let i=0;await Promise.all([0,1,2].map(async()=>{while(i<l.length)await f(l[i++])}))};
 await trois(lots,async lot=>{trier(lot.flatMap(i=>parId.get(i)),await apple("lookup?id="+lot.join(),130));avance(++fait/lots.length*.5)});
 /* Moins connu, ou artiste inconnu de l'annuaire : une recherche précise */
 const autres=rates;rates=[];await trois([...autres.map(w=>[w]),...sans.values()],async ws=>trier(ws,await chercher(ws.length>1?premier(ws[0].a):premier(ws[0].a)+" "+ws[0].t,ws.length>1?100:15)));
 avance(.75);
 /* Pas chez Apple : Deezer */
 const perdus=rates;rates=[];await chacun(perdus,async w=>{const d=await dz(`search?limit=12&q=${encodeURIComponent(premier(w.a)+" "+w.t)}`),x=prendre(w,(d.data||[]).map(net).filter(s=>s?.p));
  x?ok.push([w,{id:"d"+x.id,t:x.t,a:x.a,al:"",s:"",im:x.im}]):rates.push(w)},x=>avance(.75+x*.25));
 return{ok,rates}}

/* ---------- La fabrication ---------- */
const propre=(s,n)=>String(s??"").replace(/\s+/g," ").trim().slice(0,n);
async function creer(phrase,dire=()=>{},vit=()=>true){
 const etape=(t,x)=>{if(!vit())throw new Souci("");dire(t,x)};bloque=false;connues=null;
 const l=[],cles=new Set,rep=new Map,ratees=[],dits=new Set,ecartes=[],surplus=[],parArt={},bruts=[];let nom="",analyse="",oeuvres=false,deezer=0,note="",surs=0,varie=false;
 const ajouter=(w,x)=>{const k=oeuvres?coeur(x.t)+nu(x.a):coeur(x.t);if(l.length>=MAXI||cles.has(k)||cles.has(x.id)||CRU.test(x.t))return;cles.add(k).add(x.id);
  const rep1=oeuvres?w.o:x.t,ia=[];for(const p of w.p){const[t,a=""]=p.split("|").map(y=>y.trim());if(t&&t.length<60&&!meme(t,rep1)&&!ia.some(y=>meme(y.split("|")[0],t)))ia.push(oeuvres?t:t+"|"+a)}
  if(!x.s)deezer++;bruts.push({w,x,ia});l.push(oeuvres?[x.id,w.o,x.t+" – "+x.a,"x",x.s,x.im,0,[]]:[x.id,x.t,x.a,"x",x.s,x.im,1,[]])};
 for(let tour=0;tour<3&&l.length<MIN;tour++){
  const bas=.04+tour*.28,dit=tour?`Il manque ${MIN-l.length} chansons, l'IA en cherche d'autres`:"L'IA analyse ta demande et choisit les chansons";etape(dit,bas);const r=await demander(consigne(phrase,tour?Math.min(120,(MIN-l.length)*2+15):130,[...l.map(s=>s[1]+(oeuvres?" ("+s[2]+")":"")),...[...ecartes,...surplus].map(([w])=>w.t)],ratees.slice(-60),Object.keys(parArt).filter(a=>parArt[a]>=PAR_ARTISTE)),n=>{if(vit())dire(n?`L'IA a déjà choisi ${n} chansons`:dit,bas+.16*Math.min(1,n/130))});
  if(!tour){nom=propre(r.nom,28);analyse=propre(r.analyse,240);oeuvres=r.genre==="oeuvres"}
  const liste=r.morceaux.slice(0,160).map(w=>({t:propre(w?.t,90),a:propre(w?.a,70),o:propre(w?.o,60),p:(Array.isArray(w?.p)?w.p:[]).slice(0,5).map(x=>propre(x,110))})).filter(w=>{const k=coeur(w.t)+nu(w.a);return w.t&&w.a&&(!oeuvres||w.o)&&!dits.has(k)&&dits.add(k)});
  const v="Je vérifie chaque titre sur Apple Music";etape(v,bas+.17);
  const{ok,rates}=await verifier(liste,rep,x=>etape(v,bas+.17+Math.min(1,x)*.1));
  const ordre=new Map(liste.map((w,i)=>[w,i]));ok.sort((a,b)=>ordre.get(a[0])-ordre.get(b[0]));
  etape("L'IA relit sa liste et écarte les hors-sujet",bas+.27);const bons=await relire(phrase,ok,oeuvres);if(!tour)varie=!oeuvres&&new Set(liste.map(w=>nu(premier(w.a)))).size>7;
  for(const p of ok){const a=nu(premier(p[1].a));if(!bons.has(p))ecartes.push(p);else if(varie&&(parArt[a]||0)>=PAR_ARTISTE)surplus.push(p);else{const n=l.length;ajouter(...p);if(l.length>n)parArt[a]=(parArt[a]||0)+1}}ratees.push(...rates.map(w=>w.t+" ("+w.a+")"))}
 for(const p of surplus)if(l.length<MIN)ajouter(...p);
 /* Demande étroite : on reprend les titres écartés, en le disant */
 if(l.length<MIN){const avant=l.length;surs=bruts.length;for(const p of ecartes)if(l.length<MIN)ajouter(...p);const n=l.length-avant;if(n)note=n>1?`Il n'y avait que ${avant} titres vraiment dans le sujet : les ${n} derniers de la liste sont plus éloignés.`:""}
 /* Toujours pas assez : d'autres titres connus des artistes choisis par l'IA */
 if(!oeuvres&&l.length>=20&&l.length<MIN){const eus=l.length,arts=new Set(bruts.map(b=>nu(b.x.a))),r=[...rep.values()].filter(d=>d.length&&arts.has(nu(d[0].a)));
  for(let i=0;i<40&&l.length<MIN;i++)for(const d of r)if(d[i]&&l.length<MIN)ajouter({p:[]},d[i]);
  if(l.length>eus)note+=(note?" ":"")+`J'ai complété avec ${l.length-eus} autres titres des mêmes artistes.`}
 if(l.length<MIN)throw new Souci(`L'IA n'a trouvé que ${l.length} chansons, il en faut ${MIN}. Essaie une demande plus large.`);

 etape("Je prépare les réponses pièges",.92);await new Promise(r=>setTimeout(r,30));
 const tous=bruts.map(({x,w})=>({t:oeuvres?w.o:x.t,a:x.a,aid:oeuvres?nu(w.o):x.aid||nu(x.a),r:5e5})).filter((s,i,t)=>s.t.length<46&&(!oeuvres||t.findIndex(y=>y.t===s.t)===i)),peu=new Set(tous.map(s=>s.aid)).size<4;
 const f=l.filter((s,i)=>{const{x,ia,w}=bruts[i],o={t:s[1],a:x.a,aid:oeuvres?nu(w.o):x.aid||nu(x.a),r:5e5};
  const autres=oeuvres?pieger(o,new Map,new Map,tous,false).map(j=>j.map(y=>y.split("|")[0])):x.jeux||pieger(o,peu&&!rep.has(o.aid)?new Map([[o.aid,tous.filter(y=>y.aid===o.aid)]]):rep,new Map,tous,peu);
  s[7]=[...(ia.length>2?[ia]:[]),...autres].filter(j=>j?.length>2).slice(0,4);return s[7].length});
 const dedans=surs&&surs<l.length?f.filter(s=>l.indexOf(s)<surs).length:0;
 if(f.length<MIN)throw new Souci(`Je n'ai pu préparer que ${f.length} chansons complètes, il en faut ${MIN}. Essaie une demande plus large.`);
 return{n:nom||propre(phrase,28),l:f,surs:dedans>=20?dedans:0,note:[analyse&&analyse.replace(/[.\s]*$/,"."),note,deezer?`${deezer} extraits viennent de Deezer, car Apple ne les a pas donnés.`:""].filter(Boolean).join(" ")}}

return{creer,verifier,relier,delier,get prete(){return!!cle()}}})();
