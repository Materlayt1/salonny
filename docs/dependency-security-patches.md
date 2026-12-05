# Yerel bağımlılık güvenlik yamaları

5 Ekim 2026 taraması Expo araç zincirinde iki yeni advisory buldu. O tarihte npm'de düzeltilmiş sürüm bulunmadığı için ikisine de dar kapsamlı yerel yamalar uygulanmıştı. 2 Aralık 2026 itibarıyla `node-forge` için upstream düzeltme yayımlandı; bağımlılık `1.4.4` sürümüne yönlendirildi ve bu yerel yama kaldırıldı. `pnpm patchedDependencies` altında yalnız `braces` yaması kalır.

- [GHSA-vfj7-8cjw-p6xm](https://github.com/advisories/GHSA-vfj7-8cjw-p6xm), `braces@3.0.3`: hem metin ayrıştırıcısında hem hazır AST alan compile/expand/stringify yollarında derinlik sınırı uygulanır; döngülü AST de reddedilir. Normal glob ve range örnekleri çalışmaya devam eder. Yama `patches/braces@3.0.3.patch` içindedir.

`pnpm test:security` önce npm advisory raporunu okur, sonra **kurulu gerçek paketlere** regresyon testleri uygular. Yalnız belgelenmiş tam advisory/paket/sürüm eşleşmeleri ve geçen regresyon testleri yerel olarak giderilmiş kabul edilir. Yeni bir advisory, beklenmeyen paket sürümü, eksik/etkisiz yama veya tarama servis hatası kalite kapısını durdurur. Global advisory ignore listesi kullanılmaz.

Regresyonlar bozuk DigestAlgorithm yapılarıyla üretilmiş imzaları, geçerli imzayı, 4.000 seviye iç içe metinleri, hazır derin AST'leri ve normal glob genişletmelerini kapsar. Yayımlanmış upstream düzeltmeler geldiğinde paketler yükseltilip yerel yamalar kaldırılmalıdır. Bu yamalar uygulama/API yetkilendirmesinin yerine geçmez.

6 Ekim upstream güncellemeleri: [source-map-js DoS GHSA-68fv-2mgg-jv7q](https://github.com/advisories/GHSA-68fv-2mgg-jv7q) için `1.2.2`, [sharp/librsvg RCE GHSA-wq5f-xc86-pv6w](https://github.com/advisories/GHSA-wq5f-xc86-pv6w) için `0.35.5` workspace override'ları eklendi. Kurulu sharp `0.35.5` / librsvg `2.63.2` ile PNG üretimi kontrol edildi. Bunlar advisory ignore değil, düzeltilmiş sürüm güncellemeleridir; güvenlik kapısı kalan tanınmayan advisory'lerde kapanmaya devam eder.

2 Aralık upstream güncellemeleri: Next.js `16.5.0`, Expo SDK `58.1.1` / React Native `0.88.1`, Zod `4.6.7` ve araç zincirindeki `node-forge 1.4.4`, `cross-spawn 7.1.0`, `ws 7.5.14/8.23.1`, `minimatch 11.0.10`, `terser 5.51.4` sürümleriyle yeni advisory'ler kapatıldı. `pnpm test:security` çözülmemiş kayıt olmadan geçti.
