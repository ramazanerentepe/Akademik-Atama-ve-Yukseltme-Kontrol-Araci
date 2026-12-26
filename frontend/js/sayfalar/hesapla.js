// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { kuralSetiDeposuOlustur } from '../api.js';
import { basvuruCubuguBagla } from '../bilesenler/basvuruCubugu.js';
import { altCubukYuksekliginiIzle } from '../bilesenler/altCubuk.js';
import { adimGostergesiBagla } from '../bilesenler/adimGostergesi.js';
import { eksikUyarisiBagla } from '../bilesenler/eksikUyarisi.js';
import { kabuguBagla } from '../bilesenler/kabuk.js';
import { menuBagla } from '../bilesenler/menu.js';
import { pencereAc, pencereKapat } from '../bilesenler/pencere.js';
import { uyariKutusu } from '../bilesenler/uyari.js';
import { adimEksikleri, eksikAdlari } from '../hesap/eksikler.js';
import { raporHesapla } from '../hesap/hesap.js';
import { jsonIndir, jsonYukle, UYARI_ANAHTARI } from '../jsonDosya.js';
import { kayitDeposuOlustur, kayitSenkronla, SURUM_UYARISI } from '../kayit.js';
import { profilDeposuOlustur } from '../profiller.js';
import { el, oturumDeposu } from '../yardimcilar.js';
import { faaliyetlerAdimi } from './hesap/faaliyetler.js';
import { kadroAlanAdimi } from './hesap/kadroAlan.js';
import { sonucAdimi } from './hesap/sonuc.js';
import { tarihBeyanAdimi } from './hesap/tarihBeyan.js';

export const ADIMLAR = ['Kadro ve alan', 'Tarihler ve beyanlar', 'Faaliyetler', 'Sonuç'];

/**
 * Gidilebilecek son adım: eksiği olup "eksik olarak devam et" denmemiş ilk adım; yoksa son adım. Kadro ve
 * temel alan eksikken ilerlenemez (hangi koşulların aranacağı bunlara bağlıdır).
 * @param {import('../hesap/eksikler.js').EksikGirdisi} girdi
 * @param {Set<number>} [onaylanan] eksik geçilmesi onaylanan adımlar
 */
export function ulasilabilirSonAdim(girdi, onaylanan = new Set()) {
  const duran = ADIMLAR.findIndex((_, adim) => (adim === 0 || !onaylanan.has(adim)) && adimEksikleri(adim, girdi).length > 0);
  return duran === -1 ? ADIMLAR.length - 1 : duran;
}

/** Kaydı tümden değiştiren eylemler: açık adım görünümü yeniden kurulur. */
const KAYIT_DEGISTIREN = new Set(['YUKLE', 'SIFIRLA', 'YENI_HESAP', 'TAZELE']);

