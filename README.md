# Akademik Atama ve Yükseltme Ön Kontrol Aracı

Konya Teknik Üniversitesi'nin 1 Nisan 2027'de yürürlüğe girecek akademik atama ve yükseltme ölçütlerine göre öğretim elemanının puanını hesaplayan ve **eksik koşulları gösteren** basit bir web sitesi.

Kullanıcı kadrosunu (doktor öğretim üyesi, doçent, profesör) ve temel alanını seçer, yayınlarını, projelerini ve diğer faaliyetlerini girer. Site her koşul için şu sonucu üretir:

```js
{ gerekli: 400, mevcut: 352, saglandi: false, eksik: 48 }
```

- **Katsayılar veritabanından gelir.** Puanlar, Ek-1 çarpanları, tavanlar ve koşul eşikleri MySQL'de tutulur. Admin panelinden ya da doğrudan veritabanından değiştirildiğinde site yeni değerlerle hesaplar, kod değişmez.
- **Kullanıcı verisi tarayıcıda kalır.** Giriş yoktur; girilen değerler sunucuya gönderilmez, yalnızca tarayıcıda saklanır ve JSON olarak indirilip yüklenebilir.
- Sonuç yalnızca girilen değerlere göre hesaplanır, resmî değerlendirmenin yerini tutmaz.

## Katmanlar

| Klasör | Teknoloji | Görev |
|---|---|---|
| `paketler/hesaplama` | Saf JavaScript | Puanlama, tavanlar ve koşul kontrolü. Veritabanından ve arayüzden bağımsızdır. |
| `sunucu` | Node.js, Express, Prisma | Katsayıları MySQL'den okuyup sunar, admin panelini besler. Hesap yapmaz. |
| `istemci` | React, Vite | Faaliyet girişi, sonuç raporu ve admin paneli. Hesabı tarayıcıda yapar. |

## Geliştirme

Gereksinim: Node.js 20 veya üzeri.

```bash
npm install
npm test
```

Örnek bir doçentlik hesabını çalıştırmak için:

```bash
npm run ornek -w @akademik-puan/hesaplama
```
