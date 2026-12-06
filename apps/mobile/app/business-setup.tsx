import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Crypto from "expo-crypto";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { useLocalSearchParams, usePreventRemove, useRouter } from "expo-router";
import { Check, Circle, ImagePlus, MapPin, X } from "lucide-react-native";
import { useEffect, useRef, useState, type ComponentRef } from "react";
import { Image, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { GeocodeResult } from "@salonny/contracts";
import { AppButton, BrandHeader, Chip, EmptyState, LoadingState, Screen } from "@/components/app-ui";
import { SetupAddressSearch } from "@/components/setup-address-search";
import { SetupLocationPicker, type LocationPoint } from "@/components/setup-location-picker";
import { theme } from "@/constants/theme";
import { Alert } from "@/lib/alert";
import { getBusinessSetup, saveBusinessSetup, type BusinessSetupInput, type BusinessSetupState, type SetupScope } from "@/lib/business-setup";
import { useAuth } from "@/providers/auth-provider";

const steps = [
  { title: "İşletme bilgileri", description: "İşletmeni tanıt ve müşterilerin sana nasıl ulaşacağını belirle." },
  { title: "Konum", description: "Sokak veya adres ara, ardından haritadaki işareti işletmenin girişine yerleştir." },
  { title: "Fotoğraflar", description: "Müşterilerin işletmeni tanıyabilmesi için bir kapak ve galeri oluştur." },
  { title: "Son kontrol", description: "Profilini incelemeye göndermeden önce eksik bilgileri tamamla." },
] as const;
const statusNames = { draft: "Taslak", pending_review: "İncelemede", published: "Yayında", suspended: "Askıya alınmış" };
const maxPhotoBytes = 15 * 1024 * 1024;
const maxUploadBase64Length = 4 * Math.floor(2 * 1024 * 1024 / 3);
const emptyProfile = { name: "", description: "", phone: "", whatsappPhone: "", email: "", websiteUrl: "", categoryId: null as string | null };

function addressDraft(location: BusinessSetupState["location"]) {
  return {
    id: location?.id ?? Crypto.randomUUID(),
    addressLine: location?.addressLine ?? "",
    district: location?.district ?? "",
    city: location?.city ?? "",
    postalCode: location?.postalCode ?? "",
    latitude: location ? String(location.latitude) : "",
    longitude: location ? String(location.longitude) : "",
  };
}

function Field({ label, value, onChange, multiline = false, keyboard = "default", disabled = false, maxLength = 500, placeholder }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
  keyboard?: "default" | "phone-pad" | "email-address" | "url" | "decimal-pad" | "number-pad";
  disabled?: boolean;
  maxLength?: number;
  placeholder?: string;
}) {
  const [focused, setFocused] = useState(false);
  return <View style={styles.field}>
    <Text style={styles.label}>{label}</Text>
    <TextInput accessibilityLabel={label} value={value} onChangeText={onChange} editable={!disabled} multiline={multiline} maxLength={maxLength}
      keyboardType={keyboard} autoCapitalize={keyboard === "default" ? "sentences" : "none"} placeholder={placeholder} placeholderTextColor="#817B90"
      onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
      style={[styles.input, multiline && styles.multiline, focused && styles.focusedInput, Platform.OS === "web" && styles.webInput]} />
  </View>;
}

export default function BusinessSetupScreen() {
  const { session, user, loading } = useAuth();
  const router = useRouter();
  const params = useLocalSearchParams<{ businessId?: string; branchId?: string }>();
  if (loading) return <Screen><LoadingState label="Oturum hazırlanıyor..." /></Screen>;
  if (!session || !user) return <Screen><BrandHeader /><EmptyState title="İşletmeni Salonny'ye ekle" detail="İşletme kurulumu için kendi hesabınla giriş yap." action={<AppButton label="Giriş yap" onPress={() => router.push("/auth")} />} /></Screen>;
  return <SetupContent key={[user.id, session.access_token, params.businessId, params.branchId].join(":")} token={session.access_token} userId={user.id} scope={params} />;
}

