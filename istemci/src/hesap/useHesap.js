import { useMemo } from 'react';
import { HesaplamaMotoru } from '@akademik-puan/hesaplama';

/**
 * Kayıtlı duruma göre raporu hesaplar. Kadro ve temel alan seçilene kadar rapor yoktur;
 * motor hata fırlatırsa mesajı `hata` olarak döner.
 * @param {import('@akademik-puan/hesaplama').KuralSeti | null} kuralSeti
 * @param {{ aday: any, faaliyetler: any[] }} durum
 * @returns {{ rapor: any|null, hata: string|null }}
 */
export function useHesap(kuralSeti, durum) {
  return useMemo(() => {
    if (!kuralSeti || !durum.aday.kadro || !durum.aday.temelAlan) return { rapor: null, hata: null };
    try {
      const rapor = new HesaplamaMotoru(kuralSeti).calistir(durum.faaliyetler, durum.aday).toJSON();
      return { rapor, hata: null };
    } catch (err) {
      return { rapor: null, hata: err instanceof Error ? err.message : String(err) };
    }
  }, [kuralSeti, durum.aday, durum.faaliyetler]);
}
