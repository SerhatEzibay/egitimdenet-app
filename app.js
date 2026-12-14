'use strict';
const $ = document.getElementById('uyg');
const perde = document.getElementById('perde');
let TOKEN = localStorage.getItem('ed_token') || '';
let kurulumOlayi = null;

const DURUM_AD = { tani: 'Tanı bekliyor', ders: 'Ders', kapi: 'Kapıda', ustalasti: 'Ustalaştı' };
const HATA_AD = { kavram: 'Kavram eksiği', islem: 'İşlem hatası', okuma: 'Soruyu okuma hatası', strateji: 'Yol seçme hatası' };
const HARF = ['A', 'B', 'C', 'D'];

async function api(fn, args) {
  try { return await rpc(fn, Object.assign({ p_token: TOKEN }, args || {})); }
  catch (e) {
    if (String(e.message).includes('OTURUM_YOK')) { cikisYap(true); throw e; }
    throw e;
  }
}
function cikisYap(sessiz) {
  if (!sessiz && TOKEN) rpc('cikis', { p_token: TOKEN }).catch(() => {});
  TOKEN = ''; localStorage.removeItem('ed_token'); Odak.bitir(); girisEkrani();
}
function hataGoster(e) {
  const cevrimdisi = !navigator.onLine;
  $.innerHTML = `<div class="kart"><h1>Bir sorun oldu</h1><p>${cevrimdisi ? 'İnternet bağlantısı yok. Bağlanınca kaldığın yerden devam edersin; verdiğin cevaplar kayıtlı.' : 'İşlem tamamlanamadı. Tekrar dene.'}</p><button class="ana" id="yeniden">Ana ekrana dön</button></div>`;
  document.getElementById('yeniden').onclick = () => anaEkran();
  console.error(e);
}

/* ---------- Odak modu ---------- */
const Odak = {
  aktif: false, gizlendi: 0, toplamUzak: 0, kilit: null,
  basla() {
    this.aktif = true; this.toplamUzak = 0;
    const el = document.documentElement;
    if (el.requestFullscreen && !document.fullscreenElement) el.requestFullscreen().catch(() => {});
    if (navigator.wakeLock) navigator.wakeLock.request('screen').then(k => { this.kilit = k; }).catch(() => {});
  },
  bitir() {
    this.aktif = false; this.gizlendi = 0;
    if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
    if (this.kilit) { this.kilit.release().catch(() => {}); this.kilit = null; }
  }
};
function odakAyril() {
  if (!Odak.aktif || Odak.gizlendi) return;
  Odak.gizlendi = Date.now(); document.querySelectorAll('video').forEach(v => v.pause());
}
function odakDon() {
  if (!Odak.aktif || !Odak.gizlendi || document.hidden) return;
  const ms = Date.now() - Odak.gizlendi; Odak.gizlendi = 0;
  if (ms < 2000) return;
  Odak.toplamUzak += ms;
  api('odak_kaydet', { p_ms: ms }).catch(() => {});
  const sn = Math.round(ms / 1000);
  const sure = sn >= 60 ? Math.floor(sn / 60) + ' dk ' + (sn % 60) + ' sn' : sn + ' sn';
  perde.innerHTML = `<div class="perde" role="dialog" aria-modal="true"><div class="kart"><h1>Çalışmadan ayrıldın</h1><p>${sure} boyunca uygulama açık değildi. Bu süre haftalık veli raporunda görünür.</p><p class="soluk">Bildirimleri kapatıp devam edersen daha hızlı bitirirsin.</p><button class="ana" id="devamEt">Kaldığım yerden devam et</button></div></div>`;
  document.getElementById('devamEt').onclick = () => {
    perde.innerHTML = '';
    const el = document.documentElement;
    if (Odak.aktif && el.requestFullscreen && !document.fullscreenElement) el.requestFullscreen().catch(() => {});
    if (navigator.wakeLock && Odak.aktif) navigator.wakeLock.request('screen').then(k => { Odak.kilit = k; }).catch(() => {});
  };
}
// Telefonda uygulama arka plana geçince, bilgisayarda başka pencereye ya da programa geçilince (Alt+Tab) sayılır.
document.addEventListener('visibilitychange', () => { document.hidden ? odakAyril() : odakDon(); });
window.addEventListener('blur', odakAyril);
window.addEventListener('focus', odakDon);

