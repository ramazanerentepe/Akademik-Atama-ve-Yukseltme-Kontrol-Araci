// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { FaaliyetHatasi } from './hatalar.js';
import { Aday } from './modeller/Aday.js';
import { Faaliyet } from './modeller/Faaliyet.js';
import { Havuz } from './modeller/Havuz.js';
import { PuanliFaaliyet } from './modeller/PuanliFaaliyet.js';
import { Rapor } from './modeller/Rapor.js';

/**
 * Beş adımlı akış: puanlama → eleyen kurallar (mükerrer eser / atıf) → kırpan tavanlar → havuz → koşullar.
 */
export class HesaplamaMotoru {
  /** @param {import('./modeller/KuralSeti.js').KuralSeti} kuralSeti */
  constructor(kuralSeti) {
    this.kuralSeti = kuralSeti;
  }

  /**
   * Tek faaliyetin puanını tavanlar uygulanmadan önce hesaplar (form önizlemesi için).
   * Geçersiz veri ya da tanımsız kod fırlatmaz; `hata` alanında mesaj olarak döner.
   * @param {Object} faaliyetVerisi
   * @returns {{hamPuan: number|null, aciklama: string|null, hata: string|null}}
   */
  onizle(faaliyetVerisi) {
    try {
      const faaliyet = Faaliyet.olustur(faaliyetVerisi);
      const tur = this.kuralSeti.faaliyetTuru(faaliyet.kod);
      if (tur === null) throw new FaaliyetHatasi(`Bilinmeyen faaliyet kodu: ${faaliyet.kod}`);
      return {
        hamPuan: tur.yontem.hesapla(faaliyet, this.kuralSeti),
        aciklama: tur.yontem.aciklama(faaliyet, this.kuralSeti),
        hata: null,
      };
    } catch (err) {
      if (!(err instanceof FaaliyetHatasi)) throw err;
      return { hamPuan: null, aciklama: null, hata: err.message };
    }
  }

  /**
   * Girdi sözleşmesi: faaliyet `id`'leri metindir ve benzersiz olmalıdır (yinelenen id'nin
   * ikincisi atlanır); tarihler `YYYY-MM-DD` metnidir ('' eksik sayılır, null/undefined gibi).
   * Yalnızca FaaliyetHatasi (geçersiz faaliyet verisi), tanımsız kod ve yinelenen id uyarıya
   * dönüşür ve o faaliyet atlanır; kural seti ya da aday verisi hataları fırlatılır.
   * Eleyen kuralların (`tavan.eler`) çıkardığı faaliyetler de uyarıya yazılır (`tur`, `ilgiliId` ile);
   * bunlar kural setindeki sıradan bağımsız olarak kırpan tavanlardan önce uygulanır.
   * @param {Object[]} faaliyetVerileri
   * @param {Object} adayVerisi
   * @returns {Rapor}
   */
  calistir(faaliyetVerileri, adayVerisi) {
    const ks = this.kuralSeti;
    const aday = Aday.olustur(adayVerisi);
    /** @type {PuanliFaaliyet[]} */
    const liste = [];
    /** @type {{faaliyetId: string|null, mesaj: string}[]} */
    const uyarilar = [];
    const gorulenIdler = new Set();

    for (const veri of /** @type {any[]} */ (faaliyetVerileri)) {
      try {
        const faaliyet = Faaliyet.olustur(veri);
        if (gorulenIdler.has(faaliyet.id)) {
          uyarilar.push({ faaliyetId: faaliyet.id, mesaj: `Yinelenen faaliyet id: ${faaliyet.id}` });
          continue;
        }
        gorulenIdler.add(faaliyet.id);
        const tur = ks.faaliyetTuru(faaliyet.kod);
        if (tur === null) {
          uyarilar.push({ faaliyetId: faaliyet.id, mesaj: `Bilinmeyen faaliyet kodu: ${faaliyet.kod}` });
          continue;
        }
        liste.push(new PuanliFaaliyet(faaliyet, tur.yontem.hesapla(faaliyet, ks)));
      } catch (err) {
        if (!(err instanceof FaaliyetHatasi)) throw err;
        uyarilar.push({ faaliyetId: veri?.id ?? null, mesaj: err.message });
      }
    }

    const baglam = {
      aday,
      toplamEsik: ks.toplamEsik(aday.kadro, aday.temelAlan),
      referansTarihi: aday.basvuruTarihi,
    };
    const gecerliTavanlar = ks.tavanlar.filter((t) => !t.kadro || t.kadro === aday.kadro);
    for (const tavan of gecerliTavanlar.filter((t) => /** @type {any} */ (t).eler === true)) {
      uyarilar.push(.../** @type {any[]} */ (tavan.uygula(liste, baglam)));
    }
    for (const tavan of gecerliTavanlar.filter((t) => /** @type {any} */ (t).eler !== true)) {
      tavan.uygula(liste, baglam);
    }

    const havuz = new Havuz(liste);
    const kosulSonuclari = ks
      .kosullar(aday.kadro, aday.temelAlan)
      .map((kosul) => kosul.degerlendir(havuz, aday));

    return new Rapor({
      kosulSonuclari, liste, uyarilar,
      kuralSeti: { id: ks.id, versiyon: ks.versiyon },
    });
  }
}
