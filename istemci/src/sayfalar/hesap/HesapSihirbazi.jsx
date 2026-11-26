import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, Paper, Stack, Step,
  StepLabel, Stepper, Typography,
} from '@mui/material';
import { useKuralSeti } from '../../api/kancalar.js';
import JsonYukleDugmesi from '../../bilesenler/JsonYukleDugmesi.jsx';
import { SURUM_UYARISI } from '../../kayit/useYerelKayit.js';
import { useKayit } from '../../kayit/KayitSaglayici.jsx';
import { useHesap } from '../../hesap/useHesap.js';
import FaaliyetAdimi from './FaaliyetAdimi.jsx';
import KadroAlanAdimi from './KadroAlanAdimi.jsx';
import SonucAdimi from './SonucAdimi.jsx';
import TarihBeyanAdimi from './TarihBeyanAdimi.jsx';

const ADIMLAR = ['Kadro ve alan', 'Tarihler ve beyanlar', 'Faaliyetler', 'Sonuç'];

function adimHazirMi(adim, aday) {
  if (adim === 0) return Boolean(aday.kadro && aday.temelAlan);
  if (adim === 1) {
    if (!aday.doktoraTarihi) return false;
    if (aday.kadro === 'PROFESOR' && !aday.docentlikTarihi) return false;
    if (aday.kadro === 'DR_OGR_YENIDEN' && !aday.sonAtamaTarihi) return false;
    return true;
  }
  return true;
}

/** Gereksinimi karşılanmamış ilk adım; hepsi hazırsa son adım. */
function ulasilabilirSonAdim(aday) {
  const eksik = ADIMLAR.findIndex((_, adim) => !adimHazirMi(adim, aday));
  return eksik === -1 ? ADIMLAR.length - 1 : eksik;
}

export default function HesapSihirbazi() {
  const { veri, kuralSeti } = useKuralSeti();
  const { durum, gonder, jsonIndir } = useKayit();
  const { rapor, hata } = useHesap(kuralSeti, durum);
  const konum = useLocation();
  const gec = useNavigate();
  const [istenenAdim, setAdim] = useState(0);
  const [temizleniyor, setTemizleniyor] = useState(false);
  const [uyari, setUyari] = useState(konum.state?.uyari ?? null);
  const { aday } = durum;
  // Kayıt başka bir kural seti sürümüyle düzenlenmişse uyarılır; kapatmak ya da düzenlemek damgayı yeniler.
  const surumEski = Boolean(
    veri?.guncellenmeTarihi && durum.kuralSetiGuncellenme && durum.kuralSetiGuncellenme !== veri.guncellenmeTarihi,
  );
  const gorunenUyari = uyari ?? (surumEski ? SURUM_UYARISI : null);
  // JSON yüklemesi gibi bir değişiklik gereksinimi bozarsa adım ilk eksik adıma çekilir.
  const sinir = ulasilabilirSonAdim(aday);
  const adim = Math.min(istenenAdim, sinir);
  const sonAdim = adim === ADIMLAR.length - 1;

  useEffect(() => {
    if (istenenAdim > sinir) setAdim(sinir);
  }, [istenenAdim, sinir]);

  // Başlangıç sayfasından taşınan uyarı bir kez okunur, gezinme durumundan silinir.
  useEffect(() => {
    if (konum.state?.uyari) gec(konum.pathname, { replace: true, state: null });
  }, [konum.state, konum.pathname, gec]);

  function uyariyiKapat() {
    setUyari(null);
    gonder({ tur: 'SURUM_DAMGALA' });
  }

  function temizle() {
    gonder({ tur: 'SIFIRLA' });
    setUyari(null);
    setAdim(0);
    setTemizleniyor(false);
  }

  return (
    <Stack spacing={3}>
      <Stack
        className="yazdirma-gizle"
        direction={{ xs: 'column', sm: 'row' }}
        spacing={2}
        useFlexGap
        sx={{ alignItems: { sm: 'center' }, flexWrap: 'wrap' }}
      >
        <Typography sx={{ flexGrow: 1 }}>🔒 Veriler yalnızca bu tarayıcıda</Typography>
        <Button variant="outlined" onClick={() => jsonIndir(veri?.guncellenmeTarihi ?? null)}>
          JSON indir
        </Button>
        <JsonYukleDugmesi onYuklendi={(sonuc) => setUyari(sonuc.uyari)} />
        <Button variant="outlined" color="error" onClick={() => setTemizleniyor(true)}>
          Verileri temizle
        </Button>
      </Stack>
      <Dialog open={temizleniyor} onClose={() => setTemizleniyor(false)}>
        <DialogTitle>Verileri temizle</DialogTitle>
        <DialogContent>
          <DialogContentText>JSON indirmediyseniz girdiğiniz veriler silinir.</DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setTemizleniyor(false)}>Vazgeç</Button>
          <Button color="error" variant="contained" onClick={temizle}>
            Temizle
          </Button>
        </DialogActions>
      </Dialog>
      {gorunenUyari && (
        <Alert severity="warning" onClose={uyariyiKapat}>
          {gorunenUyari}
        </Alert>
      )}
      <Stepper className="yazdirma-gizle" activeStep={adim} alternativeLabel>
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
        {adim === 2 && (
          <FaaliyetAdimi
            kuralSetiVeri={veri}
            kuralSeti={kuralSeti}
            durum={durum}
            rapor={rapor}
            hata={hata}
            gonder={gonder}
          />
        )}
        {adim === 3 && (
          <SonucAdimi
            kuralSetiVeri={veri}
            aday={aday}
            rapor={rapor}
            hata={hata}
            faaliyetler={durum.faaliyetler}
            jsonIndir={jsonIndir}
          />
        )}
      </Paper>
      <Box className="yazdirma-gizle" sx={{ display: 'flex', justifyContent: 'space-between' }}>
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
