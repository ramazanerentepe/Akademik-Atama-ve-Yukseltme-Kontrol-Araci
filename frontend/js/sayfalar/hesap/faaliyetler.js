// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { bildirimGoster } from '../../bilesenler/bildirim.js';
import { canliOzetOlustur } from '../../bilesenler/canliOzet.js';
import { faaliyetFormunuAc } from '../../bilesenler/faaliyetFormu.js';
import { faaliyetSecici } from '../../bilesenler/faaliyetSecici.js';
import { faaliyetTablosu } from '../../bilesenler/faaliyetTablosu.js';
import { uyariKutusu } from '../../bilesenler/uyari.js';
import { baslicaEserKodlari } from '../../hesap/formAlanlari.js';
import { ekranSorgusu, el } from '../../yardimcilar.js';

/** Bu genişliğin altında canlı özet, içeriğin altında açılır çubuk olur. */
export const DAR_EKRAN = '(max-width: 899.98px)';

/**
 * @typedef {{ veri: any, kuralSeti: any, durum: any, rapor: any|null, hata: string|null, gonder: (eylem: any) => void }} Baglam
 */

/**
 * Adım 3: tür seçimi, faaliyet formu (pencere), eklenenler tablosu ve canlı özet.
 * Geniş ekranda sol içerik ve sağda yapışkan özet; dar ekranda özet alttaki açılır çubuktur.
 * Silinen faaliyet 6 saniye boyunca "Geri al" ile geri getirilebilir.
 * @param {Baglam} ilkBaglam
 */
