// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { describe, expect, it, vi } from 'vitest';
import { KuralSeti } from '../../frontend/js/hesaplama/index.js';
import { raporHesapla } from '../../frontend/js/hesap/hesap.js';
import { baslangicDurumu } from '../../frontend/js/kayit.js';
import { adimEksikleri, eksikAdlari } from '../../frontend/js/hesap/eksikler.js';
import { baslat, ulasilabilirSonAdim } from '../../frontend/js/sayfalar/hesapla.js';
import {
  acikPencere, alan, alanVarMi, bekleyene, dosyaSec, dugme, dugmeVarMi, erisilebilirAciklama, fetchKur, kayitOku,
  kayitYaz, kuralSeti as kuralSetiJson, metinBul, ornekKayit, sayfaYukle, TAM_BEYANLAR, yaz,
} from './yardimcilar/ortam.js';

async function ac() {
  fetchKur();
  sayfaYukle('hesapla');
  const sayfa = baslat({ depoSecenekleri: { tekrar: 0 } });
  await sayfa.hazir;
  return sayfa;
}

const ileri = () => document.getElementById('ileri');
const geri = () => document.getElementById('geri');
const neden = () => document.getElementById('ileri-nedeni').textContent;
const adimAdlari = () => [...document.querySelectorAll('#adim-gostergesi li')].map((li) => li.textContent.replace(/^\s*\d?/, '').trim());
const etkinAdim = () => document.querySelector('#adim-gostergesi [aria-current="step"]')?.textContent.replace(/^\d/, '').trim();

function menuAc() {
  dugme('Hesap').click();
  expect(document.getElementById('hesap-menusu').hidden).toBe(false);
}

const veriEsik = () => kuralSetiJson.kosullar.find((k) => k.parametreler?.esikCarpaniBeyan === 'ATAMA_YIL').parametreler.esik;

