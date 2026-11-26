import { Alert, Box, Button, CircularProgress } from '@mui/material';
import { useKuralSeti } from '../api/kancalar.js';

/** Kural seti hazır olana kadar spinner, hata olursa yeniden deneme düğmesi gösterir. */
export default function KuralSetiYukleniyor({ children }) {
  const { veri, yukleniyor, hata, yenidenDene } = useKuralSeti();

  if (yukleniyor) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
        <CircularProgress aria-label="Yükleniyor" />
      </Box>
    );
  }

  if (hata && !veri) {
    return (
      <Alert
        severity="error"
        action={
          <Button color="inherit" size="small" onClick={() => yenidenDene()}>
            Tekrar dene
          </Button>
        }
      >
        Kural seti yüklenemedi, sunucunun çalıştığından emin olun.
      </Alert>
    );
  }

  return children;
}
