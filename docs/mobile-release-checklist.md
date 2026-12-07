# Salonny mobil yayın kontrol listesi

Bu belge `apps/mobile` altındaki Expo/React Native uygulamasının Google Play ve App Store sürüm kapısıdır. Mobil uygulama web uygulamasıyla aynı Supabase projesini, RLS politikalarını ve Next.js API katmanını kullanır. Ödeme bu sürümde yoktur; randevular işletmede ödeme modeliyle çalışır.

## Kod ve güvenlik kapısı

- [x] 4 Aralık Android 0.1.0 önizleme APK'sı ARM64 ve x86_64 için test anahtarıyla imzalandı. 4 GB'lık Pixel 7 emülatöründe başlangıç, canlı Keşfet sonuçları, mor pin seçimi ve seçilen Gogo kartından işletme ayrıntısına geçiş doğrulandı. Fiziksel Android ve iPhone kabulü ile mağaza imzaları bekliyor.
- [x] 3 Aralık önizlemesi `b4598b6` Netlify'a dağıtıldı. Expo tarayıcı önizlemesinde 240 test geçti ve 2 test atlandı. Masaüstü ve telefon boyutlarını kapsayan Next.js koşusunda 51 test geçti ve 1 test atlandı. Güvenlik, tip, SQL, Next.js üretim derlemesi ve Expo paketleme adımları da geçti. [GitHub doğrulama kaydı](https://github.com/Materlayt1/salonny/actions/runs/47118815192).
- [x] 034–037 native paket defteri, çoklu-işletme kampanyaları, müşteri bakım/geçmişi ve kurulum/görseller kodu tamamlandı; 13 Ekim açık onayla canlı kuruldu, 52/52 salt-okunur kaynak/yetki/veri koruma kontrolü geçti. Yeni özel bakım görseli yükleme, ilave işletme oluşturma, fiziksel cihaz ve gerçek yazım/yarış kabulü bu kapının dışında. [Kapsam ve son doğrulama](native-advanced-completion.md).
- [x] 14 Ekim yeni kaynak: 700 birim, 427 izole SQL, temiz preview'da 184/184 mobil E2E (182 kontrollü + 2 public Gogo; skip/retry yok). 52 hedef ekran testi ayrıca geçti. Web 49 başarılı/9 platform atlaması, tip/lint/güvenlik/Next.js build ve ayrı Android/iOS Hermes + web export başarılı. İmzalı paket/mağaza veya production trafik kabulü değildir.
- [x] İleri vardiya dönemleri/şube ataması ve müşteri kupon ekranlarının kodu hazır; 031/032 canlı yetki güncellemeleri açık onayla kuruldu. 20/20 kurulum/ACL ve 14/14 fonksiyon/geçmiş kaynak denetimi geçti. Gerçek JWT/yazım/yarış kabulü ve mağaza/cihaz kapıları ayrıdır. [Vardiya](native-staff-schedules.md), [kupon](customer-coupons.md).
- [x] 11 Ekim güncel kod: 484 birim/yetki testi, 031 için 29 ve 032 için 32 izole SQL kontrolü; son temiz export'ta tam mobil 125/125 (123 kontrollü + 2 salt-okunur gerçek Gogo), retry yok. Web/mobil tip, lint, güvenlik kapısı, Next.js production build ve Android/iOS Hermes + web export geçti. Mağaza/cihaz/gerçek DB yarış kabulü değildir.

