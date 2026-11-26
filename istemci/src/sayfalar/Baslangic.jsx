import { Box, Button, Stack, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { useKuralSeti } from '../api/kancalar.js';
import JsonYukleDugmesi from '../bilesenler/JsonYukleDugmesi.jsx';

function tarihYaz(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('tr-TR');
}

export default function Baslangic() {
  const { veri } = useKuralSeti();
  const gec = useNavigate();

  return (
    <Stack spacing={3}>
      <Typography variant="h4" component="h1">
        Akademik Puan Hesaplayıcı
      </Typography>
      <Typography>
        Faaliyetlerinizi girin; kadro ve temel alana göre puanınızı, karşılanan ve eksik kalan
        koşulları görün. Girdiğiniz veriler yalnızca tarayıcınızda tutulur.
      </Typography>
      {veri && (
        <Box>
          <Typography variant="subtitle1">{veri.ad}</Typography>
          <Typography variant="body2" color="text.secondary">
            Son güncelleme: {tarihYaz(veri.guncellenmeTarihi)}
          </Typography>
        </Box>
      )}
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} useFlexGap sx={{ flexWrap: 'wrap' }}>
        <Button variant="contained" onClick={() => gec('/hesapla')}>
          Hesaplamaya başla
        </Button>
        <JsonYukleDugmesi onYuklendi={({ uyari }) => gec('/hesapla', { state: { uyari } })} />
      </Stack>
    </Stack>
  );
}
