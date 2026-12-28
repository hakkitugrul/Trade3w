# Bitcoin Trader Danışmanı – PWA v1.0

Bu sürüm, Android telefonda ana ekrana eklenebilen, sunucusuz (backend gerektirmeyen)
bir web uygulaması prototipidir. Binance'in herkese açık BTC/USDT Spot verilerini
uygulama açıldığında ve kullanıcı analiz düğmesine bastığında indirir.

## Android'de kullanma

1. Dosyaları HTTPS destekleyen statik bir web barındırma alanına yükleyin.
   PWA kurulumu için HTTPS gerekir (localhost istisnası masaüstü geliştirme içindir).
2. Android Chrome'da sitenin adresini açın.
3. Tarayıcı menüsünden "Ana ekrana ekle" veya "Uygulamayı yükle" seçeneğini kullanın.
4. Uygulama açıldığında analiz yüklenir. Yeni analiz için "Şimdi analiz et" düğmesine basın.

## Çalışma şekli

- Yalnızca BTC/USDT Spot.
- Uygulama açıldığında ilk analiz otomatik yapılır.
- Sonraki analizler manuel düğmeyle başlatılır.
- Canlı fiyat akışı uygulama açıkken WebSocket üzerinden güncellenir.
- Mum verileri kullanıcı analiz istediğinde yenilenir.
- Uygulama kabuğu Service Worker ile önbelleğe alınır.
- Piyasa verisi ve analiz için internet bağlantısı gerekir.
- Gerçek emir gönderimi, Binance hesap bağlantısı ve API anahtarı yoktur.

## Mevcut sınırlar

Bu ilk PWA prototipi önceki v0.9 teknik puanlama ve ATR taslak planını temel alır.
Henüz gelişmiş formasyon tanıma, yapay zekâ sohbeti, sanal işlem günlüğü,
geriye dönük test ve yerel analiz geçmişi tamamlanmamıştır. Strateji geçmiş veride
doğrulanmamıştır; sinyaller yatırım tavsiyesi veya kârlılık garantisi değildir.

## v1.1
Karar günlüğü, performans takibi ve JSON/CSV dışa aktarma eklendi (IndexedDB).