/**
 * Dört adımlı hesap sihirbazı. Sihirbaz her açılışta 1. adımdan başlar. Eksiği olan adımdan ilk kez ilerlenirken
 * sorulur; onaylanırsa eksik devam edilir ve geçilen adımların eksikleri üstteki uyarıda listelenir. Başka bir
 * hesap yüklenince onaylar silinir ve adım ilk eksik adıma çekilir.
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

  const cubuk = basvuruCubuguBagla(/** @type {HTMLElement} */ (document.getElementById('basvuru-cubugu')), profilDeposuOlustur(kayit), (oldu) => {
    yuklemeHatasi.hidden = oldu;
    yuklemeHatasi.replaceChildren(
      ...(oldu ? [] : [uyariKutusu({ tur: 'hata', icerik: 'Başvuru değiştirilemedi: tarayıcı deposu dolu olabilir. Verilerinizi JSON olarak indirin.' })]),
    );
    if (!oldu) {
      cubuk.guncelle();
      return;
    }
    // Başka başvuruya geçince sihirbaz baştan başlar; önceki başvurunun uyarısı taşınmaz.
    uyari = null;
    istenenAdim = 0;
    ciz();
  });

  const eksikUyariAlani = /** @type {HTMLElement} */ (document.getElementById('eksik-uyarisi'));
  const eksikPenceresi = /** @type {HTMLDialogElement} */ (document.getElementById('eksik-penceresi'));
  const eksikUyarisi = eksikUyarisiBagla(eksikUyariAlani, ADIMLAR, eksigeGit);
  /** Eksik geçilmesi onaylanan adımlar; her adım için bir kez sorulur. @type {Set<number>} */
  const onaylanan = new Set();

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
    const ust = eksikUyariAlani.hidden ? gosterge.kok : eksikUyariAlani;
    if (adimAlani.getBoundingClientRect().top < 0) ust.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
  }

  /**
   * Eksiğin bulunduğu adıma geçer, alanını ortalar ve odağı içine verir.
   * @param {import('../hesap/eksikler.js').Eksik} eksik
   */
  function eksigeGit(eksik) {
    adimaGit(eksik.adim);
    const yer = /** @type {HTMLElement|null} */ ([...adimAlani.querySelectorAll('[data-hedef]')].find((o) => /** @type {HTMLElement} */ (o).dataset.hedef === eksik.hedef) ?? null);
    if (!yer) return;
    // Dar ekranda koşullar kapalı canlı özettedir.
    const kapali = yer.closest('details');
    if (kapali) kapali.open = true;
    yer.scrollIntoView?.({ block: 'center' });
    const odak = /** @type {HTMLElement|null} */ (yer.querySelector('input:not([disabled]), select, textarea, button, [tabindex="0"]'));
    odak?.focus({ preventScroll: true });
  }

  /** @returns {import('../hesap/eksikler.js').EksikGirdisi} */
  const eksikGirdisi = () => ({
    aday: kayit.durum.aday,
    rapor: rapor().rapor,
    faaliyetler: kayit.durum.faaliyetler,
    turler: kuralSetiDeposu.durum.veri?.faaliyetTurleri,
  });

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
      eksikSayisi: ADIMLAR.reduce((n, _, adim) => n + adimEksikleri(adim, eksikGirdisi()).length, 0),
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

    const girdi = eksikGirdisi();
    const sinir = ulasilabilirSonAdim(girdi, onaylanan);
    if (istenenAdim > sinir) istenenAdim = sinir;
    const adim = istenenAdim;
    const sonAdim = adim === ADIMLAR.length - 1;
    const eksik = adimEksikleri(adim, girdi);
    const oncekiler = ADIMLAR.slice(0, adim).flatMap((_, onceki) => adimEksikleri(onceki, girdi));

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
    eksikUyarisi.guncelle(oncekiler);
    // Sonuç adımına girince eksikler toplu olarak açık gelir; diğer adımlarda kapalıdır.
    eksikUyariAlani.classList.toggle('eksik-uyarisi--tam', sonAdim);
    if (gorunumAdimi !== adim) eksikUyarisi.ayarla(sonAdim && oncekiler.length > 0);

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
    neden.textContent = eksik.length > 0 ? `${adim === 0 ? 'Devam etmek için gerekli' : 'Eksik'}: ${eksikAdlari(eksik).join(', ')}` : '';
    ileri.disabled = sonAdim || (adim === 0 && eksik.length > 0);
    if (eksik.length > 0) ileri.setAttribute('aria-describedby', 'ileri-nedeni');
    else ileri.removeAttribute('aria-describedby');
  }

  /** Eksiği olan adımdan ilk kez ilerlenirken sorar. @param {import('../hesap/eksikler.js').Eksik[]} eksik */
  function eksikSor(eksik) {
    document.getElementById('eksik-pencere-listesi')?.replaceChildren(...eksikAdlari(eksik).map((ad) => el('li', { metin: ad })));
    pencereAc(eksikPenceresi);
  }
  document.getElementById('eksik-don')?.addEventListener('click', () => pencereKapat(eksikPenceresi));
  document.getElementById('eksik-devam')?.addEventListener('click', () => {
    onaylanan.add(istenenAdim);
    pencereKapat(eksikPenceresi);
    adimaGit(istenenAdim + 1);
  });

  geri.addEventListener('click', () => {
    if (istenenAdim > 0) adimaGit(istenenAdim - 1);
  });
  ileri.addEventListener('click', () => {
    const eksik = adimEksikleri(istenenAdim, eksikGirdisi());
    if (eksik.length > 0 && !onaylanan.has(istenenAdim)) {
      if (istenenAdim > 0) eksikSor(eksik);
      return;
    }
    if (istenenAdim < ADIMLAR.length - 1) adimaGit(istenenAdim + 1);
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
    // Başka bir hesaba geçildi; eksik devam onayları önceki hesaba aittir (TAZELE aynı hesabın başka sekmedeki halidir).
    if (KAYIT_DEGISTIREN.has(eylem.tur) && eylem.tur !== 'TAZELE') onaylanan.clear();
    cubuk.guncelle();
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
