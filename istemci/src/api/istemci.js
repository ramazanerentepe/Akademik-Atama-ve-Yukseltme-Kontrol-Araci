/**
 * Sunucuya JSON isteği atar. 2xx dışındaki yanıtlarda `durum` ve `mesaj` taşıyan Error fırlatır.
 * Sunucu gerekçeyle birlikte `ayrinti` döndürdüyse hataya o da eklenir. Ağ hatasında `durum` 0'dır.
 * @param {string} yol
 * @param {{ method?: string, govde?: unknown, token?: string }} [secenekler]
 * @returns {Promise<any>}
 */
export async function apiIstek(yol, { method = 'GET', govde, token } = {}) {
  const basliklar = {};
  if (govde !== undefined) basliklar['Content-Type'] = 'application/json';
  if (token) basliklar.Authorization = `Bearer ${token}`;

  let yanit;
  try {
    yanit = await fetch(yol, {
      method,
      headers: basliklar,
      body: govde !== undefined ? JSON.stringify(govde) : undefined,
    });
  } catch {
    throw hataOlustur(0, 'Sunucuya ulaşılamadı.');
  }

  const metin = await yanit.text();
  let veri = null;
  if (metin) {
    try {
      veri = JSON.parse(metin);
    } catch {
      veri = null;
    }
  }

  if (!yanit.ok) {
    throw hataOlustur(yanit.status, veri?.hata ?? `İstek başarısız (${yanit.status}).`, veri?.ayrinti);
  }
  if (veri === null && method === 'GET') {
    throw hataOlustur(yanit.status, 'Geçersiz yanıt');
  }
  return veri;
}

function hataOlustur(durum, mesaj, ayrinti) {
  const err = new Error(mesaj);
  err.durum = durum;
  err.mesaj = mesaj;
  if (ayrinti !== undefined) err.ayrinti = ayrinti;
  return err;
}