- [x] Müşteri ana sayfası, yatay vitrinler ve sayfalı/filtreli tüm işletmeler listesi native olarak hazır.
- [x] Gerçek marka logosu, pastel kategori ikonları, yatay vitrin kartları ve webdeki beşli alt menü düzeni native ekrana taşındı.
- [x] İşletme paneli dış tarayıcıdan native `/manage/[section]` ekranlarına taşındı; işletme/şube seçimi, randevu durumu, temel kayıt düzenleme, stok ve ayarlar ortak yetki kontrollü API'ye bağlandı.
- [ ] Web ile kalan ekran/özellik eşleşmesini [native-interface-parity.md](native-interface-parity.md) listesinden tamamla; tüm sayfalar henüz pixel-perfect değil.
- [x] Keşfet, işletme detayı, hizmet/çalışan/tarih/saat seçimi ve rezervasyon akışı hazır.
- [x] Native harita, açık rızayla yaklaşık konum, veritabanında sayfalama öncesi fiyat/yakınlık sıralaması ve hizmet araması eklendi; RLS korunuyor.
- [x] Gerçek hizmet/onaylı yorum vitrinleri ve ortak kaynaklı native yasal metin okuyucusu eklendi.
- [x] Çalışan hizmet yetkinlikleri, haftalık şube vardiyası ve izin/blok kayıtları native olarak yönetilir; sahiplik/rol kontrolleri, İstanbul saat dönüşümü, ileri vardiyaları koruma ve hata geri bildirimi vardır.
- [x] Native profil/mevcut adres/haftalık işletme saatleri ve temel kampanya editörü eklendi; kapsam sınırları native eşleşme listesinde kayıtlıdır. Gerçek işletme kaydı test amacıyla değiştirilmedi.
- [x] Native müşteri adına tek hizmetlik randevu ve paket/seans yönetimi eklendi. Atomik, müşteri kimliğini koruyan, tekrar kayıt defterli randevu RPC'si ve paket tenant/RLS/entitlement güvenliği 10 Ekim'de açık onayla canlı veritabanına kuruldu. Gerçek müşteriye test randevusu/paketi yazılmadı.
- [x] 10 Ekim: 159 birim testi, hedefli randevu 9/9, paket 8/8 ve kampanya 5/5 E2E; web/mobil tip, lint, Next.js 16.3.8 build ve Android/iOS Hermes export geçti. Son tam regresyon sonucu native eşleşme belgesinde tutulur; Hermes export imzalı cihaz paketi değildir.
- [x] 10 Ekim son temiz preview export'uyla tam mobil regresyon 81/81 (79 kontrollü + 2 salt-okunur Gogo görsel kabulü) geçti; retry yok. Canlı şema/ACL denetimi ve SQL-repo eşleşmesi doğrulandı.
- [x] Filtre paneli, sabit keşif araması, dört adımlı sabit özetli randevu, büyük dokunma hedefleri, alan bazlı form geri bildirimi ve tam ekran gerçek fotoğraf galerisi eklendi.
- [x] Favoriler, randevular, profil ve uygulama içi hesap silme talebi hazır.
- [x] Randevu iptal/değişiklik, tamamlanan randevuya yorum, kişisel bilgi düzenleme ve bildirimleri okuma/okundu işaretleme native ekranlara eklendi.
- [x] Mobil Supabase public yapılandırması API'den alınabiliyor; giriş/yenileme/çıkış için sınırlı ve TLS doğrulamalı ortak geçit var.
- [x] Web önizlemede çalışmayan Alert geri bildirimleri düzeltildi; kayıt/giriş, şifre gösterme, şifre yenileme ve e-posta tekrar gönderme akışları var.
- [x] İşletme listeleri sanallaştırılıyor, arama 300 ms geciktiriliyor, tarih/saatler İstanbul saat diliminde gösteriliyor; aynı rezervasyon denemesinde işlem anahtarı korunuyor.
- [x] 62 kontrollü mobil akış + 2 salt-okunur canlı public görsel senaryosu (64 toplam) ve 103 birim/yetki testi geçti. Form odağı 15/15 ve sekme kaydırması 5/5 tekrar ile doğrulandı. Gerçek Supabase kimlik servisine erişim/hatalı parola yanıtı önceki turda kontrol edildi; bu turda gerçek hesapla yazma kabulü yapılmadı.
- [x] Mobil oturumlar işletim sistemi SecureStore alanında parçalı ve kalıcı saklanıyor.
- [x] Next.js API rotaları web cookie oturumuna ek olarak doğrulanmış Bearer token kabul ediyor.
- [x] Servis rolü anahtarı mobil pakete konmuyor; tenant sınırları Supabase RLS ve API yetkilendirmesiyle korunuyor.
- [x] API isteklerinde zaman aşımı, kontrollü hata mesajı, query cache/retry ve rezervasyonda idempotency anahtarı var.
- [x] Development CORS yalnızca bilinen Expo origin'lerine açık; production web origin'leri `MOBILE_ALLOWED_ORIGINS` ile açıkça tanımlanıyor.
- [x] `expo-doctor` 21/21 kontrolü geçti; TypeScript, Android/iOS Hermes paketleri ve static web export doğrulandı.
- [ ] Fiziksel iPhone ve Android cihazda düşük ağ, çevrimdışı/geçiş, deep-link ve klavye testlerini tamamla.
- [ ] MapLibre için Expo Go yerine özel development/preview build üret; native harita, foreground izin reddi, konumu kapatma ve pin seçimini fiziksel cihazda doğrula.
- [ ] Yüksek trafik için tile sağlayıcısını/kapasitesini belirle; `EXPO_PUBLIC_MAP_TILE_URL` HTTPS public istemci adresini tanımla. Public OSM tile sunucusunu sınırsız production altyapısı sayma.
- [ ] Ayrı müşteri, işletme ve admin hesaplarıyla RLS/IDOR mobil penetrasyon testini kayda al.

