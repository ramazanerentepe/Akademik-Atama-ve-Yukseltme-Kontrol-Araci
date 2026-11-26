import {
  Alert, Box, Button, Paper, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography,
} from '@mui/material';
import KosulKarti from '../../bilesenler/KosulKarti.jsx';
import { sayiMetni } from '../../bilesenler/SayiMetni.jsx';
import YazdirDugmesi from '../../bilesenler/YazdirDugmesi.jsx';
import { etiket } from '../../hesap/etiketler.js';
import { bugunMetni, tarihYaz } from '../../tarih.js';
import '../../yazdir.css';

export const DEGERLENDIRME_NOTU =
  'Yalnızca girdiğiniz değerlere göre hesaplanır, belge kontrolü yapılmaz. Resmî değerlendirmenin yerini tutmaz.';

/**
 * Sonuç raporu: özet bandı, koşul kartları, faaliyet listesi ve uyarılar.
 * @param {{
 *   kuralSetiVeri: any, aday?: any, rapor: any|null, hata: string|null, faaliyetler: any[],
 *   jsonIndir: (kuralSetiGuncellenme: string|null) => void,
 * }} props
 */
export default function SonucAdimi({ kuralSetiVeri, aday, rapor, hata, faaliyetler, jsonIndir }) {
  if (hata) return <Alert severity="error">{hata}</Alert>;
  if (!rapor) return <Alert severity="info">Rapor için kadro ve temel alan seçilmelidir.</Alert>;

  const puanlar = new Map(rapor.faaliyetler.map((f) => [f.id, f.puan]));
  const satirlar = faaliyetler.map((f) => ({ ...f, puan: puanlar.get(f.id) ?? null }));
  const bulunan = new Map(satirlar.map((f) => [f.id, f]));
  const saglanan = rapor.kosulSonuclari.filter((k) => k.saglandi).length;
  const tamam = rapor.tumuSaglandi;

  return (
    <Stack spacing={3}>
      <Paper
        variant="outlined"
        data-testid="ozet-bandi"
        sx={{ p: 2, borderColor: tamam ? 'success.main' : 'error.main', borderWidth: 2 }}
      >
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ justifyContent: 'space-between' }}>
          <Box>
            <Typography variant="h6" component="h2" sx={{ color: tamam ? 'success.main' : 'error.main' }}>
              {tamam ? 'TÜM KOŞULLAR SAĞLANDI' : 'EKSİK KOŞUL VAR'}
            </Typography>
            <Typography>{`${saglanan} / ${rapor.kosulSonuclari.length} koşul sağlandı`}</Typography>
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

      <Stack direction="row" spacing={2} className="yazdirma-gizle">
        <YazdirDugmesi />
        <Button variant="outlined" onClick={() => jsonIndir(kuralSetiVeri?.guncellenmeTarihi ?? null)}>
          JSON indir
        </Button>
      </Stack>

      <Stack spacing={1.5} component="section" aria-label="Koşullar">
        <Typography variant="h6" component="h3">
          Koşullar
        </Typography>
        {rapor.kosulSonuclari.map((sonuc, sira) => (
          <KosulKarti
            key={`${sonuc.maddeNo}-${sira}`}
            sonuc={sonuc}
            faaliyetler={satirlar}
            kuralSetiVeri={kuralSetiVeri}
            aday={aday}
          />
        ))}
      </Stack>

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
