import { Container, CssBaseline, ThemeProvider, createTheme } from '@mui/material';
import { Route, Routes } from 'react-router-dom';
import KuralSetiYukleniyor from './bilesenler/KuralSetiYukleniyor.jsx';
import Baslangic from './sayfalar/Baslangic.jsx';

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
          <Routes>
            <Route path="/" element={<Baslangic />} />
          </Routes>
        </KuralSetiYukleniyor>
      </Container>
    </ThemeProvider>
  );
}
