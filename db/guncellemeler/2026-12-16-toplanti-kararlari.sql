-- SPDX-License-Identifier: AGPL-3.0-only
-- Copyright (C) 2026 Ramazan Eren Tepe
-- Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
-- =====================================================================
-- Akademik Puan · Kural seti güncellemesi: toplantı kararları
-- Mevcut kurulumlar içindir; yeni kurulumlar db/init dosyalarıyla aynı
-- sonuca ulaşır. Yalnızca kural seti verisini günceller (adminler
-- tablosuna dokunmaz). Tekrar çalıştırılabilir (idempotent): ikinci
-- çalıştırmada hiçbir satır değişmez ve sürüm damgası ilerlemez.
-- Yönetim panelinde değiştirilmiş sayısal değerler korunur.
--
-- Değişiklikler:
-- 1. R-2 (Tablo 1, s. 13): iki seçenek adlandırılır (TÜBİTAK, TÜBA, YÖK
--    ödülü / eşdeğer kurum ödülü), ikisi de 75 puan.
-- 2. H-2 ve H-3 (Tablo 1, s. 11): jüri / komite üye sayıları (yüksek
--    lisans savunması 3, doktora savunması 5, TİK 3); formda o kadar
--    öğretim üyesi adı istenir.
-- 3. Aynı toplantıda en çok 2 bildiri (Tablo 2, B ve E, s. 14): sınır
--    bildirinin türüne bakılmaksızın tektir; tavan 1 B ve E'yi birlikte
--    kapsar, tavan 2 kaldırılır.
-- 4. Madde 8 (s. 6): H-1 ve G sınırı yıl sayısından bağımsız 5 puandır;
--    H-1'in "son 2 yıl" penceresi yeniden atamada uygulanmaz.
-- 5. Madde 12d (s. 8): B-F puanı varsa önce 35 puan sınırı aranır, sonra
--    A kategorisinden ekleme yapılır; hiç puan yoksa tamamı A'dandır.
-- 6. Madde 13c, 14c (s. 8-9): ikame yayınlarda doktora sonrası aranır.
--
-- Çalıştırma ve önbelleği silme: KURULUM.md, "Kural seti güncelleme
-- betikleri".
-- =====================================================================
SET NAMES utf8mb4;

SET @ks := (SELECT `id` FROM `kural_setleri` ORDER BY `id` ASC LIMIT 1);
SET @degisen := 0;

-- 1. R-2 seçenekleri. Puan yalnız ilk geçişte (eski etiket dururken) ve ilk değerindeyse değişir.
UPDATE `puan_secenekleri` s JOIN `faaliyet_turleri` t ON t.`id` = s.`faaliyet_turu_id`
  SET s.`puan` = IF(s.`puan` = 150, 75, s.`puan`), s.`etiket` = 'TÜBİTAK, TÜBA, YÖK ödülü'
  WHERE t.`kural_seti_id` = @ks AND t.`kod` = 'R-2' AND s.`secenek_kodu` = 'birinci' AND s.`etiket` = 'Birinci dilim';
SET @degisen := @degisen + ROW_COUNT();
UPDATE `puan_secenekleri` s JOIN `faaliyet_turleri` t ON t.`id` = s.`faaliyet_turu_id`
  SET s.`etiket` = 'Eşdeğer kurum ödülü'
  WHERE t.`kural_seti_id` = @ks AND t.`kod` = 'R-2' AND s.`secenek_kodu` = 'ikinci' AND s.`etiket` = 'İkinci dilim';
SET @degisen := @degisen + ROW_COUNT();

-- 2. Jüri / komite üye sayıları.
UPDATE `faaliyet_turleri`
  SET `yontem_parametreleri` = JSON_SET(`yontem_parametreleri`, '$.juriUyeSayisi', CAST('{"yuksekLisans": 3, "doktora": 5}' AS JSON))
  WHERE `kural_seti_id` = @ks AND `kod` = 'H-2' AND JSON_EXTRACT(`yontem_parametreleri`, '$.juriUyeSayisi') IS NULL;
SET @degisen := @degisen + ROW_COUNT();
UPDATE `faaliyet_turleri`
  SET `yontem_parametreleri` = JSON_SET(`yontem_parametreleri`, '$.juriUyeSayisi', CAST('{"standart": 3}' AS JSON))
  WHERE `kural_seti_id` = @ks AND `kod` = 'H-3' AND JSON_EXTRACT(`yontem_parametreleri`, '$.juriUyeSayisi') IS NULL;
SET @degisen := @degisen + ROW_COUNT();

-- 3. Aynı toplantıdaki bildiriler.
UPDATE `tavanlar`
  SET `kapsam` = CAST('{"kategoriler": ["B", "E"]}' AS JSON), `aciklama` = REPLACE(`aciklama`, 'Aynı uluslararası bilimsel toplantıda sunulan bildirilerden en fazla 2 adedi puanlanır (Tablo 2, B)', 'Aynı bilimsel toplantıda sunulan bildirilerden, türüne bakılmaksızın en fazla 2 adedi değerlendirilir; fazlası puanlanmaz ve adet koşullarında sayılmaz (Tablo 2, B, E)')
  WHERE `id` = 1 AND `kural_seti_id` = @ks AND `tip` = 'GRUP_ADET';
