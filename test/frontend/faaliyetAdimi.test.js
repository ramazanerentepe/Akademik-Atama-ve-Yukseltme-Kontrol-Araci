// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { describe, expect, it, vi } from 'vitest';
import { ilerlemeYuzdesi, onayTipiMi } from '../../frontend/js/bilesenler/kosulIlerleme.js';
import { baslat } from '../../frontend/js/sayfalar/hesapla.js';
import {
  acikPencere, alan, alanVarMi, bekle, bekleyene, dugme, dugmeVarMi, erisilebilirAciklama, erisilebilirAd, fetchKur,
  isaretle, KAYIT_ANAHTARI, kayitOku, kayitYaz, kuralSeti as kuralSetiJson, metinBul, sayfaYukle, yaz,
} from './yardimcilar/ortam.js';

const ileri = () => document.getElementById('ileri');
const arama = () => document.querySelector('[role="combobox"]');
const ozet = () => document.querySelector('section[aria-label="Canlı özet"]');
const tablo = () => document.querySelector('table[aria-label="Eklenen faaliyetler"]');
const genelToplam = () => ozet().querySelector('.genel-toplam').textContent;
/** Başlık hücresinde verilen metni taşıyan satır. */
const satir = (baslik) =>
  [...tablo().querySelectorAll('tbody tr')].find((tr) => tr.querySelector('.faaliyet-tablosu__baslik span')?.textContent === baslik);

/** Doçent / MUH / doktora tarihli kaydı yazar. */
function kayitHazirla(faaliyetler = [], beyanlar = {}) {
  kayitYaz({
    surum: 1,
    kuralSetiGuncellenme: kuralSetiJson.guncellenmeTarihi,
    aday: { kadro: 'DOCENT', temelAlan: 'MUH', doktoraTarihi: '2015-06-01', beyanlar },
    faaliyetler,
  });
}

/** Önceden kayıtlı Doçent / MUH / doktora tarihiyle 3. adıma (Faaliyetler) gelir. */
async function faaliyetAdiminaGel(faaliyetler = [], beyanlar = {}) {
  kayitHazirla(faaliyetler, beyanlar);
  fetchKur();
  sayfaYukle('hesapla');
  await baslat({ depoSecenekleri: { tekrar: 0 } }).hazir;
  ileri().click();
  ileri().click();
  expect(arama()).not.toBeNull();
}

/** Kategori çipine tıklayıp listeden türü seçer. */
function turSec(kategoriKodu, kod) {
  const tur = new RegExp(`^${kod}\\b`);
  if (!dugmeVarMi(tur)) dugme(new RegExp(`^${kategoriKodu} —`)).click();
  dugme(tur).click();
}

const kaydet = () => dugme('Kaydet').click();

function makaleEkle(baslik = 'Örnek makale', tarih = '') {
  turSec('A', 'A-1a');
  yaz(alan('Başlık'), baslik);
  yaz(alan('Seçenek'), 'yuzde10');
  if (tarih) yaz(alan('Tarih'), tarih);
  kaydet();
}

