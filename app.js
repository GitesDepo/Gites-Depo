import{initializeApp,deleteApp}from"https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import{getAuth,onAuthStateChanged,signInWithEmailAndPassword,createUserWithEmailAndPassword,signOut}from"https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import{initializeFirestore,persistentLocalCache,collection,doc,getDoc,setDoc,updateDoc,deleteDoc,onSnapshot,query,orderBy,limit,runTransaction,serverTimestamp,writeBatch}from"https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import{CONFIG,ADMIN}from"./firebase-config.js";
try{if(localStorage.getItem('tema')==='light'){document.documentElement.classList.add('light');var tm=document.querySelector('meta[name="theme-color"]');if(tm)tm.setAttribute('content','#ffffff');}}catch(e){}
function temaDegis(){var acik=document.documentElement.classList.toggle('light');try{localStorage.setItem('tema',acik?'light':'dark');}catch(e){}var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute('content',acik?'#ffffff':'#000000');}
const EP="@gites.depo",OK=/^[a-z0-9._-]{3,20}$/,PW=/^(?=.*[A-Z])(?=.*\d).{8,}$/;
const ACILIS=Date.now(),MIN_SPLASH=2200;
const app=initializeApp(CONFIG),auth=getAuth(app),db=initializeFirestore(app,{localCache:persistentLocalCache()});
var STOK=[],MOVES=[],USERS=[],AYAR={},ME=null,ISLEM='Çıkış',FN=null,DUZID=null,ACILIS_TMR=null,unsub=[];
var ROLLER={admin:'Yönetici',teknisyen:'Teknisyen',tekniker:'Tekniker',ustabasi:'Ustabaşı',depo:'Depo Sorumlusu',personel:'Atölye Personeli',calisan:'Teknisyen'};
function rolAd(r){return ROLLER[r]||r||'Teknisyen';}
function $(i){return document.getElementById(i);}
function norm(u){return String(u||'').trim().toLocaleLowerCase('tr').replace(/ı/g,'i').replace(/ş/g,'s').replace(/ğ/g,'g').replace(/ü/g,'u').replace(/ö/g,'o').replace(/ç/g,'c');}
function mesaj(id,t,ok){var m=$(id);m.className='msg '+(ok?'ok':'er');m.textContent=t;}
function goster(id){['yuk','giris','app'].forEach(function(x){$(x).classList.toggle('hid',x!==id);});}
function acilisGoster(fn){clearTimeout(ACILIS_TMR);var kalan=Math.max(0,MIN_SPLASH-(Date.now()-ACILIS));if(kalan>0)ACILIS_TMR=setTimeout(fn,kalan);else fn();}
var PG=[["Stok kaydı","Depodan aldığınız ya da getirdiğiniz malzemeyi kaydedin."],["Stok durumu","Tüm malzemelerin anlık miktarı."],["Hareketler","Son 15 stok hareketi."],["Malzemeler","Malzeme ekleyin, düzenleyin ya da Excel'den aktarın."],["Parça rehberi","Malzemelerin teknik tanımları, ünite ve raf bilgileri."],["Ayarlar","Personel ve uyarı ayarları."]];
function sekme(n){for(var i=1;i<=6;i++){$('s'+i).classList.toggle('hid',i!==n);$('t'+i).classList.toggle('on',i===n);}$('pgT').textContent=PG[n-1][0];$('pgS').textContent=(n===3&&ME&&ME.rol==='admin')?'Tüm stok hareketleri.':PG[n-1][1];window.scrollTo(0,0);}
function sor(b,t,y,fn){$('mB').textContent=b;$('mTxt').textContent=t;$('mY').textContent=y;FN=fn;$('modal').classList.add('on');}
function mKapat(){$('modal').classList.remove('on');FN=null;}
function mOnay(){var f=FN;mKapat();if(f)f();}
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function sinif(d){return d==='STOK BİTTİ'?'BITTI':(d==='SİPARİŞ VER'?'SIPARIS':'Yeterli');}
function etiket(d){return d==='STOK BİTTİ'?'BİTTİ':(d==='SİPARİŞ VER'?'AZALDI':'YETERLİ');}
function islemSec(x){ISLEM=x;$('bC').classList.toggle('on',x==='Çıkış');$('bG').classList.toggle('on',x==='Giriş');}
function art(d){var v=parseFloat($('mik').value)||0;$('mik').value=Math.round(Math.max(0,v+d)*1000)/1000;}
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
function rehberDoldur(){
  var sel=$('rehberUnite');if(!sel)return;
  var eski=sel.value,set={},list=[];
  STOK.forEach(function(m){if(m.unite&&!set[m.unite]){set[m.unite]=1;list.push(m.unite);}});
  sel.innerHTML='<option value="">Tüm üniteler ('+STOK.length+')</option>'+list.map(function(u){return '<option value="'+esc(u)+'">'+esc(u)+'</option>';}).join('');
  if(eski&&set[eski])sel.value=eski;
}
function rehberCiz(){
  var el=$('rehberListe');if(!el)return;
  var q=$('rehberAra').value.toLowerCase(),u=$('rehberUnite').value,h='';
  STOK.forEach(function(m){
    if(u&&m.unite!==u)return;
    if(q&&(m.ad+' '+m.kod+' '+m.aciklama+' '+m.unite+' '+m.raf).toLowerCase().indexOf(q)<0)return;
    var tanim=m.aciklama?'<div style="margin-top:6px;font-size:14.5px;line-height:1.45;color:var(--tx)">'+esc(m.aciklama)+'</div>':'<div style="margin-top:6px;font-size:13.5px;color:var(--mu)">Teknik tanım eklenmemiş.</div>';
    h+='<div class="row"><div class="top"><div class="n">'+esc(m.ad)+'<small>'+esc(m.kod)+(m.unite?' · '+esc(m.unite):'')+(m.raf?' · Raf '+esc(m.raf):'')+'</small></div></div>'+tanim+'</div>';
  });
  el.innerHTML=h||'<div style="color:var(--mu)">Aramanızla eşleşen malzeme bulunamadı.</div>';
}
function gecmisCiz(){
  var h='';
  MOVES.forEach(function(x){
    var d=x.zaman&&x.zaman.toDate?x.zaman.toDate().toLocaleString('tr-TR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}):'...';
    var yetkili=ME&&(ME.rol==='admin'||x.kim===ME.ad);
    var sag=x.duzeltildi?'<span class="chip" style="opacity:.65">Düzeltildi</span>':((!x.duzeltme&&yetkili)?'<button class="chip" style="cursor:pointer;color:var(--tx);flex-shrink:0" onclick="duzeltSor(\''+x.id+'\')">Düzelt</button>':'');
    var rozet=x.duzeltme?' · <b style="color:var(--warn)">Düzeltme</b>':'';
    var not=x.duzeltmeNotu?'<div style="font-size:12.5px;color:var(--mu);margin-top:2px">'+esc(x.duzeltmeNotu)+'</div>':'';
    h+='<div class="hr" style="display:flex;align-items:center;justify-content:space-between;gap:10px"><div><small>'+d+' · '+esc(x.kim)+rozet+'</small><br><span class="'+(x.islem==='Çıkış'?'c':'g')+'">'+esc(x.islem)+'</span> '+x.miktar+' × '+esc(x.ad)+not+'</div>'+sag+'</div>';
  });
  $('gecmis').innerHTML=h||'<div style="color:var(--mu)">Henüz hareket yok.</div>';
}
function duzeltSor(id){
  var x=MOVES.filter(function(m){return m.id===id;})[0];
  if(!x||x.duzeltildi||x.duzeltme)return;
  if(!ME||(ME.rol!=='admin'&&x.kim!==ME.ad))return;
  DUZID=id;
  $('dBilgi').textContent='Hatalı kayıt: '+x.islem+' · '+x.miktar+' × '+x.ad+' ('+x.kim+')';
  $('dMik').value=0;$('dNot').value='';$('mD').className='msg';$('dBtn').disabled=false;
  $('dModal').classList.add('on');
}
function duzeltSifirla(){$('dMik').value=0;}
function dKapat(){$('dModal').classList.remove('on');DUZID=null;}
async function duzeltKaydet(){
  var orig=MOVES.filter(function(m){return m.id===DUZID;})[0];
  if(!orig)return dKapat();
  var yeniMik=parseFloat($('dMik').value);
  if(isNaN(yeniMik)||yeniMik<0)return mesaj('mD','Geçerli bir miktar girin (iptal için 0).',false);
  var fark=Math.round(((orig.islem==='Çıkış'?(orig.miktar-yeniMik):(yeniMik-orig.miktar)))*1000)/1000;
  if(fark===0)return mesaj('mD','Yeni miktar hatalı miktarla aynı olamaz.',false);
  var telafiIslem=fark>0?'Giriş':'Çıkış',telafiMik=Math.abs(fark);
  var ekstra=$('dNot').value.trim();
  var aciklama=(yeniMik===0?'Hatalı kayıt geri alındı ('+orig.miktar+' → 0)':'Miktar düzeltildi ('+orig.miktar+' → '+yeniMik+')')+(ekstra?' · '+ekstra:'');
  $('dBtn').disabled=true;$('mD').className='msg';
  try{
    var itemRef=doc(db,'items',orig.itemId),moveRef=doc(db,'moves',orig.id),s;
    await runTransaction(db,async function(t){
      var mSnap=await t.get(moveRef);
      if(!mSnap.exists()||mSnap.data().duzeltildi)throw new Error('Bu kayıt zaten düzeltilmiş.');
      var iSnap=await t.get(itemRef);
      if(!iSnap.exists())throw new Error('Bu malzeme silinmiş, düzeltme yapılamaz.');
      var d=iSnap.data();
      var yeniStok=Math.round((d.miktar+fark)*1000)/1000;
      if(yeniStok<0)throw new Error('Stok yetersiz (mevcut: '+d.miktar+' '+d.birim+').');
      var dusuk=yeniStok<=d.min;
      t.update(itemRef,{miktar:yeniStok,uyari:dusuk});
      t.update(moveRef,{duzeltildi:true,duzelten:ME.ad,duzeltmeZaman:serverTimestamp()});
      t.set(doc(collection(db,'moves')),{zaman:serverTimestamp(),kim:ME.ad,itemId:orig.itemId,ad:d.ad,islem:telafiIslem,miktar:telafiMik,sonra:yeniStok,duzeltme:true,duzeltmeNotu:aciklama,refMoveId:orig.id});
      s={ad:d.ad,yeni:yeniStok,birim:d.birim,min:d.min,gonder:dusuk&&!d.uyari};
    });
    dKapat();toast('Düzeltildi · '+s.ad+' güncel stok: '+s.yeni+' '+s.birim);
    if(s.gonder)wa('GİTES DEPO STOK UYARISI\n• '+s.ad+': '+s.yeni+' '+s.birim+' kaldı (minimum '+s.min+')');
  }catch(e){mesaj('mD',e.message,false);$('dBtn').disabled=false;}
}
function kullaniciCiz(){
  $('uListe').innerHTML=USERS.map(function(u){
    var b=u.id===ME.uid?'':'<div style="display:flex;gap:6px"><button class="chip" style="cursor:pointer;color:var(--tx)" onclick="aktifDegis(\''+u.id+'\','+(!u.aktif)+')">'+(u.aktif?'Pasifleştir':'Aktifleştir')+'</button><button class="chip" style="cursor:pointer;color:var(--bad);border-color:rgba(248,113,113,.35)" onclick="kullaniciSil(\''+u.id+'\')">Sil</button></div>';
    return '<div class="row"><div class="top"><div class="n">'+esc(u.ad)+'<small>'+esc(u.kullanici)+' · '+esc(rolAd(u.rol))+(u.aktif?'':' · pasif')+'</small></div>'+b+'</div></div>';
  }).join('');
}
function hata(e){console.error(e);}
function basla(){
  $('t4').classList.toggle('hid',ME.rol!=='admin');$('t6').classList.toggle('hid',ME.rol!=='admin');
  unsub.push(onSnapshot(query(collection(db,'items'),orderBy('ad')),function(s){
    STOK=s.docs.map(function(d){var x=d.data();return{id:d.id,kod:x.kod||'',ad:x.ad||'',unite:x.unite||'',aciklama:x.aciklama||'',birim:x.birim||'adet',raf:x.raf||'',mevcut:x.miktar,min:x.min,
      durum:x.miktar<=0?'STOK BİTTİ':(x.miktar<=x.min?'SİPARİŞ VER':'Yeterli')};});
    doldur();malListe();rehberDoldur();rehberCiz();},hata));
  var mq=ME.rol==='admin'?query(collection(db,'moves'),orderBy('zaman','desc')):query(collection(db,'moves'),orderBy('zaman','desc'),limit(15));
  unsub.push(onSnapshot(mq,function(s){MOVES=s.docs.map(function(d){return Object.assign({id:d.id},d.data());});gecmisCiz();},hata));
  if(ME.rol==='admin'){
    unsub.push(onSnapshot(doc(db,'config','uyari'),function(s){AYAR=s.exists()?s.data():{};$('aTel').value=AYAR.telefon||'';$('aKey').value=AYAR.apikey||'';},hata));
    unsub.push(onSnapshot(collection(db,'users'),function(s){USERS=s.docs.map(function(d){return Object.assign({id:d.id},d.data());});kullaniciCiz();},hata));
  }
  acilisGoster(function(){
    if(!ME)return;
    goster('app');sekme(1);
    $('kim').classList.remove('hid');
    $('kim').innerHTML='<i>'+esc(ME.ad.charAt(0).toUpperCase())+'</i><span><b>'+esc(ME.ad)+'</b>'+esc(rolAd(ME.rol))+'</span>';
  });
}
onAuthStateChanged(auth,async function(u){
  unsub.forEach(function(f){f();});unsub=[];ME=null;
  if(!u){acilisGoster(function(){if(!ME){goster('giris');$('kim').classList.add('hid');}});return;}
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
async function wa(metin){
  try{
    if(auth.currentUser){
      var tok=await auth.currentUser.getIdToken();
      var r=await fetch('uyari.php',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'send',token:tok,text:metin})});
      if(r.ok){var j=await r.json();if(j.ok)return true;}
    }
  }catch(e){}
  var tel=String(AYAR.telefon||'').replace(/\D/g,'');
  if(!tel||!AYAR.apikey||AYAR.apikey==='********')return false;
  fetch('https://api.callmebot.com/whatsapp.php?phone='+encodeURIComponent('+'+tel)+'&text='+encodeURIComponent(metin)+'&apikey='+encodeURIComponent(AYAR.apikey),{mode:'no-cors'}).catch(function(){});
  return true;
}
async function ayarKaydet(){
  try{
    var tel=$('aTel').value.trim(),key=$('aKey').value.trim(),sunucu=false;
    try{
      var tok=await auth.currentUser.getIdToken();
      var r=await fetch('uyari.php',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'save',token:tok,telefon:tel,apikey:key})});
      if(r.ok){var j=await r.json();if(j.ok)sunucu=true;}
    }catch(e){}
    await setDoc(doc(db,'config','uyari'),{telefon:tel,apikey:sunucu?'********':key});
    mesaj('m4a',sunucu?'Sunucuya güvenli şekilde kaydedildi.':'Kaydedildi.',true);
  }catch(e){mesaj('m4a','Kaydedilemedi: '+e.message,false);}
}
async function testUyari(){
  var ok=await wa('GİTES depo uyarı sistemi test mesajı.');
  mesaj('m4a',ok?'Gönderildi. WhatsApp\'ı kontrol edin.':'Önce telefon ve anahtarı kaydedin.',ok);
}
async function kullaniciEkle(){
  var ad=$('uAd').value.trim(),k=norm($('uK').value),p=$('uS').value,rol=ROLLER[$('uR').value]?$('uR').value:'teknisyen';
  if(!ad||!OK.test(k)||!PW.test(p))return mesaj('m4b','Ad, kullanıcı adı (3-20 karakter) ve en az 8 karakterli (1 büyük harf, 1 rakam içeren) güçlü şifre gerekli.',false);
  var ikinci=initializeApp(CONFIG,'ek'+Date.now());
  try{
    var a2=getAuth(ikinci),c=await createUserWithEmailAndPassword(a2,k+EP,p);
    await setDoc(doc(db,'users',c.user.uid),{ad:ad,kullanici:k,rol:rol,aktif:true});
    await signOut(a2);mesaj('m4b',ad+' eklendi.',true);['uAd','uK','uS'].forEach(function(i){$(i).value='';});
  }catch(e){mesaj('m4b',e.code==='auth/email-already-in-use'?'Bu kullanıcı adı alınmış.':'Eklenemedi: '+e.message,false);}
  deleteApp(ikinci);
}
async function aktifDegis(id,v){try{await updateDoc(doc(db,'users',id),{aktif:v});}catch(e){alert('Hata: '+e.message);}}
function kullaniciSil(id){
  var u=USERS.filter(function(x){return x.id===id;})[0];if(!u||u.id===ME.uid)return;
  sor('Personeli sil',u.ad+' ('+u.kullanici+') silinsin mi? Uygulamaya erişimi hemen kapatılır.','Sil',async function(){
    try{await deleteDoc(doc(db,'users',id));toast('Silindi: '+u.ad);}catch(e){toast('Silinemedi: '+e.message);}
  });
}
Object.assign(window,{temaDegis:temaDegis,sekme:sekme,islemSec:islemSec,art:art,malSecildi:malSecildi,listeCiz:listeCiz,rehberCiz:rehberCiz,gonder:gonder,mKapat:mKapat,mOnay:mOnay,duzeltSor:duzeltSor,duzeltSifirla:duzeltSifirla,dKapat:dKapat,duzeltKaydet:duzeltKaydet,girisYap:girisYap,cikisSor:cikisSor,ayarKaydet:ayarKaydet,testUyari:testUyari,kullaniciEkle:kullaniciEkle,aktifDegis:aktifDegis,kullaniciSil:kullaniciSil,malListe:malListe,duzenle:duzenle,duzenleKaydet:duzenleKaydet,eKapat:eKapat,malzemeSil:malzemeSil,xAc:xAc,excelSec:excelSec,onizlemeYenile:onizlemeYenile,tumSec:tumSec,rowSec:rowSec,excelUygula:excelUygula});
$('gs').addEventListener('keydown',function(e){if(e.key==='Enter')girisYap();});
if(CONFIG.apiKey.indexOf('BURAYA')===0)$('yuk').innerHTML='<b>Kurulum eksik</b><br><br>firebase-config.js dosyasını Firebase bilgilerinizle doldurun.';
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');

