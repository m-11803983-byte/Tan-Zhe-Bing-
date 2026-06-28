export interface Reminder {
  id: string;
  name: string;
  dosage: string;
  time: string; // HH:MM
  days: string[]; // ["Mon", "Tue", ...]
  instructions: string;
  active: boolean;
  timezone: string;
  lastNotifiedDate: string | null;
  snoozedUntil: number | null;
}

export interface MedicineLog {
  id: string;
  reminderId: string;
  name: string;
  dosage: string;
  time: string;
  actionAt: number;
  status: "taken" | "snoozed" | "missed";
}