describe('Faaliyet formu', () => {
  it('tür seçilince modal form açılır; zorunlu alanlar işaretlidir ve ilk alan odaktadır', async () => {
    await faaliyetAdiminaGel();
    turSec('A', 'A-1a');
    const pencere = acikPencere();
    expect(erisilebilirAd(pencere)).toMatch(/^Faaliyet ekle: A-1a/);
    expect(alan('Başlık').required).toBe(true);
    expect(document.activeElement).toBe(alan('Başlık'));
    expect(metinBul('Tarih girilmezse tarih sınırlı koşullarda sayılmaz').length).toBe(1);
  });

  it('A-1a yuzde10 tek yazar eklenince listeye girer ve tavan sonrası puan 90 görünür', async () => {
    await faaliyetAdiminaGel();
    makaleEkle('Örnek makale');
    expect(acikPencere()).toBeNull();
    const s = satir('Örnek makale');
    expect(s.querySelector('.faaliyet-tablosu__kod').textContent).toBe('A-1a');
    expect(s.querySelector('.faaliyet-puani').textContent).toBe('90');
  });

  it('seçeneğe göre puan önizlemesi gösterilir (Q1 = 60); geçersiz formda önizleme yoktur', async () => {
    await faaliyetAdiminaGel();
    turSec('A', 'A-1a');
    expect(document.querySelector('.puan-onizleme')).toBeNull();
    yaz(alan('Başlık'), 'Q1 makale');
    yaz(alan('Seçenek'), 'Q1');
    expect(document.querySelector('.puan-onizleme').textContent).toMatch(/tavanlardan önce\): 60/);
  });

  it('yazar sırası yazar sayısından büyükse kaydetmeyi engeller', async () => {
    await faaliyetAdiminaGel();
    turSec('A', 'A-1a');
    yaz(alan('Başlık'), 'Hatalı');
    yaz(alan('Seçenek'), 'yuzde10');
    yaz(alan('Yazar sayısı'), '2');
    yaz(alan('Yazar sıranız'), '3');
    kaydet();
    expect(acikPencere()).not.toBeNull();
    const sira = alan('Yazar sıranız');
    expect(erisilebilirAciklama(sira)).toBe('Sıranız yazar sayısından büyük olamaz');
    expect(sira.getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(sira);
    expect(tablo()).toBeNull();
  });

  it('zorunlu alan boşsa hata alanın altında görünür; düzeltilince kalkar', async () => {
    await faaliyetAdiminaGel();
    turSec('A', 'A-1a');
    expect(metinBul('Bu alan zorunludur')).toHaveLength(0);
    kaydet();
    expect(metinBul('Bu alan zorunludur').length).toBeGreaterThan(0);
    yaz(alan('Başlık'), 'x');
    expect(erisilebilirAciklama(alan('Başlık'))).toBe('');
  });

  it('koşullu alan: bursiyer süresi yalnız rol bursiyerken görünür', async () => {
    await faaliyetAdiminaGel();
    turSec('K', 'K-3');
    expect(alanVarMi('Süre (ay)')).toBe(false);
    yaz(alan('Rol'), 'bursiyer');
    expect(alanVarMi('Süre (ay)')).toBe(true);
    expect(erisilebilirAciklama(alan('Süre (ay)'))).toMatch(/En az 6 ay/);
    yaz(alan('Rol'), 'yurutucu');
    expect(alanVarMi('Süre (ay)')).toBe(false);
  });

  it('başlıca eser işaretlenince şart onayları görünür', async () => {
    await faaliyetAdiminaGel();
    turSec('A', 'A-1a');
    expect(alanVarMi(/Danışmanlığını yaptığım/)).toBe(false);
    isaretle(alan('Başlıca eser olarak kullan'));
    expect(alanVarMi(/Danışmanlığını yaptığım/)).toBe(true);
  });

  it('G-1 için 60 atıf girilince tabloda 130 ve odaklanabilir tavan notu görünür', async () => {
    await faaliyetAdiminaGel();
    turSec('G', 'G-1');
    yaz(alan('Başlık'), 'Atıflar');
    yaz(alan('Atıf yapan yayın sayısı'), '60');
    kaydet();
    const s = satir('Atıflar');
    expect(s.querySelector('.faaliyet-puani').textContent).toBe('130');
    const not = s.querySelector('.tavan-notu');
    expect(not.textContent).toMatch(/^ⓘ Tavan: \S+ → 130$/);
    expect(not.getAttribute('aria-label')).toMatch(/geçemez/);
    expect(not.getAttribute('tabindex')).toBe('0');
  });

  it('dar ekran için tablo yığılmış liste sınıfı ve hücre etiketleri taşır; satır işlemleri adlandırılmıştır', async () => {
    await faaliyetAdiminaGel([{ id: 'a', kod: 'G-1', baslik: 'Atıflar', miktar: 3, tarih: '2022-01-01' }]);
    expect(tablo().classList.contains('tablo--yigin')).toBe(true);
    expect(tablo().getAttribute('role')).toBe('table');
    const s = satir('Atıflar');
    expect(s.getAttribute('role')).toBe('row');
    expect(s.querySelector('[data-etiket="Puan"]')).not.toBeNull();
    expect(dugmeVarMi('Düzenle: Atıflar', s)).toBe(true);
    expect(dugmeVarMi('Sil: Atıflar', s)).toBe(true);
  });

  it('düzenleme ve silme çalışır; canlı özet güncellenir', async () => {
    await faaliyetAdiminaGel();
    expect(genelToplam()).toBe('0');
    makaleEkle('İlk başlık');
    expect(genelToplam()).toBe('90');

    dugme('Düzenle: İlk başlık').click();
    expect(erisilebilirAd(acikPencere())).toMatch(/^Faaliyeti düzenle: A-1a/);
    const baslik = alan('Başlık');
    expect(baslik.value).toBe('İlk başlık');
    yaz(baslik, 'Yeni başlık');
    kaydet();
    expect(satir('Yeni başlık')).toBeTruthy();
    expect(satir('İlk başlık')).toBeFalsy();
    expect(kayitOku().faaliyetler).toHaveLength(1);

    dugme('Sil: Yeni başlık').click();
    expect(tablo()).toBeNull();
    expect(genelToplam()).toBe('0');
  });

  it('Vazgeç formu kapatır, kayıt eklemez ve odak arama kutusuna döner', async () => {
    await faaliyetAdiminaGel();
    turSec('A', 'A-1a');
    dugme('Vazgeç', acikPencere()).click();
    expect(acikPencere()).toBeNull();
    expect(document.querySelector('dialog.faaliyet-formu')).toBeNull();
    expect(tablo()).toBeNull();
    expect(metinBul('Henüz faaliyet eklemediniz')).toHaveLength(1);
    await bekleyene(() => document.activeElement === arama());
  });

  it('tarihsiz satırda uyarı görünür, tarihli satırda görünmez', async () => {
    await faaliyetAdiminaGel();
    makaleEkle('Tarihsiz makale');
    makaleEkle('Tarihli makale', '2022-05-01');
    const TARIHSIZ = 'Tarih girilmedi — tarih sınırlı koşullarda sayılmaz';
    expect(satir('Tarihsiz makale').textContent).toContain(TARIHSIZ);
    expect(satir('Tarihli makale').textContent).not.toContain(TARIHSIZ);
    expect(satir('Tarihli makale').textContent).toContain('01.05.2022');
  });
});

