import { useMemo, useState } from 'react';
import {
  Box, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, Stack, TextField,
  Typography, useMediaQuery,
} from '@mui/material';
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
 * Faaliyet türünün alanlarını `formAlanlari` ile kuran form; Dialog içinde açılır (dar ekranda tam ekran).
 * `baslangic` verilirse düzenleme kipidir. Puan önizlemesi formun altında sabit bir kutuda durur.
 * @param {{
 *   tur: any, kuralSetiVeri: any, kuralSeti: any, aday: any, baslangic?: any,
 *   onKaydet: (faaliyet: any) => void, onVazgec: () => void,
 * }} props
 */
export default function FaaliyetFormu({ tur, kuralSetiVeri, kuralSeti, aday, baslangic, onKaydet, onVazgec }) {
  const dar = useMediaQuery('(max-width:599.95px)');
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
    <Dialog open onClose={onVazgec} fullScreen={dar} fullWidth maxWidth="sm" aria-labelledby="faaliyet-formu-baslik">
      <DialogTitle id="faaliyet-formu-baslik">
        {baslangic ? 'Faaliyeti düzenle' : 'Faaliyet ekle'}: {tur.kod}
        <Typography variant="body2" color="text.secondary" component="div">
          {tur.ad}
        </Typography>
      </DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2} sx={{ pt: 1 }}>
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
        </Stack>
      </DialogContent>
      {gecerli && (
        <Box sx={{ px: 3, py: 1.5, borderTop: 1, borderColor: 'divider', bgcolor: 'background.default' }}>
          <PuanOnizleme faaliyet={taslak} kuralSeti={kuralSeti} />
        </Box>
      )}
      <DialogActions sx={{ px: 3, py: 1.5 }}>
        <Button onClick={onVazgec}>Vazgeç</Button>
        <Button variant="contained" onClick={kaydet}>
          Kaydet
        </Button>
      </DialogActions>
    </Dialog>
  );
}
