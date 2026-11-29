// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { etiket } from '../../hesap/etiketler.js';
import { el, ikon } from '../../yardimcilar.js';

const KADROLAR = [
  { anahtar: 'DR_OGR_UYESI', aciklama: 'Madde 9 / 10 koşulları' },
  { anahtar: 'DR_OGR_YENIDEN', aciklama: 'Madde 8: son atamadan sonraki faaliyetler' },
  { anahtar: 'DOCENT', aciklama: 'Madde 11 / 12 koşulları' },
  { anahtar: 'PROFESOR', aciklama: 'Madde 13 / 14 koşulları' },
];
const ALANLAR = [
  { anahtar: 'MUH', aciklama: 'Madde 9, 11 ve 13 koşulları uygulanır' },
  { anahtar: 'MIM_SOS_SAG', aciklama: 'Madde 10, 12 ve 14 koşulları uygulanır' },
];

/**
 * Adım 1: başvurulan kadro ve temel alan. Seçim kartları düğmedir; seçili durum yalnız renkle değil
 * onay simgesi ve `aria-pressed` ile de bildirilir.
 * @param {{ durum: any, gonder: (eylem: any) => void }} baglam
 */
export function kadroAlanAdimi({ durum, gonder }) {
  /** @type {{ sozluk: 'kadro'|'temelAlan', anahtar: string, dugme: HTMLElement }[]} */
  const kartlar = [];

  /**
   * @param {string} baslik
   * @param {'kadro'|'temelAlan'} sozluk
   * @param {{ anahtar: string, aciklama: string }[]} secenekler
   */
  function secim(baslik, sozluk, secenekler) {
    const baslikKimligi = `${sozluk}-baslik`;
    return el(
      'div',
      { role: 'group', 'aria-labelledby': baslikKimligi, sinif: 'yigin' },
      el('h2', { id: baslikKimligi, sinif: 'baslik-4', metin: baslik }),
      el(
        'div',
        { sinif: 'izgara izgara--2' },
        secenekler.map((s) => {
          const aciklamaKimligi = `${sozluk}-${s.anahtar}-aciklama`;
          const dugme = el(
            'button',
            {
              type: 'button',
              sinif: 'secim-karti',
              'aria-pressed': 'false',
              'aria-label': etiket(sozluk, s.anahtar),
              'aria-describedby': aciklamaKimligi,
              onClick: () => gonder({ tur: 'ADAY_GUNCELLE', alanlar: { [sozluk]: s.anahtar } }),
            },
            el(
              'span',
              { sinif: 'secim-karti__metin' },
              el('span', { sinif: 'secim-karti__ad', metin: etiket(sozluk, s.anahtar) }),
              el('span', { sinif: 'secim-karti__aciklama', id: aciklamaKimligi, metin: s.aciklama }),
            ),
            ikon('onay-daire', 'secim-karti__isaret'),
          );
          kartlar.push({ sozluk, anahtar: s.anahtar, dugme });
          return dugme;
        }),
      ),
    );
  }

  const kok = el(
    'div',
    { sinif: 'yigin yigin--cok-genis' },
    secim('Başvurulan kadro', 'kadro', KADROLAR),
    secim('Temel alan', 'temelAlan', ALANLAR),
  );

  /** @param {{ durum: any }} b */
  function guncelle(b) {
    for (const { sozluk, anahtar, dugme } of kartlar) {
      dugme.setAttribute('aria-pressed', String(b.durum.aday[sozluk] === anahtar));
    }
  }
  guncelle({ durum });
  return { kok, guncelle };
}
