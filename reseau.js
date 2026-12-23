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
  try{ws=this.ws=new WebSocket(this.url,"mqtt")}catch{return}
  ws.binaryType="arraybuffer";this.rx=Date.now();
  ws.onopen=()=>{const w=this.o.will;this.send(16,[...this.str("MQTT"),4,w?0x26:2,0,40,...this.str("bl"+rid(14)),...(w?[...this.str(w[0]),...this.str(w[1])]:[])])};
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
  clearInterval(this.hb);this.hb=setInterval(()=>this.check(45e3),12e3)}
 check(max){
  if(this.dead)return;
  if(this.ws?.readyState===1&&Date.now()-this.rx<max)this.send(0xC0,[]);
  else if(this.ws?.readyState!==0||Date.now()-this.rx>15e3){const o=this.ws;this.ws=null;try{o?.close()}catch{}this.up=false;this.o.ondown();this.open()}}
 pub(t,s,keep=false){return this.up&&this.send(keep?0x31:0x30,[...this.str(t),...(typeof s==="string"?enc.encode(s):s)])}
 end(){this.dead=true;clearInterval(this.hb);clearTimeout(this.re);const w=this.ws;try{w?.readyState===1&&this.send(0xE0,[]);w?.close()}catch{}}
}

/* La clé et l'adresse du salon sont tirées du code de la partie */
async function derive(code){
 const k=await crypto.subtle.importKey("raw",enc.encode(code),"PBKDF2",false,["deriveBits"]);
 const b=new Uint8Array(await crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt:enc.encode("blind-lord-v1"),iterations:25e4},k,384));
 return{base:"blindlord/v1/"+Array.from(b.slice(0,16),x=>x.toString(16).padStart(2,"0")).join(""),
  key:await crypto.subtle.importKey("raw",b.slice(16),"AES-GCM",false,["encrypt","decrypt"])}}

/* Un salon : tx(sujet, texte, gardé) envoie chiffré et dans l'ordre ; un texte vide efface.
   « /host » (présence de l'owner) circule en clair car c'est le relais qui l'envoie s'il se déconnecte. */
class Salon{
 constructor(url,{base,key},{subs,will,onup,ondown,onmsg}){
  this.base=base;this.key=key;this.q=Promise.resolve();let rq=Promise.resolve();
  this.net=new Mqtt(url,{subs:subs.map(s=>base+s),will:will&&[base+will[0],will[1]],onup,ondown,
   onmsg:(t,d)=>{rq=rq.then(async()=>{let s="";
    if(d.length)s=t.endsWith("/host")?dec.decode(d):dec.decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:d.slice(0,12),additionalData:enc.encode(t)},key,d.slice(12)));
    if(!this.net.dead)onmsg(t.slice(base.length),s)}).catch(e=>{if(e?.name!=="OperationError")console.error(e)})}})}
 get up(){return this.net.up}
 tx(t,s,keep=false){t=this.base+t;this.q=this.q.then(async()=>{let d=s;
  if(s){const iv=crypto.getRandomValues(new Uint8Array(12)),c=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:enc.encode(t)},this.key,enc.encode(s)));d=new Uint8Array(12+c.length);d.set(iv);d.set(c,12)}
  this.net.pub(t,d,keep)}).catch(console.error)}
 clair(t,s,keep){this.net.pub(this.base+t,s,keep)}
 end(){this.q.then(()=>setTimeout(()=>this.net.end(),80))}
}
