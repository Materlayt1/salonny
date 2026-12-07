import Link from "next/link";
import { LegalPage } from "@/components/legal-page";
import { BRAND, PRIVACY_CONTACT } from "@/config/brand";

export default function AccountDeletionInfoPage() {
  return (
    <LegalPage title={`${BRAND.name} hesabını silme`} updated="7 Aralık 2026">
      <section>
        <h2>Hesap silme talebi gönder</h2>
        <p>
          Talebin sana ait olduğunu doğrulamak için hesabınla giriş yap.
          Açılan formdan hesabının ve hesaba bağlı kişisel verilerinin
          silinmesini talep edebilirsin.
        </p>
        <Link href="/delete-account" className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-[#5B3BE7] px-4 font-semibold text-white">
          Hesap silme formuna git
        </Link>
      </section>
      <section>
        <h2>Hangi veriler işleme alınır?</h2>
        <p>
          İnceleme hesabını ve hesaba bağlı profil, iletişim ve uygulama kayıtlarını kapsar.
          İşletme sahibiysen işletmen yayından çekilir. Mevcut randevular kendiliğinden iptal edilmez.
          Yasal saklama veya uyuşmazlık için gerekli kayıtlar ilgili amaç ve süreyle sınırlı tutulabilir.
        </p>
        {PRIVACY_CONTACT.email ? <p className="mt-3">Hesabına erişemiyorsan
          {" "}<a className="font-medium text-[#5B3BE7] underline" href={`mailto:${PRIVACY_CONTACT.email}`}>{PRIVACY_CONTACT.email}</a>
          {" "}adresinden silme talebin için yardım alabilirsin.</p> : null}
        <Link href="/privacy" className="mt-3 inline-block font-medium text-[#5B3BE7] underline">
          Gizlilik politikasını oku
        </Link>
      </section>
    </LegalPage>
  );
}
