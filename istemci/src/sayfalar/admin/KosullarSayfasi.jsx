import { useState } from 'react';
import { Alert, Box, Button, Paper, Stack, TextField, Typography } from '@mui/material';
import { useAdminGuncelle, useAdminKuralSeti } from '../../api/kancalar.js';
import { etiket } from '../../hesap/etiketler.js';
import AdminSayfa from './AdminSayfa.jsx';
import SayisalParametreDuzenleyici from './SayisalParametreDuzenleyici.jsx';
import { hataMetni } from './yardimcilar.js';

const KADROLAR = ['DR_OGR_UYESI', 'DR_OGR_YENIDEN', 'DOCENT', 'PROFESOR'];
const ALANLAR = ['MUH', 'MIM_SOS_SAG'];

/** Seçili kadro ve alana ait koşulları sıra numarasına göre, alt koşullar üst koşulunun altında olacak biçimde dizer. */
function agacSirala(kosullar, kadro, alan) {
  const liste = kosullar.filter((k) => k.kadro === kadro && (k.temelAlan == null || k.temelAlan === alan));
  const idler = new Set(liste.map((k) => k.id));
  const sirala = (a, b) => a.sira - b.sira || a.id - b.id;
  const cocuklar = new Map();
  for (const k of liste) {
    if (k.ustKosulId != null && idler.has(k.ustKosulId)) {
      cocuklar.set(k.ustKosulId, [...(cocuklar.get(k.ustKosulId) ?? []), k]);
    }
  }
  const sonuc = [];
  const ekle = (k, derinlik) => {
    sonuc.push({ kosul: k, derinlik });
    (cocuklar.get(k.id) ?? []).sort(sirala).forEach((c) => ekle(c, derinlik + 1));
  };
  liste
    .filter((k) => k.ustKosulId == null || !idler.has(k.ustKosulId))
    .sort(sirala)
    .forEach((k) => ekle(k, 0));
  return sonuc;
}

function KosulDuzenleyici({ kosul, derinlik }) {
  const guncelle = useAdminGuncelle(`/api/admin/kosullar/${kosul.id}`);
  const [sablon, setSablon] = useState(/** @type {string | null} */ (null));
  const [hata, setHata] = useState('');
  const ad = `Koşul ${kosul.id}`;

  async function sablonuKaydet() {
    try {
      await guncelle.mutateAsync({ mesajSablonu: sablon });
      setHata('');
    } catch (err) {
      setHata(hataMetni(err));
    } finally {
      setSablon(null);
    }
  }

  return (
    <Paper variant="outlined" sx={{ p: 2, ml: derinlik * 4 }} aria-label={ad}>
      <Stack spacing={1.5}>
        <Typography variant="subtitle1" component="h2">
          {kosul.maddeNo ? `Madde ${kosul.maddeNo} · ` : ''}
          {kosul.tip}
        </Typography>
        {kosul.aciklama && <Typography variant="body2">{kosul.aciklama}</Typography>}
        {hata && <Alert severity="error">{hata}</Alert>}
        <SayisalParametreDuzenleyici
          deger={kosul.parametreler}
          etiketOnEki={ad}
          onKaydet={(parametreler) => guncelle.mutateAsync({ parametreler })}
        />
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ alignItems: { sm: 'flex-start' } }}>
          <TextField
            label="Mesaj şablonu"
            size="small"
            fullWidth
            multiline
            value={sablon ?? kosul.mesajSablonu ?? ''}
            onChange={(o) => setSablon(o.target.value)}
            slotProps={{ htmlInput: { maxLength: 255, 'aria-label': `${ad} mesaj şablonu` } }}
          />
          <Button
            variant="outlined"
            size="small"
            disabled={sablon === null || sablon === kosul.mesajSablonu || guncelle.isPending}
            onClick={sablonuKaydet}
            aria-label={`${ad} şablonu kaydet`}
          >
            Şablonu kaydet
          </Button>
        </Stack>
      </Stack>
    </Paper>
  );
}

export default function KosullarSayfasi() {
  const sorgu = useAdminKuralSeti();
  const [kadro, setKadro] = useState('DR_OGR_UYESI');
  const [alan, setAlan] = useState('MUH');
  const satirlar = agacSirala(sorgu.veri?.kosullar ?? [], kadro, alan);

  return (
    <AdminSayfa baslik="Koşullar" aciklama="Koşulların eşik değerlerini ve ileti şablonlarını düzenleyin." sorgu={sorgu}>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
        <TextField select label="Kadro" slotProps={{ select: { native: true } }} size="small" value={kadro} onChange={(o) => setKadro(o.target.value)} sx={{ minWidth: 260 }}>
          {KADROLAR.map((k) => (
            <option key={k} value={k}>
              {etiket('kadro', k)}
            </option>
          ))}
        </TextField>
        <TextField select label="Temel alan" slotProps={{ select: { native: true } }} size="small" value={alan} onChange={(o) => setAlan(o.target.value)} sx={{ minWidth: 260 }}>
          {ALANLAR.map((a) => (
            <option key={a} value={a}>
              {etiket('temelAlan', a)}
            </option>
          ))}
        </TextField>
      </Stack>
      <Stack spacing={2}>
        {satirlar.length === 0 && <Typography color="text.secondary">Bu seçim için koşul yok.</Typography>}
        {satirlar.map(({ kosul, derinlik }) => (
          <Box key={kosul.id}>
            <KosulDuzenleyici kosul={kosul} derinlik={derinlik} />
          </Box>
        ))}
      </Stack>
    </AdminSayfa>
  );
}
