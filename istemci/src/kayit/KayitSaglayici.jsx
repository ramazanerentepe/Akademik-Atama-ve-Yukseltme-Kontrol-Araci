import { createContext, useContext } from 'react';
import { useYerelKayit } from './useYerelKayit.js';

const KayitBaglami = createContext(null);

/** Tek bir yerel kayıt örneğini tüm sayfalara paylaştırır (sayfa geçişinde veri kaybolmaz). */
export function KayitSaglayici({ children }) {
  const kayit = useYerelKayit();
  return <KayitBaglami.Provider value={kayit}>{children}</KayitBaglami.Provider>;
}

export function useKayit() {
  const kayit = useContext(KayitBaglami);
  if (!kayit) throw new Error('useKayit, KayitSaglayici içinde kullanılmalıdır');
  return kayit;
}
