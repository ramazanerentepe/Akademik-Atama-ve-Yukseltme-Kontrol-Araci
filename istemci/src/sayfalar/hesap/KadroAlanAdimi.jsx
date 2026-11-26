import { FormControl, FormControlLabel, FormLabel, Radio, RadioGroup, Stack } from '@mui/material';
import { etiket } from '../../hesap/etiketler.js';

const KADROLAR = ['DR_OGR_UYESI', 'DR_OGR_YENIDEN', 'DOCENT', 'PROFESOR'];
const ALANLAR = ['MUH', 'MIM_SOS_SAG'];

function Secim({ baslik, sozluk, anahtarlar, deger, onDegis }) {
  return (
    <FormControl>
      <FormLabel id={`${sozluk}-etiket`}>{baslik}</FormLabel>
      <RadioGroup aria-labelledby={`${sozluk}-etiket`} value={deger ?? ''} onChange={(o) => onDegis(o.target.value)}>
        {anahtarlar.map((a) => (
          <FormControlLabel key={a} value={a} control={<Radio />} label={etiket(sozluk, a)} />
        ))}
      </RadioGroup>
    </FormControl>
  );
}

export default function KadroAlanAdimi({ aday, onDegis }) {
  return (
    <Stack spacing={3}>
      <Secim
        baslik="Başvurulan kadro"
        sozluk="kadro"
        anahtarlar={KADROLAR}
        deger={aday.kadro}
        onDegis={(kadro) => onDegis({ kadro })}
      />
      <Secim
        baslik="Temel alan"
        sozluk="temelAlan"
        anahtarlar={ALANLAR}
        deger={aday.temelAlan}
        onDegis={(temelAlan) => onDegis({ temelAlan })}
      />
    </Stack>
  );
}
