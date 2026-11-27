import { useRef, useState } from 'react';
import { Alert, Button } from '@mui/material';
import { useKuralSeti } from '../api/kancalar.js';
import { useKayit } from '../kayit/KayitSaglayici.jsx';

/**
 * Dosya seçtirip kayıtlı JSON'u yükler. Başarıda `onYuklendi({ uyari })` çağrılır;
 * `etiket` düğme metnini değiştirir. Dosya okunamazsa "Dosya okunamadı" gösterilir.
 */
export default function JsonYukleDugmesi({ onYuklendi, etiket = 'JSON yükle', variant = 'outlined', size }) {
  const { veri } = useKuralSeti();
  const { jsonYukle } = useKayit();
  const girdi = useRef(null);
  const [hata, setHata] = useState(false);

  async function dosyaSecildi(olay) {
    const dosya = olay.target.files?.[0];
    olay.target.value = '';
    if (!dosya) return;
    try {
      const sonuc = await jsonYukle(dosya, veri?.guncellenmeTarihi ?? null);
      setHata(false);
      onYuklendi?.(sonuc);
    } catch {
      setHata(true);
    }
  }

  return (
    <>
      <Button variant={variant} size={size} onClick={() => girdi.current?.click()}>
        {etiket}
      </Button>
      <input
        ref={girdi}
        type="file"
        accept="application/json,.json"
        hidden
        data-testid="json-dosyasi"
        onChange={dosyaSecildi}
      />
      {hata && (
        <Alert severity="error" sx={{ flexBasis: '100%' }}>
          Dosya okunamadı
        </Alert>
      )}
    </>
  );
}
