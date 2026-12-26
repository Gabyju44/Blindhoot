/* L'OUVERTURE DU RIDEAU. Un vrai tissu en relief : les plis ont une profondeur, se creusent quand on les serre,
   et la lumière de la scène glisse dessus. Dessiné par la carte graphique.
   Chargé seulement par les styles qui ont `rideau` dans da.js. Sans carte graphique, le rideau glisse simplement (CSS). */
(()=>{
/* Réglages. ouverture : "glisse" (les deux pans filent sur les côtés, le bas traîne et se balance),
   "drape" (relevé en deux drapés, puis écarté) ou "leve" (tout le rideau monte en festons). Temps en secondes. */
const REGLE={ouverture:"glisse",debut:.25,
 duree:{glisse:3.7,drape:3.9,leve:3.4},
 pli:78,          // largeur d'un pli fermé, en pixels
 serre:.2,        // largeur d'un pli serré (part d'un pli fermé)
 bord:15};        // ce qui reste visible sur les côtés, en pixels
const dossier=`design/da/${document.documentElement.dataset.da}/`,image=n=>Object.assign(new Image,{src:dossier+n}),frise=Object.assign(document.createElement("div"),{id:"frise"});image("feston.webp");
const calme=matchMedia("(prefers-reduced-motion:reduce)"),borne=x=>Math.min(1,Math.max(0,x)),doux=(t,d,l)=>{t=borne((t-d)/l);return t*t*t*(t*(t*6-15)+10)};
document.head.insertAdjacentHTML("beforeend",`<style>.rideau-vif body::before,.rideau-vif body::after{visibility:hidden!important}#rideau{position:fixed;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none}#frise{position:fixed;inset:0 0 auto;height:116px;z-index:-1;pointer-events:none;background:url(${dossier}feston.webp) 50% -8px/200px 124px repeat-x}.tel #frise{height:40px;background-position-y:-84px}</style>`);

/* ---------- Le mouvement : pour chaque hauteur (0 rail, N ourlet), où est le bord du pan et de combien il est relevé ---------- */
const N=32,PAS=1/600,FERME=1.03;
function mouvement(genre,L,H){
 const bord=new Float32Array(N+1).fill(FERME),leve=new Float32Array(N+1),v=new Float32Array(N+1),fin=REGLE.bord/(L/2),D=REGLE.debut;let t=0;
 const etat={bord,leve,monte:0,vers:null};
 if(genre==="glisse")/* Une chaîne lourde pendue au rail : on ne tire que le haut, tout le reste suit par son poids */
  etat.vers=x=>{for(;t<x;t+=PAS){bord[0]=FERME+(fin-FERME)*doux(t,D,2.35);
   for(let i=1;i<=N;i++){const T=(1-i/N)*13+.5,Th=T+13/N/2,bas=i<N?(bord[i+1]-bord[i])*(Th-13/N):0,haut=(bord[i-1]-bord[i])*Th;
    v[i]+=((haut+bas)*N*N-(1.8+3*doux(t,D+1.5,1))*v[i])*PAS;if(i<N)v[i]+=((v[i-1]+v[i+1])/2-v[i])*.06}
   for(let i=1;i<=N;i++){bord[i]+=v[i]*PAS;if(bord[i]<fin*.4){bord[i]=fin*.4;v[i]*=.9}}}};
 else if(genre==="drape")
  etat.vers=x=>{const noue=.46;for(let i=0;i<=N;i++){const y=i/N,p=doux(x,D+Math.max(0,y-noue)*.3,1.75),creux=y<noue?Math.sin(Math.PI/2*Math.pow(y/noue,1.5)):1-.13*doux(y,noue,.5);
    const drape=FERME-(FERME-.17)*creux*p,q=doux(x,D+1.35+y*.22,1.85);bord[i]=drape+(fin-drape)*q}
   let s=0;for(let i=1;i<=N;i++){const dx=(bord[i]-bord[i-1])*L/2,dy=H/N;s+=Math.hypot(dx,dy)-dy;leve[i]=s/H}};
 else etat.vers=x=>{etat.monte=doux(x,D,2.75)*1.12;bord.fill(FERME)};
 return etat}

/* ---------- Le dessin ---------- */
const S=`#version 300 es
precision highp float;precision highp int;
in vec2 a;uniform vec2 T;uniform float cote,n,serre,monte,egal,temps,ombre;uniform float bord[${N+1}],leve[${N+1}];
out vec3 nor;out vec2 uv;out float creux,lisiere,haut;
const float P=6.2831853;
float lis(float A,float B,float C,float D,float f){return B+.5*f*(C-A+f*(2.*A-5.*B+4.*C-D+f*(3.*(B-C)+D-A)));}
vec2 pan(float v){float q=clamp(v,0.,1.)*${N}.;int i=min(int(q),${N-1});float f=q-float(i);int o=max(i-1,0),k=min(i+2,${N});
 return vec2(lis(bord[o],bord[i],bord[i+1],bord[k],f),lis(leve[o],leve[i],leve[i+1],leve[k],f));}
float mini(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
/* Largeur : le bord pousse les plis devant lui, ils s'empilent ; en drapé, tout se serre à la fois */
float large(float u,float L){return mix(mini(u,L-(1.-u)*serre,.06),u*L,egal);}
/* Ce qui est empilé sous la hauteur v : l'ourlet et sa frange restent à plat */
float tas(float v){return v>.95?1.-v:.05+(.95-v)*.17;}
float haute(float u,float v,out float s){ /* le rideau qui monte : le tissu s'empile par le bas, plus bas entre les cordes */
 if(monte<=0.){s=1.;return v;}
 float corde=abs(sin(u*P*.75)),bas=1.03-monte*1.12+.10*corde*corde*smoothstep(0.,.25,monte),h=.02,y=mini(v,bas-tas(v),.08);s=(mini(v+h,bas-tas(v+h),.08)-mini(v-h,bas-tas(v-h),.08))/(2.*h);return y;}
vec3 point(float u,float v,out float z){
 vec2 b=pan(v);float W=T.x*.5,h=.012,L=b.x,x=large(u,L),s=clamp((large(u+h,L)-large(u-h,L))/(2.*h),.02,1.2),sy;
 float y=haute(u,v,sy),l=W/n;
 float f=P*(n*u+.16*sin(u*19.)+.09*sin(u*43.+1.7)+.05*sin(v*2.6+u*11.));
 float A=l*.25*sqrt(max(.05,1.9-s*s))*(.72+.4*v)*(1.+.22*sin(u*31.));
 z=A*(cos(f)+.16*cos(2.*f+1.+v*2.))*mix(.45,1.,clamp(sy,0.,1.));
 float ex=A*.34*sin(2.*f)*(1.-smoothstep(.2,.95,s));
 float B=T.y*.05*sqrt(max(0.,1.-sy*sy));z+=B*(v>.95?1.:cos(P*(.95-v)*6.+.5*sin(u*9.)*(.95-v)));
 float Y=y*T.y*1.012-b.y*T.y*u*u;
 Y+=z*.16*(y-.25);
 return vec3(x*W+ex,Y,z);}
void main(){
 float u=a.x,v=a.y,z,q;vec3 p=point(u,v,z),e=vec3(.0014,.006,0.);
 vec3 du=point(u+e.x,v,q)-point(u-e.x,v,q),dv=point(u,v+e.y,q)-point(u,v-e.y,q);nor=normalize(cross(du,dv));if(nor.z<0.)nor=-nor;nor.x*=cote;
 creux=z/(T.x*.5/n*.33);lisiere=(1.03-u)*T.x*.5;haut=(1.-v)*T.y;uv=vec2(u*T.x*.5,v*T.y);
 vec2 c=p.xy+vec2(ombre*16.,ombre*10.);
 gl_Position=vec4((c.x/T.x*2.-1.)*cote,1.-c.y/T.y*2.,ombre*.5-p.z/2000.,1.);}`,
F=`#version 300 es
precision highp float;in vec3 nor;in vec2 uv;in float creux,lisiere,haut;uniform vec2 T;uniform float ombre,ouvert;out vec4 o;
float bruit(vec2 p){return fract(sin(dot(floor(p),vec2(12.9898,78.233)))*43758.5453);}
void main(){
 if(ombre>0.){o=vec4(0.,0.,0.,.42);return;}
 vec3 N=normalize(nor);vec2 e=gl_FragCoord.xy/vec2(T.x,T.y);
 vec3 l=normalize(vec3(-.42,-.38,.82)),l2=normalize(vec3(.75,-.1,.5));
 float d=max(dot(N,l),0.),d2=max(dot(N,l2),0.),ao=smoothstep(-1.25,.9,creux);
 float rasant=pow(1.-clamp(N.z,0.,1.),2.2);
 vec3 r=vec3(.60,.028,.075);
 vec3 c=r*(.10+.95*d*d+.22*d2)*mix(.22,1.,ao);
 c+=vec3(.85,.16,.17)*rasant*(.10+.35*d)*ao;                 /* le velours s'éclaire sur la tranche des plis */
 c*=.965+.07*bruit(uv*vec2(1.3,.45));
 bool frange=haut<T.y*.03,galon=haut<T.y*.044||lisiere<9.;
 if(galon){float m=frange?.62+.38*sin(uv.x*1.9)*sin(uv.x*.37+1.):.82+.18*sin((lisiere<9.?uv.y:uv.x)*.9);
  c=vec3(.95,.66,.24)*(.16+.95*d+.3*pow(max(dot(reflect(-l,N),vec3(0.,0.,1.)),0.),12.))*m*mix(.4,1.,ao);if(haut>T.y*.029&&haut<T.y*.032)c*=.45;}
 float h=gl_FragCoord.y/T.y;c*=mix(1.,.62,smoothstep(.72,1.,h))*mix(.80,1.,smoothstep(0.,.22,h));
 o=vec4(pow(c,vec3(.80)),1.);}`;
let G=null,arret=null,avant=false;
function atelier(){
 const c=document.createElement("canvas"),gl=c.getContext("webgl2",{alpha:true,antialias:true,premultipliedAlpha:true,powerPreference:"high-performance"});if(!gl)return null;c.id="rideau";c.setAttribute("aria-hidden","true");
 const p=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,S],[gl.FRAGMENT_SHADER,F]]){const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);gl.attachShader(p,h)}
 gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS)){console.warn("rideau",gl.getProgramInfoLog(p),gl.getAttachedShaders(p).map(h=>gl.getShaderInfoLog(h)).join());return null}gl.useProgram(p);
 const COL=innerWidth<700?150:360,LIG=innerWidth<700?60:90,w=COL+1,a=new Float32Array(w*(LIG+1)*2),id=new Uint32Array(COL*LIG*6);let k=0;
 for(let j=0;j<=LIG;j++)for(let i=0;i<w;i++){a[(j*w+i)*2]=i/COL*1.03;a[(j*w+i)*2+1]=j/LIG;if(j<LIG&&i<COL){const q=j*w+i;id.set([q,q+1,q+w,q+1,q+w+1,q+w],k);k+=6}}
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,a,gl.STATIC_DRAW);const la=gl.getAttribLocation(p,"a");gl.enableVertexAttribArray(la);gl.vertexAttribPointer(la,2,gl.FLOAT,false,0,0);
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,id,gl.STATIC_DRAW);
 gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
 const u=Object.fromEntries(["T","cote","n","serre","monte","egal","ombre","bord","leve"].map(n=>[n,gl.getUniformLocation(p,n)]));let L=0,H=0;
 c.addEventListener("webglcontextlost",()=>{G=null;arret?.()});
 return{c,dessine(m,genre){
  if(L!==innerWidth||H!==innerHeight){L=innerWidth;H=innerHeight}
  const D=Math.min(devicePixelRatio||1,1.5);if(c.width!==Math.round(L*D)||c.height!==Math.round(H*D)){c.width=Math.round(L*D);c.height=Math.round(H*D)}gl.viewport(0,0,c.width,c.height);
  gl.uniform2f(u.T,L,H);gl.uniform1f(u.n,Math.max(4,Math.round(L/2/REGLE.pli)));gl.uniform1f(u.serre,REGLE.serre);gl.uniform1f(u.monte,m.monte);gl.uniform1f(u.egal,genre==="drape"?1:0);gl.uniform1fv(u.bord,m.bord);gl.uniform1fv(u.leve,m.leve);
  gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  for(const o of[1,0]){gl.uniform1f(u.ombre,o);for(const s of[1,-1]){gl.uniform1f(u.cote,s);gl.drawElements(gl.TRIANGLES,id.length,gl.UNSIGNED_INT,0)}if(o)gl.clear(gl.DEPTH_BUFFER_BIT)}}}}

