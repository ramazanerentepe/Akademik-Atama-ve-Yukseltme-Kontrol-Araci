import { useState } from 'react';
import { Box, Button, Paper, Stack, Typography } from '@mui/material';
import { eksikTarihIpucu } from '../hesap/tarihIpuclari.js';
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
 * Tek koşulun sonucu: madde no, açıklama, ✓/✗, `mevcut / gerekli`; sağlanmadıysa mesaj ve eksik.
 * Alt sonuçlar (Madde 7) iç içe kartlar olarak, koşulda sayılan faaliyetler açılır listede gösterilir.
 * @param {{
 *   sonuc: any,
 *   faaliyetler: { id: string, kod: string, baslik?: string, puan?: number|null }[],
 *   ic?: boolean,
 *   kuralSetiVeri?: any, aday?: any,
 * }} props
 */
export default function KosulKarti({ sonuc, faaliyetler, ic = false, kuralSetiVeri, aday }) {
  const [acik, setAcik] = useState(false);
  const bul = new Map(faaliyetler.map((f) => [f.id, f]));
  const ad = (id) => {
    const f = bul.get(id);
    return f ? `${f.baslik || f.kod} (${f.kod})` : id;
  };
  const ek = ekSatirlar(sonuc, ad);
  const tarihIpucu = eksikTarihIpucu(sonuc, kuralSetiVeri, aday);
  const renk = sonuc.saglandi ? 'success.main' : 'error.main';

  return (
    <Paper variant="outlined" className="kosul-karti" sx={{ p: 2, ...(ic && { bgcolor: 'action.hover' }) }}>
      <Stack spacing={1}>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'flex-start' }}>
          <Typography
            component="span"
            aria-label={sonuc.saglandi ? 'Sağlandı' : 'Sağlanmadı'}
            sx={{ color: renk, fontWeight: 700 }}
          >
            {sonuc.saglandi ? '✓' : '✗'}
          </Typography>
          <Typography variant="body2" sx={{ flexGrow: 1 }}>
            <strong>Madde {sonuc.maddeNo}</strong> — {sonuc.aciklama}
          </Typography>
          <Typography variant="body2" sx={{ whiteSpace: 'nowrap' }}>
            {`${sayiMetni(sonuc.mevcut)} / ${sayiMetni(sonuc.gerekli)}`}
          </Typography>
        </Stack>
        {!sonuc.saglandi && (
          <>
            <Typography variant="body2" color="error.main">
              {sonuc.mesaj}
            </Typography>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              {`Eksik: ${sayiMetni(sonuc.eksik)}`}
            </Typography>
            {tarihIpucu && (
              <Typography variant="body2" color="warning.main">
                {tarihIpucu}
              </Typography>
            )}
          </>
        )}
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
            <Button
              size="small"
              className="yazdirma-gizle"
              aria-expanded={acik}
              onClick={() => setAcik(!acik)}
            >
              {`${acik ? 'Sayılan faaliyetleri gizle' : 'Sayılan faaliyetleri göster'} (${sonuc.kullanilanlar.length})`}
            </Button>
            <Box component="ul" className="sayilan-liste" hidden={!acik} sx={{ m: 0, pl: 3 }}>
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
    </Paper>
  );
}
