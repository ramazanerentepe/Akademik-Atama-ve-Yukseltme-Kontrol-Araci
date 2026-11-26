import { createContext, useContext, useEffect, useId } from 'react';

/** AdminKorumasi dışında (testler, tek başına sayfa) hiçbir şey yapmaz. */
export const KaydedilmemisBaglami = createContext({ isaretle: (_anahtar, _mesaj) => {} });

/**
 * Düzenleyiciler kaydedilmemiş değişikliği buradan bildirir; oturum süresi dolduğunda
 * AdminKorumasi bu iletileri kullanıcıya listeler. `mesaj` null ise kaydedilmemiş değişiklik yoktur.
 * @param {string|null} mesaj
 */
export function useKaydedilmemisDegisiklik(mesaj) {
  const { isaretle } = useContext(KaydedilmemisBaglami);
  const anahtar = useId();
  useEffect(() => {
    isaretle(anahtar, mesaj);
    return () => isaretle(anahtar, null);
  }, [isaretle, anahtar, mesaj]);
}
