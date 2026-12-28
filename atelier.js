/* L'atelier : fabrique un thème à partir d'une phrase, avec le catalogue public de Deezer.
   Même format que chansons.js : [id, titre, artiste, groupe, extrait, pochette, 1, jeux de pièges]
   Les adresses d'extraits de Deezer expirent : on garde l'id, et le jeu redemande l'adresse au moment de jouer. */
const ATELIER=(()=>{
const MIN=100,CIBLE=110,MAXI=150;
class Souci extends Error{}

/* ---------- Deezer (JSONP : son API n'autorise pas fetch depuis une page) ---------- */
let num=0,dernier=0;
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const brut=chemin=>new Promise((ok,ko)=>{
 const nom="dz"+(++num)+"_"+Date.now(),s=document.createElement("script"),t=setTimeout(()=>f(ko),10e3);
 const f=(g,x)=>{clearTimeout(t);s.remove();window[nom]=()=>{delete window[nom]};g(x)};
 window[nom]=d=>{f(ok,d);delete window[nom]};s.onerror=()=>f(ko);
 s.src="https://api.deezer.com/"+chemin+(chemin.includes("?")?"&":"?")+"output=jsonp&callback="+nom;document.head.append(s)});
async function dz(chemin){
 for(let i=0;i<4;i++){
  /* Deezer accepte 50 demandes toutes les 5 s : on reste en dessous */
  const q=Math.max(Date.now(),dernier+115);dernier=q;await pause(q-Date.now());
  try{const d=await brut(chemin);if(d.error?.code===4){await pause(1500);continue}return d.error?{}:d}catch{await pause(700)}}
 throw new Souci("Deezer ne répond pas. Vérifie la connexion de l'ordi, puis réessaie.")}
async function chacun(liste,f,fait=()=>{}){const out=[];let i=0,n=0;
 await Promise.all(Array.from({length:6},async()=>{while(i<liste.length){const k=i++;out[k]=await f(liste[k]);fait(++n/liste.length)}}));return out}

/* ---------- Titres ---------- */
const nu=s=>{const x=String(s).toLowerCase().normalize("NFD").replace(/\p{M}/gu,"").replace(/œ/g,"oe").replace(/&/g,"et");return x.replace(/[^\p{L}\p{N}]/gu,"")||x};
const mots=s=>String(s).toLowerCase().normalize("NFD").replace(/\p{M}/gu,"").split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const REJET=/karaok|\blive\b|en concert|remix|\bmix(ed)?\b|sped up|slowed|nightcore|8.?bit|workout|music box|instrumental|playback|a cap+ell?a|tribute|hommage|made famous|in the style|originally performed|\bcovers?\b|reprise|berceuse|lullab|medley|megamix|interlude|colors (show|series)|\bsession\b|\bintro\b|\bskit\b|commentary|acoustic|acoustique|unplugged|\bdemo\b|^chapitre \d|\b\d+ minutes\b/i;
const CRU=/\b(rape|nigga\w*|bitch\w*|fuck\w*|pute\w*|suce\w*|baise\w*|dick|pussy)\b|\w\*+\w/i;
const EXTRA=/feat|\bft\b|remaster|version|edit|mono|stereo|radio|single|bande originale|extrait|g[ée]n[ée]rique|soundtrack|from |tir[ée]|bonus|explicit|deezer|pilule|^d[eu]s? "|with |avec |\b(19|20)\d\d\b/i;
const titre=t=>{let s=String(t).replace(/\|/g," ").replace(/\s*[(\[](?:feat|ft|avec|with)\b[^)\]]*[)\]]/gi,"").trim();
 for(let i=0;i<3;i++)s=s.replace(/\s*[(\[]([^()\[\]]*)[)\]]\s*$/,(m,x)=>EXTRA.test(x)?"":m).replace(/\s+[-–]\s+([^-–]+)$/,(m,x)=>EXTRA.test(x)?"":m);
 return s.trim()};