/* ---------- Giriş ---------- */
function girisEkrani(mesaj) {
  $.innerHTML = `
    <div class="ust"><span class="marka">eğitimde<b>net</b></span></div>
    <h1>Hoş geldin</h1>
    <p class="soluk">Sana verilen giriş kodunu ve 4 haneli PIN'i yaz.</p>
    <form id="gf" class="kart" autocomplete="off">
      <label for="kod">Giriş kodu</label>
      <input id="kod" inputmode="text" autocapitalize="characters" maxlength="6" required placeholder="6 karakter">
      <label for="pin">PIN</label>
      <input id="pin" inputmode="numeric" pattern="[0-9]*" maxlength="4" required placeholder="4 hane" type="password">
      <p class="hata-yazi" id="gh" role="alert">${esc(mesaj || '')}</p>
      <button class="ana" id="gb">Giriş yap</button>
    </form>
    <p class="soluk">Kodun yoksa velinden iste. Veli raporu için ayrı bir bağlantı gönderilir.</p>`;
  document.getElementById('gf').onsubmit = async ev => {
    ev.preventDefault();
    const b = document.getElementById('gb'); b.disabled = true;
    try {
      const r = await rpc('giris', { p_kod: document.getElementById('kod').value, p_pin: document.getElementById('pin').value });
      if (!r.ok) { document.getElementById('gh').textContent = r.hata; b.disabled = false; return; }
      TOKEN = r.token; localStorage.setItem('ed_token', TOKEN); anaEkran();
    } catch (e) { document.getElementById('gh').textContent = 'Bağlantı kurulamadı. İnternetini kontrol et.'; b.disabled = false; }
  };
}

/* ---------- Ana ekran ---------- */
async function anaEkran() {
  Odak.bitir();
  $.innerHTML = '<p class="soluk">Yükleniyor…</p>';
  let d; try { d = await api('ana_ekran'); } catch (e) { if (TOKEN) hataGoster(e); return; }
  const a = d.aktif; let gorev = '';
  if (d.tekrar_bekleyen > 0) {
    gorev = `<div class="kart gorev"><span class="etiket yolda">Önce bu</span><h2>Tekrar zamanı</h2><p>${d.tekrar_bekleyen} konudan kısa tekrar soruları seni bekliyor. Unutmamak için en etkili adım bu.</p><button class="ana" data-is="tekrar">Tekrara başla</button></div>`;
  }
  if (a) {
    const m = {
      tani: ['Konu tanısı', '5 kısa soru. Amaç not vermek değil, bu konuya hazır olup olmadığını görmek.', 'Tanıya başla'],
      ders: [a.kapi_deneme > 0 ? 'Dersi yeniden çalış' : 'Dersi çalış', a.kapi_deneme > 0 ? 'Kapıda takıldığın yerleri örneklerle bir daha gör, sonra yeniden dene.' : 'Çözümlü örnek, sonra birlikte, sonra tek başına. Yaklaşık 8 dakika.', 'Derse başla'],
      kapi: ['Konu kapısı', '10 soru. 8 doğru ile konu ustalaşmış sayılır ve tekrar takvimine girer.', 'Kapıya başla']
    }[a.durum];
    gorev += `<div class="kart ${d.tekrar_bekleyen > 0 ? '' : 'gorev'}"><span class="etiket">${esc(a.baslik)}</span><h2>${m[0]}</h2><p>${m[1]}</p>${a.yardim ? '<p class="soluk">Bu konuda iki kez takıldın. Bu çok olağan; velinin raporunda bir öğretmenden destek önerisi görünecek.</p>' : ''}<button class="${d.tekrar_bekleyen > 0 ? '' : 'ana'}" style="width:100%" data-is="${a.durum}" data-konu="${a.konu_id}">${m[2]}</button></div>`;
  }
  if (!gorev) gorev = `<div class="kart"><h2>Bugünlük tamam</h2><p>Hazır konuların hepsini ustalaştın ve bekleyen tekrarın yok. Sıradaki tekrar günü gelince burada görünecek.</p></div>`;
  const usta = d.konular.filter(k => k.durum === 'ustalasti').length;
  const kurulu = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const kurulum = kurulu ? '' : `<div class="kart"><h2 style="margin-top:0">Telefona kur</h2>${ios ? '<p class="soluk">Safari\'de alttaki Paylaş simgesine, sonra "Ana Ekrana Ekle"ye dokun. Mağaza gerekmez.</p>' : '<p class="soluk">Mağaza gerekmez. Ana ekrana ekleyince uygulama gibi tam ekran açılır.</p><button id="kur" style="width:100%">Ana ekrana ekle</button>'}</div>`;
  $.innerHTML = `
    <div class="ust"><span class="marka">eğitimde<b>net</b></span><button class="duz" id="cikis">Çıkış</button></div>
    <h1>Merhaba ${esc(d.ad)}</h1>
    <div class="sayilar">
      <div class="sayi"><b>${d.seri}</b><span>gün üst üste</span></div>
      <div class="sayi"><b>${d.bugun_soru}</b><span>bugün soru</span></div>
      <div class="sayi"><b>${usta}/${d.konular.length}</b><span>konu ustalaştı</span></div>
    </div>
    ${gorev}
    <h2>Konu haritan</h2>
    <div class="harita">${d.konular.map(k => `<div class="konu ${k.hazir ? '' : 'kapali'}"><span>${esc(k.baslik)}</span><span class="etiket ${k.durum === 'ustalasti' ? 'usta' : k.durum ? 'yolda' : ''}">${k.hazir ? (k.durum ? DURUM_AD[k.durum] : 'Sırada') : 'Hazırlanıyor'}</span></div>`).join('')}</div>
    ${kurulum}
    <p class="soluk" style="margin-top:18px">Çalışırken ekran tam ekrana geçer. Uygulamadan ayrıldığın süre kaydedilir ve velinle paylaşılır.</p>`;
  document.getElementById('cikis').onclick = () => cikisYap();
  const kb = document.getElementById('kur');
  if (kb) kb.onclick = async () => { if (kurulumOlayi) { kurulumOlayi.prompt(); kurulumOlayi = null; } else alert('Tarayıcı menüsünden "Ana ekrana ekle" ya da "Uygulamayı yükle" seçeneğine dokun.'); };
  $.querySelectorAll('[data-is]').forEach(b => b.onclick = () => {
    const is = b.dataset.is, konu = b.dataset.konu ? +b.dataset.konu : null;
    Odak.basla();
    if (is === 'ders') dersEkrani(konu); else turEkrani(is, konu);
  });
}
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); kurulumOlayi = e; });

