import { AppBar, Box, Button, Toolbar } from '@mui/material';
import { Link as YonlendirmeBagi, Outlet, useNavigate } from 'react-router-dom';
import { useAdminOturum } from '../../api/kancalar.js';

const MENU = [
  { yol: '/admin/puanlar', etiket: 'Puanlar' },
  { yol: '/admin/ek1', etiket: 'Ek-1' },
  { yol: '/admin/tavanlar', etiket: 'Tavanlar' },
  { yol: '/admin/kosullar', etiket: 'Koşullar' },
];

export default function AdminDuzen() {
  const { cikisYap } = useAdminOturum();
  const navigate = useNavigate();

  function cik() {
    cikisYap();
    navigate('/admin/giris', { replace: true });
  }

  return (
    <Box>
      <AppBar position="static" color="primary" component="nav" aria-label="Yönetim menüsü">
        <Toolbar sx={{ gap: 1, flexWrap: 'wrap' }}>
          {MENU.map((oge) => (
            <Button key={oge.yol} color="inherit" component={YonlendirmeBagi} to={oge.yol}>
              {oge.etiket}
            </Button>
          ))}
          <Box sx={{ flexGrow: 1 }} />
          <Button color="inherit" component={YonlendirmeBagi} to="/">
            Siteye dön
          </Button>
          <Button color="inherit" onClick={cik}>
            Çıkış
          </Button>
        </Toolbar>
      </AppBar>
      <Box sx={{ pt: 3 }}>
        <Outlet />
      </Box>
    </Box>
  );
}