const coeur=t=>nu(t.replace(/[(\[].*?[)\]]/g," ").trim()||t);
/* Une seule lettre ajoutée, retirée ou changée (c est le plus court) */
const uneLettre=(c,l)=>{if(l.length-c.length>1)return false;let i=0;while(i<c.length&&c[i]===l[i])i++;return c.slice(i+(c.length===l.length))===l.slice(i+1)};
/* Deux titres trop proches pour qu'un joueur puisse trancher */
const meme=(a,b)=>{const x=coeur(a),y=coeur(b);if(x===y)return true;const[c,l]=x.length<y.length?[x,y]:[y,x];if(c.length>5&&(l.startsWith(c)||uneLettre(c,l)))return true;
 if(c.length<9)return false;const p=tri(c),q=tri(l);let n=0;for(const k of p)if(q.has(k))n++;return 2*n/(p.size+q.size)>.8}; // une faute de frappe près
const trois=new Map,tri=t=>{if(!trois.has(t)){const s="^"+mots(t).join(" ")+"$",e=new Set;for(let i=0;i<s.length-2;i++)e.add(s.slice(i,i+3));trois.set(t,e)}return trois.get(t)};
const proche=(a,b)=>{const x=tri(a),y=tri(b);let n=0;for(const k of x)if(y.has(k))n++;
 return 2*n/(x.size+y.size||1)+(mots(a)[0]===mots(b)[0]?.12:0)-Math.min(.2,Math.abs(a.length-b.length)/60)};
/* L'année d'enregistrement est écrite dans le code ISRC : FR6V8 10 99768 */
const annee=c=>{const m=/^[A-Z]{2}[A-Z0-9]{3}(\d\d)\d{5}$/.exec(c||"");return m?(+m[1]>35?1900:2000)+ +m[1]:0};
const net=t=>{
 if(!t?.id||!t.title||!t.artist?.name)return null;
 if(REJET.test(t.title+" "+(t.title_version||""))||REJET.test(t.artist.name)||/karaok|tribute|made famous|in the style/i.test(t.album?.title||""))return null;
 const n=titre(t.title);if(!n||n.length>60||/^(various|multi.?interpr|artistes? divers|deezer$)/i.test(t.artist.name))return null;
 return{id:t.id,t:n,a:t.artist.name.replace(/\|/g," ").trim(),aid:t.artist.id,r:t.rank||0,y:annee(t.isrc),p:!!t.preview,im:t.album?.cover_big||t.album?.cover_medium||""}};

