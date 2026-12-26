// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { yuvarla } from '../sayi.js';
import { Filtre } from '../modeller/Filtre.js';
import { Kosul } from './Kosul.js';

/**
 * Ana faaliyetlerin puanı `esik`e yetmezse eksik kısım `ikameFiltre`'ye uyan başka
 * faaliyetlerle tamamlanır. `altEsik` verilirse sayılan faaliyetlerin tarih sınırına
 * uyanlarının toplamı da `altEsik.esik`e ulaşmalıdır. `altEsik.onceAna` ise (Madde 12d) ana puan varken
 * alt eşik yalnız ana faaliyetlerle aranır ve karşılanmadan ikame yapılmaz; hiç ana puan yoksa koşulun
 * tamamı ikameyle sağlanabilir. `kullanilanlarDahil` yalnız ana
 * adaylara uygulanır; tüketen koşulda ikame adayları kullanılmış eserleri görmez.
 */
export class IkameliPuanKosulu extends Kosul {
  /**
   * @param {ConstructorParameters<typeof Kosul>[0] & {esik: number,
   *   ikameFiltre: import('../modeller/Filtre.js').Filtre,
   *   altEsik?: {esik: number, tarihSiniri: 'doktora'|'docentlik'|'sonAtama',
   *     onceAna?: boolean}|null}} p
   */
  constructor(p) {
    super(p);
    this.esik = p.esik;
    this.ikameFiltre = p.ikameFiltre;
    this.altEsik = p.altEsik ?? null;
  }

  /**
   * @param {import('../modeller/Havuz.js').Havuz} havuz
   * @param {import('../modeller/Aday.js').Aday|null} aday
   */
  degerlendir(havuz, aday) {
    const altFiltre = this.altEsik === null
      ? null : new Filtre({ tarihSiniri: this.altEsik.tarihSiniri });

    /** Tarih sınırına uyanlar önce gelir; her grup kendi içinde sırasını korur. */
    const tarihOnce = (/** @type {import('../modeller/PuanliFaaliyet.js').PuanliFaaliyet[]} */ liste) =>
      altFiltre === null ? liste : [
        ...liste.filter((pf) => altFiltre.eslesir(pf, aday)),
        ...liste.filter((pf) => !altFiltre.eslesir(pf, aday)),
      ];

    const adaylar = tarihOnce(this.adaylar(havuz, aday));

    let anaToplam = 0;
    let altEsikMevcut = 0;
    /** @type {string[]} */
    const anaIdler = [];
    for (const pf of adaylar) {
      anaToplam = yuvarla(anaToplam + pf.puan);
      anaIdler.push(pf.id);
      if (altFiltre !== null && altFiltre.eslesir(pf, aday)) {
        altEsikMevcut = yuvarla(altEsikMevcut + pf.puan);
      }
      if (this.tuketir && anaToplam >= this.esik) break;
    }

    const ikameEngeli = this.altEsik?.onceAna === true && anaToplam > 0 && altEsikMevcut < this.altEsik.esik;
    let eksik = Math.max(0, yuvarla(this.esik - anaToplam));
    let ikameKatki = 0;
    /** @type {string[]} */
    const ikameIdler = [];
    if (eksik > 0 && !ikameEngeli) {
      const anaKume = new Set(anaIdler);
      const ikameAdaylar = tarihOnce(havuz
        .uygunlar(this.ikameFiltre, aday, { kullanilanlarDahil: !this.tuketir })
        .filter((pf) => !anaKume.has(pf.id))
        .sort((a, b) => b.puan - a.puan));
      for (const pf of ikameAdaylar) {
        if (eksik <= 0) break;
        const kullanilan = Math.min(pf.puan, eksik);
        ikameKatki = yuvarla(ikameKatki + kullanilan);
        eksik = yuvarla(eksik - kullanilan);
        ikameIdler.push(pf.id);
        if (altFiltre !== null && altFiltre.eslesir(pf, aday)) {
          altEsikMevcut = yuvarla(altEsikMevcut + kullanilan);
        }
      }
    }

    const mevcut = yuvarla(anaToplam + ikameKatki);
    const kullanilanlar = [...anaIdler, ...ikameIdler];
    if (this.tuketir) havuz.kullan(kullanilanlar);

    let saglandi = mevcut >= this.esik;
    if (this.altEsik !== null) saglandi = saglandi && altEsikMevcut >= this.altEsik.esik;
    return this.sonuc(this.esik, mevcut, kullanilanlar, {
      saglandi,
      detay: {
        ana: anaToplam,
        ikame: ikameKatki,
        altEsikMevcut: this.altEsik === null ? null : altEsikMevcut,
        ...(ikameEngeli ? { ikameEngeli: { gerekli: this.altEsik?.esik, mevcut: altEsikMevcut } } : {}),
      },
    });
  }
}
