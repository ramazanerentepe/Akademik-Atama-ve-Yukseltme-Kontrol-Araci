// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
// Tarih alanlarının sınırları: çok eski ve gelecek tarihler seçilemez, elle yazılırsa kabul edilmez.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { faaliyetDogrula, faaliyetTarihSiniri, formAlanlari } from '../../frontend/js/hesap/formAlanlari.js';
import { adayTarihSiniri, belgeGecerlilikSiniri, gecmisSiniri, tarihHatasi } from '../../frontend/js/hesap/tarihSinirlari.js';
import { adimEksikleri } from '../../frontend/js/hesap/eksikler.js';
import { baslat } from '../../frontend/js/sayfalar/hesapla.js';
import {
  acikPencere, alan, dugme, dugmeVarMi, erisilebilirAciklama, fetchKur, kayitOku, kayitYaz, kuralSeti, sayfaYukle, TAM_BEYANLAR, turBul, yaz,
} from './yardimcilar/ortam.js';

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2027, 4, 10, 12), toFake: ['Date'] });
});
afterEach(() => vi.useRealTimers());

const ileri = () => document.getElementById('ileri');
const neden = () => document.getElementById('ileri-nedeni').textContent;

async function adim2(aday, faaliyetler = []) {
  kayitYaz({ surum: 1, kuralSetiGuncellenme: kuralSeti.guncellenmeTarihi, aday: { temelAlan: 'MUH', beyanlar: {}, ...aday }, faaliyetler });
  fetchKur();
  sayfaYukle('hesapla');
  await baslat({ depoSecenekleri: { tekrar: 0 } }).hazir;
  ileri().click();
}

describe('tarihHatasi', () => {
  it('uçlar dahildir; öncesi, sonrası ve bozuk değer reddedilir', () => {
    const s = gecmisSiniri();
    for (const d of ['', null, undefined, '1970-01-01', '2027-05-10']) expect(tarihHatasi(d, s), String(d)).toBeNull();
    expect(tarihHatasi('1969-12-31', s)).toBe('01.01.1970 öncesi seçilemez');
    expect(tarihHatasi('0024-05-01', s)).toBe('01.01.1970 öncesi seçilemez');
    expect(tarihHatasi('2027-05-11', s)).toBe('Gelecek bir tarih seçilemez');
    expect(tarihHatasi('12027-05-11', s)).toBe('Geçerli bir tarih girin');
  });

  it('doçentlik ve son atama doktoradan önce olamaz; geçersiz doktora sınır olmaz', () => {
    for (const ad of ['docentlikTarihi', 'sonAtamaTarihi']) {
      expect(adayTarihSiniri(ad, { doktoraTarihi: '2015-06-01' })).toEqual({ min: '2015-06-01', max: '2027-05-10', minAdi: 'Doktora tarihi' });
      expect(adayTarihSiniri(ad, { doktoraTarihi: '2090-01-01' }).min).toBe('1970-01-01');
    }
  });

  it('belgedeki geçerlilik tarihi gelecekte olabilir, en çok 10 yıl', () => {
    const s = belgeGecerlilikSiniri('2026-01-10');
    expect(tarihHatasi('2028-01-10', s)).toBeNull();
    expect(tarihHatasi('2037-05-11', s)).toBe('En geç 10.05.2037 seçilebilir');
    expect(tarihHatasi('2026-01-09', s)).toBe('Sınav tarihi (10.01.2026) öncesi seçilemez');
  });
});

