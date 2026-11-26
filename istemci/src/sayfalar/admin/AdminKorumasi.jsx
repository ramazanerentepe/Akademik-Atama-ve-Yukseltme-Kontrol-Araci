import { useCallback, useMemo, useState } from 'react';
import {
  Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle,
} from '@mui/material';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAdminOturum } from '../../api/kancalar.js';
import { KaydedilmemisBaglami } from './KaydedilmemisDegisiklik.jsx';

/**
 * Token yoksa giriş sayfasına yönlendirir (`state.from` girişten sonra dönülecek sayfadır).
 * Bir istek 401 dönerse sayfa kapatılmaz: kullanıcı kaydedilmemiş değişiklikleri görüp onaylayana
 * kadar editör açık kalır, onayla oturum silinir ve giriş sayfası iletiyi gösterir.
 */
export default function AdminKorumasi() {
  const { token, suresiDoldu, oturumuSonlandir } = useAdminOturum();
  const konum = useLocation();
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

  if (!token) return <Navigate to="/admin/giris" replace state={{ from: konum.pathname }} />;

  const degisiklikler = Object.values(kayitlar);
  return (
    <KaydedilmemisBaglami.Provider value={baglam}>
      <Outlet />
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
    </KaydedilmemisBaglami.Provider>
  );
}
