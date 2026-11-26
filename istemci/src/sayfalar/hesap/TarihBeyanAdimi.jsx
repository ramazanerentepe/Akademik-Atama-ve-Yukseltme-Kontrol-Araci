import { useMemo } from 'react';
import { Checkbox, FormControlLabel, Stack, TextField, Typography } from '@mui/material';
import { beyanAlanlari } from '../../hesap/beyanAlanlari.js';

function TarihAlani({ etiketMetni, deger, onDegis, zorunlu = false, yardim }) {
  return (
    <TextField
      type="date"
      label={etiketMetni}
      value={deger ?? ''}
      required={zorunlu}
      helperText={yardim}
      onChange={(o) => onDegis(o.target.value)}
      slotProps={{ inputLabel: { shrink: true } }}
    />
  );
}

export default function TarihBeyanAdimi({ aday, kuralSetiVeri, onAdayDegis, onBeyanDegis }) {
  const alanlar = useMemo(
    () => beyanAlanlari(kuralSetiVeri, aday.kadro, aday.temelAlan),
    [kuralSetiVeri, aday.kadro, aday.temelAlan],
  );

  return (
    <Stack spacing={3}>
      <TarihAlani
        etiketMetni="Doktora tarihi"
        zorunlu
        deger={aday.doktoraTarihi}
        onDegis={(doktoraTarihi) => onAdayDegis({ doktoraTarihi })}
      />
      {aday.kadro === 'PROFESOR' && (
        <TarihAlani
          etiketMetni="Doçentlik tarihi"
          zorunlu
          deger={aday.docentlikTarihi}
          onDegis={(docentlikTarihi) => onAdayDegis({ docentlikTarihi })}
        />
      )}
      {aday.kadro === 'DR_OGR_YENIDEN' && (
        <TarihAlani
          etiketMetni="Son atama tarihi"
          zorunlu
          deger={aday.sonAtamaTarihi}
          yardim="Madde 8 yalnız bu tarihten sonraki faaliyetleri sayar"
          onDegis={(sonAtamaTarihi) => onAdayDegis({ sonAtamaTarihi })}
        />
      )}
      {alanlar.length > 0 && (
        <Typography variant="subtitle1" component="h2">
          Beyanlar
        </Typography>
      )}
      {alanlar.map((alan) =>
        alan.tip === 'onay' ? (
          <FormControlLabel
            key={alan.kod}
            label={alan.etiket}
            control={
              <Checkbox
                checked={aday.beyanlar[alan.kod] === true}
                onChange={(o) => onBeyanDegis(alan.kod, o.target.checked)}
              />
            }
          />
        ) : (
          <TextField
            key={alan.kod}
            type="number"
            label={alan.etiket}
            value={aday.beyanlar[alan.kod] ?? ''}
            onChange={(o) => onBeyanDegis(alan.kod, o.target.value === '' ? undefined : Number(o.target.value))}
            slotProps={{ htmlInput: { min: 0, step: 'any' } }}
          />
        ),
      )}
    </Stack>
  );
}
