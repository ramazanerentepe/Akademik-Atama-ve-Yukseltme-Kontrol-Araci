import { Paper, Stack, Typography } from '@mui/material';
import { sayiMetni } from './SayiMetni.jsx';

/**
 * Genel toplam ve her koşul için `mevcut / gerekli` ile ✓/✗.
 * @param {{ rapor: any|null }} props
 */
export default function CanliOzet({ rapor }) {
  if (!rapor) return null;
  return (
    <Paper component="section" variant="outlined" aria-label="Canlı özet" sx={{ p: 2 }}>
      <Stack spacing={1.5}>
        <Typography variant="subtitle2">Genel toplam</Typography>
        <Typography variant="h4" component="p" data-testid="genel-toplam">
          {sayiMetni(rapor.genelToplam)}
        </Typography>
        {rapor.kosulSonuclari.map((k, sira) => (
          <Stack key={`${k.maddeNo}-${sira}`} direction="row" spacing={1} sx={{ alignItems: 'flex-start' }}>
            <span aria-label={k.saglandi ? 'Sağlandı' : 'Sağlanmadı'} style={{ color: k.saglandi ? 'green' : 'crimson' }}>
              {k.saglandi ? '✓' : '✗'}
            </span>
            <Typography variant="body2" sx={{ flexGrow: 1 }}>
              {k.aciklama}
            </Typography>
            <Typography variant="body2" sx={{ whiteSpace: 'nowrap' }}>
              {`${sayiMetni(k.mevcut)} / ${sayiMetni(k.gerekli)}`}
            </Typography>
          </Stack>
        ))}
      </Stack>
    </Paper>
  );
}