function SetupContent({ token, userId, scope }: { token: string; userId: string; scope: SetupScope }) {
  const [imageOffset, setImageOffset] = useState(0);
  const [step, setStep] = useState(0);
  const query = useQuery({
    queryKey: ["business-setup", userId, token, scope.businessId, scope.branchId, imageOffset],
    queryFn: ({ signal }) => getBusinessSetup(token, scope, imageOffset, signal),
    placeholderData: keepPreviousData,
    retry: false,
  });
  if (query.isPending) return <Screen><LoadingState label="İşletme kurulumun yükleniyor..." /></Screen>;
  if (!query.data) return <Screen><EmptyState title="Kurulum açılamadı" detail={query.error?.message} action={<AppButton label="Kurulumu yeniden yükle" onPress={() => void query.refetch()} />} /></Screen>;
  return <SetupEditor key={[query.data.business?.id ?? "new", query.data.business?.branchId].join(":")}
    state={query.data} token={token} loadingPage={query.isPlaceholderData} pageError={query.error?.message}
    reload={async () => {
      const refreshed = await query.refetch();
      return refreshed.isSuccess ? refreshed.data : undefined;
    }} setImageOffset={setImageOffset} step={step} setStep={setStep} />;
}

function SetupEditor({ state, token, loadingPage, pageError, reload, setImageOffset, step, setStep }: {
  state: BusinessSetupState;
  token: string;
  loadingPage: boolean;
  pageError?: string;
  reload: () => Promise<BusinessSetupState | undefined>;
  setImageOffset: (value: number) => void;
  step: number;
  setStep: (value: number) => void;
}) {
  const business = state.business;
  const queryClient = useQueryClient();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const alive = useRef(true);
  const [profile, setProfile] = useState(() => business?.profile ?? emptyProfile);
  const [savedProfile, setSavedProfile] = useState(profile);
  const [profileRevision, setProfileRevision] = useState(business?.revision ?? "");
  const [locationSnapshot, setLocationSnapshot] = useState(state.location);
  const [address, setAddress] = useState(() => addressDraft(state.location));
  const [mapFocus, setMapFocus] = useState<LocationPoint | null>(null);
  const [showCoordinates, setShowCoordinates] = useState(false);
  const [image, setImage] = useState<{ id: string; uri: string; base64: string } | null>(null);
  const [processing, setProcessing] = useState(false);
  const [reloading, setReloading] = useState(false);
  const [localError, setLocalError] = useState("");
  const [message, setMessage] = useState("");
  const [discarding, setDiscarding] = useState(false);

  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  function goTo(next: number) {
    Keyboard.dismiss();
    setStep(next);
    scroll.current?.scrollTo({ y: 0, animated: false });
  }

  const mutation = useMutation({
    mutationFn: ({ values }: { values: BusinessSetupInput; next?: number }) => saveBusinessSetup(token, { businessId: business?.id, branchId: business?.branchId }, values),
    onSuccess: async (result, { values, next }) => {
      if (!alive.current) return;
      if (values.action === "start") {
        if (!result.businessId || !result.branchId) { setLocalError("İşletme sonucu doğrulanamadı. Yeniden yükle."); return; }
        router.setParams({ businessId: result.businessId, branchId: result.branchId });
        await queryClient.invalidateQueries({ queryKey: ["session-summary"] });
        return;
      }
      const fresh = await reload();
      if (!alive.current) return;
      if (values.action === "profile") {
        if (!fresh?.business) {
          setLocalError("Profil kaydedildi. Devam etmeden önce güncel kaydı yükle.");
          return;
        }
        setProfile(fresh.business.profile);
        setSavedProfile(fresh.business.profile);
        setProfileRevision(fresh.business.revision);
      }
      if (values.action === "location") {
        const saved = fresh?.location ?? values.location;
        setAddress(addressDraft(saved));
        setLocationSnapshot(saved);
      }
      if (values.action === "image") {
        if (!fresh) { setLocalError("Fotoğraf eklendi. Galeriyi güncellemek için güncel kaydı yükle."); return; }
        setImage(null);
      }
      if (values.action === "submit") {
        setMessage(result.submitted
          ? result.status === "published" ? "İşletmen zaten yayında." : "İşletmen incelemeye gönderildi. Sonucu işletme panelinde görebilirsin."
          : `Tamamlanması gerekenler: ${(result.missing ?? []).join(", ")}`);
      } else if (next === undefined) {
        setMessage("Değişiklik kaydedildi.");
      }
      if (next !== undefined) goTo(next);
      await queryClient.invalidateQueries({ queryKey: ["business-panel", "context"] });
    },
  });

  const busy = mutation.isPending || processing || reloading || loadingPage;
  const latitude = Number(address.latitude.replace(",", "."));
  const longitude = Number(address.longitude.replace(",", "."));
  const point = address.latitude.trim() && address.longitude.trim() && latitude >= 35 && latitude <= 43 && longitude >= 25 && longitude <= 46 ? { latitude, longitude } : null;
  const profileDirty = JSON.stringify(profile) !== JSON.stringify(savedProfile);
  const locationDirty = locationSnapshot
    ? (["addressLine", "district", "city", "postalCode"] as const).some((key) => address[key] !== locationSnapshot[key]) || latitude !== locationSnapshot.latitude || longitude !== locationSnapshot.longitude
    : Object.entries(address).some(([key, value]) => key !== "id" && Boolean(value));
  const dirty = business ? profileDirty || locationDirty || Boolean(image) : Boolean(profile.name || profile.description);
  const displayedError = localError || mutation.error?.message || pageError;

  usePreventRemove(!discarding && (dirty || busy), ({ repeat }) => {
    if (busy) return;
    Alert.alert("Kaydedilmemiş değişiklikler", "Yerel taslağı bırakıp bu ekrandan çıkmak istiyor musun?", [
      { text: "Kal", style: "cancel" },
      { text: "Taslağı bırak", style: "destructive", onPress: () => { setDiscarding(true); repeat(); } },
    ]);
  });

  function save(values: BusinessSetupInput, next?: number) {
    if (busy) return;
    setLocalError("");
    setMessage("");
    mutation.mutate({ values, next });
  }

  async function reloadDraft() {
    setReloading(true);
    try {
      const fresh = await reload();
      if (!alive.current) return;
      if (!fresh?.business) { setLocalError("Güncel kayıt alınamadı. Biraz sonra yeniden dene."); return; }
      setProfile(fresh.business.profile);
      setSavedProfile(fresh.business.profile);
      setProfileRevision(fresh.business.revision);
      setLocationSnapshot(fresh.location);
      setAddress(addressDraft(fresh.location));
      setMapFocus(fresh.location);
      setImage(null);
      mutation.reset();
      setLocalError("");
      setMessage("Güncel kayıt yüklendi.");
    } finally {
      if (alive.current) setReloading(false);
    }
  }

  async function chooseImage() {
    if (busy) return;
    setProcessing(true);
    setLocalError("");
    setMessage("");
    try {
      const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: false, quality: 1, allowsMultipleSelection: false, exif: false });
      if (picked.canceled || !alive.current) return;
      const asset = picked.assets[0];
      if (!asset) throw new Error("Fotoğraf okunamadı. Tekrar seçebilirsin.");
      if ((asset.fileSize ?? asset.file?.size ?? 0) > maxPhotoBytes) throw new Error("Dosya 15 MB sınırını aşıyor. Daha küçük bir fotoğraf seç.");
      if (asset.width * asset.height > 40_000_000 || /svg|gif/i.test(`${asset.mimeType ?? ""} ${asset.fileName ?? ""}`)) throw new Error("Tek kareli bir fotoğraf seç. SVG ve hareketli GIF yüklenemez.");
      const context = ImageManipulator.manipulate(asset.uri);
      try {
        if (Math.max(asset.width, asset.height) > 1600) context.resize(asset.width >= asset.height ? { width: 1600 } : { height: 1600 });
        const rendered = await context.renderAsync();
        try {
          const encoded = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: 0.8, base64: true });
          const processed = encoded.base64 && encoded.base64.length <= maxUploadBase64Length ? encoded : await rendered.saveAsync({ format: SaveFormat.JPEG, compress: 0.55, base64: true });
          if (!processed.base64 || processed.base64.length > maxUploadBase64Length) throw new Error("Fotoğraf hazırlanamadı. Daha küçük bir fotoğraf seç.");
          if (alive.current) setImage({ id: Crypto.randomUUID(), uri: processed.uri, base64: processed.base64 });
        } finally { rendered.release(); }
      } finally { context.release(); }
    } catch (error) {
      if (alive.current) setLocalError(error instanceof Error ? error.message : "Fotoğraf seçilemedi.");
    } finally { if (alive.current) setProcessing(false); }
  }

  function selectAddress(result: GeocodeResult) {
    if (busy) return;
    setAddress((draft) => ({
      ...draft,
      addressLine: result.addressLine,
      city: result.city || draft.city,
      district: result.district || (result.city === draft.city ? draft.district : ""),
      postalCode: result.postalCode,
      latitude: String(result.latitude),
      longitude: String(result.longitude),
    }));
    setMapFocus(result);
    setLocalError("");
  }

  function savePhoto(next?: number) {
    if (!image || !business) return;
    save({ action: "image", id: image.id, base64: image.base64, altText: `${business.profile.name} işletme görseli`.slice(0, 160) }, next);
  }

  function goForward() {
    Keyboard.dismiss();
    if (!business) {
      Alert.alert("İşletme taslağı oluştur", "Hesabın işletme sahibi olarak kaydedilecek. Taslak otomatik yayınlanmaz.", [
        { text: "Vazgeç", style: "cancel" },
        { text: "Taslağı başlat", onPress: () => save({ action: "start", name: profile.name, description: profile.description }) },
      ]);
      return;
    }
    setLocalError("");
    setMessage("");
    mutation.reset();
    if (step === 0) {
      if (!profile.categoryId) { setLocalError("İlerlemeden önce işletmenin kategorisini seç."); return; }
      if (profileDirty) save({ action: "profile", profile, expectedRevision: profileRevision }, 1);
      else goTo(1);
    } else if (step === 1) {
      if (!address.addressLine.trim() || !address.district.trim() || !address.city.trim()) {
        setLocalError("Açık adres, ilçe ve il bilgilerini tamamla.");
        return;
      }
      if (!point) { setLocalError("Bir adres önerisi seç veya haritada işletmenin yerini işaretle."); return; }
      if (locationDirty) save({ action: "location", location: { ...address, latitude: Number(point.latitude.toFixed(6)), longitude: Number(point.longitude.toFixed(6)) }, expected: locationSnapshot }, 2);
      else goTo(2);
    } else if (step === 2) {
      if (image) savePhoto(3);
      else if (state.totalImages > 0) goTo(3);
      else setLocalError("İnceleme için en az bir işletme fotoğrafı ekle.");
    }
  }

  function goBack() {
    setLocalError("");
    setMessage("");
    mutation.reset();
    goTo(step - 1);
  }

  function requestReview() {
    Alert.alert("İncelemeye gönder", "İşletme profilin eksiksizse inceleme beklemeye alınacak; otomatik yayın yapılmaz.", [
      { text: "Vazgeç", style: "cancel" },
      { text: "Gönder", onPress: () => save({ action: "submit" }) },
    ]);
  }

  function requestReload() {
    if (!dirty) { void reloadDraft(); return; }
    Alert.alert("Güncel kaydı yükle", "Kaydedilmemiş profil, konum ve fotoğraf seçimlerini bırakıp sunucudaki güncel kaydı yüklemek istiyor musun?", [
      { text: "Vazgeç", style: "cancel" },
      { text: "Yükle", onPress: () => void reloadDraft() },
    ]);
  }

  const readiness: [string, boolean][] = [
    ["İşletme kategorisi", Boolean(savedProfile.categoryId)],
    ["Şube konumu", Boolean(locationSnapshot)],
    ["İletişim telefonu", Boolean(savedProfile.phone)],
    ["İşletme fotoğrafı", state.totalImages > 0],
    ["Çalışma saatleri", state.readiness.openDays > 0],
    ["Aktif hizmet", state.readiness.activeServices > 0],
    ["Aktif uzman", state.readiness.activeEmployees > 0],
    ["Randevu ayarları", state.readiness.settingsPresent],
  ];
  const current = steps[step];
  const isReview = Boolean(business && step === 3);
  const nextLabel = !business ? "İşletme taslağını başlat" : isReview ? "İncelemeye gönder" : step === 2 && image ? "Fotoğrafı ekle ve ilerle" : "İleri";
  const reviewUnavailable = isReview && (business?.role !== "OWNER" || dirty || business?.status !== "draft" || readiness.some(([, done]) => !done));

  return <Screen style={styles.shell}>
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView ref={scroll} testID="business-setup-content" contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        <View style={styles.column}>
          <View style={styles.summary}>
            <View style={styles.summaryText}>
              <Text style={styles.eyebrow}>Adım {business ? step + 1 : 1} / {steps.length}</Text>
              {business ? <Text style={styles.businessName} numberOfLines={1}>{savedProfile.name} · {business.branchName}</Text> : null}
            </View>
            {business ? <Text style={styles.status}>{statusNames[business.status]}</Text> : null}
            <Pressable accessibilityRole="button" accessibilityLabel="Kurulumu kapat" disabled={busy} onPress={() => router.canGoBack() ? router.back() : router.replace("/profile")} style={styles.close}>
              <X size={19} color={theme.colors.muted} />
            </Pressable>
          </View>
          <View style={styles.progress} accessible accessibilityLabel={`Adım ${business ? step + 1 : 1}, toplam ${steps.length}`}>
            {steps.map((item, index) => <View key={item.title} style={[styles.segment, index <= step && styles.completedSegment]} />)}
          </View>
          <View style={styles.headingBlock}>
            <Text accessibilityRole="header" style={styles.heading}>{business ? current.title : "İşletmeni Salonny’ye ekle"}</Text>
            <Text style={styles.note}>{business ? current.description : "İşletme adınla bir taslak oluştur ve kurulum adımlarına geç."}</Text>
          </View>

          {!business || step === 0 ? <View style={styles.card}>
            <Field label="İşletme adı" value={profile.name} onChange={(value) => setProfile({ ...profile, name: value })} maxLength={120} disabled={busy} />
            {business ? <>
              <Text style={styles.label}>İşletme kategorisi</Text>
              <View style={styles.wrap}>{state.categories.map((category) => <Chip key={category.id} label={category.name} selected={profile.categoryId === category.id} onPress={() => { if (!busy) setProfile({ ...profile, categoryId: category.id }); }} />)}</View>
            </> : null}
            <Field label="İşletme açıklaması" value={profile.description} onChange={(value) => setProfile({ ...profile, description: value })} multiline placeholder="İşletmeni birkaç cümleyle tanıt" maxLength={4000} disabled={busy} />
            {business ? <View style={styles.group}>
              <Text style={styles.groupTitle}>İletişim bilgileri</Text>
              {([
                ["phone", "İşletme telefonu", "phone-pad", 30],
                ["whatsappPhone", "WhatsApp telefonu", "phone-pad", 30],
                ["email", "İşletme e-posta", "email-address", 254],
                ["websiteUrl", "Web sitesi", "url", 500],
              ] as const).map(([key, label, keyboard, maxLength]) => <Field key={key} label={label} value={profile[key]} onChange={(value) => setProfile({ ...profile, [key]: value })} keyboard={keyboard} maxLength={maxLength} disabled={busy} />)}
            </View> : null}
          </View> : null}

          {business && step === 1 ? <View style={styles.card}>
            <SetupAddressSearch token={token} disabled={busy} onSelect={selectAddress} />
            <SetupLocationPicker point={point} focusPoint={mapFocus} onChange={(value) => {
              if (!busy) setAddress((draft) => ({ ...draft, latitude: String(value.latitude), longitude: String(value.longitude) }));
            }} />
            <View style={styles.mapHint}>
              <MapPin size={17} color={theme.colors.primary} />
              <Text style={styles.mapHintText}>{point ? "Konum seçildi. İşareti taşımak için haritaya dokun." : "Adres önerisi seç veya haritada işletmenin girişine dokun."}</Text>
            </View>
            <Field label="Açık adres" value={address.addressLine} onChange={(value) => setAddress({ ...address, addressLine: value })} placeholder="Mahalle, sokak ve kapı numarası" disabled={busy} />
            <View style={styles.fieldRow}>
              <View style={styles.flex}><Field label="İl" value={address.city} onChange={(value) => setAddress({ ...address, city: value })} maxLength={100} disabled={busy} /></View>
              <View style={styles.flex}><Field label="İlçe" value={address.district} onChange={(value) => setAddress({ ...address, district: value })} maxLength={100} disabled={busy} /></View>
            </View>
            <Field label="Posta kodu" value={address.postalCode} onChange={(value) => setAddress({ ...address, postalCode: value })} keyboard="number-pad" maxLength={16} disabled={busy} />
            <AppButton label={showCoordinates ? "Koordinat alanlarını gizle" : "Koordinatları elle gir"} variant="ghost" disabled={busy} onPress={() => setShowCoordinates((value) => !value)} />
            {showCoordinates ? <View style={styles.fieldRow}>
              <View style={styles.flex}><Field label="Enlem" value={address.latitude} onChange={(value) => setAddress({ ...address, latitude: value })} keyboard="decimal-pad" maxLength={16} disabled={busy} /></View>
              <View style={styles.flex}><Field label="Boylam" value={address.longitude} onChange={(value) => setAddress({ ...address, longitude: value })} keyboard="decimal-pad" maxLength={16} disabled={busy} /></View>
            </View> : null}
          </View> : null}

          {business && step === 2 ? <View style={styles.card}>
            <View style={styles.upload}>
              <View style={styles.uploadIcon}><ImagePlus size={24} color={theme.colors.primary} /></View>
              <Text style={styles.groupTitle}>İşletme fotoğrafı ekle</Text>
              <Text style={styles.uploadNote}>İnceleme için en az 1 fotoğraf gerekli.</Text>
              <Text style={styles.uploadNote}>Dosya başına en fazla 15 MB. Fotoğraflar yüklenirken otomatik küçültülür.</Text>
              <AppButton label="Fotoğraf seç" variant="secondary" disabled={busy || state.totalImages >= 50} onPress={() => void chooseImage()} />
            </View>
            {processing ? <LoadingState label="Fotoğraf hazırlanıyor..." /> : null}
            {image ? <View style={styles.photo}>
              <Image source={{ uri: image.uri }} style={styles.preview} alt="Yüklenmeden önce seçilen fotoğraf" />
              <Text style={styles.note}>{business.status === "published" ? "Eklediğin fotoğraf yayındaki işletme profilinde görünür." : "Fotoğraf işletme galerisine kaydedilecek."}</Text>
              <View style={styles.fieldRow}>
                <AppButton label="Fotoğrafı ekle" variant="secondary" style={styles.flex} busy={busy} onPress={() => savePhoto()} />
                <AppButton label="Seçimi kaldır" variant="ghost" disabled={busy} onPress={() => setImage(null)} />
              </View>
            </View> : null}
            <Text style={styles.label}>Kapak ve galeri · {state.totalImages} / 50 fotoğraf</Text>
            {state.images.map((item) => <View key={item.id} style={styles.photo}>
              <Image source={{ uri: item.url }} style={styles.preview} alt={item.altText} />
              <Text style={styles.label}>{item.kind === "cover" ? "Kapak görseli" : item.kind === "logo" ? "Logo" : "Galeri görseli"}</Text>
              {item.kind !== "cover" ? <AppButton label="Kapak olarak seç" variant="secondary" disabled={busy} onPress={() => save({ action: "cover", id: item.id, expectedCoverIds: state.coverIds })} /> : null}
            </View>)}
            <View style={styles.wrap}>
              {state.imageOffset > 0 ? <AppButton label="Önceki fotoğraflar" variant="ghost" disabled={busy || dirty} onPress={() => setImageOffset(state.imageOffset - 25)} /> : null}
              {state.hasMoreImages ? <AppButton label="Sonraki fotoğraflar" variant="ghost" disabled={busy || dirty} onPress={() => setImageOffset(state.imageOffset + 25)} /> : null}
            </View>
          </View> : null}

          {business && step === 3 ? <View style={styles.card}>
            <Text style={styles.groupTitle}>Yayın öncesi kontrol listesi</Text>
            {readiness.map(([label, done]) => <View key={label} style={styles.checkRow}>
              {done ? <Check size={18} color={theme.colors.success} /> : <Circle size={16} color={theme.colors.muted} />}
              <Text style={styles.label} accessibilityLabel={`${label}, ${done ? "tamamlandı" : "eksik"}`}>{label}</Text>
            </View>)}
            <Text style={styles.note}>{business.status === "published" ? "İşletmen yayında. Yaptığın değişiklikler işletme profiline uygulanır." : business.status === "pending_review" ? "İşletmen incelemede. Sonucu işletme panelinden takip edebilirsin." : "Çalışma saatleri, hizmetler, ekip ve randevu ayarlarını işletme panelinde tamamlayabilirsin."}</Text>
            {dirty ? <Text style={styles.note}>Kaydedilmemiş değişiklikler var. İlgili adıma geri dönüp kaydet.</Text> : null}
            <AppButton label="İşletme panelini aç" variant="secondary" disabled={busy || dirty} onPress={() => router.push({ pathname: "/manage/[section]", params: { section: "settings", businessId: business.id, branchId: business.branchId } })} />
          </View> : null}

          {business ? <AppButton label="Güncel kurulum kaydını yükle" variant="ghost" disabled={busy} onPress={requestReload} /> : null}
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <View style={styles.column}>
          {displayedError ? <Text accessibilityRole="alert" style={styles.error}>{displayedError}</Text> : null}
          {message ? <Text accessibilityRole="alert" style={styles.success}>{message}</Text> : null}
          <View style={styles.footerActions}>
            {business && step > 0 ? <AppButton label="Geri" variant="secondary" disabled={busy} onPress={goBack} /> : null}
            <AppButton label={nextLabel} accessibilityLabel={nextLabel} style={styles.flex} busy={busy} disabled={reviewUnavailable} onPress={isReview ? requestReview : goForward} />
          </View>
        </View>
      </View>
    </KeyboardAvoidingView>
  </Screen>;
}

