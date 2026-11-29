// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { pencereAc, pencereAcikMi, pencereKapat } from '../bilesenler/pencere.js';
import { uyariKutusu } from '../bilesenler/uyari.js';
import { el, kimlikUret, tarihYaz } from '../yardimcilar.js';
import { cerceveyiBagla, formAlani } from './cerceve.js';
import { adminDuzeniBaslat } from './duzen.js';
import { adminIstek } from './oturum.js';
import { SIFRE_KURAL_METNI, sifreHatasi } from './sifreKurali.js';
import { veriDeposuOlustur } from './veriDeposu.js';
import { hataMetni } from './yardimcilar.js';

/**
 * Yeni admin penceresi: ad, e-posta ve geçici şifre (+ tekrar). Her açılışta boş form; gönderim sürerken
 * pencere Esc ya da arka planla kapanmaz. Sunucu hatası (409, 400) pencerede gösterilir, pencere açık kalır.
 * @param {(govde: { adSoyad: string, eposta: string, sifre: string }) => Promise<void>} ekle
 */
function ekleme(ekle) {
  const pencere = /** @type {HTMLDialogElement} */ (
    el('dialog', { sinif: 'pencere', id: 'admin-ekle-penceresi', 'aria-labelledby': 'admin-ekle-baslik' })
  );
  document.body.append(pencere);
  let gonderiliyor = false;

  function ac() {
    let denendi = false;
    const sunucuHatasiAlani = el('div', { hidden: true });
    const ad = formAlani({ etiket: 'Ad soyad', otomatik: 'off' });
    const eposta = formAlani({ etiket: 'E-posta', tur: 'email', otomatik: 'off' });
    const sifre = formAlani({ etiket: 'Geçici şifre', tur: 'password', otomatik: 'new-password', yardim: SIFRE_KURAL_METNI });
    const tekrar = formAlani({ etiket: 'Geçici şifre (tekrar)', tur: 'password', otomatik: 'new-password' });
    const vazgec = /** @type {HTMLButtonElement} */ (
      el('button', { type: 'button', sinif: 'dugme', metin: 'Vazgeç', onClick: () => pencereKapat(pencere) })
    );
    const ekleDugmesi = /** @type {HTMLButtonElement} */ (
      el('button', { type: 'submit', sinif: 'dugme dugme--ana', metin: 'Ekle' })
    );

    const hatalar = () => ({
      ad: ad.girdi.value.trim() ? '' : 'Ad soyad girin',
      eposta: /^\S+@\S+\.\S+$/.test(eposta.girdi.value.trim()) ? '' : 'Geçerli bir e-posta girin',
      sifre: sifreHatasi(sifre.girdi.value, eposta.girdi.value) ?? '',
      tekrar: tekrar.girdi.value !== sifre.girdi.value ? 'Şifreler eşleşmiyor' : '',
    });
    function goster() {
      const h = hatalar();
      ad.hataGoster(denendi ? h.ad : '');
      eposta.hataGoster(denendi ? h.eposta : '');
      sifre.hataGoster(denendi ? h.sifre : '');
      tekrar.hataGoster(denendi ? h.tekrar : '');
      return h;
    }
    /** @param {string} metin */
    function sunucuHatasi(metin) {
      sunucuHatasiAlani.replaceChildren(...(metin ? [uyariKutusu({ tur: 'hata', icerik: metin })] : []));
      sunucuHatasiAlani.hidden = !metin;
    }

    const form = el(
      'form',
      {
        sinif: 'admin-pencere-formu',
        method: 'post',
        novalidate: true,
        onInput: () => {
          if (denendi) goster();
        },
        onSubmit: async (/** @type {SubmitEvent} */ olay) => {
          olay.preventDefault();
          if (gonderiliyor) return;
          denendi = true;
          sunucuHatasi('');
          const h = goster();
          const ilk = [[h.ad, ad], [h.eposta, eposta], [h.sifre, sifre], [h.tekrar, tekrar]].find(([m]) => m);
          if (ilk) {
            /** @type {any} */ (ilk[1]).girdi.focus();
            return;
          }
          gonderiliyor = true;
          vazgec.disabled = true;
          ekleDugmesi.disabled = true;
          try {
            await ekle({ adSoyad: ad.girdi.value.trim(), eposta: eposta.girdi.value.trim(), sifre: sifre.girdi.value });
            gonderiliyor = false;
            pencereKapat(pencere);
          } catch (err) {
            sunucuHatasi(hataMetni(err));
          } finally {
            gonderiliyor = false;
            vazgec.disabled = false;
            ekleDugmesi.disabled = false;
          }
        },
      },
      el('h2', { sinif: 'pencere__baslik', id: 'admin-ekle-baslik', metin: 'Admin ekle' }),
      el(
        'div',
        { sinif: 'pencere__govde yigin' },
        el('p', {
          sinif: 'pencere__metin',
          metin: 'Geçici şifreyi yeni admine güvenli bir kanaldan iletin ve ilk girişte Hesabım sayfasından değiştirmesini önerin.',
        }),
        sunucuHatasiAlani,
        ad.kap,
        eposta.kap,
        sifre.kap,
        tekrar.kap,
      ),
      el('div', { sinif: 'pencere__eylemler' }, vazgec, ekleDugmesi),
    );
    pencere.replaceChildren(form);
    pencereAc(pencere, { kapanabilir: () => !gonderiliyor });
  }
  return { ac };
}

