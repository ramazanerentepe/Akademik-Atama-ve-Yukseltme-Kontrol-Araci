import { useState } from 'react';
import { Alert, Box, Button, Paper, Stack, TextField, Typography } from '@mui/material';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAdminOturum } from '../../api/kancalar.js';

const VARSAYILAN_YOL = '/admin/puanlar';

/** Yalnızca yönetim alanındaki yollara dönülür; giriş sayfasının kendisine ya da dışarıya dönülmez. */
function donusYolu(durum) {
  const yol = durum?.from;
  return typeof yol === 'string' && yol.startsWith('/admin/') && yol !== '/admin/giris' ? yol : VARSAYILAN_YOL;
}

export default function AdminGiris() {
  const { token, oturumMesaji, girisYap } = useAdminOturum();
  const navigate = useNavigate();
  const donus = donusYolu(useLocation().state);
  const [eposta, setEposta] = useState('');
  const [sifre, setSifre] = useState('');
  const [hata, setHata] = useState('');
  const [gonderiliyor, setGonderiliyor] = useState(false);

  if (token) return <Navigate to={donus} replace />;

  async function gonder(olay) {
    olay.preventDefault();
    setHata('');
    setGonderiliyor(true);
    try {
      await girisYap(eposta, sifre);
      navigate(donus, { replace: true });
    } catch (err) {
      setHata(err?.durum === 401 ? 'E-posta veya şifre hatalı' : (err?.mesaj ?? 'Giriş yapılamadı.'));
      setGonderiliyor(false);
    }
  }

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', display: 'flex', alignItems: 'center', justifyContent: 'center', p: 2 }}>
      <Paper component="form" onSubmit={gonder} variant="outlined" sx={{ p: 4, width: '100%', maxWidth: 420 }}>
        <Stack spacing={2}>
          <Typography variant="subtitle1" component="p" sx={{ fontWeight: 700, color: 'primary.main', textAlign: 'center' }}>
            Akademik Puan Hesaplayıcı
          </Typography>
          <Typography variant="h5" component="h1" sx={{ textAlign: 'center' }}>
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
