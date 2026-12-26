// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { DIGER, mukerrerKimlikleri } from '../../bilesenler/faaliyetTablosu.js';
import { kosulKarti } from '../../bilesenler/kosulKarti.js';
import { uyariKutusu } from '../../bilesenler/uyari.js';
import { etiket } from '../../hesap/etiketler.js';
import { juriUyeleri } from '../../hesap/formAlanlari.js';
import { bugunMetni, el, ikon, sayiMetni, tarihYaz, yerlestir } from '../../yardimcilar.js';

export const DEGERLENDIRME_NOTU =
  'Hesaplamalar kullanıcının kendi beyanına dayanır, belge kontrolü yapılmaz. Resmî değerlendirmenin yerini tutmaz.';

/**
 * Faaliyetleri kategoriye göre gruplar: adet ve puan toplamı. Kategori, faaliyet türünün kural setindeki
 * kategorisidir (faaliyet tablosuyla aynı kural); kural setinde olmayan türler "?" altında toplanır.
 * @param {{ kod: string, puan: number|null }[]} satirlar
 * @param {{ kod: string, ad: string }[]} kategoriler
 * @param {{ kod: string, kategori: string }[]} turler
 */
export function kategoriDokumu(satirlar, kategoriler, turler) {
  const kategoriKodu = new Map(turler.map((t) => [t.kod, t.kategori]));
  /** @type {Map<string, { kod: string, ad: string, adet: number, puan: number }>} */
  const gruplar = new Map();
  for (const f of satirlar) {
    const kod = kategoriKodu.get(f.kod) ?? DIGER.kod;
    const ad = kod === DIGER.kod ? DIGER.ad : (kategoriler.find((k) => k.kod === kod)?.ad ?? kod);
    const g = gruplar.get(kod) ?? { kod, ad, adet: 0, puan: 0 };
    g.adet += 1;
    g.puan += f.puan ?? 0;
    gruplar.set(kod, g);
  }
  return [...gruplar.values()].sort((x, y) => x.kod.localeCompare(y.kod, 'tr'));
}

const SUZGECLER = [
  { deger: 'tumu', ad: 'Tümü' },
  { deger: 'eksik', ad: 'Eksik olanlar' },
  { deger: 'saglanan', ad: 'Sağlananlar' },
];

/**
 * @param {string} etiketMetni
 * @param {string[]} basliklar
 * @param {(string|null)[]} hizalar
 * @param {(string|Node)[][]} satirlar
 */
function tablo(etiketMetni, basliklar, hizalar, satirlar) {
  return el(
    'div',
    { sinif: 'tablo-kap' },
    el(
      'table',
      { sinif: 'tablo', 'aria-label': etiketMetni },
      el('thead', null, el('tr', null, basliklar.map((b, i) => el('th', { scope: 'col', sinif: hizalar[i], metin: b })))),
      el('tbody', null, satirlar.map((s) => el('tr', null, s.map((h, i) => el('td', { sinif: hizalar[i] }, h))))),
    ),
  );
}

/**
 * Adım 4 — sonuç raporu: durum özeti, süzülebilir koşul kartları, faaliyet dökümü ve uyarılar.
 * Süzgece uymayan kartlar ekranda gizlenir, baskıda yine görünür.
 * @param {{
 *   veri: any, durum: any, rapor: any|null, hata: string|null, eksikSayisi?: number,
 *   jsonIndir: (kuralSetiGuncellenme: string|null) => void, onFaaliyetlereDon?: () => void,
 * }} baglam
 */
