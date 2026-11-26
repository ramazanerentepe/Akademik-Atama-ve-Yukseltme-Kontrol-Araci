import { describe, expect, it } from 'vitest';
import { beyanAlanlari } from '../src/hesap/beyanAlanlari.js';
import { etiket } from '../src/hesap/etiketler.js';
import { alanYaz, faaliyetDogrula, formAlanlari } from '../src/hesap/formAlanlari.js';
import { kuralSeti, turBul } from './yardimcilar/kuralSeti.js';

const adlar = (kod, kadro = 'DOCENT') => formAlanlari(turBul(kod), kuralSeti, kadro).map((a) => a.ad);
const alan = (kod, ad, kadro = 'DOCENT') => formAlanlari(turBul(kod), kuralSeti, kadro).find((a) => a.ad === ad);

describe('formAlanlari - yönteme göre alanlar', () => {
  it('YAZAR_CARPANLI: seçenek (birden fazlaysa), yazar sayısı ve sırası', () => {
    expect(adlar('A-1a')).toEqual(expect.arrayContaining(['baslik', 'secenek', 'yazarSayisi', 'yazarSirasi', 'tarih']));
    expect(adlar('A-1b')).not.toContain('secenek');
    expect(alan('A-1a', 'secenek').secenekler.length).toBe(2);
  });

  it('YAZAR_BOLUMLU: yazar alanları ve yeni baskı onayı', () => {
    expect(adlar('C-1')).toEqual(
      expect.arrayContaining(['secenek', 'yazarSayisi', 'yazarSirasi', 'ozellikler.yeniBaski']),
    );
    expect(alan('C-1', 'ozellikler.yeniBaski').tip).toBe('onay');
  });

  it('MIKTARLI: miktar etiketi birimi taşır, minMiktar yardım metni olur', () => {
    expect(alan('G-1', 'miktar').etiket).toBe('Miktar (adet)');
    expect(alan('H-1', 'miktar').etiket).toBe('Miktar (yarıyıl)');
    expect(alan('O-2.1', 'miktar').etiket).toBe('Miktar (yıl)');
    expect(alan('N-1', 'miktar').etiket).toBe('Miktar (ay)');
    expect(alan('N-1', 'miktar').yardim).toBe('En az 3 ay olmalıdır');
    expect(alan('G-1', 'miktar').yardim).toBeUndefined();
    expect(adlar('G-1')).not.toContain('yazarSayisi');
  });

  it('ROL: rol seçenekleri seed anahtarlarından gelir, etiketlidir', () => {
    const rol = alan('K-3', 'ozellikler.rol');
    expect(rol.tip).toBe('secim');
    expect(rol.secenekler.map((s) => s.deger)).toEqual(['yurutucu', 'arastirmaci', 'danisman', 'bursiyer']);
    expect(rol.secenekler[0].etiket).toBe('Yürütücü');
    expect(alan('K-1', 'ozellikler.rol').secenekler.map((s) => s.deger)).toContain('koordinatorDanisman');
    expect(adlar('K-3')).not.toContain('secenek');
  });

  it('ROL: bursiyer süre alanı yalnız rol bursiyerken görünür', () => {
    const sure = alan('K-3', 'miktar');
    expect(sure.etiket).toBe('Süre (ay)');
    expect(sure.kosul({ ozellikler: { rol: 'bursiyer' } })).toBe(true);
    expect(sure.kosul({ ozellikler: { rol: 'yurutucu' } })).toBe(false);
    expect(sure.kosul({})).toBe(false);
  });

  it('DURUM_CARPANLI: durum seçenekleri carpanlar anahtarlarından gelir', () => {
    const durum = alan('L-1', 'ozellikler.durum');
    expect(durum.secenekler.map((s) => s.deger)).toEqual(['basvuru', 'onay', 'tescil', 'ticari']);
    expect(durum.secenekler.map((s) => s.etiket)).toEqual(['Başvuru', 'Onay', 'Tescil', 'Ticarileşme']);
    expect(adlar('L-1')).toContain('secenek');
  });

  it('EKIP: ekip onayı', () => {
    expect(alan('M-2', 'ozellikler.ekip').tip).toBe('onay');
    expect(adlar('M-2')).toContain('secenek');
  });

  it('SECENEKLI: ikinci danışman onayı yalnız çarpan 1 değilse', () => {
    expect(adlar('I-1')).toContain('ozellikler.ikinciDanisman');
    expect(adlar('I-2')).toContain('ozellikler.ikinciDanisman');
    for (const kod of ['H-2', 'J-1', 'K-5', 'R-2']) expect(adlar(kod)).not.toContain('ozellikler.ikinciDanisman');
  });

  it('her türde başlık, tarih ve kendi tezimden onayı vardır', () => {
    for (const tur of kuralSeti.faaliyetTurleri) {
      const a = formAlanlari(tur, kuralSeti, 'DOCENT').map((x) => x.ad);
      expect(a, tur.kod).toEqual(expect.arrayContaining(['baslik', 'tarih', 'ozellikler.kendiTezinden']));
    }
  });
});

