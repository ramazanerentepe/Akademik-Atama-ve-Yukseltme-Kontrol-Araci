import { useState } from 'react';
import { useKuralSeti } from '../api/kancalar.js';
import { useKayit } from './KayitSaglayici.jsx';

/**
 * Seçilen JSON dosyasını güncel kural seti sürümüyle yükler. Başarıda `onYuklendi({ uyari })` çağrılır;
 * dosya okunamazsa `hata` true olur.
 * @param {(sonuc: { uyari: string|null }) => void} [onYuklendi]
 * @returns {{ yukle: (dosya: File) => Promise<void>, hata: boolean, hatayiKapat: () => void }}
 */
export function useJsonYukle(onYuklendi) {
  const { veri } = useKuralSeti();
  const { jsonYukle } = useKayit();
  const [hata, setHata] = useState(false);

  async function yukle(dosya) {
    try {
      const sonuc = await jsonYukle(dosya, veri?.guncellenmeTarihi ?? null);
      setHata(false);
      onYuklendi?.(sonuc);
    } catch {
      setHata(true);
    }
  }

  return { yukle, hata, hatayiKapat: () => setHata(false) };
}
