import { createContext, useCallback, useContext, useEffect, useRef, useState, type PropsWithChildren } from "react";
import { authStorage as preferenceStorage } from "@/lib/secure-storage";
import { canRestoreForegroundLocation, readForegroundLocation } from "@/lib/foreground-location";
import { ForegroundLocationError, locationUnavailable } from "@/lib/foreground-location-error";
import { resolveBrowseArea } from "@salonny/contracts/browse-area";
const consentKey = "salonny.location.opt-in.v1";
type Position = { latitude: number; longitude: number };
type State = { position: Position | null; busy: boolean; error: string; canOpenSettings: boolean; requestPosition: () => Promise<boolean>; clearPosition: () => void };
const Context = createContext<State | null>(null);
export function LocationProvider({ children }: PropsWithChildren) {
  const [position, setPosition] = useState<Position | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<ForegroundLocationError | null>(null);
  const inFlight = useRef<Promise<boolean> | null>(null);
  const generation = useRef(0);
  const invalidatePosition = useCallback(() => { generation.current++; inFlight.current = null; }, []);
  const acquirePosition = useCallback((askPermission: boolean): Promise<boolean> => {
    if (inFlight.current) return inFlight.current;
    const version = generation.current;
    const request = (async () => {
      setBusy(true);
      setFailure(null);
      try {
        const coords = await readForegroundLocation(askPermission);
        if (!coords || version !== generation.current) return false;
        const { lat, lng } = resolveBrowseArea("auto", { lat: coords.latitude, lng: coords.longitude });
        if (lat === undefined || lng === undefined || (lat === 0 && lng === 0)) throw new ForegroundLocationError(locationUnavailable);
        // Store only the user's opt-in. Rounded coordinates stay in memory.
        setPosition({ latitude: lat, longitude: lng });
        if (askPermission) void saveConsent("1");
        return true;
      } catch (error) {
        if (version === generation.current) {
          setPosition(null);
          if (askPermission) setFailure(error instanceof ForegroundLocationError ? error : new ForegroundLocationError(locationUnavailable));
        }
        return false;
      } finally {
        if (version === generation.current) setBusy(false);
      }
    })();
    inFlight.current = request;
    void request.finally(() => { if (inFlight.current === request) inFlight.current = null; });
    return request;
  }, []);
  const requestPosition = useCallback(() => acquirePosition(true), [acquirePosition]);
  useEffect(() => {
    // Restore only an already-granted permission. No first-load OS prompt,
    // persisted coordinates, continuous watcher, or background location tracking.
    let active = true;
    const version = generation.current;
    void Promise.resolve(preferenceStorage.getItem(consentKey)).then(async (consent) => {
      if (consent !== "1" || !(await canRestoreForegroundLocation())) return;
      if (active && version === generation.current) void acquirePosition(false);
    }).catch(() => { /* The explicit action remains available. */ });
    return () => { active = false; invalidatePosition(); };
  }, [acquirePosition, invalidatePosition]);
  return <Context.Provider value={{ position, busy, error: failure?.message ?? "", canOpenSettings: failure?.canOpenSettings ?? false, requestPosition, clearPosition: () => { invalidatePosition(); setPosition(null); setFailure(null); setBusy(false); void saveConsent(null); } }}>{children}</Context.Provider>;
}
let consentWrite = Promise.resolve();
function saveConsent(value: "1" | null) {
  consentWrite = consentWrite.then(async () => {
    if (value) await preferenceStorage.setItem(consentKey, value);
    else await preferenceStorage.removeItem(consentKey);
  }).catch(() => {});
  return consentWrite;
}
export function useLocation() { const context = useContext(Context); if (!context) throw new Error("LocationProvider gerekli"); return context; }