describe('formAlanlari - başlıca eser', () => {
  it('kutu yalnızca Madde 6 kodlarında görünür', () => {
    expect(adlar('A-1a')).toContain('baslicaEser');
    expect(adlar('C-1')).toContain('baslicaEser');
    expect(adlar('G-1')).not.toContain('baslicaEser');
    expect(adlar('K-3')).not.toContain('baslicaEser');
  });

  it('şart onayları yalnızca kuralın şartlarında geçiyorsa gelir', () => {
    expect(adlar('A-1a')).toEqual(expect.arrayContaining(['ozellikler.danismaniIle', 'ozellikler.kProjesinden']));
    expect(adlar('C-1')).not.toContain('ozellikler.danismaniIle');
    expect(adlar('C-1')).not.toContain('ozellikler.kProjesinden');
  });

  it('şart etiketleri kadro grubuna göre değişir ve başlıca eser işaretlenince görünür', () => {
    const dr = alan('A-1a', 'ozellikler.danismaniIle', 'DR_OGR_UYESI');
    const doc = alan('A-1a', 'ozellikler.danismaniIle', 'PROFESOR');
    expect(dr.etiket).toContain('lisansüstü tezimden');
    expect(doc.etiket).toContain('Danışmanlığını yaptığım');
    expect(alan('A-1a', 'ozellikler.kProjesinden', 'DR_OGR_YENIDEN').etiket).toContain('Bursiyer, araştırmacı');
    expect(alan('A-1a', 'ozellikler.kProjesinden', 'DOCENT').etiket).toContain('Yürütücüsü');
    expect(doc.kosul({ baslicaEser: true })).toBe(true);
    expect(doc.kosul({ baslicaEser: false })).toBe(false);
  });

  it('kutu, kodun kadro grubunda kuralı varsa çıkar', () => {
    // D-1 yalnız DR_OGR grubunda (MIM_SOS_SAG, seçenek 3) başlıca eser olabilir
    expect(adlar('D-1', 'DR_OGR_UYESI')).toContain('baslicaEser');
    expect(adlar('D-1', 'DOCENT')).not.toContain('baslicaEser');
    expect(adlar('D-1', 'PROFESOR')).not.toContain('baslicaEser');
  });
});

describe('faaliyetDogrula', () => {
  const alanlar = formAlanlari(turBul('A-1a'), kuralSeti, 'DOCENT');

  it('zorunlu boş alanlar "Bu alan zorunludur" verir', () => {
    expect(faaliyetDogrula({}, alanlar)).toEqual({
      baslik: 'Bu alan zorunludur',
      secenek: 'Bu alan zorunludur',
      yazarSayisi: 'Bu alan zorunludur',
      yazarSirasi: 'Bu alan zorunludur',
    });
  });

  it('yazar sırası yazar sayısından büyükse hata verir', () => {
    const f = { baslik: 'x', secenek: 'Q1', yazarSayisi: 2, yazarSirasi: 3 };
    expect(faaliyetDogrula(f, alanlar)).toEqual({ yazarSirasi: 'Sıranız yazar sayısından büyük olamaz' });
  });

  it('negatif miktar hata verir', () => {
    const a = formAlanlari(turBul('G-1'), kuralSeti, 'DOCENT');
    expect(faaliyetDogrula({ baslik: 'x', miktar: -1 }, a)).toEqual({ miktar: 'Negatif olamaz' });
    expect(faaliyetDogrula({ baslik: 'x', miktar: 0 }, a)).toEqual({});
  });

  it('hata yoksa boş nesne döner', () => {
    const f = { baslik: 'x', secenek: 'Q1', yazarSayisi: 2, yazarSirasi: 2 };
    expect(faaliyetDogrula(f, alanlar)).toEqual({});
  });

  it('koşulu sağlanmayan alan zorunlu sayılmaz, sağlanınca sayılır', () => {
    const a = formAlanlari(turBul('K-3'), kuralSeti, 'DOCENT');
    expect(faaliyetDogrula({ baslik: 'x', ozellikler: { rol: 'yurutucu' } }, a)).toEqual({});
    expect(faaliyetDogrula({ baslik: 'x', ozellikler: { rol: 'bursiyer' } }, a)).toEqual({
      miktar: 'Bu alan zorunludur',
    });
  });
});

