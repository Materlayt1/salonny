import { BRAND, PRIVACY_CONTACT } from "@/config/brand";

export type LegalDocument = { title: string; updated: string; sections: { title: string; paragraphs?: string[]; bullets?: string[] }[] };

const updated = "7 Aralık 2026";
const contact = [
  PRIVACY_CONTACT.controller && `Veri sorumlusu ${PRIVACY_CONTACT.controller}.`,
  PRIVACY_CONTACT.address && `Yazılı başvuru adresi ${PRIVACY_CONTACT.address}.`,
  PRIVACY_CONTACT.email && `Başvuru iletişim adresi ${PRIVACY_CONTACT.email}.`,
].filter((line): line is string => Boolean(line));
if (!PRIVACY_CONTACT.controller || !(PRIVACY_CONTACT.address || PRIVACY_CONTACT.email)) {
  contact.push("Bu önizlemenin veri sorumlusu ve KVKK başvuru bilgileri yayın öncesi doğrulanmayı bekliyor.");
}

const retention = [
  "Hesap silme talebini uygulamada Profil bölümünden veya webde /account-deletion sayfasından başlatabilirsin. Talep doğrulanıp incelenir. İşletme sahibiysen profilin yayından çekilir. Mevcut randevular kendiliğinden iptal edilmez.",
  "Hesap ve bağlantılı kişisel veriler, işleme amacı veya hukuki saklama yükümlülüğü sona erdikçe silinir, yok edilir veya anonimleştirilir. Yasal saklama ya da uyuşmazlık için tutulması gereken kayıtlar ilgili amaçla sınırlandırılır.",
  "Telefon bildirimlerini Bildirimler bölümünden veya işletim sistemi ayarlarından kapatabilirsin. Kullanılmayan bildirim kayıt anahtarı yaklaşık 30 gün sonra temizlenir. Gönderim kuyruğu, teslimat takibi için en fazla yaklaşık bir gün tutulur. Bu süreler uygulama içindeki bildirim geçmişinden ayrıdır.",
];

