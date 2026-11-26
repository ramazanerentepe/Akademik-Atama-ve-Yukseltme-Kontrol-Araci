import { useQuery } from '@tanstack/react-query';
import { KuralSeti } from '@akademik-puan/hesaplama';
import { apiIstek } from './istemci.js';

const BES_DAKIKA = 5 * 60 * 1000;

// Modül düzeyinde sabit: TanStack aynı veri için sonucu önbellekler, böylece KuralSeti
// bir kez kurulur ve tüm kullanıcılar aynı nesneyi paylaşır. Kurulum hatası sorgu hatası olur.
function kuralSetiSec(veri) {
  try {
    return { veri, kuralSeti: KuralSeti.jsondanOlustur(veri) };
  } catch (err) {
    const hata = new Error('Kural seti geçersiz.');
    hata.durum = 0;
    hata.mesaj = err?.message ?? 'Kural seti geçersiz.';
    throw hata;
  }
}

/**
 * Sunucudaki kural setini yükler ve hesaplama paketinin KuralSeti nesnesine çevirir.
 */
export function useKuralSeti() {
  const sorgu = useQuery({
    queryKey: ['kural-seti'],
    queryFn: () => apiIstek('/api/kural-seti'),
    select: kuralSetiSec,
    staleTime: BES_DAKIKA,
  });

  return {
    veri: sorgu.data?.veri ?? null,
    kuralSeti: sorgu.data?.kuralSeti ?? null,
    yukleniyor: sorgu.isPending,
    hata: sorgu.error ?? null,
    yenidenDene: () => sorgu.refetch(),
  };
}
