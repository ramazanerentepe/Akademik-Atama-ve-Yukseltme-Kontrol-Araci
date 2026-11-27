import { useMemo } from 'react';
import {
  Box, FormControlLabel, FormHelperText, IconButton, InputAdornment, Switch, TextField, Tooltip, Typography,
} from '@mui/material';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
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

/** Tam koşul açıklamasını gösteren, klavyeyle odaklanabilen "i" düğmesi. */
function Aciklama({ etiketMetni, metin }) {
  return (
    <Tooltip describeChild title={metin} enterTouchDelay={0} leaveTouchDelay={6000} arrow>
      <IconButton size="small" aria-label={`${etiketMetni}: açıklama`} edge="end">
        <InfoOutlinedIcon fontSize="small" />
      </IconButton>
    </Tooltip>
  );
}

function BeyanAlani({ alan, deger, onDegis }) {
  const yardimKimligi = `beyan-${alan.kod}-yardim`;
  if (alan.tip === 'onay') {
    return (
      <Box role="group" aria-label={alan.etiket}>
        <Box sx={{ display: 'flex', alignItems: 'center' }}>
          <FormControlLabel
            sx={{ flexGrow: 1, mr: 0 }}
            label={alan.etiket}
            control={
              <Switch
                checked={deger === true}
                onChange={(o) => onDegis(alan.kod, o.target.checked)}
                inputProps={{ role: 'switch', 'aria-describedby': alan.yardim ? yardimKimligi : undefined }}
              />
            }
          />
          <Aciklama etiketMetni={alan.etiket} metin={alan.aciklama} />
        </Box>
        {alan.yardim && (
          <FormHelperText id={yardimKimligi} sx={{ mt: 0, ml: 0 }}>
            {alan.yardim}
          </FormHelperText>
        )}
      </Box>
    );
  }
  return (
    <TextField
      type="number"
      label={alan.etiket}
      value={deger ?? ''}
      helperText={alan.yardim}
      onChange={(o) => onDegis(alan.kod, o.target.value === '' ? undefined : Number(o.target.value))}
      slotProps={{
        htmlInput: { min: 0, step: 'any' },
        input: {
          endAdornment: (
            <InputAdornment position="end">
              {alan.birim && <Typography color="text.secondary">{alan.birim}</Typography>}
              <Aciklama etiketMetni={alan.etiket} metin={alan.aciklama} />
            </InputAdornment>
          ),
        },
      }}
    />
  );
}

const IKI_SUTUN = { display: 'grid', gap: 2.5, gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)' } };

export default function TarihBeyanAdimi({ aday, kuralSetiVeri, onAdayDegis, onBeyanDegis }) {
  const alanlar = useMemo(
    () => beyanAlanlari(kuralSetiVeri, aday.kadro, aday.temelAlan),
    [kuralSetiVeri, aday.kadro, aday.temelAlan],
  );

  return (
    <Box sx={{ display: 'grid', gap: 4 }}>
      <Box component="section" aria-labelledby="tarihler-baslik">
        <Typography id="tarihler-baslik" variant="subtitle1" component="h2" sx={{ mb: 1.5 }}>
          Tarihler
        </Typography>
        <Box sx={IKI_SUTUN}>
          <TarihAlani
            etiketMetni="Doktora tarihi"
            zorunlu
            yardim="Diplomadaki ya da mezuniyet belgesindeki tarih"
            deger={aday.doktoraTarihi}
            onDegis={(doktoraTarihi) => onAdayDegis({ doktoraTarihi })}
          />
          {aday.kadro === 'PROFESOR' && (
            <TarihAlani
              etiketMetni="Doçentlik tarihi"
              zorunlu
              yardim="Doçentlik unvanının alındığı tarih"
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
        </Box>
      </Box>
      {alanlar.length > 0 && (
        <Box component="section" aria-labelledby="beyanlar-baslik">
          <Typography id="beyanlar-baslik" variant="subtitle1" component="h2" sx={{ mb: 0.5 }}>
            Beyanlar
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
            Faaliyet olarak girilemeyen koşullar için beyanınız. Ayrıntı için "i" simgesine bakın.
          </Typography>
          <Box sx={IKI_SUTUN}>
            {alanlar.map((alan) => (
              <BeyanAlani
                key={alan.kod}
                alan={alan}
                deger={aday.beyanlar[alan.kod]}
                onDegis={onBeyanDegis}
              />
            ))}
          </Box>
        </Box>
      )}
    </Box>
  );
}
