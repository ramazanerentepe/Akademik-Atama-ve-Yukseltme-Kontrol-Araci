import { useState } from 'react';
import {
  Alert, Box, Button, Card, CardContent, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle,
  Paper, Stack, Typography,
} from '@mui/material';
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
  const { durum, gonder, jsonIndir } = useKayit();
  const gec = useNavigate();
  const [onay, setOnay] = useState(false);
  const kayitVar = Boolean(durum.aday.kadro) || durum.faaliyetler.length > 0;

  // Sihirbaz her açılışta 1. adımdan başlar; burada yalnızca kayıt boş durum ve güncel damgayla sıfırlanır.
  function yeniBaslat() {
    gonder({ tur: 'YENI_HESAP' });
    setOnay(false);
    gec('/hesapla', { state: { yeniHesap: true } });
  }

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
            <Button variant={kayitVar ? 'outlined' : 'contained'} onClick={() => (kayitVar ? setOnay(true) : yeniBaslat())}>
              Hesaplamaya başla
            </Button>
            <JsonYukleDugmesi
              etiket="Kayıtlı hesabı yükle (JSON)"
              onYuklendi={({ uyari }) => gec('/hesapla', { state: { uyari } })}
            />
          </Stack>
        </Stack>
      </Paper>

      <Dialog
        open={onay}
        onClose={() => setOnay(false)}
        aria-labelledby="yeni-hesap-baslik"
        aria-describedby="yeni-hesap-metin"
      >
        <DialogTitle id="yeni-hesap-baslik">Yeni hesap başlatılsın mı?</DialogTitle>
        <DialogContent>
          <DialogContentText id="yeni-hesap-metin">
            Yeni hesap başlatılırsa bu tarayıcıdaki önceki hesap ({durum.faaliyetler.length} faaliyet) silinir.
            İsterseniz önce JSON olarak indirin.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => jsonIndir(veri?.guncellenmeTarihi ?? null)}>Önce JSON indir</Button>
          <Button onClick={() => setOnay(false)}>Vazgeç</Button>
          <Button color="error" variant="contained" onClick={yeniBaslat}>
            Sil ve yeni başlat
          </Button>
        </DialogActions>
      </Dialog>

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
