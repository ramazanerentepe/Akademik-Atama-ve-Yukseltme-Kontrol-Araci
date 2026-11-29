// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { baslikNormalle } from '../eserKimligi.js';
import { sayiYaz, yuvarla } from '../sayi.js';
import { ElemeKurali } from './ElemeKurali.js';

/**
 * "Aynı yayında birden çok atıf tek sayılır" kuralı. Tablo 2, G (s. 15): "Adayın bir eserine aynı yayında
 * birden fazla yapılan atıf tek atıf olarak sayılır." Kural setinde bütün G kodlarına (G-1…G-5) bağlanır.
 *
 * Atıf kaydında miktar, atıf yapan farklı yayın sayısıdır (formda böyle sorulur; araç doğrulayamaz).
 * Kullanıcı isteğe bağlı `ozellikler.atifYapanYayin` alanını doldurduysa kayıt tek bir atıf yapan yayını
 * anlatır:
 * - miktar 1'den büyükse puan 1 atıfa indirilir (aynı yayındaki birden çok atıf tek sayılır);
 * - aynı eserine (başlık) aynı yayından yapılan atıf birden çok kayıtta girildiyse yalnız biri sayılır:
 *   puanı en yüksek olan (eşitlikte listede önce gelen) tutulur, diğerleri gerekçesiyle elenir.
 * Atıf yapan yayın girilmemiş toplu kayıtlara dokunulmaz.
 */
export class MukerrerAtifKurali extends ElemeKurali {
  /** @override */
  uygula(liste, baglam) {
    const bilgiler = [];
    for (const pf of this.kapsamdakiler(liste, baglam)) {
      const yayin = baslikNormalle(pf.faaliyet.ozellik('atifYapanYayin'));
      if (yayin === '') continue;
      const miktar = pf.faaliyet.miktar;
      if (miktar > 1) {
        const once = pf.puan;
        const sonra = yuvarla(once / miktar);
        pf.kirp(sonra, `${this.aciklama}: ${sayiYaz(once)} → ${sayiYaz(sonra)}`);
      }
      bilgiler.push({ pf, anahtar: `${baslikNormalle(pf.faaliyet.baslik)}\u0000${yayin}` });
    }

    const elenenler = [];
    for (const grup of this.gruplar(bilgiler, (a, b) => a.anahtar === b.anahtar)) {
      const pfler = grup.map((b) => b.pf);
      const tutulan = this.tutulan(pfler, liste);
      for (const pf of pfler) {
        if (pf === tutulan) continue;
        elenenler.push({
          pf,
          eleme: {
            faaliyetId: pf.id,
            tur: 'MUKERRER_ATIF',
            ilgiliId: tutulan.id,
            mesaj: `Bu atıf (“${pf.faaliyet.ozellik('atifYapanYayin')}” yayınından “${pf.faaliyet.baslik}” eserinize) `
              + `başka bir kayıtta da eklenmiş (${tutulan.kod}). Bir eserinize aynı yayında yapılan birden çok atıf `
              + 'tek atıf olarak sayılır.',
          },
        });
      }
    }
    return this.cikar(liste, elenenler);
  }
}
