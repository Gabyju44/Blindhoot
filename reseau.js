/* Réseau repris de Rank Lord : pas de serveur à nous. L'ordi de l'owner fait autorité et
   les téléphones lui parlent par un relais MQTT public, tout étant chiffré avec le code du salon. */
const rid=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),b=>"ABCDEFGHJKMNPQRSTUVWXYZ23456789"[b%31]).join("");
const BROKERS={A:"wss://broker.emqx.io:8084/mqtt",B:"wss://broker.hivemq.com:8884/mqtt",C:"wss://test.mosquitto.org:8081/mqtt"};
const enc=new TextEncoder,dec=new TextDecoder;

class Mqtt{
 constructor(url,o){Object.assign(this,{url,o,up:false,dead:false,wait:800});this.open()}
 str(s){const b=enc.encode(s);return[b.length>>8,b.length&255,...b]}
 send(h,b){if(this.ws?.readyState!==1)return false;const l=[];let n=b.length;do{const d=n%128;n=n>>7;l.push(n?d|128:d)}while(n);this.ws.send(new Uint8Array([h,...l,...b]));return true}
 open(){
  clearTimeout(this.re);let buf=new Uint8Array(0),ws;
  this.ne=Date.now();try{ws=this.ws=new WebSocket(this.url,"mqtt")}catch{this.re=setTimeout(()=>this.open(),3e3);return}
  ws.binaryType="arraybuffer";this.rx=Date.now();
  ws.onopen=()=>{if(ws!==this.ws)return;const w=this.o.will;this.send(16,[...this.str("MQTT"),4,w?0x26:2,0,40,...this.str("bl"+rid(14)),...(w?[...this.str(w[0]),...this.str(w[1])]:[])])};
  ws.onmessage=e=>{
   if(ws!==this.ws)return;this.rx=Date.now();
   const a=new Uint8Array(e.data),c=new Uint8Array(buf.length+a.length);c.set(buf);c.set(a,buf.length);buf=c;
   for(;;){
    let n=0,k=1,m=1,b;do{if(k>=buf.length)return;b=buf[k++];n+=(b&127)*m;m*=128}while(b&128&&k<5);
    if(buf.length<k+n)return;
    const h=buf[0],d=buf.slice(k,k+n);buf=buf.slice(k+n);
    if(h>>4===2){if(d[1]){ws.close();return}this.up=true;this.wait=800;this.o.subs.forEach((t,i)=>this.send(0x82,[0,i+1,...this.str(t),0]));this.o.onup()}
    else if(h>>4===3){const l=d[0]<<8|d[1],q=h>>1&3;this.o.onmsg(dec.decode(d.slice(2,2+l)),d.slice(2+l+(q?2:0)))}
   }};
  ws.onclose=()=>{if(ws!==this.ws||this.dead)return;this.up=false;this.o.ondown();this.re=setTimeout(()=>this.open(),this.wait);this.wait=Math.min(this.wait*1.7,8000)};
  clearInterval(this.hb);this.pas=Date.now();this.hb=setInterval(()=>this.battre(),4e3)}
 /* Une connexion peut mourir sans prévenir (veille du Wi-Fi sur Android) : on l'interroge toutes les 4 s, et sans réponse on en ouvre une autre */
 battre(){
  if(this.dead)return;const t=Date.now(),dormi=t-this.pas>9e3;this.pas=t;
  if(this.up&&this.ws?.readyState===1){if(dormi)this.sonde();else if(t-this.rx<11e3)this.send(0xC0,[]);else this.refaire()}
  else if(t-this.ne>8e3)this.refaire()}
 /* Au retour sur la page : réponse en 2,5 s, ou nouvelle connexion */
 sonde(){
  if(this.dead)return;this.pas=Date.now();
  if(!this.up||this.ws?.readyState!==1){if(this.ws?.readyState!==0||Date.now()-this.ne>3e3){this.wait=800;this.refaire()}return}
  const w=this.ws,t=Date.now();this.send(0xC0,[]);setTimeout(()=>{if(w===this.ws&&!this.dead&&this.rx<t)this.refaire()},2500)}
 refaire(){if(this.dead)return;const o=this.ws;this.ws=null;try{o?.close()}catch{}this.up=false;this.o.ondown();this.open()}
 pub(t,s,keep=false){return this.up&&this.send(keep?0x31:0x30,[...this.str(t),...(typeof s==="string"?enc.encode(s):s)])}
 end(){this.dead=true;clearInterval(this.hb);clearTimeout(this.re);const w=this.ws;try{w?.readyState===1&&this.send(0xE0,[]);w?.close()}catch{}}
}

