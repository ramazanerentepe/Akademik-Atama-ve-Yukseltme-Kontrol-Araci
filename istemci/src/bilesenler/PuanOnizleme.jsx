import { useMemo } from 'react';
import { Alert } from '@mui/material';
import { HesaplamaMotoru } from '@akademik-puan/hesaplama';
import { sayiMetni } from './SayiMetni.jsx';

/**
 * Taslak faaliyetin tek başına puanını (tavanlar uygulanmadan önce) ve formülünü gösterir.
 * Hesap hata verirse (ör. tanımsız seçenek, asgari miktar altı) hata metnini gösterir.
 * @param {{ faaliyet: any, kuralSeti: any }} props
 */
export default function PuanOnizleme({ faaliyet, kuralSeti }) {
  const sonuc = useMemo(() => {
    try {
      return new HesaplamaMotoru(kuralSeti).onizle({ ...faaliyet, id: 'onizleme' });
    } catch (err) {
      // Motorun beklenmeyen hataları (ör. eksik rol tablosu) formu çökertmesin.
      return { hamPuan: null, aciklama: null, hata: err instanceof Error ? err.message : String(err) };
    }
  }, [faaliyet, kuralSeti]);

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
      {sonuc.aciklama ? ` (${sonuc.aciklama})` : ''}
    </Alert>
  );
}