SET @degisen := @degisen + ROW_COUNT();
DELETE FROM `tavanlar` WHERE `id` = 2 AND `kural_seti_id` = @ks AND `tip` = 'GRUP_ADET' AND `kapsam` = CAST('{"kategoriler": ["E"]}' AS JSON);
SET @degisen := @degisen + ROW_COUNT();

-- 4. Yeniden atama (Madde 8).
UPDATE `tavanlar`
  SET `parametreler` = JSON_SET(`parametreler`, '$.haricKadrolar', CAST('["DR_OGR_YENIDEN"]' AS JSON)),
      `aciklama` = IF(`aciklama` = 'Son 2 yıl içerisinde verilen dersler dikkate alınır, en fazla 20 puan alınabilir (Tablo 2, H-1)', 'Son 2 yıl içerisinde verilen dersler dikkate alınır, en fazla 20 puan alınabilir (Tablo 2, H-1); yeniden atamada Madde 8 sınırı uygulanır', `aciklama`)
  WHERE `id` = 7 AND `kural_seti_id` = @ks AND `tip` = 'KATEGORI';
SET @degisen := @degisen + ROW_COUNT();
UPDATE `tavanlar` SET `aciklama` = REPLACE(`aciklama`, 'Yeniden atamada H-1 kapsamında en fazla 5 puan değerlendirmeye alınır (Madde 8)', 'Yeniden atamada H-1 kapsamında, yıl sayısından bağımsız olarak toplam en fazla 5 puan değerlendirmeye alınır (Madde 8)') WHERE `id` = 10 AND `kural_seti_id` = @ks;
SET @degisen := @degisen + ROW_COUNT();
UPDATE `tavanlar` SET `aciklama` = REPLACE(`aciklama`, 'Yeniden atamada G-1 ve G-2 kapsamında en fazla 5 puan değerlendirmeye alınır (Madde 8)', 'Yeniden atamada G-1 ve G-2 kapsamında, yıl sayısından bağımsız olarak toplam en fazla 5 puan değerlendirmeye alınır (Madde 8)') WHERE `id` = 11 AND `kural_seti_id` = @ks;
SET @degisen := @degisen + ROW_COUNT();

-- 5. Madde 12d.
UPDATE `kosullar`
  SET `parametreler` = JSON_SET(`parametreler`, '$.altEsik.onceAna', CAST('true' AS JSON)),
      `aciklama` = REPLACE(`aciklama`, 'B, C, D, E, F kategorilerinden en az 35’i doktora sonrası olmak üzere toplam 70 puan; eksik kısım 12a–12c’de sayılmamış A kategorisi faaliyetlerinden tamamlanabilir (metindeki “yoksa”, 11d gibi kısmi ikame sayıldı)', 'B, C, D, E, F kategorilerinden en az 35’i doktora sonrası olmak üzere toplam 70 puan; puan varsa önce 35 puan sınırı aranır, eksik kısım 12a–12c’de sayılmamış A kategorisi faaliyetlerinden tamamlanır; hiç puan yoksa tamamı A kategorisinden karşılanabilir')
  WHERE `id` = 45 AND `kural_seti_id` = @ks AND `madde_no` = '12d';
SET @degisen := @degisen + ROW_COUNT();

-- 6. Madde 13c ve 14c ikame yayınları.
UPDATE `kosullar`
  SET `parametreler` = JSON_SET(`parametreler`, '$.ikame.tarihSiniri', 'doktora'),
      `aciklama` = REPLACE(`aciklama`, 'eksik kısım 13a ve 13b’de sayılmamış A-1a, A-1b, A-2a, A-2b yayınlarından tamamlanabilir', 'eksik kısım 13a ve 13b’de sayılmamış, doktora sonrası A-1a, A-1b, A-2a, A-2b yayınlarından tamamlanabilir')
  WHERE `id` = 53 AND `kural_seti_id` = @ks AND `madde_no` = '13c';
SET @degisen := @degisen + ROW_COUNT();
UPDATE `kosullar`
  SET `parametreler` = JSON_SET(`parametreler`, '$.ikame.tarihSiniri', 'doktora'),
      `aciklama` = REPLACE(`aciklama`, 'eksik kısım 14a ve 14b’de sayılmamış A-1a, A-1b, A-2a, A-2b, A-3a, A-3b, C-1, C-2 (BKCI, Scopus) faaliyetlerinden tamamlanabilir', 'eksik kısım 14a ve 14b’de sayılmamış, doktora sonrası A-1a, A-1b, A-2a, A-2b, A-3a, A-3b, C-1, C-2 (BKCI, Scopus) faaliyetlerinden tamamlanabilir')
  WHERE `id` = 65 AND `kural_seti_id` = @ks AND `madde_no` = '14c';
SET @degisen := @degisen + ROW_COUNT();

-- 7. Sürüm damgası: yalnız bir şey değiştiyse ilerler.
UPDATE `kural_setleri` SET `guncelleme_tarihi` = CURRENT_TIMESTAMP(3) WHERE `id` = @ks AND @degisen > 0;
SELECT @degisen AS degisen_satir;
