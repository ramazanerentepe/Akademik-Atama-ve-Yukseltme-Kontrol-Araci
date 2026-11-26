import { useMemo, useState } from 'react';
import { Box, Button, Checkbox, FormControlLabel, Stack, TextField, Typography } from '@mui/material';
import { alanOku, alanYaz, faaliyetDogrula, formAlanlari } from '../hesap/formAlanlari.js';
import PuanOnizleme from './PuanOnizleme.jsx';

/** Yeni faaliyet taslağı; sayı alanları boş başlar, gizli alanlar motorun varsayılanını kullanır. */
function bosTaslak(tur, alanlar) {
  const miktarAlani = alanlar.some((a) => a.ad === 'miktar' && !a.kosul);
  return {
    kod: tur.kod,
    baslik: '',
    secenek: (tur.secenekler ?? []).length === 1 ? tur.secenekler[0].secenekKodu : null,
    tarih: '',
    yazarSayisi: 1,
    yazarSirasi: 1,
    miktar: miktarAlani ? undefined : 1,
    baslicaEser: false,
    ozellikler: {},
  };
}

/**
 * Faaliyet türünün alanlarını `formAlanlari` ile kuran form. `baslangic` verilirse düzenleme kipidir.
 * @param {{
 *   tur: any, kuralSetiVeri: any, kuralSeti: any, aday: any, baslangic?: any,
 *   onKaydet: (faaliyet: any) => void, onVazgec: () => void,
 * }} props
 */
export default function FaaliyetFormu({ tur, kuralSetiVeri, kuralSeti, aday, baslangic, onKaydet, onVazgec }) {
  const alanlar = useMemo(
    () => formAlanlari(tur, kuralSetiVeri, aday.kadro, aday.temelAlan),
    [tur, kuralSetiVeri, aday.kadro, aday.temelAlan],
  );
  const [taslak, setTaslak] = useState(() => baslangic ?? bosTaslak(tur, alanlar));
  const [denendi, setDenendi] = useState(false);
  const hatalar = useMemo(() => faaliyetDogrula(taslak, alanlar), [taslak, alanlar]);
  const gecerli = Object.keys(hatalar).length === 0;

  function degistir(alan, ham) {
    setTaslak((onceki) => alanYaz(onceki, alan, ham));
  }

  function kaydet() {
    setDenendi(true);
    if (gecerli) onKaydet(taslak);
  }

  const hata = (alan) => (denendi ? hatalar[alan.ad] : undefined);

  return (
    <Stack spacing={2}>
      <Typography variant="h6" component="h2">
        {baslangic ? 'Faaliyeti düzenle' : 'Faaliyet ekle'}: {tur.kod}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {tur.ad}
      </Typography>
      {alanlar
        .filter((alan) => !alan.kosul || alan.kosul(taslak))
        .map((alan) => {
          const deger = alanOku(taslak, alan.ad);
          if (alan.tip === 'onay') {
            return (
              <FormControlLabel
                key={alan.ad}
                label={alan.etiket}
                control={
                  <Checkbox checked={deger === true} onChange={(o) => degistir(alan, o.target.checked)} />
                }
              />
            );
          }
          const ortak = {
            label: alan.etiket,
            required: alan.zorunlu,
            error: Boolean(hata(alan)),
            helperText: hata(alan) ?? alan.yardim,
            value: deger ?? '',
            onChange: (o) => degistir(alan, o.target.value),
          };
          if (alan.tip === 'secim') {
            return (
              <TextField key={alan.ad} {...ortak} select slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}>
                <option value="" />
                {alan.secenekler.map((s) => (
                  <option key={s.deger} value={s.deger}>
                    {s.etiket}
                  </option>
                ))}
              </TextField>
            );
          }
          if (alan.tip === 'sayi') {
            return (
              <TextField
                key={alan.ad}
                {...ortak}
                type="number"
                slotProps={{ htmlInput: { min: alan.min, step: 'any' } }}
              />
            );
          }
          if (alan.tip === 'tarih') {
            return <TextField key={alan.ad} {...ortak} type="date" slotProps={{ inputLabel: { shrink: true } }} />;
          }
          return <TextField key={alan.ad} {...ortak} />;
        })}
      {gecerli && <PuanOnizleme faaliyet={taslak} kuralSeti={kuralSeti} aday={aday} />}
      <Box sx={{ display: 'flex', gap: 2 }}>
        <Button variant="contained" onClick={kaydet}>
          Kaydet
        </Button>
        <Button onClick={onVazgec}>Vazgeç</Button>
      </Box>
    </Stack>
  );
}
