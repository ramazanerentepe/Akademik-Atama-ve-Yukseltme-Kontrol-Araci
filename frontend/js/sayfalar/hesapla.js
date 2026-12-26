// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { kuralSetiDeposuOlustur } from '../api.js';
import { altCubukYuksekliginiIzle } from '../bilesenler/altCubuk.js';
import { adimGostergesiBagla } from '../bilesenler/adimGostergesi.js';
import { kabuguBagla } from '../bilesenler/kabuk.js';
import { menuBagla } from '../bilesenler/menu.js';
import { pencereAc, pencereKapat } from '../bilesenler/pencere.js';
import { uyariKutusu } from '../bilesenler/uyari.js';
import { raporHesapla } from '../hesap/hesap.js';
import { jsonIndir, jsonYukle, UYARI_ANAHTARI } from '../jsonDosya.js';
import { kayitDeposuOlustur, kayitSenkronla, SURUM_UYARISI } from '../kayit.js';
import { oturumDeposu } from '../yardimcilar.js';
import { faaliyetlerAdimi } from './hesap/faaliyetler.js';
import { kadroAlanAdimi } from './hesap/kadroAlan.js';
import { sonucAdimi } from './hesap/sonuc.js';
import { tarihBeyanAdimi } from './hesap/tarihBeyan.js';

export const ADIMLAR = ['Kadro ve alan', 'Tarihler ve beyanlar', 'Akademik Çalışmalar', 'Sonuç'];

/**
 * Adımda ilerlemek için eksik olan alanların adları.
 * @param {number} adim
 * @param {any} aday
 */
export function eksikAlanlar(adim, aday) {
  const eksik = [];
  if (adim === 0) {
    if (!aday.kadro) eksik.push('Kadro');
    if (!aday.temelAlan) eksik.push('Temel alan');
  } else if (adim === 1) {
    if (!aday.doktoraTarihi) eksik.push('Doktora mezuniyet tarihi (başvurduğunuz alanla ilgili)');
    if (aday.kadro === 'PROFESOR' && !aday.docentlikTarihi) eksik.push('Doçentlik unvanını aldığınız tarih');
    if (aday.kadro === 'DR_OGR_YENIDEN' && !aday.sonAtamaTarihi) eksik.push('En son atama veya görev uzatma tarihi');
  }
  return eksik;
}

/**
 * Gereksinimi karşılanmamış ilk adım; hepsi hazırsa son adım.
 * @param {any} aday
 */
export function ulasilabilirSonAdim(aday) {
  const eksik = ADIMLAR.findIndex((_, adim) => eksikAlanlar(adim, aday).length > 0);
  return eksik === -1 ? ADIMLAR.length - 1 : eksik;
}

/** Kaydı tümden değiştiren eylemler: açık adım görünümü yeniden kurulur. */
const KAYIT_DEGISTIREN = new Set(['YUKLE', 'SIFIRLA', 'YENI_HESAP', 'TAZELE']);

/**
 * Dört adımlı hesap sihirbazı. Sihirbaz her açılışta 1. adımdan başlar; bir değişiklik gereksinimi bozarsa
 * (ör. JSON yüklemesi) adım ilk eksik adıma çekilir.
 * @param {{ depoSecenekleri?: Parameters<typeof kuralSetiDeposuOlustur>[0] }} [secenekler]
 */
