/* Données inventées pour l'aperçu : un exemple de ce que le moteur envoie à chaque écran */
const EXEMPLE=(()=>{
const J=[["Léa",[4,0,0,1]],["Tom",[10,4,1,11]],["Inès",[3,0,3,9]],["Hugo",[9,2,5,7]],["Samia",[2,6,0,10]],["Noé",[8,7,1,0]]].map(([nom,av],i)=>({id:i+1,nom,av,score:[4210,3890,3155,2740,1980,905][i],serie:[3,1,2,0,0,0][i]}));
const table=J.map((p,i)=>({...p,rang:i+1,gain:[938,871,804,0,722,0][i],saut:[1,-1,0,0,1,-1][i]}));
const base={code:"BK7M2Q",volume:80,quitte:false,erreur:"",partie:true,manche:"Années 80",themes:["Années 80","Dessins animés","Films"],numero:4,total:10};
const tel={moi:{...J[0]},manche:"Années 80",themes:base.themes,numero:4,total:10};
const choix=[["Sweet Dreams","Eurythmics"],["Tainted Love","Soft Cell"],["Take On Me","a-ha"],["Billie Jean","Michael Jackson"]];
const L=(l,sel=[])=>l.map(([nom,n])=>({k:nom,nom,n,sel:sel.includes(nom)}));
const CATS={
epoques:["Années 80","chanson",choix,"a-ha"],
france:["Français années 80","chanson",[["Joe le taxi","Vanessa Paradis"],["Voyage, voyage","Desireless"],["Les Démons de minuit","Images"],["Femme libérée","Cookie Dingler"]],"Images"],
films:["Films des années 90","oeuvre",[["Pulp Fiction"],["Jurassic Park"],["Titanic"],["Le Roi lion"]],"My Heart Will Go On – Céline Dion"],
series:["Séries des années 90","oeuvre",[["Beverly Hills"],["X-Files"],["Friends"],["Urgences"]],"I'll Be There for You – The Rembrandts"],
dessins:["Dessins animés","oeuvre",[["Les Schtroumpfs"],["Scooby-Doo"],["Inspecteur Gadget"],["Barbapapa"]],"Générique – Inspecteur Gadget"],
styles:["Rock","chanson",[["Back in Black","AC/DC"],["Seven Nation Army","The White Stripes"],["Smoke on the Water","Deep Purple"],["Satisfaction","The Rolling Stones"]],"Deep Purple"],
ambiances:["Tubes de l'été","chanson",[["Macarena","Los del Río"],["Despacito","Luis Fonsi"],["Lambada","Kaoma"],["Asereje","Las Ketchup"]],"Kaoma"]};
return{
ordi:{
home:{erreur:"",salons:[{code:"BK7M2Q",themes:["Années 80","Disney"],joueurs:6,numero:4,total:10,phase:"reveal",il:12e5,ouvert:false,sur:false},{code:"AX3PTW",themes:["Rock"],joueurs:3,numero:1,total:10,phase:"play",il:3e3,ouvert:true,sur:false}]},
setup:{...base,partie:false,n:10,dur:20,auto:true,fond:"top50",fonds:[{k:"top50",nom:"Top 50",morceau:"Dream, de P. Lion : la vraie musique du Top 50, en version instrumentale."},{k:"tele",nom:"Jeu télé",morceau:""},{k:"cabaret",nom:"Cabaret",morceau:""},{k:"funk",nom:"Funk",morceau:""}],dispo:400,tous:false,pret:true,tri:false,retirees:[],confirme:null,niveaux:[[1,"Facile",""],[2,"Normal",""],[3,"Difficile",""]],niveau:[2,"Normal","Des réponses qui se ressemblent, pour te piéger."],
 rayons:[{nom:"Époques",listes:L([["Années 60",126],["Années 70",148],["Années 80",136],["Années 90",141],["Années 2000",137],["Années 2010",136]],["Années 80"])},{nom:"Films et séries",listes:L([["Films",263],["Films de super-héros",274],["Séries",240],["Comédies musicales",134]],["Films"])},{nom:"Dessins animés et jeux",listes:L([["Dessins animés",176],["Disney",150],["Animes japonais",183],["Jeux vidéo",190]],["Dessins animés"])}]},
lobby:{...base,partie:false,joueurs:J,url:"https://gabyju44.github.io/Blindhoot/",local:false,total:10,dur:20,niveau:"Normal"},
ready:{...base,bloque:false},
play:{...base,genre:"chanson",choix:choix.map(([titre,artiste])=>({titre,artiste}))},
reveal:{...base,pochette:"",titre:"Take On Me",detail:"a-ha",dernier:false,auto:true,choix:choix.map(([titre],i)=>({titre,juste:i===2,n:[1,1,4,0][i]})),classement:table},
podium:{...base,classement:table,scene:{quoi:"compte",place:3,sec:5}},
end:{...base,classement:table}},
tel:{
home:{nom:"Léa",code:"",av:J[0].av,erreur:"",installer:false,aide:false},
perso:{av:J[0].av,onglet:3},
lobby:{...tel,manche:"",joueurs:6},
ready:tel,
podium:tel,
play:{...tel,choix:4,repondu:false,reponse:null,vitesse:1},
attente:{...tel,choix:4,repondu:true,reponse:2,vitesse:.3},
reveal:{...tel,vote:true,gain:938,temps:2500,titre:"Take On Me",detail:"a-ha",rang:1,joueurs:6,devant:null},
rate:{...tel,moi:{...J[3]},vote:true,gain:0,temps:0,titre:"Take On Me",detail:"a-ha",rang:4,joueurs:6,devant:{nom:"Inès",ecart:415}},
end:{...tel,rang:1,classement:table.slice(0,5).map((p,i)=>({...p,moi:!i}))}},
joueurs:J,
/* Le même écran, avec un thème et des réponses de la catégorie demandée */
pour(cat,cote,e){const d=this[cote][e],c=CATS[cat];if(!c)return d;const o={...d,manche:c[0],themes:[c[0]]};if(d.genre)o.genre=c[1];
 if(d.titre){o.titre=c[2][2][0];o.detail=c[3]}if(Array.isArray(d.choix))o.choix=d.choix.map((x,i)=>({...x,titre:c[2][i][0],artiste:c[2][i][1]||""}));return o}}})();
