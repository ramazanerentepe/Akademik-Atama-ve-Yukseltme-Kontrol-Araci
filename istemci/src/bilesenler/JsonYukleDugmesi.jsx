import { useRef } from 'react';
import { Alert, Button } from '@mui/material';
import { useJsonYukle } from '../kayit/useJsonYukle.js';

/**
 * Dosya seçtirip kayıtlı JSON'u yükler. Başarıda `onYuklendi({ uyari })` çağrılır;
 * `etiket` düğme metnini değiştirir. Dosya okunamazsa "Dosya okunamadı" gösterilir.
 */
export default function JsonYukleDugmesi({ onYuklendi, etiket = 'JSON yükle', variant = 'outlined', size }) {
  const { yukle, hata } = useJsonYukle(onYuklendi);
  const girdi = useRef(null);

  function dosyaSecildi(olay) {
    const dosya = olay.target.files?.[0];
    olay.target.value = '';
    if (dosya) yukle(dosya);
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
        <Alert severity="error">Dosya okunamadı</Alert>
      )}
    </>
  );
}
