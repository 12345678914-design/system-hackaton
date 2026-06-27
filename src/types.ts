export type UserRole = "admin" | "doctor" | "patient";

export interface UserSession {
  dni: string;
  name: string;
  role: UserRole;
  email: string;
  phone?: string;
  speciality?: string;
  branchId?: string;
}

export interface ClinicalRecord {
  id: string;
  date: string;
  patientDni: string;
  doctorDni: string;
  doctorName: string;
  diagnosis: string;
  treatment: string;
  notes: string;
  vitals?: {
    bp: string;     // Blood Pressure (e.g. 120/80)
    hr: string;     // Heart Rate (e.g. 72 bpm)
    temp: string;   // Temperature (e.g. 36.5°C)
    weight: string; // Weight (e.g. 70kg)
  };
}

export interface Branch {
  id: string;
  name: string;
  address: string;
  phone: string;
  mapCoords: { lat: number; lng: number };
  status: "normal" | "warning" | "danger";
  patientCount: number;
  delayMinutes: number;
}

export interface Appointment {
  id: string;
  patientDni: string;
  patientName: string;
  doctorDni: string;
  doctorName: string;
  branchId: string;
  date: string; // YYYY-MM-DD
  originalTime: string; // HH:MM
  scheduledTime: string; // HH:MM
  status: "pending" | "scheduled" | "checked-in" | "waiting" | "in-consultation" | "completed" | "delayed" | "postponed";
  delayMinutes: number;
  priority: "normal" | "urgent" | "immediate";
  reason: string;
  notes?: string;
  vitalsRegistered?: boolean;
}

export interface ChatMessage {
  id: string;
  fromDni: string;
  toDni: string;
  text: string;
  timestamp: string; // ISO string
  isAi?: boolean;
}

export interface SystemNotification {
  id: string;
  type: "alert" | "emergency" | "delay" | "general";
  title: string;
  body: string;
  timestamp: string;
  targetDni?: string; // Optional target user (DNI) or "all_doctors", "all_patients"
  read: boolean;
}

export interface DelayRiskAnalysis {
  riskScore: number; // 0-100
  impactScore: number; // 1-10
  affectedPatientsCount: number;
  averageWaitTimeMinutes: number;
  predictedTimeline: {
    hour: string;
    plannedCount: number;
    predictedCount: number;
  }[];
}