describe('2. adımdaki tarihler', () => {
  it('takvim sınırlıdır; gelecek ya da çok eski tarih yazılınca neden görünür ve kayda geçmez', async () => {
    await adim2({ kadro: 'DOCENT' });
    const doktora = alan(/Doktora tarihi/);
    expect([doktora.min, doktora.max]).toEqual(['1970-01-01', '2027-05-10']);
    for (const [deger, metin] of [['2028-01-01', 'Gelecek bir tarih seçilemez'], ['1950-01-01', '01.01.1970 öncesi seçilemez']]) {
      yaz(doktora, deger);
      expect(erisilebilirAciklama(doktora)).toBe(metin);
      expect(doktora.getAttribute('aria-invalid')).toBe('true');
      expect(kayitOku().aday.doktoraTarihi).toBeFalsy();
      expect(neden()).toContain('Doktora tarihi');
    }
    yaz(doktora, '2015-06-01');
    expect(doktora.hasAttribute('aria-invalid')).toBe(false);
    expect(kayitOku().aday.doktoraTarihi).toBe('2015-06-01');
  });

  it('elle yazarken min / max yeniden atanmaz (Chrome yarım tarihi siler) ve yıl tamamlanmadan uyarı çıkmaz', async () => {
    await adim2({ kadro: 'DOCENT' });
    const doktora = alan(/Doktora tarihi/);
    const izleyici = new MutationObserver(() => {});
    izleyici.observe(doktora, { attributes: true, attributeFilter: ['min', 'max'] });
    doktora.focus();
    for (const ara of ['0002-06-06', '0020-06-06', '0201-06-06']) {
      yaz(doktora, ara);
      expect(doktora.hasAttribute('aria-invalid'), ara).toBe(false);
      expect(kayitOku().aday.doktoraTarihi, ara).toBeFalsy();
    }
    doktora.blur();
    expect(doktora.getAttribute('aria-invalid')).toBe('true');
    yaz(doktora, '2015-06-06');
    expect(doktora.hasAttribute('aria-invalid')).toBe(false);
    expect(kayitOku().aday.doktoraTarihi).toBe('2015-06-06');
    expect(izleyici.takeRecords()).toEqual([]);
  });

  it('doktora tarihi değişince doçentlik sınırı ve geçerliliği de güncellenir', async () => {
    await adim2({ kadro: 'PROFESOR' });
    const [doktora, docentlik] = [alan(/Doktora tarihi/), alan(/Doçentlik tarihi/)];
    yaz(doktora, '2018-01-01');
    yaz(docentlik, '2016-01-01');
    expect(erisilebilirAciklama(docentlik)).toBe('Doktora tarihi (01.01.2018) öncesi seçilemez');
    expect(kayitOku().aday.docentlikTarihi).toBe('');
    yaz(doktora, '2012-01-01');
    expect(docentlik.min).toBe('2012-01-01');
    expect(kayitOku().aday.docentlikTarihi).toBe('2016-01-01');
    yaz(doktora, '2017-01-01');
    expect(kayitOku().aday.docentlikTarihi).toBe('');
    expect(neden()).toContain('Doçentlik tarihi');
  });

  it('dil sınavı ve proje tarihleri gelecekte olamaz; bitiş başlangıçtan önce olamaz', async () => {
    await adim2({ kadro: 'DOCENT', beyanlar: { ...TAM_BEYANLAR, ARGE_DURUM: 'tamamlandi' } });
    yaz(alan('Sınav tarihi'), '2027-06-01');
    expect(erisilebilirAciklama(alan('Sınav tarihi'))).toBe('Gelecek bir tarih seçilemez');
    expect(kayitOku().aday.beyanlar.DIL_SINAV_TARIHI).toBeUndefined();
    const bitis = alan('Proje bitiş tarihi');
    expect([bitis.min, bitis.max]).toEqual(['2024-01-01', '2027-05-10']);
    yaz(bitis, '2023-05-01');
    expect(erisilebilirAciklama(bitis)).toBe('Proje başlangıç tarihi (01.01.2024) öncesi seçilemez');
    yaz(alan('Proje başlangıç tarihi'), '2022-01-01');
    expect(kayitOku().aday.beyanlar.ARGE_BITIS).toBe('2023-05-01');
  });

  it('dosyadan gelen sınır dışı tarih eksik sayılır', () => {
    const aday = { kadro: 'PROFESOR', doktoraTarihi: '2090-01-01', docentlikTarihi: '1900-01-01' };
    expect(adimEksikleri(1, { aday }).map((e) => [e.ad, e.nedenler[0]])).toEqual([
      ['Doktora tarihi', 'Gelecek bir tarih seçilemez'], ['Doçentlik tarihi', '01.01.1970 öncesi seçilemez'],
    ]);
  });
});

