import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { KuralSeti } from '@akademik-puan/hesaplama';
import { apiIstek } from './istemci.js';

const BES_DAKIKA = 5 * 60 * 1000;

/**
 * Sunucudaki kural setini yükler ve hesaplama paketinin KuralSeti nesnesine çevirir.
 */
export function useKuralSeti() {
  const sorgu = useQuery({
    queryKey: ['kural-seti'],
    queryFn: () => apiIstek('/api/kural-seti'),
    staleTime: BES_DAKIKA,
  });

  const kuralSeti = useMemo(
    () => (sorgu.data ? KuralSeti.jsondanOlustur(sorgu.data) : null),
    [sorgu.data],
  );

  return {
    veri: sorgu.data ?? null,
    kuralSeti,
    yukleniyor: sorgu.isPending,
    hata: sorgu.error ?? null,
    yenidenDene: () => sorgu.refetch(),
  };
}
