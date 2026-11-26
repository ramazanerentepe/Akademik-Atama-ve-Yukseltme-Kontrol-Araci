import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Alert, Box, Button, Paper, Stack, Step, StepLabel, Stepper, Typography } from '@mui/material';
import { useKuralSeti } from '../../api/kancalar.js';
import JsonYukleDugmesi from '../../bilesenler/JsonYukleDugmesi.jsx';
import { useKayit } from '../../kayit/KayitSaglayici.jsx';
import KadroAlanAdimi from './KadroAlanAdimi.jsx';
import TarihBeyanAdimi from './TarihBeyanAdimi.jsx';

const ADIMLAR = ['Kadro ve alan', 'Tarihler ve beyanlar', 'Faaliyetler', 'Sonuç'];

function adimHazirMi(adim, aday) {
  if (adim === 0) return Boolean(aday.kadro && aday.temelAlan);
  if (adim === 1) return Boolean(aday.doktoraTarihi);
  return true;
}

export default function HesapSihirbazi() {
  const { veri } = useKuralSeti();
  const { durum, gonder, jsonIndir } = useKayit();
  const konum = useLocation();
  const [adim, setAdim] = useState(0);
  const [uyari, setUyari] = useState(konum.state?.uyari ?? null);
  const { aday } = durum;
  const sonAdim = adim === ADIMLAR.length - 1;

  return (
    <Stack spacing={3}>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ alignItems: { sm: 'center' } }}>
        <Typography sx={{ flexGrow: 1 }}>🔒 Veriler yalnızca bu tarayıcıda</Typography>
        <Button variant="outlined" onClick={() => jsonIndir(veri?.guncellenmeTarihi ?? null)}>
          JSON indir
        </Button>
        <JsonYukleDugmesi onYuklendi={(sonuc) => setUyari(sonuc.uyari)} />
      </Stack>
      {uyari && (
        <Alert severity="warning" onClose={() => setUyari(null)}>
          {uyari}
        </Alert>
      )}
      <Stepper activeStep={adim} alternativeLabel>
        {ADIMLAR.map((ad) => (
          <Step key={ad}>
            <StepLabel>{ad}</StepLabel>
          </Step>
        ))}
      </Stepper>
      <Paper variant="outlined" sx={{ p: 3 }}>
        {adim === 0 && (
          <KadroAlanAdimi aday={aday} onDegis={(alanlar) => gonder({ tur: 'ADAY_GUNCELLE', alanlar })} />
        )}
        {adim === 1 && (
          <TarihBeyanAdimi
            aday={aday}
            kuralSetiVeri={veri}
            onAdayDegis={(alanlar) => gonder({ tur: 'ADAY_GUNCELLE', alanlar })}
            onBeyanDegis={(anahtar, deger) => gonder({ tur: 'BEYAN_GUNCELLE', anahtar, deger })}
          />
        )}
        {adim === 2 && <Typography color="text.secondary">Faaliyet girişi bu adımda yer alacak.</Typography>}
        {adim === 3 && <Typography color="text.secondary">Sonuç raporu bu adımda yer alacak.</Typography>}
      </Paper>
      <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
        <Button disabled={adim === 0} onClick={() => setAdim(adim - 1)}>
          Geri
        </Button>
        <Button
          variant="contained"
          disabled={sonAdim || !adimHazirMi(adim, aday)}
          onClick={() => setAdim(adim + 1)}
        >
          İleri
        </Button>
      </Box>
    </Stack>
  );
}
