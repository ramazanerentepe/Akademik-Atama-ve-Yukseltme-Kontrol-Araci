# Örnek hesap dosyaları

Siteyi hızlıca denemek için hazır, kurgusal hesap dosyaları. Hiçbiri gerçek bir kişiye ait değildir; başlıklar, tarihler ve sayılar uydurmadır.

## Nasıl yüklenir

1. Siteyi açın (<https://localhost:8443>).
2. Ana sayfada **Kayıtlı hesabı yükle (JSON)** düğmesine basın ve bu klasörden bir dosya seçin.
3. Sihirbaz açılır; kadro, tarihler, beyanlar ve faaliyetler dolu gelir. **İleri** ile ilerleyin. Eksiği olan adımda **İleri** onay ister; **Eksik olarak devam et** ile Sonuç adımına kadar gidebilirsiniz. Tablodaki son sütun, soru çıkmadan ulaşılan adımdır.

Ana sayfadan yüklenen hesap ayrı bir başvuru olarak eklenir, mevcut başvurunuz korunur; sunucuya hiçbir şey gönderilmez. Sihirbazdaki **JSON yükle** ise açık olan başvurunun yerine geçer.

## Dosyalar ve beklenen sonuçlar

Puanlar kural setinin ilk haline (`db/init/02_kural_seti.sql`) göre hesaplanmıştır; admin panelinde değer değiştirdiyseniz sonuçlar farklı çıkar (aşağıdaki senaryolara bakın). Aşağıdaki değerler `test/ornekler.test.js` testiyle doğrulanır.

| Dosya | Gösterdiği durum | Toplam puan | Sağlanan koşul | Eksiksiz ulaşılan adım |
|---|---|---|---|---|
| `01-docent-muhendislik-tam.json` | Doçent, Mühendislik: bütün koşullar sağlanır. Teknik üniversitede 9 ay post-doktora, YDS, iki tek yazarlı başlıca eser | 667,5 | 10 / 10 | 4. Sonuç |
| `02-docent-sosyal-toefl.json` | Doçent, Mimarlık-Sosyal alanı: bütün koşullar sağlanır. Kuruluş ve yayın bilgileriyle sanayi işbirliği, TOEFL iBT 94 (denk puanı 75) ve belgede yazan geçerlilik tarihi | 660 | 10 / 10 | 4. Sonuç |
| `03-profesor-muhendislik-tam.json` | Profesör, Mühendislik: bütün koşullar sağlanır. Süren AB projesinde araştırmacı, YÖKDİL, biri doçentlik sonrası üç başlıca eser | 1033,5 | 10 / 10 | 4. Sonuç |
| `04-profesor-docentlik-sonrasi-eser-eksik.json` | 03 ile aynı hesap; yalnızca üçüncü başlıca eser doçentlikten önce. Canlı özette tarih analizi görünür | 1033,5 | 9 / 10 (eksik: 13a) | 3. Faaliyetler |
| `05-dr-ogretim-uyesi-tam.json` | Dr. Öğretim Üyesi, Mühendislik: bütün koşullar sağlanır. Biri doktora, biri yüksek lisans tezinden iki faaliyet; BAP Öncelikli Alan projesi; Goethe C1 (denk puanı 75) | 280,5 | 10 / 10 | 4. Sonuç |
| `06-dr-ogretim-uyesi-doktora-tezi-eksik.json` | 05 ile aynı hesap; tezden üretilen iki faaliyet de yüksek lisans tezinden | 280,5 | 9 / 10 (eksik: 9d) | 3. Faaliyetler |
| `07-ikinci-adimda-eksik.json` | Doçent, Mühendislik: 4 aylık post-doktora ve süresi dolmuş KPDS 2. adımda eksik sayılır | 105 | 2 / 10 | 2. Tarihler ve beyanlar |
| `08-yeniden-atama.json` | Yeniden atama (Madde 8), 3 yıl için 75 puan. Son atamadan önceki makale sayılmaz; ders ve atıf puanı 5'er ile sınırlanır | 115 | 1 / 1 | 4. Sonuç |
| `09-tavanlar-ve-mukerrer-kayitlar.json` | Doçent, Mimarlık-Sosyal alanı: bütün koşullar sağlanır. İki kez girilen makale, sonradan makale olan bildiri ve aynı yayından gelen atıf tek sayılır; toplantı, atıf, N-3, hakemlik ve O tavanları işler; yeni baskı kitap ve tek isimli patent | 793 | 10 / 10 | 4. Sonuç |
| `10-eski-surum-ve-gecersiz-kod.json` | Eski kural seti sürümüyle kaydedilmiş hesap ve artık olmayan bir faaliyet kodu (`A-9z`): sürüm uyarısı ve "Kural setinde artık bulunmayan 1 faaliyet var" bilgisi | 79 | 4 / 10 | 3. Faaliyetler |
| `11-profesor-sosyal-aciklamali-tam.json` | Profesör, Mimarlık-Sosyal alanı: bütün koşullar sağlanır. Kuruluş, yayın ve açıklama bilgileri dolu beyanlar; DALF C1 (denk puanı 80); biri doçentlik sonrası üç başlıca eser | 859,5 | 11 / 11 | 4. Sonuç |
| `12-eksik-ilerleme-toplu-liste.json` | Dr. Öğretim Üyesi, Mimarlık-Sosyal alanı: eksik ilerlemeyi denemek için. Doktora tarihi, Madde 7.1 yayın tarihi ve açıklaması boş, TOEFL 70 yetersiz (55), bir faaliyetin tarihi geçersiz; Sonuç adımında 10 eksik toplu listelenir | 94 | 1 / 9 | 2. Tarihler ve beyanlar |

Yabancı dil sınavları 2024-2025 tarihlidir ve 5 yıl geçerlidir; dosyalar sınav tarihinden 5 yıl sonra açılırsa dil koşulu eksik görünür.

Sağlanan koşul sayısı sonuç ekranındaki "x / y koşul sağlandı" ifadesidir. 10 dışındaki dosyalarda güncel sürüm damgası bulunur; yeni kurulumda yüklerken sürüm uyarısı çıkmaz (geçiş betiğiyle güncellenen kurulumda damga farklı olduğu için çıkar). Bu dosyalar da admin panelinde bir kural değiştirildikten sonra (sürüm damgası değişeceği için) uyarı gösterir.

## Yönetici test hesabı

Admin paneli: <https://localhost:8443/admin/>

| | Varsayılan değer (`.env.example`) |
|---|---|
| E-posta | `yonetici@ornek.com` |
| Şifre | `Akademik2027Yonetici` |

Bu değerler yalnızca `.env.example` varsayılanlarını kopyalayarak kurulumda geçerlidir. Kendi `.env` dosyanızda `ADMIN_EPOSTA` ve `ADMIN_SIFRE` değiştiyse onları kullanın. Yönetici hesabı veritabanında ilk açılışta oluşturulur; sonradan `.env` değiştirmek mevcut hesabı değiştirmez.

## Admin panelinde denenebilecek senaryolar

1. **Puan değiştirip sonucun değişmesini görme:** `01` dosyasını yükleyip sonucu not edin (667,5; 10 / 10). Admin panelinde **Puanlar** sayfasından bir türün puanını değiştirin (örneğin A-1a Q1: 60 puanı 30 yapın). Siteye dönüp `01` dosyasını yeniden yükleyin; toplam puan düşer, eşiğe yakın koşullar eksik kalır ve kural seti sürümü değiştiği için eski kayıtlarda sürüm uyarısı görünür.
2. **Tavan ve koşul eşiklerini değiştirme:** **Tavanlar** ve **Koşullar** sayfalarında değer değiştirip `09` ya da `02` dosyasıyla farkı izleyin.
3. **Yeni yönetici ekleme:** **Adminler** sayfasından yeni bir hesap ekleyin (şifre 12-200 karakter, harf ve rakam içermeli, e-postayla aynı olmamalı); çıkış yapıp yeni hesapla giriş deneyin.
4. **Şifre değiştirme:** **Hesabım** sayfasından şifrenizi değiştirin; çıkış yapıp yeni şifreyle girin.

Panelde yaptığınız değişiklikler veritabanı sıfırlanırsa kaybolur; ilk değerler `db/init/02_kural_seti.sql` dosyasından yeniden yüklenir.

## Dosya biçimi

Dosyalar sitenin **JSON indir** çıktısıyla aynı biçimdedir (`surum: 1`, `kuralSetiGuncellenme`, `aday`, `faaliyetler`). Kendi dosyanızı eklemek isterseniz önce siteden bir hesap oluşturup **JSON indir** ile alın; el ile yazarken kodlar, seçenekler ve özellik adları kural setiyle birebir uyuşmalıdır, aksi halde alan sessizce yok sayılır.
