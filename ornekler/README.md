# Örnek hesap dosyaları

Siteyi hızlıca denemek için hazır, kurgusal hesap dosyaları. Hiçbiri gerçek bir kişiye ait değildir; başlıklar, tarihler ve sayılar uydurmadır.

## Nasıl yüklenir

1. Siteyi açın (<https://localhost:8443>).
2. Ana sayfada **Kayıtlı hesabı yükle (JSON)** düğmesine basın ve bu klasörden bir dosya seçin.
3. Sihirbaz açılır; kadro, tarihler, beyanlar ve faaliyetler dolu gelir. **İleri** ile **Sonuç** adımına gidin.

Yüklenen hesap tarayıcının yerel kaydının (localStorage) yerine geçer; sunucuya hiçbir şey gönderilmez. Tarayıcıdaki mevcut kaydınız varsa üzerine yazılır.

## Dosyalar ve beklenen sonuçlar

Puanlar kural setinin ilk haline (`db/init/02_kural_seti.sql`) göre hesaplanmıştır; admin panelinde değer değiştirdiyseniz sonuçlar farklı çıkar (aşağıdaki senaryolara bakın). Aşağıdaki değerler `test/ornekler.test.js` testiyle doğrulanır.

| Dosya | Gösterdiği durum | Toplam puan | Sağlanan koşul |
|---|---|---|---|
| `01-docent-muhendislik-sartlari-sagliyor.json` | Doçent, Mühendislik: zengin bir faaliyet listesiyle (farklı kategorilerde makaleler, farklı yazar sayısı ve sırası, kitap, bildiri, proje, patent, atıf, tez danışmanlığı, hakemlik) tüm koşullar sağlanır | 847,1 | 10 / 10 |
| `02-docent-eksik-kosullar.json` | Aynı kadro ve alan, daha az faaliyet: Ar-Ge projesi beyanı yok, tek başlıca eser, düşük yabancı dil puanı. Sonuç ekranında eksikler görünür | 323,1 | 4 / 10 (eksik: 7, 11a, 11c, 11g, 11h, 11i) |
| `03-profesor-saglik.json` | Profesör, Mimarlık-Sosyal-Beşeri-İdari-Sağlık alanı: doçentlik sonrası başlıca eser, tez yönetimi beyanı, doçentlik sonrası çalışma yılı | 886,6 | 11 / 11 |
| `04-dr-ogretim-uyesi.json` | Dr. Öğretim Üyesi, Mühendislik: yalnızca yabancı dil puanı (62, gereken 65) eksik | 293,1 | 10 / 11 (eksik: 9h) |
| `05-tavan-ornegi.json` | Doçent, Mimarlık-Sosyal alanı: tavanlar işler. Atıflar (G) 180 yerine 130, aynı toplantıdaki 3. bildiri 0 (adet koşullarında da sayılmaz), yılda 4'ü aşan N-3 faaliyeti 0, O kategorisi 100'de kesilir. Ayrıca 1, 2, 3, 5, 12 ve 100 yazarlı makalelerle Ek-1 yazar çarpanları ve yeni baskı kitap çarpanı görülür | 611,35 | 7 / 10 (eksik: 7, 12a, 12h) |
| `06-eski-surum-ve-gecersiz-kod.json` | Eski bir kural seti sürümüyle kaydedilmiş hesap ve kural setinde artık olmayan bir faaliyet kodu (`A-9z`): "farklı bir kural seti sürümüyle oluşturulmuş" uyarısı ve "Kural setinde artık bulunmayan 1 faaliyet var" bilgisi çıkar; o faaliyet hesaba katılmaz | 49 | 3 / 10 |
| `07-bos-hesap.json` | Yalnızca kadro (Dr. Öğretim Üyesi) ve alan (Mühendislik) seçili; hiç faaliyet yok | 0 | 0 / 11 |
| `08-dr-ogretim-uyesi-yeniden-atama.json` | Yeniden atama (Madde 8): son atama tarihinden önceki makale sayılmaz, atıf puanı 12 yerine 5 ile sınırlanır; 4 yıllık süre için 100 puan gerekir | 164,25 | 1 / 1 |
| `09-beyan-tabanli-kurallar.json` | Doçent, Mühendislik: beyana dayalı kurallar. Aynı makale farklı yazımla ikinci kez girilmiş ve bir bildiri sonra makale olarak yayımlanmış (ikinciler "Hesaba katılmayan faaliyetler" altında, 0 puan); aynı esere aynı yayından gelen atıf iki kayıtta (biri sayılır) ve 3 atıflı tek yayın (1 atıf sayılır); BKCI / Scopus beyanlı C-2 bölümü 11b'de sayılır, ECM beyanlı bölüm (BKCI, Scopus) koşullarında sayılmaz; tescilli tek isimli patent başlıca eser olarak işaretli | 459,5 | 8 / 10 (eksik: 11c, 11h) |

Sağlanan koşul sayısı sonuç ekranındaki "x / y koşul sağlandı" ifadesidir. 06 dışındaki dosyalarda güncel sürüm damgası bulunur; yüklerken sürüm uyarısı çıkmaz. 06 dışındaki dosyalar da admin panelinde bir kural değiştirildikten sonra (sürüm damgası değişeceği için) uyarı gösterir.

## Yönetici test hesabı

Admin paneli: <https://localhost:8443/admin/>

| | Varsayılan değer (`.env.example`) |
|---|---|
| E-posta | `yonetici@ornek.com` |
| Şifre | `Akademik2027Yonetici` |

Bu değerler yalnızca `.env.example` varsayılanlarını kopyalayarak kurulumda geçerlidir. Kendi `.env` dosyanızda `ADMIN_EPOSTA` ve `ADMIN_SIFRE` değiştiyse onları kullanın. Yönetici hesabı veritabanında ilk açılışta oluşturulur; sonradan `.env` değiştirmek mevcut hesabı değiştirmez.

## Admin panelinde denenebilecek senaryolar

1. **Puan değiştirip sonucun değişmesini görme:** `01` dosyasını yükleyip sonucu not edin (847,1; 10 / 10). Admin panelinde **Puanlar** sayfasından bir türün puanını değiştirin (örneğin A-1a Q1: 60 puanı 30 yapın). Siteye dönüp `01` dosyasını yeniden yükleyin; toplam puan düşer, 11c gibi eşiklere yakın koşullar eksik kalabilir ve kural seti sürümü değiştiği için eski kayıtlarda sürüm uyarısı görünür.
2. **Tavan ve koşul eşiklerini değiştirme:** **Tavanlar** ve **Koşullar** sayfalarında değer değiştirip `05` ya da `02` dosyasıyla farkı izleyin.
3. **Yeni yönetici ekleme:** **Adminler** sayfasından yeni bir hesap ekleyin (şifre 12-200 karakter, harf ve rakam içermeli, e-postayla aynı olmamalı); çıkış yapıp yeni hesapla giriş deneyin.
4. **Şifre değiştirme:** **Hesabım** sayfasından şifrenizi değiştirin; çıkış yapıp yeni şifreyle girin.

Panelde yaptığınız değişiklikler veritabanı sıfırlanırsa kaybolur; ilk değerler `db/init/02_kural_seti.sql` dosyasından yeniden yüklenir.

## Dosya biçimi

Dosyalar sitenin **JSON indir** çıktısıyla aynı biçimdedir (`surum: 1`, `kuralSetiGuncellenme`, `aday`, `faaliyetler`). Kendi dosyanızı eklemek isterseniz önce siteden bir hesap oluşturup **JSON indir** ile alın; el ile yazarken kodlar, seçenekler ve özellik adları kural setiyle birebir uyuşmalıdır, aksi halde alan sessizce yok sayılır.
