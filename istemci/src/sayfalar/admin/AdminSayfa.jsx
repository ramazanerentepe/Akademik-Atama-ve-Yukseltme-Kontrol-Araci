import { Alert, Button, CircularProgress, Stack, Typography } from '@mui/material';
import { hataMetni } from './yardimcilar.js';

/**
 * Admin sayfalarının ortak çerçevesi: başlık, "anında geçerli" bilgisi, yükleniyor ve hata durumları.
 * @param {{ baslik: string, sorgu: { yukleniyor: boolean, hata: any, yenidenDene: () => void }, children: import('react').ReactNode }} props
 */
export default function AdminSayfa({ baslik, sorgu, children }) {
  return (
    <Stack spacing={2}>
      <Typography variant="h5" component="h1">
        {baslik}
      </Typography>
      <Alert severity="info">Değişiklikler kaydedildiği anda sitede geçerli olur.</Alert>
      {sorgu.yukleniyor && <CircularProgress aria-label="Yükleniyor" />}
      {sorgu.hata && (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={sorgu.yenidenDene}>
              Yeniden dene
            </Button>
          }
        >
          {hataMetni(sorgu.hata)}
        </Alert>
      )}
      {!sorgu.yukleniyor && !sorgu.hata && children}
    </Stack>
  );
}