describe('alanYaz', () => {
  const alanlar = formAlanlari(turBul('C-1'), kuralSeti, 'DOCENT');
  const bul = (ad) => alanlar.find((a) => a.ad === ad);

  it('sayı alanlarını Number olarak, boş girdiyi undefined olarak yazar', () => {
    expect(alanYaz({}, bul('yazarSayisi'), '3').yazarSayisi).toBe(3);
    expect(alanYaz({}, bul('yazarSayisi'), '2.7').yazarSayisi).toBe(2);
    expect(alanYaz({ yazarSayisi: 3 }, bul('yazarSayisi'), '').yazarSayisi).toBeUndefined();
  });

  it('noktalı alanları ozellikler altına yazar, girdiyi değiştirmez', () => {
    const eski = { ozellikler: { ekip: true } };
    const yeni = alanYaz(eski, bul('ozellikler.yeniBaski'), true);
    expect(yeni.ozellikler).toEqual({ ekip: true, yeniBaski: true });
    expect(eski.ozellikler).toEqual({ ekip: true });
  });
});

describe('beyanAlanlari', () => {
  const kodlar = (liste) => liste.map((b) => b.kod);

  it('doçent / MUH: ders veya tez, dil puanı, yabancı dil bölümü ve Madde 7 beyanları', () => {
    const b = beyanAlanlari(kuralSeti, 'DOCENT', 'MUH');
    const tip = Object.fromEntries(b.map((x) => [x.kod, x.tip]));
    expect(tip).toMatchObject({
      DERS_VEYA_TEZ: 'onay',
      DIL_PUANI: 'sayi',
      YABANCI_DIL_BOLUM: 'onay',
      SANAYI_ISBIRLIGI: 'onay',
      POSTDOK_AY: 'sayi',
      ARGE_PROJESI: 'onay',
    });
    expect(b.every((x) => x.etiket)).toBe(true);
  });

  it('kodlar benzersizdir', () => {
    for (const k of ['DR_OGR_UYESI', 'DR_OGR_YENIDEN', 'DOCENT', 'PROFESOR']) {
      for (const a of ['MUH', 'MIM_SOS_SAG']) {
        const liste = kodlar(beyanAlanlari(kuralSeti, k, a));
        expect(new Set(liste).size, `${k}/${a}`).toBe(liste.length);
      }
    }
  });

  it('temel alana göre süzülür', () => {
    expect(kodlar(beyanAlanlari(kuralSeti, 'DR_OGR_UYESI', 'MUH'))).toContain('TEZDEN_IKI_FAALIYET');
    expect(kodlar(beyanAlanlari(kuralSeti, 'DOCENT', 'MIM_SOS_SAG'))).toContain('DERS_VEYA_TEZ');
  });

  it('BIRINDEN_BIRI alt koşulları dahildir (profesör 13f)', () => {
    const prof = beyanAlanlari(kuralSeti, 'PROFESOR', 'MUH');
    expect(kodlar(prof)).toEqual(
      expect.arrayContaining(['LISANSUSTU_TEZ_YONETIMI', 'TIK_UYELIGI_PROGRAMSIZ', 'TEZ_SAVUNMASI_PROGRAMSIZ']),
    );
    expect(prof.find((x) => x.kod === 'DOCENTLIK_SONRASI_CALISMA_YIL').tip).toBe('sayi');
  });

  it('DR_OGR_YENIDEN için ATAMA_YIL sayı alanı vardır', () => {
    const b = beyanAlanlari(kuralSeti, 'DR_OGR_YENIDEN', 'MUH');
    expect(b).toContainEqual({ kod: 'ATAMA_YIL', etiket: 'Son atamadan bu yana yıl', tip: 'sayi' });
  });

  it('beyanı olmayan kadro için boş liste döner', () => {
    expect(beyanAlanlari({ kosullar: [] }, 'DOCENT', 'MUH')).toEqual([]);
  });
});

describe('etiket', () => {
  it('seed anahtarlarının tamamı sözlükte bulunur', () => {
    const roller = new Set();
    const durumlar = new Set();
    const birimler = new Set();
    for (const t of kuralSeti.faaliyetTurleri) {
      Object.keys(t.yontemParametreleri.roller ?? {}).forEach((r) => roller.add(r));
      Object.keys(t.yontemParametreleri.carpanlar ?? {}).forEach((r) => durumlar.add(r));
      if (t.yontemParametreleri.birim) birimler.add(t.yontemParametreleri.birim);
    }
    for (const r of roller) expect(etiket('rol', r), r).not.toBe(r);
    for (const d of durumlar) expect(etiket('durum', d), d).not.toBe(d);
    for (const b of birimler) expect(etiket('birim', b).length).toBeGreaterThan(0);
    expect(etiket('rol', 'koordinatorDanisman')).toBe('Koordinatör / danışman');
    expect(etiket('birim', 'yariyil')).toBe('yarıyıl');
    expect(etiket('birim', 'yil')).toBe('yıl');
  });

  it('kadro ve temel alan etiketleri; bilinmeyen anahtar olduğu gibi döner', () => {
    expect(etiket('kadro', 'DOCENT')).toBe('Doçent');
    expect(etiket('temelAlan', 'MUH')).toBe('Mühendislik');
    expect(etiket('rol', 'bilinmeyenRol')).toBe('bilinmeyenRol');
    expect(etiket('durum', 'toString')).toBe('toString');
  });
});