describe('Hesap sihirbazı', () => {
  it('dört adımı, gizlilik notunu ve Hesap menüsünü gösterir', async () => {
    await ac();
    expect(adimAdlari()).toEqual(['Kadro ve alan', 'Tarihler ve beyanlar', 'Faaliyetler', 'Sonuç']);
    expect(etkinAdim()).toBe('Kadro ve alan');
    expect(metinBul(/Veriler yalnızca bu tarayıcıda/).length).toBeGreaterThan(0);
    const menuDugmesi = dugme('Hesap');
    expect(menuDugmesi.getAttribute('aria-haspopup')).toBe('menu');
    expect(menuDugmesi.getAttribute('aria-expanded')).toBe('false');
    menuAc();
    expect(menuDugmesi.getAttribute('aria-expanded')).toBe('true');
    for (const ad of ['JSON indir', 'JSON yükle', 'Verileri temizle']) expect(dugmeVarMi(ad)).toBe(true);
    expect(document.activeElement.textContent.trim()).toBe('JSON indir');
  });

  it('menü Esc ile kapanır ve odak düğmeye döner', async () => {
    await ac();
    menuAc();
    document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(document.getElementById('hesap-menusu').hidden).toBe(true);
    expect(document.activeElement).toBe(dugme('Hesap'));
  });

  it('JSON indir menü öğesi indirir ve menüyü kapatır', async () => {
    const indir = vi.fn(() => 'blob:x');
    URL.createObjectURL = indir;
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    await ac();
    menuAc();
    dugme('JSON indir').click();
    expect(indir).toHaveBeenCalledTimes(1);
    expect(document.getElementById('hesap-menusu').hidden).toBe(true);
  });

  it('kadro ve alan seçilmeden "İleri" pasiftir; neden eksik alanları adlandırır ve açıklamadır', async () => {
    await ac();
    expect(ileri().disabled).toBe(true);
    expect(neden()).toBe('Devam etmek için gerekli: Kadro, Temel alan');
    dugme('Doçent').click();
    expect(ileri().disabled).toBe(true);
    expect(neden()).toBe('Devam etmek için gerekli: Temel alan');
    expect(erisilebilirAciklama(ileri())).toBe('Devam etmek için gerekli: Temel alan');
    dugme('Mühendislik').click();
    expect(ileri().disabled).toBe(false);
    expect(neden()).toBe('');
    expect(ileri().hasAttribute('aria-describedby')).toBe(false);
    ileri().click();
    expect(neden()).toMatch(/^Eksik: Doktora tarihi, Madde 7, /);
  });

  it('kart seçimi aria-pressed ile yansır; seçim değişince eskisi bırakılır', async () => {
    await ac();
    const docent = dugme('Doçent');
    const profesor = dugme('Profesör');
    expect(docent.getAttribute('aria-pressed')).toBe('false');
    docent.click();
    expect(docent.getAttribute('aria-pressed')).toBe('true');
    profesor.click();
    expect(docent.getAttribute('aria-pressed')).toBe('false');
    expect(profesor.getAttribute('aria-pressed')).toBe('true');
    expect(erisilebilirAciklama(docent)).toBe('Madde 11 / 12 koşulları');
  });

  it('profesörde eksik tarihlerin hepsi nedende yazar', async () => {
    await ac();
    dugme('Profesör').click();
    dugme('Mühendislik').click();
    ileri().click();
    expect(neden()).toMatch(/^Eksik: Doktora tarihi, Doçentlik tarihi, Madde 7, /);
  });

  it('beyanda kısa etiket ve birim görünür, tam koşul metni ipucundadır; onaylar anahtardır', async () => {
    await ac();
    dugme('Doçent').click();
    dugme('Mühendislik').click();
    ileri().click();
    yaz(alan('Sınav'), 'YDS');
    const kutu = alan('YDS puanı').closest('.alan__kutu');
    expect(kutu.textContent).toContain('puan');
    const ipucu = dugme('Yabancı dil sınavı: açıklama', kutu.closest('fieldset'));
    expect(erisilebilirAciklama(ipucu)).toMatch(/Merkezi yabancı dil sınavından/);
    expect(document.getElementById(ipucu.getAttribute('aria-describedby')).getAttribute('role')).toBe('tooltip');

    const anahtar = alan(/Ders verme ya da tez yönetimi/);
    expect(anahtar.getAttribute('role')).toBe('switch');
    expect(anahtar.checked).toBe(false);
    anahtar.click();
    expect(anahtar.checked).toBe(true);
    expect(kayitOku().aday.beyanlar.DERS_VEYA_TEZ).toBe(true);
    const grup = anahtar.closest('[role="group"]');
    expect(grup.getAttribute('aria-label')).toBe('Ders verme ya da tez yönetimi');
    expect(erisilebilirAciklama(dugme('Ders verme ya da tez yönetimi: açıklama', grup))).toMatch(/asıl tez danışmanı/);
  });

  it('sayısal beyan Number olarak, boş değer undefined olarak kaydedilir', async () => {
    await ac();
    dugme('Doçent').click();
    dugme('Mühendislik').click();
    ileri().click();
    yaz(alan('Sınav'), 'YDS');
    yaz(alan('YDS puanı'), '72');
    expect(kayitOku().aday.beyanlar.DIL_PUANI).toBe(72);
    yaz(alan('YDS puanı'), '');
    expect(kayitOku().aday.beyanlar.DIL_PUANI).toBeUndefined();
  });

  it('tamamlanan adıma tıklayınca geri dönülür', async () => {
    await ac();
    dugme('Doçent').click();
    dugme('Mühendislik').click();
    ileri().click();
    expect(etkinAdim()).toBe('Tarihler ve beyanlar');
    dugme('Kadro ve alan').click();
    expect(dugme('Doçent').getAttribute('aria-pressed')).toBe('true');
    expect(etkinAdim()).toBe('Kadro ve alan');
  });

  it('doçent + MUH: 2. adımda dil sınavı var, doçentlik/son atama yok; doktora tarihi eksik sayılır', async () => {
    await ac();
    dugme('Doçent').click();
    dugme('Mühendislik').click();
    ileri().click();
    expect(alanVarMi('Sınav')).toBe(true);
    expect(alanVarMi(/Doçentlik tarihi/)).toBe(false);
    expect(alanVarMi(/Son atama tarihi/)).toBe(false);
    expect(neden()).toContain('Doktora tarihi');
    yaz(alan(/Doktora tarihi/), '2015-06-01');
    expect(neden()).not.toContain('Doktora tarihi');
  });

  it('PROFESOR için doçentlik tarihi zorunludur', async () => {
    await ac();
    dugme('Profesör').click();
    dugme('Mühendislik').click();
    ileri().click();
    yaz(alan(/Doktora tarihi/), '2015-06-01');
    const docentlik = alan(/Doçentlik tarihi/);
    expect(docentlik.required).toBe(true);
    expect(neden()).toContain('Doçentlik tarihi');
    yaz(docentlik, '2019-03-01');
    expect(neden()).not.toContain('Doçentlik tarihi');
  });

  it('DR_OGR_YENIDEN için son atama tarihi (zorunlu), yardım metni ve ATAMA_YIL alanı görünür', async () => {
    await ac();
    dugme('Dr. Öğretim Üyesi (yeniden atama)').click();
    dugme('Mühendislik').click();
    ileri().click();
    yaz(alan(/Doktora tarihi/), '2015-06-01');
    const son = alan(/Son atama tarihi/);
    expect(son.required).toBe(true);
    expect(erisilebilirAciklama(son)).toBe('Madde 8 yalnız bu tarihten sonraki faaliyetleri sayar');
    expect(alanVarMi('Son atamadan bu yana süre')).toBe(true);
    const esik = veriEsik();
    expect(metinBul(`Her yıllık atama süresi için ${esik} puan aranır`).length).toBe(1);
    expect(erisilebilirAciklama(dugme('Son atamadan bu yana süre: açıklama'))).toMatch(new RegExp(`en az ${esik} puan aranır`));
    expect(neden()).toContain('Son atama tarihi');
    yaz(son, '2022-09-01');
    expect(neden()).toBe('Eksik: Son atamadan bu yana süre (Madde 8)');
    yaz(alan('Son atamadan bu yana süre'), '4');
    expect(neden()).not.toBe(''); // açıklama zorunlu
    yaz(alan('Açıklama'), '2022’den beri');
    expect(neden()).toBe('');
    expect(ileri().disabled).toBe(false);
  });

  it('girilen değerler sayfa yeniden açılınca korunur; sihirbaz 1. adımdan başlar', async () => {
    await ac();
    dugme('Doçent').click();
    dugme('Mühendislik').click();
    ileri().click();
    yaz(alan(/Doktora tarihi/), '2015-06-01');
    yaz(alan('Sınav'), 'YDS');
    yaz(alan('Sınav tarihi'), '2026-04-05');
    yaz(alan('YDS puanı'), '72');

    await ac();
    expect(etkinAdim()).toBe('Kadro ve alan');
    expect(dugme('Doçent').getAttribute('aria-pressed')).toBe('true');
    expect(dugme('Mühendislik').getAttribute('aria-pressed')).toBe('true');
    ileri().click();
    expect(alan(/Doktora tarihi/).value).toBe('2015-06-01');
    expect(alan('Sınav').value).toBe('YDS');
    expect(alan('Sınav tarihi').value).toBe('2026-04-05');
    expect(alan('YDS puanı').value).toBe('72');
  });

  it('Geri düğmesi önceki adıma döner', async () => {
    await ac();
    expect(geri().disabled).toBe(true);
    dugme('Doçent').click();
    dugme('Mühendislik').click();
    ileri().click();
    geri().click();
    expect(dugme('Doçent').getAttribute('aria-pressed')).toBe('true');
  });

  it('son adımda İleri pasiftir ve neden yazmaz', async () => {
    kayitYaz({ ...ornekKayit('01-docent-muhendislik-tam'), kuralSetiGuncellenme: kuralSetiJson.guncellenmeTarihi });
    await ac();
    ileri().click();
    ileri().click();
    ileri().click();
    expect(etkinAdim()).toBe('Sonuç');
    expect(ileri().disabled).toBe(true);
    expect(neden()).toBe('');
  });
});

