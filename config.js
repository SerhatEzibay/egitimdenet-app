// Bu anahtar herkese açık (anon) anahtardır; tablolara doğrudan erişim kapalıdır, yalnız izinli fonksiyonlar çağrılabilir.
window.CFG = {
  url: 'https://chwtyhaeehiqhrjhtots.supabase.co',
  key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNod3R5aGFlZWhpcWhyamh0b3RzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcxOTM3MDAsImV4cCI6MjExMjc2OTcwMH0.U3BcRsyQLO3dbBfwBmCjc1h9_4-Z1uucDJ3QKlSzVxM'
};
window.rpc = async function (fn, args) {
  const r = await fetch(CFG.url + '/rest/v1/rpc/' + fn, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: CFG.key, Authorization: 'Bearer ' + CFG.key },
    body: JSON.stringify(args || {})
  });
  const t = await r.text();
  const j = t ? JSON.parse(t) : null;
  if (!r.ok) throw new Error((j && j.message) || ('HATA_' + r.status));
  return j;
};
window.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