describe('Faaliyet seçici', () => {
  const secenekler = () => [...document.querySelectorAll('[role="option"]')];
  const secenek = (kod) => secenekler().find((o) => o.querySelector('.tur-metni__kod').textContent === kod);

  it('kod ile arama eşleşen türü gösterir, diğerlerini gizler', async () => {
    await faaliyetAdiminaGel();
    yaz(arama(), 'G-1');
    expect(arama().getAttribute('aria-expanded')).toBe('true');
    expect(secenek('G-1')).toBeTruthy();
    expect(secenek('A-1a')).toBeFalsy();
  });

  it('eşleşme yoksa bilgi metni gösterir', async () => {
    await faaliyetAdiminaGel();
    yaz(arama(), 'zzzz');
    expect(metinBul('Eşleşen faaliyet türü yok.')).toHaveLength(1);
  });

  it('tıklanan seçenek formu açar ve arama temizlenir', async () => {
    await faaliyetAdiminaGel();
    yaz(arama(), 'G-1');
    secenek('G-1').click();
    expect(erisilebilirAd(acikPencere())).toMatch(/^Faaliyet ekle: G-1/);
    expect(arama().value).toBe('');
  });

  it('klavye: Aşağı ok etkin seçeneği işaretler, Enter seçer, Esc listeyi kapatır', async () => {
    await faaliyetAdiminaGel();
    yaz(arama(), 'G-1');
    arama().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    const etkin = document.getElementById(arama().getAttribute('aria-activedescendant'));
    expect(etkin.getAttribute('aria-selected')).toBe('true');
    arama().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(arama().getAttribute('aria-expanded')).toBe('false');
    yaz(arama(), 'G-1');
    arama().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    arama().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(erisilebilirAd(acikPencere())).toMatch(/^Faaliyet ekle: G-1/);
  });

  it('ad ile arama çalışır; başlıca eser olabilecek türlerde ★ bulunur', async () => {
    await faaliyetAdiminaGel();
    yaz(arama(), 'atıf');
    expect(secenek('G-1').querySelector('[aria-label="Başlıca eser olabilir"]')).toBeNull();
    yaz(arama(), 'A-1a');
    expect(secenek('A-1a').querySelector('[aria-label="Başlıca eser olabilir"]')).not.toBeNull();
  });

  it('★ kadro ve temel alana göre süzülür: Doçent / Mühendislikte A-3a başlıca eser olamaz', async () => {
    await faaliyetAdiminaGel();
    yaz(arama(), 'A-3a');
    expect(secenek('A-3a').querySelector('[aria-label="Başlıca eser olabilir"]')).toBeNull();
  });

  it('kategori çipi listeyi süzer (aria-pressed); ★ listede de görünür', async () => {
    await faaliyetAdiminaGel();
    expect(dugmeVarMi(/^A-1a\b/)).toBe(false);
    const a = dugme(/^A —/);
    a.click();
    expect(dugme(/^A —/).getAttribute('aria-pressed')).toBe('true');
    expect(dugme(/^A-1a\b/).querySelector('[aria-label="Başlıca eser olabilir"]')).not.toBeNull();
    expect(dugmeVarMi(/^G-1\b/)).toBe(false);
    dugme(/^G —/).click();
    expect(dugmeVarMi(/^G-1\b/)).toBe(true);
    expect(dugmeVarMi(/^A-1a\b/)).toBe(false);
    dugme(/^G —/).click();
    expect(dugmeVarMi(/^G-1\b/)).toBe(false);
  });
});

