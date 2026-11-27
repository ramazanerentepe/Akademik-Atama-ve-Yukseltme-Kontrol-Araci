import { useState } from 'react';
import {
  Alert, Box, Button, Chip, CircularProgress, Paper, Stack, Table, TableBody, TableCell, TableContainer, TableHead,
  TableRow, ToggleButton, ToggleButtonGroup, Typography,
} from '@mui/material';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import { DIGER } from '../../bilesenler/FaaliyetTablosu.jsx';
import KosulKarti from '../../bilesenler/KosulKarti.jsx';
import { sayiMetni } from '../../bilesenler/SayiMetni.jsx';
import YazdirDugmesi from '../../bilesenler/YazdirDugmesi.jsx';
import { etiket } from '../../hesap/etiketler.js';
import { bugunMetni, tarihYaz } from '../../tarih.js';
import '../../yazdir.css';

export const DEGERLENDIRME_NOTU =
  'Yalnızca girdiğiniz değerlere göre hesaplanır, belge kontrolü yapılmaz. Resmî değerlendirmenin yerini tutmaz.';

/**
 * Faaliyetleri kategoriye göre gruplar: adet ve puan toplamı. Kategori, faaliyet türünün kural setindeki
 * kategorisidir (faaliyet tablosuyla aynı kural); kural setinde olmayan türler "?" altında toplanır.
 * @param {{ kod: string, puan: number|null }[]} satirlar
 * @param {{ kod: string, ad: string }[]} kategoriler
 * @param {{ kod: string, kategori: string }[]} turler
 */
function kategoriDokumu(satirlar, kategoriler, turler) {
  const kategoriKodu = new Map(turler.map((t) => [t.kod, t.kategori]));
  const gruplar = new Map();
  for (const f of satirlar) {
    const kod = kategoriKodu.get(f.kod) ?? DIGER.kod;
    const ad = kod === DIGER.kod ? DIGER.ad : (kategoriler.find((k) => k.kod === kod)?.ad ?? kod);
    const g = gruplar.get(kod) ?? { kod, ad, adet: 0, puan: 0 };
    g.adet += 1;
    g.puan += f.puan ?? 0;
    gruplar.set(kod, g);
  }
  return [...gruplar.values()].sort((x, y) => x.kod.localeCompare(y.kod, 'tr'));
}

const SUZGECLER = [
  { deger: 'tumu', ad: 'Tümü' },
  { deger: 'eksik', ad: 'Eksik olanlar' },
  { deger: 'saglanan', ad: 'Sağlananlar' },
];

/**
 * Sonuç raporu: durum özeti, süzülebilir koşul kartları, faaliyet dökümü ve uyarılar.
 * @param {{
 *   kuralSetiVeri: any, aday?: any, rapor: any|null, hata: string|null, faaliyetler: any[],
 *   jsonIndir: (kuralSetiGuncellenme: string|null) => void,
 *   onFaaliyetlereDon?: () => void,
 * }} props
 */
