import { ScrollViewStyleReset, useServerDocumentContext } from "expo-router/html";
import type { ReactNode } from "react";
import { BROWSE_AREA_PREFERENCE_KEY, DIRECTORY_PAGE_SIZE, LOCATION_OPT_IN_KEY, TURKEY_CITIES } from "@salonny/contracts/browse-area";

// This file is web-only and used to configure the root HTML for every
// web page during static rendering.
// The contents of this function only run in Node.js environments and
// do not have access to the DOM or browser APIs.
export default function Root({ children }: { children: ReactNode }) {
  const { htmlAttributes, bodyAttributes, headNodes, bodyNodes } = useServerDocumentContext();

  return (
    <html {...htmlAttributes} lang="tr">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        {process.env.EXPO_PUBLIC_API_SAME_ORIGIN === "1" && <script dangerouslySetInnerHTML={{ __html: preloadDirectory }} />}

        {/*
          Disable body scrolling on web. This makes ScrollView components work closer to how they do on native.
          However, body scrolling is often nice to have for mobile web. If you want to enable it, remove this line.
        */}
        <ScrollViewStyleReset />

        {headNodes}
        <meta name="theme-color" content="#6C4BF4" />
        <style dangerouslySetInnerHTML={{ __html: responsiveBackground }} />
        {/* Add any additional <head> elements that you want globally available on web... */}
      </head>
      <body {...bodyAttributes}>
        {children}
        {bodyNodes}
      </body>
    </html>
  );
}

// Start the default page download alongside the Expo bundle without guessing device location.
const preloadDirectory = `(() => {
  const path = location.pathname.replace(/\\/$/, "");
  if (path !== "/mobile" && path !== "/mobile/discover") return;
  const search = new URLSearchParams(location.search);
  if (["q", "category", "city", "open", "sort", "nearby"].some(key => search.has(key))) return;
  try {
    const stored = localStorage.getItem(${JSON.stringify(BROWSE_AREA_PREFERENCE_KEY)});
    const city = ${JSON.stringify(TURKEY_CITIES)}.includes(stored) ? stored : "";
    if (!city && stored !== "all" && localStorage.getItem(${JSON.stringify(LOCATION_OPT_IN_KEY)}) === "1") return;
    const query = new URLSearchParams({offset: "0", limit: "${DIRECTORY_PAGE_SIZE}", sort: "recommended"});
    if (city) query.set("city", city);
    const path = "/api/businesses?" + query;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    window.salonnyDirectoryPrefetch = {
      path,
      startedAt: Date.now(),
      response: fetch(path, { headers: { Accept: "application/json" }, signal: controller.signal })
        .then(async res => ({ ok: res.ok, status: res.status, body: await res.json().catch(() => ({})) }))
        .catch(() => null).finally(() => clearTimeout(timeout)),
    };
  } catch { /* Let the app request the list if storage is unavailable. */ }
})();`;

const responsiveBackground = `
body {
  background-color: #F7F7FA;
}
}`;