describe('Silme ve geri al', () => {
  it('silinen faaliyet "Geri al" ile aynı kimlik ve sırayla döner; bildirim kapanır', async () => {
    const bir = { id: 'bir', kod: 'G-1', baslik: 'Birinci', miktar: 3, tarih: '2022-01-01' };
    const iki = { id: 'iki', kod: 'G-1', baslik: 'İkinci', miktar: 4, tarih: '2022-01-01' };
    await faaliyetAdiminaGel([bir, iki]);
    dugme('Sil: Birinci').click();
    expect(satir('Birinci')).toBeFalsy();
    const bildirim = document.getElementById('bildirimler');
    expect(bildirim.getAttribute('aria-live')).toBe('polite');
    expect(bildirim.textContent).toContain('Faaliyet silindi');
    dugme('Geri al').click();
    const sira = [...tablo().querySelectorAll('tbody tr[data-id]')].map((tr) => tr.dataset.id);
    expect(sira).toEqual(['bir', 'iki']);
    expect(JSON.parse(localStorage.getItem(KAYIT_ANAHTARI)).faaliyetler.map((f) => f.id)).toEqual(['bir', 'iki']);
    expect(dugmeVarMi('Geri al')).toBe(false);
  });

  it('bildirim 6 saniye sonra kendiliğinden kapanır', async () => {
    await faaliyetAdiminaGel([{ id: 'bir', kod: 'G-1', baslik: 'Birinci', miktar: 3, tarih: '2022-01-01' }]);
    vi.useFakeTimers();
    dugme('Sil: Birinci').click();
    expect(dugmeVarMi('Geri al')).toBe(true);
    vi.advanceTimersByTime(5999);
    expect(dugmeVarMi('Geri al')).toBe(true);
    vi.advanceTimersByTime(2);
    expect(dugmeVarMi('Geri al')).toBe(false);
  });

  it('faaliyetler kategori başlığı ve kategori toplamıyla gruplanır', async () => {
    await faaliyetAdiminaGel([{ id: 'a', kod: 'G-1', baslik: 'Atıflar', miktar: 3, tarih: '2022-01-01' }]);
    const grup = tablo().querySelector('.tablo__grup');
    expect(grup.textContent).toMatch(/^G — /);
    expect(grup.textContent).toMatch(/Kategori toplamı: \d/);
  });
});

