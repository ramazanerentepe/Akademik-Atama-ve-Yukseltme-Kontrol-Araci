import { useMemo, useState } from 'react';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  List,
  ListItemButton,
  ListItemText,
  Stack,
  TextField,
  Typography,
} from '@mui/material';

const kucuk = (metin) => String(metin ?? '').toLocaleLowerCase('tr');

/**
 * Faaliyet türlerini kategoriye göre açılır-kapanır liste olarak gösterir; kod ya da ad ile aranabilir.
 * `baslicaEserKodlari`ndaki türlerde ★ görünür.
 * @param {{
 *   kategoriler: { kod: string, ad: string, sira?: number }[],
 *   turler: { kod: string, ad: string, kategori: string, aktif?: boolean }[],
 *   baslicaEserKodlari?: Set<string>,
 *   onSec: (tur: any) => void,
 * }} props
 */
export default function KategoriAgaci({ kategoriler, turler, baslicaEserKodlari = new Set(), onSec }) {
  const [sorgu, setSorgu] = useState('');
  const [acik, setAcik] = useState(() => new Set());
  const aranan = kucuk(sorgu.trim());

  const gruplar = useMemo(() => {
    const aktifler = turler.filter((t) => t.aktif !== false);
    return kategoriler
      .map((kategori) => ({
        kategori,
        turler: aktifler.filter(
          (t) =>
            t.kategori === kategori.kod &&
            (!aranan || kucuk(t.kod).includes(aranan) || kucuk(t.ad).includes(aranan)),
        ),
      }))
      .filter((g) => g.turler.length > 0);
  }, [kategoriler, turler, aranan]);

  function degistir(kod) {
    setAcik((onceki) => {
      const yeni = new Set(onceki);
      if (yeni.has(kod)) yeni.delete(kod);
      else yeni.add(kod);
      return yeni;
    });
  }

  return (
    <Stack spacing={2}>
      <TextField
        type="search"
        label="Faaliyet ara (kod ya da ad)"
        value={sorgu}
        onChange={(o) => setSorgu(o.target.value)}
        size="small"
      />
      {gruplar.length === 0 && <Typography color="text.secondary">Eşleşen faaliyet türü yok.</Typography>}
      {gruplar.map(({ kategori, turler: liste }) => (
        <Accordion
          key={kategori.kod}
          disableGutters
          variant="outlined"
          expanded={aranan ? true : acik.has(kategori.kod)}
          onChange={() => degistir(kategori.kod)}
          slotProps={{ transition: { unmountOnExit: true } }}
        >
          <AccordionSummary>
            <Typography>{`${kategori.kod} — ${kategori.ad}`}</Typography>
          </AccordionSummary>
          <AccordionDetails sx={{ p: 0 }}>
            <List dense disablePadding>
              {liste.map((tur) => (
                <ListItemButton key={tur.kod} onClick={() => onSec(tur)}>
                  <ListItemText primary={tur.kod} secondary={tur.ad} />
                  {baslicaEserKodlari.has(tur.kod) && (
                    <span aria-label="Başlıca eser olabilir" title="Başlıca eser olabilir">
                      ★
                    </span>
                  )}
                </ListItemButton>
              ))}
            </List>
          </AccordionDetails>
        </Accordion>
      ))}
    </Stack>
  );
}