export default function SonucAdimi({ kuralSetiVeri, aday, rapor, hata, faaliyetler, jsonIndir, onFaaliyetlereDon }) {
  const [suzgec, setSuzgec] = useState('tumu');
  if (hata) return <Alert severity="error">{hata}</Alert>;
  if (!rapor) return <Alert severity="info">Rapor için kadro ve temel alan seçilmelidir.</Alert>;

  const puanlar = new Map(rapor.faaliyetler.map((f) => [f.id, f.puan]));
  const satirlar = faaliyetler.map((f) => ({ ...f, puan: puanlar.get(f.id) ?? null }));
  const bulunan = new Map(satirlar.map((f) => [f.id, f]));
  const saglanan = rapor.kosulSonuclari.filter((k) => k.saglandi).length;
  const tamam = rapor.tumuSaglandi;
  const toplam = rapor.kosulSonuclari.length;
  const yuzde = toplam > 0 ? (saglanan / toplam) * 100 : 100;
  const suzgecUyar = (k) => suzgec === 'tumu' || (suzgec === 'eksik' ? !k.saglandi : k.saglandi);
  const uyanSayisi = rapor.kosulSonuclari.filter(suzgecUyar).length;
  const dokum = kategoriDokumu(satirlar, kuralSetiVeri?.kategoriler ?? [], kuralSetiVeri?.faaliyetTurleri ?? []);
  const durum = tamam ? 'success' : 'warning';

  return (
    <Stack spacing={3}>
      <Paper
        variant="outlined"
        data-testid="ozet-bandi"
        sx={{ p: { xs: 2, sm: 3 }, borderColor: `${durum}.main`, borderWidth: 2 }}
      >
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={3} sx={{ alignItems: { sm: 'center' } }}>
          <Box sx={{ position: 'relative', display: 'inline-flex', alignSelf: { xs: 'center', sm: 'auto' } }}>
            <CircularProgress
              variant="determinate"
              value={yuzde}
              size={96}
              thickness={5}
              color={durum}
              aria-label={`${toplam} koşuldan ${saglanan} tanesi sağlandı`}
            />
            <Box sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }} aria-hidden="true">
              <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                {`${saglanan}/${toplam}`}
              </Typography>
            </Box>
          </Box>
          <Box sx={{ flexGrow: 1 }}>
            <Chip
              color={durum}
              icon={tamam ? <CheckCircleOutlineIcon /> : <ErrorOutlineIcon />}
              label={tamam ? 'Tüm koşullar sağlandı' : 'Eksik koşul var'}
              sx={{ fontWeight: 600, mb: 1 }}
            />
            <Typography>{`${saglanan} / ${toplam} koşul sağlandı`}</Typography>
            <Typography variant="h4" component="p" data-testid="sonuc-genel-toplam">
              {sayiMetni(rapor.genelToplam)}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              genel toplam puan
            </Typography>
          </Box>
          <Box sx={{ textAlign: { sm: 'right' } }}>
            <Typography variant="subtitle2">{kuralSetiVeri?.ad}</Typography>
            {aday?.kadro && aday?.temelAlan && (
              <Typography variant="body2" data-testid="aday-ozeti">
                {`${etiket('kadro', aday.kadro)} — ${etiket('temelAlan', aday.temelAlan)}`}
              </Typography>
            )}
            <Typography variant="body2" color="text.secondary">
              {`Kural seti güncellenme: ${tarihYaz(kuralSetiVeri?.guncellenmeTarihi)}`}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {`Rapor tarihi: ${tarihYaz(bugunMetni())}`}
            </Typography>
          </Box>
        </Stack>
      </Paper>

      <Stack direction="row" spacing={1.5} useFlexGap className="yazdirma-gizle" sx={{ flexWrap: 'wrap' }}>
        <YazdirDugmesi />
        <Button variant="outlined" onClick={() => jsonIndir(kuralSetiVeri?.guncellenmeTarihi ?? null)}>
          JSON indir
        </Button>
        {onFaaliyetlereDon && (
          <Button variant="text" onClick={onFaaliyetlereDon}>
            Faaliyetlere dön
          </Button>
        )}
      </Stack>

      <Stack spacing={1.5} component="section" aria-label="Koşullar">
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap' }}>
          <Typography variant="h6" component="h3">
            Koşullar
          </Typography>
          <ToggleButtonGroup
            exclusive
            size="small"
            value={suzgec}
            aria-label="Koşul süzgeci"
            className="yazdirma-gizle"
            onChange={(_, deger) => deger && setSuzgec(deger)}
          >
            {SUZGECLER.map((s) => (
              <ToggleButton key={s.deger} value={s.deger}>
                {s.ad}
              </ToggleButton>
            ))}
          </ToggleButtonGroup>
        </Box>
        {uyanSayisi === 0 && <Alert severity="info">Bu süzgece uyan koşul yok.</Alert>}
        {/* Tüm kartlar çizilir; süzgece uymayanlar ekranda gizlenir, baskıda yine görünür. */}
        {rapor.kosulSonuclari.map((sonuc, sira) => (
          <Box
            key={`${sonuc.maddeNo}-${sira}`}
            className={suzgecUyar(sonuc) ? undefined : 'suzgec-gizli'}
            sx={suzgecUyar(sonuc) ? undefined : { display: 'none' }}
          >
            <KosulKarti sonuc={sonuc} faaliyetler={satirlar} kuralSetiVeri={kuralSetiVeri} aday={aday} />
          </Box>
        ))}
      </Stack>

      {dokum.length > 0 && (
        <Box component="section" aria-label="Faaliyet dökümü">
          <Typography variant="h6" component="h3" sx={{ mb: 1 }}>
            Faaliyet dökümü
          </Typography>
          <TableContainer>
            <Table size="small" aria-label="Kategori toplamları">
              <TableHead>
                <TableRow>
                  <TableCell>Kategori</TableCell>
                  <TableCell align="right">Adet</TableCell>
                  <TableCell align="right">Puan</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {dokum.map((g) => (
                  <TableRow key={g.kod}>
                    <TableCell>{g.ad === g.kod ? g.kod : `${g.kod} — ${g.ad}`}</TableCell>
                    <TableCell align="right">{g.adet}</TableCell>
                    <TableCell align="right">{sayiMetni(g.puan)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Box>
      )}

      {satirlar.length > 0 && (
        <Box component="section" aria-label="Faaliyetler">
          <Typography variant="h6" component="h3" sx={{ mb: 1 }}>
            Faaliyetler
          </Typography>
          <TableContainer>
            <Table size="small" aria-label="Rapordaki faaliyetler">
              <TableHead>
                <TableRow>
                  <TableCell>Kod</TableCell>
                  <TableCell>Başlık</TableCell>
                  <TableCell>Tarih</TableCell>
                  <TableCell align="right">Puan</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {satirlar.map((f) => (
                  <TableRow key={f.id}>
                    <TableCell>{f.kod}</TableCell>
                    <TableCell>{f.baslik}</TableCell>
                    <TableCell>{tarihYaz(f.tarih)}</TableCell>
                    <TableCell align="right">{f.puan === null ? '—' : sayiMetni(f.puan)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Box>
      )}

      {rapor.uyarilar.length > 0 && (
        <Alert severity="warning" role="region" aria-label="Uyarılar">
          <Typography variant="subtitle2">Hesaba katılmayan faaliyetler</Typography>
          <Box component="ul" sx={{ m: 0, pl: 2 }}>
            {rapor.uyarilar.map((u, sira) => {
              const f = bulunan.get(u.faaliyetId);
              return (
                <li key={`${u.faaliyetId}-${sira}`}>
                  {f ? `${f.baslik || f.kod} (${f.kod}): ${u.mesaj}` : u.mesaj}
                </li>
              );
            })}
          </Box>
        </Alert>
      )}

      <Typography variant="body2" color="text.secondary" data-testid="degerlendirme-notu">
        {DEGERLENDIRME_NOTU}
      </Typography>
    </Stack>
  );
}
