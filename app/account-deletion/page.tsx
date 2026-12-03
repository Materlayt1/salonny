import Link from "next/link";
import { LegalPage } from "@/components/legal-page";
import { BRAND } from "@/config/brand";

export default function AccountDeletionInfoPage() {
  return (
    <LegalPage title={`${BRAND.name} hesabını silme`} updated="3 Aralık 2026">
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
        <h2>Talep gönderince ne olur?</h2>
        <p>
          Talep incelemeye alınır. Sahibi olduğun işletmeler yayından çekilir.
          Mevcut randevular otomatik olarak iptal edilmez.
        </p>
        <Link href="/privacy" className="mt-3 inline-block font-medium text-[#5B3BE7] underline">
          Gizlilik politikasını oku
        </Link>
      </section>
    </LegalPage>
  );
}
