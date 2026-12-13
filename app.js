import{initializeApp,deleteApp}from"https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import{getAuth,onAuthStateChanged,signInWithEmailAndPassword,createUserWithEmailAndPassword,signOut}from"https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import{initializeFirestore,persistentLocalCache,collection,doc,getDoc,setDoc,updateDoc,onSnapshot,query,orderBy,limit,runTransaction,serverTimestamp,writeBatch}from"https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import{CONFIG,ADMIN}from"./firebase-config.js";
const EP="@gites.depo",OK=/^[a-z0-9._-]{3,20}$/;
const app=initializeApp(CONFIG),auth=getAuth(app),db=initializeFirestore(app,{localCache:persistentLocalCache()});
var STOK=[],MOVES=[],USERS=[],AYAR={},ME=null,ISLEM='Çıkış',FN=null,unsub=[];
function $(i){return document.getElementById(i);}
function norm(u){return String(u||'').trim().toLocaleLowerCase('tr').replace(/ı/g,'i').replace(/ş/g,'s').replace(/ğ/g,'g').replace(/ü/g,'u').replace(/ö/g,'o').replace(/ç/g,'c');}
function mesaj(id,t,ok){var m=$(id);m.className='msg '+(ok?'ok':'er');m.textContent=t;}
function goster(id){['yuk','giris','app'].forEach(function(x){$(x).classList.toggle('hid',x!==id);});}
function sekme(n){for(var i=1;i<=4;i++){$('s'+i).classList.toggle('hid',i!==n);$('t'+i).classList.toggle('on',i===n);}}
function sor(b,t,y,fn){$('mB').textContent=b;$('mTxt').textContent=t;$('mY').textContent=y;FN=fn;$('modal').classList.add('on');}
function mKapat(){$('modal').classList.remove('on');FN=null;}
function mOnay(){var f=FN;mKapat();if(f)f();}
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function sinif(d){return d==='STOK BİTTİ'?'BITTI':(d==='SİPARİŞ VER'?'SIPARIS':'Yeterli');}
function etiket(d){return d==='STOK BİTTİ'?'BİTTİ':(d==='SİPARİŞ VER'?'AZALDI':'YETERLİ');}
function islemSec(x){ISLEM=x;$('bC').classList.toggle('on',x==='Çıkış');$('bG').classList.toggle('on',x==='Giriş');}
function art(d){var v=parseFloat($('mik').value)||0;$('mik').value=Math.max(0,v+d);}
function bul(ad){for(var i=0;i<STOK.length;i++)if(STOK[i].ad===ad)return STOK[i];return null;}
function malSecildi(){
  var m=bul($('mal').value),b=$('info');
  if(!m){b.style.display='none';return;}
  b.style.display='flex';
  b.innerHTML='<span class="chip">Mevcut <b>'+m.mevcut+' '+esc(m.birim)+'</b></span><span class="chip">Minimum <b>'+m.min+'</b></span><span class="chip">Raf <b>'+esc(m.raf)+'</b></span>';
}
function doldur(){
  var s=$('mal'),eski=s.value,h='<option value="">Malzeme seçin...</option>';
  STOK.forEach(function(m){h+='<option value="'+esc(m.ad)+'">'+esc(m.ad)+'</option>';});
  s.innerHTML=h;if(eski&&bul(eski))s.value=eski;
  malSecildi();listeCiz();
}
function listeCiz(){
  var q=$('ara').value.toLowerCase(),az=$('az').checked,h='',a=0,b=0;
  STOK.forEach(function(m){if(m.durum==='SİPARİŞ VER')a++;if(m.durum==='STOK BİTTİ')b++;});
  $('sT').textContent=STOK.length;$('sA').textContent=a;$('sB').textContent=b;
  STOK.forEach(function(m){
    if(q&&(m.ad+' '+m.kod).toLowerCase().indexOf(q)<0)return;
    if(az&&m.durum==='Yeterli')return;
    var s=sinif(m.durum),yuz=Math.max(3,Math.min(100,Math.round(m.mevcut/Math.max(m.min*2,1)*100)));
    h+='<div class="row"><div class="top"><div class="n">'+esc(m.ad)+'<small>'+esc(m.kod)+' · Raf '+esc(m.raf)+' · min '+m.min+'</small></div><div class="q">'+m.mevcut+' '+esc(m.birim)+'</div><span class="pill '+s+'">'+etiket(m.durum)+'</span></div><div class="bar '+s+'"><i style="width:'+yuz+'%"></i></div></div>';
  });
  $('liste').innerHTML=h||'<div style="color:var(--mu)">Sonuç yok.</div>';
}
function gecmisCiz(){
  var h='';
  MOVES.forEach(function(x){
    var d=x.zaman&&x.zaman.toDate?x.zaman.toDate().toLocaleString('tr-TR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}):'...';
    h+='<div class="hr"><small>'+d+' · '+esc(x.kim)+'</small><br><span class="'+(x.islem==='Çıkış'?'c':'g')+'">'+esc(x.islem)+'</span> '+x.miktar+' × '+esc(x.ad)+'</div>';
  });
  $('gecmis').innerHTML=h||'<div style="color:var(--mu)">Henüz hareket yok.</div>';
}
function kullaniciCiz(){
  $('uListe').innerHTML=USERS.map(function(u){
    var b=u.id===ME.uid?'':'<button class="chip" style="cursor:pointer;color:var(--tx)" onclick="aktifDegis(\''+u.id+'\','+(!u.aktif)+')">'+(u.aktif?'Pasifleştir':'Aktifleştir')+'</button>';
    return '<div class="row"><div class="top"><div class="n">'+esc(u.ad)+'<small>'+esc(u.kullanici)+' · '+(u.rol==='admin'?'Yönetici':'Çalışan')+(u.aktif?'':' · pasif')+'</small></div>'+b+'</div></div>';
  }).join('');
}
function hata(e){console.error(e);}
function basla(){
  goster('app');
  $('kim').classList.remove('hid');
  $('kim').innerHTML='<i>'+esc(ME.ad.charAt(0).toUpperCase())+'</i><span><b>'+esc(ME.ad)+'</b>'+(ME.rol==='admin'?'Yönetici':'Çalışan')+'</span>';
  $('t4').classList.toggle('hid',ME.rol!=='admin');
  unsub.push(onSnapshot(query(collection(db,'items'),orderBy('ad')),function(s){
    STOK=s.docs.map(function(d){var x=d.data();return{id:d.id,kod:x.kod,ad:x.ad,birim:x.birim,raf:x.raf,mevcut:x.miktar,min:x.min,
      durum:x.miktar<=0?'STOK BİTTİ':(x.miktar<=x.min?'SİPARİŞ VER':'Yeterli')};});
    doldur();},hata));
  unsub.push(onSnapshot(query(collection(db,'moves'),orderBy('zaman','desc'),limit(15)),function(s){MOVES=s.docs.map(function(d){return d.data();});gecmisCiz();},hata));
  unsub.push(onSnapshot(doc(db,'config','uyari'),function(s){AYAR=s.exists()?s.data():{};$('aTel').value=AYAR.telefon||'';$('aKey').value=AYAR.apikey||'';},hata));
  if(ME.rol==='admin')unsub.push(onSnapshot(collection(db,'users'),function(s){USERS=s.docs.map(function(d){return Object.assign({id:d.id},d.data());});kullaniciCiz();},hata));
}
onAuthStateChanged(auth,async function(u){
  unsub.forEach(function(f){f();});unsub=[];ME=null;
  if(!u){goster('giris');$('kim').classList.add('hid');return;}
  var s=null;try{s=await getDoc(doc(db,'users',u.uid));}catch(e){}
  if(s&&s.exists()&&s.data().aktif){ME=Object.assign({uid:u.uid},s.data());basla();return;}
  if(u.email===ADMIN+EP&&!(s&&s.exists())){
    try{
      var b=writeBatch(db);
      b.set(doc(db,'users',u.uid),{ad:'Yönetici',kullanici:ADMIN,rol:'admin',aktif:true});
      b.set(doc(db,'config','kuruldu'),{zaman:serverTimestamp()});
      await b.commit();ME={uid:u.uid,ad:'Yönetici',rol:'admin'};basla();return;
    }catch(e){mesaj('gm','İlk kurulum yapılamadı: '+e.message,false);}
  }else mesaj('gm','Hesabınız aktif değil. Yöneticiye başvurun.',false);
  await signOut(auth);
});
async function girisYap(){
  var u=norm($('gk').value),p=$('gs').value;
  if(!OK.test(u)||!p)return mesaj('gm','Kullanıcı adı ve şifreyi girin.',false);
  $('gm').className='msg';
  try{await signInWithEmailAndPassword(auth,u+EP,p);}catch(e){
    var c=String(e&&e.code||'');
    var M={'auth/invalid-credential':'Kullanıcı adı veya şifre hatalı.','auth/wrong-password':'Kullanıcı adı veya şifre hatalı.','auth/user-not-found':'Bu kullanıcı adı kayıtlı değil.',
      'auth/invalid-api-key':'firebase-config.js içindeki apiKey hatalı.','auth/api-key-not-valid.-please-pass-a-valid-api-key.':'firebase-config.js içindeki apiKey hatalı.',
      'auth/operation-not-allowed':'Firebase\'de E-posta/Şifre girişi açık değil.','auth/unauthorized-domain':'Bu site adresi Firebase\'de yetkili alanlara eklenmemiş.',
      'auth/network-request-failed':'İnternet bağlantısı yok.','auth/too-many-requests':'Çok fazla deneme. Biraz bekleyin.'};
    mesaj('gm',(M[c]||'Giriş yapılamadı.')+(c?' ('+c+')':''),false);}
}
function cikisSor(){sor('Çıkış','Hesaptan çıkış yapılsın mı?','Çıkış yap',function(){signOut(auth);});}
function gonder(){
  var m=bul($('mal').value),mik=parseFloat($('mik').value);
  if(!m)return mesaj('msg','Lütfen malzeme seçin.',false);
  if(!(mik>0))return mesaj('msg',"Miktar 0'dan büyük olmalı.",false);
  sor('Onayla',ISLEM+': '+mik+' '+m.birim+' '+m.ad,'Kaydet',function(){kaydet(m,ISLEM,mik);});
}
async function kaydet(m,islem,mik){
  $('kay').disabled=true;$('kay').textContent='Kaydediliyor...';$('msg').className='msg';
  try{
    var ref=doc(db,'items',m.id),s;
    await runTransaction(db,async function(t){
      var d=(await t.get(ref)).data();
      var yeni=Math.round((d.miktar+(islem==='Giriş'?mik:-mik))*1000)/1000;
      if(yeni<0)throw new Error('Stokta sadece '+d.miktar+' '+d.birim+' var.');
      var dusuk=yeni<=d.min;
      t.update(ref,{miktar:yeni,uyari:dusuk});
      t.set(doc(collection(db,'moves')),{zaman:serverTimestamp(),kim:ME.ad,itemId:m.id,ad:d.ad,islem:islem,miktar:mik,sonra:yeni});
      s={ad:d.ad,yeni:yeni,birim:d.birim,min:d.min,gonder:dusuk&&!d.uyari};
    });
    mesaj('msg','Kaydedildi. '+s.ad+' mevcut: '+s.yeni+' '+s.birim,true);$('mik').value=1;
    if(s.gonder)wa('GİTES DEPO STOK UYARISI\n• '+s.ad+': '+s.yeni+' '+s.birim+' kaldı (minimum '+s.min+')');
  }catch(e){mesaj('msg',String(e.message).indexOf('Stokta')===0?e.message:'Kaydedilemedi. İnternet bağlantınızı kontrol edin.',false);}
  $('kay').disabled=false;$('kay').textContent='Kaydet';
}
function wa(metin){
  var tel=String(AYAR.telefon||'').replace(/\D/g,'');
  if(!tel||!AYAR.apikey)return false;
  fetch('https://api.callmebot.com/whatsapp.php?phone='+encodeURIComponent('+'+tel)+'&text='+encodeURIComponent(metin)+'&apikey='+encodeURIComponent(AYAR.apikey),{mode:'no-cors'}).catch(function(){});
  return true;
}
async function ayarKaydet(){
  try{await setDoc(doc(db,'config','uyari'),{telefon:$('aTel').value.trim(),apikey:$('aKey').value.trim()});mesaj('m4a','Kaydedildi.',true);}
  catch(e){mesaj('m4a','Kaydedilemedi: '+e.message,false);}
}
function testUyari(){mesaj('m4a',wa('GİTES depo uyarı sistemi test mesajı.')?'Gönderildi. WhatsApp\'ı kontrol edin.':'Önce telefon ve anahtarı kaydedin.',true);}
async function kullaniciEkle(){
  var ad=$('uAd').value.trim(),k=norm($('uK').value),p=$('uS').value,rol=$('uR').value==='admin'?'admin':'calisan';
  if(!ad||!OK.test(k)||p.length<6)return mesaj('m4b','Ad, kullanıcı adı (3-20 karakter, a-z 0-9) ve en az 6 karakterli şifre gerekli.',false);
  var ikinci=initializeApp(CONFIG,'ek'+Date.now());
  try{
    var a2=getAuth(ikinci),c=await createUserWithEmailAndPassword(a2,k+EP,p);
    await setDoc(doc(db,'users',c.user.uid),{ad:ad,kullanici:k,rol:rol,aktif:true});
    await signOut(a2);mesaj('m4b',ad+' eklendi.',true);['uAd','uK','uS'].forEach(function(i){$(i).value='';});
  }catch(e){mesaj('m4b',e.code==='auth/email-already-in-use'?'Bu kullanıcı adı alınmış.':'Eklenemedi: '+e.message,false);}
  deleteApp(ikinci);
}
async function aktifDegis(id,v){try{await updateDoc(doc(db,'users',id),{aktif:v});}catch(e){alert('Hata: '+e.message);}}
async function malzemeEkle(){
  var b=writeBatch(db),n=0,bad=[];
  $('tMal').value.split('\n').map(function(s){return s.trim();}).filter(Boolean).forEach(function(s,i){
    var p=s.split(/[;\t]/).map(function(x){return x.trim();}),kod=p[0],ad=p[1];
    if(!kod||!ad){bad.push(i+1);return;}
    var id=kod.replace(/[\/\s]/g,'_'),num=function(x){return Number(String(x||'0').replace(',','.'))||0;};
    var a={kod:kod,ad:ad,birim:p[2]||'adet',raf:p[3]||'',min:num(p[5])};
    if(STOK.some(function(x){return x.id===id;}))b.update(doc(db,'items',id),a);
    else b.set(doc(db,'items',id),Object.assign(a,{miktar:num(p[4]),uyari:false}));
    n++;
  });
  if(bad.length)return mesaj('m4c','Satır '+bad.join(', ')+' eksik (kod ve ad gerekli). Hiçbiri eklenmedi.',false);
  if(!n)return mesaj('m4c','Eklenecek satır yok.',false);
  try{await b.commit();mesaj('m4c',n+' malzeme işlendi.',true);$('tMal').value='';}catch(e){mesaj('m4c','Hata: '+e.message,false);}
}
Object.assign(window,{sekme:sekme,islemSec:islemSec,art:art,malSecildi:malSecildi,listeCiz:listeCiz,gonder:gonder,mKapat:mKapat,mOnay:mOnay,girisYap:girisYap,cikisSor:cikisSor,ayarKaydet:ayarKaydet,testUyari:testUyari,kullaniciEkle:kullaniciEkle,aktifDegis:aktifDegis,malzemeEkle:malzemeEkle});
$('gs').addEventListener('keydown',function(e){if(e.key==='Enter')girisYap();});
if(CONFIG.apiKey.indexOf('BURAYA')===0)$('yuk').innerHTML='<b>Kurulum eksik</b><br><br>firebase-config.js dosyasını Firebase bilgilerinizle doldurun.';
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