/* La clé et l'adresse du salon sont tirées du code de la partie */
async function derive(code){
 const k=await crypto.subtle.importKey("raw",enc.encode(code),"PBKDF2",false,["deriveBits"]);
 const b=new Uint8Array(await crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt:enc.encode("blindhoot-v1"),iterations:25e4},k,384));
 return{base:"blindhoot/v1/"+Array.from(b.slice(0,16),x=>x.toString(16).padStart(2,"0")).join(""),
  key:await crypto.subtle.importKey("raw",b.slice(16),"AES-GCM",false,["encrypt","decrypt"])}}

/* Un salon : tx(sujet, texte, gardé) envoie chiffré et dans l'ordre ; un texte vide efface.
   « /host » (présence de l'owner) circule en clair car c'est le relais qui l'envoie s'il se déconnecte.
   Tout passe par deux relais à la fois : si l'un tombe ou devient muet, l'autre continue et la partie ne s'arrête pas. */
class Salon{
 constructor(lettre,{base,key},{subs,will,onup,ondown,onmsg}){
  this.base=base;this.key=key;this.q=Promise.resolve();let rq=Promise.resolve();
  const L=Object.keys(BROKERS),i=L.indexOf(lettre);
  this.nets=[lettre,L[i?0:1]].map(l=>{
   const net=new Mqtt(BROKERS[l],{subs:subs.map(s=>base+s),will:will&&[base+will[0],will[1]],onup,ondown,
    onmsg:(t,d)=>{rq=rq.then(async()=>{let s="";const sujet=t.slice(base.length);
     if(d.length)s=sujet==="/host"?dec.decode(d):dec.decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:d.slice(0,12),additionalData:enc.encode(t)},key,d.slice(12)));
     if(net.dead)return;
     if(sujet==="/state"){net.vu=Date.now();net.essais=0}
     if(sujet==="/host"){net.host=s;if(s==="0"&&this.nets.some(x=>x!==net&&x.host==="1"))return}
     onmsg(sujet,s)}).catch(e=>{if(e?.name!=="OperationError")console.error(e)})}});
   net.vu=net.essais=0;return net})}
 get up(){return this.nets.some(n=>n.up)}
 sonde(){this.nets.forEach(n=>n.sonde())}
 /* Un relais peut rester connecté sans plus rien transmettre. L'état du salon passe toutes les 3 s : s'il ne vient plus, on change de connexion */
 surveille(){for(const n of this.nets)if(n.up&&Date.now()-Math.max(n.vu,n.ne)>8e3+6e3*Math.min(n.essais,4)){n.essais++;n.refaire()}}
 tx(t,s,keep=false){t=this.base+t;this.q=this.q.then(async()=>{let d=s;
  if(s){const iv=crypto.getRandomValues(new Uint8Array(12)),c=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:enc.encode(t)},this.key,enc.encode(s)));d=new Uint8Array(12+c.length);d.set(iv);d.set(c,12)}
  this.nets.forEach(n=>n.pub(t,d,keep))}).catch(console.error)}
 clair(t,s,keep){this.nets.forEach(n=>n.pub(this.base+t,s,keep))}
 end(){this.q.then(()=>setTimeout(()=>this.nets.forEach(n=>n.end()),80))}
}
