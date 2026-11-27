import { useState } from 'react';
import { Alert, Box, Button, Chip, CircularProgress, Stack, Typography } from '@mui/material';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import { hataMetni } from './yardimcilar.js';

/**
 * Admin sayfalarının ortak çerçevesi: başlık, "anında geçerli" bilgisi, yükleniyor ve hata durumları.
 * @param {{ baslik: string, aciklama?: string, sorgu: { veri?: any, yukleniyor: boolean, hata: any, yenidenDene: () => void }, children: import('react').ReactNode }} props
 */
export default function AdminSayfa({ baslik, aciklama, sorgu, children }) {
  const [kapatilan, setKapatilan] = useState(/** @type {any} */ (null));
  const veriVar = Boolean(sorgu.veri);
  const hataGorunur = sorgu.hata && (!veriVar || kapatilan !== sorgu.hata);
  return (
    <Stack spacing={2}>
      <Box>
        <Typography variant="h5" component="h1">
          {baslik}
        </Typography>
        {aciklama && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            {aciklama}
          </Typography>
        )}
        <Chip
          icon={<InfoOutlinedIcon />}
          label="Değişiklikler kaydedildiği anda geçerli olur"
          color="info"
          variant="outlined"
          size="small"
          sx={{ mt: 1.5, height: 'auto', maxWidth: '100%', '& .MuiChip-label': { whiteSpace: 'normal' } }}
        />
      </Box>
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