/* ---------- Une ouverture ---------- */
const pret=()=>G||=atelier();
function ouvrir(genre=REGLE.ouverture,vitesse=1){
 arret?.();const g=pret();if(!g)return;const m=mouvement(genre,innerWidth,innerHeight),debut=performance.now(),fin=REGLE.duree[genre];let r=0;
 arret=()=>{cancelAnimationFrame(r);g.c.remove();g.c.style.opacity="";frise.remove();document.documentElement.classList.remove("rideau-vif");arret=null};
 const pas=()=>{const t=(performance.now()-debut)/1000*vitesse;if(t>=fin)return arret?.();m.vers(t);g.dessine(m,genre);r=requestAnimationFrame(pas)};
 document.body.append(g.c,frise);document.documentElement.classList.add("rideau-vif");pas()}
const regarde=()=>{const b=document.body;if(!b)return;const p=b.classList.contains("e-ready")&&!!b.dataset.cat;
 if(p&&!avant&&!calme.matches)ouvrir();if(arret&&!p&&!b.classList.contains("e-play"))arret();avant=p};
new MutationObserver(regarde).observe(document.documentElement,{attributes:true,attributeFilter:["class","data-cat"],subtree:true});
/* Tout préparer d'avance : la première ouverture ne doit pas accrocher */
addEventListener("load",()=>setTimeout(()=>{const g=pret();if(g&&!arret)g.dessine(mouvement("glisse",innerWidth,innerHeight),"glisse")},50));
window.RIDEAU={ouvrir,mouvement,pret,REGLE}
})();
