-- SPDX-License-Identifier: AGPL-3.0-only
-- Copyright (C) 2026 Ramazan Eren Tepe
-- Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
-- =====================================================================
-- Akademik Puan · Kural seti güncellemesi: beyana dayalı kurallar
-- Mevcut kurulumlar içindir; yeni kurulumlar db/init dosyalarıyla aynı
-- sonuca ulaşır. Yalnızca kural seti verisini günceller (adminler
-- tablosuna dokunmaz). Tekrar çalıştırılabilir (idempotent): ikinci
-- çalıştırmada hiçbir satır değişmez ve sürüm damgası ilerlemez.
--
-- Değişiklikler (yönetmelik sayfa / madde atıflarıyla):
-- 1. tavanlar.tip'e MUKERRER_ESER ve MUKERRER_ATIF eklenir; iki kural
--    satırı (id 12, 13) yazılır: Ek-2 md. 1 (s. 17) "Aynı yayın farklı
--    faaliyetler kapsamında yayımlanmış ise ... yalnızca bir faaliyet
--    puanlamaya tabi tutulur"; Tablo 2, G (s. 15) "Adayın bir eserine
--    aynı yayında birden fazla yapılan atıf tek atıf olarak sayılır".
-- 2. Madde 11b, 11c, 12b, 12c, 13b, 14b, 14c (s. 7-9): "C-2 (BKCI,
--    Scopus)" C-2'nin BKCI / Scopus dizin beyanıyla sayılır
--    (ozellikSuzgeci). Yönetim panelinde değiştirilmiş sayısal değerler
--    (eşik, adet) korunur; açıklama yalnız ilk haliyse güncellenir.
-- 3. Madde 6 (s. 4-5) başlıca eser seçenekleri: Mimarlık / Sosyal /
--    Sağlık 1.3 ilk sıradaki yazar, doçent / profesörde C-2 (BKCI,
--    Scopus) ve 3 adet A-3b / D-1, tüm gruplarda tescilli tek isimli
--    patent ya da en az iki patent (id 15-25).
-- 4. Bir satır değiştiyse kural_setleri.guncelleme_tarihi şimdiye
--    çekilir; tarayıcılardaki eski kayıtlar sürüm uyarısı gösterir.
--
-- Çalıştırma (örnek): docker compose exec -T mysql sh -c
--   'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" akademik_puan' < db/guncellemeler/2026-11-29-beyan-tabanli-kurallar.sql
-- Ardından kural seti önbelleğini silin (bkz. KURULUM.md, "Kural seti
-- güncelleme betikleri"); yoksa değişiklik en çok 10 dakika sonra görünür.
-- =====================================================================
SET NAMES utf8mb4;

SET @ks := (SELECT `id` FROM `kural_setleri` ORDER BY `id` ASC LIMIT 1);
SET @degisen := 0;

-- 1. Şema: yeni tavan tipleri (aynı tanımla yeniden çalıştırmak zararsızdır).
ALTER TABLE `tavanlar` MODIFY `tip` ENUM('KATEGORI', 'ORANSAL', 'DONEMSEL_ADET', 'TOPLAM_ADET', 'GRUP_ADET', 'MUKERRER_ESER', 'MUKERRER_ATIF') NOT NULL;

-- 2. Mükerrer eser ve atıf kuralları.
INSERT INTO `tavanlar` (`id`, `kural_seti_id`, `tip`, `kapsam`, `parametreler`, `kadro`, `aciklama`)
  VALUES (12, @ks, 'MUKERRER_ESER', CAST('{\"kodlar\": [\"M-1\", \"M-2\", \"M-3\", \"M-4\", \"M-5\", \"M-8\"], \"kategoriler\": [\"A\", \"B\", \"C\", \"D\", \"E\", \"F\"]}' AS JSON), CAST('{}' AS JSON), NULL, 'Aynı yayın farklı faaliyetler kapsamında yayımlanmışsa (bildirinin makale ya da kitap bölümü olarak da yayımlanması, eserin birden çok yerde sunulması dahil) yalnızca biri puanlanır (Tablo 2, B, E, M; Ek-2 md. 1)') AS yeni
  ON DUPLICATE KEY UPDATE `kural_seti_id` = yeni.`kural_seti_id`, `tip` = yeni.`tip`, `kapsam` = yeni.`kapsam`,
    `parametreler` = yeni.`parametreler`, `kadro` = yeni.`kadro`, `aciklama` = yeni.`aciklama`;
SET @degisen := @degisen + ROW_COUNT();
INSERT INTO `tavanlar` (`id`, `kural_seti_id`, `tip`, `kapsam`, `parametreler`, `kadro`, `aciklama`)
  VALUES (13, @ks, 'MUKERRER_ATIF', CAST('{\"kategoriler\": [\"G\"]}' AS JSON), CAST('{}' AS JSON), NULL, 'Adayın bir eserine aynı yayında birden fazla yapılan atıf tek atıf olarak sayılır (Tablo 2, G)') AS yeni
  ON DUPLICATE KEY UPDATE `kural_seti_id` = yeni.`kural_seti_id`, `tip` = yeni.`tip`, `kapsam` = yeni.`kapsam`,
    `parametreler` = yeni.`parametreler`, `kadro` = yeni.`kadro`, `aciklama` = yeni.`aciklama`;
SET @degisen := @degisen + ROW_COUNT();

-- 3. "C-2 (BKCI, Scopus)" koşulları: kod listesine C-2 ve dizin süzgeci.
UPDATE `kosullar`
  SET `parametreler` = JSON_SET(`parametreler`, '$.kodlar', CAST('[\"A-1a\", \"A-1b\", \"A-2a\", \"A-2b\", \"C-1\", \"C-2\"]' AS JSON), '$.ozellikSuzgeci', CAST('{\"C-2\": {\"secenek\": [\"bkciScopus\"]}}' AS JSON)),
      `aciklama` = IF(`aciklama` = 'Doktora sonrası, 11a’da sayılmamış, kendi lisansüstü tezinden üretilmemiş A-1a, A-1b, A-2a, A-2b ya da C-1 türü en az bir faaliyet (C-2 seçenek ayrımı yapılamadığından sayılmaz)', 'Doktora sonrası, 11a’da sayılmamış, kendi lisansüstü tezinden üretilmemiş A-1a, A-1b, A-2a, A-2b, C-1 ya da C-2 (BKCI, Scopus) türü en az bir faaliyet', `aciklama`)
  WHERE `id` = 34 AND `kural_seti_id` = @ks AND `madde_no` = '11b';
SET @degisen := @degisen + ROW_COUNT();
UPDATE `kosullar`
  SET `parametreler` = JSON_SET(`parametreler`, '$.kodlar', CAST('[\"A-1a\", \"A-1b\", \"A-2a\", \"A-2b\", \"A-3a\", \"C-1\", \"C-2\"]' AS JSON), '$.ozellikSuzgeci', CAST('{\"C-2\": {\"secenek\": [\"bkciScopus\"]}}' AS JSON)),
      `aciklama` = IF(`aciklama` = 'Doktora sonrası, 11a ve 11b’de sayılmamış A-1a, A-1b, A-2a, A-2b, A-3a, C-1 türü faaliyetlerden en az 100 puan (C-2 seçenek ayrımı yapılamadığından sayılmaz)', 'Doktora sonrası, 11a ve 11b’de sayılmamış A-1a, A-1b, A-2a, A-2b, A-3a, C-1, C-2 (BKCI, Scopus) türü faaliyetlerden en az 100 puan', `aciklama`)
  WHERE `id` = 35 AND `kural_seti_id` = @ks AND `madde_no` = '11c';
SET @degisen := @degisen + ROW_COUNT();
UPDATE `kosullar`
  SET `parametreler` = JSON_SET(`parametreler`, '$.kodlar', CAST('[\"A-1a\", \"A-1b\", \"A-2a\", \"A-2b\", \"A-3a\", \"A-3b\", \"C-1\", \"C-2\"]' AS JSON), '$.ozellikSuzgeci', CAST('{\"C-2\": {\"secenek\": [\"bkciScopus\"]}}' AS JSON)),
      `aciklama` = IF(`aciklama` = 'Doktora sonrası, 12a’da sayılmamış, kendi lisansüstü tezinden üretilmemiş A-1a, A-1b, A-2a, A-2b, A-3a, A-3b ya da C-1 türü en az bir faaliyet (C-2 seçenek ayrımı yapılamadığından sayılmaz)', 'Doktora sonrası, 12a’da sayılmamış, kendi lisansüstü tezinden üretilmemiş A-1a, A-1b, A-2a, A-2b, A-3a, A-3b, C-1 ya da C-2 (BKCI, Scopus) türü en az bir faaliyet', `aciklama`)
  WHERE `id` = 43 AND `kural_seti_id` = @ks AND `madde_no` = '12b';
SET @degisen := @degisen + ROW_COUNT();
UPDATE `kosullar`
  SET `parametreler` = JSON_SET(`parametreler`, '$.kodlar', CAST('[\"A-1a\", \"A-1b\", \"A-2a\", \"A-2b\", \"A-3a\", \"A-3b\", \"C-1\", \"C-2\", \"D-1\"]' AS JSON), '$.ozellikSuzgeci', CAST('{\"C-2\": {\"secenek\": [\"bkciScopus\"]}}' AS JSON)),
      `aciklama` = IF(`aciklama` = 'Doktora sonrası, 12a ve 12b’de sayılmamış A-1a, A-1b, A-2a, A-2b, A-3a, A-3b, C-1, D-1 türü faaliyetlerden en az 100 puan (C-2 seçenek ayrımı yapılamadığından sayılmaz)', 'Doktora sonrası, 12a ve 12b’de sayılmamış A-1a, A-1b, A-2a, A-2b, A-3a, A-3b, C-1, C-2 (BKCI, Scopus), D-1 türü faaliyetlerden en az 100 puan', `aciklama`)
  WHERE `id` = 44 AND `kural_seti_id` = @ks AND `madde_no` = '12c';
SET @degisen := @degisen + ROW_COUNT();
UPDATE `kosullar`
  SET `parametreler` = JSON_SET(`parametreler`, '$.kodlar', CAST('[\"A-1a\", \"A-1b\", \"A-2a\", \"A-2b\", \"C-1\", \"C-2\"]' AS JSON), '$.ozellikSuzgeci', CAST('{\"C-2\": {\"secenek\": [\"bkciScopus\"]}}' AS JSON)),
      `aciklama` = IF(`aciklama` = 'Doçentlik sonrası, 13a’da sayılmamış A-1a, A-1b, A-2a, A-2b ya da C-1 türü en az iki faaliyet (C-2 seçenek ayrımı yapılamadığından sayılmaz)', 'Doçentlik sonrası, 13a’da sayılmamış A-1a, A-1b, A-2a, A-2b, C-1 ya da C-2 (BKCI, Scopus) türü en az iki faaliyet', `aciklama`)
  WHERE `id` = 52 AND `kural_seti_id` = @ks AND `madde_no` = '13b';
SET @degisen := @degisen + ROW_COUNT();
UPDATE `kosullar`
  SET `parametreler` = JSON_SET(`parametreler`, '$.kodlar', CAST('[\"A-1a\", \"A-1b\", \"A-2a\", \"A-2b\", \"A-3a\", \"A-3b\", \"C-1\", \"C-2\"]' AS JSON), '$.ozellikSuzgeci', CAST('{\"C-2\": {\"secenek\": [\"bkciScopus\"]}}' AS JSON)),
      `aciklama` = IF(`aciklama` = 'Doçentlik sonrası, 14a’da sayılmamış A-1a, A-1b, A-2a, A-2b, A-3a, A-3b ya da C-1 türü en az iki faaliyet (C-2 seçenek ayrımı yapılamadığından sayılmaz)', 'Doçentlik sonrası, 14a’da sayılmamış A-1a, A-1b, A-2a, A-2b, A-3a, A-3b, C-1 ya da C-2 (BKCI, Scopus) türü en az iki faaliyet', `aciklama`)
  WHERE `id` = 64 AND `kural_seti_id` = @ks AND `madde_no` = '14b';
SET @degisen := @degisen + ROW_COUNT();
UPDATE `kosullar`
  SET `parametreler` = JSON_SET(`parametreler`, '$.ikame.kodlar', CAST('[\"A-1a\", \"A-1b\", \"A-2a\", \"A-2b\", \"A-3a\", \"A-3b\", \"C-1\", \"C-2\"]' AS JSON), '$.ikame.ozellikSuzgeci', CAST('{\"C-2\": {\"secenek\": [\"bkciScopus\"]}}' AS JSON)),
      `aciklama` = IF(`aciklama` = 'Doçentlik sonrası K, L ve M faaliyetlerinden en az 50 puan; eksik kısım 14a ve 14b’de sayılmamış A-1a, A-1b, A-2a, A-2b, A-3a, A-3b, C-1 faaliyetlerinden tamamlanabilir', 'Doçentlik sonrası K, L ve M faaliyetlerinden en az 50 puan; eksik kısım 14a ve 14b’de sayılmamış A-1a, A-1b, A-2a, A-2b, A-3a, A-3b, C-1, C-2 (BKCI, Scopus) faaliyetlerinden tamamlanabilir', `aciklama`)
  WHERE `id` = 65 AND `kural_seti_id` = @ks AND `madde_no` = '14c';
SET @degisen := @degisen + ROW_COUNT();

-- 4. Başlıca eser kuralları (Madde 6).
UPDATE `baslica_eser_kurallari` SET `aciklama` = '2) C-1 türü kitap: en fazla üç yazarlı (Tablo 2, C)' WHERE `id` = 6 AND `kural_seti_id` = @ks;
SET @degisen := @degisen + ROW_COUNT();
UPDATE `baslica_eser_kurallari` SET `aciklama` = '2) C-1 türü kitap: en fazla üç yazarlı (Tablo 2, C)' WHERE `id` = 13 AND `kural_seti_id` = @ks;
SET @degisen := @degisen + ROW_COUNT();
UPDATE `baslica_eser_kurallari` SET `sartlar` = CAST('{\"herhangiBiri\": [\"tekYazar\", \"danismaniIle\", \"ilkYazar\", \"kProjesinden\"]}' AS JSON), `aciklama` = '1) A-1a / A-1b / A-2a / A-2b / A-3a türü özgün araştırma makalesi: tek yazarlı, kendi lisansüstü çalışmasından yalnız danışmanı ile, ilk sırada yazar olarak ya da bursiyer / araştırmacı / yürütücü olduğu K-1…K-4 projesinden' WHERE `id` = 7 AND `kural_seti_id` = @ks;
SET @degisen := @degisen + ROW_COUNT();
UPDATE `baslica_eser_kurallari` SET `sartlar` = CAST('{\"herhangiBiri\": [\"tekYazar\", \"danismaniIle\", \"ilkYazar\", \"kProjesinden\"]}' AS JSON), `aciklama` = '1) A-1a / A-1b / A-2a / A-2b / A-3a türü özgün araştırma makalesi: tek yazarlı, danışmanlığını yaptığı öğrenci(ler) ile, ilk sırada yazar olarak ya da yürütücüsü olduğu K-1…K-4 projesinden' WHERE `id` = 12 AND `kural_seti_id` = @ks;
SET @degisen := @degisen + ROW_COUNT();
INSERT INTO `baslica_eser_kurallari` (`id`, `kural_seti_id`, `temel_alan`, `kadro_grubu`, `secenek_no`, `faaliyet_kodlari`, `gerekli_adet`, `sartlar`, `aciklama`)
  VALUES (15, @ks, 'MUH', 'DOC_PROF', 2, CAST('[\"C-2\"]' AS JSON), NULL, CAST('{\"herhangiBiri\": [\"tekYazar\"], \"ozellikSuzgeci\": {\"C-2\": {\"secenek\": [\"bkciScopus\"]}}}' AS JSON), '2) C-2 (BKCI, Scopus) kapsamında kitapta bölüm yazarlığı: tek yazarlı, dizini BKCI / Scopus olarak beyan edilmiş (Tablo 2, C)') AS yeni
  ON DUPLICATE KEY UPDATE `kural_seti_id` = yeni.`kural_seti_id`, `temel_alan` = yeni.`temel_alan`, `kadro_grubu` = yeni.`kadro_grubu`,
    `secenek_no` = yeni.`secenek_no`, `faaliyet_kodlari` = yeni.`faaliyet_kodlari`, `gerekli_adet` = yeni.`gerekli_adet`,
    `sartlar` = yeni.`sartlar`, `aciklama` = yeni.`aciklama`;
SET @degisen := @degisen + ROW_COUNT();
INSERT INTO `baslica_eser_kurallari` (`id`, `kural_seti_id`, `temel_alan`, `kadro_grubu`, `secenek_no`, `faaliyet_kodlari`, `gerekli_adet`, `sartlar`, `aciklama`)
  VALUES (16, @ks, 'MIM_SOS_SAG', 'DOC_PROF', 2, CAST('[\"C-2\"]' AS JSON), NULL, CAST('{\"herhangiBiri\": [\"tekYazar\"], \"ozellikSuzgeci\": {\"C-2\": {\"secenek\": [\"bkciScopus\"]}}}' AS JSON), '2) C-2 (BKCI, Scopus) kapsamında kitapta bölüm yazarlığı: tek yazarlı, dizini BKCI / Scopus olarak beyan edilmiş (Tablo 2, C)') AS yeni
  ON DUPLICATE KEY UPDATE `kural_seti_id` = yeni.`kural_seti_id`, `temel_alan` = yeni.`temel_alan`, `kadro_grubu` = yeni.`kadro_grubu`,
    `secenek_no` = yeni.`secenek_no`, `faaliyet_kodlari` = yeni.`faaliyet_kodlari`, `gerekli_adet` = yeni.`gerekli_adet`,
    `sartlar` = yeni.`sartlar`, `aciklama` = yeni.`aciklama`;
SET @degisen := @degisen + ROW_COUNT();
INSERT INTO `baslica_eser_kurallari` (`id`, `kural_seti_id`, `temel_alan`, `kadro_grubu`, `secenek_no`, `faaliyet_kodlari`, `gerekli_adet`, `sartlar`, `aciklama`)
  VALUES (17, @ks, 'MIM_SOS_SAG', 'DOC_PROF', 3, CAST('[\"A-3b\", \"D-1\"]' AS JSON), 3, CAST('{\"herhangiBiri\": [\"tekYazar\", \"danismaniIle\"]}' AS JSON), '3) A-3b / D-1 türü 3 adet özgün araştırma makalesi: tek yazarlı ya da danışmanlığını yaptığı öğrenci(ler) ile') AS yeni
  ON DUPLICATE KEY UPDATE `kural_seti_id` = yeni.`kural_seti_id`, `temel_alan` = yeni.`temel_alan`, `kadro_grubu` = yeni.`kadro_grubu`,
    `secenek_no` = yeni.`secenek_no`, `faaliyet_kodlari` = yeni.`faaliyet_kodlari`, `gerekli_adet` = yeni.`gerekli_adet`,
    `sartlar` = yeni.`sartlar`, `aciklama` = yeni.`aciklama`;
SET @degisen := @degisen + ROW_COUNT();
INSERT INTO `baslica_eser_kurallari` (`id`, `kural_seti_id`, `temel_alan`, `kadro_grubu`, `secenek_no`, `faaliyet_kodlari`, `gerekli_adet`, `sartlar`, `aciklama`)
  VALUES (18, @ks, 'MUH', 'DR_OGR', 4, CAST('[\"L-1\", \"L-2\"]' AS JSON), NULL, CAST('{\"herhangiBiri\": [\"tekIsimli\"], \"ozellikSuzgeci\": {\"L-1\": {\"durum\": [\"tescil\", \"ticari\"], \"secenek\": [\"patent\"]}, \"L-2\": {\"durum\": [\"tescil\", \"ticari\"], \"secenek\": [\"patent\"]}}}' AS JSON), '4) Alanında uluslararası / ulusal tescillenmiş (ya da ticarileşmiş) tek isimli patent') AS yeni
  ON DUPLICATE KEY UPDATE `kural_seti_id` = yeni.`kural_seti_id`, `temel_alan` = yeni.`temel_alan`, `kadro_grubu` = yeni.`kadro_grubu`,
    `secenek_no` = yeni.`secenek_no`, `faaliyet_kodlari` = yeni.`faaliyet_kodlari`, `gerekli_adet` = yeni.`gerekli_adet`,
    `sartlar` = yeni.`sartlar`, `aciklama` = yeni.`aciklama`;
SET @degisen := @degisen + ROW_COUNT();
INSERT INTO `baslica_eser_kurallari` (`id`, `kural_seti_id`, `temel_alan`, `kadro_grubu`, `secenek_no`, `faaliyet_kodlari`, `gerekli_adet`, `sartlar`, `aciklama`)
  VALUES (19, @ks, 'MUH', 'DR_OGR', 4, CAST('[\"L-1\", \"L-2\"]' AS JSON), 2, CAST('{\"ozellikSuzgeci\": {\"L-1\": {\"durum\": [\"tescil\", \"ticari\"], \"secenek\": [\"patent\"]}, \"L-2\": {\"durum\": [\"tescil\", \"ticari\"], \"secenek\": [\"patent\"]}}}' AS JSON), '4) Alanında uluslararası / ulusal tescillenmiş (ya da ticarileşmiş) çok isimli patentlerden en az iki tane (tek isimli patent de sayılır)') AS yeni
  ON DUPLICATE KEY UPDATE `kural_seti_id` = yeni.`kural_seti_id`, `temel_alan` = yeni.`temel_alan`, `kadro_grubu` = yeni.`kadro_grubu`,
    `secenek_no` = yeni.`secenek_no`, `faaliyet_kodlari` = yeni.`faaliyet_kodlari`, `gerekli_adet` = yeni.`gerekli_adet`,
    `sartlar` = yeni.`sartlar`, `aciklama` = yeni.`aciklama`;
SET @degisen := @degisen + ROW_COUNT();
INSERT INTO `baslica_eser_kurallari` (`id`, `kural_seti_id`, `temel_alan`, `kadro_grubu`, `secenek_no`, `faaliyet_kodlari`, `gerekli_adet`, `sartlar`, `aciklama`)
  VALUES (20, @ks, 'MUH', 'DOC_PROF', 3, CAST('[\"L-1\", \"L-2\"]' AS JSON), NULL, CAST('{\"herhangiBiri\": [\"tekIsimli\"], \"ozellikSuzgeci\": {\"L-1\": {\"durum\": [\"tescil\", \"ticari\"], \"secenek\": [\"patent\"]}, \"L-2\": {\"durum\": [\"tescil\", \"ticari\"], \"secenek\": [\"patent\"]}}}' AS JSON), '3) Alanında uluslararası / ulusal tescillenmiş (ya da ticarileşmiş) tek isimli patent') AS yeni
  ON DUPLICATE KEY UPDATE `kural_seti_id` = yeni.`kural_seti_id`, `temel_alan` = yeni.`temel_alan`, `kadro_grubu` = yeni.`kadro_grubu`,
    `secenek_no` = yeni.`secenek_no`, `faaliyet_kodlari` = yeni.`faaliyet_kodlari`, `gerekli_adet` = yeni.`gerekli_adet`,
    `sartlar` = yeni.`sartlar`, `aciklama` = yeni.`aciklama`;
SET @degisen := @degisen + ROW_COUNT();
INSERT INTO `baslica_eser_kurallari` (`id`, `kural_seti_id`, `temel_alan`, `kadro_grubu`, `secenek_no`, `faaliyet_kodlari`, `gerekli_adet`, `sartlar`, `aciklama`)
  VALUES (21, @ks, 'MUH', 'DOC_PROF', 3, CAST('[\"L-1\", \"L-2\"]' AS JSON), 2, CAST('{\"ozellikSuzgeci\": {\"L-1\": {\"durum\": [\"tescil\", \"ticari\"], \"secenek\": [\"patent\"]}, \"L-2\": {\"durum\": [\"tescil\", \"ticari\"], \"secenek\": [\"patent\"]}}}' AS JSON), '3) Alanında uluslararası / ulusal tescillenmiş (ya da ticarileşmiş) çok isimli patentlerden en az iki tane (tek isimli patent de sayılır)') AS yeni
  ON DUPLICATE KEY UPDATE `kural_seti_id` = yeni.`kural_seti_id`, `temel_alan` = yeni.`temel_alan`, `kadro_grubu` = yeni.`kadro_grubu`,
    `secenek_no` = yeni.`secenek_no`, `faaliyet_kodlari` = yeni.`faaliyet_kodlari`, `gerekli_adet` = yeni.`gerekli_adet`,
    `sartlar` = yeni.`sartlar`, `aciklama` = yeni.`aciklama`;
SET @degisen := @degisen + ROW_COUNT();
INSERT INTO `baslica_eser_kurallari` (`id`, `kural_seti_id`, `temel_alan`, `kadro_grubu`, `secenek_no`, `faaliyet_kodlari`, `gerekli_adet`, `sartlar`, `aciklama`)
  VALUES (22, @ks, 'MIM_SOS_SAG', 'DR_OGR', 4, CAST('[\"L-1\", \"L-2\"]' AS JSON), NULL, CAST('{\"herhangiBiri\": [\"tekIsimli\"], \"ozellikSuzgeci\": {\"L-1\": {\"durum\": [\"tescil\", \"ticari\"], \"secenek\": [\"patent\"]}, \"L-2\": {\"durum\": [\"tescil\", \"ticari\"], \"secenek\": [\"patent\"]}}}' AS JSON), '4) Alanında uluslararası / ulusal tescillenmiş (ya da ticarileşmiş) tek isimli patent') AS yeni
  ON DUPLICATE KEY UPDATE `kural_seti_id` = yeni.`kural_seti_id`, `temel_alan` = yeni.`temel_alan`, `kadro_grubu` = yeni.`kadro_grubu`,
    `secenek_no` = yeni.`secenek_no`, `faaliyet_kodlari` = yeni.`faaliyet_kodlari`, `gerekli_adet` = yeni.`gerekli_adet`,
    `sartlar` = yeni.`sartlar`, `aciklama` = yeni.`aciklama`;
SET @degisen := @degisen + ROW_COUNT();
INSERT INTO `baslica_eser_kurallari` (`id`, `kural_seti_id`, `temel_alan`, `kadro_grubu`, `secenek_no`, `faaliyet_kodlari`, `gerekli_adet`, `sartlar`, `aciklama`)
  VALUES (23, @ks, 'MIM_SOS_SAG', 'DR_OGR', 4, CAST('[\"L-1\", \"L-2\"]' AS JSON), 2, CAST('{\"ozellikSuzgeci\": {\"L-1\": {\"durum\": [\"tescil\", \"ticari\"], \"secenek\": [\"patent\"]}, \"L-2\": {\"durum\": [\"tescil\", \"ticari\"], \"secenek\": [\"patent\"]}}}' AS JSON), '4) Alanında uluslararası / ulusal tescillenmiş (ya da ticarileşmiş) çok isimli patentlerden en az iki tane (tek isimli patent de sayılır)') AS yeni
  ON DUPLICATE KEY UPDATE `kural_seti_id` = yeni.`kural_seti_id`, `temel_alan` = yeni.`temel_alan`, `kadro_grubu` = yeni.`kadro_grubu`,
    `secenek_no` = yeni.`secenek_no`, `faaliyet_kodlari` = yeni.`faaliyet_kodlari`, `gerekli_adet` = yeni.`gerekli_adet`,
    `sartlar` = yeni.`sartlar`, `aciklama` = yeni.`aciklama`;
SET @degisen := @degisen + ROW_COUNT();
INSERT INTO `baslica_eser_kurallari` (`id`, `kural_seti_id`, `temel_alan`, `kadro_grubu`, `secenek_no`, `faaliyet_kodlari`, `gerekli_adet`, `sartlar`, `aciklama`)
  VALUES (24, @ks, 'MIM_SOS_SAG', 'DOC_PROF', 4, CAST('[\"L-1\", \"L-2\"]' AS JSON), NULL, CAST('{\"herhangiBiri\": [\"tekIsimli\"], \"ozellikSuzgeci\": {\"L-1\": {\"durum\": [\"tescil\", \"ticari\"], \"secenek\": [\"patent\"]}, \"L-2\": {\"durum\": [\"tescil\", \"ticari\"], \"secenek\": [\"patent\"]}}}' AS JSON), '4) Alanında uluslararası / ulusal tescillenmiş (ya da ticarileşmiş) tek isimli patent') AS yeni
  ON DUPLICATE KEY UPDATE `kural_seti_id` = yeni.`kural_seti_id`, `temel_alan` = yeni.`temel_alan`, `kadro_grubu` = yeni.`kadro_grubu`,
    `secenek_no` = yeni.`secenek_no`, `faaliyet_kodlari` = yeni.`faaliyet_kodlari`, `gerekli_adet` = yeni.`gerekli_adet`,
    `sartlar` = yeni.`sartlar`, `aciklama` = yeni.`aciklama`;
SET @degisen := @degisen + ROW_COUNT();
INSERT INTO `baslica_eser_kurallari` (`id`, `kural_seti_id`, `temel_alan`, `kadro_grubu`, `secenek_no`, `faaliyet_kodlari`, `gerekli_adet`, `sartlar`, `aciklama`)
  VALUES (25, @ks, 'MIM_SOS_SAG', 'DOC_PROF', 4, CAST('[\"L-1\", \"L-2\"]' AS JSON), 2, CAST('{\"ozellikSuzgeci\": {\"L-1\": {\"durum\": [\"tescil\", \"ticari\"], \"secenek\": [\"patent\"]}, \"L-2\": {\"durum\": [\"tescil\", \"ticari\"], \"secenek\": [\"patent\"]}}}' AS JSON), '4) Alanında uluslararası / ulusal tescillenmiş (ya da ticarileşmiş) çok isimli patentlerden en az iki tane (tek isimli patent de sayılır)') AS yeni
  ON DUPLICATE KEY UPDATE `kural_seti_id` = yeni.`kural_seti_id`, `temel_alan` = yeni.`temel_alan`, `kadro_grubu` = yeni.`kadro_grubu`,
    `secenek_no` = yeni.`secenek_no`, `faaliyet_kodlari` = yeni.`faaliyet_kodlari`, `gerekli_adet` = yeni.`gerekli_adet`,
    `sartlar` = yeni.`sartlar`, `aciklama` = yeni.`aciklama`;
SET @degisen := @degisen + ROW_COUNT();

-- 5. Sürüm damgası: yalnız bir şey değiştiyse ilerler.
UPDATE `kural_setleri` SET `guncelleme_tarihi` = CURRENT_TIMESTAMP(3) WHERE `id` = @ks AND @degisen > 0;
SELECT @degisen AS degisen_satir;
