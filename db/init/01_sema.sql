-- SPDX-License-Identifier: AGPL-3.0-only
-- Copyright (C) 2026 Ramazan Eren Tepe
-- Ek şartlar (AGPL-3.0 md. 7): LICENSE-EK-SARTLAR
-- =====================================================================
-- Akademik Puan · Veritabanı şeması
-- 9 tablo: adminler ile kural seti tabloları (kural_setleri, kategoriler,
-- faaliyet_turleri, puan_secenekleri, yazar_carpanlari, tavanlar, kosullar,
-- baslica_eser_kurallari).
-- Bu dosya mysql konteyneri ilk kez başlarken otomatik çalışır;
-- kural seti verisi 02_kural_seti.sql dosyasındadır.
-- Karakter kümesi utf8mb4, karşılaştırma utf8mb4_turkish_ci'dir.
-- =====================================================================
CREATE DATABASE IF NOT EXISTS akademik_puan CHARACTER SET utf8mb4 COLLATE utf8mb4_turkish_ci;
USE akademik_puan;
SET NAMES utf8mb4;

-- ---------------------------------------------------------------------
-- 1. Yöneticiler
--    oturum_surumu şifre değişince ya da hesap pasife alınınca artar,
--    böylece eski jetonlar geçersiz olur.
-- ---------------------------------------------------------------------
CREATE TABLE `adminler` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `ad_soyad` VARCHAR(120) NOT NULL,
    `eposta` VARCHAR(160) NOT NULL,
    `sifre_hash` CHAR(60) NOT NULL,
    `aktif` BOOLEAN NOT NULL DEFAULT true,
    `olusturma_tarihi` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `oturum_surumu` INTEGER NOT NULL DEFAULT 0,

    UNIQUE INDEX `adminler_eposta_key`(`eposta`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_turkish_ci;

-- ---------------------------------------------------------------------
-- 2. Kural setleri (yönetmelik sürümü)
-- ---------------------------------------------------------------------
CREATE TABLE `kural_setleri` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `ad` VARCHAR(150) NOT NULL,
    `versiyon` VARCHAR(20) NOT NULL,
    `yururluk_tarihi` DATE NOT NULL,
    `guncelleme_tarihi` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_turkish_ci;

-- ---------------------------------------------------------------------
-- 3. Faaliyet kategorileri (A, B, C ...)
-- ---------------------------------------------------------------------
CREATE TABLE `kategoriler` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `kural_seti_id` INTEGER UNSIGNED NOT NULL,
    `kod` VARCHAR(3) NOT NULL,
    `ad` VARCHAR(150) NOT NULL,
    `sira` SMALLINT NOT NULL,

    UNIQUE INDEX `kategoriler_kural_seti_id_kod_key`(`kural_seti_id`, `kod`),
    PRIMARY KEY (`id`),
    CONSTRAINT `kategoriler_kural_seti_id_fkey` FOREIGN KEY (`kural_seti_id`) REFERENCES `kural_setleri`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_turkish_ci;

-- ---------------------------------------------------------------------
-- 4. Faaliyet türleri (Ek-1 satırları, puanlama yöntemiyle)
-- ---------------------------------------------------------------------
CREATE TABLE `faaliyet_turleri` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `kural_seti_id` INTEGER UNSIGNED NOT NULL,
    `kategori_kod` VARCHAR(3) NOT NULL,
    `kod` VARCHAR(10) NOT NULL,
    `ad` VARCHAR(300) NOT NULL,
    `puanlama_yontemi` ENUM('YAZAR_CARPANLI', 'YAZAR_BOLUMLU', 'MIKTARLI', 'ROL', 'DURUM_CARPANLI', 'EKIP', 'SECENEKLI') NOT NULL,
    `yontem_parametreleri` JSON NOT NULL,
    `aciklama` TEXT NULL,
    `aktif` BOOLEAN NOT NULL DEFAULT true,
    `sira` SMALLINT NOT NULL,

    UNIQUE INDEX `faaliyet_turleri_kural_seti_id_kod_key`(`kural_seti_id`, `kod`),
    PRIMARY KEY (`id`),
    CONSTRAINT `faaliyet_turleri_kural_seti_id_fkey` FOREIGN KEY (`kural_seti_id`) REFERENCES `kural_setleri`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_turkish_ci;

-- ---------------------------------------------------------------------
-- 5. Puan seçenekleri (SECENEKLI, ROL ve DURUM_CARPANLI yöntemleri için)
-- ---------------------------------------------------------------------
CREATE TABLE `puan_secenekleri` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `faaliyet_turu_id` INTEGER UNSIGNED NOT NULL,
    `secenek_kodu` VARCHAR(30) NOT NULL,
    `etiket` VARCHAR(100) NOT NULL,
    `puan` DECIMAL(7, 2) NOT NULL,
    `sira` SMALLINT NOT NULL,

    PRIMARY KEY (`id`),
    CONSTRAINT `puan_secenekleri_faaliyet_turu_id_fkey` FOREIGN KEY (`faaliyet_turu_id`) REFERENCES `faaliyet_turleri`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_turkish_ci;

-- ---------------------------------------------------------------------
-- 6. Yazar sayısına göre çarpanlar (Ek-1 Tablo 3)
-- ---------------------------------------------------------------------
CREATE TABLE `yazar_carpanlari` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `kural_seti_id` INTEGER UNSIGNED NOT NULL,
    `yazar_sayisi_min` SMALLINT NOT NULL,
    `yazar_sayisi_max` SMALLINT NULL,
    `ilk_isim` DECIMAL(4, 3) NOT NULL,
    `digerleri` DECIMAL(4, 3) NULL,

    PRIMARY KEY (`id`),
    CONSTRAINT `yazar_carpanlari_kural_seti_id_fkey` FOREIGN KEY (`kural_seti_id`) REFERENCES `kural_setleri`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_turkish_ci;

-- ---------------------------------------------------------------------
-- 7. Tavanlar (kategori, oransal, dönemsel ve toplam adet sınırları)
--    MUKERRER_ESER ve MUKERRER_ATIF puan kırpmaz, mükerrer kaydı eler
--    (aynı eser / aynı yayındaki atıf tek sayılır); motor bunları önce uygular.
-- ---------------------------------------------------------------------
CREATE TABLE `tavanlar` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `kural_seti_id` INTEGER UNSIGNED NOT NULL,
    `tip` ENUM('KATEGORI', 'ORANSAL', 'DONEMSEL_ADET', 'TOPLAM_ADET', 'GRUP_ADET', 'MUKERRER_ESER', 'MUKERRER_ATIF') NOT NULL,
    `kapsam` JSON NOT NULL,
    `parametreler` JSON NOT NULL,
    `kadro` VARCHAR(30) NULL,
    `aciklama` VARCHAR(255) NOT NULL,

    PRIMARY KEY (`id`),
    CONSTRAINT `tavanlar_kural_seti_id_fkey` FOREIGN KEY (`kural_seti_id`) REFERENCES `kural_setleri`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_turkish_ci;

-- ---------------------------------------------------------------------
-- 8. Koşullar (kadro ve temel alana göre atama koşulları)
--    ust_kosul_id alt koşulları üst koşula bağlar.
-- ---------------------------------------------------------------------
CREATE TABLE `kosullar` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `kural_seti_id` INTEGER UNSIGNED NOT NULL,
    `kadro` VARCHAR(30) NOT NULL,
    `temel_alan` VARCHAR(20) NULL,
    `ust_kosul_id` INTEGER UNSIGNED NULL,
    `madde_no` VARCHAR(10) NOT NULL,
    `sira` SMALLINT NOT NULL,
    `tip` ENUM('MIN_PUAN', 'MIN_ADET', 'BASLICA_ESER', 'IKAMELI_PUAN', 'BEYAN', 'BIRINDEN_BIRI') NOT NULL,
    `aciklama` VARCHAR(255) NOT NULL,
    `parametreler` JSON NOT NULL,
    `tuketir` BOOLEAN NOT NULL DEFAULT false,
    `referans_toplam` BOOLEAN NOT NULL DEFAULT false,
    `mesaj_sablonu` VARCHAR(255) NULL,

    INDEX `ix_kosul_sec`(`kural_seti_id`, `kadro`, `temel_alan`, `sira`),
    PRIMARY KEY (`id`),
    CONSTRAINT `kosullar_kural_seti_id_fkey` FOREIGN KEY (`kural_seti_id`) REFERENCES `kural_setleri`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT `kosullar_ust_kosul_id_fkey` FOREIGN KEY (`ust_kosul_id`) REFERENCES `kosullar`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_turkish_ci;

-- ---------------------------------------------------------------------
-- 9. Başlıca eser kuralları (temel alan ve kadro grubuna göre seçenekler)
-- ---------------------------------------------------------------------
CREATE TABLE `baslica_eser_kurallari` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `kural_seti_id` INTEGER UNSIGNED NOT NULL,
    `temel_alan` VARCHAR(20) NOT NULL,
    `kadro_grubu` ENUM('DR_OGR', 'DOC_PROF') NOT NULL,
    `secenek_no` SMALLINT NOT NULL,
    `faaliyet_kodlari` JSON NOT NULL,
    `gerekli_adet` SMALLINT NULL,
    `sartlar` JSON NOT NULL,
    `aciklama` VARCHAR(255) NOT NULL,

    PRIMARY KEY (`id`),
    CONSTRAINT `baslica_eser_kurallari_kural_seti_id_fkey` FOREIGN KEY (`kural_seti_id`) REFERENCES `kural_setleri`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_turkish_ci;
