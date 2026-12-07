"use client";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  CalendarCheck2,
  CircleDollarSign,
  Clock3,
  LocateFixed,
  MapPinned,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Store,
  Zap,
} from "lucide-react";
import { BusinessCard } from "@/components/business-card";
import { CategoryGrid } from "@/components/category-grid";
import { Footer } from "@/components/footer";
import { HomeBusinessFeed } from "@/components/home-business-feed";
import { HomeMapPreview } from "@/components/home-map-preview";
import { HomeLocationCard } from "@/components/home-location-card";
import { MobileHomeHeader } from "@/components/mobile-home-header";
import { MobileNav } from "@/components/mobile-nav";
import { SectionHeading } from "@/components/section-heading";
import { SiteHeader } from "@/components/site-header";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { BRAND } from "@/config/brand";
import { BrowseAreaSelector } from "@/components/browse-area-selector";
import { useAreaBusinesses } from "@/components/use-area-businesses";
import { canonicalBusinessPath, seoSlug } from "@/lib/seo";
import type { Business, Category } from "@/lib/types";

type PopularItem = {
  name: string;
  href: string;
  detail: string;
  price?: number;
};

function popularItems(
  businesses: Business[],
  categories: Category[],
): PopularItem[] {
  const services = new Map<
    string,
    { name: string; businesses: Set<string>; minimumPrice: number }
  >();
  for (const business of businesses) {
    for (const service of business.services) {
      const key = service.name.trim().toLocaleLowerCase("tr-TR");
      const current = services.get(key) ?? {
        name: service.name,
        businesses: new Set<string>(),
        minimumPrice: service.price,
      };
      current.businesses.add(business.id);
      current.minimumPrice = Math.min(current.minimumPrice, service.price);
      services.set(key, current);
    }
  }
  const items: PopularItem[] = [...services.values()]
    .sort(
      (a, b) =>
        b.businesses.size - a.businesses.size ||
        a.minimumPrice - b.minimumPrice,
    )
    .slice(0, 6)
    .map((item) => ({
      name: item.name,
      href: `/kesfet?q=${encodeURIComponent(item.name)}`,
      detail: `${item.businesses.size} işletmede`,
      price: item.minimumPrice,
    }));
  const usedNames = new Set(
    items.map((item) => item.name.toLocaleLowerCase("tr-TR")),
  );
  for (const category of categories) {
    if (items.length >= 6) break;
    if (usedNames.has(category.name.toLocaleLowerCase("tr-TR"))) continue;
    items.push({
      name: category.name,
      href: `/kesfet?category=${category.id}`,
      detail: "Kategorideki işletmeleri gör",
    });
  }
  return items;
}

function BusinessRail({ businesses }: { businesses: Business[] }) {
  return (
    <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-4 pr-4 hide-scrollbar">
      {businesses.map((business, index) => (
        <BusinessCard
          key={business.id}
          business={business}
          horizontal
          homeRail
          priority={index === 0}
        />
      ))}
    </div>
  );
}

