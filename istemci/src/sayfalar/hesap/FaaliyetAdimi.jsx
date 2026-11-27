import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Box, Button, Snackbar, Stack, Typography, useMediaQuery } from '@mui/material';
import CanliOzet from '../../bilesenler/CanliOzet.jsx';
import FaaliyetFormu from '../../bilesenler/FaaliyetFormu.jsx';
import FaaliyetSecici from '../../bilesenler/FaaliyetSecici.jsx';
import FaaliyetTablosu from '../../bilesenler/FaaliyetTablosu.jsx';
import { baslicaEserKodlari } from '../../hesap/formAlanlari.js';

/**
 * Adım 3: tür seçimi, faaliyet formu (Dialog), eklenenler tablosu ve canlı özet.
 * Geniş ekranda sol 8/12 içerik, sağda yapışkan özet; dar ekranda özet alttaki açılır çubuktur.
 * Silinen faaliyet 6 saniye boyunca "Geri al" ile geri getirilebilir.
 */
export default function FaaliyetAdimi({ kuralSetiVeri, kuralSeti, durum, rapor, hata, gonder }) {
  const [mod, setMod] = useState(null);
  const [silinen, setSilinen] = useState(null);
  const aramaGirdisi = useRef(null);
  const formAcildi = useRef(false);
  const dar = useMediaQuery('(max-width:899.95px)');
  const { aday, faaliyetler } = durum;
  const yildizliKodlar = useMemo(
    () => baslicaEserKodlari(kuralSetiVeri, aday.kadro, aday.temelAlan),
    [kuralSetiVeri, aday.kadro, aday.temelAlan],
  );
  const bilinenKodlar = useMemo(
    () => new Set(kuralSetiVeri.faaliyetTurleri.filter((t) => t.aktif !== false).map((t) => t.kod)),
    [kuralSetiVeri],
  );
  // Kodu artık kural setinde olmayan (ya da pasif) kayıtlar; henüz tür seçilmemiş ('') kayıt sayılmaz.
  const gecersizSayisi = useMemo(
    () => faaliyetler.filter((f) => f.kod !== '' && !bilinenKodlar.has(f.kod)).length,
    [faaliyetler, bilinenKodlar],
  );

  // Form kapanınca odak arama kutusuna döner (Dialog'un kendi odak geri yüklemesinden sonra).
  useEffect(() => {
    if (mod) {
      formAcildi.current = true;
    } else if (formAcildi.current) {
      formAcildi.current = false;
      const zamanlayici = setTimeout(() => aramaGirdisi.current?.focus(), 0);
      return () => clearTimeout(zamanlayici);
    }
    return undefined;
  }, [mod]);

  function kaydet(faaliyet) {
    if (mod.duzenle) {
      const { id, ...alanlar } = faaliyet;
      gonder({ tur: 'FAALIYET_GUNCELLE', id, alanlar });
    } else {
      gonder({ tur: 'FAALIYET_EKLE', faaliyet });
    }
    setMod(null);
  }

  function duzenle(faaliyet) {
    const tur = kuralSetiVeri.faaliyetTurleri.find((t) => t.kod === faaliyet.kod);
    if (tur) setMod({ tur, baslangic: faaliyet, duzenle: true });
  }

  function sil(faaliyet) {
    setSilinen({ faaliyet, sira: faaliyetler.findIndex((f) => f.id === faaliyet.id) });
    gonder({ tur: 'FAALIYET_SIL', id: faaliyet.id });
  }

  function geriAl() {
    if (silinen) gonder({ tur: 'GERI_YUKLE', faaliyet: silinen.faaliyet, sira: silinen.sira });
    setSilinen(null);
  }

  return (
    <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', md: '8fr 4fr' }, alignItems: 'start', pb: 1 }}>
      <Stack spacing={3} sx={{ minWidth: 0 }}>
        {hata && <Alert severity="error">{hata}</Alert>}
        {gecersizSayisi > 0 && (
          <Alert
            severity="warning"
            action={
              <Button
                color="inherit"
                size="small"
                onClick={() => gonder({ tur: 'GECERSIZLERI_KALDIR', gecerliKodlar: [...bilinenKodlar] })}
              >
                Bunları kaldır
              </Button>
            }
          >
            Kural setinde artık bulunmayan {gecersizSayisi} faaliyet var. Bunlar hesaplamaya katılmaz.
          </Alert>
        )}
        <FaaliyetSecici
          kategoriler={kuralSetiVeri.kategoriler}
          turler={kuralSetiVeri.faaliyetTurleri}
          baslicaEserKodlari={yildizliKodlar}
          onSec={(tur) => setMod({ tur })}
          girdiRef={aramaGirdisi}
        />
        <Stack spacing={1}>
          <Typography variant="h6" component="h2">
            Eklenen faaliyetler
          </Typography>
          <FaaliyetTablosu
            faaliyetler={faaliyetler}
            bilinenKodlar={bilinenKodlar}
            kategoriler={kuralSetiVeri.kategoriler}
            turler={kuralSetiVeri.faaliyetTurleri}
            rapor={rapor}
            onDuzenle={duzenle}
            onSil={sil}
          />
        </Stack>
        {dar && <CanliOzet rapor={rapor} kompakt />}
      </Stack>
      {!dar && <CanliOzet rapor={rapor} />}
      {mod && (
        <FaaliyetFormu
          key={mod.baslangic?.id ?? mod.tur.kod}
          tur={mod.tur}
          baslangic={mod.baslangic}
          kuralSetiVeri={kuralSetiVeri}
          kuralSeti={kuralSeti}
          aday={aday}
          onKaydet={kaydet}
          onVazgec={() => setMod(null)}
        />
      )}
      <Snackbar
        open={Boolean(silinen)}
        autoHideDuration={6000}
        anchorOrigin={dar ? { vertical: 'top', horizontal: 'center' } : { vertical: 'bottom', horizontal: 'left' }}
        onClose={(_, neden) => neden !== 'clickaway' && setSilinen(null)}
        message="Faaliyet silindi"
        action={
          <Button color="inherit" size="small" onClick={geriAl}>
            Geri al
          </Button>
        }
      />
    </Box>
  );
}
