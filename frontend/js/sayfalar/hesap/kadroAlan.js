// @ts-check
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Ramazan Eren Tepe
// Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
import { etiket } from '../../hesap/etiketler.js';
import { el, ikon } from '../../yardimcilar.js';

const KADROLAR = [
  { anahtar: 'DR_OGR_UYESI', aciklama: 'Asgari toplam 250 puan gerekir' },
  { anahtar: 'DR_OGR_YENIDEN', aciklama: 'Her 1 yıllık atama süresi için en az 25 puan' },
  { anahtar: 'DOCENT', aciklama: 'Asgari toplam 650 puan gerekir' },
  { anahtar: 'PROFESOR', aciklama: 'Asgari toplam 850 puan gerekir' },
];
const ALANLAR = [
  { anahtar: 'MUH', aciklama: '' },
  { anahtar: 'MIM_SOS_SAG', aciklama: '' },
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
              ...(s.aciklama ? { 'aria-describedby': aciklamaKimligi } : {}),
              onClick: () => gonder({ tur: 'ADAY_GUNCELLE', alanlar: { [sozluk]: s.anahtar } }),
            },
            el(
              'span',
              { sinif: 'secim-karti__metin' },
              el('span', { sinif: 'secim-karti__ad', metin: etiket(sozluk, s.anahtar) }),
              ...(s.aciklama
                ? [el('span', { sinif: 'secim-karti__aciklama', id: aciklamaKimligi, metin: s.aciklama })]
                : []),
            ),
            ikon('onay-daire', 'secim-karti__isaret'),
          );
          kartlar.push({ sozluk, anahtar: s.anahtar, dugme });
          return dugme;
        }),
      ),
    );
  }

  const bilgiNotu = el(
    'div',
    { sinif: 'uyari-kutusu uyari-kutusu--bilgi uyari-kutusu--cerceveli' },
    ikon('bilgi', 'ikon'),
    el(
      'p',
      {
        sinif: 'uyari-kutusu__metin',
        metin:
          'Bu hesaplama aracı 01.04.2027 tarihinden itibaren geçerli KTÜN Akademik Atama-Yükseltme Ölçütleri esas alınarak hazırlanmıştır. (Doçent unvanına sahip olup Dr. Öğretim Üyesi kadrosunda görev yapanlar için yeniden atama kriterleri aranmaz.)',
      },
    ),
  );

  const kok = el(
    'div',
    { sinif: 'yigin yigin--cok-genis' },
    secim('Başvurulan kadro', 'kadro', KADROLAR),
    secim('Temel alan', 'temelAlan', ALANLAR),
    bilgiNotu,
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
