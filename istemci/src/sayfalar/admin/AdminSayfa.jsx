import { useState } from 'react';
import { Alert, Button, CircularProgress, Stack, Typography } from '@mui/material';
import { hataMetni } from './yardimcilar.js';

/**
 * Admin sayfalarının ortak çerçevesi: başlık, "anında geçerli" bilgisi, yükleniyor ve hata durumları.
 * @param {{ baslik: string, sorgu: { veri?: any, yukleniyor: boolean, hata: any, yenidenDene: () => void }, children: import('react').ReactNode }} props
 */
export default function AdminSayfa({ baslik, sorgu, children }) {
  const [kapatilan, setKapatilan] = useState(/** @type {any} */ (null));
  const veriVar = Boolean(sorgu.veri);
  const hataGorunur = sorgu.hata && (!veriVar || kapatilan !== sorgu.hata);
  return (
    <Stack spacing={2}>
      <Typography variant="h5" component="h1">
        {baslik}
      </Typography>
      <Alert severity="info">Değişiklikler kaydedildiği anda sitede geçerli olur.</Alert>
      {sorgu.yukleniyor && <CircularProgress aria-label="Yükleniyor" />}
      {hataGorunur && (
        <Alert
          severity="error"
          action={
            <>
              <Button color="inherit" size="small" onClick={sorgu.yenidenDene}>
                Yeniden dene
              </Button>
              {veriVar && (
                <Button color="inherit" size="small" onClick={() => setKapatilan(sorgu.hata)}>
                  Kapat
                </Button>
              )}
            </>
          }
        >
          {hataMetni(sorgu.hata)}
        </Alert>
      )}
      {!sorgu.yukleniyor && (veriVar || !sorgu.hata) && children}
    </Stack>
  );
}