/* ---------- Ders ---------- */
async function dersEkrani(konu) {
  $.innerHTML = '<p class="soluk">Yükleniyor…</p>';
  let d; try { d = await api('ders_getir', { p_konu: konu }); } catch (e) { hataGoster(e); return; }
  let i = 0;
  const ad = { ornek: 'Çözümlü örnek', eksik: 'Birlikte', bagimsiz: 'Tek başına' };
  const norm = s => String(s).replace(/[\s.]/g, '').replace(',', '.').toLowerCase();
  function ciz() {
    const a = d.adimlar[i], sorulu = a.cevap != null; let deneme = 0;
    $.innerHTML = `
      <div class="ust"><span class="etiket">${esc(d.baslik)}</span><span class="soluk">${i + 1} / ${d.adimlar.length}</span></div>
      <div class="ilerleme"><i style="width:${(i / d.adimlar.length) * 100}%"></i></div>
      ${i === 0 && d.video_url ? `<video src="${esc(d.video_url)}" controls playsinline controlslist="nodownload" style="width:100%;border-radius:12px"></video>` : ''}
      <div class="kart"><span class="etiket ${a.tip === 'ornek' ? '' : 'yolda'}">${ad[a.tip]}</span><h2>${esc(a.baslik)}</h2><div class="metin">${esc(a.metin)}</div>
      ${sorulu ? `<label for="dc">Cevabın</label><input id="dc" inputmode="decimal" autocomplete="off"><p id="db" class="hata-yazi" role="status"></p>` : ''}</div>
      <button class="ana" id="ileri">${sorulu ? 'Kontrol et' : (i === d.adimlar.length - 1 ? 'Dersi bitir' : 'Anladım, devam')}</button>`;
    window.scrollTo(0, 0);
    const b = document.getElementById('ileri'); let gecildi = !sorulu;
    b.onclick = async () => {
      if (!gecildi) {
        const g = document.getElementById('dc'), bilgi = document.getElementById('db');
        if (!g.value.trim()) { bilgi.textContent = 'Bir cevap yaz.'; return; }
        deneme++;
        if (norm(g.value) === norm(a.cevap)) { bilgi.style.color = 'var(--iyi)'; bilgi.textContent = 'Doğru.'; gecildi = true; }
        else if (deneme === 1) { bilgi.textContent = 'Olmadı. İpucu: ' + a.ipucu; return; }
        else { bilgi.textContent = 'Doğru cevap: ' + a.cevap + '. Yukarıdaki adımları bir daha oku.'; gecildi = true; }
        g.disabled = true; b.textContent = i === d.adimlar.length - 1 ? 'Dersi bitir' : 'Devam'; return;
      }
      if (i < d.adimlar.length - 1) { i++; ciz(); return; }
      b.disabled = true;
      try { await api('ders_bitti', { p_konu: konu }); } catch (e) { hataGoster(e); return; }
      anaEkran();
    };
  }
  ciz();
}

