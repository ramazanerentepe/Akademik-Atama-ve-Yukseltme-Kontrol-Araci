import { Box, Card, CardActionArea, CardContent, Typography } from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import { etiket } from '../../hesap/etiketler.js';

const KADROLAR = [
  { anahtar: 'DR_OGR_UYESI', aciklama: 'Madde 9 / 10 koşulları' },
  { anahtar: 'DR_OGR_YENIDEN', aciklama: 'Madde 8: son atamadan sonraki faaliyetler' },
  { anahtar: 'DOCENT', aciklama: 'Madde 11 / 12 koşulları' },
  { anahtar: 'PROFESOR', aciklama: 'Madde 13 / 14 koşulları' },
];
const ALANLAR = [
  { anahtar: 'MUH', aciklama: 'Madde 9, 11 ve 13 koşulları uygulanır' },
  { anahtar: 'MIM_SOS_SAG', aciklama: 'Madde 10, 12 ve 14 koşulları uygulanır' },
];

/** Seçilebilir kart; seçili durum yalnız renkle değil onay simgesi ve `aria-pressed` ile de bildirilir. */
function SecimKarti({ sozluk, anahtar, aciklama, secili, onSec }) {
  const kimlik = `${sozluk}-${anahtar}-aciklama`;
  return (
    <Card
      sx={{
        borderColor: secili ? 'primary.main' : 'divider',
        borderWidth: secili ? 2 : 1,
        bgcolor: secili ? 'action.hover' : 'background.paper',
      }}
    >
      <CardActionArea
        aria-pressed={secili}
        aria-label={etiket(sozluk, anahtar)}
        aria-describedby={kimlik}
        onClick={() => onSec(anahtar)}
        sx={{ height: '100%' }}
      >
        <CardContent sx={{ display: 'flex', gap: 1, alignItems: 'flex-start', p: 2 }}>
          <Box sx={{ flexGrow: 1 }}>
            <Typography variant="subtitle1" component="div" sx={{ fontWeight: 600 }}>
              {etiket(sozluk, anahtar)}
            </Typography>
            <Typography id={kimlik} variant="body2" color="text.secondary">
              {aciklama}
            </Typography>
          </Box>
          {secili && <CheckCircleIcon color="primary" aria-hidden="true" />}
        </CardContent>
      </CardActionArea>
    </Card>
  );
}

function Secim({ baslik, sozluk, secenekler, deger, onDegis }) {
  const kimlik = `${sozluk}-baslik`;
  return (
    <Box role="group" aria-labelledby={kimlik}>
      <Typography id={kimlik} variant="subtitle1" component="h2" sx={{ mb: 1.5 }}>
        {baslik}
      </Typography>
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)' } }}>
        {secenekler.map((s) => (
          <SecimKarti key={s.anahtar} sozluk={sozluk} secili={deger === s.anahtar} onSec={onDegis} {...s} />
        ))}
      </Box>
    </Box>
  );
}

export default function KadroAlanAdimi({ aday, onDegis }) {
  return (
    <Box sx={{ display: 'grid', gap: 4 }}>
      <Secim
        baslik="Başvurulan kadro"
        sozluk="kadro"
        secenekler={KADROLAR}
        deger={aday.kadro}
        onDegis={(kadro) => onDegis({ kadro })}
      />
      <Secim
        baslik="Temel alan"
        sozluk="temelAlan"
        secenekler={ALANLAR}
        deger={aday.temelAlan}
        onDegis={(temelAlan) => onDegis({ temelAlan })}
      />
    </Box>
  );
}
