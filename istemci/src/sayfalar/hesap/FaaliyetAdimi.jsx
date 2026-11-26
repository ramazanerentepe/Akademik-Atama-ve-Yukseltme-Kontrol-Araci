import { useMemo, useState } from 'react';
import { Alert, Box, Stack, Typography } from '@mui/material';
import CanliOzet from '../../bilesenler/CanliOzet.jsx';
import FaaliyetFormu from '../../bilesenler/FaaliyetFormu.jsx';
import FaaliyetTablosu from '../../bilesenler/FaaliyetTablosu.jsx';
import KategoriAgaci from '../../bilesenler/KategoriAgaci.jsx';
import { baslicaEserKodlari } from '../../hesap/formAlanlari.js';

/**
 * Adım 3: tür seçimi, faaliyet formu, eklenenler tablosu ve canlı özet.
 * `mod` null iken liste görünür; bir tür seçilince (ya da düzenle denince) form açılır.
 */
export default function FaaliyetAdimi({ kuralSetiVeri, kuralSeti, durum, rapor, hata, gonder }) {
  const [mod, setMod] = useState(null);
  const { aday, faaliyetler } = durum;
  const yildizliKodlar = useMemo(
    () => baslicaEserKodlari(kuralSetiVeri, aday.kadro, aday.temelAlan),
    [kuralSetiVeri, aday.kadro, aday.temelAlan],
  );
  const bilinenKodlar = useMemo(
    () => new Set(kuralSetiVeri.faaliyetTurleri.map((t) => t.kod)),
    [kuralSetiVeri],
  );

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

  return (
    <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', md: '2fr 1fr' } }}>
      <Stack spacing={3}>
        {hata && <Alert severity="error">{hata}</Alert>}
        {mod ? (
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
        ) : (
          <>
            <KategoriAgaci
              kategoriler={kuralSetiVeri.kategoriler}
              turler={kuralSetiVeri.faaliyetTurleri}
              baslicaEserKodlari={yildizliKodlar}
              onSec={(tur) => setMod({ tur })}
            />
            {faaliyetler.length > 0 && (
              <Stack spacing={1}>
                <Typography variant="h6" component="h2">
                  Eklenen faaliyetler
                </Typography>
                <FaaliyetTablosu
                  faaliyetler={faaliyetler}
                  bilinenKodlar={bilinenKodlar}
                  rapor={rapor}
                  onDuzenle={duzenle}
                  onSil={(f) => gonder({ tur: 'FAALIYET_SIL', id: f.id })}
                />
              </Stack>
            )}
          </>
        )}
      </Stack>
      <Box>
        <CanliOzet rapor={rapor} />
      </Box>
    </Box>
  );
}
