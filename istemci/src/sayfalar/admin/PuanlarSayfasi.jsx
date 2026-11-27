import { Fragment, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Collapse,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { useAdminGuncelle, useAdminKuralSeti } from '../../api/kancalar.js';
import AdminSayfa from './AdminSayfa.jsx';
import SayisalParametreDuzenleyici from './SayisalParametreDuzenleyici.jsx';
import { ZEBRA, hataMetni, sayiCoz, sayiYaz } from './yardimcilar.js';

function kucukHarf(metin) {
  return String(metin ?? '').toLocaleLowerCase('tr-TR');
}

/** Puan hücresi: Enter kaydeder, odak kaybı da değişmişse kaydeder, Escape vazgeçirir; hata olursa eski değere döner. */
function PuanHucresi({ tur, secenek, hataBildir }) {
  const guncelle = useAdminGuncelle(`/api/admin/puan-secenekleri/${secenek.id}`);
  const [girdi, setGirdi] = useState(/** @type {string | null} */ (null));

  async function kaydet() {
    if (guncelle.isPending || girdi === null) return;
    const puan = sayiCoz(girdi);
    if (puan === null) {
      hataBildir(`${tur.kod} ${secenek.etiket}: geçerli bir puan girin`);
      setGirdi(null);
      return;
    }
    if (puan === secenek.puan) {
      setGirdi(null);
      return;
    }
    try {
      await guncelle.mutateAsync({ puan });
      hataBildir('');
    } catch (err) {
      hataBildir(`${tur.kod} ${secenek.etiket}: ${hataMetni(err)}`);
    } finally {
      setGirdi(null);
    }
  }

  return (
    <TextField
      size="small"
      value={girdi ?? sayiYaz(secenek.puan)}
      onChange={(o) => setGirdi(o.target.value)}
      onKeyDown={(o) => {
        if (o.key === 'Enter') {
          o.preventDefault();
          kaydet();
        } else if (o.key === 'Escape') {
          setGirdi(null);
        }
      }}
      onBlur={kaydet}
      slotProps={{
        htmlInput: { inputMode: 'decimal', readOnly: guncelle.isPending, 'aria-label': `${tur.kod} ${secenek.etiket} puanı` },
      }}
      sx={{ width: 110 }}
    />
  );
}

function AktifAnahtari({ tur, hataBildir }) {
  const guncelle = useAdminGuncelle(`/api/admin/faaliyet-turleri/${tur.id}`);
  async function degistir(aktif) {
    try {
      await guncelle.mutateAsync({ aktif });
      hataBildir('');
    } catch (err) {
      hataBildir(`${tur.kod}: ${hataMetni(err)}`);
    }
  }
  return (
    <Switch
      checked={Boolean(tur.aktif)}
      disabled={guncelle.isPending}
      onChange={(o) => degistir(o.target.checked)}
      inputProps={{ role: 'switch', 'aria-label': `${tur.kod} aktif` }}
    />
  );
}

function ParametrePaneli({ tur }) {
  const guncelle = useAdminGuncelle(`/api/admin/faaliyet-turleri/${tur.id}`);
  return (
    <SayisalParametreDuzenleyici
      deger={tur.yontemParametreleri}
      etiketOnEki={tur.kod}
      onKaydet={(yontemParametreleri) => guncelle.mutateAsync({ yontemParametreleri })}
    />
  );
}

function sayisalParametreVarMi(x) {
  if (typeof x === 'number') return Number.isFinite(x);
  if (x !== null && typeof x === 'object' && !Array.isArray(x)) return Object.values(x).some(sayisalParametreVarMi);
  return false;
}

function TurSatirlari({ tur, hataBildir }) {
  const [acik, setAcik] = useState(false);
  const secenekler = tur.secenekler ?? [];
  const parametreVar = sayisalParametreVarMi(tur.yontemParametreleri);

  return (
    <Fragment>
      {(secenekler.length > 0 ? secenekler : [null]).map((secenek, i) => (
        <TableRow key={secenek?.id ?? `bos-${tur.id}`} sx={!tur.aktif ? { opacity: 0.6 } : undefined}>
          <TableCell>{i === 0 ? tur.kod : ''}</TableCell>
          <TableCell>{i === 0 ? tur.ad : ''}</TableCell>
          <TableCell>{secenek ? secenek.etiket : '—'}</TableCell>
          <TableCell>{secenek && <PuanHucresi tur={tur} secenek={secenek} hataBildir={hataBildir} />}</TableCell>
          <TableCell>{i === 0 && <AktifAnahtari tur={tur} hataBildir={hataBildir} />}</TableCell>
          <TableCell>
            {i === 0 && parametreVar && (
              <Button
                size="small"
                aria-expanded={acik}
                aria-label={`${tur.kod} parametreleri`}
                onClick={() => setAcik((a) => !a)}
              >
                Parametreler
              </Button>
            )}
          </TableCell>
        </TableRow>
      ))}
      {parametreVar && (
        <TableRow>
          <TableCell colSpan={6} sx={{ py: 0, borderBottom: acik ? undefined : 'none' }}>
            <Collapse in={acik} unmountOnExit>
              <Box sx={{ py: 2 }}>
                <ParametrePaneli tur={tur} />
              </Box>
            </Collapse>
          </TableCell>
        </TableRow>
      )}
    </Fragment>
  );
}

export default function PuanlarSayfasi() {
  const sorgu = useAdminKuralSeti();
  const [arama, setArama] = useState('');
  const [hata, setHata] = useState('');
  const veri = sorgu.veri;

  const kategoriler = [...(veri?.kategoriler ?? [])].sort((a, b) => a.sira - b.sira);
  const aranan = kucukHarf(arama.trim());
  const turler = [...(veri?.faaliyetTurleri ?? [])]
    .sort((a, b) => a.sira - b.sira)
    .filter((t) => !aranan || kucukHarf(t.kod).includes(aranan) || kucukHarf(t.ad).includes(aranan));
  const gruplar = kategoriler
    .map((k) => ({ kategori: k, turler: turler.filter((t) => t.kategori === k.kod) }))
    .filter((g) => g.turler.length > 0);

  return (
    <AdminSayfa baslik="Puanlar" aciklama="Faaliyet türlerinin puanlarını, aktiflik durumunu ve yöntem parametrelerini düzenleyin." sorgu={sorgu}>
      <TextField
        label="Kod ya da ad ile ara"
        size="small"
        value={arama}
        onChange={(o) => setArama(o.target.value)}
        sx={{ maxWidth: 360 }}
      />
      {hata && (
        <Alert severity="error" onClose={() => setHata('')}>
          {hata}
        </Alert>
      )}
      {gruplar.length === 0 && <Typography color="text.secondary">Eşleşen faaliyet türü yok.</Typography>}
      <Stack spacing={3}>
        {gruplar.map(({ kategori, turler: grup }) => (
          <Box key={kategori.kod} component="section" aria-labelledby={`kategori-${kategori.kod}`}>
            <Typography variant="h6" component="h2" id={`kategori-${kategori.kod}`} sx={{ mb: 1 }}>
              {kategori.kod} · {kategori.ad}
            </Typography>
            <Box sx={{ overflow: 'auto', maxHeight: '70vh' }}>
              <Table size="small" stickyHeader sx={ZEBRA} aria-label={`${kategori.kod} puanları`}>
                <TableHead>
                  <TableRow>
                    <TableCell>Kod</TableCell>
                    <TableCell>Ad</TableCell>
                    <TableCell>Seçenek</TableCell>
                    <TableCell>Puan</TableCell>
                    <TableCell>Aktif</TableCell>
                    <TableCell />
                  </TableRow>
                </TableHead>
                <TableBody>
                  {grup.map((tur) => (
                    <TurSatirlari key={tur.id} tur={tur} hataBildir={setHata} />
                  ))}
                </TableBody>
              </Table>
            </Box>
          </Box>
        ))}
      </Stack>
    </AdminSayfa>
  );
}
