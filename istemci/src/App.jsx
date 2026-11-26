import { Container, CssBaseline, ThemeProvider, createTheme } from '@mui/material';
import { Navigate, Route, Routes } from 'react-router-dom';
import KuralSetiYukleniyor from './bilesenler/KuralSetiYukleniyor.jsx';
import { KayitSaglayici } from './kayit/KayitSaglayici.jsx';
import Baslangic from './sayfalar/Baslangic.jsx';
import HesapSihirbazi from './sayfalar/hesap/HesapSihirbazi.jsx';

const tema = createTheme({
  palette: { primary: { main: '#1a4a7a' } },
  typography: { fontFamily: '"Roboto", "Helvetica", "Arial", sans-serif' },
});

export default function App() {
  return (
    <ThemeProvider theme={tema}>
      <CssBaseline />
      <Container maxWidth="lg" sx={{ py: 4 }}>
        <KuralSetiYukleniyor>
          <KayitSaglayici>
            <Routes>
              <Route path="/" element={<Baslangic />} />
              <Route path="/hesapla" element={<HesapSihirbazi />} />
              {/* Geçici: diğer yollar eklenene kadar bilinmeyen yollar ana sayfaya yönlenir */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </KayitSaglayici>
        </KuralSetiYukleniyor>
      </Container>
    </ThemeProvider>
  );
}