const styles = StyleSheet.create({
  shell: { backgroundColor: "#F8F7FC" },
  flex: { flex: 1, minWidth: 0 },
  content: { padding: 20, paddingBottom: 24 },
  column: { width: "100%", maxWidth: 680, alignSelf: "center", gap: 14 },
  summary: { flexDirection: "row", alignItems: "center", gap: 12 },
  summaryText: { flex: 1, minWidth: 0, gap: 4 },
  eyebrow: { color: theme.colors.primaryDark, fontWeight: "700", fontSize: 12, letterSpacing: 0.25 },
  businessName: { color: theme.colors.muted, fontSize: 13, lineHeight: 18 },
  status: { paddingHorizontal: 10, paddingVertical: 5, backgroundColor: "#EDE8FC", color: theme.colors.primaryDark, fontSize: 11, fontWeight: "600", borderRadius: 12, overflow: "hidden" },
  close: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: "#EEEAF7" },
  progress: { flexDirection: "row", gap: 6 },
  segment: { flex: 1, height: 4, backgroundColor: "#E7E2F2", borderRadius: 4 },
  completedSegment: { backgroundColor: theme.colors.primary },
  headingBlock: { gap: 5, marginTop: 4 },
  heading: { color: "#272238", fontSize: 26, fontWeight: "700", lineHeight: 33, letterSpacing: -0.5 },
  note: { color: theme.colors.muted, fontSize: 13, lineHeight: 20 },
  label: { color: theme.colors.text, fontSize: 14, fontWeight: "600" },
  field: { gap: 7 },
  input: { minHeight: 48, paddingHorizontal: 12, paddingVertical: 10, borderWidth: 1, borderColor: "#E4E0EC", backgroundColor: "#FFF", borderRadius: 12, fontSize: 15, color: theme.colors.text },
  focusedInput: { borderColor: theme.colors.primary },
  webInput: { outlineWidth: 0, outlineColor: "transparent" },
  multiline: { minHeight: 94, textAlignVertical: "top" },
  card: { padding: 14, gap: 14, backgroundColor: "#FFF", borderWidth: 1, borderColor: "#EAE6F2", borderRadius: 18 },
  group: { gap: 13, marginTop: 4, borderTopWidth: 1, borderTopColor: "#EBE7F3", paddingTop: 14 },
  groupTitle: { color: theme.colors.text, fontSize: 16, fontWeight: "700" },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  fieldRow: { flexDirection: "row", gap: 9, alignItems: "center" },
  mapHint: { flexDirection: "row", alignItems: "center", gap: 8, padding: 10, borderRadius: 10, backgroundColor: theme.colors.primarySoft },
  mapHintText: { flex: 1, color: "#55449B", fontSize: 12, lineHeight: 17 },
  upload: { alignItems: "center", padding: 16, gap: 8, borderRadius: 15, borderWidth: 1, borderStyle: "dashed", borderColor: "#CFC0F5", backgroundColor: "#FAF8FF" },
  uploadIcon: { padding: 9, borderRadius: 12, backgroundColor: theme.colors.primarySoft },
  uploadNote: { color: theme.colors.muted, textAlign: "center", fontSize: 12, lineHeight: 18 },
  photo: { gap: 9, padding: 9, borderRadius: 13, backgroundColor: "#FAF9FC", borderWidth: 1, borderColor: "#EBE7F2" },
  preview: { width: "100%", height: 190, borderRadius: 9, backgroundColor: theme.colors.border },
  checkRow: { flexDirection: "row", gap: 9, alignItems: "center", paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: "#F1EDF7" },
  footer: { paddingHorizontal: 20, paddingTop: 12, backgroundColor: "#FFF", borderTopWidth: 1, borderTopColor: "#EAE6F2" },
  footerActions: { flexDirection: "row", gap: 10, alignItems: "center" },
  error: { color: theme.colors.danger, backgroundColor: "#FFF1F2", borderRadius: 9, padding: 8, fontSize: 13, lineHeight: 18 },
  success: { color: theme.colors.success, backgroundColor: theme.colors.successSoft, borderRadius: 9, padding: 8, fontSize: 13, lineHeight: 18 },
});
