import { useState } from 'react';
import { Alert, Box, Button, IconButton, Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField } from '@mui/material';
import { useAdminGuncelle, useAdminKuralSeti } from '../../api/kancalar.js';
import AdminSayfa from './AdminSayfa.jsx';
import { useKaydedilmemisDegisiklik } from './KaydedilmemisDegisiklik.jsx';
import { ZEBRA, hataMetni, sayiCoz, sayiYaz } from './yardimcilar.js';

const bosYazi = (d) => (d === null || d === undefined ? '' : sayiYaz(d));

const ALANLAR = [
  ['min', 'en az', ''],
  ['max', 'en çok', 'açık uçlu'],
  ['ilkIsim', 'ilk isim', ''],
  ['digerleri', 'diğerleri', 'yok'],
];

function satirlaraCevir(kayitli) {
  return [...kayitli]
    .sort((a, b) => a.yazarSayisiMin - b.yazarSayisiMin)
    .map((s) => ({
      min: bosYazi(s.yazarSayisiMin),
      max: bosYazi(s.yazarSayisiMax),
      ilkIsim: bosYazi(s.ilkIsim),
      digerleri: bosYazi(s.digerleri),
    }));
}

/** Tüm tabloyu düzenler; "Kaydet" tabloyu bütün olarak PUT eder, sunucu gerekçesi tablonun üstünde görünür. */
function Ek1Tablosu({ kayitli }) {
  const guncelle = useAdminGuncelle('/api/admin/yazar-carpanlari', 'PUT');
  const [satirlar, setSatirlar] = useState(() => satirlaraCevir(kayitli));
  const [hata, setHata] = useState('');
  useKaydedilmemisDegisiklik(
    JSON.stringify(satirlar) !== JSON.stringify(satirlaraCevir(kayitli))
      ? 'Ek-1 tablosunda kaydedilmemiş düzenlemeler var'
      : null,
  );

  const alanDegistir = (i, alan, deger) =>
    setSatirlar((s) => s.map((satir, j) => (j === i ? { ...satir, [alan]: deger } : satir)));

  function satirEkle() {
    setSatirlar((s) => {
      const son = s[s.length - 1];
      if (!son) return [{ min: '1', max: '', ilkIsim: '', digerleri: '' }];
      const sonMin = sayiCoz(son.min, true);
      const sonMax = son.max.trim() === '' ? null : sayiCoz(son.max, true);
      // Önceki son satır açık uçluysa kapatılır, yeni satır açık uçlu son satır olur.
      const kapali = son.max.trim() === '' && sonMin !== null ? { ...son, max: String(sonMin) } : son;
      const yeniMin = (sonMax ?? sonMin ?? 0) + 1;
      return [...s.slice(0, -1), kapali, { min: String(yeniMin), max: '', ilkIsim: son.ilkIsim, digerleri: son.digerleri }];
    });
  }

  function satirSil(i) {
    setSatirlar((s) => {
      const kalan = s.filter((_, j) => j !== i);
      // Son satır silinirse yeni son satır açık uçlu olur.
      if (i === s.length - 1 && kalan.length > 0) kalan[kalan.length - 1] = { ...kalan[kalan.length - 1], max: '' };
      return kalan;
    });
  }

  async function kaydet() {
    const govde = [];
    for (let i = 0; i < satirlar.length; i++) {
      const s = satirlar[i];
      const min = sayiCoz(s.min, true);
      const maxBos = s.max.trim() === '';
      const max = maxBos ? null : sayiCoz(s.max, true);
      const ilkIsim = sayiCoz(s.ilkIsim);
      const digerBos = s.digerleri.trim() === '';
      const digerleri = digerBos ? null : sayiCoz(s.digerleri);
      if (min === null || (!maxBos && max === null) || ilkIsim === null || (!digerBos && digerleri === null)) {
        setHata(`Satır ${i + 1}: geçerli bir sayı girin`);
        return;
      }
      govde.push({ yazarSayisiMin: min, yazarSayisiMax: max, ilkIsim, digerleri });
    }
    try {
      await guncelle.mutateAsync(govde);
      setHata('');
    } catch (err) {
      setHata(hataMetni(err));
    }
  }

  return (
    <Stack spacing={2}>
      {hata && <Alert severity="error">{hata}</Alert>}
      <Box sx={{ overflow: 'auto', maxHeight: '70vh' }}>
        <Table size="small" stickyHeader sx={ZEBRA} aria-label="Yazar çarpanları">
          <TableHead>
            <TableRow>
              <TableCell>Yazar sayısı (en az)</TableCell>
              <TableCell>Yazar sayısı (en çok)</TableCell>
              <TableCell>İlk isim</TableCell>
              <TableCell>Diğerleri</TableCell>
              <TableCell />
            </TableRow>
          </TableHead>
          <TableBody>
            {satirlar.map((s, i) => (
              <TableRow key={i}>
                {ALANLAR.map(([alan, ad, ipucu]) => (
                  <TableCell key={alan}>
                    <TextField
                      size="small"
                      value={s[alan]}
                      placeholder={ipucu}
                      onChange={(o) => alanDegistir(i, alan, o.target.value)}
                      slotProps={{ htmlInput: { inputMode: 'decimal', 'aria-label': `Satır ${i + 1} ${ad}` } }}
                      sx={{ width: 130 }}
                    />
                  </TableCell>
                ))}
                <TableCell>
                  <IconButton size="small" aria-label={`Satır ${i + 1} sil`} disabled={satirlar.length <= 1} onClick={() => satirSil(i)}>
                    ✕
                  </IconButton>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Box>
      <Stack direction="row" spacing={1}>
        <Button variant="outlined" onClick={satirEkle}>
          Satır ekle
        </Button>
        <Button variant="contained" onClick={kaydet} disabled={guncelle.isPending}>
          Kaydet
        </Button>
        <Button
          onClick={() => {
            setSatirlar(satirlaraCevir(kayitli));
            setHata('');
          }}
        >
          Değişiklikleri geri al
        </Button>
      </Stack>
    </Stack>
  );
}

export default function Ek1Sayfasi() {
  const sorgu = useAdminKuralSeti();
  const kayitli = sorgu.veri?.yazarCarpanlari ?? [];
  return (
    <AdminSayfa baslik="Ek-1" aciklama="Yazar sayısına göre ilk isim ve diğer yazar çarpanlarını düzenleyin." sorgu={sorgu}>
      <Ek1Tablosu key={JSON.stringify(kayitli)} kayitli={kayitli} />
    </AdminSayfa>
  );
}