export function faaliyetlerAdimi(ilkBaglam) {
  /** @type {Baglam} */
  let b = ilkBaglam;
  const dar = ekranSorgusu(DAR_EKRAN);
  /** @type {any} */
  let seciciVerisi = null;
  /** @type {ReturnType<typeof faaliyetSecici> | null} */
  let secici = null;
  /** @type {(() => void) | null} */
  let bildirimKapat = null;

  const hataAlani = el('div');
  const gecersizAlani = el('div');
  const seciciAlani = el('div');
  const tabloAlani = el('div');
  // Silme sonrası odağın düşeceği başlık (programatik odak; sekme sırasına girmez).
  const tabloBasligi = el('h2', { id: 'eklenenler-baslik', sinif: 'baslik-3', tabindex: '-1', metin: 'Eklenen faaliyetler' });
  const sol = el(
    'div',
    { sinif: 'yigin yigin--genis faaliyet-duzeni__ana' },
    hataAlani,
    gecersizAlani,
    seciciAlani,
    el('section', { sinif: 'yigin yigin--dar', 'aria-labelledby': 'eklenenler-baslik' }, tabloBasligi, tabloAlani),
  );
  const kok = el('div', { sinif: 'faaliyet-duzeni' }, sol);
  /** @type {ReturnType<typeof canliOzetOlustur>} */
  let ozet = canliOzetOlustur({ kompakt: dar.eslesir });
  ozetiYerlestir();

  function ozetiYerlestir() {
    if (dar.eslesir) sol.append(ozet.kok);
    else kok.append(ozet.kok);
  }
  const birak = dar.dinle(() => {
    ozet.kok.remove();
    ozet = canliOzetOlustur({ kompakt: dar.eslesir });
    ozetiYerlestir();
    ozet.guncelle(b.rapor, b.durum.faaliyetler);
  });

  const bilinenKodlar = () => new Set(b.veri.faaliyetTurleri.filter((/** @type {any} */ t) => t.aktif !== false).map((/** @type {any} */ t) => t.kod));

  /** @param {{ tur: any, baslangic?: any }} mod */
  function formuAc({ tur, baslangic }) {
    faaliyetFormunuAc({
      tur,
      baslangic,
      kuralSetiVeri: b.veri,
      kuralSeti: b.kuralSeti,
      aday: b.durum.aday,
      onKaydet: (faaliyet) => {
        if (baslangic) {
          const { id, ...alanlar } = faaliyet;
          b.gonder({ tur: 'FAALIYET_GUNCELLE', id, alanlar });
        } else {
          b.gonder({ tur: 'FAALIYET_EKLE', faaliyet });
        }
      },
      // Form kapanınca odak arama kutusuna döner.
      onKapandi: () => setTimeout(() => secici?.girdi.focus(), 0),
    });
  }

  /** @param {any} faaliyet */
  function duzenle(faaliyet) {
    const tur = b.veri.faaliyetTurleri.find((/** @type {any} */ t) => t.kod === faaliyet.kod);
    if (tur) formuAc({ tur, baslangic: faaliyet });
  }

  /** @param {any} faaliyet */
  function sil(faaliyet) {
    const sira = b.durum.faaliyetler.findIndex((/** @type {any} */ f) => f.id === faaliyet.id);
    b.gonder({ tur: 'FAALIYET_SIL', id: faaliyet.id });
    // Silinen satırın düğmesi DOM'dan gitti; odak gövdeye düşmesin.
    tabloBasligi.focus({ preventScroll: true });
    bildirimKapat = bildirimGoster({
      metin: 'Faaliyet silindi',
      eylem: {
        etiket: 'Geri al',
        calistir: () => {
          b.gonder({ tur: 'GERI_YUKLE', faaliyet, sira });
          // Geri gelen satırın Düzenle düğmesine odaklanılır.
          const satir = [...tabloAlani.querySelectorAll('[role="row"]')].find((/** @type {any} */ r) => r.dataset.id === faaliyet.id);
          /** @type {HTMLElement|null|undefined} */ ((satir?.querySelector('button[aria-label^="Düzenle"]:not([disabled])') ?? satir?.querySelector('button:not([disabled])')))?.focus();
        },
      },
      onKapandi: () => {
        bildirimKapat = null;
      },
    });
  }

  /** @param {Baglam} yeni */
  function guncelle(yeni) {
    b = yeni;
    const { veri, durum, rapor, hata } = b;
    const { aday, faaliyetler } = durum;

    hataAlani.replaceChildren(...(hata ? [uyariKutusu({ tur: 'hata', icerik: hata })] : []));

    const bilinen = bilinenKodlar();
    // Kodu artık kural setinde olmayan (ya da pasif) kayıtlar; henüz tür seçilmemiş ('') kayıt sayılmaz.
    const gecersizSayisi = faaliyetler.filter((/** @type {any} */ f) => f.kod !== '' && !bilinen.has(f.kod)).length;
    gecersizAlani.replaceChildren(
      ...(gecersizSayisi > 0
        ? [
            uyariKutusu({
              tur: 'uyari',
              sinif: 'gecersiz-uyarisi',
              icerik: `Kural setinde artık bulunmayan ${gecersizSayisi} faaliyet var. Bunlar hesaplamaya katılmaz.`,
              eylem: { etiket: 'Bunları kaldır', calistir: () => b.gonder({ tur: 'GECERSIZLERI_KALDIR', gecerliKodlar: [...bilinen] }) },
            }),
          ]
        : []),
    );
    // Boş uyarı alanları yığındaki boşluğu kaplamasın.
    hataAlani.hidden = !hataAlani.firstChild;
    gecersizAlani.hidden = !gecersizAlani.firstChild;

    // Seçici yalnızca kural seti, kadro ya da alan değişince yeniden kurulur (arama ve kategori seçimi korunur).
    const seciciAnahtari = `${veri.guncellenmeTarihi}|${aday.kadro}|${aday.temelAlan}`;
    if (seciciVerisi !== seciciAnahtari) {
      seciciVerisi = seciciAnahtari;
      secici = faaliyetSecici({
        kategoriler: veri.kategoriler,
        turler: veri.faaliyetTurleri,
        baslicaEserKodlari: baslicaEserKodlari(veri, aday.kadro, aday.temelAlan),
        onSec: (tur) => formuAc({ tur }),
      });
      seciciAlani.replaceChildren(secici.kok);
    }

    tabloAlani.replaceChildren(
      faaliyetTablosu({
        faaliyetler,
        bilinenKodlar: bilinen,
        kategoriler: veri.kategoriler,
        turler: veri.faaliyetTurleri,
        aday: durum.aday,
        rapor,
        onDuzenle: duzenle,
        onSil: sil,
      }),
    );
    ozet.guncelle(rapor, durum.faaliyetler);
  }

  function yokEt() {
    birak();
    bildirimKapat?.();
  }

  guncelle(b);
  return { kok, guncelle, yokEt, get arama() { return secici?.girdi ?? null; } };
}
