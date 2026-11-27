import { Box, Chip, LinearProgress, Tooltip, Typography } from '@mui/material';
import { sayiMetni } from './SayiMetni.jsx';

/** `mevcut / gerekli` oranının yüzdesi (0–100); gerekli sıfır ya da geçersizse sağlanmışsa 100, değilse 0. */
export function ilerlemeYuzdesi(mevcut, gerekli) {
  const m = Number(mevcut);
  const g = Number(gerekli);
  if (!(g > 0)) return m > 0 || g === 0 ? 100 : 0;
  return Math.max(0, Math.min(100, (m / g) * 100));
}

/**
 * Tek koşulun ilerleme satırı: madde no çipi, 2 satırla kırpılan açıklama (tamamı ipucunda),
 * ilerleme çubuğu ve `mevcut / gerekli`. Durum yalnız renkle değil ✓/✗ metniyle de verilir.
 * @param {{ sonuc: { maddeNo: string, aciklama: string, mevcut: number, gerekli: number, saglandi: boolean } }} props
 */
export default function KosulIlerleme({ sonuc }) {
  const yuzde = ilerlemeYuzdesi(sonuc.mevcut, sonuc.gerekli);
  const renk = sonuc.saglandi ? 'success' : 'warning';
  return (
    <Box data-testid="kosul-ilerleme" sx={{ display: 'grid', gap: 0.5 }}>
      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
        <Chip size="small" variant="outlined" color={renk} label={`Madde ${sonuc.maddeNo}`} sx={{ flexShrink: 0 }} />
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
          sx={{ fontWeight: 700, color: sonuc.saglandi ? 'success.dark' : 'warning.dark' }}
        >
          {sonuc.saglandi ? '✓' : '✗'}
        </Typography>
      </Box>
      <LinearProgress
        variant="determinate"
        value={yuzde}
        color={renk}
        aria-label={`Madde ${sonuc.maddeNo} ilerlemesi`}
        sx={{ height: 8, borderRadius: 4 }}
      />
      <Typography variant="caption" color="text.secondary" sx={{ textAlign: 'right' }}>
        {`${sayiMetni(sonuc.mevcut)} / ${sayiMetni(sonuc.gerekli)}`}
      </Typography>
    </Box>
  );
}