export const LEGAL_DOCUMENTS: Record<"privacy" | "kvkk" | "terms", LegalDocument> = {
  privacy: { title: "Gizlilik Politikası", updated, sections: [
    { title: "Salonny ve iletişim", paragraphs: [`Bu politika ${BRAND.name} web sitesi ve mobil uygulamasında geçerlidir.`, ...contact] },
    { title: "İşlenen bilgiler", bullets: [
      "Hesap ve iletişim bilgileri. Ad soyad, e-posta, hesap kimliği, eklediğin telefon ve profil bilgileri. Giriş ve hesap kurtarma için oturum verileri ve doğrulama bilgileri işlenir.",
      "Randevu ve platform etkileşimleri. Seçilen işletme, hizmet, çalışan, saat, randevu durumu, varsa notlar, bekleme listesi, favoriler, yorumlar ve işletme yanıtları.",
      "İşletme bilgileri. Yayına sunduğun profil, işletme iletişim bilgileri, adres, şube, hizmetler ve seçip yüklediğin fotoğraflar. Yayınlanan işletme bilgileri ve onaylanan değerlendirmeler sitede ve uygulamada görülebilir.",
      "Konum. Yakındaki yerleri göstermek için izin verdiğinde uygulama açıkken konum alınır. Arama ve yakınlık sıralamasında yuvarlanmış konum kullanılır. Arka planda konum takibi yapılmaz. İşletmenin yayınladığı şube konumu profilinin parçasıdır.",
      "Teknik veriler. Hizmeti sunmak ve güvenliğini korumak için IP adresi, oturum, istek ve hata bilgileri işlenebilir. Telefon bildirimini açarsan cihaz kurulum kimliği, platform ve bildirim anahtarı kullanılır.",
    ] },
    { title: "Nasıl kullanılır ve kimler alır?", paragraphs: [
      "Bilgiler hesabı yönetmek, randevuları gerçekleştirmek, işletmeleri keşfetmek, destek sağlamak ve kötüye kullanımı önlemek için kullanılır. Randevunun yönetimi için ilgili işletmenin yetkili ekibi gerekli randevu ve iletişim bilgilerini görebilir.",
      "Barındırma, kimlik doğrulama, veri saklama, harita, adres arama ve bildirim hizmetleri için ilgili sağlayıcılar hizmetin gerektirdiği bilgileri alabilir. Telefon bildiriminin tesliminde Expo ile Android’de Google Firebase, iOS’ta Apple bildirim servisi kullanılır. Kilit ekranı mesajında müşteri adı, işletme adı ve randevu ayrıntısı yer almaz.",
      "Bu mobil sürümde ödemeni işletmede yaparsın. Uygulama kart numarası ya da güvenlik kodu istemez. Randevu tutarı ve işletmenin kaydettiği ödeme durumu, randevu ve işletme işlemleri için kullanılabilir.",
    ] },
    { title: "Saklama, silme ve tercihler", paragraphs: retention },
    { title: "Verilerine ilişkin istekler", paragraphs: [
      "Profilinden düzenleyebildiğin bilgileri güncelleyebilirsin. Erişim, düzeltme, silme ve diğer başvuru haklarını KVKK Aydınlatma Metni’nde inceleyebilirsin.",
      ...contact,
    ] },
  ] },
  kvkk: { title: "KVKK Aydınlatma Metni", updated, sections: [
    { title: "Veri sorumlusu", paragraphs: contact },
    { title: "Toplama yöntemi, amaç ve işleme şartı", paragraphs: [
      "Veriler kayıt ve profil formları, randevu ve bekleme listesi işlemleri, işletme paneli, seçilen fotoğraf ve yorum yüklemeleri, izinli cihaz özellikleri ve hizmetin elektronik kayıtları aracılığıyla doğrudan veya otomatik olarak toplanır.",
    ], bullets: [
      "Hesap, iletişim, randevu, bekleme listesi, işletme profili ve kullanıcı tarafından istenen hizmetlerin yönetimi, sözleşmenin kurulması veya ifasıyla doğrudan ilgili ve gerekli olduğu ölçüde Kanun’un 5/2-c maddesine dayanır.",
      "Güvenlik, kötüye kullanımın önlenmesi ve hata incelemesi, temel hak ve özgürlüklere zarar vermemek kaydıyla meşru menfaat kapsamında 5/2-f maddesine dayanabilir. Yasal saklama ve resmi taleplere yanıt, geçerli olduğu ölçüde 5/2-a ve 5/2-ç, hakların tesisi veya korunması 5/2-e kapsamındadır.",
      "Yakındaki yerler için cihaz konumu ve cihazına bildirim gönderilmesi isteğe bağlıdır. İlgili işlem için izin tercihini uygulamadan veya telefon ayarlarından değiştirebilirsin. Açık rızanın gerektiği işlemlerde ayrı onay alınır.",
    ] },
    { title: "Alıcılar ve aktarım amaçları", paragraphs: [
      "Randevu için gerekli veriler ilgili işletme ve yetkili ekibiyle paylaşılır. Barındırma, kimlik doğrulama, veri saklama, harita ve bildirim sağlayıcıları görevleri için gerekli verileri alabilir. Yasal zorunluluk halinde yetkili kurum ve mercilere bilgi verilebilir.",
      "Yurt dışı altyapının kullanıldığı aktarımlarda aktarımın amacı, ülke ve alıcıları ile KVKK’nın 9. maddesine uygun aktarım mekanizması kullanılan üretim hizmetlerine göre belirlenir.",
    ] },
    { title: "Kanun’un 11. maddesindeki hakların", bullets: [
      "Verilerinin işlenip işlenmediğini öğrenebilir, işlenmişse bilgi isteyebilir, işleme amacını ve buna uygun kullanılıp kullanılmadığını, yurt içinde ve yurt dışında aktarıldığı üçüncü kişileri öğrenebilirsin.",
      "Eksik veya yanlış verilerin düzeltilmesini, yasal koşulları oluştuğunda silinmesini veya yok edilmesini ve bu işlemlerin verilerin aktarıldığı üçüncü kişilere bildirilmesini isteyebilirsin.",
      "Münhasıran otomatik sistemlerle aleyhine sonuç doğmasına itiraz edebilir ve hukuka aykırı işleme nedeniyle zarara uğradığında giderim talep edebilirsin.",
    ] },
    { title: "Başvuru yöntemi", paragraphs: [
      "Talebini yazılı olarak veya geçerli elektronik başvuru yollarıyla iletebilirsin. Talebinin güvenli biçimde değerlendirilmesi için kimliğini doğrulamak üzere gerekli bilgiler istenebilir. Kanun kapsamındaki başvurular en kısa sürede ve en geç 30 gün içinde sonuçlandırılır.",
      ...contact,
    ] },
  ] },
  terms: { title: "Kullanım Koşulları", updated, sections: [
    { title: "Platformun rolü", paragraphs: [`${BRAND.name}, müşteriler ile bağımsız hizmet işletmelerini buluşturan rezervasyon ve yönetim platformudur. Randevuya konu hizmeti ilgili işletme sunar.`] },
    { title: "Randevu, değişiklik ve iptal", paragraphs: ["Randevu saatini, hizmeti ve işletmenin geçerli değişiklik veya iptal koşullarını onaylamadan önce incele. Ödemeni hizmet aldığın işletmede yaparsın."] },
    { title: "Hesap ve içerik", paragraphs: ["Hesap bilgilerini güncel tut ve giriş bilgilerini koru. Yayına sunduğun işletme fotoğrafları ve yorumlarda paylaşma yetkin bulunan içerikleri kullan. Hesap silme talebini Profil bölümünden veya /account-deletion sayfasından başlatabilirsin."] },
  ] },
};
