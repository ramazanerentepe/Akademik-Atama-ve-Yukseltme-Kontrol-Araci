import { useState } from 'react';
import { Alert, Box, Button, Paper, Stack, TextField, Typography } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { useAdminIstek, useAdminOturum } from '../../api/kancalar.js';
import { useAdminBildirim } from '../../api/adminBildirim.js';
import { hataMetni } from './yardimcilar.js';
import { sifreHatasi } from './sifreKurali.js';

const MEVCUT_HATALI = 'Mevcut şifre hatalı';

/** Giriş yapmış adminin bilgileri ve şifre değiştirme formu. */
export default function HesabimSayfasi() {
  const istek = useAdminIstek();
  const { tokenGuncelle } = useAdminOturum();
  const { bildir } = useAdminBildirim();
  const ben = useQuery({ queryKey: ['admin-ben'], queryFn: () => istek('/api/admin/ben') });
  const [mevcut, setMevcut] = useState('');
  const [yeni, setYeni] = useState('');
  const [tekrar, setTekrar] = useState('');
  const [denendi, setDenendi] = useState(false);
  const [sunucuHatasi, setSunucuHatasi] = useState('');
  const [gonderiliyor, setGonderiliyor] = useState(false);

  const mevcutHatasi = !mevcut ? 'Mevcut şifreyi girin' : '';
  const yeniHatasi = sifreHatasi(yeni, ben.data?.eposta) ?? '';
  const tekrarHatasi = tekrar !== yeni ? 'Şifreler eşleşmiyor' : '';
  const gecerli = !mevcutHatasi && !yeniHatasi && !tekrarHatasi;
  const sunucuMevcutHatasi = sunucuHatasi === MEVCUT_HATALI;

  async function gonder(olay) {
    olay.preventDefault();
    setDenendi(true);
    setSunucuHatasi('');
    if (!gecerli) return;
    setGonderiliyor(true);
    try {
      const yanit = await istek('/api/admin/sifre', { method: 'POST', govde: { mevcutSifre: mevcut, yeniSifre: yeni } });
      // Sunucu eski token'ı geçersiz kıldı: yeni token hemen saklanmalı, yoksa oturum düşer.
      if (typeof yanit?.token === 'string' && yanit.token) tokenGuncelle(yanit.token);
      setMevcut('');
      setYeni('');
      setTekrar('');
      setDenendi(false);
      bildir('Şifre değiştirildi');
    } catch (err) {
      setSunucuHatasi(hataMetni(err));
    } finally {
      setGonderiliyor(false);
    }
  }

  return (
    <Stack spacing={2} sx={{ maxWidth: 480 }}>
      <Typography variant="h5" component="h1">
        Hesabım
      </Typography>
      {ben.error && <Alert severity="error">{hataMetni(ben.error)}</Alert>}
      {ben.data && (
        <Box>
          <Typography>{ben.data.adSoyad}</Typography>
          <Typography variant="body2" color="text.secondary">
            {ben.data.eposta}
          </Typography>
        </Box>
      )}
      <Paper component="form" onSubmit={gonder} variant="outlined" sx={{ p: 3 }} noValidate>
        <Stack spacing={2}>
          {/* Parola yöneticileri şifre değişimini hesaba bağlayabilsin diye gizli kullanıcı adı alanı. */}
          <input type="text" name="username" autoComplete="username" value={ben.data?.eposta ?? ''} readOnly hidden />
          <Typography variant="h6" component="h2">
            Şifre değiştir
          </Typography>
          {sunucuHatasi && !sunucuMevcutHatasi && <Alert severity="error">{sunucuHatasi}</Alert>}
          <TextField
            label="Mevcut şifre"
            type="password"
            value={mevcut}
            onChange={(e) => setMevcut(e.target.value)}
            autoComplete="current-password"
            error={(denendi && Boolean(mevcutHatasi)) || sunucuMevcutHatasi}
            helperText={sunucuMevcutHatasi ? sunucuHatasi : denendi ? mevcutHatasi : ''}
          />
          <TextField
            label="Yeni şifre"
            type="password"
            value={yeni}
            onChange={(e) => setYeni(e.target.value)}
            autoComplete="new-password"
            error={denendi && Boolean(yeniHatasi)}
            helperText={denendi && yeniHatasi ? yeniHatasi : 'En az 12 karakter; en az bir harf ve bir rakam içermeli.'}
          />
          <TextField
            label="Yeni şifre (tekrar)"
            type="password"
            value={tekrar}
            onChange={(e) => setTekrar(e.target.value)}
            autoComplete="new-password"
            error={denendi && Boolean(tekrarHatasi)}
            helperText={denendi ? tekrarHatasi : ''}
          />
          <Button type="submit" variant="contained" disabled={gonderiliyor}>
            Şifreyi değiştir
          </Button>
        </Stack>
      </Paper>
    </Stack>
  );
}