/* ---- Yönetim: düzenleme ve Excel içe aktarma ---- */
var IMP=[],RAW=[],EDITID=null,tt=null;
var AL={kod:['kod','stokkodu','malzemekodu'],ad:['malzemeadi','malzeme','ad','urunadi','urun'],unite:['unite','grup','kategori','bolum'],aciklama:['aciklama','tanim','detay','ozellik','aciklamasi'],birim:['birim'],raf:['rafyeri','raf','konum'],miktar:['mevcutstok','stok','mevcut','miktar','baslangicstogu','adet'],min:['minimumstok','minimum','minstok','min','kritikstok']};
function num(x){return Number(String(x==null?'':x).replace(',','.'))||0;}
function hn(s){return norm(String(s)).replace(/[^a-z0-9]/g,'');}
function toast(t){var e=$('toast');e.textContent=t;e.classList.add('on');clearTimeout(tt);tt=setTimeout(function(){e.classList.remove('on');},3800);}
var SVG_EDIT='<svg viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/></svg>';
function xAc(){$('xPanel').classList.toggle('hid');}
function malListe(){
  if(!ME||ME.rol!=='admin')return;
  var q=$('mAra').value.toLowerCase(),h='';
  STOK.forEach(function(m){
    if(q&&(m.ad+' '+m.kod+' '+m.unite).toLowerCase().indexOf(q)<0)return;
    h+='<div class="row"><div class="top"><div class="n">'+esc(m.ad)+'<small>'+esc(m.kod)+' · Raf '+esc(m.raf)+' · min '+m.min+'</small></div><div class="q">'+m.mevcut+' '+esc(m.birim)+'</div><button class="ib" aria-label="Düzenle" onclick="duzenle(\''+m.id+'\')">'+SVG_EDIT+'</button></div></div>';
  });
  $('mListe').innerHTML=h||'<div style="color:var(--mu)">Malzeme yok.</div>';
}
function duzenle(id){
  if(!ME||ME.rol!=='admin')return;
  var m=id?STOK.filter(function(x){return x.id===id;})[0]:null;
  if(id&&!m)return;
  EDITID=id||null;
  $('eT').textContent=m?'Malzemeyi düzenle':'Yeni malzeme';
  $('eKod').value=m?m.kod:'';$('eKod').readOnly=!!m;
  $('eAd').value=m?m.ad:'';$('eUnite').value=m?m.unite:'';$('eAciklama').value=m?m.aciklama:'';
  $('eBirim').value=m?m.birim:'adet';$('eRaf').value=m?m.raf:'';
  $('eMin').value=m?m.min:0;$('eMik').value=m?m.mevcut:0;
  $('eSil').classList.toggle('hid',!m);$('mE').className='msg';$('eModal').classList.add('on');
}
function eKapat(){$('eModal').classList.remove('on');}
async function duzenleKaydet(){
  var kod=$('eKod').value.trim(),ad=$('eAd').value.trim(),unite=$('eUnite').value.trim(),aciklama=$('eAciklama').value.trim();
  var min=num($('eMin').value),mik=num($('eMik').value);
  var birim=$('eBirim').value.trim()||'adet',raf=$('eRaf').value.trim();
  if(!ad||(!EDITID&&!kod))return mesaj('mE',EDITID?'Malzeme adı boş olamaz.':'Kod ve malzeme adı gerekli.',false);
  var id=EDITID||kod.replace(/[\/\s]/g,'_');
  if(!EDITID&&STOK.some(function(x){return x.id===id;}))return mesaj('mE','Bu kodla bir malzeme zaten var.',false);
  if(STOK.some(function(x){return x.ad===ad&&x.id!==id;}))return mesaj('mE','Aynı adlı başka bir malzeme var.',false);
  try{
    if(EDITID)await updateDoc(doc(db,'items',id),{ad:ad,unite:unite,aciklama:aciklama,birim:birim,raf:raf,min:min,miktar:mik,uyari:false});
    else await setDoc(doc(db,'items',id),{kod:kod,ad:ad,unite:unite,aciklama:aciklama,birim:birim,raf:raf,min:min,miktar:mik,uyari:false});
    eKapat();toast((EDITID?'Güncelleme başarılı: ':'Malzeme eklendi: ')+ad);
  }catch(e){mesaj('mE','Kaydedilemedi: '+e.message,false);}
}
function malzemeSil(){
  var m=STOK.filter(function(x){return x.id===EDITID;})[0];if(!m)return;
  eKapat();
  sor('Malzemeyi sil',m.ad+' silinsin mi? Hareket geçmişi korunur.','Sil',async function(){
    try{await deleteDoc(doc(db,'items',m.id));toast('Silindi: '+m.ad);}catch(e){toast('Silinemedi: '+e.message);}
  });
}
function sheetjs(){
  return window.XLSX?Promise.resolve():new Promise(function(res,rej){
    var s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
    s.onload=res;s.onerror=function(){rej(new Error('Excel okuyucu yüklenemedi. İnternet bağlantısını kontrol edin.'));};document.head.appendChild(s);
  });
}
function txt(r,i){return i===undefined?undefined:(String(r[i]==null?'':r[i]).trim()||undefined);}
function sayi(r,i){return(i===undefined||String(r[i]==null?'':r[i]).trim()==='')?undefined:num(r[i]);}
async function excelSec(inp){
  var f=inp.files[0];if(!f)return;$('m4d').className='msg';
  try{
    await sheetjs();
    var wb=XLSX.read(await f.arrayBuffer(),{type:'array'});
    var ws=wb.Sheets[wb.SheetNames.indexOf('Detaylı Katalog')>=0?'Detaylı Katalog':(wb.SheetNames.indexOf('Stok')>=0?'Stok':wb.SheetNames[0])];
    var rows=XLSX.utils.sheet_to_json(ws,{header:1,defval:''}),H=-1,C={};
    for(var i=0;i<Math.min(rows.length,15)&&H<0;i++){
      var m={};
      Object.keys(AL).forEach(function(k){
        for(var a=0;a<AL[k].length;a++){var j=rows[i].findIndex(function(c){return hn(c)===AL[k][a];});if(j>=0){m[k]=j;break;}}
      });
      if(m.ad!==undefined){H=i;C=m;}
    }
    if(H<0)throw new Error("Excel'de 'Malzeme Adı' sütunu bulunamadı. İlk satırda başlıklar olmalı: Kod, Malzeme Adı, Ünite, Açıklama, Birim, Raf Yeri, Stok, Minimum.");
    RAW=[];
    for(i=H+1;i<rows.length;i++){
      var r=rows[i],ad=String(r[C.ad]==null?'':r[C.ad]).trim();
      if(!ad)continue;
      RAW.push({ad:ad,kod:txt(r,C.kod)||'',unite:txt(r,C.unite),aciklama:txt(r,C.aciklama),birim:txt(r,C.birim),raf:txt(r,C.raf),miktar:sayi(r,C.miktar),min:sayi(r,C.min)});
    }
    if(!RAW.length)throw new Error('Excel\'de okunabilir malzeme satırı bulunamadı.');
    $('xAd').textContent=f.name+' · '+RAW.length+' satır';$('xOn').classList.remove('hid');$('xTum').checked=true;
    sinifla();xCiz();inp.value='';
  }catch(e){mesaj('m4d',e.message,false);}
}
function sinifla(){
  var opt=$('xMik').checked,gor={};
  IMP=RAW.map(function(r){
    var ea=!r.kod?STOK.filter(function(x){return x.ad===r.ad;})[0]:null;
    var id=ea?ea.id:String(r.kod||r.ad).replace(/[\/\s]/g,'_'),ex=STOK.filter(function(x){return x.id===id;})[0];
    var o={id:id,kod:r.kod||id,ad:r.ad,sec:true,not:[]};
    var cak=STOK.some(function(x){return x.ad===r.ad&&x.id!==id;})||gor[r.ad];gor[r.ad]=1;
    if(cak){o.durum='cakisma';o.sec=false;o.not=['aynı adlı başka malzeme var'];return o;}
    if(!ex){o.durum='yeni';o.unite=r.unite||'';o.aciklama=r.aciklama||'';o.birim=r.birim||'adet';o.raf=r.raf||'';o.min=r.min||0;o.miktar=r.miktar||0;o.not=['stok '+o.miktar+' · min '+o.min];return o;}
    var g={};
    function k(alan,yeni,eski){if(yeni!==undefined&&String(yeni)!==String(eski)){g[alan]=yeni;o.not.push(alan==='aciklama'?'açıklama güncellendi':(alan+' '+eski+' → '+yeni));}}
    k('ad',r.ad,ex.ad);k('unite',r.unite,ex.unite);k('aciklama',r.aciklama,ex.aciklama);k('birim',r.birim,ex.birim);k('raf',r.raf,ex.raf);k('min',r.min,ex.min);
    if(opt)k('miktar',r.miktar,ex.mevcut);
    if(Object.keys(g).length){o.durum='degisti';o.guncel=Object.assign(g,{uyari:false});}
    else{o.durum='ayni';o.sec=false;o.not=['değişiklik yok'];}
    return o;
  });
}
function xSay(){
  var n=IMP.filter(function(x){return x.sec;}).length;
  $('xBtn').textContent='Seçilenleri aktar ('+n+')';$('xBtn').disabled=!n;
}
function xCiz(){
  var s={yeni:0,degisti:0,ayni:0,cakisma:0};
  var E={yeni:['Yeterli','YENİ'],degisti:['SIPARIS','GÜNCELLENECEK'],ayni:['N','AYNI'],cakisma:['BITTI','ÇAKIŞMA']};
  $('xListe').innerHTML=IMP.map(function(x,i){
    s[x.durum]++;
    var dis=x.durum==='ayni'||x.durum==='cakisma';
    return '<label class="xr"><input type="checkbox"'+(x.sec?' checked':'')+(dis?' disabled':'')+' onchange="rowSec('+i+',this.checked)"><div class="n">'+esc(x.ad)+'<small>'+esc(x.kod)+' · '+esc(x.not.join(', '))+'</small></div><span class="pill '+E[x.durum][0]+'">'+E[x.durum][1]+'</span></label>';
  }).join('');
  $('xOzet').innerHTML='<span class="chip"><b>'+s.yeni+'</b> yeni</span><span class="chip"><b>'+s.degisti+'</b> güncellenecek</span><span class="chip"><b>'+s.ayni+'</b> aynı</span>'+(s.cakisma?'<span class="chip"><b>'+s.cakisma+'</b> çakışma</span>':'');
  xSay();
}
function onizlemeYenile(){if(RAW.length){sinifla();xCiz();}}
function tumSec(v){IMP.forEach(function(x){if(x.durum==='yeni'||x.durum==='degisti')x.sec=v;});xCiz();}
function rowSec(i,v){IMP[i].sec=v;xSay();}
async function excelUygula(){
  var sec=IMP.filter(function(x){return x.sec&&(x.durum==='yeni'||x.durum==='degisti');});
  if(!sec.length)return mesaj('m4d','Aktarılacak malzeme seçilmedi.',false);
  var ny=0,ng=0;
  $('xBtn').disabled=true;
  try{
    for(var i=0;i<sec.length;i+=400){
      var b=writeBatch(db);
      sec.slice(i,i+400).forEach(function(x){
        var r=doc(db,'items',x.id);
        if(x.durum==='yeni'){ny++;b.set(r,{kod:x.kod,ad:x.ad,unite:x.unite,aciklama:x.aciklama,birim:x.birim,raf:x.raf,min:x.min,miktar:x.miktar,uyari:false});}
        else{ng++;b.update(r,x.guncel);}
      });
      await b.commit();
    }
    toast('Güncelleme başarılı: '+ny+' yeni, '+ng+' güncellendi');
    mesaj('m4d','Güncelleme başarılı. '+ny+' yeni malzeme eklendi, '+ng+' malzeme güncellendi.',true);
    RAW=[];IMP=[];$('xOn').classList.add('hid');$('xPanel').classList.add('hid');$('xAd').textContent='.xlsx veya .xls';
  }catch(e){mesaj('m4d','Aktarılamadı: '+e.message,false);xSay();}
}
