[index.html](https://github.com/user-attachments/files/35749053/index.html)
<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Visor PO</title>
<meta name="theme-color" content="#0b1530">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Visor PO">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icon-192.png">
<link rel="apple-touch-icon" href="icon-192.png">
<style>
*{box-sizing:border-box}
html,body{margin:0;height:100%;background:#0b1530;color:#dbe6ff;font:16px/1.4 "Segoe UI",Arial,sans-serif}
iframe{position:fixed;inset:0;width:100%;height:100%;border:0;background:#0b1530;display:none}
#pan{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;padding:24px}
.caja{width:100%;max-width:360px;background:#13224a;border:1px solid #2c4a80;border-radius:16px;padding:28px 22px;text-align:center}
.caja img{width:76px;height:76px;border-radius:16px;margin-bottom:10px}
h1{font-size:21px;margin:0 0 4px;color:#fff}
.sub{font-size:14px;color:#9fb3d9;margin:0 0 20px}
input[type=password]{width:100%;padding:13px 14px;border-radius:10px;border:1px solid #2c4a80;background:#0a1228;color:#fff;font-size:17px;text-align:center;margin-bottom:12px}
label.ch{display:flex;align-items:center;justify-content:center;gap:8px;font-size:15px;color:#dbe6ff;margin:0 0 16px}
label.ch input{width:20px;height:20px}
button{font:inherit;cursor:pointer;width:100%;border-radius:12px;border:1px solid #4ea1ff;background:#2f7de1;color:#fff;font-size:17px;font-weight:600;padding:13px}
button:disabled{opacity:.6}
.huella{background:#0f3b2e;border:2px solid #22c55e;font-size:22px;padding:22px 14px;display:flex;align-items:center;justify-content:center;gap:12px}
.huella span{font-size:40px;line-height:1}
.lnk{background:none;border:none;color:#7ab8f5;font-size:14px;font-weight:400;text-decoration:underline;padding:8px;margin-top:10px;width:auto}
.msg{min-height:20px;font-size:14px;margin-top:12px}
.err{color:#fca5a5}.ok{color:#86efac}
.oculto{display:none!important}
</style>
</head>
<body>
<!-- Espejo del Visor PO: muestra la página publicada en visor-po-chq sin modificarla.
     Entrada con huella: la primera vez se escribe la clave; queda guardada en este celular
     cifrada y protegida por la huella (WebAuthn). La clave nunca sale del teléfono. -->
<div id="pan"><div class="caja">
  <img src="icon-192.png" alt="">
  <h1>Visor PO</h1>
  <p class="sub" id="sub">Fallas en vivo CHQ</p>

  <div id="v-huella" class="oculto">
    <button type="button" class="huella" id="b-huella"><span>👆</span>Entrar con huella</button>
  </div>

  <form id="v-clave" class="oculto" autocomplete="off">
    <input type="password" id="clave" placeholder="Clave del visor">
    <p class="sub" id="aviso-h" style="margin:0 0 14px;font-size:13px">La primera vez se pide la clave y luego registrar tu huella. Después se entra solo con la huella.</p>
    <button type="submit" id="b-entrar">Entrar</button>
  </form>

  <div class="msg" id="msg"></div>
  <button type="button" class="lnk oculto" id="b-olvidar">Olvidar huella en este celular</button>
</div></div>
<iframe id="v" title="Visor PO" allow="autoplay"></iframe>

<script>
(function(){
'use strict';
var BASE='../visor-po-chq/', VISOR=BASE+'?app=1', LS='vpoapp_huella';
var $=function(id){return document.getElementById(id)};
var enc=new TextEncoder();
var hex2b=function(h){var b=new Uint8Array(h.length/2);for(var i=0;i<b.length;i++)b[i]=parseInt(h.substr(i*2,2),16);return b};
var b2hex=function(b){return Array.prototype.map.call(new Uint8Array(b),function(x){return('0'+x.toString(16)).slice(-2)}).join('')};
var b64=function(b){return btoa(String.fromCharCode.apply(null,new Uint8Array(b)))};
var unb64=function(s){return Uint8Array.from(atob(s),function(c){return c.charCodeAt(0)})};
function msg(t,c){$('msg').className='msg '+(c||'');$('msg').textContent=t||''}
function ver(id){['v-huella','v-clave'].forEach(function(x){$(x).classList.toggle('oculto',x!==id)})}
function leerReg(){try{return JSON.parse(localStorage.getItem(LS)||'null')}catch(e){return null}}
function guardarReg(o){try{localStorage.setItem(LS,JSON.stringify(o))}catch(e){}}
function olvidar(){try{localStorage.removeItem(LS)}catch(e){}}

// Datos de la página publicada: la sal de la clave (se lee de la página, así sigue sirviendo si cambia)
var SAL=null;
async function sal(){if(SAL)return SAL;var r=await fetch(BASE,{cache:'no-cache'});var t=await r.text();
  var m=/SAL\s*=\s*'([0-9a-f]+)'/i.exec(t),it=/ITER\s*=\s*(\d+)/.exec(t);if(!m)throw new Error('No pude leer la página del visor');
  SAL={sal:m[1],iter:it?+it[1]:250000,ls:'visorPO_llave_'+m[1]};return SAL}
async function derivar(clave){var S=await sal();
  var base=await crypto.subtle.importKey('raw',enc.encode(clave),'PBKDF2',false,['deriveBits']);
  return b2hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:hex2b(S.sal),iterations:S.iter,hash:'SHA-256'},base,256))}
// comprueba la llave abriendo el informe cifrado (igual que la página)
async function probar(llave){var r=await fetch(BASE+'datos.bin',{cache:'no-cache'});if(!r.ok)throw new Error('descarga');
  var buf=new Uint8Array(await r.arrayBuffer());var k=await crypto.subtle.importKey('raw',hex2b(llave),'AES-GCM',false,['decrypt']);
  try{await crypto.subtle.decrypt({name:'AES-GCM',iv:buf.slice(0,12)},k,buf.slice(12));return true}catch(e){return false}}

// abrir el visor: deja la llave en la sesión (la página la usa sola) y muestra el espejo
async function abrir(llave){var S=await sal();try{sessionStorage.setItem(S.ls,llave)}catch(e){}
  $('v').src=VISOR;$('v').style.display='block';$('pan').style.display='none';vigilar()}
// si la página vuelve a pedir la clave (la clave cambió), se olvida la huella y se pide de nuevo
function vigilar(){$('v').onload=function(){setTimeout(function(){try{var d=$('v').contentDocument,f=d&&d.getElementById('f');
  if(f&&d.getElementById('clave')&&f.style.display!=='none'&&/clave/i.test(d.getElementById('msg').textContent||'')){
    olvidar();$('v').style.display='none';$('pan').style.display='flex';ver('v-clave');$('b-olvidar').classList.add('oculto');
    msg('La clave del visor cambió. Ingrésala de nuevo.','err')}}catch(e){}},2500)}}

// ---------- huella (WebAuthn, con PRF cuando el celular lo permite) ----------
var hayHuella=false;
async function revisarHuella(){try{hayHuella=!!(window.PublicKeyCredential&&await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())}catch(e){hayHuella=false}
  if(!hayHuella)$('aviso-h').textContent='Este celular no tiene lector de huella o bloqueo de pantalla configurado: se entra con la clave.'}
var PRF_SAL=enc.encode('visor-po-app huella v1');
async function llaveAes(prf){var k=await crypto.subtle.importKey('raw',prf,'HKDF',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt:new Uint8Array(32),info:enc.encode('vpo')},k,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
async function pedirHuella(idB64){
  var o={publicKey:{challenge:crypto.getRandomValues(new Uint8Array(32)),rpId:location.hostname,userVerification:'required',timeout:60000,
    allowCredentials:[{type:'public-key',id:unb64(idB64),transports:['internal']}],extensions:{prf:{eval:{first:PRF_SAL}}}}};
  var c=await navigator.credentials.get(o);var x=c.getClientExtensionResults&&c.getClientExtensionResults();
  return (x&&x.prf&&x.prf.results&&x.prf.results.first)||null}
async function registrar(llave){
  var c=await navigator.credentials.create({publicKey:{challenge:crypto.getRandomValues(new Uint8Array(32)),
    rp:{name:'Visor PO',id:location.hostname},user:{id:crypto.getRandomValues(new Uint8Array(16)),name:'visor-po',displayName:'Visor PO'},
    pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],
    authenticatorSelection:{authenticatorAttachment:'platform',userVerification:'required',residentKey:'preferred'},
    timeout:60000,extensions:{prf:{eval:{first:PRF_SAL}}}}});
  var id=b64(c.rawId),x=c.getClientExtensionResults&&c.getClientExtensionResults(),prf=x&&x.prf&&x.prf.results&&x.prf.results.first;
  if(!prf&&x&&x.prf&&x.prf.enabled){try{prf=await pedirHuella(id)}catch(e){prf=null}}
  if(prf){var k=await llaveAes(prf),iv=crypto.getRandomValues(new Uint8Array(12));
    var ct=await crypto.subtle.encrypt({name:'AES-GCM',iv:iv},k,enc.encode(llave));
    guardarReg({id:id,modo:'prf',iv:b64(iv),ct:b64(ct)})}
  else guardarReg({id:id,modo:'uv',ll:llave})}   // celular sin PRF: la llave queda guardada y solo se usa después de la huella

async function entrarHuella(){var R=leerReg();if(!R)return;
  $('b-huella').disabled=true;msg('Pon tu dedo en el lector…');
  try{var prf=await pedirHuella(R.id),llave;
    if(R.modo==='prf'){if(!prf)throw new Error('Este celular no devolvió la llave de la huella');
      var k=await llaveAes(prf);llave=new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(R.iv)},k,unb64(R.ct)))}
    else llave=R.ll;
    msg('Abriendo…','ok');await abrir(llave)}
  catch(e){$('b-huella').disabled=false;
    msg(e&&e.name==='NotAllowedError'?'Huella cancelada. Vuelve a intentarlo.':'No se pudo usar la huella: '+(e&&e.message||e),'err')}}

$('b-huella').onclick=entrarHuella;
$('b-olvidar').onclick=function(){if(!confirm('¿Olvidar la huella en este celular? La próxima vez se pedirá la clave.'))return;
  olvidar();$('b-olvidar').classList.add('oculto');ver('v-clave');msg('Huella olvidada. Ingresa la clave y registra la huella de nuevo.','ok')};
$('v-clave').onsubmit=async function(ev){ev.preventDefault();var c=$('clave').value;if(!c)return;
  $('b-entrar').disabled=true;msg('Revisando la clave…');
  try{var llave=await derivar(c);
    if(!await probar(llave)){msg('Clave incorrecta.','err');$('b-entrar').disabled=false;$('clave').value='';return}
    if(hayHuella){msg('Ahora registra tu huella…');
      try{await registrar(llave)}catch(e){$('b-entrar').disabled=false;
        msg(e&&e.name==='NotAllowedError'?'Debes registrar tu huella para entrar. Toca «Entrar» de nuevo.':'No se pudo registrar la huella: '+(e&&e.message||e),'err');return}
      msg('Huella registrada.','ok')}
    await abrir(llave)}
  catch(e){msg(e&&e.message==='descarga'?'Sin conexión: no se pudo descargar el visor.':'Error: '+(e&&e.message||e),'err');$('b-entrar').disabled=false}};

var REG=null;
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').then(function(r){REG=r;limpiar()}).catch(function(){});

// ---------- si quedó alguna notificación o punto rojo antiguo, se limpia al abrir ----------
function limpiar(){try{if(navigator.clearAppBadge)navigator.clearAppBadge().catch(function(){})}catch(e){}
  try{(REG?Promise.resolve(REG):navigator.serviceWorker.ready).then(function(r){return r.getNotifications()}).then(function(ns){ns.forEach(function(n){n.close()})}).catch(function(){})}catch(e){}}
document.addEventListener('visibilitychange',function(){if(document.visibilityState==='visible')limpiar()});

(async function(){await revisarHuella();var R=leerReg();
  if(R&&hayHuella){ver('v-huella');$('b-olvidar').classList.remove('oculto');$('sub').textContent='Toca el botón y usa tu huella';entrarHuella()}
  else{ver('v-clave');$('sub').textContent='Ingresa la clave del visor'}})();
})();
</script>
</body>
</html>