describe('Kural seti sürüm uyarısı', () => {
  const UYARI = /farklı bir kural seti sürümüyle oluşturulmuş/;
  const depola = (damga) =>
    kayitYaz({ surum: 1, kuralSetiGuncellenme: damga, aday: { kadro: 'DOCENT', temelAlan: 'MUH', doktoraTarihi: '2015-06-01' }, faaliyetler: [] });
  const uyariMetni = () => (document.getElementById('surum-uyarisi').hidden ? '' : document.getElementById('surum-uyarisi').textContent);

  it('kayıtlı damga güncel sürümden farklıysa açılışta uyarır; kapatınca damga yenilenir', async () => {
    depola('2020-01-01T00:00:00.000Z');
    await ac();
    expect(uyariMetni()).toMatch(UYARI);
    dugme('Kapat', document.getElementById('surum-uyarisi')).click();
    expect(uyariMetni()).toBe('');
    expect(kayitOku().kuralSetiGuncellenme).toBe(kuralSetiJson.guncellenmeTarihi);
    await ac();
    expect(uyariMetni()).toBe('');
  });

  it('bir sonraki düzenleme uyarıyı kaldırır ve damgayı yeniler', async () => {
    depola('2020-01-01T00:00:00.000Z');
    await ac();
    expect(uyariMetni()).toMatch(UYARI);
    dugme('Mimarlık, Sosyal, Beşeri, İdari ve Sağlık Bilimleri').click();
    expect(uyariMetni()).toBe('');
    expect(kayitOku().kuralSetiGuncellenme).toBe(kuralSetiJson.guncellenmeTarihi);
  });

  it('damga güncel sürümle aynıysa ya da hiç yoksa uyarmaz', async () => {
    depola(kuralSetiJson.guncellenmeTarihi);
    await ac();
    expect(uyariMetni()).toBe('');
    depola(null);
    await ac();
    expect(uyariMetni()).toBe('');
  });

  it('başlangıç sayfasından taşınan uyarı bir kez okunur ve silinir', async () => {
    sessionStorage.setItem('akademik-puan-uyari', 'Sürüm farkı uyarısı');
    await ac();
    expect(uyariMetni()).toBe('Sürüm farkı uyarısı');
    expect(sessionStorage.getItem('akademik-puan-uyari')).toBeNull();
  });

  it('JSON yüklemeden gelen uyarı tek bir uyarı olarak görünür', async () => {
    await ac();
    dosyaSec(
      document.getElementById('json-dosyasi'),
      JSON.stringify({ surum: 1, kuralSetiGuncellenme: '2020-01-01T00:00:00.000Z', aday: { kadro: 'DOCENT' }, faaliyetler: [] }),
    );
    await bekleyene(() => uyariMetni());
    expect(metinBul(UYARI)).toHaveLength(1);
  });
});

