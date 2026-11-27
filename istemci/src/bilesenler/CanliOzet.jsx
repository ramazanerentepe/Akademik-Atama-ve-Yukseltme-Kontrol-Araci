import { useState } from 'react';
import {
  Accordion, AccordionDetails, AccordionSummary, FormControlLabel, Paper, Stack, Switch, Typography,
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { ALT_CUBUK_YUKSEKLIGI } from './altCubuk.js';
import KosulIlerleme from './KosulIlerleme.jsx';
import { sayiMetni } from './SayiMetni.jsx';

function Icerik({ rapor }) {
  const [sadeceEksik, setSadeceEksik] = useState(false);
  const liste = rapor.kosulSonuclari.filter((k) => !sadeceEksik || !k.saglandi);
  return (
    <Stack spacing={1.5}>
      <Typography variant="subtitle2" color="text.secondary">
        Genel toplam
      </Typography>
      <Typography variant="h3" component="p" color="primary" data-testid="genel-toplam">
        {sayiMetni(rapor.genelToplam)}
      </Typography>
      <FormControlLabel
        label="Sadece eksikler"
        control={<Switch checked={sadeceEksik} onChange={(o) => setSadeceEksik(o.target.checked)} />}
      />
      {liste.length === 0 && (
        <Typography variant="body2" color="text.secondary">
          Eksik koşul yok.
        </Typography>
      )}
      {liste.map((k, sira) => (
        <KosulIlerleme key={`${k.maddeNo}-${sira}`} sonuc={k} />
      ))}
    </Stack>
  );
}

/**
 * Genel toplam ve her koşul için ilerleme satırı. `kompakt` (mobil) iken ekranın altında
 * "Toplam X · n/m koşul" çubuğu olarak açılır-kapanır görünür.
 * @param {{ rapor: any|null, kompakt?: boolean }} props
 */
export default function CanliOzet({ rapor, kompakt = false }) {
  if (!rapor) return null;
  if (kompakt) {
    const saglanan = rapor.kosulSonuclari.filter((k) => k.saglandi).length;
    return (
      <Paper
        component="section"
        variant="outlined"
        aria-label="Canlı özet"
        sx={{ position: 'sticky', bottom: ALT_CUBUK_YUKSEKLIGI + 8, zIndex: 900, overflow: 'hidden' }}
      >
        <Accordion disableGutters elevation={0} slotProps={{ transition: { unmountOnExit: true } }}>
          <AccordionSummary expandIcon={<ExpandMoreIcon />}>
            <Typography sx={{ fontWeight: 600 }}>
              {`Toplam ${sayiMetni(rapor.genelToplam)} · ${saglanan}/${rapor.kosulSonuclari.length} koşul`}
            </Typography>
          </AccordionSummary>
          <AccordionDetails sx={{ maxHeight: '55vh', overflowY: 'auto' }}>
            <Icerik rapor={rapor} />
          </AccordionDetails>
        </Accordion>
      </Paper>
    );
  }
  return (
    <Paper
      component="section"
      variant="outlined"
      aria-label="Canlı özet"
      sx={{ p: 2, position: 'sticky', top: 80, maxHeight: 'calc(100vh - 100px)', overflowY: 'auto' }}
    >
      <Icerik rapor={rapor} />
    </Paper>
  );
}
