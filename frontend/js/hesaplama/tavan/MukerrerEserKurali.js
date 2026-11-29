// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { baslikNormalle, kimlikNormalle } from '../eserKimligi.js';
import { ElemeKurali } from './ElemeKurali.js';

/**
 * "Aynı eser iki kez puanlanmaz" kuralı. Ek-2 md. 1 (s. 17): "Aynı yayın farklı faaliyetler kapsamında
 * yayımlanmış ise belirtilir ve yalnızca bir faaliyet puanlamaya tabi tutulur." Tablo 2, B ve E (s. 14):
 * bildirinin sonra makale / kitapta bölüm olarak da yayımlanması durumunda "bunlardan sadece biri
 * puanlandırılır"; Tablo 2, M (s. 15): özgün eserin birden çok yerde sunulması "bir defa" değerlendirilir.
 * Yönetmelik bu kurala istisna tanımaz (bildiri → makale de tek puanlanır); yalnız genişletilmiş yeni baskı
 * (Tablo 2, C ve F: "puanın yarısı alınır") ilk baskıdan ayrı eser sayılır.
 *
 * Kapsamdaki iki faaliyet aynı eserdir, eğer:
 * - ikisinde de eser kimliği (DOI / ISBN) varsa kimlikleri aynıdır (farklı kimlik beyanı ayrı eser demektir);
 * - değilse normalleştirilmiş başlıkları aynı ve boş değildir, yeni baskı beyanları da aynıdır.
 * Eşleşme zincirlenir (a~b, b~c ise üçü tek eserdir). Her grupta puanı en yüksek kayıt tutulur (eşitlikte
 * listede önce gelen), diğerleri listeden çıkarılıp gerekçesiyle uyarılara yazılır. Eşleşme kullanıcının
 * beyanına (başlık, kimlik) dayanır; belge doğrulaması yapılmaz.
 */
export class MukerrerEserKurali extends ElemeKurali {
  /** @override */
  uygula(liste, baglam) {
    const bilgiler = this.kapsamdakiler(liste, baglam).map((pf) => ({
      pf,
      baslik: baslikNormalle(pf.faaliyet.baslik),
      kimlik: kimlikNormalle(pf.faaliyet.eserKimligi),
      yeniBaski: Boolean(pf.faaliyet.ozellik('yeniBaski')),
    }));
    const gruplar = this.gruplar(bilgiler, (a, b) => {
      if (a.kimlik !== '' && b.kimlik !== '') return a.kimlik === b.kimlik;
      return a.baslik !== '' && a.baslik === b.baslik && a.yeniBaski === b.yeniBaski;
    });

    const elenenler = [];
    for (const grup of gruplar) {
      const pfler = grup.map((b) => b.pf);
      const tutulan = this.tutulan(pfler, liste);
      const ad = tutulan.faaliyet.baslik || tutulan.faaliyet.eserKimligi;
      for (const pf of pfler) {
        if (pf === tutulan) continue;
        const once = liste.indexOf(tutulan) < liste.indexOf(pf);
        elenenler.push({
          pf,
          eleme: {
            faaliyetId: pf.id,
            tur: 'MUKERRER_ESER',
            ilgiliId: tutulan.id,
            mesaj: `${once ? 'Bu eser daha önce eklenmiş' : 'Bu eser başka bir kayıtta daha yüksek puanla eklenmiş'}: `
              + `“${ad}” (${tutulan.kod}). Aynı eser yalnızca bir kez puanlanır; en yüksek puanlı kayıt sayıldı.`,
          },
        });
      }
    }
    return this.cikar(liste, elenenler);
  }
}
