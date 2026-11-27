import { useId, useState } from 'react';
import { Alert, Box, Button, Chip, Collapse, LinearProgress, Paper, Stack, Tooltip, Typography } from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { eksikTarihIpucu } from '../hesap/tarihIpuclari.js';
import { ilerlemeYuzdesi, onayTipiMi } from './KosulIlerleme.jsx';
import { sayiMetni } from './SayiMetni.jsx';

/**
 * Koşulun ek bilgilerini (ikame, başlıca eser ret nedenleri, atama yılı eksikliği …) metin satırlarına çevirir.
 * @param {any} sonuc
 * @param {(id: string) => string} ad
 * @returns {string[]}
 */
function ekSatirlar(sonuc, ad) {
  const detay = sonuc.detay ?? {};
  const satirlar = [];
  if (detay.esikCarpaniEksik) satirlar.push('Son atama yılı beyanı girilmemiş');
  if ('ana' in detay && 'ikame' in detay) {
    let satir = `Ana + ikame: ${sayiMetni(detay.ana)} + ${sayiMetni(detay.ikame)}`;
    if (detay.altEsikMevcut != null) satir += ` (alt eşikte sayılan: ${sayiMetni(detay.altEsikMevcut)})`;
    satirlar.push(satir);
  }
  if ('altSartGerekli' in detay) {
    satirlar.push(`Alt şart: ${sayiMetni(detay.altSartMevcut)} / ${sayiMetni(detay.altSartGerekli)}`);
  }
  if (detay.saglayan) satirlar.push(`Sağlayan: Madde ${detay.saglayan}`);
  if (detay.enAzBiriSonraSaglandi === false) {
    satirlar.push('Sayılan eserlerden en az biri gerekli sınır tarihinden sonra olmalı');
  }
  for (const u of detay.uymayanlar ?? []) satirlar.push(`${ad(u.id)}: ${u.nedenler.join(', ')}`);
  return satirlar;
}

/**
 * Tek koşulun sonucu: solda durum rengi, başlıkta madde no ve kısa açıklama, altında ilerleme çubuğu.
 * Sağlanmayan koşulda uyarı kutusu (mesaj, eksik, tarih ipucu) görünür; alt koşullar, ikame,
 * uymayan eserler ve sayılan faaliyetler açılır "Ayrıntılar" bölümündedir (yazdırırken hep açık).
 * @param {{
 *   sonuc: any,
 *   faaliyetler: { id: string, kod: string, baslik?: string, puan?: number|null }[],
 *   ic?: boolean,
 *   kuralSetiVeri?: any, aday?: any,
 * }} props
 */
