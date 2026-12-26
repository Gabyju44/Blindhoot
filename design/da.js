/* CHOISIR LA DIRECTION ARTISTIQUE : change le nom ci-dessous, tout le jeu suit.
   Pour en créer une : copie un fichier de design/da/, puis ajoute sa ligne dans DAS. */
const DA_ACTIVE="musichall";

/* barre = couleur de la barre du navigateur ; polices = noms Google Fonts */
const DAS={
petrole:{nom:"Pétrole",barre:"#0a6a6c",polices:["Lilita+One","Outfit:wght@400;600;700"]},
peluche:{nom:"Peluche",barre:"#ffb7cf",polices:["Sniglet:wght@800","Nunito:wght@500;700;800"]},
fanzine:{nom:"Fanzine",barre:"#ffffff",polices:["Anton","Archivo:wght@400;600;700"]},
musichall:{nom:"Music-hall",rideau:1,barre:"#8c1022",polices:["Limelight","Poppins:wght@400;600;700"]},
seventies:{nom:"Seventies",barre:"#f5a623",polices:["Shrikhand","Jost:wght@400;600;700"]},
walkman:{nom:"Walkman",barre:"#2558c9",polices:["Permanent+Marker","Rubik:wght@400;600;700"]}};

/* ?da=nom dans l'adresse permet d'en essayer une sans rien changer */
{const n=new URLSearchParams(location.search).get("da"),nom=DAS[n]?n:DA_ACTIVE,d=DAS[nom];
document.documentElement.dataset.da=nom;
const m=document.querySelector('meta[name="theme-color"]');if(m)m.content=d.barre;
document.write(`<link rel="stylesheet" href="https://fonts.googleapis.com/css2?${d.polices.map(p=>"family="+p).join("&")}&display=swap"><link rel="stylesheet" href="design/da/${nom}.css">${d.rideau?'<script src="design/rideau.js"><\/script>':""}`)}
