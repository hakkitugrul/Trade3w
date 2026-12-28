# Bitcoin Trader Danışmanı – Android v1.0

PWA v1.0'ın Android WebView uygulaması. Arayüz ve analiz motoru APK içindedir
(`app/src/main/assets/www/index.html`) ve telefonda çalışır.

## GitHub ile APK alma
1. ZIP'i bilgisayarda açın.
2. GitHub'da yeni bir **Private** depo oluşturun.
3. Açılan klasörün **içindekileri** depo köküne yükleyin (ZIP dosyasının kendisini değil).
   `.github` klasörü gizlidir; yüklendiğinden emin olun. GitHub Desktop veya
   `git init && git add . && git commit -m ilk && git branch -M main && git remote add origin <depo-adresi> && git push -u origin main`
   komutları en güvenli yoldur.
4. `.github` yüklenmediyse: Add file → Create new file → `.github/workflows/build-apk.yml`
   yazın ve dosyanın içeriğini yapıştırın.
5. **Actions** → **APK Derle** → (gerekirse **Run workflow**).
6. Yeşil tik sonrası çalıştırmayı açın, **Artifacts** bölümünden
   `BitcoinTraderDanismani-APK` dosyasını indirip ZIP'ten `app-debug.apk`'yı çıkarın.
7. APK'yı telefona aktarın, açın ve "bilinmeyen uygulama yükleme" iznini verin.

## Android Studio
Klasörü **Open** ile açın (JDK 17+, Android SDK 35), Gradle eşitlemesini bekleyin,
**Build → Build APK(s)** seçin. Çıktı: `app/build/outputs/apk/debug/`.

## Davranış
- Açılışta bir analiz yapılır (PWA'daki gibi); sonrakiler düğmeyle başlatılır.
- Her başarılı analiz telefonda saklanır (en fazla 200). Grafik aralığı da hatırlanır.
- İnternet yalnızca Binance herkese açık BTC/USDT Spot verisi için kullanılır
  (api.binance.com ve stream.binance.com).
- API anahtarı, hesap bağlantısı, emir gönderimi ve vadeli işlem yoktur.
- Android 8.0+ gerekir; "Android System WebView" güncel olmalıdır.

## İmzalama
`app/keystore/debug.keystore` herkesçe bilinen parolalı bir **test** anahtarıdır.
Kişisel kurulum içindir; Play Store veya dağıtım için kendi anahtarınızı kullanın.
Uygulamayı kaldırmak veya verilerini temizlemek geçmişi siler.

## Sınırlar
Strateji geçmiş veride test edilmemiştir; sinyaller yatırım tavsiyesi değildir.

## v1.1 – Karar Günlüğü
- Karar mevcut motordan gelir: AL, SAT (spotu azalt, açığa satış yok), BEKLE.
- Olasılıklar: son 1000 mumda aynı yön sınıfındaki durumların sonraki mum sıklığı. DENEYSELDİR.
- Sonuçlar uygulama açıkken alınır (süre dolduğu andaki 1 dakikalık mumun açılışı).
- Kayıtlar yalnızca eklenir; uygulama değiştirmez (kriptografik koruma değildir).
- Geri yükleme JSON ile yapılır; CSV yalnızca dışa aktarılır.
- PWA sürümü `pwa/` klasöründedir.

## v1.2 – Kalibrasyon
- Ortak modüller `shared/`; `pwa/` içindeki kopyalar aynı olmalıdır (CI kontrol eder).
- Her süre ayrı: en az 100 çakışmayan sonuç; ilk %70 eğitim, son %30 doğrulama.
- Yöntem: ham olasılık ile geçmiş sınıf sıklığının ağırlıklı karışımı (λ).
- Doğrulama Brier'i en az 0,005 iyileşmezse reddedilir. Canlıda 30 bağımsız sonuçta hamdan kötüyse geri alınır.
- Her 20 yeni bağımsız sonuçta yeniden denenir. Karar (AL/SAT/BEKLE) değişmez.