/* ---------- Soru turu (tanı / kapı / tekrar) ---------- */
async function turEkrani(tur, konu) {
  $.innerHTML = '<p class="soluk">Sorular hazırlanıyor…</p>';
  let t; try { t = await api('tur_baslat', { p_tur: tur, p_konu: konu }); } catch (e) { hataGoster(e); return; }
  if (t.bos) { anaEkran(); return; }
  const turAd = { tani: 'Konu tanısı', kapi: 'Konu kapısı', tekrar: 'Tekrar' }[tur];
  const yapilan = new Set(t.cevaplanan);
  let i = t.sorular.findIndex(s => !yapilan.has(s.id));
  if (i < 0) return bitir();

  function soru() {
    const s = t.sorular[i]; let secili = null; const basla = Date.now(); const uzakBas = Odak.toplamUzak;
    $.innerHTML = `
      <div class="ust"><span class="etiket">${turAd} · ${esc(s.konu)}</span><span class="soluk">${i + 1} / ${t.sorular.length}</span></div>
      <div class="ilerleme"><i style="width:${(i / t.sorular.length) * 100}%"></i></div>
      <div class="kok">${esc(s.kok)}</div>
      <div id="sec" role="radiogroup" aria-label="Seçenekler">${s.secenekler.map((x, j) => `<button class="secenek" role="radio" aria-checked="false" data-j="${j}"><span class="harf">${HARF[j]}</span><span>${esc(x)}</span></button>`).join('')}</div>
      <div id="alt"><button class="ana" id="kilitle" disabled>Cevabı kilitle</button><p class="soluk" style="text-align:center">Kilitledikten sonra geri dönülmez.</p></div>`;
    window.scrollTo(0, 0);
    const dugmeler = [...$.querySelectorAll('.secenek')], kb = document.getElementById('kilitle');
    dugmeler.forEach(b => b.onclick = () => {
      secili = +b.dataset.j;
      dugmeler.forEach(x => { x.classList.toggle('secili', x === b); x.setAttribute('aria-checked', x === b); });
      kb.disabled = false;
    });
    kb.onclick = async () => {
      kb.disabled = true; dugmeler.forEach(b => b.disabled = true);
      const ms = Math.max(0, Date.now() - basla - (Odak.toplamUzak - uzakBas));
      let r;
      try { r = await api('cevapla', { p_tur: t.tur_id, p_soru: s.id, p_secilen: secili, p_ms: ms }); }
      catch (e) { hataGoster(e); return; }
      if (r.zaten) { sonraki(); return; }
      dugmeler.forEach((b, j) => { b.classList.remove('secili'); if (j === r.dogru_secenek) b.classList.add('dogru'); else if (j === secili) b.classList.add('yanlis'); });
      const alt = document.getElementById('alt');
      if (r.dogru) {
        alt.innerHTML = `<div class="geri iyi"><b>Doğru.</b><div class="metin" style="font-size:.95rem">${esc(r.cozum)}</div></div><button class="ana" id="sonraki">Devam</button>`;
        document.getElementById('sonraki').onclick = sonraki;
      } else {
        const cipler = ['İşlem hatası yaptım', 'Soruyu yanlış okudum', 'Konuyu tam bilmiyorum', 'Acele ettim'];
        alt.innerHTML = `<div class="geri kotu"><b>Bu sefer olmadı.</b> <span class="soluk">${HATA_AD[r.hata_turu] || ''}</span><div class="metin" style="font-size:.95rem">${esc(r.cozum)}</div></div>
          <div class="kart" style="margin-top:0"><b>Hata günlüğü</b><p class="soluk">Ne oldu? Bir dahaki sefere ne yapacaksın?</p><div class="cipler">${cipler.map(c => `<button class="cip" type="button">${c}</button>`).join('')}</div><textarea id="not" rows="2" maxlength="200" placeholder="İstersen bir cümle yaz" aria-label="Hata notu"></textarea></div>
          <button class="ana" id="sonraki">Kaydet ve devam</button>`;
        let cip = '';
        alt.querySelectorAll('.cip').forEach(c => c.onclick = () => { cip = c.textContent; alt.querySelectorAll('.cip').forEach(x => x.classList.toggle('secili', x === c)); });
        document.getElementById('sonraki').onclick = () => {
          const n = [cip, document.getElementById('not').value.trim()].filter(Boolean).join(' · ');
          if (n) api('gunluk_ekle', { p_cevap: r.cevap_id, p_not: n }).catch(() => {});
          sonraki();
        };
      }
      document.getElementById('sonraki').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    };
  }
  function sonraki() {
    yapilan.add(t.sorular[i].id);
    i = t.sorular.findIndex(s => !yapilan.has(s.id));
    if (i < 0) bitir(); else soru();
  }
  async function bitir() {
    $.innerHTML = '<p class="soluk">Sonuç hesaplanıyor…</p>';
    let r; try { r = await api('tur_bitir', { p_tur: t.tur_id }); } catch (e) { hataGoster(e); return; }
    Odak.bitir();
    let baslik, metin;
    if (tur === 'tani') {
      const hazir = r.dogru >= r.toplam - 1;
      baslik = hazir ? 'Ön bilgin sağlam' : 'Önce dersi çalışalım';
      metin = hazir ? 'Bu konunun temelini biliyorsun. İstersen doğrudan konu kapısına geçebilirsin.' : 'Birkaç temel noktayı ders içinde örneklerle toparlayacağız. Bu bir not değil, yalnızca başlangıç noktan.';
    } else if (tur === 'kapi') {
      baslik = r.gecti ? 'Konu ustalaştı' : 'Henüz değil, çok yakınsın';
      metin = r.gecti ? 'Bu konu tekrar takvimine girdi. Yarın 3 kısa soruyla hatırlatacağım; sonra 3, 7 ve 21 gün arayla.' : 'Kapıyı geçmek için 8 doğru gerekiyor. Dersi bir daha çalışıp yeniden deneyeceksin. Takıldığın hata türü aşağıda.';
    } else {
      baslik = r.dogru === r.toplam ? 'Hepsi aklında' : 'Tekrar işe yaradı';
      metin = r.dogru === r.toplam ? 'Bu konuların bir sonraki tekrarı daha uzun bir aradan sonra gelecek.' : 'Yanlış yaptığın konular yarın yeniden sorulacak. Unutulan şey en iyi böyle yerine oturur.';
    }
    const h = Object.entries(r.hatalar || {});
    $.innerHTML = `
      <div class="ust"><span class="marka">eğitimde<b>net</b></span></div>
      <h1>${baslik}</h1>
      <div class="sayilar dort"><div class="sayi"><b>${r.dogru} / ${r.toplam}</b><span>doğru</span></div><div class="sayi"><b>${Math.round(Odak.toplamUzak / 1000)} sn</b><span>uygulama dışında</span></div></div>
      <div class="kart"><p>${metin}</p>${h.length ? '<h2>Hata türlerin</h2>' + h.map(([k, v]) => `<div class="satir"><span>${HATA_AD[k] || k}</span><b>${v}</b></div>`).join('') : ''}</div>
      <button class="ana" id="tamam">Ana ekrana dön</button>`;
    window.scrollTo(0, 0);
    document.getElementById('tamam').onclick = () => anaEkran();
  }
  soru();
}

/* ---------- Başlat ---------- */
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
if (TOKEN) anaEkran(); else girisEkrani();