/**
 * Adminler: liste, ekleme ve aktif/pasif yapma. Kendi satırında ve son aktif adminde anahtar kapalıdır ve neden
 * yazılır; kendi bilgisi yüklenene kadar tüm anahtarlar kapalıdır. Pasifleştirme onay ister.
 * @param {{ git?: (adres: string) => void }} [secenekler]
 */
export function baslat(secenekler = {}) {
  const baglam = adminDuzeniBaslat(secenekler);
  if (!baglam) return null;
  const ben = veriDeposuOlustur('admin-ben', '/api/admin/ben');
  const liste = veriDeposuOlustur('admin-adminler', '/api/admin/adminler');
  const icerik = /** @type {HTMLElement} */ (document.getElementById('sayfa-icerigi'));
  const islemHatasiAlani = /** @type {HTMLElement} */ (document.getElementById('islem-hatasi'));
  let bekliyor = false;

  /** @param {string} metin */
  function islemHatasi(metin) {
    islemHatasiAlani.replaceChildren(
      ...(metin ? [uyariKutusu({ tur: 'hata', icerik: metin, onKapat: () => islemHatasi('') })] : []),
    );
    islemHatasiAlani.hidden = !metin;
  }

  const ekle = ekleme(async (govde) => {
    await adminIstek('/api/admin/adminler', { method: 'POST', govde });
    baglam.bildir('Admin eklendi');
    liste.yukle();
  });
  document.getElementById('admin-ekle')?.addEventListener('click', () => ekle.ac());

  // ----- Pasifleştirme onayı -----
  /** @type {any} */
  let hedef = null;
  const onayBasligi = el('h2', { sinif: 'pencere__baslik', id: 'pasif-baslik' });
  const pasiflestir = /** @type {HTMLButtonElement} */ (
    el('button', {
      type: 'button',
      sinif: 'dugme dugme--tehlike',
      metin: 'Pasifleştir',
      onClick: () => {
        // Çift tıklama: ilk tıklama pencereyi kapatır, ikincisi hiçbir şey yapmaz.
        if (!hedef || !pencereAcikMi(onay)) return;
        const secilen = hedef;
        pencereKapat(onay);
        aktiflikAyarla(secilen, false);
      },
    })
  );
  const onay = /** @type {HTMLDialogElement} */ (
    el(
      'dialog',
      { sinif: 'pencere', id: 'pasif-penceresi', 'aria-labelledby': 'pasif-baslik', 'aria-describedby': 'pasif-metin' },
      onayBasligi,
      el('div', { sinif: 'pencere__govde' }, el('p', { sinif: 'pencere__metin', id: 'pasif-metin', metin: 'Açık oturumları kapanır.' })),
      el(
        'div',
        { sinif: 'pencere__eylemler' },
        el('button', { type: 'button', sinif: 'dugme', metin: 'Vazgeç', 'data-ilk-odak': true, onClick: () => pencereKapat(onay) }),
        pasiflestir,
      ),
    )
  );
  document.body.append(onay);

  /** @param {any} admin @param {boolean} aktif */
  async function aktiflikAyarla(admin, aktif) {
    if (!admin || bekliyor) return;
    islemHatasi('');
    bekliyor = true;
    ciz();
    try {
      await adminIstek(`/api/admin/adminler/${admin.id}`, { method: 'PATCH', govde: { aktif } });
      baglam?.bildir(aktif ? 'Admin etkinleştirildi' : 'Admin pasifleştirildi');
      liste.yukle();
    } catch (err) {
      islemHatasi(hataMetni(err));
    } finally {
      bekliyor = false;
      ciz();
    }
  }

  /** @param {any} admin @param {number} aktifSayisi */
  function neden(admin, aktifSayisi) {
    const benVeri = ben.durum.veri;
    if (benVeri && admin.id === benVeri.id) return 'Kendi hesabınız';
    if (admin.aktif && aktifSayisi <= 1) return 'Son aktif admin';
    return '';
  }

  const govde = el('tbody', { role: 'rowgroup' });
  icerik.replaceChildren(
    el(
      'div',
      { sinif: 'admin-tablo-kap' },
      el(
        'table',
        { sinif: 'tablo tablo--yigin', role: 'table', 'aria-label': 'Adminler' },
        el(
          'thead',
          { role: 'rowgroup' },
          el(
            'tr',
            { role: 'row' },
            ['Ad soyad', 'E-posta', 'Durum', 'Oluşturma tarihi'].map((ad) => el('th', { scope: 'col', role: 'columnheader', metin: ad })),
          ),
        ),
        govde,
      ),
    ),
  );

  function ciz() {
    const adminler = /** @type {any[]} */ (liste.durum.veri ?? []);
    const aktifSayisi = adminler.filter((a) => a.aktif).length;
    const odakId = /** @type {HTMLElement|null} */ (document.activeElement)?.dataset?.adminId;
    govde.replaceChildren(
      ...adminler.map((admin) => {
        const sebep = neden(admin, aktifSayisi);
        const nedenKimligi = kimlikUret('neden');
        const anahtar = /** @type {HTMLInputElement} */ (
          el('input', {
            type: 'checkbox',
            role: 'switch',
            sinif: 'anahtar',
            'aria-label': `${admin.adSoyad} aktif`,
            'aria-describedby': sebep ? nedenKimligi : null,
            checked: Boolean(admin.aktif),
            disabled: !ben.durum.veri || Boolean(sebep) || bekliyor,
            veri: { adminId: String(admin.id) },
            onChange: () => {
              if (anahtar.checked) {
                aktiflikAyarla(admin, true);
                return;
              }
              // Durum sunucudan gelir: onay verilene kadar anahtar aktif görünür.
              anahtar.checked = true;
              hedef = admin;
              onayBasligi.textContent = `${admin.adSoyad} pasifleştirilsin mi?`;
              pencereAc(onay);
            },
          })
        );
        return el(
          'tr',
          { role: 'row' },
          el('td', { role: 'cell', sinif: 'kalin', metin: admin.adSoyad }),
          el('td', { role: 'cell', 'data-etiket': 'E-posta', metin: admin.eposta }),
          el(
            'td',
            { role: 'cell', 'data-etiket': 'Durum' },
            el(
              'span',
              { sinif: 'admin-durum' },
              anahtar,
              el('span', { metin: admin.aktif ? 'Aktif' : 'Pasif' }),
              sebep ? el('span', { sinif: 'kucuk soluk', id: nedenKimligi, metin: `(${sebep})` }) : null,
            ),
          ),
          el('td', { role: 'cell', 'data-etiket': 'Oluşturma tarihi', metin: tarihYaz(admin.olusturmaTarihi) }),
        );
      }),
    );
    if (odakId) /** @type {HTMLElement|null} */ (govde.querySelector(`[data-admin-id="${odakId}"]`))?.focus();
  }

  cerceveyiBagla(liste, ciz);
  ben.abone(ciz);
  liste.dinle();
  ben.dinle();
  const hazir = Promise.all([liste.yukle(), ben.yukle()]);
  return { liste, ben, baglam, hazir };
}

if (!(/** @type {any} */ (globalThis).OTOMATIK_BASLATMA_KAPALI)) baslat();
