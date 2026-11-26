import { Navigate, Outlet } from 'react-router-dom';
import { useAdminOturum } from '../../api/kancalar.js';

/** Token yoksa giriş sayfasına yönlendirir; 401 sonrası iletiyi giriş sayfası gösterir. */
export default function AdminKorumasi() {
  const { token } = useAdminOturum();
  if (!token) return <Navigate to="/admin/giris" replace />;
  return <Outlet />;
}
