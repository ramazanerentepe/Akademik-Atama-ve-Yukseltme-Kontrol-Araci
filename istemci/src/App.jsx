import { Navigate, Route, Routes } from 'react-router-dom';
import UygulamaKabugu from './bilesenler/UygulamaKabugu.jsx';
import KuralSetiYukleniyor from './bilesenler/KuralSetiYukleniyor.jsx';
import { KayitSaglayici } from './kayit/KayitSaglayici.jsx';
import Baslangic from './sayfalar/Baslangic.jsx';
import HesapSihirbazi from './sayfalar/hesap/HesapSihirbazi.jsx';
import AdminDuzen from './sayfalar/admin/AdminDuzen.jsx';
import AdminGiris from './sayfalar/admin/AdminGiris.jsx';
import AdminKorumasi from './sayfalar/admin/AdminKorumasi.jsx';
import PuanlarSayfasi from './sayfalar/admin/PuanlarSayfasi.jsx';
import Ek1Sayfasi from './sayfalar/admin/Ek1Sayfasi.jsx';
import TavanlarSayfasi from './sayfalar/admin/TavanlarSayfasi.jsx';
import KosullarSayfasi from './sayfalar/admin/KosullarSayfasi.jsx';
import HesabimSayfasi from './sayfalar/admin/HesabimSayfasi.jsx';
import AdminlerSayfasi from './sayfalar/admin/AdminlerSayfasi.jsx';

function KullaniciYollari() {
  return (
    <UygulamaKabugu>
      <KuralSetiYukleniyor>
        <KayitSaglayici>
          <Routes>
            <Route path="/" element={<Baslangic />} />
            <Route path="/hesapla" element={<HesapSihirbazi />} />
            {/* Bilinmeyen yollar ana sayfaya yönlenir */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </KayitSaglayici>
      </KuralSetiYukleniyor>
    </UygulamaKabugu>
  );
}

export default function App() {
  return (
    <Routes>
      {/* Yönetim alanı kullanıcının kural seti ve yerel kayıt kurulumundan bağımsızdır */}
      <Route path="/admin/giris" element={<AdminGiris />} />
      <Route path="/admin" element={<AdminKorumasi />}>
        <Route element={<AdminDuzen />}>
          <Route index element={<Navigate to="puanlar" replace />} />
          <Route path="puanlar" element={<PuanlarSayfasi />} />
          <Route path="ek1" element={<Ek1Sayfasi />} />
          <Route path="tavanlar" element={<TavanlarSayfasi />} />
          <Route path="kosullar" element={<KosullarSayfasi />} />
          <Route path="adminler" element={<AdminlerSayfasi />} />
          <Route path="hesabim" element={<HesabimSayfasi />} />
          <Route path="*" element={<Navigate to="/admin/puanlar" replace />} />
        </Route>
      </Route>
      <Route path="*" element={<KullaniciYollari />} />
    </Routes>
  );
}
