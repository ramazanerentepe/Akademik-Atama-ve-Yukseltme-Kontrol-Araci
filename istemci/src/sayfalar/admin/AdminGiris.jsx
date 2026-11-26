import { useState } from 'react';
import { Alert, Box, Button, Paper, Stack, TextField, Typography } from '@mui/material';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAdminOturum } from '../../api/kancalar.js';

export default function AdminGiris() {
  const { token, oturumMesaji, girisYap } = useAdminOturum();
  const navigate = useNavigate();
  const [eposta, setEposta] = useState('');
  const [sifre, setSifre] = useState('');
  const [hata, setHata] = useState('');
  const [gonderiliyor, setGonderiliyor] = useState(false);

  if (token) return <Navigate to="/admin/puanlar" replace />;

  async function gonder(olay) {
    olay.preventDefault();
    setHata('');
    setGonderiliyor(true);
    try {
      await girisYap(eposta, sifre);
      navigate('/admin/puanlar', { replace: true });
    } catch (err) {
      setHata(err?.durum === 401 ? 'E-posta veya şifre hatalı' : (err?.mesaj ?? 'Giriş yapılamadı.'));
      setGonderiliyor(false);
    }
  }

  return (
    <Box sx={{ maxWidth: 420, mx: 'auto', mt: 6 }}>
      <Paper component="form" onSubmit={gonder} sx={{ p: 3 }}>
        <Stack spacing={2}>
          <Typography variant="h5" component="h1">
            Yönetim girişi
          </Typography>
          {oturumMesaji && !hata && <Alert severity="info">{oturumMesaji}</Alert>}
          {hata && <Alert severity="error">{hata}</Alert>}
          <TextField
            label="E-posta"
            type="email"
            value={eposta}
            onChange={(e) => setEposta(e.target.value)}
            autoComplete="username"
            required
          />
          <TextField
            label="Şifre"
            type="password"
            value={sifre}
            onChange={(e) => setSifre(e.target.value)}
            autoComplete="current-password"
            required
          />
          <Button type="submit" variant="contained" disabled={gonderiliyor}>
            Giriş yap
          </Button>
        </Stack>
      </Paper>
    </Box>
  );
}