describe('Canlı özet', () => {
  const satirlar = () => [...ozet().querySelectorAll('.kosul-ilerleme')].filter((s) => !s.hidden);
  const dilPuanli = () => faaliyetAdiminaGel([], { DERS_VEYA_TEZ: true, DIL_PUANI: 72 });

  it('"Sadece eksikler" sağlanan koşulları gizler', async () => {
    await dilPuanli();
    const oncesi = satirlar();
    const saglanan = oncesi.filter((s) => s.dataset.durum === 'saglandi');
    expect(saglanan.length).toBeGreaterThan(0);
    expect(saglanan.length).toBeLessThan(oncesi.length);
    const anahtar = alan('Sadece eksikler', ozet());
    expect(anahtar.getAttribute('role')).toBe('switch');
    anahtar.click();
    const kalan = satirlar();
    expect(kalan.length).toBe(oncesi.length - saglanan.length);
    for (const s of kalan) expect(s.querySelector('.gorunmez').textContent).toBe('Sağlanmadı');
  });

  it('onay tipi beyan ✓/✗ çipiyle, sayısal beyan ilerleme çubuğuyla gösterilir', async () => {
    await dilPuanli();
    const cipler = [...ozet().querySelectorAll('.onay-cipi')];
    expect(cipler.length).toBeGreaterThan(0);
    expect(ozet().querySelectorAll('progress').length).toBeGreaterThan(0);
    for (const cip of cipler) {
      expect(cip.textContent).toMatch(/^[✓✗] Beyan sağlan(dı|madı)$/);
      expect(cip.closest('.kosul-ilerleme').querySelector('progress')).toBeNull();
    }
    const cubuk = ozet().querySelector('progress');
    expect(cubuk.getAttribute('aria-label')).toMatch(/^Madde \S+ ilerlemesi$/);
  });

  it('dar ekranda özet "Toplam X · n/m koşul" başlıklı açılır çubuktur', async () => {
    vi.stubGlobal('matchMedia', (q) => ({ matches: q.includes('899'), media: q, addEventListener() {}, removeEventListener() {} }));
    await faaliyetAdiminaGel();
    const ozetBasligi = ozet().querySelector('summary');
    expect(ozetBasligi.textContent).toMatch(/^Toplam 0 · \d+\/\d+ koşul$/);
    expect(ozet().querySelector('details').open).toBe(false);
    expect(ozet().classList.contains('canli-ozet--kompakt')).toBe(true);
    // Dar ekranda özet içerik sütunundadır (alt çubuğun hemen üstünde yapışkan durur).
    expect(ozet().parentElement.classList.contains('faaliyet-duzeni__ana')).toBe(true);
  });

  it('canlı özet faaliyet eklenince güncellenir ve değişiklik canlı bölgede duyurulur', async () => {
    await faaliyetAdiminaGel();
    expect(genelToplam()).toBe('0');
    expect(metinBul(/\d+(,\d+)? \/ \d+(,\d+)?/, ozet()).length).toBeGreaterThan(0);
    makaleEkle();
    expect(genelToplam()).toBe('90');
    expect(ozet().querySelector('[role="status"]').textContent).toMatch(/^Genel toplam 90, \d+ koşuldan \d+ tanesi sağlandı$/);
  });
});

