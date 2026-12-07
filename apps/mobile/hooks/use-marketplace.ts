import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ApiError, getBusiness, listBusinesses, listCategories, type BusinessQuery } from "@/lib/api";
import { useBrowseArea } from "@/providers/browse-area-provider";
import { businessInArea, DIRECTORY_PAGE_SIZE, type BrowseArea } from "@salonny/contracts/browse-area";

function withArea(query: BusinessQuery, area: BrowseArea) {
  const scoped = { ...query, ...area, city: area.city };
  if (area.lat === undefined) { delete scoped.lat; delete scoped.lng; }
  if (scoped.sort === "nearest" && area.lat === undefined) scoped.sort = "recommended";
  return scoped;
}

function useDebounced(value: string | undefined) {
  const search = value?.trim() ?? "";
  const [settled, setSettled] = useState(search);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(search), 300);
    return () => clearTimeout(timer);
  }, [search]);
  return search ? settled : "";
}

export function useBusinessRail(
  key: string,
  query: Omit<BusinessQuery, "limit">,
  limit = 10,
  enabled = true,
) {
  const browse = useBrowseArea();
  const scoped = withArea(query, browse.area);
  return useQuery({
    queryKey: ["business-rail", key, scoped, limit],
    queryFn: async ({ signal }) => { const result = await listBusinesses({ ...scoped, limit }, signal); return { ...result, businesses: result.businesses.filter((business) => businessInArea(business, browse.area)) }; },
    enabled: enabled && browse.ready,
  });
}

export function useBusinessDirectory(query: Omit<BusinessQuery, "offset" | "limit">, enabled = true) {
  const browse = useBrowseArea();
  // Typed search is debounced; sheet filters apply together, without an old-city request.
  const settled = withArea({
    ...query,
    q: useDebounced(query.q) || undefined,
    category: query.category || undefined,
    open: query.open || undefined,
    // Both sorts use rating, then review count, on the server.
    sort: query.sort === "rating" ? "recommended" : query.sort ?? "recommended",
  }, browse.area);
  return useInfiniteQuery({
    queryKey: ["business-directory", settled],
    initialPageParam: 0,
    queryFn: async ({ pageParam, signal }) => { const result = await listBusinesses({
      offset: pageParam,
      limit: DIRECTORY_PAGE_SIZE,
      ...settled,
    }, signal); return { ...result, businesses: result.businesses.filter((business) => businessInArea(business, browse.area)) }; },
    enabled: enabled && browse.ready,
    getNextPageParam: (lastPage, pages) =>
      lastPage.hasMore ? pages.length * DIRECTORY_PAGE_SIZE : undefined,
  });
}

export function useCategories() {
  return useQuery({ queryKey: ["categories"], queryFn: listCategories, staleTime: 5 * 60_000 });
}

export function useBusiness(slug: string) {
  const client = useQueryClient();
  const query = useQuery({
    queryKey: ["business", slug],
    queryFn: async () => {
      try { return await getBusiness(slug); }
      catch (error) { if (error instanceof ApiError && error.status === 404) return null; throw error; }
    },
    enabled: Boolean(slug),
    staleTime: 0,
    refetchOnMount: "always",
  });
  useEffect(() => {
    if (query.data !== null) return;
    // Only a confirmed 404 invalidates cards. Never interpret a timeout as erasure.
    for (const queryKey of [["businesses"], ["business-rail"], ["business-directory"], ["favorites"], ["home-highlights"]]) void client.invalidateQueries({ queryKey });
  }, [client, query.data]);
  return query;
}
