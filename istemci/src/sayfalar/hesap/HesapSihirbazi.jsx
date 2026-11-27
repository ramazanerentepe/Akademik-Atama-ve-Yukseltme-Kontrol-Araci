import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, Paper, Stack, Step,
  StepButton, StepLabel, Stepper, Typography, useMediaQuery,
} from '@mui/material';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import { useKuralSeti } from '../../api/kancalar.js';
import { SURUM_UYARISI } from '../../kayit/useYerelKayit.js';
import { useKayit } from '../../kayit/KayitSaglayici.jsx';
import { useHesap } from '../../hesap/useHesap.js';
import FaaliyetAdimi from './FaaliyetAdimi.jsx';
import HesapMenusu from './HesapMenusu.jsx';
import KadroAlanAdimi from './KadroAlanAdimi.jsx';
import SonucAdimi from './SonucAdimi.jsx';
import TarihBeyanAdimi from './TarihBeyanAdimi.jsx';

const ADIMLAR = ['Kadro ve alan', 'Tarihler ve beyanlar', 'Faaliyetler', 'Sonuç'];

/** Adımda ilerlemek için eksik olan alanların adları. */
function eksikAlanlar(adim, aday) {
  const eksik = [];
  if (adim === 0) {
    if (!aday.kadro) eksik.push('Kadro');
    if (!aday.temelAlan) eksik.push('Temel alan');
  } else if (adim === 1) {
    if (!aday.doktoraTarihi) eksik.push('Doktora tarihi');
    if (aday.kadro === 'PROFESOR' && !aday.docentlikTarihi) eksik.push('Doçentlik tarihi');
    if (aday.kadro === 'DR_OGR_YENIDEN' && !aday.sonAtamaTarihi) eksik.push('Son atama tarihi');
  }
  return eksik;
}

function adimHazirMi(adim, aday) {
  return eksikAlanlar(adim, aday).length === 0;
}

/** Gereksinimi karşılanmamış ilk adım; hepsi hazırsa son adım. */
function ulasilabilirSonAdim(aday) {
  const eksik = ADIMLAR.findIndex((_, adim) => !adimHazirMi(adim, aday));
  return eksik === -1 ? ADIMLAR.length - 1 : eksik;
}

export default function HesapSihirbazi() {
  const { veri, kuralSeti } = useKuralSeti();
  const { durum, gonder, jsonIndir, jsonYukle } = useKayit();
  const { rapor, hata } = useHesap(kuralSeti, durum);
  const konum = useLocation();
  const gec = useNavigate();
  const dar = useMediaQuery('(max-width:599.95px)');
  const [istenenAdim, setAdim] = useState(0);
  const [temizleniyor, setTemizleniyor] = useState(false);
  const [uyari, setUyari] = useState(konum.state?.uyari ?? null);
  const [yuklemeHatasi, setYuklemeHatasi] = useState(false);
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
  const eksik = eksikAlanlar(adim, aday);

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

  async function dosyaYukle(dosya) {
    try {
      const sonuc = await jsonYukle(dosya, veri?.guncellenmeTarihi ?? null);
      setYuklemeHatasi(false);
      setUyari(sonuc.uyari);
    } catch {
      setYuklemeHatasi(true);
    }
  }

  function temizle() {
    gonder({ tur: 'SIFIRLA' });
    setUyari(null);
    setAdim(0);
    setTemizleniyor(false);
  }

  return (
    <Stack spacing={3}>
      <Box
        className="yazdirma-gizle"
        sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap', justifyContent: 'space-between' }}
      >
        <Typography color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
          <LockOutlinedIcon fontSize="small" aria-hidden="true" />
          Veriler yalnızca bu tarayıcıda
        </Typography>
        <HesapMenusu
          onIndir={() => jsonIndir(veri?.guncellenmeTarihi ?? null)}
          onYukle={dosyaYukle}
          onTemizle={() => setTemizleniyor(true)}
        />
      </Box>
      {yuklemeHatasi && (
        <Alert severity="error" sx={{ flexBasis: '100%' }} onClose={() => setYuklemeHatasi(false)}>
          Dosya okunamadı
        </Alert>
      )}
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
      <Paper className="yazdirma-gizle" variant="outlined" sx={{ px: { xs: 2, sm: 3 }, py: 2.5 }}>
        <Stepper activeStep={adim} alternativeLabel={!dar} orientation={dar ? 'vertical' : 'horizontal'}>
          {ADIMLAR.map((ad, i) => (
            <Step key={ad} completed={i < adim}>
              {i < adim ? <StepButton onClick={() => setAdim(i)}>{ad}</StepButton> : <StepLabel>{ad}</StepLabel>}
            </Step>
          ))}
        </Stepper>
      </Paper>
      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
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
      <Paper
        className="yazdirma-gizle"
        variant="outlined"
        sx={{
          position: 'sticky',
          bottom: 0,
          zIndex: 1000,
          px: { xs: 2, sm: 3 },
          py: 1.5,
          display: 'flex',
          alignItems: 'center',
          gap: 2,
        }}
      >
        <Button disabled={adim === 0} onClick={() => setAdim(adim - 1)}>
          Geri
        </Button>
        <Typography
          id="ileri-nedeni"
          variant="body2"
          color="text.secondary"
          sx={{ flexGrow: 1, textAlign: 'right', minWidth: 0 }}
        >
          {!sonAdim && eksik.length > 0 && `Devam etmek için gerekli: ${eksik.join(', ')}`}
        </Typography>
        <Button
          variant="contained"
          disabled={sonAdim || eksik.length > 0}
          aria-describedby={eksik.length > 0 ? 'ileri-nedeni' : undefined}
          onClick={() => setAdim(adim + 1)}
        >
          İleri
        </Button>
      </Paper>
    </Stack>
  );
}