describe('faaliyet tarihi', () => {
  it('sınır dışı tarihle kaydedilmez', () => {
    const alanlar = formAlanlari(turBul('D-1'), kuralSeti, 'DOCENT', 'MUH');
    const f = (tarih) => faaliyetDogrula({ baslik: 'x', yazarSayisi: 1, yazarSirasi: 1, tarih, ozellikler: {} }, alanlar);
    expect(f('2027-05-10')).toEqual({});
    expect(f('')).toEqual({});
    expect(f('2027-05-11')).toEqual({ tarih: 'Gelecek bir tarih seçilemez' });
    expect(f('1969-12-31').tarih).toMatch(/öncesi seçilemez/);
  });

  it('tez jürisi, komitesi ve danışmanlığı doktoradan önce olamaz; diğer türler olabilir', () => {
    const aday = { kadro: 'DOCENT', temelAlan: 'MUH', doktoraTarihi: '2017-02-10' };
    const bagli = kuralSeti.faaliyetTurleri.filter((t) => faaliyetTarihSiniri(t, aday).min === '2017-02-10').map((t) => t.kod);
    expect(bagli).toEqual(['H-2', 'H-3', 'I-1', 'I-2']);
    const hata = (kod, tarih) => faaliyetDogrula({ tarih, ozellikler: {} }, formAlanlari(turBul(kod), kuralSeti, 'DOCENT', 'MUH'), aday).tarih;
    expect(hata('I-1', '2016-01-01')).toBe('Doktora tarihi (10.02.2017) öncesi seçilemez');
    expect(hata('H-2', '2017-02-10')).toBeUndefined();
    expect(hata('A-1a', '2016-01-01')).toBeUndefined();
  });

  it('doktora tarihi sonradan ileri alınınca önceki tez görevi listede işaretlenir ve eksik sayılır', async () => {
    const juri = { id: 'j', kod: 'I-1', baslik: 'Eski tez', secenek: 'turkce', tarih: '2016-01-01', yazarSayisi: 1, yazarSirasi: 1, miktar: 1, baslicaEser: false, ozellikler: {} };
    await adim2({ kadro: 'DOCENT', doktoraTarihi: '2015-06-01', beyanlar: TAM_BEYANLAR }, [juri]);
    yaz(alan(/Doktora tarihi/), '2017-02-10');
    ileri().click();
    expect(document.querySelector('tr[data-id="j"]').textContent).toContain('Tarihi düzeltin: Doktora tarihi (10.02.2017) öncesi seçilemez');
    expect(neden()).toContain('Eski tez (I-1)');
    dugme('Düzenle: Eski tez').click();
    expect(alan('Tarih', acikPencere()).min).toBe('2017-02-10');
  });

  it('formda takvim sınırlıdır ve neden hemen görünür; listedeki geçersiz kayıt işaretlenir ve eksik sayılır', async () => {
    const kayit = { id: 'a', kod: 'D-1', baslik: 'İleri tarihli', secenek: 'standart', tarih: '2030-01-01', yazarSayisi: 1, yazarSirasi: 1, miktar: 1, baslicaEser: false, ozellikler: {} };
    await adim2({ kadro: 'DOCENT', doktoraTarihi: '2015-06-01', beyanlar: TAM_BEYANLAR }, [kayit]);
    ileri().click();
    expect(document.querySelector('tr[data-id="a"]').textContent).toContain('Tarihi düzeltin: Gelecek bir tarih seçilemez');
    expect(neden()).toContain('İleri tarihli (D-1)');
    if (!dugmeVarMi(/^A-1a\b/)) dugme(/^A —/).click();
    dugme(/^A-1a\b/).click();
    const tarih = alan('Tarih', acikPencere());
    expect([tarih.min, tarih.max]).toEqual(['1970-01-01', '2027-05-10']);
    yaz(tarih, '2027-12-01');
    expect(erisilebilirAciklama(tarih)).toBe('Gelecek bir tarih seçilemez');
  });
});
