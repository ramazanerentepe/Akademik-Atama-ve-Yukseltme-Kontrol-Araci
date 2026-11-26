import { useMemo } from 'react';
import { Alert } from '@mui/material';
import { HesaplamaMotoru } from '@akademik-puan/hesaplama';
import { sayiMetni } from './SayiMetni.jsx';

/**
 * Taslak faaliyetin tek başına puanını (tavanlar uygulanmadan önce) hesaplar.
 * Hesap hata verirse (ör. Ek-1 tanımsız, asgari miktar altı) hata metnini gösterir.
 * @param {{ faaliyet: any, kuralSeti: any, aday: any }} props
 */
export default function PuanOnizleme({ faaliyet, kuralSeti, aday }) {
  const sonuc = useMemo(() => {
    try {
      const rapor = new HesaplamaMotoru(kuralSeti).calistir([{ ...faaliyet, id: 'onizleme' }], aday).toJSON();
      const uyari = rapor.uyarilar[0]?.mesaj;
      if (uyari) return { hata: uyari };
      const satir = rapor.faaliyetler[0];
      return satir ? { hamPuan: satir.hamPuan } : { hata: 'Puan hesaplanamadı' };
    } catch (err) {
      return { hata: err instanceof Error ? err.message : String(err) };
    }
  }, [faaliyet, kuralSeti, aday]);

  if (sonuc.hata) {
    return (
      <Alert severity="warning" data-testid="puan-onizleme">
        {sonuc.hata}
      </Alert>
    );
  }
  return (
    <Alert severity="info" data-testid="puan-onizleme">
      Bu faaliyetin puanı (tavanlardan önce): {sayiMetni(sonuc.hamPuan)}
    </Alert>
  );
}
