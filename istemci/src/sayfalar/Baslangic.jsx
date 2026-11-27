import { Alert, Box, Button, Card, CardContent, Paper, Stack, Typography } from '@mui/material';
import Grid from '@mui/material/Grid2';
import AssignmentTurnedInIcon from '@mui/icons-material/AssignmentTurnedIn';
import EventNoteIcon from '@mui/icons-material/EventNote';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import PlaylistAddCheckIcon from '@mui/icons-material/PlaylistAddCheck';
import SchoolIcon from '@mui/icons-material/School';
import { useNavigate } from 'react-router-dom';
import { useKuralSeti } from '../api/kancalar.js';
import JsonYukleDugmesi from '../bilesenler/JsonYukleDugmesi.jsx';
import { useKayit } from '../kayit/KayitSaglayici.jsx';
import { tarihYaz } from '../tarih.js';

const ADIMLAR = [
  { Ikon: SchoolIcon, baslik: 'Kadro ve alan', metin: 'Başvurduğunuz kadroyu ve temel alanınızı seçin.' },
  { Ikon: EventNoteIcon, baslik: 'Tarih ve beyanlar', metin: 'Doktora, doçentlik ve atama tarihlerinizi ile beyanlarınızı girin.' },
  { Ikon: PlaylistAddCheckIcon, baslik: 'Faaliyetler', metin: 'Yayın, proje ve diğer faaliyetlerinizi ekleyin.' },
  { Ikon: AssignmentTurnedInIcon, baslik: 'Sonuç', metin: 'Puanınızı, karşılanan ve eksik kalan koşulları görün.' },
];

export default function Baslangic() {
  const { veri } = useKuralSeti();
  const { durum } = useKayit();
  const gec = useNavigate();
  const kayitVar = Boolean(durum.aday.kadro) || durum.faaliyetler.length > 0;

  return (
    <Stack spacing={4}>
      <Paper variant="outlined" sx={{ p: { xs: 3, md: 5 } }}>
        <Stack spacing={2}>
          <Typography variant="h3" component="h1" sx={{ fontSize: { xs: '1.9rem', md: '2.5rem' } }}>
            Akademik Puan Hesaplayıcı
          </Typography>
          <Typography variant="h6" component="p" color="text.secondary" sx={{ fontWeight: 400 }}>
            Faaliyetlerinizi girin; kadro ve temel alana göre puanınızı, karşılanan ve eksik kalan
            koşulları görün.
          </Typography>
          {veri && (
            <Typography variant="body2" color="text.secondary">
              {veri.ad} · Son güncelleme: {tarihYaz(veri.guncellenmeTarihi)}
            </Typography>
          )}
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} useFlexGap sx={{ flexWrap: 'wrap' }}>
            {kayitVar && (
              <Button variant="contained" color="secondary" onClick={() => gec('/hesapla')}>
                Kaldığın yerden devam et
              </Button>
            )}
            <Button variant={kayitVar ? 'outlined' : 'contained'} onClick={() => gec('/hesapla')}>
              Hesaplamaya başla
            </Button>
            <JsonYukleDugmesi
              etiket="Kayıtlı hesabı yükle (JSON)"
              onYuklendi={({ uyari }) => gec('/hesapla', { state: { uyari } })}
            />
          </Stack>
        </Stack>
      </Paper>

      <Box component="section" aria-labelledby="nasil-calisir">
        <Typography id="nasil-calisir" variant="h5" component="h2" sx={{ mb: 2 }}>
          Nasıl çalışır?
        </Typography>
        <Grid container spacing={2} component="ol" sx={{ listStyle: 'none', p: 0, m: 0 }}>
          {ADIMLAR.map(({ Ikon, baslik, metin }, sira) => (
            <Grid key={baslik} component="li" size={{ xs: 12, sm: 6, md: 3 }} sx={{ display: 'flex' }}>
              <Card sx={{ width: '100%' }}>
                <CardContent>
                  <Stack spacing={1}>
                    <Ikon color="secondary" aria-hidden="true" />
                    <Typography variant="subtitle1" component="h3" sx={{ fontWeight: 600 }}>
                      {sira + 1}. {baslik}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {metin}
                    </Typography>
                  </Stack>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      </Box>

      <Alert icon={<LockOutlinedIcon fontSize="inherit" />} severity="info" variant="outlined">
        Verileriniz bu tarayıcıdan çıkmaz. Hesaplama ve kayıt yalnızca bu cihazda yapılır.
      </Alert>
    </Stack>
  );
}