describe('Verileri temizle', () => {
  it('onay sorar; Vazgeç değiştirmez, Temizle verileri siler ve 1. adıma döner', async () => {
    await ac();
    dugme('Doçent').click();
    dugme('Mühendislik').click();
    ileri().click();
    yaz(alan(/Doktora tarihi/), '2015-06-01');

    menuAc();
    dugme('Verileri temizle').click();
    const kutu = acikPencere();
    expect(kutu.textContent).toContain('JSON indirmediyseniz girdiğiniz veriler silinir.');
    dugme('Vazgeç', kutu).click();
    expect(acikPencere()).toBeNull();
    expect(alan(/Doktora tarihi/).value).toBe('2015-06-01');

    menuAc();
    dugme('Verileri temizle').click();
    dugme('Temizle', acikPencere()).click();
    expect(acikPencere()).toBeNull();
    expect(dugme('Doçent').getAttribute('aria-pressed')).toBe('false');
    expect(dugme('Mühendislik').getAttribute('aria-pressed')).toBe('false');
    expect(ileri().disabled).toBe(true);
    expect(kayitOku().aday.kadro).toBeNull();
  });
});

describe('JSON yükle (sihirbaz)', () => {
  it('yüklenince adım ilk eksik gereksinimin adımına çekilir', async () => {
    kayitYaz({ surum: 1, kuralSetiGuncellenme: kuralSetiJson.guncellenmeTarihi, aday: { kadro: 'DOCENT', temelAlan: 'MUH', doktoraTarihi: '2015-06-01', beyanlar: TAM_BEYANLAR }, faaliyetler: [] });
    await ac();
    ileri().click();
    ileri().click();
    expect(etkinAdim()).toBe('Faaliyetler');
    dosyaSec(
      document.getElementById('json-dosyasi'),
      JSON.stringify({ surum: 1, kuralSetiGuncellenme: kuralSetiJson.guncellenmeTarihi, aday: { kadro: 'DOCENT', temelAlan: 'MUH' }, faaliyetler: [] }),
    );
    await bekleyene(() => etkinAdim() === 'Tarihler ve beyanlar');
    expect(alan(/Doktora tarihi/).value).toBe('');
  });

  it('bozuk dosyada kapatılabilir "Dosya okunamadı" görünür', async () => {
    await ac();
    dosyaSec(document.getElementById('json-dosyasi'), '{bozuk');
    const kap = document.getElementById('yukleme-hatasi');
    await bekleyene(() => !kap.hidden);
    expect(kap.textContent).toBe('Dosya okunamadı');
    dugme('Kapat', kap).click();
    expect(kap.hidden).toBe(true);
  });
});

