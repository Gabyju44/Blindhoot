/* Les peluches : une peluche est une liste [animal, couleur, regard, accessoire], dessinée en SVG.
   Les dégradés et le poil (#px-…) sont partagés et posés une seule fois dans la page. */
const PELUCHES=(()=>{
const N="#1d1418",ROSE="#ff9db0",JAUNE="#ffd23d";
const COULEURS=["#ff8f6b","#ffc53d","#93d653","#35d0a5","#5ab8ff","#8f92ff","#cf92f5","#ff92c2","#e9605c","#bd8455","#f5e3c6","#94a3b3"];
const NOMS=["Ours","Lapin","Chat","Renard","Panda","Grenouille","Koala","Cochon","Licorne","Dino","Pingouin","Lion"];
const REGARDS=["Boutons","Clin d'œil","Endormi","Étoiles","Surpris","Malin","Croix","Amoureux"];
const ACCESSOIRES=["Rien","Casque audio","Chapeau de fête","Bonnet","Haut-de-forme","Nœud","Casquette","Lunettes de soleil","Lunettes rondes","Écharpe","Fleur","Cow-boy"];
const TAILLES=[NOMS.length,COULEURS.length,REGARDS.length,ACCESSOIRES.length];

/* Formes de base : la couleur, puis le volume par-dessus */
const vol=(t,f)=>`<${t} fill="${f}"/><${t} fill="url(#px-v)"/>`;
const el=(x,y,a,b,f,r=0)=>vol(`ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}"${r?` transform="rotate(${r} ${x} ${y})"`:""}`,f);
const tr=(d,f)=>vol(`path d="${d}"`,f);
const plat=(x,y,a,b,f,r=0)=>`<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}"${r?` transform="rotate(${r} ${x} ${y})"`:""}/>`;
const trait=(d,w=3,c=N,x="")=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${x}/>`;
const fil=d=>trait(d,1.6,"#0006",'stroke-dasharray="3.200 3"'); // coutures
const mir=s=>s+`<g transform="matrix(-1 0 0 1 120 0)">${s}</g>`; // symétrie gauche / droite
const mele=(c,avec,p)=>"#"+[1,3,5].map(i=>Math.round(parseInt(c.slice(i,i+2),16)*(1-p)+avec*p).toString(16).padStart(2,"0")).join("");

/* [derrière la tête, sur la tête, position des yeux, museau] */
const ANIMAUX=[
(c,l,s)=>[mir(el(26,30,14,14,c)+plat(26,31,7.5,7.5,l)),"",[44,76,54],museau(l)],
(c,l,s)=>[mir(el(42,2,10.5,28,c,-9)+plat(42,5,5,19,ROSE,-9)),"",[44,76,54],museau(l,ROSE)+'<path d="M56 78h8v7q-4 2-8 0z" fill="#fff"/>'],
(c,l,s)=>[mir(tr("M22 48Q14 18 21 8q4-4 9 0 14 9 24 20z",c)+'<path d="M27 34q-4-12-2-17 8 4 14 11z" fill="'+ROSE+'"/>'),"",[43,77,55],museau(l,ROSE)+mir(trait("M27 66 10 62M27 71 11 74",1.8,"#0008"))],
(c,l,s)=>[mir(tr("M20 50Q8 14 16 2q4-4 9 1 16 11 28 25z",c)+'<path d="M14.500 12Q13 5 16 2q4-4 9 1l5 5Q22 9 14.500 12z" fill="'+s+'"/>'),mir(`<path d="M20 60q14-3 22 8 8 8 18 9v17Q30 94 20 60z" fill="${mele(l,255,.6)}"/>`),[43,77,54],nez(60,73,6,4.500)+bouche(76)],
(c,l,s)=>[mir(el(26,28,13,13,c)),mir(plat(43,55,11,13,c,28)),[44,76,54],museau("#ffffff"),"#fbf7f0"],
(c,l,s)=>[mir(el(38,28,17,17,c)+plat(38,27,11.500,11.500,"#fff")),"",[38,82,27],trait("M36 66q24 20 48 0",3.200)+mir(plat(54,60,1.600,2,N)+plat(32,70,6,4,ROSE))],
(c,l,s)=>[mir(el(16,40,19,19,c)+plat(17,41,11.500,11.500,mele(l,255,.4))),"",[42,78,53],el(60,65,8,11,"#33262c")+trait("M53 81q7 5 14 0",2.600)],
(c,l,s)=>[mir(tr("M22 42Q14 18 24 14q16-2 24 12z",c)+'<path d="M27 34q-4-12 0-14 9 0 14 7z" fill="'+s+'"/>'),"",[43,77,53],el(60,69,14,10,l)+mir(plat(55,69,2.400,4,s))+trait("M52 83q8 5 16 0",2.600)],
(c,l,s)=>[mir(tr("M26 38Q20 12 27 8q12 3 20 18z",c))+tr("M88 20q26 4 22 36 8 16-6 34-2-24-12-34z","#ff92c2")+tr("M88 26q16 10 12 32 2 10-2 18-4-26-14-36z","#8f92ff"),tr("M53 27 60-14l7 41z",JAUNE)+trait("M55.500 15l8-3M56.500 5l6-2M54 23l11-3",1.800,"#c98f00")+tr("M60 22q16-2 24 10-14 6-26 0-10 6-18 0 8-10 20-10z","#ff92c2"),[43,77,57],mir(plat(54,74,2,2.600,s))+trait("M51 81q9 6 18 0",2.800)],
(c,l,s)=>[tr("M30 32 22 12l19 8 4-20 15 16 15-16 4 20 19-8-8 20z",l),"",[42,78,53],mir(plat(54,67,2,2.500,s))+trait("M42 74q18 13 36 0",3)+'<path d="m47 77 3 6 4-4zM73 77l-3 6-4-4z" fill="#fff"/>'],
(c,l,s)=>["",mir('<path d="M60 40Q50 28 38 34 24 42 27 62q4 26 33 30z" fill="#fff"/>'),[45,75,56],tr("M49 66q11-7 22 0-4 11-11 12-7-1-11-12z","#ff9d2e")+trait("M50 67q10 5 20 0",1.800,"#a85a00")],
(c,l,s)=>[Array.from({length:14},(_,i)=>{const a=i*Math.PI/7;return el(+(60+42*Math.cos(a)).toFixed(1),+(56+39*Math.sin(a)).toFixed(1),14,14,s)}).join("")+mir(el(30,26,11,11,c)),"",[44,76,54],museau(l)]];
const nez=(x,y,a,b,f="#33262c")=>plat(x,y,a,b,f)+plat(x-a*.3,y-b*.35,a*.3,b*.25,"#fff9");
const bouche=y=>trait(`M60 ${y}v4M60 ${y+4}q-5 5-10 1M60 ${y+4}q5 5 10 1`,2.600);
function museau(l,n){return el(60,72,17,13,mele(l,255,.45))+nez(60,65.500,6.500,4.800,n)+bouche(70)}

const ETOILE="M0-8 2.300-2.700 8-2.300 3.700 1.400 5 7 0 4-5 7-3.700 1.400-8-2.300-2.300-2.700z",COEUR="M0 7C-9 0-8-7-3.500-7-1-7 0-4.500 0-4.500S1-7 3.500-7C8-7 9 0 0 7z";
const bouton=(x,y)=>plat(x,y,6.500,7,N)+plat(x-2,y-2.500,2.300,2.300,"#fff")+plat(x+2.200,y+2.800,1.200,1.200,"#fff9");
const motif=(d,f)=>(x,y)=>`<path d="${d}" transform="translate(${x} ${y})" fill="${f}" stroke="${N}" stroke-width="1.600" stroke-linejoin="round"/>`;
const arc=(x,y)=>trait(`M${x-6} ${y}q6 6 12 0`);
/* Les deux derniers (content, triste) servent aux résultats, on ne peut pas les choisir */
const YEUX=[bouton,(x,y,d)=>d?trait(`M${x-6} ${y+2}q6-7 12 0`):bouton(x,y),arc,motif(ETOILE,JAUNE),(x,y)=>plat(x,y,8.500,9,"#fff")+plat(x,y,3.500,4,N),
 (x,y,d)=>`<path d="M${x-7} ${y-1}h14q0 8-7 8t-7-8z" fill="${N}"/>`+plat(x-1.500,y+2,1.800,1.500,"#fff")+trait(d?`M${x-7} ${y-5}l13-3`:`M${x-6} ${y-3}l13-2`,2.800),
 (x,y)=>trait(`M${x-5} ${y-5}l10 10M${x+5} ${y-5}l-10 10`,3.400),motif(COEUR,"#ff4f6d"),
 (x,y)=>trait(`M${x-7} ${y+3}q7-10 14 0`,3.600),(x,y,d)=>bouton(x,y+1)+trait(d?`M${x-5} ${y-12}l9 4`:`M${x-4} ${y-8}l9-4`,2.600)+(d?`<path d="M${x+5} ${y+9}q6 8 0 11-6-3 0-11z" fill="#7fd4ff"/>`:"")];

/* s = accessoire du cou ou du visage plutôt que chapeau */
const PORTE=[()=>"",
()=>trait("M17 54Q16 14 60 14t43 40",7,"#2b2f3a")+trait("M22 40Q28 19 60 19",1.800,"#fff6")+mir(vol('rect x="7" y="44" width="17" height="28" rx="8"',"#ff4f6d")+`<rect x="20" y="47" width="6" height="22" rx="3" fill="#2b2f3a"/>`),
()=>tr("M40 26 62-20l18 47q-20 7-40-1z","#8f5cff")+plat(58,10,3,3,JAUNE)+plat(68,17,3,3,"#5ce1ff")+plat(52,22,2.600,2.600,"#ff92c2")+plat(63,-3,2.400,2.400,"#ff92c2")+el(62,-18,6,6,JAUNE),
()=>tr("M24 34Q22-4 60-4t36 38z","#e9484d")+mir(trait("M50-1q-6 14-6 28",1.800,"#0003"))+vol('rect x="19" y="24" width="82" height="15" rx="7.500"',"#fff4ea")+mir([28,38,48,58].map(x=>trait(`M${x} 28v7`,1.800,"#0002")).join(""))+el(60,-9,9.500,9.500,"#fff4ea"),
()=>tr("M37 26 35-16q25-7 50 0l-2 42z","#2b2f3a")+`<path d="M36.600 12q23.400 7 46.800 0l-.4 11q-23 6-46 0z" fill="#ff4f6d"/>`+el(60,27,38,7,"#2b2f3a"),
()=>`<g transform="rotate(16 82 24)">${tr("M82 24 62 11q-5 13 0 26zM82 24l20-13q5 13 0 26z","#ff4f8b")}${el(82,24,6,6.500,"#ff7fab")}</g>`,
()=>tr("M24 32Q24 0 60 0t36 32z","#2f7df6")+tr("M22 30q38-10 74 0 20 2 24 11-28 1-48-3-28-4-50-1z","#1b57bd")+el(60,1,4,3,"#1b57bd")+`<path d="M52 13h16v5h-5v9h-6v-9h-5z" fill="#fff"/>`,
()=>trait("M22 50h76",3.500,N)+mir(`<path d="M29 46h28q1 20-14 20-14 0-14-20z" fill="${N}"/><path d="m34 50 6 0-5 9z" fill="#fff7"/>`),
()=>trait("M55 53q5-4 10 0M31 52l-10-3M89 52l10-3",3,"#7a4a12")+mir(`<circle cx="43" cy="55" r="12.500" fill="#fff3" stroke="#7a4a12" stroke-width="3.200"/>`),
()=>tr("M28 84q32 16 64 0l3 11q-35 17-70 0z","#e9484d")+tr("M74 94l15-3 5 25-16 3z","#e9484d")+trait("M42 91l-1 9M56 94v10M70 93l1 9M79 108l13-2",3.500,"#fff4ea"),
()=>`<g transform="translate(86 24)">${[0,72,144,216,288].map(a=>`<g transform="rotate(${a})">${el(0,-9,6.500,8,"#fff")}</g>`).join("")}${el(0,0,6,6,JAUNE)}</g>`,
()=>tr("M36 24Q36-10 48-10q8 0 12 5 4-5 12-5 12 0 12 34z","#a8662f")+`<path d="M36 13q24 8 48 0v9q-24 7-48 0z" fill="#5d3310"/>`+tr("M8 20q8 9 26 6 26-6 52 0 18 3 26-6 0 18-22 20-30-7-60 0Q8 38 8 20z","#bd7638")];
const SUR_YEUX=[7,8],COU=[9];

const ok=a=>Array.isArray(a)&&a.length===4&&a.every((v,i)=>Number.isInteger(v)&&v>=0&&v<TAILLES[i]);
const hasard=()=>TAILLES.map(n=>Math.floor(Math.random()*n));
/* options : c = classes, roi = couronne à la place du chapeau, regard = forcer l'expression */
function dessine(a,{c="",roi=false,regard}={}){
 if(!ok(a))a=[0,0,0,0];
 const f=COULEURS[a[1]],l=mele(f,255,.5),s=mele(f,20,.38),[dos,tete,[g,d,y],nezB,corps=f]=ANIMAUX[a[0]](f,l,s),r=regard??a[2],o=YEUX[r],p=a[3];
 let acc=PORTE[p]();if(p===7||p===8)acc=`<g transform="translate(0 ${a[0]===5?-28:0})">${acc}</g>`;
 const chapeau=!SUR_YEUX.includes(p)&&!COU.includes(p);
 return `<svg class="av ${c}" viewBox="-12 -26 146 146" aria-hidden="true"><ellipse cx="60" cy="116" rx="36" ry="4" fill="#0003"/><g class="corps">
 <g class="poil">${mir(el(31,97,9,14,a[0]===4?f:corps,32))}${el(60,99,28,20,corps)}${plat(60,102,17,14,a[0]===10?"#fff":mele(l,255,.35))}${mir(el(42,112,11,7.500,a[0]===4?f:a[0]===10?"#ff9d2e":corps)+plat(41,112,5,3.500,"#fff5"))}</g>
 <g class="poil">${dos}${el(60,56,42,37,corps)}${tete}</g>${a[0]===8||a[0]===10?"":fil("M60 21v17")}${fil("M60 91v20")}
 ${mir(plat(29,68,6.500,4.500,"#ff6b8a66"))}${nezB}${o(g,y,0)}${o(d,y,1)}${roi&&chapeau?"":acc}${roi?'<image href="avatars/couronne.webp" x="24" y="-28" width="72" height="72"/>':""}</g></svg>`}
document.body.insertAdjacentHTML("afterbegin",`<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<radialGradient id="px-v" cx=".36" cy=".26" r=".85"><stop offset="0" stop-color="#fff" stop-opacity=".42"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#2a0a2e" stop-opacity=".34"/></radialGradient>
<filter id="px-poil" x="-8%" y="-8%" width="116%" height="116%"><feTurbulence type="fractalNoise" baseFrequency=".32" numOctaves="2" seed="4" result="b"/><feDisplacementMap in="SourceGraphic" in2="b" scale="5" xChannelSelector="R" yChannelSelector="G" result="p"/><feColorMatrix in="b" values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 1.200 -.56" result="g"/><feComposite in="g" in2="p" operator="in" result="h"/><feMerge><feMergeNode in="p"/><feMergeNode in="h"/></feMerge></filter></defs></svg>`);
return{dessine,ok,hasard,ONGLETS:[["Animal",NOMS],["Couleur",COULEURS],["Regard",REGARDS],["Accessoire",ACCESSOIRES]]}})();
