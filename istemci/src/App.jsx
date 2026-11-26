import { Container, CssBaseline, ThemeProvider, createTheme } from '@mui/material';
import { Navigate, Route, Routes } from 'react-router-dom';
import KuralSetiYukleniyor from './bilesenler/KuralSetiYukleniyor.jsx';
import { KayitSaglayici } from './kayit/KayitSaglayici.jsx';
import Baslangic from './sayfalar/Baslangic.jsx';
import HesapSihirbazi from './sayfalar/hesap/HesapSihirbazi.jsx';
import AdminDuzen from './sayfalar/admin/AdminDuzen.jsx';
import AdminGiris from './sayfalar/admin/AdminGiris.jsx';
import AdminKorumasi from './sayfalar/admin/AdminKorumasi.jsx';
import AdminYerTutucu from './sayfalar/admin/AdminYerTutucu.jsx';

const tema = createTheme({
  palette: { primary: { main: '#1a4a7a' } },
  typography: { fontFamily: '"Roboto", "Helvetica", "Arial", sans-serif' },
});

function KullaniciYollari() {
  return (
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
  );
}

export default function App() {
  return (
    <ThemeProvider theme={tema}>
      <CssBaseline />
      <Container maxWidth="lg" sx={{ py: 4 }}>
        <Routes>
          {/* Yönetim alanı kullanıcının kural seti ve yerel kayıt kurulumundan bağımsızdır */}
          <Route path="/admin/giris" element={<AdminGiris />} />
          <Route path="/admin" element={<AdminKorumasi />}>
            <Route element={<AdminDuzen />}>
              <Route index element={<Navigate to="puanlar" replace />} />
              <Route path="puanlar" element={<AdminYerTutucu baslik="Puanlar" />} />
              <Route path="ek1" element={<AdminYerTutucu baslik="Ek-1" />} />
              <Route path="tavanlar" element={<AdminYerTutucu baslik="Tavanlar" />} />
              <Route path="kosullar" element={<AdminYerTutucu baslik="Koşullar" />} />
              <Route path="*" element={<Navigate to="/admin/puanlar" replace />} />
            </Route>
          </Route>
          <Route path="*" element={<KullaniciYollari />} />
        </Routes>
      </Container>
    </ThemeProvider>
  );
}