export function baslat({ depoSecenekleri } = {}) {
  const kuralSetiDeposu = kuralSetiDeposuOlustur(depoSecenekleri);
  const surum = () => kuralSetiDeposu.durum.veri?.guncellenmeTarihi ?? null;
  const kayit = kayitDeposuOlustur(surum);

  const adimAlani = /** @type {HTMLElement} */ (document.getElementById('adim-icerigi'));
  const geri = /** @type {HTMLButtonElement} */ (document.getElementById('geri'));
  const ileri = /** @type {HTMLButtonElement} */ (document.getElementById('ileri'));
  const neden = /** @type {HTMLElement} */ (document.getElementById('ileri-nedeni'));
  const uyariAlani = /** @type {HTMLElement} */ (document.getElementById('surum-uyarisi'));
  const yuklemeHatasi = /** @type {HTMLElement} */ (document.getElementById('yukleme-hatasi'));
  const dosyaGirdisi = /** @type {HTMLInputElement} */ (document.getElementById('json-dosyasi'));
  const temizlePenceresi = /** @type {HTMLDialogElement} */ (document.getElementById('temizle-penceresi'));

  let istenenAdim = 0;
  let hazir = false;
  /** Başlangıç sayfasından taşınan uyarı bir kez okunur ve silinir. */
  /** @type {string|null} */
  let uyari = oturumDeposu.al(UYARI_ANAHTARI);
  oturumDeposu.sil(UYARI_ANAHTARI);
  /** @type {{ kok: HTMLElement, guncelle: (b: any) => void, yokEt?: () => void } | null} */
  let gorunum = null;
  let gorunumAdimi = -1;
  let yenidenKur = false;
  let sonUyariMetni = '';
  /** @type {{ durum: any, kuralSeti: any, sonuc: { rapor: any, hata: string|null } } | null} */
  let raporOnbellegi = null;

  const gosterge = adimGostergesiBagla(/** @type {HTMLOListElement} */ (document.getElementById('adim-gostergesi')), ADIMLAR, (sira) => adimaGit(sira));

  /** @param {number} sira */
  function adimaGit(sira) {
    istenenAdim = sira;
    ciz();
    adimAlani.focus({ preventScroll: true });
    // Kullanıcı aşağı kaydırmışsa yeni adım, adım göstergesi görünecek biçimde baştan gösterilir.
    if (adimAlani.getBoundingClientRect().top < 0) gosterge.kok.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
  }

  function rapor() {
    const { durum } = kayit;
    const { kuralSeti } = kuralSetiDeposu.durum;
    if (raporOnbellegi?.durum !== durum || raporOnbellegi?.kuralSeti !== kuralSeti) {
      raporOnbellegi = { durum, kuralSeti, sonuc: raporHesapla(kuralSeti, durum) };
    }
    return raporOnbellegi.sonuc;
  }

  const indir = () => jsonIndir(kayit.durum, surum());

  /** @param {number} adim */
  function gorunumKur(adim) {
    const b = baglam();
    if (adim === 0) return kadroAlanAdimi(b);
    if (adim === 1) return tarihBeyanAdimi(b);
    if (adim === 2) return faaliyetlerAdimi(b);
    return sonucAdimi(b);
  }

  function baglam() {
    const { veri, kuralSeti } = kuralSetiDeposu.durum;
    const { rapor: r, hata } = rapor();
    return {
      veri,
      kuralSeti,
      durum: kayit.durum,
      rapor: r,
      hata,
      gonder: kayit.gonder,
      jsonIndir: (/** @type {string|null} */ s) => jsonIndir(kayit.durum, s),
      onFaaliyetlereDon: () => adimaGit(2),
    };
  }

  /**
   * Çizim hatasını yakalar: bozuk bir kayıt sayfayı her açılışta patlatmasın diye kullanıcıya sıfırlama sunulur.
   */
  function ciz() {
    try {
      cizIc();
    } catch {
      gorunum?.yokEt?.();
      gorunum = null;
      gorunumAdimi = -1;
      adimAlani.replaceChildren(
        uyariKutusu({
          tur: 'hata',
          icerik: 'Kayıt okunamadı, sıfırlamak ister misiniz?',
          eylem: {
            etiket: 'Kaydı sıfırla',
            calistir: () => {
              uyari = null;
              istenenAdim = 0;
              kayit.gonder({ tur: 'SIFIRLA' });
              ciz();
            },
          },
        }),
      );
      geri.disabled = true;
      ileri.disabled = true;
    }
  }

  function cizIc() {
    if (!hazir) return;
    const { veri } = kuralSetiDeposu.durum;
    const { durum } = kayit;
    const { aday } = durum;

    const sinir = ulasilabilirSonAdim(aday);
    if (istenenAdim > sinir) istenenAdim = sinir;
    const adim = istenenAdim;
    const sonAdim = adim === ADIMLAR.length - 1;
    const eksik = eksikAlanlar(adim, aday);

    // Kayıt başka bir kural seti sürümüyle düzenlenmişse uyarılır; kapatmak ya da düzenlemek damgayı yeniler.
    const surumEski = Boolean(veri?.guncellenmeTarihi && durum.kuralSetiGuncellenme && durum.kuralSetiGuncellenme !== veri.guncellenmeTarihi);
    const gorunenUyari = uyari ?? (surumEski ? SURUM_UYARISI : null);
    if ((gorunenUyari ?? '') !== sonUyariMetni) {
      sonUyariMetni = gorunenUyari ?? '';
      uyariAlani.replaceChildren(
        ...(gorunenUyari
          ? [
              uyariKutusu({
                tur: 'uyari',
                icerik: gorunenUyari,
                onKapat: () => {
                  uyari = null;
                  kayit.gonder({ tur: 'SURUM_DAMGALA' });
                  ciz();
                },
              }),
            ]
          : []),
      );
      uyariAlani.hidden = !gorunenUyari;
    }

    gosterge.guncelle(adim);

    if (!gorunum || gorunumAdimi !== adim || yenidenKur) {
      gorunum?.yokEt?.();
      gorunum = gorunumKur(adim);
      gorunumAdimi = adim;
      yenidenKur = false;
      adimAlani.replaceChildren(gorunum.kok);
    } else {
      gorunum.guncelle(baglam());
    }

    geri.disabled = adim === 0;
    neden.textContent = !sonAdim && eksik.length > 0 ? `Devam etmek için gerekli: ${eksik.join(', ')}` : '';
    ileri.disabled = sonAdim || eksik.length > 0;
    if (eksik.length > 0) ileri.setAttribute('aria-describedby', 'ileri-nedeni');
    else ileri.removeAttribute('aria-describedby');
  }

  geri.addEventListener('click', () => {
    if (istenenAdim > 0) adimaGit(istenenAdim - 1);
  });
  ileri.addEventListener('click', () => {
    const sinir = ulasilabilirSonAdim(kayit.durum.aday);
    if (istenenAdim < sinir) adimaGit(istenenAdim + 1);
  });

  menuBagla(
    /** @type {HTMLButtonElement} */ (document.getElementById('hesap-menusu-dugmesi')),
    /** @type {HTMLElement} */ (document.getElementById('hesap-menusu')),
    {
      indir,
      yukle: () => dosyaGirdisi.click(),
      temizle: () => pencereAc(temizlePenceresi),
    },
  );

  dosyaGirdisi.addEventListener('change', async () => {
    const dosya = dosyaGirdisi.files?.[0];
    dosyaGirdisi.value = '';
    if (!dosya) return;
    try {
      const sonuc = await jsonYukle(kayit, dosya, surum());
      yuklemeHatasi.hidden = true;
      yuklemeHatasi.replaceChildren();
      uyari = sonuc.uyari;
      ciz();
    } catch {
      yuklemeHatasi.replaceChildren(
        uyariKutusu({
          tur: 'hata',
          icerik: 'Dosya okunamadı',
          onKapat: () => {
            yuklemeHatasi.hidden = true;
            yuklemeHatasi.replaceChildren();
          },
        }),
      );
      yuklemeHatasi.hidden = false;
    }
  });

  document.getElementById('temizle-vazgec')?.addEventListener('click', () => pencereKapat(temizlePenceresi));
  document.getElementById('temizle-onay')?.addEventListener('click', () => {
    pencereKapat(temizlePenceresi);
    kayit.gonder({ tur: 'SIFIRLA' });
    uyari = null;
    istenenAdim = 0;
    ciz();
  });

  kayit.abone((_durum, eylem) => {
    if (KAYIT_DEGISTIREN.has(eylem.tur)) yenidenKur = true;
    ciz();
  });
  kayitSenkronla(kayit);
  altCubukYuksekliginiIzle(document.querySelector('.alt-cubuk'));

  kabuguBagla(kuralSetiDeposu, () => {
    // Kural seti ilk kez geldiğinde ya da arka planda değiştiğinde görünüm yeni veriyle kurulur.
    if (hazir) yenidenKur = gorunumAdimi !== 2;
    hazir = true;
    ciz();
  });
  kuralSetiDeposu.dinle();
  const yuklendi = kuralSetiDeposu.yukle();
  return { kuralSetiDeposu, kayit, hazir: yuklendi };
}

// Tarayıcıda sayfa yüklenince başlar; testler baslat()'ı kendileri çağırır.
if (!(/** @type {any} */ (globalThis).OTOMATIK_BASLATMA_KAPALI)) baslat();
