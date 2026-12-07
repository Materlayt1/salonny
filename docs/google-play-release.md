# Salonny Google Play yayın dosyası

Sürüm 0.1.9 · Android uygulama kimliği `com.salonny.app` · 7 Aralık 2026

## Mağaza kaydı

**Ad** Salonny

**Kısa açıklama** Kuaför, berber ve güzellik salonu bul, sana uygun saate randevu al.

**Tam açıklama**

Yakınındaki kuaförleri, berberleri ve güzellik salonlarını Salonny’de keşfet. İşletmeleri listede veya haritada karşılaştır. Hizmetleri, fiyatları ve müşteri değerlendirmelerini inceleyerek uygun saate randevu al.

Randevularını yönet, favori işletmelerini kaydet ve tamamlanan ziyaretlerin ardından deneyimini paylaş. Telefon bildirimlerini açarak randevu onayları, değişiklikler, hatırlatmalar ve bekleme listesi teklifleri hakkında bilgi alabilirsin.

İşletmeni Salonny’ye eklediğinde randevularını, ekibini ve hizmetlerini yönetebilir, müşterilerin değerlendirmelerine yanıt verebilirsin. Ödeme, hizmeti aldığın işletmede yapılır.

| Alan | Önizleme |
| --- | --- |
| Gizlilik politikası | [Salonny gizlilik politikası](https://salonny-preview.netlify.app/privacy) |
| KVKK metni | [Salonny aydınlatma metni](https://salonny-preview.netlify.app/kvkk) |
| Hesap silme bağlantısı | [Salonny hesap silme](https://salonny-preview.netlify.app/account-deletion) |
| Kullanım koşulları | [Salonny kullanım koşulları](https://salonny-preview.netlify.app/terms) |
| Önerilen kategori | Güzellik |

Yayın alan adında bu sayfaları anonim HTTPS erişimiyle doğrula. Destek e-postasını, yayıncı adını ve mağaza varlıklarını Play Console kaydıyla eşleştir. İkon 512 × 512, özellik görseli 1024 × 500 ve telefon ekran görüntüleri son sürümden hazırlanır. İnceleme erişimi için kontrollü bir müşteri hesabı ile örnek verili bir işletme hesabı tanımla. Erişim bilgilerini Console’a gir. [Google Play mağaza varlıkları](https://support.google.com/googleplay/android-developer/answer/9866151)

## Data Safety çalışma tablosu

Yanıtları üretim AAB’si, seçilen SDK yapılandırması ve üretim tedarikçileriyle eşleştir. Google Play’in toplama ve paylaşma tanımları, hizmet sağlayıcıları ve kullanıcının başlattığı aktarım için özel hükümler içerir. [Google Play Data Safety](https://support.google.com/googleplay/android-developer/answer/10787469)

| Veri | Ürün kullanımı ve seçim |
| --- | --- |
| Ad, e-posta, kullanıcı kimliği, telefon | Hesap ve randevu. Ad, e-posta ve kimlik hesap için kullanılır. Telefon, ilgili randevu ve bekleme listesi akışında talep edilebilir. Randevu için gereken kısım ilgili işletmenin yetkili ekibine görünür. |
| Yaklaşık konum | Kullanıcı izin verirse, uygulama açıkken yakınlık araması. Keşif API’sine yuvarlanmış koordinat gider. Harita ve adres arama sağlayıcılarının aldığı istek ve saklama davranışını doğrula. Kullanıcı şehir seçerek konumsuz devam edebilir. |
| Fotoğraflar ve içerik | İşletme fotoğrafı ekleme, yorum, not ve işletme yanıtları kullanıcı tarafından sağlanır. Kullanıcı seçtiği fotoğrafı sistem seçicisi aracılığıyla yükler. Yayınlanan işletme içeriği ve onaylanan yorumlar herkese açık olabilir. |
| Randevu, favori ve diğer etkileşimler | Yönetim ekranları, rezervasyon geçmişi ve bekleme listesi için hesapla bağlantılı kayıt tutulur. |
| Ödeme ve işlem geçmişi | Uygulama kart verisi almaz. Randevu tutarı ve işletmenin kaydettiği ödeme durumu bulunabilir. Son sürümdeki kayıtları Play’in satın alma geçmişi tanımıyla karşılaştır. |
| Cihaz tanımlayıcıları | İsteğe bağlı telefon bildirimlerinde kurulum kimliği ve Expo bildirim anahtarı. Android’de Expo ve Firebase, iOS’ta Expo ve Apple teslim zincirine dahildir. Paket içindeki Firebase bileşenlerini SDK beyanlarıyla karşılaştır. |
| Teknik veriler | Oturum bütünlüğü, istek sınırları ve hata inceleme için sunucu kayıtları. Kullanılan tanılama araçlarını, IP kayıt sürelerini ve üretim bayraklarını doğrula. |

Kullanıcı tarafından üretilen yorum ve işletme fotoğraflarının moderasyonunu, uygulama içinden içerik bildirimini ve gerekiyorsa engelleme akışını gerçek sürümde incele. Hedef kitle, içerik derecelendirmesi, reklamlar ve uygulama erişimi beyanlarını Console’da yayındaki davranışa göre doldur. [Kullanıcı içeriği politikası](https://support.google.com/googleplay/android-developer/answer/9876937)

## KVKK ve silme işlemleri

- Üretimde `NEXT_PUBLIC_BRAND_LEGAL_NAME`, `NEXT_PUBLIC_PRIVACY_CONTACT_EMAIL` ve `NEXT_PUBLIC_PRIVACY_CONTACT_ADDRESS` alanlarına doğrulanmış veri sorumlusu ve çalışan başvuru kanalları girilir. Önizleme gerçek unvanı tahmin etmez.
- Netlify, Supabase, harita/adres sağlayıcıları ve kullanılıyorsa Expo/Firebase için alıcı, ülke, veri türü, işleme sebebi ve saklama sürelerini kaydet. Yurt dışı aktarım mekanizmasının ve başvuru yönteminin fiilen uygulanmasını doğrula. [KVKK Aydınlatma Tebliği](https://www.kvkk.gov.tr/Icerik/4132/aydinlatma-yukumlulugunun-yerine-getirilmesinde-uyulacak-usul-ve-esaslar-hakkinda-teblig), [Yurt Dışına Aktarım Rehberi](https://www.kvkk.gov.tr/Icerik/8143/Kisisel-Verilerin-Yurt-Disina-Aktarilmasi-Rehberi)
- Silme talebi uygulama profilinden ve dış web bağlantısından başlatılır. Talep numarası ve durum iki yüzeyde görünür. Talep sahibi olunan işletmeyi yayından çeker ve 043 kuruluysa telefon bildirim kaydını kaldırır. 044 kurulduğunda yetkili platform ekibi `/admin/account-deletion` sayfasında açık dosyaları inceler ve tamamlananları takip eder.
- Yetkili ekip Önce **İncelemeye al** işlemini yapar ve talep numarasını iç işlem kaydına bağlar. Dosyayı doğrularken profil, Auth, adres, ödeme yöntemi, fotoğraf, yorum, destek, müşteri/işletme, randevu, muhasebe, cihaz anahtarı, depolama ve hizmet sağlayıcı kayıtlarını inceler. İlgili işletme ve randevu sahipliğini, aktif randevuları ve hukuki saklama ihtiyaçlarını değerlendirir. Dosyada kalacak verinin gerekçesini ve süresini kaydeder, imha edilecek verileri uygular ve sonucu doğrulanmış kanaldan bildirir. Auth kullanıcısının kaldırılması için Supabase Auth yönetim arayüzü veya Admin API kullanılır. Supabase Storage sahipliği ve veritabanı ilişkileri önce incelenir. [Google Play hesap ve veri silme](https://support.google.com/googleplay/android-developer/answer/13327111), [Supabase kullanıcı silme](https://supabase.com/docs/guides/auth/managing-user-data#deleting-users)
- Admin ekranı silme komutu çalıştırmaz. Auth ve uygulama profili kaldırıldıktan sonra, ilişkili verilerin incelendiği ve yanıtın gönderildiği onayıyla iç işlem kaydının UUID numarası doğrulanır. Dosya hesabın kimliğini temizleyerek kapatılır. İmha işlem kayıtları ve varsa saklanan kişisel veriler için geçerli süreyi ve erişim kurallarını üretim veri sorumlusu belirler. Sentetik müşteri ve işletme hesabıyla başvurudan tamamlanmaya kadar denetle. [KVKK imha yönetmeliği](https://www.kvkk.gov.tr/Icerik/5441/KISISEL-VERILERIN-SILINMESI-YOK-EDILMESI-VEYA-ANONIM-HALE-GETIRILMESI-HAKKINDA-YONETMELIK)

## Bildirimleri açma ve test

1. Hedef Supabase projesinde `202612070043_mobile_push.sql` ve `202612070044_account_deletion_cases.sql` migration’larını sırasıyla uygula. `supabase/tests/play_release_deployment_verify.sql` ile kurulum ve erişim kapsamını doğrula. Mevcut bildirim geçmişi toplu olarak gönderilmez.
2. EAS projesinde `SALONNY_EAS_PROJECT_ID` ve `SALONNY_GOOGLE_SERVICES_FILE` alanlarını bağla. Firebase Android uygulaması `com.salonny.app` olmalı. FCM v1 hizmet hesabı anahtarını yalnız EAS Credentials’a yükle. `google-services.json` ile hizmet hesabının gizli anahtarı farklı dosyalardır. iOS için APNs kimlik bilgilerini bağla. [Expo FCM v1](https://docs.expo.dev/push-notifications/fcm-credentials/)
3. Yayımlanmış Netlify sitesinin Functions ortamında `SUPABASE_SERVICE_ROLE_KEY` ve gerekirse Expo Push Security için `EXPO_PUSH_ACCESS_TOKEN` yapılandır. `MOBILE_PUSH_ENABLED=1` cihaz kaydı ve dakikalık işlemciyi etkinleştirir. Netlify branch deploy ve Deploy Preview zamanlayıcıları kendiliğinden çalıştırmaz. [Netlify Scheduled Functions](https://docs.netlify.com/build/functions/scheduled-functions/)
4. Test hesaplarında iki fiziksel cihazla Android bildirim izinleri, randevu talebi/onay/değişiklik/iptal, iki tarafa hatırlatma, bekleme listesi teklifi ve kabulü, değerlendirme, işletme yayını, ön plan/arka plan/kapalı durum, bildirime dokunma ve ayarı kapatma akışlarını doğrula. Oturum değişince eski hesabın yeni bildirimi görünmemeli. Expo gönderim kaydı veya FCM alındısı, cihazda görüntülenme testinin yerini tutmaz. [Expo teslimat alındıları](https://docs.expo.dev/push-notifications/sending-notifications/)

## İmzalı Android paketi ve Play Console

- `production` EAS profili üretim API ve Supabase adreslerini bekler. Play upload key ile imzalanan Android App Bundle’ı `eas build --profile production --platform android` ile oluştur. Play App Signing kurulumunu geliştirici hesabında tamamla.
- Üretim AAB’sinde hedef SDK 36 veya üzerini ve 16 KB sayfa uyumunu kontrol et. Gerçek manifestten `POST_NOTIFICATIONS`, ön plan konumu, geniş fotoğraf erişimi ve arka plan konumu beyanlarını doğrula. [Hedef API koşulu](https://developer.android.com/google/play/requirements/target-sdk), [16 KB sayfa desteği](https://developer.android.com/guide/practices/page-sizes), [Fotoğraf ve video izinleri](https://support.google.com/googleplay/android-developer/answer/14115180)
- İlk paketi Play Console Internal Testing’e yükle. Yeni kişisel hesaplarda kural uygulanıyorsa kapalı testte en az 12 kişi 14 gün kesintisiz katılmış olmalı. Console’un üretim erişim kararı, ön lansman raporu ve yayın durumu ayrıca kontrol edilir. [Play kişisel hesap test gereksinimleri](https://support.google.com/googleplay/android-developer/answer/14151465)
