import { AppBar, Box, Button, Container, Toolbar, Typography } from '@mui/material';
import { Link as YonlendirmeBagi } from 'react-router-dom';
import { useKuralSeti } from '../api/kancalar.js';

/** Kullanıcı sayfalarının iskeleti: üst çubuk, içerik alanı ve altbilgi. */
export default function UygulamaKabugu({ children }) {
  const { veri } = useKuralSeti();

  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <AppBar position="static" color="primary" elevation={0} className="yazdirma-gizle">
        <Toolbar sx={{ gap: 2, flexWrap: 'wrap' }}>
          <Box sx={{ flexGrow: 1, minWidth: 0 }}>
            <Typography
              variant="h6"
              component={YonlendirmeBagi}
              to="/"
              sx={{ color: 'inherit', textDecoration: 'none', display: 'block' }}
            >
              Akademik Puan Hesaplayıcı
            </Typography>
            {veri && (
              <Typography variant="caption" sx={{ display: 'block', opacity: 0.85 }}>
                {veri.ad}
              </Typography>
            )}
          </Box>
          <Button component={YonlendirmeBagi} to="/admin" color="inherit" size="small">
            Yönetim
          </Button>
        </Toolbar>
      </AppBar>
      <Container maxWidth="lg" component="main" sx={{ py: 4, flexGrow: 1 }}>
        {children}
      </Container>
      <Box
        component="footer"
        className="yazdirma-gizle"
        sx={{ borderTop: 1, borderColor: 'divider', bgcolor: 'background.paper', py: 2 }}
      >
        <Container maxWidth="lg">
          <Typography variant="body2" color="text.secondary">
            Bu hesaplama resmî bir değerlendirme değildir; yalnızca bilgilendirme amaçlıdır.
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Veriler yalnızca bu tarayıcıda tutulur.
          </Typography>
        </Container>
      </Box>
    </Box>
  );
}
