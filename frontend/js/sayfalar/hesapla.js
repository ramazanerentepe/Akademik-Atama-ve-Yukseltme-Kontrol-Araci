// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { kuralSetiDeposuOlustur } from '../api.js';
import { basvuruCubuguBagla } from '../bilesenler/basvuruCubugu.js';
import { altCubukYuksekliginiIzle } from '../bilesenler/altCubuk.js';
import { adimGostergesiBagla } from '../bilesenler/adimGostergesi.js';
import { kabuguBagla } from '../bilesenler/kabuk.js';
import { menuBagla } from '../bilesenler/menu.js';
import { pencereAc, pencereKapat } from '../bilesenler/pencere.js';
import { uyariKutusu } from '../bilesenler/uyari.js';
import { beyanBilgisi } from '../hesap/etiketler.js';
import { raporHesapla } from '../hesap/hesap.js';
import { faaliyetTarihSiniri } from '../hesap/formAlanlari.js';
import { adayTarihSiniri, tarihHatasi } from '../hesap/tarihSinirlari.js';
import { jsonIndir, jsonYukle, UYARI_ANAHTARI } from '../jsonDosya.js';
import { kayitDeposuOlustur, kayitSenkronla, SURUM_UYARISI } from '../kayit.js';
import { profilDeposuOlustur } from '../profiller.js';
import { oturumDeposu } from '../yardimcilar.js';
import { faaliyetlerAdimi } from './hesap/faaliyetler.js';
import { kadroAlanAdimi } from './hesap/kadroAlan.js';
import { sonucAdimi } from './hesap/sonuc.js';
import { tarihBeyanAdimi } from './hesap/tarihBeyan.js';

export const ADIMLAR = ['Kadro ve alan', 'Tarihler ve beyanlar', 'Faaliyetler', 'Sonuç'];

/**
 * Adımda ilerlemek için eksik olan alanların adları. Sınır dışındaki tarih (dosyadan gelmiş ya da doktora tarihi
 * sonradan değişmiş olabilir) eksik sayılır.
 * @param {number} adim
 * @param {any} aday
 * @param {any[]} [faaliyetler]
 * @param {any[]} [turler] kural setindeki faaliyet türleri
 */
export function eksikAlanlar(adim, aday, faaliyetler = [], turler = []) {
  /** @param {'doktoraTarihi'|'docentlikTarihi'|'sonAtamaTarihi'} alan @param {string} ad */
  const tarihEkle = (alan, ad) => {
    if (!aday[alan]) eksik.push(ad);
    else if (tarihHatasi(aday[alan], adayTarihSiniri(alan, aday))) eksik.push(`${ad} (geçersiz)`);
  };
  /** @type {string[]} */
  const eksik = [];
  if (adim === 0) {
    if (!aday.kadro) eksik.push('Kadro');
    if (!aday.temelAlan) eksik.push('Temel alan');
  } else if (adim === 1) {
    tarihEkle('doktoraTarihi', 'Doktora tarihi');
    if (aday.kadro === 'PROFESOR') tarihEkle('docentlikTarihi', 'Doçentlik tarihi');
    if (aday.kadro === 'DR_OGR_YENIDEN') tarihEkle('sonAtamaTarihi', 'Son atama tarihi');
  } else if (adim === 2) {
    const tur = new Map(turler.map((t) => [t.kod, t]));
    const sayi = faaliyetler.filter((f) => tarihHatasi(f.tarih, faaliyetTarihSiniri(tur.get(f.kod), aday))).length;
    if (sayi > 0) eksik.push(`tarihi geçersiz ${sayi} faaliyeti düzeltmek`);
  }
  return eksik;
}

/**
 * Yalnız 2. adımdaki beyanlarla sağlanabilen koşul mu? (beyan koşulu, bütün seçenekleri beyan olan koşul
 * ya da atama yılı beyanı / açıklaması girilmemiş koşul)
 * @param {any} sonuc
 * @returns {boolean}
 */
function beyanKosuluMu(sonuc) {
  if (sonuc.detay?.beyanKodu || sonuc.detay?.esikCarpaniEksik || sonuc.detay?.detayEksikleri?.length > 0) return true;
  const altlar = sonuc.altSonuclar ?? [];
  return altlar.length > 0 && altlar.every(beyanKosuluMu);
}

/**
 * Adımda ilerlemeyi engelleyen, sağlanmamış koşullar: 2. adımda beyan koşulları, 3. adımda bütün koşullar.
 * Rapor yoksa (hesaplama hatası) engel çıkmaz; hata Sonuç adımında gösterilir.
 * @param {number} adim
 * @param {any|null} rapor
 * @returns {string[]} kullanıcıya yazılacak adlar
 */
export function eksikKosullar(adim, rapor) {
  if (!rapor || (adim !== 1 && adim !== 2)) return [];
  const eksik = rapor.kosulSonuclari.filter((/** @type {any} */ k) => !k.saglandi && (adim === 2 || beyanKosuluMu(k)));
  return [
    ...new Set(
      eksik.map((/** @type {any} */ k) => {
        const ad = adim === 1 ? beyanBilgisi(k.detay?.beyanKodu ?? k.detay?.carpanBeyani ?? (k.detay?.esikCarpaniEksik ? 'ATAMA_YIL' : ''))?.etiket : undefined;
        return ad ? `${ad} (Madde ${k.maddeNo})` : `Madde ${k.maddeNo}`;
      }),
    ),
  ];
}

/**
 * Gereksinimi karşılanmamış ilk adım (eksik alan ya da sağlanmamış koşul); hepsi hazırsa son adım.
 * @param {any} aday
 * @param {any|null} [rapor]
 * @param {any[]} [faaliyetler]
 * @param {any[]} [turler]
 */
export function ulasilabilirSonAdim(aday, rapor = null, faaliyetler = [], turler = []) {
  const eksik = ADIMLAR.findIndex((_, adim) => eksikAlanlar(adim, aday, faaliyetler, turler).length > 0 || eksikKosullar(adim, rapor).length > 0);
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

    const guncelRapor = rapor().rapor;
    const sinir = ulasilabilirSonAdim(aday, guncelRapor, durum.faaliyetler, veri?.faaliyetTurleri);
    if (istenenAdim > sinir) istenenAdim = sinir;
    const adim = istenenAdim;
    const sonAdim = adim === ADIMLAR.length - 1;
    const eksik = eksikAlanlar(adim, aday, durum.faaliyetler, veri?.faaliyetTurleri);
    const kosullar = eksikKosullar(adim, guncelRapor);
    const kilitli = eksik.length > 0 || kosullar.length > 0;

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
    neden.textContent = [
      eksik.length > 0 && `Devam etmek için gerekli: ${eksik.join(', ')}`,
      kosullar.length > 0 && `Sağlanması gereken koşullar: ${kosullar.join(', ')}`,
    ]
      .filter(Boolean)
      .join(' · ');
    ileri.disabled = sonAdim || kilitli;
    if (kilitli) ileri.setAttribute('aria-describedby', 'ileri-nedeni');
    else ileri.removeAttribute('aria-describedby');
  }

  geri.addEventListener('click', () => {
    if (istenenAdim > 0) adimaGit(istenenAdim - 1);
  });
  ileri.addEventListener('click', () => {
    const sinir = ulasilabilirSonAdim(kayit.durum.aday, rapor().rapor, kayit.durum.faaliyetler, kuralSetiDeposu.durum.veri?.faaliyetTurleri);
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