## EAS ve mağaza hazırlığı

11 Ekim native rapor kapısı: 521 birim/yetki, 61 izole rapor SQL kontrolü ve temiz preview'da 145/145 mobil E2E (143 kontrollü + 2 salt-okunur Gogo) geçti. 033 açık onayla canlı kuruldu; 10/10 kurulum/kaynak/veri koruma kontrolü geçti. Bu, gerçek yetkili rapor oturumu, imzalı APK/IPA, cihaz/mağaza veya production trafik kabulü değildir. Kalan paket/CRM/kampanya/onboarding değişiklikleri için yeni test/export gerekir.

10 Ekim kod turu: bekleme listesi ve kaynak yönetimi native kodu tamamlandı; 263 birim/yetki testi ve tam mobil **104/104** E2E (102 kontrollü + 2 salt-okunur Gogo görsel, retry yok), web/mobil tip, lint, güvenlik kapısı, Next.js production build ve Android/iOS Hermes + web export geçti. 11 Ekim'de canlı 028/029 + kalan varsayılan hakları kapatan 030 onaylı kapsamda kuruldu; 267 birim testi, 8/8 izole SQL motor, 12/12 kurulum/ACL ve 11/11 fonksiyon kaynak eşleşmesi geçti. Gerçek DB yazım/JWT/RLS/yarış ve cihaz kabulü hâlâ gereklidir; 104 mobil koşu bu turda tekrar edilmedi.

- [x] 028/029 + 030 canlı kurulum, migration geçmişi/ACL/constraint denetimi ve izole SQL motor smoke'u 11 Ekim'de tamamlandı. Gerçek işletme/müşteri yazımına test kaydı eklenmedi; geçici nesneler rollback oldu.

7 Ekim: kullanıcı Expo/EAS, Apple Developer ve Play Console hesaplarının henüz hazır olmadığını belirtti; bu tur yalnız kod/test çalışmasıdır. İmzalı APK/IPA, mağaza gönderimi veya fiziksel kabul tamamlandı sayılmaz. [Cihaz kabul planı](mobile-device-acceptance.md) henüz uygulanmamış senaryoları kaydeder.

