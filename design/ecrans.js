/* LE FRONT : tout ce qui se voit. Aucune règle du jeu ici.
   Chaque écran reçoit un objet `d` préparé par moteur.js et renvoie du HTML.
   Les boutons portent data-a="action" (et data-x="valeur") : le moteur s'occupe du clic.
   La liste des données et des actions est dans design/LISEZMOI.md. */
const ECRANS=(()=>{
const $=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
const pl=(n,w)=>n+" "+w+(n>1?"s":"");
const nb=n=>n.toLocaleString("fr-FR");
const rang=n=>n===1?"1er":n+"e";

/* ---------- Dessins ---------- */
const FORMES=['<path d="m12 1.8 3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.900l-6.400 3.500L7 14.300l-5.300-5 7.200-.9z"/>','<path d="M12 21.500C4 15.500 1.500 12 1.500 8a5.500 5.500 0 0 1 10.500-2.300A5.500 5.500 0 0 1 22.500 8c0 4-2.500 7.500-10.500 13.500z"/>','<path d="M14 1 3.500 14H11l-1.500 9L20.500 9.500H13z"/>','<path d="M20.500 15.500A9.700 9.700 0 0 1 9 2.500a10 10 0 1 0 11.500 13z"/>'];
const NOMS_FORMES=["Étoile","Cœur","Éclair","Lune"];
const forme=i=>`<svg class="f" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">${FORMES[i]}</svg>`;
const NOTE='<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M9 3.500v11.100A3.800 3.800 0 1 0 11.200 18V8.200l8-1.700v6.100a3.800 3.800 0 1 0 2.200 3.400V1z"/></svg>';
const VISEUR='<svg class="f" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M3 8V5a2 2 0 0 1 2-2h3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3M7 12h10"/></svg>';
const av=(p,c="",o={})=>PELUCHES.dessine(p.av,{c,...o});
const vinyle=(img,x="",c="")=>`<div class="vinyle ${c}"><div class="disque"><div class="rond">${img?`<img src="${esc(img)}" alt="">`:NOTE}</div></div>${x}</div>`;
const anneau='<svg class="anneau" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="48"/><circle id="arc" cx="50" cy="50" r="48" pathLength="1" stroke-dasharray="1"/></svg>';
const qr=t=>{const q=qrcode(0,"M");q.addData(t);q.make();return q.createSvgTag({cellSize:4,margin:16,scalable:true,alt:"QR code pour rejoindre le salon"})};

/* ---------- Morceaux réutilisés ---------- */
const btn=(a,l,c="",x="",d="")=>`<button data-a="${a}" data-x="${esc(x)}" class="${c}" ${d}>${l}</button>`;
const puce=(a,l,sel,x)=>btn(a,l,sel?"sel":"",x);
const alerte=e=>e?`<p class="alerte" role="alert">${esc(e)}</p>`:"";
const liste=l=>l.length>4?l.slice(0,3).join(", ")+` et ${l.length-3} autres`:l.join(", ");
const annonce=t=>t?`<p class="annonce"><small>Thème de la manche</small><b>${esc(t)}</b></p>`:"";
const bandeau=(b,d)=>`<${b} class="theme${d.manche?" manche":""}">${esc(d.manche?"Thème : "+d.manche:liste(d.themes))}</${b}>`;
const tete=(d,t)=>`<header><span class="marque">Blindhoot</span><span class="ou">${esc(t)}</span>${d.partie?bandeau("span",d):""}<div>${d.partie?`<span class="rappel">Code ${d.code}</span>`:""}<label class="vol">Volume<input type="range" id="vol" min="0" max="100" value="${d.volume}"></label>${btn("fermer","Quitter","mini")}</div></header>${quitter(d)}`;
const chanson=d=>`Chanson ${d.numero} sur ${d.total}`;
const haut=d=>`${bandeau("p",d)}<div class="haut">${av(d.moi)}<b>${esc(d.moi.nom)}</b><strong>${nb(d.moi.score)}</strong></div>`;
const quitter=d=>d.quitte?`<div class="voile"><div class="avis" role="alertdialog" aria-modal="true" aria-labelledby="quitt"><h2 id="quitt">Quitter le salon ${d.code} ?</h2><p>Si tu le gardes, tu pourras le reprendre depuis l'accueil avec les mêmes joueurs et leurs points.</p><div class="col">${btn("garderSalon","Quitter et garder le salon","go")}${btn("rester","Rester ici")}${btn("fermerSalon","Fermer le salon pour tous","rouge")}</div></div></div>`:"";
const podium=ps=>{const c=(p,k)=>p?`<div class="p${k}">${av(p,"grand",{roi:k===1&&p.score>0})}<b>${esc(p.nom)}</b><span>${nb(p.score)} pts</span><i>${k}</i></div>`:"<div></div>";return `<div class="pod">${c(ps[1],2)}${c(ps[0],1)}${c(ps[2],3)}</div>`};
const dernier=d=>{const g=d.classement.filter(p=>p.gain).sort((a,b)=>b.gain-a.gain);return `<h2>${g.length?"Ils ont trouvé":"Personne n'a trouvé"}</h2><ol class="table egal">${g.slice(0,7).map(p=>`<li style="--d:0">${av(p)}<span>${esc(p.nom)}</span><em>+${nb(p.gain)}</em></li>`).join("")}</ol><p class="gros">Le classement reste secret jusqu'au podium.</p>`};
const QUESTIONS={morceau:"Quel est ce morceau ?",chanson:"Quelle est cette chanson ?",oeuvre:"D'où vient cette musique ?"};
const relie=i=>`<div class="relie col"><h2>Relier l'IA de Google</h2><ol><li>Ouvre <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Google AI Studio</a> et crée une clé gratuite.</li><li>Colle-la ici.</li></ol><label>Ta clé<input id="cleia" type="password" value="${esc(i.cle)}" autocomplete="off" spellcheck="false"></label>${btn("relier",i.essai?"Je l'essaie…":"Relier l'IA","go","",i.essai?"disabled":"")}<p>La clé reste sur cet ordi. Google peut relire les demandes gratuites : n'écris rien de personnel.</p></div>`;
const EXEMPLES=["Rock français","Goldman, Balavoine et Cabrel","Chansons tristes","Rap US des années 2010 sans Drake","Génériques manga","Zouk"];

const OU={lobby:"dans le salon",ready:"",play:"",reveal:"",podium:"partie finie",end:"partie finie"};
const age=ms=>ms<12e4?"à l'instant":ms<36e5?`il y a ${Math.round(ms/6e4)} min`:ms<864e5?`il y a ${Math.round(ms/36e5)} h`:"hier";
const ancien=s=>`<li><div><b>${esc(s.code)}</b><span>${esc(liste(s.themes)||"Aucun thème")}</span><small>${pl(s.joueurs,"joueur")}, ${OU[s.phase]||`chanson ${s.numero} sur ${s.total}`}, ${age(s.il)}</small></div>${s.ouvert?"<em>Ouvert dans un autre onglet</em>":btn("rhost","Reprendre","jaune",s.code,`aria-label="Reprendre le salon ${esc(s.code)}"`)+btn("effacer",s.sur?"Fermer pour de bon ?":"Fermer","txt",s.code,`aria-label="Fermer le salon ${esc(s.code)}"`)}</li>`;

/* Le résumé à côté du bouton, toujours visible en bas des réglages */
const choisis=d=>{const l=d.rayons.flatMap(r=>r.listes).filter(t=>t.sel).map(t=>t.nom);return l.length?`<b>${esc(d.tous?"Tous les thèmes":liste(l))}</b> ${pl(Math.min(d.n,d.dispo),"chanson")}, ${d.dur} s pour répondre`:"Choisis au moins un thème pour ouvrir le salon."};

/* ---------- Écrans de l'ordi ---------- */
const ordi={
home:d=>`<div class="accueil"><div>${vinyle("","","tourne casque")}</div><div class="col"><h1>Blindhoot</h1><p class="gros">Lance les chansons ici, tes amis répondent sur leur téléphone. Le plus rapide prend la couronne.</p>${alerte(d.erreur)}
 ${btn("create",d.salons.length?"Créer un nouveau salon":"Créer un salon","go")}${d.salons.length?`<section class="col anciens"><h2>${d.salons.length>1?"Reprendre un salon":"Reprendre ton salon"}</h2><ul>${d.salons.map(ancien).join("")}</ul></section>`:""}
 <p>Pour jouer, scanne le QR code du salon avec ton téléphone.</p></div></div>`,

setup:d=>`${tete(d,"Nouveau salon")}<div class="reglage"><section class="col" data-defile="themes"><div class="ligne"><h2>${d.tri?"Quelle liste retirer ?":"Quels thèmes ?"}</h2><div class="ligne">${d.tri?btn("trier","Terminé","mini jaune"):btn("atelier","Créer un thème","mini jaune")+btn("tous",d.tous?"Tout décocher":"Tout mélanger","mini")+btn("trier","Retirer des listes","mini")}</div></div>${d.tri?`<p>Clique sur une liste pour la retirer. Tu pourras la remettre quand tu veux.</p>${d.retirees.length?`<h3>Listes retirées</h3><div class="puces">${d.retirees.map(t=>btn("remettre","Remettre "+esc(t.nom),"",t.k)).join("")}</div>`:""}`:""}
 ${d.rayons.map(r=>`<h3>${r.nom}</h3><div class="themes${d.tri?" tri":""}">${r.listes.map(t=>{const x=`<b>${esc(t.nom)}</b><small>${t.n} chansons</small>`;return d.tri?btn("enlever",x,"",t.k,`aria-label="Retirer ${esc(t.nom)}"`):btn("theme",x,t.sel?"sel":"",t.k,`aria-pressed="${t.sel}"`)}).join("")}</div>`).join("")}</section>
 <section class="col cote" data-defile="reglages"><h2>Combien de chansons ?</h2><div class="nombre">${btn("moins","−","",1,`aria-label="Une chanson de moins" ${d.n<=1?"disabled":""}`)}<output>${d.n}</output>${btn("plus","+","",1,`aria-label="Une chanson de plus" ${d.n>=100?"disabled":""}`)}</div>
 <div class="puces">${[5,10,15,20,30].map(n=>puce("n",n,d.n===n,n)).join("")}</div>${d.dispo&&d.dispo<d.n?`<p>Il y a ${pl(d.dispo,"chanson")} dans ta sélection : la partie en aura ${d.dispo}.</p>`:""}
 <h3>Difficulté</h3><div class="puces">${d.niveaux.map(([v,l])=>btn("niv",l,d.niveau[0]===v?"sel":"",v,`aria-pressed="${d.niveau[0]===v}"`)).join("")}</div><p>${d.niveau[2]}</p>
 <h3>Temps pour répondre</h3><div class="puces">${[10,15,20,30].map(n=>puce("dur",n+" s",d.dur===n,n)).join("")}</div>
 <h3>Chanson suivante</h3><div class="puces">${puce("auto","Toute seule",d.auto,1)}${puce("auto","Quand je clique",!d.auto,0)}</div>
 <h3>Musique de fond</h3><div class="puces trois">${d.fonds.map(f=>puce("fond",esc(f.nom),d.fond===f.k,f.k)).join("")}${puce("fond","Aucune",!d.fond,"")}</div>${d.fond?`<p>${esc(d.fonds.find(f=>f.k===d.fond).morceau)}</p>`:""}
</section></div><div class="lancer"><p>${choisis(d)}</p>${btn("ouvrir",d.pret?"Ouvrir le salon":"Choisis un thème","go","",d.pret?"":"disabled")}</div>${d.confirme?`<div class="voile"><div class="avis" role="alertdialog" aria-modal="true" aria-labelledby="avist"><h2 id="avist">Retirer « ${esc(d.confirme.nom)} » ?</h2><p>Cette liste de ${d.confirme.n} chansons ne sera plus proposée sur cet ordi. Rien n'est effacé : tu pourras la remettre.</p><div class="ligne">${btn("garder","Non, la garder","go")}${btn("oui","Oui, la retirer","rouge")}</div></div></div>`:""}`,

atelier(d){const haut=`<header><span class="marque">Blindhoot</span><span class="ou">Mes thèmes</span><div>${btn("retour","Retour aux réglages","mini")}</div></header>`;
 if(d.mode==="cours")return `${haut}<div class="centre">${vinyle("","","tourne casque")}<h2 id="etape" role="status">${esc(d.etape)}</h2><div class="avance"><i id="avance" style="transform:scaleX(${d.part})"></i></div><p>« ${esc(d.phrase)} »</p>${btn("stopper","Annuler","txt")}</div>`;
 if(d.mode==="fini"||d.mode==="voir"){const neuf=d.mode==="fini",l=d.chansons;
  return `${haut}<div class="atelier"><section class="col"><h1>${neuf?"Ton thème est prêt":"Ton thème"}</h1><p class="gros">${l.length} chansons, chacune avec ses réponses pièges.</p>${d.note?`<p>${esc(d.note)}</p>`:""}${d.surs?btn("surs",`Garder seulement les ${d.surs} titres sûrs`):""}${alerte(d.erreur)}
  <label>Nom du thème<input id="nomt" value="${esc(d.nom)}" maxlength="28" autocomplete="off"></label>
  <div class="ligne">${btn("ajouter",neuf?"Ajouter au jeu":"Enregistrer","go")}${neuf?btn("refaire","Changer ma demande"):btn("oter",d.sur?"Supprimer pour de bon ?":"Supprimer ce thème")}</div></section>
  <section class="col"><div class="ligne entre"><h2>Les chansons</h2>${btn("liste",d.liste?"Cacher":"Voir la liste","mini")}</div>${d.liste?`<p>${l.length>d.min?`Retire celles qui ne vont pas : il en faut au moins ${d.min}.`:"Tu es au minimum : tu ne peux plus en retirer."}</p><ul class="titres">${l.map((s,i)=>`<li><span><b>${esc(s.titre)}</b> ${esc(s.detail)}</span>${btn("retirer","Retirer","txt",i,`aria-label="Retirer ${esc(s.titre)}" ${l.length<=d.min?"disabled":""}`)}</li>`).join("")}</ul>`:"<p>La liste est cachée pour ne rien te dévoiler si tu joues aussi.</p>"}</section></div>`}
 return `${haut}<div class="atelier"><section class="col"><h1>Crée ton thème</h1><p class="gros">${d.ia.prete?"Décris ce que tu veux écouter. L'IA analyse ta demande, choisit les chansons et écrit les réponses pièges.":"Relie d'abord une IA, une seule fois. Elle choisira les chansons et écrira les réponses pièges."}</p>${alerte(d.erreur)}
 ${d.ia.prete?"":relie(d.ia)}<label>Ta demande<textarea id="demande" rows="3" maxlength="160" placeholder="Par exemple : du rock français des années 80">${esc(d.demande)}</textarea></label>
 <div class="idees">${EXEMPLES.map(x=>btn("idee",esc(x),"mini",x)).join("")}</div>${d.ia.prete?btn("fabriquer","Créer le thème","go"):btn("fabriquer","Créer sans IA","","sans")}
 <p>Un style, une époque, une ambiance ou des artistes. Tu peux aussi écrire « sans » suivi d'un artiste.${d.ia.prete?" Chaque titre est vérifié sur Apple Music : il faut une à deux minutes.":" Sans IA, le jeu pioche dans des playlists : c'est moins précis."}</p>${d.ia.prete?btn("delier","Retirer la clé de l'IA","txt"):""}</section>
 <section class="col"><h2>${d.mes.length?pl(d.mes.length,"thème")+(d.mes.length>1?" créés":" créé"):"Aucun thème créé"}</h2>${d.mes.length?`<div class="themes">${d.mes.map(t=>btn("voir",`<b>${esc(t.nom)}</b><small>${t.n} chansons</small>`,"",t.k)).join("")}</div><p>Clique sur un thème pour le renommer, trier ses chansons ou le supprimer.</p>`:"<p>Tes thèmes apparaîtront ici et parmi les autres dans les réglages. Ils restent sur cet ordi, dans ce navigateur.</p>"}</section></div>`},

lobby(d){const n=d.joueurs.length;
 return `${tete(d,liste(d.themes))}${alerte(d.erreur)}<div class="salon"><section class="invite"><div class="qr">${qr(d.url+"#"+d.code)}</div><p>Scanne, ou va sur <b>${esc(d.url.replace(/^https?:\/\/|\/$/g,""))}</b> et tape</p><div class="code">${d.code}</div>${d.local?"<p><b>Adresse de test : les téléphones ne peuvent pas l'ouvrir.</b></p>":""}</section>
 <section class="col"><h2>${n?pl(n,"joueur")+(n>1?" prêts":" prêt"):"On attend les joueurs…"}</h2><div class="gens ${n>9?"serre":""}">${d.joueurs.map(p=>btn("kick",`${av(p)}<b>${esc(p.nom)}</b>`,"qui",p.id,`title="Retirer ${esc(p.nom)}" aria-label="Retirer ${esc(p.nom)}"`)).join("")}</div>
 <div class="bas"><p>Niveau ${d.niveau.toLowerCase()}, ${pl(d.total,"chanson")}, ${d.dur} s pour répondre${n?". Clique sur un joueur pour le retirer.":""}</p><div class="ligne">${btn("regler","Changer les réglages")}${btn("start","Lancer la partie","go","",n?"":"disabled")}</div></div></section></div>`},

ready:d=>`${tete(d,chanson(d))}<div class="centre">${vinyle("",d.bloque?"":`<div class="chiffre" id="sec"></div>`,"casque")}${annonce(d.manche)}<h2>${d.bloque?"Le navigateur a bloqué le son":"Prêts à écouter ?"}</h2>${d.bloque?btn("son","Lancer la chanson","go"):""}</div>`,

play:d=>`${tete(d,chanson(d))}<div class="ecoute">${vinyle("",anneau+'<div class="chiffre" id="sec"></div>',"tourne")}<div class="ont"><h2>${QUESTIONS[d.genre]}</h2><div class="petits" id="qui"></div>${btn("reveal","Révéler maintenant","mini")}</div><div class="votes" role="status"><p><b id="nb"></b><span id="nbt"></span></p><div class="tube"><i id="plein"></i></div><p><b id="reste"></b><span id="restet"></span></p></div></div>
 <div class="reps">${d.choix.map((o,i)=>`<div class="rep r${i}">${forme(i)}<span><b>${esc(o.titre)}</b>${o.artiste?`<small>${esc(o.artiste)}</small>`:""}</span></div>`).join("")}</div>`,

reveal:d=>`${tete(d,chanson(d))}<div class="bilan"><section class="col sol">${vinyle(d.pochette)}<div><h2>${esc(d.titre)}</h2><p class="gros">${esc(d.detail)}</p></div>
 <ul class="compte">${d.choix.map((o,i)=>`<li class="r${i} ${o.juste?"ok":"non"}">${forme(i)}<span>${esc(o.titre)}</span><b>${o.n}</b></li>`).join("")}</ul></section>
 <section class="col">${d.dernier?dernier(d):`<h2>Classement</h2><ol class="table">${d.classement.slice(0,8).map(p=>`<li style="--d:${p.saut}"><b>${p.rang}</b>${av(p)}<span>${esc(p.nom)}${p.serie>1?`<small>${p.serie} bonnes réponses de suite</small>`:""}</span><em>${p.gain?"+"+nb(p.gain):""}</em><strong>${nb(p.score)}</strong></li>`).join("")}</ol>${d.classement.length>8?`<p>Et ${pl(d.classement.length-8,"autre joueur").replace("autre joueurs","autres joueurs")} : chacun voit sa place sur son téléphone.</p>`:""}`}
 <div class="ligne fin">${btn("next",d.dernier?"Voir le podium":"Chanson suivante","go")}${d.auto?`<span id="auto">Suite dans <b id="dans"></b> s ${btn("pause","Attendre","txt")}</span>`:""}</div></section></div>`,

/* Le moteur appelle vif.podium 10 fois par seconde : cet écran n'est dessiné qu'une fois */
podium(d){const ps=d.classement,trois=ps.slice(0,3).map(p=>p.id),foule=[...ps.slice(0,3),...ps.slice(3,16)].sort((a,b)=>a.id-b.id);
 return `${tete(d,"Le podium")}<div class="cere" data-vu="4"><h1 id="appel" role="status"></h1><div class="plateau">${podium(ps)}<div class="chiffre" id="sec"></div></div>
 <div class="foule">${foule.map(p=>`<span data-p="${p.id}" data-place="${trois.indexOf(p.id)+1}">${av(p)}</span>`).join("")}</div>${btn("passer","Passer","txt")}</div><div class="ciel" aria-hidden="true"><i class="halo"></i><i class="halo"></i><i class="faisceau"></i><i class="faisceau"></i></div>`},

end(d){const ps=d.classement;return `${tete(d,"Fin de la partie")}<div class="final"><h1>${ps[0]?.score?esc(ps[0].nom)+" prend la couronne !":"Personne n'a trouvé !"}</h1>${podium(ps)}
 ${ps.length>3?`<ol class="table suite">${ps.slice(3).map(p=>`<li><b>${p.rang}</b>${av(p)}<span>${esc(p.nom)}</span><strong>${nb(p.score)}</strong></li>`).join("")}</ol>`:""}
 <div class="ligne">${btn("regler","Changer les thèmes")}${btn("start","Rejouer","go","",ps.length?"":"disabled")}</div></div>`}};

/* ---------- Écrans du téléphone ---------- */
const tel={
home:d=>`<div class="hero"><div class="enseigne">${vinyle("","","tourne casque")}<h1>Blindhoot</h1></div><p>Écoute la chanson sur l'ordi, réponds ici le plus vite possible.</p>${btn("perso",av(d,"geant")+"<span>Personnaliser ma peluche</span>","mapeluche")}</div>${alerte(d.erreur)}
 <label>Ton prénom<input id="name" value="${esc(d.nom)}" maxlength="16" autocomplete="off" enterkeyhint="done"></label>
 ${btn("scan",VISEUR+"Scanner le QR code","scanner")}
 <label>Code du salon<input id="code" class="gcode" value="${esc(d.code)}" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go"></label>
 ${btn("join","Rejoindre","go")}${d.installer?btn("install","Installer l'appli")+(d.aide?`<p class="alerte">Touche le bouton Partager de Safari, puis « Sur l'écran d'accueil ».</p>`:""):""}<p class="note">Pour créer un salon, ouvre cette page sur un ordinateur.</p>`,

lobby:d=>`${haut(d)}<div class="milieu">${av(d.moi,"geant")}<h2>Tu es dans le salon !</h2><p class="gros">${pl(d.joueurs,"joueur")}. La partie démarre depuis l'ordi.</p></div>${btn("perso","Changer ma peluche")}${btn("leave","Quitter le salon","txt")}`,

perso(d){const o=d.onglet;
 return `<div class="hero"><h2>Ta peluche</h2>${av(d,"geant bond")}${btn("hasard","Au hasard","mini")}</div>
 <div class="onglets">${PELUCHES.ONGLETS.map(([n],i)=>btn("onglet",n,i===o?"sel":"",i,`aria-pressed="${i===o}"`)).join("")}</div>
 <div class="options">${PELUCHES.ONGLETS[o][1].map((n,i)=>{const s=d.av[o]===i,a=[...d.av];a[o]=i;return btn("piece",o===1?`<i style="background:${n}"></i>`:av({av:a})+`<small>${esc(n)}</small>`,s?"sel":"",i,`aria-pressed="${s}"${o===1?` aria-label="Couleur ${i+1}"`:""}`)}).join("")}</div>${btn("fini","C'est bon","go")}`},

ready:d=>`${haut(d)}<div class="milieu"><p class="gros">${chanson(d)}</p><div class="chiffre nu" id="sec"></div>${annonce(d.manche)}<h2>Tends l'oreille</h2></div>`,

play(d){
 if(d.repondu)return `${haut(d)}<div class="jauge"><i id="jauge"></i></div><div class="milieu patiente">${av(d.moi,"geant danse")}<h1>${d.vitesse<.2?"Trop rapide ?":d.vitesse<.6?"Sûr de toi ?":"Juste à temps !"}</h1><p class="gros">On attend les autres<span class="points3" aria-hidden="true"><i></i><i></i><i></i></span></p>
  ${d.reponse===null?"":`<div class="mienne r${d.reponse}" role="img" aria-label="Ta réponse : ${NOMS_FORMES[d.reponse]}">${forme(d.reponse)}</div>`}<p id="att" role="status"></p></div>`;
 return `${haut(d)}<div class="jauge"><i id="jauge"></i></div><div class="choix">${Array.from({length:d.choix},(_,i)=>btn("vote",forme(i),"r"+i,i,`aria-label="${NOMS_FORMES[i]}"`)).join("")}</div>`},

reveal:d=>`${haut(d)}<div class="milieu ${d.gain?"gagne":"perdu"}">${av(d.moi,"moyen "+(d.gain?"bond":""),{regard:d.gain?8:9})}<h1>${d.gain?"Bien joué !":d.vote?"Raté":"Trop tard"}</h1>${d.gain?`<p class="points">+${nb(d.gain)}</p><p class="gros">en ${(d.temps/1000).toLocaleString("fr-FR",{maximumFractionDigits:1})} s${d.moi.serie>1?`, ${d.moi.serie} de suite`:""}</p>`:""}
 <div class="carte"><b>${esc(d.titre)}</b><span>${esc(d.detail)}</span></div>
 <p class="gros">${d.dernier?"C'était la dernière. Regarde l'ordi !":`<b>${rang(d.rang)}</b> sur ${d.joueurs}${d.devant?`, à ${nb(d.devant.ecart)} points de ${esc(d.devant.nom)}`:""}`}</p></div>`,

podium:d=>`${haut(d)}<div class="milieu">${av(d.moi,"geant danse")}<h1>Roulement de tambour</h1><p class="gros">Le podium se dévoile sur l'ordi<span class="points3" aria-hidden="true"><i></i><i></i><i></i></span></p></div>`,

end:d=>`${haut(d)}<div class="milieu">${d.rang<4?`<img class="medaille" src="avatars/medaille-${d.rang}.webp" alt="">`:av(d.moi,"geant")}<h1>${d.rang===1&&d.moi.score?"Tu gagnes !":"Tu finis "+rang(d.rang)}</h1><p class="gros">${nb(d.moi.score)} points</p><ol class="table">${d.classement.map(q=>`<li class="${q.moi?"moi":""}"><b>${q.rang}</b>${av(q)}<span>${esc(q.nom)}</span><strong>${nb(q.score)}</strong></li>`).join("")}</ol><p>L'owner peut relancer une partie.</p></div>${btn("leave","Quitter le salon","txt")}`};

const wait=d=>`<div class="milieu centre">${vinyle("","","tourne casque")}<h2>Connexion…</h2><p>${d.code?"On cherche le salon "+esc(d.code)+".":"On prépare ton salon."}</p>${btn("annuler","Annuler","txt")}</div>`;
ordi.wait=tel.wait=wait;

/* ---------- Ce qui bouge sans redessiner l'écran ---------- */
const ecrit=(s,t)=>{const e=$(s);if(e&&e.textContent!==String(t))e.textContent=t};
const vif={
/* 10 fois par seconde : secondes restantes, part du temps restant (1 → 0) */
temps(d){ecrit("#sec",d.sec);if(d.phase==="play"){const a=$("#arc");if(a){a.setAttribute("stroke-dashoffset",1-d.part);a.closest(".vinyle").style.setProperty("--reste",d.part.toFixed(3))}const j=$("#jauge");if(j)j.style.transform=`scaleX(${d.part})`}
 if(d.phase==="reveal")ecrit("#dans",d.sec)},
/* La révélation : d.quoi vaut compte, cherche ou vu ; d.place est la place en jeu ; d.reste, les millisecondes avant la suite */
podium(d){const c=$(".cere");if(!c)return;const vu=d.quoi==="vu"?d.place:d.quoi==="compte"?4:d.place+1,nom=p=>c.querySelector(`.p${p} b`)?.textContent||"",qui=p=>c.querySelector(`.foule [data-place="${p}"]`);
 if(c.dataset.vu!==String(vu)||!c.dataset.quoi){c.dataset.vu=vu;for(let p=3;p>=vu;p--)qui(p)?.classList.add("parti");
  if(vu===1&&!$(".confetti"))$(".ciel").insertAdjacentHTML("beforeend",Array.from({length:80},()=>`<i class="confetti" style="left:${Math.random()*100}%;background:var(--c${Math.random()*4|0});animation-delay:${(Math.random()*2.5).toFixed(2)}s;animation-duration:${(2.6+Math.random()*2).toFixed(2)}s"></i>`).join(""))}
 const neuf=c.dataset.quoi!==d.quoi+d.place;c.dataset.quoi=d.quoi+d.place;c.dataset.acte=d.quoi;
 ecrit("#sec",d.quoi==="compte"?d.sec:"");
 ecrit("#appel",d.quoi==="compte"?"Qui prend la couronne ?":d.quoi==="cherche"?d.place===1?"Et la couronne va à…":"Et en 2e place…":d.place===1?nom(1)+" !":`${d.place}e place : ${nom(d.place)}`);
 /* Les deux poursuites passent d'un joueur à l'autre, se posent sur le bon juste avant la révélation, puis montent sur sa marche */
 const t=Date.now(),pose=d.quoi==="vu"||d.reste<800,F=c.parentNode.querySelectorAll(".faisceau"),H=c.parentNode.querySelectorAll(".halo");
 if(!neuf&&(pose?c.dataset.pose===d.quoi+d.place:t<(+c.dataset.suite||0)))return;c.dataset.pose=pose?d.quoi+d.place:"";c.dataset.suite=t+620;
 const reste=[...c.querySelectorAll(".foule span:not(.parti)")];for(const s of reste)s.classList.remove("vise");
 F.forEach((f,i)=>{let x,y;
  if(d.quoi==="vu"){const m=c.querySelector(".p"+d.place),b=c.querySelector(".pod").getBoundingClientRect();x=b.left+m.offsetLeft+m.offsetWidth/2;y=b.top+m.offsetTop+66}
  else{const s=pose?qui(d.place):reste[Math.random()*reste.length|0],b=s?.getBoundingClientRect();if(!b)return;s.classList.add("vise");x=b.left+b.width/2;y=b.top+b.height/2}
  const ox=innerWidth*(i?.88:.12),oy=-40;f.style.transform=`rotate(${Math.atan2(ox-x,y-oy)}rad)`;H[i].style.transform=`translate(${x}px,${y}px)`})},
/* À chaque vote, sur l'ordi */
votes(d){const n=d.ont.length,r=d.joueurs-n,q=$("#qui");ecrit("#nb",n);ecrit("#nbt",n>1?"ont voté":"a voté");ecrit("#reste",r);ecrit("#restet",r>1?"restants":"restant");$("#plein").style.transform=`scaleY(${d.joueurs?n/d.joueurs:0})`;
 for(const p of d.ont)if(!q.querySelector(`[data-p="${p.id}"]`))q.insertAdjacentHTML("beforeend",`<span data-p="${p.id}">${av(p)}</span>`)},
/* Sur le téléphone de quelqu'un qui a déjà répondu */
attente(d){ecrit("#att",d.n>=d.joueurs?"Tout le monde a répondu !":`${d.n} sur ${d.joueurs} ${d.n>1?"ont":"a"} répondu`)},
/* Pendant la création d'un thème */
avance(d){ecrit("#etape",d.etape);const b=$("#avance");if(b)b.style.transform=`scaleX(${d.part})`},
/* « Attendre » vient d'être cliqué */
pause(){$("#auto")?.remove()}};
return{ordi,tel,vif}})();
