-- SPDX-License-Identifier: AGPL-3.0-only
-- Copyright (C) 2026 Ramazan Eren Tepe
-- Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
-- =====================================================================
-- Akademik Puan · Kural seti güncellemesi: zorunlu açıklamalar
-- Mevcut kurulumlar içindir; yeni kurulumlar db/init dosyalarıyla aynı
-- sonuca ulaşır. Yalnızca kural seti verisini günceller. Tekrar
-- çalıştırılabilir (idempotent): ikinci çalıştırmada hiçbir satır
-- değişmez ve sürüm damgası ilerlemez.
--
-- Değişiklikler:
-- 1. Madde 7.1: kuruluş adı, yayın adı ve yayın tarihi aranır.
-- 2. Ayrıntısı sorulmayan beyanlarda (ders / tez, tez yönetimi, TİK,
--    savunma, lisansüstü program, çalışma ve atama süresi) ve 7.1'de
--    açıklama zorunludur; boşsa beyan sayılmaz.
--
-- Çalıştırma ve önbelleği silme: KURULUM.md, "Kural seti güncelleme
-- betikleri".
-- =====================================================================
SET NAMES utf8mb4;

SET @ks := (SELECT `id` FROM `kural_setleri` ORDER BY `id` ASC LIMIT 1);
SET @degisen := 0;

-- SANAYI_ISBIRLIGI
UPDATE `kosullar`
  SET `parametreler` = JSON_SET(`parametreler`, '$.detaylar', CAST('[{"kod": "SANAYI_KURULUS"}, {"kod": "SANAYI_YAYIN_ADI"}, {"kod": "SANAYI_YAYIN_TARIHI", "tarih": true}, {"kod": "SANAYI_ISBIRLIGI_ACIKLAMA"}]' AS JSON))
  WHERE `kural_seti_id` = @ks AND JSON_UNQUOTE(JSON_EXTRACT(`parametreler`, '$.beyanKodu')) = 'SANAYI_ISBIRLIGI'
    AND JSON_EXTRACT(`parametreler`, '$.detaylar') IS NULL;
SET @degisen := @degisen + ROW_COUNT();

-- DERS_VEYA_TEZ
UPDATE `kosullar`
  SET `parametreler` = JSON_SET(`parametreler`, '$.detaylar', CAST('[{"kod": "DERS_VEYA_TEZ_ACIKLAMA"}]' AS JSON))
  WHERE `kural_seti_id` = @ks AND JSON_UNQUOTE(JSON_EXTRACT(`parametreler`, '$.beyanKodu')) = 'DERS_VEYA_TEZ'
    AND JSON_EXTRACT(`parametreler`, '$.detaylar') IS NULL;
SET @degisen := @degisen + ROW_COUNT();

-- LISANSUSTU_TEZ_YONETIMI
UPDATE `kosullar`
  SET `parametreler` = JSON_SET(`parametreler`, '$.detaylar', CAST('[{"kod": "LISANSUSTU_TEZ_YONETIMI_ACIKLAMA"}]' AS JSON))
  WHERE `kural_seti_id` = @ks AND JSON_UNQUOTE(JSON_EXTRACT(`parametreler`, '$.beyanKodu')) = 'LISANSUSTU_TEZ_YONETIMI'
    AND JSON_EXTRACT(`parametreler`, '$.detaylar') IS NULL;
SET @degisen := @degisen + ROW_COUNT();

-- TIK_UYELIGI_PROGRAMSIZ
UPDATE `kosullar`
  SET `parametreler` = JSON_SET(`parametreler`, '$.detaylar', CAST('[{"kod": "TIK_UYELIGI_PROGRAMSIZ_ACIKLAMA"}]' AS JSON))
  WHERE `kural_seti_id` = @ks AND JSON_UNQUOTE(JSON_EXTRACT(`parametreler`, '$.beyanKodu')) = 'TIK_UYELIGI_PROGRAMSIZ'
    AND JSON_EXTRACT(`parametreler`, '$.detaylar') IS NULL;
SET @degisen := @degisen + ROW_COUNT();

-- TEZ_SAVUNMASI_PROGRAMSIZ
UPDATE `kosullar`
  SET `parametreler` = JSON_SET(`parametreler`, '$.detaylar', CAST('[{"kod": "TEZ_SAVUNMASI_PROGRAMSIZ_ACIKLAMA"}]' AS JSON))
  WHERE `kural_seti_id` = @ks AND JSON_UNQUOTE(JSON_EXTRACT(`parametreler`, '$.beyanKodu')) = 'TEZ_SAVUNMASI_PROGRAMSIZ'
    AND JSON_EXTRACT(`parametreler`, '$.detaylar') IS NULL;
SET @degisen := @degisen + ROW_COUNT();

-- LISANSUSTU_PROGRAMI_VAR
UPDATE `kosullar`
  SET `parametreler` = JSON_SET(`parametreler`, '$.detaylar', CAST('[{"kod": "LISANSUSTU_PROGRAMI_VAR_ACIKLAMA"}]' AS JSON))
  WHERE `kural_seti_id` = @ks AND JSON_UNQUOTE(JSON_EXTRACT(`parametreler`, '$.beyanKodu')) = 'LISANSUSTU_PROGRAMI_VAR'
    AND JSON_EXTRACT(`parametreler`, '$.detaylar') IS NULL;
SET @degisen := @degisen + ROW_COUNT();

-- DOCENTLIK_SONRASI_CALISMA_YIL
UPDATE `kosullar`
  SET `parametreler` = JSON_SET(`parametreler`, '$.detaylar', CAST('[{"kod": "DOCENTLIK_SONRASI_CALISMA_YIL_ACIKLAMA"}]' AS JSON))
  WHERE `kural_seti_id` = @ks AND JSON_UNQUOTE(JSON_EXTRACT(`parametreler`, '$.beyanKodu')) = 'DOCENTLIK_SONRASI_CALISMA_YIL'
    AND JSON_EXTRACT(`parametreler`, '$.detaylar') IS NULL;
SET @degisen := @degisen + ROW_COUNT();

-- ATAMA_YIL
UPDATE `kosullar`
  SET `parametreler` = JSON_SET(`parametreler`, '$.detaylar', CAST('[{"kod": "ATAMA_YIL_ACIKLAMA"}]' AS JSON))
  WHERE `kural_seti_id` = @ks AND JSON_UNQUOTE(JSON_EXTRACT(`parametreler`, '$.esikCarpaniBeyan')) = 'ATAMA_YIL'
    AND JSON_EXTRACT(`parametreler`, '$.detaylar') IS NULL;
SET @degisen := @degisen + ROW_COUNT();

-- Sürüm damgası: yalnız bir şey değiştiyse ilerler.
UPDATE `kural_setleri` SET `guncelleme_tarihi` = CURRENT_TIMESTAMP(3) WHERE `id` = @ks AND @degisen > 0;
SELECT @degisen AS degisen_satir;
