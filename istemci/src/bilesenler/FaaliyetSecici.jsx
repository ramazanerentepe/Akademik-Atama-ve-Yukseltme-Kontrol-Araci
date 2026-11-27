import { useMemo, useState } from 'react';
import {
  Autocomplete, Box, Chip, List, ListItemButton, ListItemText, Stack, TextField, Tooltip, Typography,
} from '@mui/material';

const kucuk = (metin) => String(metin ?? '').toLocaleLowerCase('tr');
const secenekEtiketi = (tur) => `${tur.kod} — ${tur.ad}`;

function Yildiz() {
  return (
    <Chip
      size="small"
      color="secondary"
      variant="outlined"
      label="★"
      aria-label="Başlıca eser olabilir"
      title="Başlıca eser olabilir"
      sx={{ ml: 1 }}
    />
  );
}

/**
 * Faaliyet türü seçici: üstte tüm türlerde (kod + ad) arama yapan Autocomplete, altında kategori çipleri;
 * seçilen kategorinin türleri kompakt listede görünür. `baslicaEserKodlari`ndaki türlerde ★ çipi bulunur.
 * @param {{
 *   kategoriler: { kod: string, ad: string, sira?: number }[],
 *   turler: { kod: string, ad: string, kategori: string, aktif?: boolean }[],
 *   baslicaEserKodlari?: Set<string>,
 *   onSec: (tur: any) => void,
 *   girdiRef?: import('react').Ref<HTMLInputElement>,  // arama girdisi; form kapanınca odak buraya döner
 * }} props
 */
export default function FaaliyetSecici({ kategoriler, turler, baslicaEserKodlari = new Set(), onSec, girdiRef }) {
  const [secili, setSecili] = useState(null);
  const aktifler = useMemo(() => turler.filter((t) => t.aktif !== false), [turler]);
  const liste = useMemo(() => aktifler.filter((t) => t.kategori === secili), [aktifler, secili]);
  const kategori = kategoriler.find((k) => k.kod === secili);

  function filtre(secenekler, { inputValue }) {
    const aranan = kucuk(inputValue.trim());
    if (!aranan) return secenekler;
    return secenekler.filter((t) => kucuk(t.kod).includes(aranan) || kucuk(t.ad).includes(aranan));
  }

  return (
    <Stack spacing={2}>
      <Autocomplete
        options={aktifler}
        value={null}
        blurOnSelect
        clearOnBlur
        getOptionLabel={secenekEtiketi}
        isOptionEqualToValue={(a, b) => a.kod === b.kod}
        filterOptions={filtre}
        noOptionsText="Eşleşen faaliyet türü yok."
        onChange={(_, tur) => tur && onSec(tur)}
        renderOption={({ key, ...props }, tur) => (
          <Box component="li" key={key} {...props}>
            <ListItemText primary={tur.kod} secondary={tur.ad} />
            {baslicaEserKodlari.has(tur.kod) && <Yildiz />}
          </Box>
        )}
        renderInput={(parametreler) => (
          <TextField {...parametreler} inputRef={girdiRef} label="Faaliyet ara (kod ya da ad)" size="small" />
        )}
      />
      <Box>
        <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1 }}>
          Ya da kategoriye göre seçin
        </Typography>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }} role="group" aria-label="Kategoriler">
          {kategoriler.map((k) => (
            <Tooltip key={k.kod} title={k.ad}>
              <Chip
                label={k.kod}
                aria-label={`${k.kod} — ${k.ad}`}
                aria-pressed={secili === k.kod}
                color={secili === k.kod ? 'primary' : 'default'}
                variant={secili === k.kod ? 'filled' : 'outlined'}
                onClick={() => setSecili(secili === k.kod ? null : k.kod)}
              />
            </Tooltip>
          ))}
        </Box>
      </Box>
      {kategori && (
        <Box>
          <Typography variant="subtitle1" component="h3" sx={{ mb: 0.5 }}>
            {`${kategori.kod} — ${kategori.ad}`}
          </Typography>
          <List dense disablePadding sx={{ border: 1, borderColor: 'divider', borderRadius: 2 }}>
            {liste.map((tur) => (
              <ListItemButton key={tur.kod} onClick={() => onSec(tur)} divider>
                <ListItemText primary={tur.kod} secondary={tur.ad} />
                {baslicaEserKodlari.has(tur.kod) && <Yildiz />}
              </ListItemButton>
            ))}
            {liste.length === 0 && (
              <Typography sx={{ p: 2 }} color="text.secondary">
                Bu kategoride faaliyet türü yok.
              </Typography>
            )}
          </List>
        </Box>
      )}
    </Stack>
  );
}
