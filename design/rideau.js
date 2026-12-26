/* L'OUVERTURE DU RIDEAU, comme au théâtre : un tissu qui a du poids, tiré par le bas ; l'onde remonte, le haut suit,
   le bas se balance avant de se poser. Le mouvement est simulé, l'image est dessinée par la carte graphique.
   Chargé seulement par les styles qui ont `rideau` dans da.js. Sans carte graphique, le rideau glisse simplement (CSS). */
(()=>{
/* Réglages. Temps en secondes ; point = hauteur où l'on tire (0 haut, 1 bas) */
const REGLE={
 tire:[.2,1.9],    // la main tire : début, durée
 haut:[.65,2.1],    // les anneaux du haut suivent : début, durée
 point:.74,
 tension:130,      // plus grand = l'onde remonte plus vite
 frein:3.2,        // plus petit = le bas se balance plus longtemps
 fin:3.9,          // durée totale
 plis:.27,         // largeur d'un pli resserré (part de sa largeur à plat)
 bord:15};         // ce qui reste visible sur les côtés, en pixels
const dossier=`design/da/${document.documentElement.dataset.da}/`,image=n=>Object.assign(new Image,{src:dossier+n}),velours=image("rideau.webp"),frise=Object.assign(document.createElement("div"),{id:"frise"});
const calme=matchMedia("(prefers-reduced-motion:reduce)"),doux=(t,[d,l])=>{t=Math.min(1,Math.max(0,(t-d)/l));return t*t*t*(t*(t*6-15)+10)};
document.head.insertAdjacentHTML("beforeend",`<style>.rideau-vif body::before,.rideau-vif body::after{visibility:hidden}#rideau{position:fixed;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none}#frise{position:fixed;inset:0 0 auto;height:116px;z-index:-1;pointer-events:none;background:url(${dossier}feston.webp) 50% -8px/200px 124px repeat-x}.tel #frise{height:40px;background-position-y:-84px}</style>`);

/* ---------- Le tissu : le bord du rideau est une chaîne de masses, du rail (0) à l'ourlet (N) ---------- */
const N=48,PAS=1/300;
function tissu(){
 const e=new Float32Array(N+1),v=new Float32Array(N+1),R=REGLE;let t=0;
 return{e,v,avance(vers){for(;t<vers;t+=PAS){const main=doux(t,R.tire),rail=doux(t,R.haut);
  for(let i=0;i<=N;i++){const y=i/N,poids=R.tension*(1.15-y*.75)*N*N/100,g=Math.exp(-(((y-R.point)/.05)**2)),h=Math.exp(-((y/.05)**2));
   const f=poids*((i?e[i-1]-e[i]:0)+(i<N?e[i+1]-e[i]:0))+g*420*(main-e[i])+h*420*(rail-e[i])+9*(rail-e[i])*rail-R.frein*(1+2*rail*rail)*v[i]-g*26*v[i]-h*26*v[i];v[i]+=f*PAS}
  for(let i=0;i<=N;i++)e[i]+=v[i]*PAS}}}}

/* ---------- Le dessin ---------- */
const COL=110,LIG=96,S=`attribute vec2 a;attribute vec4 b;uniform vec2 taille;uniform float cote,pli,mou,temps,tuile;varying vec2 uv;varying float bord,serre,ligne,pente;
float sp(float x){return x>30.?x:log(1.+exp(x));}
void main(){float demi=taille.x*.5+4.,W=b.x,P=b.y,vit=b.z,m=pli,y=b.w;
 if(a.x<0.){bord=a.x*-1.;serre=-1.;uv=vec2(0.);ligne=y;pente=0.;float x=W-4.-a.x*46.;gl_Position=vec4((x/taille.x*2.-1.)*cote,1.-y*2.,0.,1.);return;}
 float d=a.x*demi*1.02,k=1.-1./(1.+exp((d-P)/mou));
 float x=W-(m*d+(1.-m)*mou*(sp((d-P)/mou)-sp(-P/mou)));
 float pres=exp(-d/(demi*.35));
 x+=vit*9.*sin(y*9.-temps*5.+d*.02)*pres*smoothstep(0.,.25,y)*smoothstep(0.,30.,W);
 bord=W-x;serre=1.-k;ligne=y;pente=vit;
 uv=vec2(1.-d/tuile,y);
 gl_Position=vec4((x/taille.x*2.-1.)*cote,1.-y*2.,0.,1.);}`,
F=`precision highp float;uniform sampler2D im;uniform float temps,tuile;varying vec2 uv;varying float bord,serre,ligne,pente;
void main(){
 if(serre<-.5){float o=1.-bord;gl_FragColor=vec4(0.,0.,0.,.5*o*o);return;}
 vec3 c=texture2D(im,uv).rgb;
 float d=(1.-uv.x)*tuile;
 float onde=sin(d*.085+sin(ligne*5.+temps*.9)*.7)*.5+.5;
 c*=mix(1.,.52+.62*onde,serre*.75);
 c*=1.-.22*serre;
 c+=vec3(.10,.012,.02)*serre*pow(onde,6.);
 c*=1.-.45*exp(-max(bord-6.,0.)*.09);
 vec3 or=mix(vec3(.93,.70,.30),vec3(.45,.27,.06),smoothstep(1.5,6.5,abs(bord-2.2)*1.6));
 c=mix(or,c,smoothstep(5.8,7.2,bord));
 gl_FragColor=vec4(c,1.);}`;
let G=null;
function atelier(){
 const c=document.createElement("canvas"),gl=c.getContext("webgl2",{alpha:true,antialias:true,powerPreference:"high-performance"});if(!gl)return null;c.id="rideau";c.setAttribute("aria-hidden","true");
 const p=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,S],[gl.FRAGMENT_SHADER,F]]){const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);gl.attachShader(p,h)}
 gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS)){console.warn("rideau",gl.getProgramInfoLog(p));return null}gl.useProgram(p);
 /* a.x : distance au bord (0 à 1), ou négatif pour l'ombre portée sur la scène */
 const xs=[-1,-.66,-.33,-.0001,...Array.from({length:COL+1},(_,i)=>(i/COL)**1.5)],w=xs.length,a=new Float32Array(w*(LIG+1)*2),id=[];
 for(let j=0;j<=LIG;j++)for(let i=0;i<w;i++){a.set([xs[i],j],(j*w+i)*2);if(j<LIG&&i<w-1&&i!==3){const k=j*w+i;id.push(k,k+1,k+w,k+1,k+w+1,k+w)}}
 const tampon=(n,l,d,u)=>{const b=gl.createBuffer(),q=gl.getAttribLocation(p,n);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,d,u);gl.enableVertexAttribArray(q);gl.vertexAttribPointer(q,l,gl.FLOAT,false,0,0);return b};
 tampon("a",2,a,gl.STATIC_DRAW);const B=new Float32Array(w*(LIG+1)*4),bb=tampon("b",4,B,gl.DYNAMIC_DRAW);
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(id),gl.STATIC_DRAW);
 gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,velours);gl.generateMipmap(gl.TEXTURE_2D);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);const an=gl.getExtension("EXT_texture_filter_anisotropic");if(an)gl.texParameterf(gl.TEXTURE_2D,an.TEXTURE_MAX_ANISOTROPY_EXT,8);
 gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
 const u=Object.fromEntries(["taille","cote","pli","mou","temps","tuile"].map(n=>[n,gl.getUniformLocation(p,n)]));let L=0,H=0;
 c.addEventListener("webglcontextlost",()=>{G=null;arret?.()});
 const lisse=(T,q)=>{const i=Math.min(N-1,Math.floor(q)),f=q-i,A=T[Math.max(0,i-1)],b=T[i],C=T[i+1],d=T[Math.min(N,i+2)];return b+.5*f*(C-A+f*(2*A-5*b+4*C-d+f*(3*(b-C)+d-A)))};
 return{c,dessine(toile,t){
  if(L!==innerWidth||H!==innerHeight){L=innerWidth;H=innerHeight;const D=Math.min(devicePixelRatio||1,1.5);c.width=L*D;c.height=H*D;gl.viewport(0,0,c.width,c.height)}
  const demi=L/2+4,m=REGLE.plis,mou=demi*.09;
  /* Une fois ouvert, le bas revient un peu puis se pose */
  const q=Math.max(0,t-1.7),balance=.035*Math.sin(q*4.4)*Math.exp(-q*1.35)*(1-Math.exp(-q*q*4))*Math.min(1,(REGLE.fin-t)*2);
  for(let j=0;j<=LIG;j++){const y=j/LIG,e=lisse(toile.e,y*N),v=lisse(toile.v,y*N);let W=demi+(REGLE.bord-demi)*(e-balance*y*y);if(W<REGLE.bord)W=REGLE.bord-(REGLE.bord-6)*(1-Math.exp((W-REGLE.bord)/40));
   /* Longueur de tissu déjà resserrée : les plis s'empilent au bord, le reste ne bouge pas encore */
   let a=-mou*4,b=demi*3;const sp=x=>x>30?x:Math.log(1+Math.exp(x));if(W<=demi*m)a=b=demi*3;else for(let k=0;k<18;k++){const P=(a+b)/2;m*demi+(1-m)*mou*(sp((demi-P)/mou)-sp(-P/mou))>W?a=P:b=P}
   for(let i=0;i<w;i++)B.set([W,(a+b)/2,v,y],(j*w+i)*4)}
  gl.bindBuffer(gl.ARRAY_BUFFER,bb);gl.bufferSubData(gl.ARRAY_BUFFER,0,B);
  gl.uniform2f(u.taille,L,H);gl.uniform1f(u.pli,m);gl.uniform1f(u.mou,mou);gl.uniform1f(u.temps,t);gl.uniform1f(u.tuile,velours.naturalWidth/velours.naturalHeight*H);
  gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);for(const s of[1,-1]){gl.uniform1f(u.cote,s);gl.drawElements(gl.TRIANGLES,id.length,gl.UNSIGNED_SHORT,0)}}}}

