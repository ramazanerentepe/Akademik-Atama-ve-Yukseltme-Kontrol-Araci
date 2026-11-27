import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert, Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, Snackbar,
} from '@mui/material';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAdminOnbellekTemizle, useAdminOturum } from '../../api/kancalar.js';
import { AdminBildirimBaglami } from '../../api/adminBildirim.js';
import { KaydedilmemisBaglami } from './KaydedilmemisDegisiklik.jsx';

/**
 * Token yoksa giriş sayfasına yönlendirir (`state.from` girişten sonra dönülecek sayfadır).
 * Bir istek 401 dönerse sayfa kapatılmaz: kullanıcı kaydedilmemiş değişiklikleri görüp onaylayana
 * kadar editör açık kalır, onayla oturum silinir ve giriş sayfası iletiyi gösterir.
 */
export default function AdminKorumasi() {
  const { token, suresiDoldu, oturumuSonlandir } = useAdminOturum();
  const konum = useLocation();
  const onbellekTemizle = useAdminOnbellekTemizle();
  // Çıkış ve oturum sonunda (sayfalar kapandıktan sonra) önceki adminin sorgu verisi silinir.
  useEffect(() => {
    if (!token) onbellekTemizle();
  }, [token, onbellekTemizle]);
  const [kayitlar, setKayitlar] = useState(/** @type {Object<string, string>} */ ({}));
  const isaretle = useCallback((/** @type {string} */ anahtar, /** @type {string|null} */ mesaj) => {
    setKayitlar((onceki) => {
      if ((onceki[anahtar] ?? null) === mesaj) return onceki;
      const yeni = { ...onceki };
      if (mesaj) yeni[anahtar] = mesaj;
      else delete yeni[anahtar];
      return yeni;
    });
  }, []);
  const baglam = useMemo(() => ({ isaretle }), [isaretle]);
  const [bildirim, setBildirim] = useState(/** @type {{ mesaj: string, anahtar: number } | null} */ (null));
  const [bildirimAcik, setBildirimAcik] = useState(false);
  const bildirBaglami = useMemo(
    () => ({
      bildir: (/** @type {string} */ mesaj) => {
        setBildirim({ mesaj, anahtar: Date.now() });
        setBildirimAcik(true);
      },
    }),
    [],
  );

  if (!token) return <Navigate to="/admin/giris" replace state={{ from: konum.pathname }} />;

  const degisiklikler = Object.values(kayitlar);
  return (
    <KaydedilmemisBaglami.Provider value={baglam}>
      <AdminBildirimBaglami.Provider value={bildirBaglami}>
      <Outlet />
      <Snackbar
        key={bildirim?.anahtar}
        open={bildirimAcik}
        autoHideDuration={3000}
        onClose={(_o, neden) => {
          if (neden !== 'clickaway') setBildirimAcik(false);
        }}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity="success" variant="filled" onClose={() => setBildirimAcik(false)} sx={{ width: '100%' }}>
          {bildirim?.mesaj}
        </Alert>
      </Snackbar>
      <Dialog open={suresiDoldu} disableEscapeKeyDown aria-labelledby="oturum-doldu-baslik">
        <DialogTitle id="oturum-doldu-baslik">Oturum süresi doldu, yeniden giriş yapın</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Giriş sayfasına yönlendirileceksiniz; kaydedilmemiş değişiklikler kaybolacak.
          </DialogContentText>
          {degisiklikler.length > 0 && (
            <ul>
              {degisiklikler.map((mesaj, sira) => (
                <li key={sira}>{mesaj}</li>
              ))}
            </ul>
          )}
        </DialogContent>
        <DialogActions>
          <Button variant="contained" onClick={oturumuSonlandir}>
            Girişe git
          </Button>
        </DialogActions>
      </Dialog>
      </AdminBildirimBaglami.Provider>
    </KaydedilmemisBaglami.Provider>
  );
}
