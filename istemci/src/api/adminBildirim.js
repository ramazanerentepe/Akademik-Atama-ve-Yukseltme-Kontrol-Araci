import { createContext, useContext } from 'react';

/** Yönetim alanı dışında (tek başına sayfa, testler) bildirim göstermez. */
export const AdminBildirimBaglami = createContext({ bildir: (_mesaj) => {} });

/** Başarılı bir yazmadan sonra kullanıcıya kısa ileti göstermek için kullanılır. */
export function useAdminBildirim() {
  return useContext(AdminBildirimBaglami);
}
