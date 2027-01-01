import{initializeApp,deleteApp}from"https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import{getAuth,onAuthStateChanged,signInWithEmailAndPassword,createUserWithEmailAndPassword,signOut,updatePassword,reauthenticateWithCredential,EmailAuthProvider}from"https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import{initializeFirestore,persistentLocalCache,collection,doc,getDoc,getDocs,setDoc,updateDoc,deleteDoc,onSnapshot,query,where,orderBy,limit,runTransaction,serverTimestamp,writeBatch}from"https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import{CONFIG,ADMIN}from"./firebase-config.js";
var TEMA_TMR=null,TEMA_BTN_TMR=null;
function temaUygula(acik){document.documentElement.classList.toggle('light',acik);var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute('content',acik?'#FFFFFF':'#000000');var b=document.getElementById('temaBtn');if(b){b.setAttribute('aria-label',acik?'Koyu temaya geç':'Açık temaya geç');b.setAttribute('title',acik?'Koyu temaya geç':'Açık temaya geç');}var ta=document.getElementById('upTemaAcik'),tk=document.getElementById('upTemaKoyu');if(ta)ta.classList.toggle('on',acik);if(tk)tk.classList.toggle('on',!acik);}
function temaDegis(kaynak){
  var acik=!document.documentElement.classList.contains('light');
  var root=document.documentElement;
  var btn=document.getElementById('temaBtn');
  var ref=(kaynak&&kaynak.getBoundingClientRect)?kaynak:btn;
  clearTimeout(TEMA_TMR);clearTimeout(TEMA_BTN_TMR);
  root.classList.add('tema-gecis');
  var dalga=document.getElementById('temaDalga');
  if(dalga){
    var vw=window.innerWidth||1000,vh=window.innerHeight||800;
    var cx=vw-36,cy=36;
    if(ref){var r=ref.getBoundingClientRect();if(r.width||r.height){cx=r.left+r.width/2;cy=r.top+r.height/2;}}
    var rad=Math.hypot(Math.max(cx,vw-cx),Math.max(cy,vh-cy))*1.18;
    dalga.style.setProperty('--tx',Math.round(cx)+'px');
    dalga.style.setProperty('--ty',Math.round(cy)+'px');
    dalga.style.setProperty('--tr',Math.ceil(rad)+'px');
    dalga.classList.remove('to-light','to-dark');
    void dalga.offsetWidth;
    dalga.classList.add(acik?'to-light':'to-dark');
  }
  if(btn){
    btn.classList.remove('pulse-dark','pulse-light','tema-pop');
    void btn.offsetWidth;
    btn.classList.add('tema-pop',acik?'pulse-light':'pulse-dark');
  }
  try{localStorage.setItem('tema',acik?'light':'dark');}catch(e){}
  temaUygula(acik);
  TEMA_TMR=setTimeout(function(){root.classList.remove('tema-gecis');if(dalga)dalga.classList.remove('to-light','to-dark');},660);
  TEMA_BTN_TMR=setTimeout(function(){if(btn)btn.classList.remove('pulse-dark','pulse-light','tema-pop');},660);
}
(function(){var acik=true;try{if(localStorage.getItem('tema')==='dark')acik=false;}catch(e){}temaUygula(acik);})();
const EP="@gites.depo",OK=/^[a-z0-9._-]{3,20}$/,PW=/^(?=.*[A-Z])(?=.*\d).{8,}$/;
const ACILIS=Date.now(),MIN_SPLASH=2700;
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
var MAL_FILTRE=[],MAL_ACT=-1,MAL_ACIK=false;
function malAramaTemizleBtn(){var b=$('malTemizleBtn'),i=$('malAra');if(b&&i)b.classList.toggle('hid',!i.value);}
function malListeCiz(q){
  var el=$('malList');if(!el)return;
  var secili=$('mal').value;
  var sorgu=norm(q||'');
  if(sorgu&&secili&&sorgu===norm(secili))sorgu='';
  var parcalar=sorgu?sorgu.split(/\s+/).filter(Boolean):[];
  MAL_FILTRE=STOK.filter(function(m){
    if(!parcalar.length)return true;
    var hay=norm((m.ad||'')+' '+(m.kod||'')+' '+(m.raf||'')+' '+(m.unite||''));
    for(var i=0;i<parcalar.length;i++)if(hay.indexOf(parcalar[i])<0)return false;
    return true;
  });
  if(!MAL_FILTRE.length){
    MAL_ACT=-1;
    el.innerHTML='<div class="mal-empty">Aramanızla eşleşen malzeme bulunamadı.</div>';
    return;
  }
  if(MAL_ACT>=MAL_FILTRE.length)MAL_ACT=0;
  var h='';
  for(var i=0;i<MAL_FILTRE.length;i++){
    var m=MAL_FILTRE[i],isSel=m.ad===secili,s=sinif(m.durum);
    var meta=(m.kod?esc(m.kod):'')+(m.raf?(m.kod?' · ':'')+'Raf '+esc(m.raf):'');
    h+='<button type="button" role="option" aria-selected="'+(isSel?'true':'false')+'" class="mal-opt'+(isSel?' sel':'')+(i===MAL_ACT?' act':'')+'" data-idx="'+i+'" onmousedown="event.preventDefault()" onclick="malSec('+i+')"><span class="mal-opt-main"><span class="mal-opt-ad">'+esc(m.ad)+'</span>'+(meta?'<span class="mal-opt-meta">'+meta+'</span>':'')+'</span><span class="mal-opt-q '+s+'">'+m.mevcut+' '+esc(m.birim)+'</span></button>';
  }
  el.innerHTML=h;
}
function malAc(){
  var c=$('malCombo'),inp=$('malAra');if(!c||!inp)return;
  MAL_ACIK=true;c.classList.add('open');inp.setAttribute('aria-expanded','true');
  var secili=$('mal').value;
  MAL_ACT=-1;
  malListeCiz(inp.value);
  if(secili){
    for(var i=0;i<MAL_FILTRE.length;i++)if(MAL_FILTRE[i].ad===secili){MAL_ACT=i;malAktifGoster();break;}
  }
}
function malKapat(geriYukle){
  var c=$('malCombo'),inp=$('malAra');if(!c||!inp)return;
  MAL_ACIK=false;c.classList.remove('open');inp.setAttribute('aria-expanded','false');
  if(geriYukle){
    var secili=$('mal').value;
    if(secili&&inp.value!==secili){inp.value=secili;malAramaTemizleBtn();}
  }
}
function malToggle(){if(MAL_ACIK)malKapat(true);else{var inp=$('malAra');if(inp){inp.focus();malAc();}}}
function malFiltre(val){
  var secili=$('mal').value;
  if(secili&&val!==secili){$('mal').value='';malSecildi();}
  malAramaTemizleBtn();
  MAL_ACT=val.trim()?0:-1;
  if(!MAL_ACIK){MAL_ACIK=true;var c=$('malCombo'),inp=$('malAra');if(c)c.classList.add('open');if(inp)inp.setAttribute('aria-expanded','true');}
  malListeCiz(val);
}
function malSec(idx){
  var m=MAL_FILTRE[idx];if(!m)return;
  $('mal').value=m.ad;
  var inp=$('malAra');if(inp){inp.value=m.ad;inp.blur();}
  malAramaTemizleBtn();
  malSecildi();
  malKapat(false);
}
function malTemizle(){
  $('mal').value='';
  var inp=$('malAra');if(inp){inp.value='';inp.focus();}
  malAramaTemizleBtn();
  malSecildi();
  MAL_ACT=-1;
  malAc();
}
function malAktifGoster(){
  var el=$('malList');if(!el)return;
  var opts=el.querySelectorAll('.mal-opt');
  for(var i=0;i<opts.length;i++){
    var on=i===MAL_ACT;
    opts[i].classList.toggle('act',on);
    if(on&&opts[i].scrollIntoView)opts[i].scrollIntoView({block:'nearest'});
  }
}
function malTus(e){
  if(e.key==='ArrowDown'){
    e.preventDefault();
    if(!MAL_ACIK){malAc();return;}
    if(MAL_FILTRE.length){MAL_ACT=MAL_ACT<MAL_FILTRE.length-1?MAL_ACT+1:0;malAktifGoster();}
  }else if(e.key==='ArrowUp'){
    e.preventDefault();
    if(!MAL_ACIK){malAc();return;}
    if(MAL_FILTRE.length){MAL_ACT=MAL_ACT>0?MAL_ACT-1:MAL_FILTRE.length-1;malAktifGoster();}
  }else if(e.key==='Enter'){
    if(MAL_ACIK){
      e.preventDefault();
      if(MAL_ACT>=0&&MAL_ACT<MAL_FILTRE.length)malSec(MAL_ACT);
      else if(MAL_FILTRE.length===1)malSec(0);
    }
  }else if(e.key==='Escape'){
    if(MAL_ACIK){e.preventDefault();malKapat(true);var inp=$('malAra');if(inp)inp.blur();}
  }
}
document.addEventListener('pointerdown',function(e){
  var c=$('malCombo');
  if(MAL_ACIK&&c&&!c.contains(e.target))malKapat(true);
});
function doldur(){
  var h=$('mal'),inp=$('malAra'),eski=h?h.value:'';
  if(eski&&!bul(eski)){h.value='';if(inp&&!MAL_ACIK)inp.value='';}
  else if(eski&&inp&&!MAL_ACIK){inp.value=eski;}
  malAramaTemizleBtn();
  if(MAL_ACIK&&inp)malListeCiz(inp.value);
  malSecildi();listeCiz();
}
function listeCiz(){
  var q=norm($('ara').value),az=$('az').checked,h='',a=0,b=0;
  STOK.forEach(function(m){if(m.durum==='SİPARİŞ VER')a++;if(m.durum==='STOK BİTTİ')b++;});
  $('sT').textContent=STOK.length;$('sA').textContent=a;$('sB').textContent=b;
  STOK.forEach(function(m){
    if(q&&norm(m.ad+' '+m.kod).indexOf(q)<0)return;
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
  var dl=$('uniteList');if(dl)dl.innerHTML=list.map(function(u){return '<option value="'+esc(u)+'">';}).join('');
}
function rehberCiz(){
  var el=$('rehberListe');if(!el)return;
  var q=norm($('rehberAra').value),u=$('rehberUnite').value,h='';
  STOK.forEach(function(m){
    if(u&&m.unite!==u)return;
    if(q&&norm(m.ad+' '+m.kod+' '+m.aciklama+' '+m.unite+' '+m.raf).indexOf(q)<0)return;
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
    var notMetin=x.duzeltmeNotu||x.aciklama||'';var not=notMetin?'<div style="font-size:12.5px;color:var(--mu);margin-top:2px">'+esc(notMetin)+'</div>':'';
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
var AV_RENKLER=[
  {id:'',ad:'Varsayılan',hex:'var(--pri)'},
  {id:'orange',ad:'Turuncu',hex:'#f28c1e'},
  {id:'blue',ad:'Mavi',hex:'#3b82f6'},
  {id:'green',ad:'Yeşil',hex:'#16a34a'},
  {id:'purple',ad:'Mor',hex:'#8b5cf6'},
  {id:'rose',ad:'Gül',hex:'#e11d48'},
  {id:'teal',ad:'Turkuaz',hex:'#0d9488'}
];
var ACCENT_RENKLER=[
  {id:'orange',ad:'Turuncu',hex:'#f28c1e'},
  {id:'blue',ad:'Mavi',hex:'#3b82f6'},
  {id:'green',ad:'Yeşil',hex:'#16a34a'},
  {id:'purple',ad:'Mor',hex:'#8b5cf6'},
  {id:'rose',ad:'Gül',hex:'#e11d48'},
  {id:'indigo',ad:'İndigo',hex:'#6366f1'}
];
var TERCIH_VARSAYILAN={accent:'orange',avRenk:'',yazi:'md',kompakt:false,azHareket:false,varsayilanSekme:1,varsayilanIslem:'Çıkış',onaySor:true};
var TERCIH=Object.assign({},TERCIH_VARSAYILAN);
var UP_FILTRE='',UP_KAYITLAR=[];
function avRenkHex(id){for(var i=0;i<AV_RENKLER.length;i++)if(AV_RENKLER[i].id===id)return AV_RENKLER[i].hex;return '';}
function gecerliFoto(url){return typeof url==='string'&&(/^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(url)||/^https:\/\//.test(url));}
function avatarDoldur(el,ad,foto,renkId){
  if(!el)return;
  var harf=(String(ad||'K').trim().charAt(0)||'K').toUpperCase();
  var hex=avRenkHex(renkId);
  if(gecerliFoto(foto)){
    el.innerHTML='<img class="av-img" src="'+esc(foto)+'" alt="">';
    el.style.background='';
    el.style.color='';
    el.style.borderColor=hex&&renkId?hex:'';
  }else{
    el.textContent=harf;
    el.style.background=hex&&renkId?hex:'';
    el.style.color=hex&&renkId?'#fff':'';
    el.style.borderColor=hex&&renkId?hex:'';
  }
}
function yerelTercihOku(uid){
  try{var s=localStorage.getItem('gites_tercih_'+uid);if(s)return JSON.parse(s)||{};}catch(e){}
  return {};
}
function yerelTercihYaz(uid,obj){
  try{localStorage.setItem('gites_tercih_'+uid,JSON.stringify(obj));}catch(e){}
}
function yerelFotoOku(uid){
  try{var f=localStorage.getItem('gites_profil_foto_'+uid);if(gecerliFoto(f))return f;}catch(e){}
  return '';
}
function yerelFotoYaz(uid,foto){
  try{if(foto)localStorage.setItem('gites_profil_foto_'+uid,foto);else localStorage.removeItem('gites_profil_foto_'+uid);}catch(e){}
}
function tercihUygula(){
  var r=document.documentElement;
  if(TERCIH.accent&&TERCIH.accent!=='orange')r.setAttribute('data-accent',TERCIH.accent);
  else r.removeAttribute('data-accent');
  if(TERCIH.yazi&&TERCIH.yazi!=='md')r.setAttribute('data-yazi',TERCIH.yazi);
  else r.removeAttribute('data-yazi');
  r.classList.toggle('kompakt',!!TERCIH.kompakt);
  r.classList.toggle('az-hareket',!!TERCIH.azHareket);
  upKontrolSenkron();
}
function tercihTemizleCikis(){
  var r=document.documentElement;
  r.removeAttribute('data-accent');
  r.removeAttribute('data-yazi');
  r.classList.remove('kompakt','az-hareket');
  TERCIH=Object.assign({},TERCIH_VARSAYILAN);
}
function upSwatchesCiz(){
  var rr=$('upRenkRow'),ar=$('upAccentRow');
  if(rr)rr.innerHTML=AV_RENKLER.map(function(c){
    return '<button type="button" class="up-swatch'+(TERCIH.avRenk===c.id?' on':'')+'" style="background:'+c.hex+'" title="'+esc(c.ad)+'" aria-label="'+esc(c.ad)+'" onclick="upAvRenkSec(\''+c.id+'\')"></button>';
  }).join('');
  if(ar)ar.innerHTML=ACCENT_RENKLER.map(function(c){
    return '<button type="button" class="up-swatch'+(TERCIH.accent===c.id?' on':'')+'" style="background:'+c.hex+'" title="'+esc(c.ad)+'" aria-label="'+esc(c.ad)+'" onclick="upAccentSec(\''+c.id+'\')"></button>';
  }).join('');
}
function upKontrolSenkron(){
  var acik=document.documentElement.classList.contains('light');
  var ta=$('upTemaAcik'),tk=$('upTemaKoyu');
  if(ta)ta.classList.toggle('on',acik);
  if(tk)tk.classList.toggle('on',!acik);
  ['Sm','Md','Lg'].forEach(function(k){
    var b=$('upYazi'+k);if(b)b.classList.toggle('on',TERCIH.yazi===k.toLowerCase());
  });
  var kp=$('upKompakt');if(kp)kp.checked=!!TERCIH.kompakt;
  var az=$('upAzHareket');if(az)az.checked=!!TERCIH.azHareket;
  upSwatchesCiz();
}
function upTercihAnlikKaydet(){
  if(!ME)return;
  yerelTercihYaz(ME.uid,TERCIH);
  updateDoc(doc(db,'users',ME.uid),{tercih:TERCIH}).catch(function(){});
}
function upAvRenkSec(id){TERCIH.avRenk=id||'';tercihUygula();kimGuncelle();if(ME)avatarDoldur($('upAv'),ME.ad,ME.foto,TERCIH.avRenk);upTercihAnlikKaydet();}
function upAccentSec(id){TERCIH.accent=id||'orange';tercihUygula();upTercihAnlikKaydet();}
function upTemaSec(acik,el){if(document.documentElement.classList.contains('light')!==acik)temaDegis(el);}
function upYaziSec(s){TERCIH.yazi=s||'md';tercihUygula();upTercihAnlikKaydet();}
function upTercihToggle(k,v){TERCIH[k]=!!v;tercihUygula();upTercihAnlikKaydet();}
function upFotoAc(){var i=$('upFotoInp');if(i){i.value='';i.click();}}
async function upFotoSec(inp){
  if(!ME||!inp||!inp.files||!inp.files[0])return;
  var f=inp.files[0];
  if(!f.type||f.type.indexOf('image/')!==0)return mesaj('mUP','Lütfen geçerli bir görsel dosyası seçin.',false);
  if(f.size>10*1024*1024)return mesaj('mUP','Görsel boyutu 10 MB altında olmalı.',false);
  try{
    var dataUrl=await new Promise(function(res,rej){
      var rd=new FileReader();
      rd.onerror=function(){rej(new Error('Dosya okunamadı.'));};
      rd.onload=function(){
        var img=new Image();
        img.onerror=function(){rej(new Error('Görsel açılamadı.'));};
        img.onload=function(){
          var boy=160,cv=document.createElement('canvas');
          cv.width=boy;cv.height=boy;
          var ctx=cv.getContext('2d');
          var s=Math.min(img.width,img.height);
          var sx=(img.width-s)/2,sy=(img.height-s)/2;
          ctx.fillStyle='#ffffff';
          ctx.fillRect(0,0,boy,boy);
          ctx.drawImage(img,sx,sy,s,s,0,0,boy,boy);
          res(cv.toDataURL('image/jpeg',0.8));
        };
        img.src=rd.result;
      };
      rd.readAsDataURL(f);
    });
    ME.foto=dataUrl;
    yerelFotoYaz(ME.uid,dataUrl);
    avatarDoldur($('upAv'),ME.ad,ME.foto,TERCIH.avRenk);
    kimGuncelle();
    kullaniciCiz();
    var fk=$('upFotoKaldirBtn');if(fk)fk.classList.remove('hid');
    var sunucu=true;
    try{await updateDoc(doc(db,'users',ME.uid),{foto:dataUrl});}catch(e){sunucu=false;}
    var t=sunucu?'Profil fotoğrafı güncellendi.':'Profil fotoğrafı bu cihazda kaydedildi.';
    mesaj('mUP',t,true);toast(t);
  }catch(e){mesaj('mUP',e.message||'Fotoğraf işlenemedi.',false);}
  inp.value='';
}
async function upFotoKaldir(){
  if(!ME)return;
  ME.foto='';
  yerelFotoYaz(ME.uid,'');
  avatarDoldur($('upAv'),ME.ad,'',TERCIH.avRenk);
  kimGuncelle();
  kullaniciCiz();
  var fk=$('upFotoKaldirBtn');if(fk)fk.classList.add('hid');
  try{await updateDoc(doc(db,'users',ME.uid),{foto:''});}catch(e){}
  mesaj('mUP','Profil fotoğrafı kaldırıldı.',true);
  toast('Profil fotoğrafı kaldırıldı.');
}
function kullaniciCiz(){
  $('uListe').innerHTML=USERS.map(function(u){
    var b=u.id===ME.uid?'':'<div style="display:flex;gap:6px"><button class="chip" style="cursor:pointer;color:var(--tx)" onclick="aktifDegis(\''+u.id+'\','+(!u.aktif)+')">'+(u.aktif?'Pasifleştir':'Aktifleştir')+'</button><button class="chip" style="cursor:pointer;color:var(--bad);border-color:rgba(248,113,113,.35)" onclick="kullaniciSil(\''+u.id+'\')">Sil</button></div>';
    var avFoto=(u.id===ME.uid&&ME.foto)?ME.foto:(u.foto||'');
    var avIc=gecerliFoto(avFoto)?'<img class="av-img" src="'+esc(avFoto)+'" alt="">':esc((u.ad||'K').charAt(0).toUpperCase());
    return '<div class="row"><div class="top"><div class="u-av">'+avIc+'</div><div class="n">'+esc(u.ad)+'<small>'+esc(u.kullanici)+' · '+esc(rolAd(u.rol))+(u.bio?' · '+esc(u.bio):'')+(u.aktif?'':' · pasif')+'</small></div>'+b+'</div></div>';
  }).join('');
}
function kimGuncelle(){
  if(!ME)return;
  $('kim').classList.remove('hid');
  $('kim').innerHTML='<i></i><span><b>'+esc(ME.ad)+'</b>'+esc(rolAd(ME.rol))+'</span>';
  avatarDoldur($('kim').querySelector('i'),ME.ad,ME.foto,TERCIH.avRenk);
}
function moveMs(x){
  if(x&&x.zaman&&typeof x.zaman.toMillis==='function')return x.zaman.toMillis();
  if(x&&x.zaman&&typeof x.zaman.toDate==='function')return x.zaman.toDate().getTime();
  return 0;
}
function upSekme(n){
  [1,2,3].forEach(function(i){
    var s=$('upS'+i),t=$('upTab'+i);
    if(s)s.classList.toggle('hid',i!==n);
    if(t)t.classList.toggle('on',i===n);
  });
  var m=$('mUP');if(m)m.className='msg';
}
function upFiltreSec(f){
  UP_FILTRE=f||'';
  $('upF0').classList.toggle('on',UP_FILTRE==='');
  $('upF1').classList.toggle('on',UP_FILTRE==='Çıkış');
  $('upF2').classList.toggle('on',UP_FILTRE==='Giriş');
  upListeCiz();
}
function upListeCiz(){
  var liste=UP_KAYITLAR.filter(function(x){return !UP_FILTRE||x.islem===UP_FILTRE;});
  var h=liste.slice(0,30).map(function(x){
    var d=x.zaman&&x.zaman.toDate?x.zaman.toDate().toLocaleString('tr-TR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}):'...';
    var rozet=x.duzeltildi?' · Düzeltildi':(x.duzeltme?' · Düzeltme':'');
    var notMetin=x.duzeltmeNotu||x.aciklama||'';
    var not=notMetin?'<div style="font-size:12.5px;color:var(--mu);margin-top:2px">'+esc(notMetin)+'</div>':'';
    return '<div class="hr"><small>'+d+esc(rozet)+'</small><br><span class="'+(x.islem==='Çıkış'?'c':'g')+'">'+esc(x.islem)+'</span> '+x.miktar+' × '+esc(x.ad)+not+'</div>';
  }).join('');
  $('upListe').innerHTML=h||'<p class="hint" style="margin:0">'+(UP_FILTRE?'Bu filtrede kayıt yok.':'Henüz malzeme bildirimi yapmadınız.')+'</p>';
}
function upIstatistikCiz(kayitlar){
  UP_KAYITLAR=kayitlar.slice().sort(function(a,b){return moveMs(b)-moveMs(a);});
  var simdi=new Date(),top=0,cik=0,gir=0,ay=0,adet=0,son='—';
  UP_KAYITLAR.forEach(function(x){
    if(x.zaman&&x.zaman.toDate&&son==='—')son=x.zaman.toDate().toLocaleString('tr-TR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
    if(x.duzeltme||x.duzeltildi)return;
    top++;
    adet+=Number(x.miktar)||0;
    if(x.islem==='Çıkış')cik++;
    else if(x.islem==='Giriş')gir++;
    if(x.zaman&&x.zaman.toDate){
      var dt=x.zaman.toDate();
      if(dt.getMonth()===simdi.getMonth()&&dt.getFullYear()===simdi.getFullYear())ay++;
    }
  });
  $('upTop').textContent=top;
  $('upCik').textContent=cik;
  $('upGir').textContent=gir;
  $('upAy').textContent=ay;
  $('upAdet').textContent=Math.round(adet*1000)/1000;
  $('upSon').textContent=son;
  upListeCiz();
}
function upMetaGoster(){
  var bg=$('upBioGoster');
  if(bg){bg.textContent=ME&&ME.bio?ME.bio:'';bg.classList.toggle('hid',!(ME&&ME.bio));}
  var tc=$('upTelChip'),tg=$('upTelGoster');
  if(tc&&tg){tg.textContent=ME&&ME.tel?ME.tel:'';tc.classList.toggle('hid',!(ME&&ME.tel));}
  var fk=$('upFotoKaldirBtn');
  if(fk)fk.classList.toggle('hid',!(ME&&gecerliFoto(ME.foto)));
}
async function kullaniciPanelAc(){
  if(!ME)return;
  var kul=ME.kullanici||(auth.currentUser&&auth.currentUser.email?auth.currentUser.email.replace(EP,''):'');
  avatarDoldur($('upAv'),ME.ad,ME.foto,TERCIH.avRenk);
  $('upAd').textContent=ME.ad||'Kullanıcı';
  $('upKul').textContent=kul?'@'+kul:'';
  $('upRol').textContent=rolAd(ME.rol);
  $('upSetAd').value=ME.ad||'';
  $('upSetBio').value=ME.bio||'';
  $('upSetTel').value=ME.tel||'';
  $('upSetSekme').value=String([1,2,3,5].indexOf(Number(TERCIH.varsayilanSekme))>=0?TERCIH.varsayilanSekme:1);
  $('upSetIslem').value=TERCIH.varsayilanIslem==='Giriş'?'Giriş':'Çıkış';
  $('upSetOnay').checked=TERCIH.onaySor!==false;
  $('upEskiS').value='';
  $('upYeniS').value='';
  $('upYeniS2').value='';
  $('mUP').className='msg';
  $('upKayBtn').disabled=false;
  $('upKayBtn').textContent='Ayarları kaydet';
  upMetaGoster();
  upKontrolSenkron();
  upFiltreSec('');
  upSekme(1);
  $('uPanel').classList.add('on');
  var yerel=MOVES.filter(function(x){return x.kim===ME.ad;});
  upIstatistikCiz(yerel);
  if(ME.rol==='admin')return;
  var aktifUid=ME.uid,aktifAd=ME.ad;
  try{
    var snap=await getDocs(query(collection(db,'moves'),where('kim','==',aktifAd)));
    if(!ME||ME.uid!==aktifUid||!$('uPanel').classList.contains('on'))return;
    var tumu=snap.docs.map(function(d){return Object.assign({id:d.id},d.data());});
    if(tumu.length>=yerel.length)upIstatistikCiz(tumu);
  }catch(e){}
}
function uPanelKapat(){$('uPanel').classList.remove('on');}
function upTercihSifirla(){
  if(!ME)return;
  sor('Tercihleri sıfırla','Görünüm ve çalışma tercihleriniz varsayılan ayarlara döndürülsün mü? (Profil fotoğrafı ve şifre korunur.)','Sıfırla',function(){
    TERCIH=Object.assign({},TERCIH_VARSAYILAN);
    tercihUygula();
    kimGuncelle();
    avatarDoldur($('upAv'),ME.ad,ME.foto,TERCIH.avRenk);
    $('upSetSekme').value='1';
    $('upSetIslem').value='Çıkış';
    $('upSetOnay').checked=true;
    upTercihAnlikKaydet();
    mesaj('mUP','Tercihler varsayılana sıfırlandı.',true);
    toast('Tercihler sıfırlandı.');
  });
}
async function upAyarKaydet(){
  if(!ME)return;
  var yeniAd=$('upSetAd').value.trim(),yeniBio=$('upSetBio').value.trim(),yeniTel=$('upSetTel').value.trim();
  var yeniSekme=parseInt($('upSetSekme').value,10);if([1,2,3,5].indexOf(yeniSekme)<0)yeniSekme=1;
  var yeniIslem=$('upSetIslem').value==='Giriş'?'Giriş':'Çıkış';
  var yeniOnay=!!$('upSetOnay').checked;
  var eskiS=$('upEskiS').value,yeniS=$('upYeniS').value,yeniS2=$('upYeniS2').value;
  if(!yeniAd)return mesaj('mUP','Görünen ad boş olamaz.',false);
  var adDegis=yeniAd!==ME.ad,bioDegis=yeniBio!==(ME.bio||''),telDegis=yeniTel!==(ME.tel||'');
  var tercihDegis=yeniSekme!==TERCIH.varsayilanSekme||yeniIslem!==TERCIH.varsayilanIslem||yeniOnay!==(TERCIH.onaySor!==false);
  var sifreDegis=!!(eskiS||yeniS||yeniS2);
  if(!adDegis&&!bioDegis&&!telDegis&&!tercihDegis&&!sifreDegis)return mesaj('mUP','Kaydedilecek bir değişiklik yok.',false);
  if(sifreDegis){
    if(!eskiS)return mesaj('mUP','Şifre değiştirmek için mevcut şifrenizi girin.',false);
    if(!PW.test(yeniS))return mesaj('mUP','Yeni şifre en az 8 karakter olmalı; 1 büyük harf ve 1 rakam içermeli.',false);
    if(yeniS!==yeniS2)return mesaj('mUP','Yeni şifreler eşleşmiyor.',false);
  }
  $('upKayBtn').disabled=true;$('upKayBtn').textContent='Kaydediliyor...';$('mUP').className='msg';
  var yapilan=[],hatalar=[];
  if(adDegis||bioDegis||telDegis||tercihDegis){
    TERCIH.varsayilanSekme=yeniSekme;
    TERCIH.varsayilanIslem=yeniIslem;
    TERCIH.onaySor=yeniOnay;
    yerelTercihYaz(ME.uid,TERCIH);
    var guncelle={tercih:TERCIH};
    if(adDegis)guncelle.ad=yeniAd;
    if(bioDegis)guncelle.bio=yeniBio;
    if(telDegis)guncelle.tel=yeniTel;
    ME.bio=yeniBio;ME.tel=yeniTel;
    upMetaGoster();
    try{
      await updateDoc(doc(db,'users',ME.uid),guncelle);
      if(adDegis){ME.ad=yeniAd;kimGuncelle();avatarDoldur($('upAv'),ME.ad,ME.foto,TERCIH.avRenk);$('upAd').textContent=yeniAd;gecmisCiz();}
      yapilan.push('Profil ayarları kaydedildi');
    }catch(e){
      if(adDegis)hatalar.push(e&&e.code==='permission-denied'?'Ad değiştirme yetkiniz yok (yöneticinize başvurun).':'Profil güncellenemedi: '+(e&&e.message?e.message:'Hata'));
      else yapilan.push('Tercihler bu cihazda kaydedildi');
    }
  }
  if(sifreDegis){
    try{
      var usr=auth.currentUser;
      if(!usr||!usr.email)throw{code:'auth/no-current-user'};
      await reauthenticateWithCredential(usr,EmailAuthProvider.credential(usr.email,eskiS));
      await updatePassword(usr,yeniS);
      $('upEskiS').value='';$('upYeniS').value='';$('upYeniS2').value='';
      yapilan.push('Şifre güncellendi');
    }catch(e){
      var c=String(e&&e.code||'');
      var PM={'auth/invalid-credential':'Mevcut şifre hatalı.','auth/wrong-password':'Mevcut şifre hatalı.','auth/weak-password':'Yeni şifre yeterince güçlü değil.','auth/too-many-requests':'Çok fazla deneme. Biraz bekleyin.','auth/requires-recent-login':'Çıkış yapıp tekrar giriş yaptıktan sonra deneyin.'};
      hatalar.push(PM[c]||'Şifre güncellenemedi'+(c?' ('+c+').':'.'));
    }
  }
  $('upKayBtn').disabled=false;$('upKayBtn').textContent='Ayarları kaydet';
  if(hatalar.length)return mesaj('mUP',(yapilan.length?yapilan.join(' · ')+'. ':'')+hatalar.join(' '),false);
  var okMetin=yapilan.join(' · ')+'.';
  mesaj('mUP',okMetin,true);
  toast(okMetin);
}
function hata(e){console.error(e);}
function basla(){
  var yFoto=yerelFotoOku(ME.uid);
  if(yFoto&&!gecerliFoto(ME.foto))ME.foto=yFoto;
  TERCIH=Object.assign({},TERCIH_VARSAYILAN,yerelTercihOku(ME.uid),ME.tercih||{});
  tercihUygula();
  islemSec(TERCIH.varsayilanIslem==='Giriş'?'Giriş':'Çıkış');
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
    var ilk=[1,2,3,5].indexOf(Number(TERCIH.varsayilanSekme))>=0?Number(TERCIH.varsayilanSekme):1;
    goster('app');sekme(ilk);
    kimGuncelle();
  });
}
onAuthStateChanged(auth,async function(u){
  unsub.forEach(function(f){f();});unsub=[];ME=null;
  if(!u){tercihTemizleCikis();acilisGoster(function(){if(!ME){goster('giris');$('kim').classList.add('hid');}});return;}
  var s=null;try{s=await getDoc(doc(db,'users',u.uid));}catch(e){}
  if(s&&s.exists()&&s.data().aktif){ME=Object.assign({uid:u.uid},s.data());basla();return;}
  if(u.email===ADMIN+EP&&!(s&&s.exists())){
    try{
      var b=writeBatch(db);
      b.set(doc(db,'users',u.uid),{ad:'Yönetici',kullanici:ADMIN,rol:'admin',aktif:true});
      b.set(doc(db,'config','kuruldu'),{zaman:serverTimestamp()});
      await b.commit();ME={uid:u.uid,ad:'Yönetici',kullanici:ADMIN,rol:'admin'};basla();return;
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
  if(TERCIH.onaySor===false)return kaydet(m,ISLEM,mik);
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
Object.assign(window,{temaDegis:temaDegis,sekme:sekme,islemSec:islemSec,art:art,malSecildi:malSecildi,malAc:malAc,malToggle:malToggle,malFiltre:malFiltre,malSec:malSec,malTemizle:malTemizle,malTus:malTus,listeCiz:listeCiz,rehberCiz:rehberCiz,gonder:gonder,mKapat:mKapat,mOnay:mOnay,duzeltSor:duzeltSor,duzeltSifirla:duzeltSifirla,dKapat:dKapat,duzeltKaydet:duzeltKaydet,girisYap:girisYap,cikisSor:cikisSor,kullaniciPanelAc:kullaniciPanelAc,uPanelKapat:uPanelKapat,upSekme:upSekme,upFiltreSec:upFiltreSec,upFotoAc:upFotoAc,upFotoSec:upFotoSec,upFotoKaldir:upFotoKaldir,upAvRenkSec:upAvRenkSec,upAccentSec:upAccentSec,upTemaSec:upTemaSec,upYaziSec:upYaziSec,upTercihToggle:upTercihToggle,upTercihSifirla:upTercihSifirla,upAyarKaydet:upAyarKaydet,ayarKaydet:ayarKaydet,testUyari:testUyari,kullaniciEkle:kullaniciEkle,aktifDegis:aktifDegis,kullaniciSil:kullaniciSil,malListe:malListe,duzenle:duzenle,duzenleKaydet:duzenleKaydet,eKapat:eKapat,malzemeSil:malzemeSil,xAc:xAc,excelSec:excelSec,onizlemeYenile:onizlemeYenile,tumSec:tumSec,rowSec:rowSec,excelUygula:excelUygula,pAc:pAc,pDosyaSec:pDosyaSec,pTumSec:pTumSec,pUygula:pUygula,pSatirSec:pSatirSec,pSatirDegis:pSatirDegis,pSatirAdet:pSatirAdet});
if(CONFIG.apiKey.indexOf('BURAYA')===0)$('yuk').innerHTML='<b>Kurulum eksik</b><br><br>firebase-config.js dosyasını Firebase bilgilerinizle doldurun.';
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js?v=9');

var IMP=[],RAW=[],EDITID=null,tt=null;
var AL={kod:['kod','stokkodu','malzemekodu'],ad:['malzemeadi','malzeme','ad','urunadi','urun'],unite:['unite','grup','kategori','bolum'],aciklama:['aciklama','tanim','detay','ozellik','aciklamasi'],birim:['birim'],raf:['rafyeri','raf','konum'],miktar:['mevcutstok','stok','mevcut','miktar','baslangicstogu','adet'],min:['minimumstok','minimum','minstok','min','kritikstok']};
function num(x){return Number(String(x==null?'':x).replace(',','.'))||0;}
function hn(s){return norm(String(s)).replace(/[^a-z0-9]/g,'');}
function toast(t){var e=$('toast');e.textContent=t;e.classList.add('on');clearTimeout(tt);tt=setTimeout(function(){e.classList.remove('on');},3800);}
var SVG_EDIT='<svg viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/></svg>';
function xAc(){$('xPanel').classList.toggle('hid');}
function malListe(){
  if(!ME||ME.rol!=='admin')return;
  var q=norm($('mAra').value),h='';
  STOK.forEach(function(m){
    if(q&&norm(m.ad+' '+m.kod+' '+m.unite).indexOf(q)<0)return;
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

var P_ROWS=[],P_HASH='',P_HASH_KEY='gites_toplu_dusum_hash_v1',PDFJS_PROM=null,PDFJS_WORKER_BLOB=null;
var PDFJS_URL='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
var PDFJS_WORKER_URL='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
var P_AD_BASLIK=['cinsi','malzeme','malzemeadi','urun','urunadi','parca','parcaadi','aciklama','tanim','kalem'];
var P_ADET_BASLIK=['adet','miktar','qty','sayi'];
var P_KOD_BASLIK=['kod','stokkodu','parcakodu','malzemekodu','sku'];
var P_ATLA=['toplam','ara toplam','genel toplam','kdv','iskonto','iban','yalniz','odeme','teslim'];
var P_KRITIK=[['sol','sag'],['ust','alt'],['on','arka'],['giris','cikis'],['oring','mil'],['sicak','soguk'],['buyuk','kucuk']];
var P_BIRIM_KEL=['takim','adet','adt','set','paket','kutu','metre','mt','kg'];
var P_DUR_KEL=['ve','ile','icin','tip','tipi','no'];

function pAc(){var p=$('pPanel');if(p)p.classList.toggle('hid');}
function pNorm(s){
  return norm(s).replace(/[()\[\]{},;:/\\\-–—._+'’]+/g,' ').replace(/\s+/g,' ').trim();
}
function pSayi(val){
  if(typeof val==='number'&&isFinite(val))return val>0?Math.round(val*1000)/1000:null;
  var m=String(val==null?'':val).trim().match(/\d+(?:[.,]\d+)?/);
  if(!m)return null;
  var numS=m[0];
  if(numS.indexOf(',')>=0&&numS.indexOf('.')>=0){
    numS=numS.lastIndexOf(',')>numS.lastIndexOf('.')?numS.replace(/\./g,'').replace(',','.'):numS.replace(/,/g,'');
  }else if(numS.indexOf('.')>=0){
    var ps=numS.split('.');
    if(ps.length===2&&ps[1].length===3&&ps[0]!=='0')numS=numS.replace(/\./g,'');
  }else if(numS.indexOf(',')>=0){
    numS=numS.replace(',','.');
  }
  var n=Number(numS);
  return (isFinite(n)&&n>0)?Math.round(n*1000)/1000:null;
}
function pBirimIpucu(txt){
  var m=String(txt||'').match(/\(([^)]+)\)/);
  if(!m)return '';
  var ws=pNorm(m[1]).split(' ');
  for(var i=0;i<ws.length;i++)if(P_BIRIM_KEL.indexOf(ws[i])>=0)return m[1].trim();
  return '';
}
function pToken(txt){
  return pNorm(txt).split(' ').filter(function(t){
    return t.length>=2&&P_DUR_KEL.indexOf(t)<0&&P_BIRIM_KEL.indexOf(t)<0;
  });
}
function pCakisma(t1,t2){
  var s1={},s2={};
  t1.forEach(function(t){s1[t]=1;});
  t2.forEach(function(t){s2[t]=1;});
  for(var i=0;i<P_KRITIK.length;i++){
    var a=P_KRITIK[i][0],b=P_KRITIK[i][1];
    if((s1[a]&&s2[b]&&!s1[b])||(s1[b]&&s2[a]&&!s1[a]))return a+'/'+b+' yön veya tip çakışması';
    if((a==='sol'||b==='sag')&&((!!s1[a])!==(!!s2[a])||(!!s1[b])!==(!!s2[b])))return 'Sol/Sağ ayrımı net değil';
  }
  return '';
}
async function pHash(file){
  try{
    if(window.crypto&&crypto.subtle){
      var dig=await crypto.subtle.digest('SHA-256',await file.arrayBuffer());
      return Array.from(new Uint8Array(dig)).map(function(b){return ('0'+b.toString(16)).slice(-2);}).join('');
    }
  }catch(e){}
  return file.name+':'+file.size+':'+file.lastModified;
}
function pHashGet(){
  try{var a=JSON.parse(localStorage.getItem(P_HASH_KEY)||'[]');return Array.isArray(a)?a:[];}catch(e){return [];}
}
function pHashSave(h){
  if(!h)return;
  try{var a=pHashGet();if(a.indexOf(h)<0){a.push(h);localStorage.setItem(P_HASH_KEY,JSON.stringify(a.slice(-50)));}}catch(e){}
}
function pBaslikBul(hucreler){
  var adIdx=-1,adetIdx=-1,kodIdx=-1;
  function hasKey(t,tk,arr){return arr.some(function(k){return t===k||tk===k||(' '+t+' ').indexOf(' '+k+' ')>=0;});}
  hucreler.forEach(function(raw,idx){
    var t=pNorm(raw);
    if(!t)return;
    var tk=t.replace(/\s+/g,'');
    if(kodIdx<0&&hasKey(t,tk,P_KOD_BASLIK))kodIdx=idx;
    else if(adIdx<0&&hasKey(t,tk,P_AD_BASLIK))adIdx=idx;
    else if(adetIdx<0&&hasKey(t,tk,P_ADET_BASLIK))adetIdx=idx;
  });
  return (adIdx>=0&&adetIdx>=0)?{adIdx:adIdx,adetIdx:adetIdx,kodIdx:kodIdx}:null;
}
function pAtla(ad){
  var n=pNorm(ad);
  if(n.length<2)return true;
  return P_ATLA.some(function(k){return n===k||n.indexOf(k+' ')===0;});
}
function pGridAyristir(grid){
  var hdr=-1,cols=null;
  for(var i=0;i<Math.min(grid.length,30);i++){
    var f=pBaslikBul(grid[i].map(function(c){return String(c==null?'':c);}));
    if(f){hdr=i;cols=f;break;}
  }
  if(!cols)throw new Error('Excel başlık satırı algılanamadı. "Cinsi / Malzeme Adı" ve "Adet / Miktar" sütunları olmalı.');
  var out=[];
  for(var r=hdr+1;r<grid.length;r++){
    var row=grid[r];
    var ad=String(row[cols.adIdx]==null?'':row[cols.adIdx]).trim();
    var kod=cols.kodIdx>=0?String(row[cols.kodIdx]==null?'':row[cols.kodIdx]).trim():'';
    var adet=pSayi(row[cols.adetIdx]);
    if(pAtla(ad)||adet===null)continue;
    out.push({kod:kod,ad:ad,adet:adet});
  }
  if(!out.length)throw new Error('Excel dosyasında geçerli ürün ve adet satırı bulunamadı.');
  return out;
}
async function pExcelOku(file){
  await sheetjs();
  var wb=XLSX.read(await file.arrayBuffer(),{type:'array'});
  var rows=null;
  for(var i=0;i<wb.SheetNames.length;i++){
    var ws=wb.Sheets[wb.SheetNames[i]];
    var g=XLSX.utils.sheet_to_json(ws,{header:1,defval:''});
    if(g.some(function(r){return r.some(function(c){return String(c==null?'':c).trim();});})){rows=g;break;}
  }
  if(!rows)throw new Error('Excel dosyasında okunabilir sayfa bulunamadı.');
  return pGridAyristir(rows);
}
function pdfjs(){
  if(window.pdfjsLib)return Promise.resolve(window.pdfjsLib);
  if(PDFJS_PROM)return PDFJS_PROM;
  PDFJS_PROM=new Promise(function(res,rej){
    var s=document.createElement('script');
    s.src=PDFJS_URL;
    s.onload=async function(){
      var lib=window.pdfjsLib||window['pdfjs-dist/build/pdf'];
      if(!lib){PDFJS_PROM=null;return rej(new Error('PDF okuyucu başlatılamadı.'));}
      try{
        if(!PDFJS_WORKER_BLOB){
          var wr=await fetch(PDFJS_WORKER_URL);
          if(wr.ok){
            var code=await wr.text();
            PDFJS_WORKER_BLOB=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
          }
        }
        lib.GlobalWorkerOptions.workerSrc=PDFJS_WORKER_BLOB||PDFJS_WORKER_URL;
      }catch(e){
        lib.GlobalWorkerOptions.workerSrc=PDFJS_WORKER_URL;
      }
      res(lib);
    };
    s.onerror=function(){PDFJS_PROM=null;rej(new Error('PDF okuyucu yüklenemedi. İnternet bağlantısını kontrol edin.'));};
    document.head.appendChild(s);
  });
  return PDFJS_PROM;
}
function pPdfSatirAyristir(rows){
  var hdr=-1,cols=null,anc=null;
  for(var i=0;i<rows.length;i++){
    var f=pBaslikBul(rows[i].map(function(c){return c.text;}));
    if(f){
      hdr=i;cols=f;
      anc={ad:rows[i][f.adIdx],adet:rows[i][f.adetIdx],kod:f.kodIdx>=0?rows[i][f.kodIdx]:null};
      break;
    }
  }
  if(!cols)throw new Error('PDF içinde "Cinsi / Malzeme" ve "Adet / Miktar" tablo başlığı bulunamadı.');
  var out=[];
  for(var r=hdr+1;r<rows.length;r++){
    var row=rows[r];
    if(!row.length)continue;
    var adetHucre=null;
    for(var j=row.length-1;j>=0;j--){
      if(Math.abs(row[j].cx-anc.adet.cx)<=65&&pSayi(row[j].text)!==null){adetHucre=row[j];break;}
    }
    if(!adetHucre)continue;
    var kodHucre=anc.kod?row.filter(function(c){return c!==adetHucre&&Math.abs(c.x-anc.kod.x)<=45;})[0]||null:null;
    var adParc=row.filter(function(c){
      if(c===adetHucre||c===kodHucre)return false;
      if(/^\d{1,3}\.?$/.test(c.text.trim())&&c.x<anc.ad.x-15)return false;
      return c.x>=anc.ad.x-65&&c.xEnd<=adetHucre.x+16;
    });
    var ad=adParc.map(function(c){return c.text;}).join(' ').trim();
    var kod=kodHucre?kodHucre.text.trim():'';
    var adet=pSayi(adetHucre.text);
    if(pAtla(ad)||adet===null)continue;
    out.push({kod:kod,ad:ad,adet:adet});
  }
  if(!out.length)throw new Error('PDF tablosundan geçerli ürün/adet satırı çıkarılamadı.');
  return out;
}
async function pPdfOku(file){
  var lib=await pdfjs();
  var buf=await file.arrayBuffer();
  var docPdf=await lib.getDocument({data:new Uint8Array(buf)}).promise;
  var toplamKarakter=0,tumSatirlar=[];
  for(var p=1;p<=docPdf.numPages;p++){
    var page=await docPdf.getPage(p);
    var content=await page.getTextContent();
    var parcalar=content.items.filter(function(it){return it.str&&it.str.trim();}).map(function(it){
      var x=it.transform[4],y=it.transform[5],h=Math.abs(it.transform[3])||Math.abs(it.transform[0])||10,w=it.width||0;
      var s=it.str.trim();toplamKarakter+=s.length;
      return {str:s,x:x,y:y,h:h,xEnd:x+w};
    }).sort(function(a,b){return (b.y-a.y)||(a.x-b.x);});
    var satirlar=[];
    parcalar.forEach(function(pr){
      var hedef=null;
      for(var i=0;i<satirlar.length;i++){
        if(Math.abs(satirlar[i].y-pr.y)<=Math.max(3.5,pr.h*0.45)){hedef=satirlar[i];break;}
      }
      if(!hedef){hedef={y:pr.y,items:[]};satirlar.push(hedef);}
      hedef.items.push(pr);
    });
    satirlar.forEach(function(sr){
      sr.items.sort(function(a,b){return a.x-b.x;});
      var hucreler=[];
      sr.items.forEach(function(it){
        var prev=hucreler[hucreler.length-1];
        var gap=prev?(it.x-prev.xEnd):99999;
        var esik=prev?Math.max(8,prev.h*0.85):0;
        if(prev&&gap<=esik){prev.text+=' '+it.str;prev.xEnd=Math.max(prev.xEnd,it.xEnd);}
        else hucreler.push({text:it.str,x:it.x,xEnd:it.xEnd,h:it.h});
      });
      tumSatirlar.push(hucreler.map(function(c){return {text:c.text,x:c.x,xEnd:c.xEnd,h:c.h,cx:(c.x+c.xEnd)/2};}));
    });
  }
  if(toplamKarakter<15){
    throw new Error('Bu PDF metin katmanı içermiyor (taranmış görsel olabilir). Lütfen Excel veya metin tabanlı PDF yükleyin.');
  }
  return pPdfSatirAyristir(tumSatirlar);
}
function pBulById(id){
  for(var i=0;i<STOK.length;i++)if(String(STOK[i].id)===String(id))return STOK[i];
  return null;
}
function pEslestir(satir){
  var qKod=pNorm(satir.kod);
  var unitHint=pBirimIpucu(satir.ad);
  var qToks=pToken(satir.ad),qSet={};
  qToks.forEach(function(t){qSet[t]=1;});
  var qLen=Object.keys(qSet).length;
  function kontrol(item,score,neden){
    var mevcut=Number(item.mevcut||0);
    if(satir.adet>mevcut)return {status:'bad',secilenId:item.id,score:score,neden:'Yetersiz stok (mevcut: '+mevcut+' '+item.birim+')'};
    if(unitHint&&item.birim&&pNorm(unitHint)!==pNorm(item.birim))return {status:'warn',secilenId:item.id,score:score,neden:'Birim farkı: listede "'+unitHint+'", depoda "'+item.birim+'"'};
    return {status:null,secilenId:item.id,score:score,neden:neden};
  }
  if(qKod){
    var exKod=STOK.filter(function(it){return pNorm(it.kod)===qKod;});
    if(exKod.length===1){
      var kk=kontrol(exKod[0],1,'Stok kodu birebir eşleşti');
      return Object.assign({},kk,{status:kk.status||'ok'});
    }
  }
  var puanli=[];
  STOK.forEach(function(it){
    var sToks=pToken(it.ad),sSet={};
    sToks.forEach(function(t){sSet[t]=1;});
    var sKeys=Object.keys(sSet);
    if(!qLen||!sKeys.length)return;
    var ortak=0,unionSet={};
    Object.keys(qSet).forEach(function(k){unionSet[k]=1;if(sSet[k])ortak++;});
    if(!ortak)return;
    sKeys.forEach(function(k){unionSet[k]=1;});
    var score=0.65*(ortak/Object.keys(unionSet).length)+0.35*(ortak/qLen);
    if(pNorm(satir.ad)===pNorm(it.ad))score=1;
    puanli.push({it:it,score:score,cakisma:pCakisma(qToks,sToks)});
  });
  puanli.sort(function(a,b){return (b.score-a.score)||((a.cakisma?1:0)-(b.cakisma?1:0));});
  if(!puanli.length)return {status:'bad',secilenId:'',score:0,neden:'Depoda eşleşen parça bulunamadı'};
  var top=puanli[0],ikinci=puanli[1]?puanli[1].score:0;
  var kn=kontrol(top.it,top.score,top.cakisma||'Net eşleşme');
  if(top.cakisma)return {status:'warn',secilenId:top.it.id,score:top.score,neden:top.cakisma};
  if(kn.status)return kn;
  if(top.score>=0.85&&(top.score-ikinci)>=0.15)return Object.assign({},kn,{status:'ok'});
  if(top.score>=0.50)return Object.assign({},kn,{status:'warn',neden:'Benzer kayıtlar var, kontrol edin'});
  return {status:'bad',secilenId:'',score:top.score,neden:'Zayıf eşleşme'};
}
function pGuncelleBtn(){
  var n=P_ROWS.filter(function(s){return s.sec&&s.secilenId&&s.adet>0;}).length;
  var b=$('pBtn');
  if(b){b.textContent='Seçilenleri stoktan düş ('+n+')';b.disabled=!n;}
}
function pOzetYenile(){
  var sy={ok:0,warn:0,bad:0};
  P_ROWS.forEach(function(s){sy[s.status]++;});
  $('pOzet').innerHTML='<span class="chip"><b>'+sy.ok+'</b> net eşleşti</span><span class="chip"><b>'+sy.warn+'</b> kontrol gerekli</span><span class="chip"><b>'+sy.bad+'</b> sorunlu / eşleşmedi</span>';
  pGuncelleBtn();
}
function pCiz(){
  var etiketMap={ok:'NET',warn:'KONTROL',bad:'SORUN'};
  $('pListe').innerHTML=P_ROWS.map(function(s,i){
    var m=s.secilenId?pBulById(s.secilenId):null;
    var kalan=m?Math.round((Number(m.mevcut||0)-Number(s.adet||0))*1000)/1000:null;
    var opts='<option value="">— Stok kalemi seçin —</option>'+STOK.map(function(it){
      var sel=String(it.id)===String(s.secilenId)?' selected':'';
      return '<option value="'+esc(it.id)+'"'+sel+'>'+esc(it.kod?it.kod+' · ':'')+esc(it.ad)+' (Stok: '+it.mevcut+')</option>';
    }).join('');
    return '<div class="p-row '+s.status+'" id="prow-'+i+'">'+
      '<div class="p-top">'+
        '<label class="p-chk-wrap"><input type="checkbox"'+(s.sec?' checked':'')+(!s.secilenId?' disabled':'')+' onchange="pSatirSec('+i+',this.checked)">'+
        '<span>'+(i+1)+'. '+esc(s.ad)+(s.kod?' <small>('+esc(s.kod)+')</small>':'')+'<span class="p-badge '+s.status+'">'+etiketMap[s.status]+'</span></span></label>'+
        '<span class="p-kalan" id="pkalan-'+i+'">'+(kalan!==null?'Kalan: <b>'+kalan+'</b>':'')+'</span>'+
      '</div>'+
      '<div class="p-meta" id="pneden-'+i+'">'+esc(s.neden)+'</div>'+
      '<div class="p-ctrl">'+
        '<select onchange="pSatirDegis('+i+',this.value)">'+opts+'</select>'+
        '<input type="number" inputmode="decimal" min="0" step="any" value="'+esc(s.adet)+'" aria-label="Düşülecek adet" oninput="pSatirAdet('+i+',this.value)">'+
      '</div></div>';
  }).join('');
  pOzetYenile();
  $('pOn').classList.remove('hid');
}
function pSatirSec(i,v){
  var s=P_ROWS[i];if(!s)return;
  s.sec=!!(v&&s.secilenId);
  pGuncelleBtn();
}
function pSatirDegis(i,id){
  var s=P_ROWS[i];if(!s)return;
  s.secilenId=id;
  var m=id?pBulById(id):null;
  if(!m){s.status='bad';s.sec=false;s.neden='Stok kalemi seçilmedi';}
  else if(s.adet>Number(m.mevcut||0)){s.status='bad';s.sec=false;s.neden='Yetersiz stok (mevcut: '+m.mevcut+' '+m.birim+')';}
  else if(s.adet<=0){s.status='warn';s.sec=false;s.neden='Düşülecek miktar 0 olamaz';}
  else{s.status='ok';s.sec=true;s.neden='Seçim onaylandı';}
  pCiz();
}
function pSatirAdet(i,val){
  var s=P_ROWS[i];if(!s)return;
  var n=parseFloat(String(val).replace(',','.'));
  s.adet=(isFinite(n)&&n>=0)?Math.round(n*1000)/1000:0;
  var m=s.secilenId?pBulById(s.secilenId):null;
  var kl=$('pkalan-'+i);
  if(m&&kl){
    var kalan=Math.round((Number(m.mevcut||0)-s.adet)*1000)/1000;
    kl.innerHTML='Kalan: <b>'+kalan+'</b>';
    var rowEl=$('prow-'+i),ndEl=$('pneden-'+i);
    if(s.adet>Number(m.mevcut||0)){
      s.status='bad';s.sec=false;s.neden='Yetersiz stok (mevcut: '+m.mevcut+' '+m.birim+')';
    }else if(s.adet<=0){
      s.status='warn';s.sec=false;s.neden='Düşülecek miktar 0 olamaz';
    }else{
      s.status='ok';s.neden='Miktar güncellendi';
    }
    if(rowEl){rowEl.className='p-row '+s.status;var cb=rowEl.querySelector('input[type="checkbox"]');if(cb){cb.checked=s.sec;cb.disabled=!s.secilenId;}}
    if(ndEl)ndEl.textContent=s.neden;if(rowEl){var bg=rowEl.querySelector('.p-badge');if(bg){bg.className='p-badge '+s.status;bg.textContent=s.status==='ok'?'NET':(s.status==='warn'?'KONTROL':'SORUN');}}
  }
  pOzetYenile();
}
function pTumSec(v){
  P_ROWS.forEach(function(s){
    if(!s.secilenId)return;
    var m=pBulById(s.secilenId);
    s.sec=!!(v&&m&&s.adet>0&&s.adet<=Number(m.mevcut||0));
  });
  pCiz();
}
async function pDosyaSec(inp){
  var f=inp.files&&inp.files[0];if(!f)return;
  $('pAd').textContent=f.name;
  $('pOn').classList.add('hid');
  $('pMsg').className='msg';$('pMsg').textContent='Dosya okunuyor...';
  try{
    if(!STOK.length)throw new Error('Stok listesi henüz yüklenmedi.');
    P_HASH=await pHash(f);
    var cift=pHashGet().indexOf(P_HASH)>=0;
    var ext=f.name.toLowerCase().split('.').pop();
    var okunan=ext==='pdf'?await pPdfOku(f):await pExcelOku(f);
    P_ROWS=okunan.map(function(r){
      var es=pEslestir(r);
      return Object.assign({},r,es,{sec:es.status==='ok'});
    });
    $('pTum').checked=false;
    pCiz();
    if(cift)mesaj('pMsg','Uyarı: Bu dosya daha önce işlenmiş görünüyor! Çift düşüm yapmamak için dikkatlice kontrol edin.',false);
    else mesaj('pMsg',okunan.length+' satır okundu. Eşleşmeleri kontrol edip "Seçilenleri stoktan düş" butonuna basın.',true);
  }catch(e){
    mesaj('pMsg',e.message||'Dosya okunurken hata oluştu.',false);
  }
  inp.value='';
}
function pUygula(){
  var sec=P_ROWS.filter(function(s){return s.sec&&s.secilenId&&s.adet>0;});
  if(!sec.length)return mesaj('pMsg','Düşülecek seçili satır yok.',false);
  var toplam={};
  for(var i=0;i<sec.length;i++){
    var r=sec[i];
    toplam[r.secilenId]=Math.round(((toplam[r.secilenId]||0)+r.adet)*1000)/1000;
  }
  var ids=Object.keys(toplam);
  for(var j=0;j<ids.length;j++){
    var mm=pBulById(ids[j]);
    if(!mm||toplam[ids[j]]>Number(mm.mevcut||0)){
      return mesaj('pMsg','Yetersiz stok: '+(mm?mm.ad:'seçili parça')+' (toplam düşüm: '+toplam[ids[j]]+', mevcut: '+(mm?mm.mevcut:0)+').',false);
    }
  }
  sor('Toplu stok çıkışı',sec.length+' kalem stoktan ÇIKIŞ olarak düşülecek. Onaylıyor musunuz?','Stoktan düş',function(){pGercekDus(sec,ids,toplam);});
}
async function pGercekDus(sec,ids,toplam){
  var btn=$('pBtn');if(btn){btn.disabled=true;btn.textContent='Düşülüyor...';}
  var dosyaEtiket=$('pAd').textContent||'.xlsx/.pdf';
  var aciklama=($('pNot').value||'').trim()||('Toplu liste çıkışı ('+dosyaEtiket+')');
  try{
    var uyarilar=[];
    await runTransaction(db,async function(t){
      var snaps={};
      for(var i=0;i<ids.length;i++){
        var ref=doc(db,'items',ids[i]);
        var sp=await t.get(ref);
        if(!sp.exists())throw new Error('Seçilen malzemelerden biri silinmiş.');
        snaps[ids[i]]={ref:ref,data:sp.data(),kalan:sp.data().miktar};
      }
      for(var k=0;k<ids.length;k++){
        var obj=snaps[ids[k]];
        var yeniToplam=Math.round((obj.data.miktar-toplam[ids[k]])*1000)/1000;
        if(yeniToplam<0)throw new Error('Stok yetersiz: '+obj.data.ad+' (mevcut: '+obj.data.miktar+' '+obj.data.birim+').');
      }
      for(var m=0;m<sec.length;m++){
        var line=sec[m],it=snaps[line.secilenId];
        it.kalan=Math.round((it.kalan-line.adet)*1000)/1000;
        t.set(doc(collection(db,'moves')),{
          zaman:serverTimestamp(),kim:ME.ad,itemId:line.secilenId,ad:it.data.ad,
          islem:'Çıkış',miktar:line.adet,sonra:it.kalan,aciklama:aciklama
        });
      }
      for(var u=0;u<ids.length;u++){
        var info=snaps[ids[u]];
        var dusuk=info.kalan<=info.data.min;
        t.update(info.ref,{miktar:info.kalan,uyari:dusuk});
        if(dusuk&&!info.data.uyari)uyarilar.push('• '+info.data.ad+': '+info.kalan+' '+info.data.birim+' kaldı (minimum '+info.data.min+')');
      }
    });
    pHashSave(P_HASH);
    toast(sec.length+' kalem stoktan düşüldü.');
    mesaj('pMsg',sec.length+' kalem stoktan başarıyla düşüldü.',true);
    P_ROWS=[];P_HASH='';
    $('pOn').classList.add('hid');
    $('pAd').textContent='.xlsx, .xls, .csv veya .pdf';
    $('pNot').value='';
    if(uyarilar.length)wa('GİTES DEPO STOK UYARISI\n'+uyarilar.join('\n'));
  }catch(e){
    mesaj('pMsg',e.message||'Toplu düşüm kaydedilemedi. İnternet bağlantısını kontrol edin.',false);
    pGuncelleBtn();
  }
}
