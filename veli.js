'use strict';
(async function () {
  const $ = document.getElementById('uyg');
  const HATA_AD = { kavram: 'Kavram eksiği', islem: 'İşlem hatası', okuma: 'Soruyu okuma hatası', strateji: 'Yol seçme hatası' };
  const HATA_NOT = { kavram: 'Konunun kendisi oturmamış; ders tekrar çalışılmalı.', islem: 'Konuyu biliyor, hesapta kaçırıyor; kâğıda yazarak çözmek yardımcı olur.', okuma: 'Sorunun ne istediğini kaçırıyor; son cümlenin altını çizme alışkanlığı işe yarar.', strateji: 'Hangi yöntemin kullanılacağını karıştırıyor; karışık tekrar bunu düzeltir.' };
  const DURUM = { tani: 'Başladı', ders: 'Ders çalışıyor', kapi: 'Kapıda', ustalasti: 'Ustalaştı' };
  const GUN = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
  // Bağlantıdaki anahtar adresin # sonrasında taşınır; sunucu kayıtlarına düşmez.
  const t = new URLSearchParams(location.hash.slice(1)).get('t');
  if (!t) { $.innerHTML = '<div class="kart"><h1>Veli raporu</h1><p>Bu sayfa size özel gönderilen bağlantıyla açılır. Bağlantıyı mesajınızdan yeniden açın.</p></div>'; return; }
  $.innerHTML = '<p class="soluk">Rapor hazırlanıyor…</p>';
  let d;
  try { d = await rpc('veli_raporu', { p_vtoken: t }); } catch (e) { $.innerHTML = '<div class="kart"><h1>Rapor açılamadı</h1><p>İnternet bağlantınızı kontrol edip sayfayı yenileyin.</p></div>'; return; }
  if (!d.ok) { $.innerHTML = '<div class="kart"><h1>Bağlantı geçersiz</h1><p>Bu rapor bağlantısı tanınmadı. Size gönderilen son bağlantıyı kullanın.</p></div>'; return; }

  const h = d.hafta, yuzde = h.soru ? Math.round(100 * h.dogru / h.soru) : null;
  const yardim = d.konular.filter(k => k.yardim);
  const usta = d.konular.filter(k => k.durum === 'ustalasti');
  let oneri, dikkat = false;
  if (!h.soru) { oneri = 'Bu hafta hiç çalışma yok. Çocuğunuzla birlikte her gün için 20 dakikalık sabit bir saat belirleyin; süre kısa, saat belli olsun.'; dikkat = true; }
  else if (yardim.length) { oneri = `"${yardim[0].baslik}" konusunda kapıda iki kez takıldı. Bu konuda bir öğretmenden kısa bir destek almak, tek başına tekrar denemekten daha hızlı sonuç verir.`; dikkat = true; }
  else if (d.tekrar_bekleyen > 0) oneri = `Bekleyen ${d.tekrar_bekleyen} konuluk tekrar var. Yeni konuya geçmeden önce tekrarı bitirmesini hatırlatın; 5 dakika sürer.`;
  else if (h.aktif_gun < 4) oneri = `Bu hafta ${h.aktif_gun} gün çalıştı. Hedef en az 4 gün: uzun tek oturum yerine kısa ve sık çalışma daha kalıcıdır.`;
  else oneri = 'Düzen iyi gidiyor. Bu hafta sormanız gereken tek soru: "Hata günlüğüne ne yazdın?"';

  const enCok = Math.max(1, ...d.gunler.map(g => g.soru));
  const hatalar = Object.entries(d.hatalar).sort((a, b) => b[1] - a[1]);
  const odakDk = Math.round(d.odak.saniye / 60);
  const plan = [];
  if (d.tekrar_bekleyen > 0) plan.push(`Bekleyen tekrar: ${d.tekrar_bekleyen} konu (her biri 3 soru).`);
  if (d.aktif) plan.push(`${d.aktif.baslik}: ${{ tani: 'konu tanısı (5 soru)', ders: 'ders çalışma (yaklaşık 8 dk)', kapi: 'konu kapısı (10 soru, 8 doğru ile geçilir)' }[d.aktif.durum] || ''}.`);
  d.konular.filter(k => k.durum === 'ustalasti' && k.sonraki_tekrar).forEach(k => plan.push(`${k.baslik} tekrarı: ${new Date(k.sonraki_tekrar).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' })}.`));

  $.innerHTML = `
    <div class="ust"><span class="marka">eğitimde<b>net</b></span><button class="duz yazdirma" onclick="print()">Yazdır</button></div>
    <h1>${esc(d.ad)} için haftalık rapor</h1>
    <p class="soluk">Son 7 gün · ${new Date(d.tarih).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
    <div class="kart oneri ${dikkat ? 'dikkat' : ''}"><b>Bu hafta siz ne yapın?</b><p>${esc(oneri)}</p></div>
    <div class="sayilar dort">
      <div class="sayi"><b>${h.aktif_gun} / 7</b><span>çalışılan gün</span></div>
      <div class="sayi"><b>${h.soru}</b><span>çözülen soru</span></div>
      <div class="sayi"><b>${yuzde == null ? '–' : '%' + yuzde}</b><span>doğru oranı</span></div>
      <div class="sayi"><b>${h.soru && !h.dakika ? '1 dk altı' : h.dakika + ' dk'}</b><span>soru başında geçen süre</span></div>
    </div>
    <div class="kart"><b>Gün gün çözülen soru</b>
      <div class="cubuklar" role="img" aria-label="Son 7 günde çözülen soru sayıları">${d.gunler.map(g => `<div class="cubuk"><span>${g.soru || ''}</span><i style="height:${Math.round(78 * g.soru / enCok)}px"></i><span>${GUN[new Date(g.gun).getDay()]}</span></div>`).join('')}</div>
    </div>
    <div class="kart"><b>Konu haritası</b> <span class="soluk">${usta.length} / ${d.konular.length} ustalaştı</span>
      ${d.konular.map(k => `<div class="satir"><span>${esc(k.baslik)}</span><span class="etiket ${k.durum === 'ustalasti' ? 'usta' : k.durum ? 'yolda' : ''}">${k.hazir ? (k.durum ? DURUM[k.durum] + (k.kapi_deneme && k.durum !== 'ustalasti' ? ` · ${k.kapi_deneme}. deneme sonrası` : '') : 'Sırada') : 'Hazırlanıyor'}</span></div>`).join('')}
    </div>
    <div class="kart"><b>Yanlışlar neden oldu?</b>
      ${hatalar.length ? hatalar.map(([k, v]) => `<div class="satir"><span><b>${HATA_AD[k] || k}</b><br><span class="soluk">${HATA_NOT[k] || ''}</span></span><b>${v}</b></div>`).join('') : '<p class="soluk">Bu hafta kayıtlı yanlış yok.</p>'}
    </div>
    <div class="kart"><b>Odak</b>
      <p>${d.odak.kez ? `Çalışma sırasında ${d.odak.kez} kez uygulamadan ayrıldı; toplam ${odakDk >= 1 ? odakDk + ' dakika' : d.odak.saniye + ' saniye'}.` : 'Çalışma sırasında uygulamadan hiç ayrılmadı.'}</p>
      <p class="soluk">Bu ölçüm, uygulama ekranda değilken geçen süreyi sayar. Telefonu çalışma süresince tek uygulamaya kilitlemek isterseniz: iPhone'da Ayarlar › Erişilebilirlik › Denetimli Erişim, Android'de Ayarlar › Güvenlik › Uygulama sabitleme.</p>
    </div>
    <div class="kart"><b>Hata günlüğünden</b>
      ${d.gunluk.length ? '<ul class="liste">' + d.gunluk.map(g => `<li>${esc(g.not)} <span class="soluk">(${esc(g.soru)}${g.soru.length >= 90 ? '…' : ''})</span></li>`).join('') + '</ul>' : '<p class="soluk">Henüz not yazılmadı.</p>'}
    </div>
    <div class="kart"><b>Önümüzdeki günlerin planı</b>
      ${plan.length ? '<ul class="liste">' + plan.map(p => `<li>${esc(p)}</li>`).join('') + '</ul>' : '<p class="soluk">Hazır konular tamamlandı; yeni konu eklendiğinde plan burada görünecek.</p>'}
    </div>
    <p class="soluk">Bu rapor yalnız çocuğunuzun bu uygulamadaki çalışmasını gösterir; sınav sonucu tahmini içermez.</p>`;
  try {
    const tg = await rpc('veli_telegram', { p_vtoken: t });
    if (tg.acik) {
      const k = document.createElement('div'); k.className = 'kart yazdirma';
      k.innerHTML = tg.bagli ? '<b>Telegram bildirimleri açık</b><p class="soluk">Her akşam gün özeti, pazar günü haftalık rapor gelir. Kapatmak için bota /dur yazın.</p>'
        : '<b>Bildirimleri telefonunuza alın</b><p class="soluk">Her akşam kısa bir gün özeti, pazar günü haftalık rapor. Ücretsizdir, telefon numaranız bizimle paylaşılmaz.</p><a href="' + esc(tg.baglanti) + '" target="_blank" rel="noopener"><button class="ana">Telegram bildirimlerini aç</button></a>';
      $.insertBefore(k, $.children[3]);
    }
  } catch (e) {}
})();
