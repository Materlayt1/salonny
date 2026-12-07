export type AccountDeletionStatus = {
  id: string;
  status: "requested" | "processing" | "completed" | "rejected";
  requestedAt: string;
};

export const accountDeletionStatusLabels = {
  requested: "İnceleme bekliyor",
  processing: "İşleme alındı",
  completed: "Tamamlandı",
  rejected: "Talep reddedildi",
} satisfies Record<AccountDeletionStatus["status"], string>;

export function isOpenAccountDeletion(status?: AccountDeletionStatus["status"]) {
  return status === "requested" || status === "processing";
}
