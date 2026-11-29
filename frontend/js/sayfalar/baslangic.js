// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { kuralSetiDeposuOlustur } from '../api.js';
import { kabuguBagla } from '../bilesenler/kabuk.js';
import { pencereAc, pencereKapat } from '../bilesenler/pencere.js';
import { uyariKutusu } from '../bilesenler/uyari.js';
import { jsonIndir, jsonYukle, UYARI_ANAHTARI } from '../jsonDosya.js';
import { kayitDeposuOlustur, kayitSenkronla, kayitVarMi } from '../kayit.js';
import { oturumDeposu, tarihYaz } from '../yardimcilar.js';

export const SIHIRBAZ_ADRESI = '/hesapla.html';

/**
 * Başlangıç sayfası: kural seti bilgisi, "Kaldığın yerden devam et", "Hesaplamaya başla" (kayıt varsa onay
 * penceresiyle) ve "Kayıtlı hesabı yükle (JSON)".
 * @param {{ depoSecenekleri?: Parameters<typeof kuralSetiDeposuOlustur>[0], git?: (adres: string) => void }} [secenekler]
 */
export function baslat({ depoSecenekleri, git = (adres) => window.location.assign(adres) } = {}) {
  const kuralSetiDeposu = kuralSetiDeposuOlustur(depoSecenekleri);
  const surum = () => kuralSetiDeposu.durum.veri?.guncellenmeTarihi ?? null;
  const kayit = kayitDeposuOlustur(surum);

  const bilgi = /** @type {HTMLElement} */ (document.getElementById('kural-seti-bilgisi'));
  const devam = /** @type {HTMLAnchorElement} */ (document.getElementById('devam-et'));
  const basla = /** @type {HTMLButtonElement} */ (document.getElementById('hesaplamaya-basla'));
  const yukleDugmesi = /** @type {HTMLButtonElement} */ (document.getElementById('json-yukle'));
  const dosyaGirdisi = /** @type {HTMLInputElement} */ (document.getElementById('json-dosyasi'));
  const yuklemeHatasi = /** @type {HTMLElement} */ (document.getElementById('yukleme-hatasi'));
  const pencere = /** @type {HTMLDialogElement} */ (document.getElementById('yeni-hesap-penceresi'));
  const pencereMetni = /** @type {HTMLElement} */ (document.getElementById('yeni-hesap-metin'));

  function dugmeleriGuncelle() {
    const varMi = kayitVarMi(kayit.durum);
    devam.hidden = !varMi;
    basla.classList.toggle('dugme--ana', !varMi);
    basla.classList.toggle('dugme--cerceveli', varMi);
  }

  // Sihirbaz her açılışta 1. adımdan başlar; burada yalnızca kayıt boş durum ve güncel damgayla sıfırlanır.
  function yeniBaslat() {
    kayit.gonder({ tur: 'YENI_HESAP' });
    pencereKapat(pencere);
    git(SIHIRBAZ_ADRESI);
  }

  basla.addEventListener('click', () => {
    // Karar öncesi kayıt localStorage'dan taze okunur: bfcache ya da başka sekme eski durumu göstermiş olabilir.
    kayit.tazele();
    if (!kayitVarMi(kayit.durum)) {
      yeniBaslat();
      return;
    }
    pencereMetni.textContent =
      `Yeni hesap başlatılırsa bu tarayıcıdaki önceki hesap (${kayit.durum.faaliyetler.length} faaliyet) silinir. ` +
      'İsterseniz önce JSON olarak indirin.';
    pencereAc(pencere);
  });
  document.getElementById('once-json-indir')?.addEventListener('click', () =>
    jsonIndir(kayit.durum, surum() ?? kayit.durum.kuralSetiGuncellenme),
  );
  document.getElementById('yeni-hesap-vazgec')?.addEventListener('click', () => pencereKapat(pencere));
  document.getElementById('sil-ve-baslat')?.addEventListener('click', yeniBaslat);

  yukleDugmesi.addEventListener('click', () => dosyaGirdisi.click());
  dosyaGirdisi.addEventListener('change', async () => {
    const dosya = dosyaGirdisi.files?.[0];
    dosyaGirdisi.value = '';
    if (!dosya) return;
    try {
      const { uyari } = await jsonYukle(kayit, dosya, surum());
      yuklemeHatasi.hidden = true;
      yuklemeHatasi.replaceChildren();
      if (uyari) oturumDeposu.yaz(UYARI_ANAHTARI, uyari);
      else oturumDeposu.sil(UYARI_ANAHTARI);
      git(SIHIRBAZ_ADRESI);
    } catch {
      yuklemeHatasi.replaceChildren(uyariKutusu({ tur: 'hata', icerik: 'Dosya okunamadı' }));
      yuklemeHatasi.hidden = false;
    }
  });

  kayit.abone(dugmeleriGuncelle);
  kayitSenkronla(kayit);
  dugmeleriGuncelle();

  kabuguBagla(kuralSetiDeposu, (veri) => {
    bilgi.textContent = `${veri.ad} · Son güncelleme: ${tarihYaz(veri.guncellenmeTarihi)}`;
  });
  kuralSetiDeposu.dinle();
  const hazir = kuralSetiDeposu.yukle();
  return { kuralSetiDeposu, kayit, hazir };
}

// Tarayıcıda sayfa yüklenince başlar; testler baslat()'ı kendileri çağırır.
if (!(/** @type {any} */ (globalThis).OTOMATIK_BASLATMA_KAPALI)) baslat();
