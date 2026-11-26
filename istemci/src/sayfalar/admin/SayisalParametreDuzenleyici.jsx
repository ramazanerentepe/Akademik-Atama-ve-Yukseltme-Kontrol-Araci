import { useState } from 'react';
import { Alert, Box, Button, Stack, TextField, Typography } from '@mui/material';
import { useKaydedilmemisDegisiklik } from './KaydedilmemisDegisiklik.jsx';
import { hataMetni, sayiCoz, sayiYaz } from './yardimcilar.js';

/** Yalnızca tam sayı olabilen yaprak anahtarları (sunucudakiyle aynı). */
const TAM_SAYI_ANAHTARLARI = new Set(['adet', 'maxAdet', 'pencereYil', 'gerekliAdet', 'bursiyerMinAy']);

const duzNesne = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);

function saltMetin(x) {
  if (Array.isArray(x)) return x.map((e) => (typeof e === 'object' && e !== null ? JSON.stringify(e) : String(e))).join(', ');
  if (typeof x === 'boolean') return x ? 'evet' : 'hayır';
  if (x === null || x === undefined) return '—';
  return String(x);
}

/**
 * Nesneyi gezip sayısal yaprakları (düzenlenebilir) ve diğer yaprakları (salt okunur) ayırır.
 * @returns {{ sayisal: { yol: string[], deger: number }[], salt: { yol: string[], metin: string }[] }}
 */
function yapraklariTopla(deger, yol = [], sonuc = { sayisal: [], salt: [] }) {
  if (duzNesne(deger)) {
    for (const k of Object.keys(deger)) yapraklariTopla(deger[k], [...yol, k], sonuc);
  } else if (typeof deger === 'number' && Number.isFinite(deger)) {
    sonuc.sayisal.push({ yol, deger });
  } else {
    sonuc.salt.push({ yol, metin: saltMetin(deger) });
  }
  return sonuc;
}

function icIceKoy(degisiklikler) {
  const kok = {};
  for (const { yol, deger } of degisiklikler) {
    let hedef = kok;
    yol.slice(0, -1).forEach((k) => {
      hedef[k] ??= {};
      hedef = hedef[k];
    });
    hedef[yol[yol.length - 1]] = deger;
  }
  return kok;
}

/**
 * Parametre nesnesindeki her sayısal yaprak için sayı alanı, diğer yapraklar için salt okunur metin gösterir.
 * "Kaydet" yalnızca değişen sayısal yaprakları iç içe nesne olarak `onKaydet`e verir (sunucu birleştirir).
 * `onKaydet` reddederse sunucu gerekçesi gösterilir ve alanlar kayıtlı değerlere döner.
 * @param {{ deger: any, onKaydet: (degisen: Object<string, any>) => Promise<unknown>, etiketOnEki?: string }} props
 */
export default function SayisalParametreDuzenleyici({ deger, onKaydet, etiketOnEki = '' }) {
  const [girdi, setGirdi] = useState(/** @type {Object<string, string>} */ ({}));
  const [hata, setHata] = useState('');
  const [kaydediliyor, setKaydediliyor] = useState(false);
  const { sayisal, salt } = yapraklariTopla(deger ?? {});

  const anahtar = (yol) => yol.join('.');
  const degisenAnahtarlar = sayisal.filter((y) => anahtar(y.yol) in girdi && girdi[anahtar(y.yol)] !== sayiYaz(y.deger));
  useKaydedilmemisDegisiklik(
    degisenAnahtarlar.length > 0 ? `${etiketOnEki || 'Parametre'}: kaydedilmemiş düzenlemeler var` : null,
  );

  async function kaydet(olay) {
    olay.preventDefault();
    if (degisenAnahtarlar.length === 0 || kaydediliyor) return;
    const degisiklikler = [];
    for (const y of degisenAnahtarlar) {
      const ad = anahtar(y.yol);
      const tam = TAM_SAYI_ANAHTARLARI.has(y.yol[y.yol.length - 1]);
      const sayi = sayiCoz(girdi[ad], tam);
      if (sayi === null) {
        setHata(tam && sayiCoz(girdi[ad]) !== null ? `Bu alan tam sayı olmalıdır: ${ad}` : `Geçerli bir sayı girin: ${ad}`);
        return;
      }
      degisiklikler.push({ yol: y.yol, deger: sayi });
    }
    setKaydediliyor(true);
    try {
      await onKaydet(icIceKoy(degisiklikler));
      setHata('');
    } catch (err) {
      setHata(hataMetni(err));
    } finally {
      setGirdi({});
      setKaydediliyor(false);
    }
  }

  if (sayisal.length === 0 && salt.length === 0) {
    return <Typography variant="body2" color="text.secondary">Parametre yok.</Typography>;
  }

  return (
    <Box component="form" onSubmit={kaydet} noValidate>
      <Stack spacing={1.5}>
        {hata && <Alert severity="error">{hata}</Alert>}
        {sayisal.length > 0 && (
          <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 2 }}>
            {sayisal.map((y) => {
              const ad = anahtar(y.yol);
              return (
                <TextField
                  key={ad}
                  size="small"
                  label={ad}
                  value={ad in girdi ? girdi[ad] : sayiYaz(y.deger)}
                  onChange={(o) => setGirdi((g) => ({ ...g, [ad]: o.target.value }))}
                  slotProps={{
                    htmlInput: { inputMode: 'decimal', 'aria-label': `${etiketOnEki} ${ad}`.trim() },
                  }}
                  sx={{ width: 160 }}
                />
              );
            })}
          </Stack>
        )}
        {salt.map((y) => (
          <Typography key={anahtar(y.yol)} variant="body2" color="text.secondary">
            {anahtar(y.yol)}: {y.metin}
          </Typography>
        ))}
        {sayisal.length > 0 && (
          <Box>
            <Button type="submit" variant="contained" size="small" disabled={degisenAnahtarlar.length === 0 || kaydediliyor}>
              Kaydet
            </Button>
          </Box>
        )}
      </Stack>
    </Box>
  );
}