describe('Kural setinde olmayan faaliyetler', () => {
  const faaliyet = (id, kod) => ({
    id, kod, baslik: `Kayıt ${id}`, secenek: null, tarih: '', yazarSayisi: 1, yazarSirasi: 1, miktar: 1, baslicaEser: false, ozellikler: {},
  });

  it('uyarı gösterir, "Bunları kaldır" yalnızca geçersizleri siler; boş kod geçersiz sayılmaz', async () => {
    await faaliyetAdiminaGel([faaliyet('1', 'A-1a'), faaliyet('2', 'ESKI-1'), faaliyet('3', 'ESKI-2'), faaliyet('4', '')]);
    expect(metinBul('Kural setinde artık bulunmayan 2 faaliyet var. Bunlar hesaplamaya katılmaz.')).toHaveLength(1);
    dugme('Bunları kaldır').click();
    expect(metinBul(/Kural setinde artık bulunmayan/)).toHaveLength(0);
    expect(kayitOku().faaliyetler.map((x) => x.id)).toEqual(['1', '4']);
  });

  it('geçersiz kod yoksa uyarı görünmez; bilinmeyen kod hesabı çökertmez', async () => {
    await faaliyetAdiminaGel([faaliyet('1', 'A-1a')]);
    expect(metinBul(/Kural setinde artık bulunmayan/)).toHaveLength(0);
    await faaliyetAdiminaGel([faaliyet('1', 'ESKI-1')]);
    expect(arama()).not.toBeNull();
    expect(metinBul(/Kural seti geçersiz/)).toHaveLength(0);
  });

  it('bilinmeyen türde Düzenle pasiftir ve gerekçesi açıklamadadır; Sil çalışır', async () => {
    await faaliyetAdiminaGel([
      { id: 'eski', kod: 'Z-9', baslik: 'Eski tür', tarih: '2022-01-01' },
      { id: 'yeni', kod: 'G-1', baslik: 'Güncel tür', miktar: 3, tarih: '2022-01-01' },
    ]);
    const duzenle = dugme('Düzenle: Eski tür');
    expect(duzenle.disabled).toBe(true);
    expect(erisilebilirAciklama(duzenle)).toBe('Bu tür artık kural setinde yok; silebilirsiniz');
    expect(dugme('Düzenle: Güncel tür').disabled).toBe(false);
    expect(tablo().querySelector('.tablo__grup:last-of-type, tbody:last-child .tablo__grup').textContent).toMatch(/^\? — Kural setinde olmayan türler/);
    dugme('Sil: Eski tür').click();
    expect(satir('Eski tür')).toBeFalsy();
    await bekle();
  });
});

describe('İlerleme yüzdesi ve onay tipi', () => {
  it('mevcut / gerekli oranını 0-100 arasında hesaplar', () => {
    expect(ilerlemeYuzdesi(50, 200)).toBe(25);
    expect(ilerlemeYuzdesi(300, 200)).toBe(100);
    expect(ilerlemeYuzdesi(0, 200)).toBe(0);
    expect(ilerlemeYuzdesi(0, 0, true)).toBe(100);
    expect(ilerlemeYuzdesi(0, 0, false)).toBe(0);
  });

  it('onay tipi koşulu gerçek sonuçlardan ayırt eder', () => {
    expect(onayTipiMi({ gerekli: 1, detay: { beyanKodu: 'ARGE_PROJESI', deger: true } })).toBe(true);
    expect(onayTipiMi({ gerekli: 1, detay: { beyanKodu: 'ARGE_PROJESI' } })).toBe(true);
    expect(onayTipiMi({ gerekli: 1, altSonuclar: [{}], detay: {} })).toBe(true);
    expect(onayTipiMi({ gerekli: 65, detay: { beyanKodu: 'DIL_PUANI', deger: 72 } })).toBe(false);
    expect(onayTipiMi({ gerekli: 1, detay: { beyanKodu: 'POSTDOK_AY', deger: 3 } })).toBe(false);
    expect(onayTipiMi({ gerekli: 1, detay: {} })).toBe(false);
  });
});