export function sonucAdimi(baglam) {
  let suzgec = 'tumu';
  const kok = el('div', { sinif: 'yigin yigin--genis sonuc' });

  /** @param {typeof baglam} b */
  function kur(b) {
    const { veri: kuralSetiVeri, rapor, hata, jsonIndir, onFaaliyetlereDon } = b;
    const { aday, faaliyetler } = b.durum;
    if (hata) {
      kok.replaceChildren(uyariKutusu({ tur: 'hata', icerik: hata }));
      return;
    }
    if (!rapor) {
      kok.replaceChildren(uyariKutusu({ tur: 'bilgi', icerik: 'Rapor için kadro ve temel alan seçilmelidir.' }));
      return;
    }

    const puanlar = new Map(rapor.faaliyetler.map((/** @type {any} */ f) => [f.id, f.puan]));
    // Mükerrer olduğu için puanlanmayan kayıt 0 puan gösterir; diğer atlananlar (ör. bilinmeyen kod) puansızdır.
    const mukerrerler = mukerrerKimlikleri(rapor);
    const satirlar = faaliyetler.map((/** @type {any} */ f) => ({
      ...f, puan: puanlar.get(f.id) ?? (mukerrerler.has(f.id) ? 0 : null),
    }));
    const bulunan = new Map(satirlar.map((/** @type {any} */ f) => [f.id, f]));
    const saglanan = rapor.kosulSonuclari.filter((/** @type {any} */ k) => k.saglandi).length;
    // Koşullar sağlansa da eksik ya da geçersiz tarih varsa sonuç olumlu gösterilmez.
    const tamam = rapor.tumuSaglandi && (b.eksikSayisi ?? 0) === 0;
    const toplam = rapor.kosulSonuclari.length;
    const yuzde = toplam > 0 ? (saglanan / toplam) * 100 : 100;
    const durumTuru = tamam ? 'basari' : 'uyari';
    const turler = new Map((kuralSetiVeri?.faaliyetTurleri ?? []).map((/** @type {any} */ t) => [t.kod, t]));
    const baslikHucresi = (/** @type {any} */ f) => {
      const uyeler = juriUyeleri(f, turler.get(f.kod));
      if (uyeler.length === 0) return f.baslik ?? '';
      return el('div', null, f.baslik ?? '', el('p', { sinif: 'kucuk soluk', metin: `Öğretim üyeleri: ${uyeler.join(', ')}` }));
    };
    const dokum = kategoriDokumu(satirlar, kuralSetiVeri?.kategoriler ?? [], kuralSetiVeri?.faaliyetTurleri ?? []);

    const halka = el(
      'div',
      {
        sinif: `halka halka--${durumTuru}`,
        role: 'progressbar',
        'aria-valuemin': 0,
        'aria-valuemax': 100,
        'aria-valuenow': Math.round(yuzde),
        'aria-label': `${toplam} koşuldan ${saglanan} tanesi sağlandı`,
      },
      el('span', { sinif: 'halka__metin', 'aria-hidden': 'true', metin: `${saglanan}/${toplam}` }),
    );
    // Dinamik oran CSSOM ile verilir (satır içi stil özniteliği kullanılmaz).
    halka.style.setProperty('--oran', String(yuzde));

    const ozetBandi = el(
      'section',
      { sinif: `kart ozet-bandi ozet-bandi--${durumTuru}`, 'aria-label': 'Sonuç özeti' },
      halka,
      el(
        'div',
        { sinif: 'ozet-bandi__orta' },
        el('span', { sinif: `cip cip--buyuk cip--${durumTuru}` }, ikon(tamam ? 'onay-daire-bos' : 'hata', 'ikon--kucuk'), tamam ? 'Tüm koşullar sağlandı' : rapor.tumuSaglandi ? 'Eksik bilgi var' : 'Eksik koşul var'),
        el('p', { metin: `${saglanan} / ${toplam} koşul sağlandı` }),
        el('p', { sinif: 'ozet-bandi__toplam sayi sonuc-genel-toplam', metin: sayiMetni(rapor.genelToplam) }),
        el('p', { sinif: 'ufak soluk', metin: 'genel toplam puan' }),
      ),
      el(
        'div',
        { sinif: 'ozet-bandi__sag' },
        el('p', { sinif: 'kucuk kalin', metin: kuralSetiVeri?.ad ?? '' }),
        aday?.kadro && aday?.temelAlan && el('p', { sinif: 'kucuk aday-ozeti', metin: `${etiket('kadro', aday.kadro)} — ${etiket('temelAlan', aday.temelAlan)}` }),
        el('p', { sinif: 'kucuk soluk', metin: `Kural seti güncellenme: ${tarihYaz(kuralSetiVeri?.guncellenmeTarihi)}` }),
        el('p', { sinif: 'kucuk soluk', metin: `Rapor tarihi: ${tarihYaz(bugunMetni())}` }),
      ),
    );

    const eylemler = el(
      'div',
      { sinif: 'sira yazdirma-gizle' },
      el('button', { type: 'button', sinif: 'dugme dugme--ana', onClick: () => window.print() }, ikon('yazdir'), 'Yazdır / PDF'),
      el('button', { type: 'button', sinif: 'dugme dugme--cerceveli', onClick: () => jsonIndir(kuralSetiVeri?.guncellenmeTarihi ?? null) }, ikon('indir'), 'JSON indir'),
      onFaaliyetlereDon && el('button', { type: 'button', sinif: 'dugme', metin: 'Faaliyetlere dön', onClick: onFaaliyetlereDon }),
    );

    const uyar = (/** @type {any} */ k) => suzgec === 'tumu' || (suzgec === 'eksik' ? !k.saglandi : k.saglandi);
    const bosSuzgec = uyariKutusu({ tur: 'bilgi', icerik: 'Bu süzgece uyan koşul yok.', sinif: 'yazdirma-gizle' });
    const kartlar = rapor.kosulSonuclari.map((/** @type {any} */ sonuc) => ({
      sonuc,
      kap: el('div', { sinif: 'kosul-kap' }, kosulKarti({ sonuc, faaliyetler: satirlar, kuralSetiVeri, aday })),
    }));
    const suzgecDugmeleri = SUZGECLER.map((s) =>
      el('button', {
        type: 'button',
        'aria-pressed': String(suzgec === s.deger),
        metin: s.ad,
        onClick: () => {
          suzgec = s.deger;
          suzgecUygula();
        },
      }),
    );
    function suzgecUygula() {
      suzgecDugmeleri.forEach((d, i) => d.setAttribute('aria-pressed', String(SUZGECLER[i].deger === suzgec)));
      let uyan = 0;
      for (const { sonuc, kap } of kartlar) {
        const gorunur = uyar(sonuc);
        if (gorunur) uyan += 1;
        kap.classList.toggle('suzgec-gizli', !gorunur);
      }
      bosSuzgec.hidden = uyan > 0;
    }

    const kosullar = el(
      'section',
      { sinif: 'yigin', 'aria-labelledby': 'kosullar-baslik' },
      el(
        'div',
        { sinif: 'sira sira--uclar' },
        el('h3', { id: 'kosullar-baslik', sinif: 'baslik-3', metin: 'Koşullar' }),
        el('div', { sinif: 'dugme-grubu yazdirma-gizle', role: 'group', 'aria-label': 'Koşul süzgeci' }, suzgecDugmeleri),
      ),
      bosSuzgec,
      kartlar.map((k) => k.kap),
    );
    suzgecUygula();

    yerlestir(
      kok,
      ozetBandi,
      eylemler,
      kosullar,
      dokum.length > 0 &&
        el(
          'section',
          { sinif: 'yigin yigin--dar', 'aria-labelledby': 'dokum-baslik' },
          el('h3', { id: 'dokum-baslik', sinif: 'baslik-3', metin: 'Faaliyet dökümü' }),
          tablo(
            'Kategori toplamları',
            ['Kategori', 'Adet', 'Puan'],
            [null, 'sag', 'sag'],
            dokum.map((g) => [g.ad === g.kod ? g.kod : `${g.kod} — ${g.ad}`, String(g.adet), sayiMetni(g.puan)]),
          ),
        ),
      satirlar.length > 0 &&
        el(
          'section',
          { sinif: 'yigin yigin--dar', 'aria-labelledby': 'rapor-faaliyetleri-baslik' },
          el('h3', { id: 'rapor-faaliyetleri-baslik', sinif: 'baslik-3', metin: 'Faaliyetler' }),
          tablo(
            'Rapordaki faaliyetler',
            ['Kod', 'Başlık', 'Tarih', 'Puan'],
            [null, null, null, 'sag'],
            satirlar.map((/** @type {any} */ f) => [f.kod, baslikHucresi(f), tarihYaz(f.tarih), f.puan === null ? '—' : sayiMetni(f.puan)]),
          ),
        ),
      rapor.uyarilar.length > 0 &&
        uyariKutusu({
          tur: 'uyari',
          rol: 'region',
          ozellikler: { 'aria-label': 'Uyarılar' },
          icerik: [
            el('p', { sinif: 'kalin', metin: 'Hesaba katılmayan faaliyetler' }),
            el(
              'ul',
              null,
              rapor.uyarilar.map((/** @type {any} */ u) => {
                const f = bulunan.get(u.faaliyetId);
                return el('li', { metin: f ? `${f.baslik || f.kod} (${f.kod}): ${u.mesaj}` : u.mesaj });
              }),
            ),
          ],
        }),
      el('p', { sinif: 'kucuk soluk degerlendirme-notu', metin: DEGERLENDIRME_NOTU }),
    );
  }

  /** @type {{ veri: any, aday: any, faaliyetler: any, hata: string|null, rapor: any, raporMetni: string|null } | null} */
  let son = null;

  /**
   * Yalnızca veri, rapor ya da faaliyetler gerçekten değiştiyse yeniden kurar; böylece açılan ayrıntılar, odak
   * ve kaydırma korunur (ör. sürüm uyarısı kapatılınca kayıt damgası değişir ama rapor aynı kalır).
   * @param {typeof baglam} b
   */
  function guncelle(b) {
    const raporMetni = b.rapor ? JSON.stringify(b.rapor) : null;
    const ayni =
      son !== null &&
      son.veri === b.veri &&
      son.aday === b.durum.aday &&
      son.faaliyetler === b.durum.faaliyetler &&
      son.hata === b.hata &&
      (son.rapor === b.rapor || son.raporMetni === raporMetni);
    if (ayni) return;
    son = { veri: b.veri, aday: b.durum.aday, faaliyetler: b.durum.faaliyetler, hata: b.hata, rapor: b.rapor, raporMetni };
    kur(b);
  }

  guncelle(baglam);
  return { kok, guncelle };
}