describe('Adım kuralları', () => {
  it('adimEksikleri ve ulasilabilirSonAdim: kadro ve alan zorunlu, diğer adımlar onayla geçilir', () => {
    const { aday } = baslangicDurumu();
    const adlar = (adim, ek) => eksikAdlari(adimEksikleri(adim, { aday: { ...aday, ...ek } }));
    expect(adlar(0, {})).toEqual(['Kadro', 'Temel alan']);
    expect(ulasilabilirSonAdim({ aday }, new Set([0, 1, 2]))).toBe(0);
    const secili = { ...aday, kadro: 'DOCENT', temelAlan: 'MUH' };
    expect(ulasilabilirSonAdim({ aday: secili })).toBe(1);
    expect(ulasilabilirSonAdim({ aday: secili }, new Set([1]))).toBe(3);
    expect(ulasilabilirSonAdim({ aday: { ...secili, doktoraTarihi: '2015-01-01' } })).toBe(3);
    expect(adlar(1, { kadro: 'DR_OGR_YENIDEN', doktoraTarihi: '2015-01-01' })).toEqual(['Son atama tarihi']);
  });
});

describe('raporHesapla', () => {
  const ks = KuralSeti.jsondanOlustur(kuralSetiJson);
  const durum = (aday) => ({ ...baslangicDurumu(), aday: { ...baslangicDurumu().aday, ...aday } });

  it('kadro ya da alan yoksa rapor null', () => {
    expect(raporHesapla(ks, durum({ kadro: 'DOCENT' }))).toEqual({ rapor: null, hata: null });
  });

  it('boş faaliyetle her koşulu mevcut: 0 ile döndürür', () => {
    const { rapor, hata } = raporHesapla(ks, durum({ kadro: 'DOCENT', temelAlan: 'MUH' }));
    expect(hata).toBeNull();
    expect(rapor.kosulSonuclari.length).toBeGreaterThan(0);
    expect(rapor.kosulSonuclari.every((s) => s.mevcut === 0)).toBe(true);
    expect(rapor.genelToplam).toBe(0);
  });

  it('motor hata fırlatırsa mesajı hata olarak döner', () => {
    const { rapor, hata } = raporHesapla(ks, durum({ kadro: 'DOCENT', temelAlan: 'MUH', doktoraTarihi: 'bozuk-tarih' }));
    expect(rapor).toBeNull();
    expect(typeof hata).toBe('string');
    expect(hata.length).toBeGreaterThan(0);
  });
});