- [ ] Expo hesabında projeyi oluştur ve oluşan `extra.eas.projectId` değerini `app.json` içine ekle.
- [ ] EAS ortamına `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_SUPABASE_URL` ve `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` ekle.
- [ ] Apple Developer ve Google Play Console hesaplarında `com.salonny.app` kimliğini ayır.
- [ ] Production API, gizlilik politikası, kullanım şartları ve hesap silme URL'lerinin herkese açık HTTPS adreslerini doğrula.
- [ ] Supabase Auth Redirect URLs listesine production `/auth/reset-password` adresini ekle; doğrulama/kurtarma e-postasını gerçek posta kutusuyla kabul testinden geçir.
- [ ] Apple/Google imzalama kimliklerini EAS Credentials ile oluştur veya güvenli kasadan bağla.
- [ ] `eas build --profile preview --platform all` ile iç dağıtım paketlerini üret ve cihaz kabul testini tamamla.
- [x] Foreground konum izni yalnız kullanıcının konum düğmesinden açıklama/onay sonrası istenir; arka plan konum izinleri kapalıdır. Gelecekteki kamera/bildirim izinlerini de yalnız gerekli anda iste.
- [ ] App Store privacy nutrition label ve Play Data Safety yanıtlarını gerçek veri akışına göre doldur.
- [ ] Hesap silme talebinin kim tarafından ve nasıl sonuçlandırılacağını, silinecek verileri ve varsa saklama sürelerini kesinleştir. Bu bilgileri gizlilik politikasına ve uygulama ile webdeki silme akışlarına yansıt.
- [ ] Yaş derecelendirmesi, destek URL'si, mağaza açıklaması, ekran görüntüleri ve 1024×1024 mağaza ikonunu tamamla.
- [ ] Apple inceleme hesabı ve notlarında işletmede ödeme yapıldığını açıkça belirt; gerçek kişisel veri kullanma.
- [ ] Internal Testing ve TestFlight'ta çökmesiz oturum, giriş, rezervasyon, iptal/değişiklik ve hesap silme senaryolarını geçir.
- [ ] Son onaydan sonra `eas submit --platform android` ve `eas submit --platform ios` çalıştır.

## Türkçe mağaza metni

| Alan | Metin |
| --- | --- |
| Uygulama adı | Salonny |
| App Store alt başlığı | Güzellik ve bakım randevusu |
| Google Play kısa açıklaması | Yakınındaki kuaförleri ve salonları keşfet, sana uygun saate randevu al. |
| App Store anahtar kelimeleri | kuaför,berber,güzellik,bakım,randevu,saç,tırnak,manikür |

Salonny ile yakınındaki kuaförleri, berberleri ve güzellik salonlarını keşfet. İşletmeleri listede veya haritada görüntüle. Hizmetleri, fiyatları ve müşteri yorumlarını incele.

Hizmetini, çalışanı ve uygun saati seçerek randevunu oluştur. Randevularını tek yerden takip et, uygun olduğunda saatini değiştir veya iptal et. Beğendiğin işletmeleri favorilerine ekle ve tamamlanan randevular için yorum bırak.

Ödemeni hizmet aldığın işletmede yaparsın.

3 Aralık önizleme kontrolünde [gizlilik politikası](https://salonny-preview.netlify.app/privacy), [kullanım koşulları](https://salonny-preview.netlify.app/terms) ve [web hesap silme sayfası](https://salonny-preview.netlify.app/account-deletion) herkese açık HTTPS üzerinden açıldı. Yayından önce politika metnindeki ödeme sağlayıcısı ifadesini bu sürümün işletmede ödeme akışıyla eşleştir. Veri sorumlusunu, destek adresini ve mağaza kaydında kullanılacak alan adını yayın hesabı sahibiyle doğrula.

Alan sınırları ve gerekli bilgiler [App Store Connect](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information/) ve [Google Play Console](https://support.google.com/googleplay/android-developer/answer/9859152) kılavuzlarında yer alır.

## İzleme ve kontrollü açılış

- [ ] Mobil sürüm numarasıyla eşleşen crash/error reporting sürümünü aç; kaynak haritalarını özel olarak yükle.
- [ ] API 5xx, auth hatası, rezervasyon çakışması, p95 gecikme ve rate-limit kesintisi alarmlarını mobil sürüm etiketiyle izle.
- [ ] Android'i önce internal/closed track, iOS'u TestFlight grubunda yayınla; küçük kullanıcı grubundan sonra kademeli aç.
- [ ] Readiness ucu veya rezervasyon doğruluğu bozulursa mağaza rollout'unu durdur; backend için geri alma/ileri düzeltme runbook'unu uygula.

Mağaza hesabı, hukuki beyanlar, imzalama sertifikaları ve production HTTPS adresleri dış bağımlılıktır. Bunlar tamamlanmadan “mağazada yayınlandı” kabul edilmez; kodun yerel olarak derlenmesi tek başına yayın onayı değildir.