/* ---------- Comprendre la demande ---------- */
const VIDE=new Set("je j tu on nous veux voudrais voudrait aimerais aimerait peux pourrais fais faire cree creer ajoute ajouter mets mettre donne trouve cherche genere moi me nous un une des de du d le la les l theme themes quiz blind test jeu chanson chansons musique musiques titre titres morceau morceaux son sons tube tubes hit hits playlist sur avec pour dans qui que qu sont est soit ont parle parlent plein beaucoup meilleur meilleurs meilleure meilleures plus grand grands grandes connu connus connue connues celebre celebres populaire populaires style styles genre genres type ambiance s il te plait stp svp merci bien et ou en a au aux".split(" "));
const GENRES=new Set("rock pop jazz blues zouk metal punk disco funk soul reggae ragga dancehall rap drill trap rnb kpop jpop country folk classique opera techno house trance electro dance dubstep salsa bachata reggaeton latino rai gospel ska grunge indie variete slow slows noel halloween mariage ete hiver soiree fete apero amour danse sport anime manga film films serie series disney celtique bretonne corse afro afrobeat amapiano coupe decale kompa kizomba tango flamenco fado samba bossa nova chill lofi electronique hardstyle emo synthwave".split(" "));
function comprendre(phrase){
 let p=" "+phrase.replace(/[’`]/g,"'").replace(/["«»“”!?.;:]/g," ").replace(/\s+/g," ").trim().replace(/\s+(?:stp|svp|merci|s'il (?:te|vous) pla[iî]t)$/i,"")+" ",n=CIBLE;
 p=p.replace(/\b(\d{2,3})\s+(chansons|titres|musiques|morceaux|sons|tubes|hits)\b/i,(m,x)=>{n=Math.min(MAXI,Math.max(MIN,+x));return" chansons "});
 const sauf=[];
 p=p.replace(/\s(?:mais\s+)?(?:sans|sauf|pas de|pas d'|excepté)\s+(?:les? chansons? de |du |de |la |le |les |l'|d')?(.+)$/i,(m,x)=>{sauf.push(...x.split(/\s*,\s*|\s+et\s+|\s+ni\s+/).map(nu).filter(Boolean));return" "});
 /* L'essentiel de la phrase, avec ses accents, pour la recherche et pour le nom */
 const garde=[];for(const m of p.replace(/\b([dljsmtnc]|qu)'/gi,"$1' ").split(/[^\p{L}\p{N}'&+-]+/u)){const x=nu(m);if(m&&x&&!VIDE.has(x))garde.push(m.replace(/^'+|'+$/g,""))}
 /* Une liste d'artistes : « Goldman, Balavoine et Cabrel » */
 const debut=p.trim().replace(/^.*?\b(?:chansons?|musiques?|titres?|morceaux|tubes?|hits?|sons?|thème|theme|quiz|test|playlist)\s+(?:(?:des?|du|sur|avec|pour)\s+|d')?(?:(?:la|le|les)\s+(?:chansons?|musiques?|titres?|tubes?)\s+(?:de\s+|d'))?/i,"");
 const noms=[p.trim(),debut].map(x=>x.split(/\s*,\s*|\s+et\s+|\s+&\s+|\s+vs\s+/i).map(y=>y.trim()).filter(Boolean));
 /* L'époque : « années 90 », « 1998 », « de 2005 à 2012 » */
 const an=x=>{x=+x;return x>99?x:x>=30?1900+x:2000+x},dates=[...p.matchAll(/(?:^|\D)((?:19|20)\d\d|[3-9]0)(?!\d)/g)].map(m=>[an(m[1]),/0$/.test(m[1])&&!/\b(?:en|de|depuis|entre)\s*$/i.test(p.slice(0,m.index+1))?9:0]);
 const epoque=dates.length?[Math.min(...dates.map(x=>x[0])),Math.max(...dates.map(x=>x[0]+x[1]))]:null;
 return{n,p,sauf,garde,noms,epoque,sens:/\bparl(?:e|ent|ant)\b|\bévoqu|\bau sujet\b|\bà propos\b|\bdans le titre\b/i.test(p)}}
/* Le nom du thème : la demande sans ses mots de politesse, coupée entre deux mots */
const nommer=(d,arts)=>{let s=d.p.trim(),o;
 do{o=s;s=s.replace(/^(?:je|j'|tu|on|nous|veux|voudrais|aimerais|peux|fais|faire|crée|cree|créer|creer|ajoute|mets|donne|trouve|cherche|génère|moi|me|nous|s'il te plait|stp|un|une|des?|du|les?|la|l'|d'|theme|thème|quiz|blind test|playlist|sur|avec|pour)(?=[\s']|$)[\s']*/i,"").replace(/^'/,"")}while(s!==o);
 s=s.replace(/\s+(?:stp|svp|s'il te pla[iî]t|merci)$/i,"").replace(/^\S+\s+qui\s+parl(?:e|ent)\s+(?:des?\s+(?:la\s+|l')?|du\s+|d')/i,"");if(arts?.length===1)s=arts[0].name;if(s.length<2)s=d.garde.join(" ");
 while(s.length>28&&s.includes(" "))s=s.replace(/[\s,]+\S*$/,"").replace(/\s+(?:des?|du|et|la|les?|avec|sur|années)$/i,"");return s[0].toUpperCase()+s.slice(1,28)};

/* L'artiste demandé, si la phrase en désigne un */
async function artiste(nom){
 const x=nu(nom);if(x.length<2||GENRES.has(x)||/^\d+$/.test(x))return null;
 const d=await dz("search/artist?limit=8&q="+encodeURIComponent(nom)),l=(d.data||[]).sort((a,b)=>b.nb_fan-a.nb_fan);
 const exact=l.find(a=>nu(a.name)===x&&a.nb_fan>3000);
 /* « Goldman » : le nom de famille de quelqu'un de bien plus connu que son homonyme */
 const famille=mots(nom).length===1&&x.length>5&&l.find(a=>mots(a.name).length>1&&mots(a.name).pop()===x&&a.nb_fan>150e3);
 return famille&&(!exact||famille.nb_fan>5*exact.nb_fan)?famille:exact||null}

/* ---------- Trouver les chansons ---------- */
function tasser(brutes,sauf){ // une seule fois chaque chanson, la plus écoutée
 const m=new Map;for(const s of brutes){if(!s||CRU.test(s.t)||sauf.some(x=>nu(s.a).includes(x)||nu(s.t)===x))continue;const k=coeur(s.t)+"|"+s.aid,o=m.get(k);
  if(!o)m.set(k,{...s,c:s.c||1});else{o.c+=s.c||1;if(s.p&&(!o.p||s.r>o.r))Object.assign(o,{id:s.id,t:s.t,r:s.r,p:s.p,im:s.im,y:Math.min(o.y||9999,s.y||9999)%9999})}}
 return[...m.values()]}
const tete=async(a,n=50)=>((await dz(`artist/${a}/top?limit=${n}`)).data||[]).map(net).filter(s=>s&&s.aid===a);

async function parArtistes(arts,sauf){
 let l=(await chacun(arts,a=>tete(a.id,100))).flat();l=tasser(l,sauf);
 if(l.length<CIBLE){ // peu de titres : on ouvre aussi ses albums
  const al=(await chacun(arts,async a=>((await dz(`artist/${a.id}/albums?limit=40`)).data||[]).filter(x=>x.record_type!=="compile"&&!REJET.test(x.title)).slice(0,18).map(x=>({...x,art:a})))).flat();
  const t=await chacun(al,async x=>((await dz(`album/${x.id}/tracks?limit=40`)).data||[]).map(y=>net({...y,album:{title:x.title,cover_big:x.cover_big}})).filter(s=>s&&s.aid===x.art.id));
  l=tasser([...l,...t.flat()],sauf)}
 return l}

const racine=m=>m.length>3?m.replace(/(es|s|e|x)$/,""):m;
async function playlists(demande){
 const veut=[...new Set(demande.flatMap(mots).map(racine))].filter(m=>m!=="annee"&&m!=="ann");if(!veut.length)return[];
 const d=await dz("search/playlist?limit=100&q="+encodeURIComponent(demande.join(" "))),vues=new Set;
 return(d.data||[]).filter(x=>{const k=nu(x.title)+x.nb_tracks;if(vues.has(k)||x.nb_tracks<8||x.nb_tracks>600)return false;vues.add(k);return true})
  .map(x=>{const t=" "+mots(x.title).map(racine).join(" ")+" ",n=veut.filter(m=>/^\d+$/.test(m)?new RegExp(`(^|\\D)(19|20)?${m.slice(-2)}s?(\\D|$)`).test(t):t.includes(m)).length;
   return{...x,s:n/veut.length,plus:mots(x.title).length}})
  .filter(x=>x.s>=(veut.length>2?.6:1)).sort((a,b)=>b.s-a.s||a.plus-b.plus||Math.abs(a.nb_tracks-70)-Math.abs(b.nb_tracks-70))}

/* ---------- « Des chansons qui parlent de… » ----------
   On cherche le sujet dans les titres, en français et en anglais. Un sujet absent d'ici est cherché tel quel. */
const SUJETS=["voiture bagnole car cars cadillac taxi drive driver corvette mercedes ferrari","route autoroute road highway","moto harley motorcycle motorbike","train gare metro railroad","avion voler fly flying airplane plane","bateau navire marin boat ship sailing","voyage voyager travel journey","mer ocean plage sea beach","soleil sun sunshine","pluie orage rain storm","neige hiver snow winter","ete summer","nuit night midnight minuit","lune moon","etoile star stars","ciel sky heaven paradis","feu fire flamme burning","eau water riviere river","argent fric money cash dollar","travail boulot travailler work job","ecole school lycee teacher","telephone phone telephone call allo","alcool boire whisky vin wine drink beer biere","cafe coffee","chien dog dogs","chat cat cats","cheval horse horses","oiseau bird birds","animal animaux animals","fleur rose roses flower flowers","maman mere mama mother","papa pere father daddy","frere soeur brother sister","ami amis copain friend friends","mariage marier wedding marry","rupture separation goodbye adieu","amour aimer love","danse danser dance dancing","guerre soldat war soldier","paix peace","liberte libre freedom free","mort mourir death die","reve rever dream dreams","larme pleurer cry crying tears","ville city town","paris","new york","couleur bleu blue rouge red noir black","anniversaire birthday","prison jail","diable devil","ange angel angels","coeur heart","samedi dimanche lundi sunday monday friday saturday","temps time","football foot champion champions","cuisine manger food chocolat sucre sugar"].map(x=>x.split(" "));
const motsDuSujet=d=>{const m0=d.garde.map(m=>racine(nu(m))).filter(Boolean);return[...new Set(d.garde.map(nu).concat(...SUJETS.filter(s=>s.some(x=>m0.includes(racine(x))))))].slice(0,14)};
/* Les chansons connues dont le titre contient un mot du sujet */
const parTitres=async l=>(await chacun(l.flatMap(m=>[0,100].map(i=>[m,i])),async([m,i])=>((await dz(`search?limit=100&index=${i}&q=${encodeURIComponent(m)}`)).data||[]).map(net).filter(s=>s&&s.r>35e4&&mots(s.t).map(racine).includes(racine(m))))).flat().map(s=>({...s,c:3}));

async function parPlaylists(d,avance){
 let pl=await playlists(d.garde);
 /* « qui parlent de voiture » : une playlist nommée « voiture » est faite pour rouler, pas sur le sujet */
 /* « qui parlent de voiture » : une playlist nommée « voiture » est faite pour rouler, elle ne sert qu'à compléter */
 const sujet=d.sens?motsDuSujet(d):[],dits=await parTitres(sujet),deja=new Set(pl.map(p=>p.id));
 if(d.sens)pl=pl.slice(0,6).map(p=>({...p,s:p.s*.02}));
 const voisines=d.sens?[...sujet.slice(0,8).map(m=>"songs about "+m),"chansons sur "+sujet[0]]:d.garde.some(m=>/^mangas?$/i.test(m))?["anime openings","opening anime","générique manga français"]:[];
 pl=[...(await chacun(voisines,async x=>(await playlists([x])).slice(0,5))).flat().filter(p=>!deja.has(p.id)&&deja.add(p.id)),...pl];
 if(!d.sens&&pl.length<6&&d.garde.length>1){const dejaVues=new Set(pl.map(p=>p.id)),autres=[];
  /* Demande trop précise : on retire un mot à la fois */
  if(d.garde.length>2)for(let i=0;i<d.garde.length&&autres.length<12;i++)autres.push(...await playlists(d.garde.filter((_,j)=>j!==i)));
  pl.push(...autres.filter(p=>!dejaVues.has(p.id)&&dejaVues.add(p.id)).map(p=>({...p,s:p.s*.6})))}
 pl=pl.slice(0,d.sens?36:25);if(!pl.length&&!dits.length)return[];
 const lots=await chacun(pl,async p=>{const l=((await dz(`playlist/${p.id}/tracks?limit=200`)).data||[]).map(net).filter(Boolean),vu=new Set;
  /* Une chanson répétée dans la même playlist ne compte qu'une fois */
  return l.filter(s=>{const k=coeur(s.t)+s.aid;return!vu.has(k)&&vu.add(k)}).map(s=>({...s,c:p.s}))},avance);
 /* Une playlist qui n'a presque rien en commun avec les autres est hors sujet (« Noël » est aussi un prénom) */
 const ou=new Map;lots.forEach((l,i)=>l.forEach(s=>{const k=coeur(s.t);ou.has(k)?ou.get(k).add(i):ou.set(k,new Set([i]))}));
 if(lots.length>5){const part=lots.map(l=>l.length?l.filter(s=>ou.get(coeur(s.t)).size>1).length/l.length:0),milieu=[...part].sort((a,b)=>a-b)[part.length>>1];lots.forEach((l,i)=>{if(part[i]<Math.min(.25,milieu*.5))l.forEach(s=>s.c*=.15)})}
 const l=tasser([...lots.flat(),...dits],d.sauf);
 /* Souvent citée dans les playlists du sujet, puis souvent écoutée */
 const hors=s=>!d.epoque||!s.y?0:s.y<d.epoque[0]-1?5:s.y>d.epoque[1]+1?3:0; // plus tard peut être une réédition
 for(const s of l)s.note=Math.min(s.c,8)*1.2+s.r/(d.sens?15e4:5e5)-hors(s)-(s.c<1.1?1.5:0);
 return l.sort((a,b)=>b.note-a.note)}

function choisir(l,n,parA){ // les mieux notées, sans qu'un artiste prenne toute la place
 const out=[],compte={},titres=new Set;
 for(let max=parA;out.length<n&&max<=parA*8;max*=2)for(const s of l){if(out.length>=n)break;const k=coeur(s.t);
  if(!s.p||titres.has(k)||(compte[s.aid]||0)>=max)continue;titres.add(k);compte[s.aid]=(compte[s.aid]||0)+1;out.push(s)}
 return out}

/* ---------- Les pièges, comme dans les thèmes d'origine ---------- */
function meilleurs(s,liste,n,{parArtiste=9}={}){
 const out=[],c={};
 for(const x of liste.map(x=>[proche(s.t,x.t)+Math.min(x.r,9e5)/6e6,x]).sort((a,b)=>b[0]-a[0]).map(x=>x[1])){
  if(out.length===n)break;
  if(meme(x.t,s.t)||out.some(o=>meme(o.t,x.t))||(c[x.aid]||0)>=parArtiste)continue;c[x.aid]=(c[x.aid]||0)+1;out.push(x)}
 return out}
const ecrit=l=>l.map(s=>s.t+"|"+s.a);
function pieger(s,parA,voisins,tous,entreEux){
 const soi=(parA.get(s.aid)||[]).filter(x=>x.t.length<46),v=(voisins.get(s.aid)||[]).filter(x=>x.t.length<46),jeux=[];
 const a=meilleurs(s,soi,4);if(a.length>2)jeux.push(a);
 if(entreEux){ // thème sur un artiste : tous les pièges viennent de lui, sinon la réponse saute aux yeux
  const connus=[...soi].sort((x,y)=>y.r-x.r).slice(0,30),b=meilleurs(s,connus.filter(x=>!a.includes(x)),5);if(b.length>2)jeux.push(b);return jeux.map(ecrit)}
 const b=[...a.slice(0,1),...meilleurs(s,v,3)].filter((x,i,l)=>l.findIndex(y=>meme(y.t,x.t))===i).slice(0,3);if(b.length>2)jeux.push(b);
 const c=meilleurs(s,tous.filter(x=>x.aid!==s.aid),5,{parArtiste:1});if(c.length>2)jeux.push(c);
 return jeux.map(ecrit)}

/* ---------- La fabrication ---------- */
async function creer(phrase,dire=()=>{},vit=()=>true){
 const etape=(t,x)=>{if(!vit())throw new Souci("");dire(t,x)};
 const d=comprendre(phrase);if(!d.garde.length)throw new Souci("Décris les chansons que tu veux : un style, une époque, un artiste, une ambiance…");
 etape("Je lis ta demande",.03);
 let arts=null;for(const noms of d.noms){if(noms.length>8||noms.some(n=>mots(n).length>5))continue;const l=[];for(const n of noms){const a=await artiste(n);if(!a)break;l.push(a)}if(l.length===noms.length&&l.length){arts=l.filter((a,i)=>l.findIndex(b=>b.id===a.id)===i);break}}
 if(!arts&&d.garde.length<=4){const a=await artiste(d.garde.join(" "));if(a)arts=[a]}
 etape("Je cherche les chansons",.1);
 let note="",entreEux=!!arts,choix;
 if(arts){
  const l=(await parArtistes(arts,d.sauf)).sort((a,b)=>b.r-a.r);choix=choisir(l,d.n,Math.ceil(d.n/arts.length));
  if(choix.length<MIN){ // pas assez de chansons : on complète avec des artistes proches
   const eus=choix.length,pr=(await chacun(arts,async a=>(await dz(`artist/${a.id}/related?limit=12`)).data||[])).flat().slice(0,16);
   const sup=tasser((await chacun(pr,a=>tete(a.id,40))).flat(),d.sauf).sort((a,b)=>b.r-a.r),ids=new Set(choix.map(s=>coeur(s.t)));
   choix.push(...choisir(sup.filter(s=>!ids.has(coeur(s.t))),d.n-choix.length,4));entreEux=false;
   note=`Il n'y a que ${eus} chansons avec extrait pour ${arts.map(a=>a.name).join(", ")} : j'ai complété avec des artistes proches.`}
 }else{
  let l=await parPlaylists(d,x=>etape("Je cherche les chansons",.1+x*.25));choix=choisir(l,d.n,4);
  /* « 2005 » donne trop peu de playlists : on élargit aux années 2000 */
  const large=d.garde.map(m=>/^(19|20)\d[1-9]$/.test(m)?"années "+m.slice(0,3)+"0":m);
  if(choix.length<MIN&&large.join()!==d.garde.join()){const deja=new Set(l.map(s=>coeur(s.t)+s.aid));l=[...l,...(await parPlaylists({...d,garde:large.join(" ").split(" ")},x=>etape("J'élargis la recherche",.35+x*.03))).filter(s=>!deja.has(coeur(s.t)+s.aid))];choix=choisir(l,d.n,4);
   if(choix.length>=MIN)note="Peu de chansons de cette année précise : j'ai élargi à la décennie."}
  if(choix.length&&choix.length<MIN){ // on complète avec les artistes les plus présents du thème
   const f={};for(const s of l)f[s.aid]=(f[s.aid]||0)+s.c;const ids=Object.keys(f).sort((a,b)=>f[b]-f[a]).slice(0,40).map(Number);
   const sup=(await chacun(ids,a=>tete(a,25))).flat(),k=new Set(l.map(s=>coeur(s.t)+s.aid));l=[...l,...tasser(sup,d.sauf).filter(s=>!k.has(coeur(s.t)+s.aid)).sort((a,b)=>b.r-a.r)];choix=choisir(l,d.n,4);
   note="Peu de chansons correspondent exactement : j'ai complété avec d'autres titres des mêmes artistes."}}
 if(choix.length<MIN)throw new Souci(choix.length?`Je n'ai trouvé que ${choix.length} chansons, il en faut ${MIN}. Essaie une demande plus large.`:"Je n'ai rien trouvé pour cette demande. Essaie avec moins de mots : un style, une époque ou un artiste.");

 etape("Je prépare les réponses pièges",.38);
 const ids=[...new Set(choix.map(s=>s.aid))],parA=new Map,voisins=new Map;
 (await chacun(ids,a=>tete(a,60),x=>etape("Je prépare les réponses pièges",.38+x*.25))).forEach((l,i)=>parA.set(ids[i],tasser([...l,...choix.filter(s=>s.aid===ids[i])],[])));
 if(!entreEux){
  const loin=new Map; // les chansons d'un artiste proche, dans le thème si possible
  const rel=await chacun(ids,async a=>((await dz(`artist/${a}/related?limit=20`)).data||[]).map(x=>x.id),x=>etape("Je prépare les réponses pièges",.63+x*.2));
  const cible=rel.map(r=>{const dedans=r.filter(x=>parA.has(x)).slice(0,3);return dedans.length?dedans:r.slice(0,1)});
  const hors=[...new Set(cible.flat().filter(x=>!parA.has(x)))];(await chacun(hors,a=>tete(a,25),x=>etape("Je prépare les réponses pièges",.83+x*.14))).forEach((l,i)=>loin.set(hors[i],tasser(l,[])));
  cible.forEach((c,i)=>voisins.set(ids[i],c.flatMap(x=>parA.get(x)||loin.get(x)||[])))}
 etape("Je termine",.98);
 const tous=[...parA.values(),...voisins.values()].flat().filter((s,i,l)=>s.t.length<46&&(s.r>15e4||choix.includes(s)));
 const l=choix.map(s=>["d"+s.id,s.t,s.a,"x","",s.im,1,pieger(s,parA,voisins,tous,entreEux)]).filter(s=>s[7].length);
 if(l.length<MIN)throw new Souci(`Je n'ai pu préparer que ${l.length} chansons complètes, il en faut ${MIN}. Essaie une demande plus large.`);
  if(d.sens&&!arts)note=["Les premières chansons ont le mot dans leur titre ou viennent de listes sur ce sujet. Les dernières peuvent s'en éloigner : tu peux les retirer.",note].filter(Boolean).join(" ");
 trois.clear();return{n:nommer(d,arts),l,note}}

/* L'adresse du moment pour écouter un extrait */
const extrait=async id=>(await dz("track/"+String(id).slice(1))).preview;
/* Le reste sert aussi à ia.js */
return{creer,extrait,MIN,MAXI,Souci,comprendre,nu,mots,coeur,meme,titre,net,dz,chacun,pieger,REJET,CRU}})();