export default function HomePageClient({ initialBusinesses, categories, initialUnavailable = false }: { initialBusinesses: Business[]; categories: Category[]; initialUnavailable?: boolean }) {
  const { businesses, label, loading, error, key: areaKey } = useAreaBusinesses(initialBusinesses, initialUnavailable);
  const categoryIds = new Map(categories.map((category) => [seoSlug(category.name), category.id]));
  const startingPrices = new Map<string, number>();
  for (const business of businesses) {
    const categoryId = categoryIds.get(seoSlug(business.category));
    if (!categoryId) continue;
    for (const { price } of business.services) {
      if (!Number.isFinite(price) || price < 0) continue;
      startingPrices.set(categoryId, Math.min(price, startingPrices.get(categoryId) ?? price));
    }
  }
  const popular = [...businesses]
    .sort(
      (a, b) =>
        b.rating - a.rating ||
        b.reviews - a.reviews,
    )
    .slice(0, 8);
  const sponsored = businesses
    .filter((business) => business.sponsored)
    .slice(0, 8);
  const newest = [...businesses]
    .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""))
    .slice(0, 8);
  const rated = [...businesses]
    .filter((business) => business.reviews > 0)
    .sort((a, b) => b.rating - a.rating || b.reviews - a.reviews)
    .slice(0, 8);
  const topics = popularItems(businesses, categories);
  const cityCount = new Set(
    businesses.map((business) => business.city).filter(Boolean),
  ).size;
  const openCount = businesses.filter((business) => business.open).length;
  const reviews = businesses
    .flatMap((business) =>
      (business.reviewItems ?? []).map((review) => ({
        ...review,
        businessName: business.name,
        businessHref: canonicalBusinessPath(business),
      })),
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 3);
  const topicStyles = [
    "bg-[#F0ECFF] text-[#5B3BE7]",
    "bg-[#FFE8F1] text-[#D63B7C]",
    "bg-[#E5F7F1] text-[#14866D]",
    "bg-[#FFF0E5] text-[#C56820]",
    "bg-[#E9EEFF] text-[#4565C9]",
    "bg-[#F2E9FF] text-[#8347CC]",
  ];

  return (
    <>
      <div className="bg-white md:hidden">
        <MobileHomeHeader />
      </div>
      <div className="hidden md:block">
        <SiteHeader />
      </div>

      <main className="overflow-hidden bg-white">
        <section className="relative border-b border-[#EEEAF8] bg-[linear-gradient(180deg,#FFFFFF_0%,#FBFAFF_100%)] pb-8 pt-3 md:pb-12 md:pt-10">
          <div className="container-shell grid items-center gap-8 lg:min-h-[430px] lg:grid-cols-[.96fr_1.04fr]">
            <div className="max-w-[610px]">
              <Badge className="hidden bg-[#F0ECFF] text-[#5B3BE7] md:inline-flex">
                <Sparkles className="mr-1 h-3.5 w-3.5" /> Yakınındaki iyi hizmet
                burada
              </Badge>
              <h1 className="text-[26px] font-bold leading-[1.08] tracking-[-.035em] md:mt-5 md:text-[48px] md:leading-[1.02] xl:text-[58px]">
                <span className="md:hidden">Bugün neye ihtiyacın var?</span>
                <span className="hidden md:inline">
                  Hizmetin
                  <br />
                  <span className="text-[#6C4BF4]">Yeni Adresi</span>
                </span>
              </h1>
              <p className="mt-3 max-w-[470px] text-[13px] leading-6 text-[#666672] md:mt-5 md:text-[15px]">
                Kuaför, berber, güzellik, veteriner ve daha fazlasını keşfet;
                sana uygun randevuyu kolayca oluştur.
              </p>
              <form
                action="/kesfet"
                className="mt-5 flex h-13 items-center rounded-xl border border-[#DFDFE7] bg-white p-1.5 shadow-[0_9px_30px_rgba(44,35,83,.08)] md:mt-7 md:h-14"
              >
                <label className="flex min-w-0 flex-1 items-center gap-2.5 px-2.5 text-sm text-[#686872] md:gap-3 md:px-3">
                  <Search className="h-4.5 w-4.5 shrink-0 md:h-5 md:w-5" />
                  <input
                    name="q"
                    className="min-w-0 flex-1 bg-transparent text-xs text-[#27272A] outline-none placeholder:text-[#9A9AA3] md:text-sm"
                    placeholder="Hizmet, işletme veya kategori ara..."
                  />
                </label>
                <button className="h-10 rounded-lg bg-[#6C4BF4] px-5 text-xs font-semibold text-white transition hover:bg-[#5635E6] md:h-11 md:px-7 md:text-sm">
                  Ara
                </button>
              </form>
              <div className="mt-3.5 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
                <Link
                  href="/kesfet?nearby=1"
                  className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#E5E1F2] bg-white px-3 text-[11px] font-semibold text-[#4D3C91]"
                >
                  <LocateFixed className="h-3.5 w-3.5 text-[#6C4BF4]" />{" "}
                  Yakınımdakiler
                </Link>
                <Link
                  href="/kesfet?open=1"
                  className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#E5E1F2] bg-white px-3 text-[11px] font-semibold text-[#4D3C91]"
                >
                  <Clock3 className="h-3.5 w-3.5 text-[#6C4BF4]" /> Şu an açık
                </Link>
                <Link
                  href="/kesfet?sort=rating"
                  className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#E5E1F2] bg-white px-3 text-[11px] font-semibold text-[#4D3C91]"
                >
                  <Star className="h-3.5 w-3.5 text-[#6C4BF4]" /> En yüksek puan
                </Link>
                <Link
                  href="/kesfet?sort=price"
                  className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#E5E1F2] bg-white px-3 text-[11px] font-semibold text-[#4D3C91]"
                >
                  <CircleDollarSign className="h-3.5 w-3.5 text-[#6C4BF4]" />{" "}
                  Uygun fiyat
                </Link>
              </div>
            </div>

            <div data-testid="home-hero-artwork" className="relative hidden min-h-[450px] lg:block">
              <svg aria-hidden="true" focusable="false" className="pointer-events-none absolute h-0 w-0">
                <defs>
                  <clipPath id="salonny-hero-organic" clipPathUnits="objectBoundingBox">
                    <path d="M .29 .02 C .12 -.01 .025 .11 .025 .27 C .025 .41 .23 .45 .16 .59 C -.015 .80 .045 .97 .28 .98 C .47 1.01 .65 .965 .82 .985 C .96 1 .99 .91 .98 .77 C .97 .62 1.015 .43 .985 .27 C .965 .105 .93 .025 .80 .025 C .64 .025 .47 .045 .29 .02 Z" />
                  </clipPath>
                </defs>
              </svg>
              <div aria-hidden="true" className="pointer-events-none absolute inset-2 translate-x-2 rotate-[-3deg] bg-[#EDE6F9]/60" style={{ clipPath: "url(#salonny-hero-organic)" }} />
              <div data-testid="home-hero-photo" className="absolute inset-0 isolate overflow-hidden bg-[#F4EFF7]" style={{ clipPath: "url(#salonny-hero-organic)" }}>
                <Image
                  src="/images/salonny-hero-salon-v1.webp"
                  alt="Aydınlık bir salonda müşterisinin saçını şekillendiren kuaför"
                  fill
                  preload
                  className="object-cover object-[60%_center]"
                  style={{ filter: "saturate(.96) contrast(.97)" }}
                  sizes="(min-width: 1024px) 620px, 16px"
                />
                <div data-testid="home-hero-tone" aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[linear-gradient(145deg,rgba(139,116,171,.08),rgba(190,166,145,.015)_55%,rgba(139,116,171,.07))] mix-blend-multiply" />
              </div>
              <HomeLocationCard />
            </div>
          </div>
        </section>

        <section className="container-shell py-8 md:py-12">
          <div className="mb-7"><BrowseAreaSelector />{loading ? <p role="status" className="mt-3 text-xs text-[#70677C]">Seçtiğin bölgedeki işletmeler yükleniyor…</p> : error ? <p role="alert" className="mt-3 text-xs text-[#A43A4C]">Bölgedeki işletmeler alınamadı. Başka şehirlerin sonuçları gösterilmez; sayfayı yenileyerek tekrar dene.</p> : areaKey && !businesses.length ? <p role="status" className="mt-3 text-sm text-[#70677C]">{label} için henüz yayında işletme yok. Başka bir şehir seçebilirsin.</p> : null}</div>
          <SectionHeading
            title="Kategoriler"
            description="İhtiyacına uygun alanı seç"
            href="/kategoriler"
          />
          <CategoryGrid categories={categories} startingPrices={startingPrices} />
        </section>

        {sponsored.length > 0 && (
          <section className="border-y border-[#EEEAF6] bg-[#FAF9FD] py-8 md:py-12">
            <div className="container-shell">
              <SectionHeading
                title="Sponsorlu işletmeler"
                description="Sana özel öne çıkarılan seçenekler"
                href="/kesfet"
              />
              <BusinessRail businesses={sponsored} />
            </div>
          </section>
        )}

        {popular.length > 0 && (
          <section className="border-y border-[#EEEAF6] bg-[#FAF9FD] py-8 md:py-12">
            <div className="container-shell">
              <SectionHeading
                title={areaKey ? `${label} · popüler işletmeler` : "Popüler işletmeler"}
                description="Yayındaki işletmeler ve uygun randevu seçenekleri"
                href="/kesfet?nearby=1"
              />
              <BusinessRail businesses={popular} />
            </div>
          </section>
        )}

        {businesses.length > 0 && (
          <section className="container-shell py-10 md:py-16">
            <div className="grid items-center gap-7 lg:grid-cols-[.68fr_1.32fr] lg:gap-12">
              <div>
                <Badge>
                  <MapPinned className="mr-1 h-3.5 w-3.5" /> Canlı keşif
                  haritası
                </Badge>
                <h2 className="mt-4 text-3xl font-bold tracking-[-.04em] md:text-4xl">
                  Çevrendeki seçenekleri tek bakışta gör.
                </h2>
                <p className="mt-4 text-sm leading-7 text-[#666672]">
                  Yayındaki işletmeler mor pinlerle haritada. Bir pine dokun,
                  işletmeyi seç ve ayrıntılara geç.
                </p>
                <div className="mt-6 grid grid-cols-3 gap-2">
                  <div className="rounded-2xl bg-[#F5F2FF] p-3">
                    <strong className="block text-xl text-[#5B3BE7]">
                      {businesses.length}
                    </strong>
                    <span className="mt-1 block text-[10px] text-[#686872]">
                      İşletme
                    </span>
                  </div>
                  <div className="rounded-2xl bg-[#F5F2FF] p-3">
                    <strong className="block text-xl text-[#5B3BE7]">
                      {categories.length}
                    </strong>
                    <span className="mt-1 block text-[10px] text-[#686872]">
                      Kategori
                    </span>
                  </div>
                  <div className="rounded-2xl bg-[#F5F2FF] p-3">
                    <strong className="block text-xl text-[#5B3BE7]">
                      {cityCount}
                    </strong>
                    <span className="mt-1 block text-[10px] text-[#686872]">
                      Şehir
                    </span>
                  </div>
                </div>
              </div>
              <HomeMapPreview businesses={businesses} />
            </div>
          </section>
        )}

        <section className="border-y border-[#E8E3F8] bg-[linear-gradient(135deg,#F8F6FF_0%,#F0ECFF_100%)] py-10 md:py-14">
          <div className="container-shell">
            <SectionHeading
              title="Popüler hizmet ve kategoriler"
              description="Aradığın hizmete doğrudan ulaş"
              href="/kesfet"
            />
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {topics.map((item, index) => (
                <Link
                  key={`${item.name}-${index}`}
                  href={item.href}
                  className="group flex min-h-[112px] items-center gap-4 rounded-[20px] border border-white/80 bg-white/90 p-4 text-[#17151F] shadow-[0_10px_28px_rgba(69,45,160,.07)] transition hover:-translate-y-0.5 hover:border-[#D7CEF9] hover:shadow-[0_14px_34px_rgba(69,45,160,.12)]"
                >
                  <span
                    className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${topicStyles[index % topicStyles.length]}`}
                  >
                    <Sparkles className="h-5 w-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <strong className="block truncate text-[15px]">
                      {item.name}
                    </strong>
                    <span className="mt-1 block text-[11px] text-[#686872]">
                      {item.detail}
                    </span>
                    {item.price !== undefined && (
                      <span className="mt-2 block text-xs font-semibold text-[#5B3BE7]">
                        {item.price.toLocaleString("tr-TR")} TL&apos;den
                        başlayan
                      </span>
                    )}
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#8D75F5] transition group-hover:translate-x-1" />
                </Link>
              ))}
            </div>
          </div>
        </section>

        {newest.length > 0 && (
          <section className="container-shell py-10 md:py-14">
            <SectionHeading
              title="Yeni eklenen işletmeler"
              description="Salonny ailesine en son katılan yerler"
              href="/kesfet?sort=newest"
            />
            <BusinessRail businesses={newest} />
          </section>
        )}

        {rated.length > 0 && (
          <section className="border-y border-[#EEEAF6] bg-[#FAF9FD] py-10 md:py-14">
            <div className="container-shell">
              <SectionHeading
                title="En yüksek puanlılar"
                description="Doğrulanmış değerlendirmelerde öne çıkan işletmeler"
                href="/kesfet?sort=rating"
              />
              <BusinessRail businesses={rated} />
            </div>
          </section>
        )}

        {reviews.length > 0 && (
          <section className="container-shell py-10 md:py-14">
            <SectionHeading
              title="Müşteriler ne diyor?"
              description="Tamamlanan randevulardan gelen gerçek değerlendirmeler"
            />
            <div className="grid snap-x snap-mandatory grid-flow-col auto-cols-[min(86vw,340px)] gap-3 overflow-x-auto pb-4 pr-4 hide-scrollbar md:grid-flow-row md:auto-cols-auto md:grid-cols-3 md:gap-4 md:overflow-visible md:pb-0 md:pr-0">
              {reviews.map((review) => (
                <article
                  key={review.id}
                  className="flex min-h-[220px] snap-start flex-col rounded-[22px] border border-[#E8E8EE] bg-white p-5 shadow-[0_10px_28px_rgba(37,27,77,.05)]"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex gap-1">
                      {Array.from({ length: 5 }).map((_, index) => (
                        <Star
                          key={index}
                          className={`h-4 w-4 ${index < review.rating ? "fill-[#F5B942] text-[#F5B942]" : "text-[#D6D6DC]"}`}
                        />
                      ))}
                    </div>
                    <Badge tone="green">Doğrulanmış</Badge>
                  </div>
                  <p className="mt-5 line-clamp-4 text-sm leading-6 text-[#555560]">
                    {review.comment || "Bu işletme için puan bırakıldı."}
                  </p>
                  <Link
                    href={review.businessHref}
                    className="mt-auto flex items-center justify-between border-t border-[#EEEAF3] pt-4 text-sm font-semibold text-[#5B3BE7]"
                  >
                    <span className="truncate">{review.businessName}</span>
                    <span className="flex shrink-0 items-center gap-1 text-[11px]">
                      İşletmeye git <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </Link>
                </article>
              ))}
            </div>
          </section>
        )}

        <section className="container-shell py-10 md:py-16">
          <div className="grid gap-3 md:grid-cols-3">
            {[
              {
                icon: CalendarCheck2,
                title: "Kolay randevu",
                text: "Uygun hizmeti ve saati seç, randevunu birkaç adımda oluştur.",
              },
              {
                icon: BadgeCheck,
                title: "Gerçek işletmeler",
                text: "Yayınlanan profiller, konumlar ve hizmetler güncel verilerden gelir.",
              },
              {
                icon: ShieldCheck,
                title: "Güvenli hesap",
                text: "Hesabın, tercihlerin ve randevu hareketlerin güvenle yönetilir.",
              },
            ].map(({ icon: Icon, title, text }) => (
              <article
                key={title}
                className="rounded-[22px] border border-[#E9E6F2] bg-white p-5"
              >
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-[#F0ECFF] text-[#5B3BE7]">
                  <Icon className="h-5 w-5" />
                </span>
                <h2 className="mt-4 font-semibold">{title}</h2>
                <p className="mt-2 text-sm leading-6 text-[#686872]">{text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="container-shell pb-8 pt-2 md:pb-16">
          <div className="overflow-hidden rounded-[28px] bg-[#6C4BF4] px-6 py-9 text-white shadow-[0_18px_50px_rgba(77,45,196,.22)] md:px-12 md:py-12">
            <div className="grid items-center gap-8 md:grid-cols-[1fr_auto]">
              <div>
                <Badge tone="inverted" className="border border-white/25">
                  İşletmeler için {BRAND.name}
                </Badge>
                <h2 className="mt-4 max-w-2xl text-3xl font-bold tracking-[-.035em] text-white md:text-4xl">
                  Takvimini düzenle, müşteri kazan, işletmeni büyüt.
                </h2>
                <p className="mt-3 max-w-xl text-sm leading-6 text-white">
                  Randevu, CRM, raporlar, ekip ve kampanyalar tek platformda.
                  Başlamak ücretsiz.
                </p>
                <div className="mt-5 flex flex-wrap gap-3 text-xs text-white">
                  <span className="flex items-center gap-1.5">
                    <Zap className="h-3.5 w-3.5" /> Hızlı kurulum
                  </span>
                  <span className="flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5" /> Kredi kartı gerekmez
                  </span>
                  {openCount > 0 && (
                    <span className="flex items-center gap-1.5">
                      <Store className="h-3.5 w-3.5" /> {openCount} işletme şu
                      an açık
                    </span>
                  )}
                </div>
              </div>
              <ButtonLink
                href="/business"
                variant="inverted"
                className="w-full md:w-auto"
              >
                İşletmeni ücretsiz ekle <ArrowRight className="h-4 w-4" />
              </ButtonLink>
            </div>
          </div>
        </section>

        <section className="border-t border-[#E8E3F4] bg-[#FAF9FD] py-10 md:py-16">
          <div className="container-shell">
            <SectionHeading
              title="Tüm işletmeler"
              description="Filtrele, karşılaştır ve sana uygun işletmeyi bul"
            />
              <HomeBusinessFeed
                key={areaKey}
                initialBusinesses={businesses.slice(0, 12)}
                categories={categories}
              />
          </div>
        </section>
      </main>

      <div className="pb-20 md:pb-0 [&_footer]:mt-0">
        <Footer />
      </div>
      <MobileNav />
    </>
  );
}