/* ---------- Une ouverture ---------- */
let avant=false,arret=null;
const pret=()=>velours.complete&&velours.naturalWidth?G||=atelier():null;
function ouvrir(){
 arret?.();const g=pret();if(!g)return;const toile=tissu(),debut=performance.now();let r=0;
 arret=()=>{cancelAnimationFrame(r);g.c.remove();frise.remove();document.documentElement.classList.remove("rideau-vif");arret=null};
 const pas=()=>{const t=(performance.now()-debut)/1000;if(t>=REGLE.fin)return arret?.();toile.avance(t);g.dessine(toile,t);r=requestAnimationFrame(pas)};
 document.body.append(g.c,frise);document.documentElement.classList.add("rideau-vif");pas()}
const regarde=()=>{const b=document.body;if(!b)return;const p=b.classList.contains("e-ready")&&!!b.dataset.cat;
 if(p&&!avant&&!calme.matches)ouvrir();if(arret&&!p&&!b.classList.contains("e-play"))arret();avant=p};
new MutationObserver(regarde).observe(document.documentElement,{attributes:true,attributeFilter:["class","data-cat"],subtree:true});
/* Tout préparer d'avance : la première ouverture ne doit pas accrocher */
velours.decode?.().then(()=>{const g=pret();if(g)g.dessine(tissu(),0)}).catch(()=>{});
window.RIDEAU={ouvrir,tissu,pret,REGLE}
})();
