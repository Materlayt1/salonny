import { useEffect, useState } from "react";
import type { GeocodeResult } from "@salonny/contracts";

export type AddressLookup = (query: string, signal: AbortSignal) => Promise<GeocodeResult[]>;
type Request = { query: string; immediate: boolean };

export function useAddressSuggestions(lookup: AddressLookup) {
  const [request, setRequest] = useState<Request | null>(null);
  const [response, setResponse] = useState<{ request: Request; results: GeocodeResult[]; error?: string } | null>(null);

  useEffect(() => {
    if (!request) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      void lookup(request.query, controller.signal).then((results) => {
        if (!controller.signal.aborted) setResponse({ request, results });
      }).catch((error) => {
        if (!controller.signal.aborted) setResponse({ request, results: [], error: error instanceof Error ? error.message : "Adres önerileri alınamadı." });
      });
    }, request.immediate ? 0 : 650);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [lookup, request]);

  const matching = request && response?.request === request ? response : null;
  return {
    search(value: string, immediate = false) {
      const query = value.trim();
      setRequest(query.length >= 3 ? { query, immediate } : null);
    },
    clear() { setRequest(null); },
    pending: Boolean(request && !matching),
    results: matching?.results ?? [],
    error: matching?.error,
    empty: Boolean(matching && !matching.error && !matching.results.length),
  };
}