export default function KosulKarti({ sonuc, faaliyetler, ic = false, kuralSetiVeri, aday }) {
  const [acik, setAcik] = useState(false);
  const detayKimligi = useId();
  const bul = new Map(faaliyetler.map((f) => [f.id, f]));
  const ad = (id) => {
    const f = bul.get(id);
    return f ? `${f.baslik || f.kod} (${f.kod})` : id;
  };
  const ek = ekSatirlar(sonuc, ad);
  const tarihIpucu = eksikTarihIpucu(sonuc, kuralSetiVeri, aday);
  const durum = sonuc.saglandi ? 'success' : 'warning';
  const yuzde = ilerlemeYuzdesi(sonuc.mevcut, sonuc.gerekli, sonuc.saglandi);
  const onay = onayTipiMi(sonuc);
  const detayVar = ek.length > 0 || sonuc.altSonuclar.length > 0 || sonuc.kullanilanlar.length > 0;

  return (
    <Paper
      variant="outlined"
      className="kosul-karti"
      data-durum={sonuc.saglandi ? 'saglandi' : 'eksik'}
      sx={{
        p: 2,
        borderLeft: 6,
        borderLeftColor: `${durum}.main`,
        ...(ic && { bgcolor: 'action.hover' }),
      }}
    >
      <Stack spacing={1.25}>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'flex-start' }}>
          <Chip size="small" variant="outlined" color={durum} label={`Madde ${sonuc.maddeNo}`} sx={{ flexShrink: 0 }} />
          <Tooltip title={sonuc.aciklama} enterTouchDelay={0}>
            <Typography
              variant="body2"
              tabIndex={0}
              sx={{
                flexGrow: 1,
                minWidth: 0,
                display: '-webkit-box',
                WebkitLineClamp: 2,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
              }}
            >
              {sonuc.aciklama}
            </Typography>
          </Tooltip>
          <Typography
            component="span"
            aria-label={sonuc.saglandi ? 'Sağlandı' : 'Sağlanmadı'}
            sx={{ fontWeight: 700, color: `${durum}.dark` }}
          >
            {sonuc.saglandi ? '✓' : '✗'}
          </Typography>
        </Stack>
        {onay ? (
          <Chip
            size="small"
            color={durum}
            data-testid="onay-cipi"
            label={sonuc.saglandi ? '✓ Beyan sağlandı' : '✗ Beyan sağlanmadı'}
            sx={{ justifySelf: 'start', alignSelf: 'flex-start' }}
          />
        ) : (
          <Box sx={{ display: 'grid', gap: 0.5 }}>
            <LinearProgress
              variant="determinate"
              value={yuzde}
              color={durum}
              aria-label={`Madde ${sonuc.maddeNo} ilerlemesi`}
              sx={{ height: 8, borderRadius: 4 }}
            />
            <Typography variant="caption" color="text.secondary" sx={{ textAlign: 'right' }}>
              {`${sayiMetni(sonuc.mevcut)} / ${sayiMetni(sonuc.gerekli)}`}
            </Typography>
          </Box>
        )}
        {!sonuc.saglandi && (
          <Alert severity="warning" icon={false} sx={{ py: 0.5 }}>
            <Typography variant="body2">{sonuc.mesaj}</Typography>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              {`Eksik: ${sayiMetni(sonuc.eksik)}`}
            </Typography>
            {tarihIpucu && <Typography variant="body2">{tarihIpucu}</Typography>}
          </Alert>
        )}
        {detayVar && (
          <Box>
            <Button
              size="small"
              className="yazdirma-gizle"
              aria-expanded={acik}
              aria-controls={detayKimligi}
              endIcon={
                <ExpandMoreIcon sx={{ transform: acik ? 'rotate(180deg)' : 'none', transition: 'transform .2s' }} />
              }
              onClick={() => setAcik(!acik)}
            >
              {acik ? 'Ayrıntıları gizle' : 'Ayrıntıları göster'}
            </Button>
            <Collapse in={acik} id={detayKimligi} className="kosul-detay">
            <Stack spacing={1} sx={{ mt: 0.5 }}>
              {ek.map((satir) => (
                <Typography key={satir} variant="body2" color="text.secondary">
                  {satir}
                </Typography>
              ))}
              {sonuc.altSonuclar.length > 0 && (
                <Stack spacing={1} sx={{ pl: 2 }}>
                  {sonuc.altSonuclar.map((alt, sira) => (
                    <KosulKarti
                      key={`${alt.maddeNo}-${sira}`}
                      sonuc={alt}
                      faaliyetler={faaliyetler}
                      ic
                      kuralSetiVeri={kuralSetiVeri}
                      aday={aday}
                    />
                  ))}
                </Stack>
              )}
              {sonuc.kullanilanlar.length > 0 && (
                <Box>
                  <Typography variant="subtitle2">{`Sayılan faaliyetler (${sonuc.kullanilanlar.length})`}</Typography>
                  <Box component="ul" className="sayilan-liste" sx={{ m: 0, pl: 3 }}>
                    {sonuc.kullanilanlar.map((id, sira) => {
                      const f = bul.get(id);
                      return (
                        <li key={`${id}-${sira}`}>
                          <Typography variant="body2">
                            {ad(id)}
                            {f?.puan != null && ` — ${sayiMetni(f.puan)} puan`}
                          </Typography>
                        </li>
                      );
                    })}
                  </Box>
                </Box>
              )}
            </Stack>
            </Collapse>
          </Box>
        )}
      </Stack>
    </Paper>
  );
}
