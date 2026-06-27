import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import OpenAI from "openai";
import * as dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";

dotenv.config();

// ==========================================
// SUPABASE CLIENT
// ==========================================
const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_ANON_KEY!
);
console.log("[Supabase] Cliente inicializado →", process.env.SUPABASE_URL);

// Initialize Groq (free tier, OpenAI-compatible)
const openaiApiKey = process.env.GROQ_API_KEY || "";
const ai = new OpenAI({
  apiKey: openaiApiKey,
  baseURL: "https://api.groq.com/openai/v1",
});

const app = express();
app.use(express.json());
const PORT = 3000;

// ==========================================
// TYPE CONVERTERS (DB snake_case ↔ API camelCase)
// ==========================================

function fromDbUser(r: any) {
  return { dni: r.dni, name: r.name, role: r.role, email: r.email, phone: r.phone, speciality: r.speciality, branchId: r.branch_id, status: r.status };
}

function fromDbBranch(r: any) {
  return { id: r.id, name: r.name, address: r.address, phone: r.phone, mapCoords: { lat: r.map_lat, lng: r.map_lng }, status: r.status, patientCount: r.patient_count, delayMinutes: r.delay_minutes };
}

function fromDbAppointment(r: any) {
  return { id: r.id, patientDni: r.patient_dni, patientName: r.patient_name, doctorDni: r.doctor_dni, doctorName: r.doctor_name, branchId: r.branch_id, date: r.date, originalTime: r.original_time, scheduledTime: r.scheduled_time, status: r.status, delayMinutes: r.delay_minutes, priority: r.priority, reason: r.reason, notes: r.notes, vitalsRegistered: r.vitals_registered };
}

function fromDbClinicalRecord(r: any) {
  return { id: r.id, date: r.date, patientDni: r.patient_dni, doctorDni: r.doctor_dni, doctorName: r.doctor_name, diagnosis: r.diagnosis, treatment: r.treatment, notes: r.notes, vitals: (r.vitals_bp ? { bp: r.vitals_bp, hr: r.vitals_hr, temp: r.vitals_temp, weight: r.vitals_weight } : undefined) };
}

function fromDbNotification(r: any) {
  return { id: r.id, type: r.type, title: r.title, body: r.body, timestamp: r.timestamp, targetDni: r.target_dni, read: r.read };
}

function fromDbChatMessage(r: any) {
  return { id: r.id, fromDni: r.from_dni, toDni: r.to_dni, text: r.text, timestamp: r.timestamp, isAi: r.is_ai };
}

// ==========================================
// SEED DATA (cargado si las tablas están vacías)
// ==========================================
async function seedDatabase() {
  // Verificar que el schema sea correcto antes de hacer seed
  const schemaCheck = await supabase.from("users").insert([{ dni: "__schema_check__", name: "x", role: "patient", password: "x", speciality: "x", branch_id: "x" }]);
  await supabase.from("users").delete().eq("dni", "__schema_check__");
  if (schemaCheck.error && schemaCheck.error.message.includes("Could not find")) {
    console.error("\n╔══════════════════════════════════════════════════════╗");
    console.error("║  SCHEMA INCORRECTO EN SUPABASE — Acción requerida   ║");
    console.error("╠══════════════════════════════════════════════════════╣");
    console.error("║  Las tablas en Supabase tienen columnas diferentes.  ║");
    console.error("║  Debes ejecutar supabase_schema.sql en:              ║");
    console.error("║  Supabase Dashboard → SQL Editor → Run               ║");
    console.error("╚══════════════════════════════════════════════════════╝\n");
    return;
  }

  const { count, error: countErr } = await supabase.from("users").select("*", { count: "exact", head: true });
  if (countErr) {
    console.error("[Seed] Error al verificar tabla users:", countErr.message);
    return;
  }
  if (count && count > 0) {
    console.log(`[Seed] Tablas ya tienen datos (${count} usuarios). Saltando seed.`);
    return;
  }

  console.log("[Seed] Insertando datos iniciales en Supabase...");

  const inserts: Array<{ table: string; rows: any[] }> = [
    {
      table: "users",
      rows: [
        { dni: "00000001", name: "Administrador General Vivanco", role: "admin", email: "admin@clinicavivanco.com", phone: "+51 900100200", password: "123" },
        { dni: "10000001", name: "Dr. Mateo Vivanco", role: "doctor", email: "mateo.vivanco@clinica.com", phone: "+51 944333222", speciality: "Cardiología", branch_id: "b1", status: "active", password: "123" },
        { dni: "10000002", name: "Dra. Sofía Valenzuela", role: "doctor", email: "sofia.valenzuela@clinica.com", phone: "+51 933222111", speciality: "Pediatría", branch_id: "b2", status: "active", password: "123" },
        { dni: "10000003", name: "Dr. Carlos Mendoza", role: "doctor", email: "carlos.mendoza@clinica.com", phone: "+51 922111000", speciality: "Traumatología", branch_id: "b1", status: "emergency", password: "123" },
        { dni: "70000001", name: "Juan Carlos Pérez Luna", role: "patient", email: "juan.perez@gmail.com", phone: "+51 987654321", password: "123" },
        { dni: "70000002", name: "María Elena Castro Valdivia", role: "patient", email: "maria.castro@gmail.com", phone: "+51 912345678", password: "123" },
        { dni: "70000003", name: "Ricardo Alarcón Ríos", role: "patient", email: "ricardo.alarcon@gmail.com", phone: "+51 999888777", password: "123" },
      ],
    },
    {
      table: "branches",
      rows: [
        { id: "b1", name: "Sede San Isidro", address: "Av. Javier Prado Este 1105", phone: "+51 1 5002010", map_lat: -12.0886, map_lng: -77.0268, status: "normal", patient_count: 24, delay_minutes: 0 },
        { id: "b2", name: "Sede Miraflores", address: "Av. Larco 740, Miraflores", phone: "+51 1 5002020", map_lat: -12.1221, map_lng: -77.0305, status: "warning", patient_count: 41, delay_minutes: 25 },
        { id: "b3", name: "Sede Surco", address: "Av. Primavera 1280, Surco", phone: "+51 1 5002030", map_lat: -12.1124, map_lng: -76.9856, status: "danger", patient_count: 18, delay_minutes: 45 },
      ],
    },
    {
      table: "appointments",
      rows: [
        { id: "a1", patient_dni: "70000001", patient_name: "Juan Carlos Pérez Luna", doctor_dni: "10000001", doctor_name: "Dr. Mateo Vivanco", branch_id: "b1", date: new Date().toISOString().split("T")[0], original_time: "09:00", scheduled_time: "09:00", status: "completed", delay_minutes: 0, priority: "normal", reason: "Chequeo rutinario de presión arterial.", vitals_registered: true },
        { id: "a2", patient_dni: "70000002", patient_name: "María Elena Castro Valdivia", doctor_dni: "10000001", doctor_name: "Dr. Mateo Vivanco", branch_id: "b1", date: new Date().toISOString().split("T")[0], original_time: "11:00", scheduled_time: "11:45", status: "waiting", delay_minutes: 45, priority: "urgent", reason: "Taquicardia leve y dolor de cabeza.", vitals_registered: true },
        { id: "a3", patient_dni: "70000003", patient_name: "Ricardo Alarcón Ríos", doctor_dni: "10000003", doctor_name: "Dr. Carlos Mendoza", branch_id: "b1", date: new Date().toISOString().split("T")[0], original_time: "12:00", scheduled_time: "12:00", status: "checked-in", delay_minutes: 0, priority: "normal", reason: "Control post-operatorio de rodilla izquierda.", vitals_registered: false },
      ],
    },
    {
      table: "clinical_records",
      rows: [
        { id: "cr1", date: "2026-03-10", patient_dni: "70000001", doctor_dni: "10000001", doctor_name: "Dr. Mateo Vivanco", diagnosis: "Hipertensión controlada", treatment: "Losartán 50mg diario.", notes: "Presión registrada: 122/81 mmHg.", vitals_bp: "122/81", vitals_hr: "74", vitals_temp: "36.4", vitals_weight: "78" },
        { id: "cr2", date: "2026-05-15", patient_dni: "70000002", doctor_dni: "10000001", doctor_name: "Dr. Mateo Vivanco", diagnosis: "Arritmia sinusal leve", treatment: "Propranolol 10mg condicional.", notes: "Evitar cafeína.", vitals_bp: "135/85", vitals_hr: "88", vitals_temp: "36.2", vitals_weight: "62" },
      ],
    },
    {
      table: "notifications",
      rows: [
        { id: "n1", type: "alert", title: "Retraso en Cardiología", body: "Sede San Isidro reporta retraso de +45 minutos.", timestamp: new Date().toISOString(), read: false },
        { id: "n2", type: "emergency", title: "Código Rojo en Traumatología", body: "Paciente Ricardo Alarcón requiere asistencia urgente.", timestamp: new Date().toISOString(), read: false },
      ],
    },
    {
      table: "chat_messages",
      rows: [
        { id: "m1", from_dni: "10000001", to_dni: "70000002", text: "Hola Sra. María, ¿cómo se ha sentido hoy con el nuevo horario?", timestamp: new Date(Date.now() - 3600000).toISOString() },
        { id: "m2", from_dni: "70000002", to_dni: "10000001", text: "Buenas tardes doctor Mateo, todavía me canso al caminar pero la presión está bien.", timestamp: new Date(Date.now() - 1800000).toISOString() },
      ],
    },
  ];

  for (const { table, rows } of inserts) {
    const { error: insertErr } = await supabase.from(table).insert(rows);
    if (insertErr) {
      console.error(`[Seed] Error en tabla '${table}': ${insertErr.message}`);
    } else {
      console.log(`[Seed] ✓ ${table} (${rows.length} filas)`);
    }
  }

  console.log("[Seed] Completado.");
}

// ==========================================
// DNI LOOKUP DATA
// ==========================================
const DECOLECTA_DNI_DB: Record<string, { name: string; email: string; phone: string; birthDate: string; gender: "M" | "F" }> = {
  "70000001": { name: "Juan Carlos Pérez Luna", email: "juan.perez@gmail.com", phone: "+51 987654321", birthDate: "1994-04-12", gender: "M" },
  "70000002": { name: "María Elena Castro Valdivia", email: "maria.castro@gmail.com", phone: "+51 912345678", birthDate: "1948-11-20", gender: "F" },
  "70000003": { name: "Ricardo Alarcón Ríos", email: "ricardo.alarcon@gmail.com", phone: "+51 999888777", birthDate: "1981-08-05", gender: "M" },
  "10000001": { name: "Dr. Mateo Vivanco", email: "mateo.vivanco@clinica.com", phone: "+51 944333222", birthDate: "1978-06-15", gender: "M" },
  "10000002": { name: "Dra. Sofía Valenzuela", email: "sofia.valenzuela@clinica.com", phone: "+51 933222111", birthDate: "1985-10-22", gender: "F" },
  "10000003": { name: "Dr. Carlos Mendoza", email: "carlos.mendoza@clinica.com", phone: "+51 922111000", birthDate: "1980-03-04", gender: "M" },
};

const NOMBRES_M = ["Carlos", "Luis", "Jorge", "Mateo", "Ricardo", "Alejandro", "Jose", "Diego", "Hugo", "Gustavo"];
const NOMBRES_F = ["Sofía", "María", "Ana", "Lucía", "Elena", "Rosa", "Gabriela", "Camila", "Carmen", "Isabel"];
const APELLIDOS = ["Vivanco", "Mendoza", "Castro", "Valenzuela", "Pérez", "Luna", "Ríos", "Torres", "Alarcón", "Quispe", "Flores", "Sánchez", "Guerrero"];

function generateRandomPeruvianIdentity(dni: string) {
  const isFemale = parseInt(dni.charAt(dni.length - 1)) % 2 === 0;
  const fn = isFemale ? NOMBRES_F[Math.floor(Math.random() * NOMBRES_F.length)] : NOMBRES_M[Math.floor(Math.random() * NOMBRES_M.length)];
  const sn = isFemale ? NOMBRES_F[(Math.floor(Math.random() * NOMBRES_F.length) + 3) % NOMBRES_F.length] : NOMBRES_M[(Math.floor(Math.random() * NOMBRES_M.length) + 3) % NOMBRES_M.length];
  const fl = APELLIDOS[Math.floor(Math.random() * APELLIDOS.length)];
  const sl = APELLIDOS[(Math.floor(Math.random() * APELLIDOS.length) + 2) % APELLIDOS.length];
  const name = `${fn} ${sn} ${fl} ${sl}`;
  return { name, email: `${fn.toLowerCase()}.${fl.toLowerCase()}@gmail.com`, phone: `+51 9${Math.floor(10000000 + Math.random() * 90000000)}`, birthDate: `19${Math.floor(50 + Math.random() * 50)}-${String(Math.floor(1 + Math.random() * 12)).padStart(2, "0")}-${String(Math.floor(1 + Math.random() * 28)).padStart(2, "0")}`, gender: (isFemale ? "F" : "M") as "M" | "F" };
}

// ==========================================
// REST API ENDPOINTS
// ==========================================

// 1. DNI Lookup — integración real con RENIEC vía API Decolecta
app.get("/api/dni/lookup/:dni", async (req, res) => {
  const { dni } = req.params;
  if (!dni || dni.length !== 8) return res.status(400).json({ error: "El DNI debe tener exactamente 8 caracteres numéricos." });

  // Usuarios del sistema (seed) — retornar sin consultar API externa
  const cached = DECOLECTA_DNI_DB[dni];
  if (cached) return res.json({ success: true, dni, ...cached, source: "cached" });

  // Consultar RENIEC vía Decolecta API
  const apiKey = process.env.RENIEC_API_KEY || "sk_16786.4j7LgtQzdIRHVBbKvpUz2JkNPT0fNzhm";
  try {
    const reniecRes = await fetch(`https://api.decolecta.com/v1/reniec/dni?numero=${dni}`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (reniecRes.ok) {
      const r = await reniecRes.json();
      if (r.document_number || r.full_name) {
        const firstName = (r.first_name || "").trim();
        const firstLastName = (r.first_last_name || "").trim();
        const secondLastName = (r.second_last_name || "").trim();
        const fullName = r.full_name || `${firstName} ${firstLastName} ${secondLastName}`.trim();
        const fnSlug = firstName.split(" ")[0].toLowerCase().replace(/[^a-z]/gi, "");
        const flSlug = firstLastName.toLowerCase().replace(/[^a-z]/gi, "");
        const generated = generateRandomPeruvianIdentity(dni);
        return res.json({
          success: true, dni,
          name: fullName,
          email: `${fnSlug}.${flSlug}@gmail.com`,
          phone: generated.phone,
          firstName, firstLastName, secondLastName, fullName,
          source: "reniec_api",
        });
      }
    }
  } catch (err) {
    console.error("[RENIEC] Error al consultar API:", err);
  }

  // Fallback: identidad generada localmente
  return res.json({ success: true, dni, ...generateRandomPeruvianIdentity(dni), source: "generated" });
});

// 2. Login
app.post("/api/auth/login", async (req, res) => {
  const { dni, password } = req.body;
  if (!dni || !password) return res.status(400).json({ error: "DNI y contraseña requeridos." });

  const { data: user } = await supabase.from("users").select("*").eq("dni", dni).single();

  if (!user) {
    const lookup = DECOLECTA_DNI_DB[dni] || generateRandomPeruvianIdentity(dni);
    const newUser = { dni, name: lookup.name, role: "patient", email: lookup.email, phone: lookup.phone, password: "123" };
    await supabase.from("users").insert([newUser]);
    return res.json({ success: true, session: fromDbUser(newUser) });
  }

  const storedPassword = user.password || "123";
  if (password !== storedPassword) return res.status(401).json({ error: "Contraseña incorrecta." });

  return res.json({ success: true, session: fromDbUser(user) });
});

// 3. Register
app.post("/api/auth/register", async (req, res) => {
  const { dni, password, name, email, phone, role, speciality, branchId } = req.body;
  if (!dni || !password) return res.status(400).json({ error: "DNI y contraseña requeridos." });

  const { data: existing } = await supabase.from("users").select("dni").eq("dni", dni).single();
  if (existing) return res.status(400).json({ error: "Este DNI ya está registrado en el sistema." });

  const newUser = { dni, name, role: role || "patient", email, phone, speciality, branch_id: branchId, password };
  await supabase.from("users").insert([newUser]);

  return res.json({ success: true, session: fromDbUser({ ...newUser, branch_id: branchId }) });
});

// 4. Full DB snapshot (polling for real-time sync)
app.get("/api/db", async (_req, res) => {
  const [usersRes, branchesRes, appointmentsRes, recordsRes, notifRes, chatRes] = await Promise.all([
    supabase.from("users").select("*"),
    supabase.from("branches").select("*"),
    supabase.from("appointments").select("*").order("date").order("original_time"),
    supabase.from("clinical_records").select("*").order("date", { ascending: false }),
    supabase.from("notifications").select("*").order("timestamp", { ascending: false }),
    supabase.from("chat_messages").select("*").order("timestamp"),
  ]);

  res.json({
    users: (usersRes.data || []).map(fromDbUser),
    branches: (branchesRes.data || []).map(fromDbBranch),
    appointments: (appointmentsRes.data || []).map(fromDbAppointment),
    clinicalRecords: (recordsRes.data || []).map(fromDbClinicalRecord),
    notifications: (notifRes.data || []).map(fromDbNotification),
    chatMessages: (chatRes.data || []).map(fromDbChatMessage),
  });
});

// 5. Create appointment
app.post("/api/appointments/create", async (req, res) => {
  const { patientDni, patientName, doctorDni, originalTime, date, reason, priority, branchId } = req.body;

  const { data: doctor } = await supabase.from("users").select("name").eq("dni", doctorDni).single();
  const doctorName = doctor?.name || "Médico Vivanco";

  const newAppt = { id: `a${Date.now()}`, patient_dni: patientDni, patient_name: patientName, doctor_dni: doctorDni, doctor_name: doctorName, branch_id: branchId || "b1", date: date || new Date().toISOString().split("T")[0], original_time: originalTime, scheduled_time: originalTime, status: "scheduled", delay_minutes: 0, priority: priority || "normal", reason: reason || "Consulta General", vitals_registered: false };

  await supabase.from("appointments").insert([newAppt]);
  await supabase.from("notifications").insert([{ id: `n${Date.now()}`, type: "general", title: "Nueva Cita Agendada", body: `Cita registrada para ${patientName} con el ${doctorName} a las ${originalTime}.`, timestamp: new Date().toISOString(), read: false }]);

  res.json({ success: true, appointment: fromDbAppointment(newAppt) });
});

// 5b. Update appointment
app.post("/api/appointments/update", async (req, res) => {
  const { id, patientDni, patientName, doctorDni, originalTime, date, reason, priority, branchId, status } = req.body;

  const { data: appt } = await supabase.from("appointments").select("*").eq("id", id).single();
  if (!appt) return res.status(404).json({ error: "Cita no encontrada." });

  const { data: doctor } = await supabase.from("users").select("name").eq("dni", doctorDni || appt.doctor_dni).single();
  const doctorName = doctor?.name || appt.doctor_name;

  const updates = { patient_dni: patientDni || appt.patient_dni, patient_name: patientName || appt.patient_name, doctor_dni: doctorDni || appt.doctor_dni, doctor_name: doctorName, original_time: originalTime || appt.original_time, scheduled_time: originalTime || appt.scheduled_time, date: date || appt.date, reason: reason || appt.reason, priority: priority || appt.priority, branch_id: branchId || appt.branch_id, status: status || appt.status };

  const { data: updated } = await supabase.from("appointments").update(updates).eq("id", id).select().single();
  res.json({ success: true, appointment: fromDbAppointment(updated) });
});

// 5c. Delete appointment
app.post("/api/appointments/delete", async (req, res) => {
  const { id } = req.body;
  const { error } = await supabase.from("appointments").delete().eq("id", id);
  if (error) return res.status(404).json({ error: "Cita no encontrada." });
  res.json({ success: true });
});

// 6. Postpone appointment
app.post("/api/appointments/postpone", async (req, res) => {
  const { appointmentId, minutes } = req.body;
  const { data: appt } = await supabase.from("appointments").select("*").eq("id", appointmentId).single();
  if (!appt) return res.status(404).json({ error: "Cita no encontrada." });

  const newDelay = (appt.delay_minutes || 0) + minutes;
  const [h, m] = appt.original_time.split(":").map(Number);
  const total = h * 60 + m + newDelay;
  const scheduledTime = `${String(Math.floor(total / 60) % 24).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;

  const { data: updated } = await supabase.from("appointments").update({ delay_minutes: newDelay, status: "delayed", scheduled_time: scheduledTime }).eq("id", appointmentId).select().single();

  await supabase.from("notifications").insert([{ id: `n${Date.now()}`, type: "delay", title: "Cita Reprogramada", body: `La cita de ${appt.patient_name} se ha pospuesto +${minutes} min. Nueva hora: ${scheduledTime}.`, timestamp: new Date().toISOString(), target_dni: appt.patient_dni, read: false }]);

  res.json({ success: true, appointment: fromDbAppointment(updated) });
});

// 7. Update appointment status
app.post("/api/appointments/update-status", async (req, res) => {
  const { appointmentId, status } = req.body;
  const { data: updated, error } = await supabase.from("appointments").update({ status }).eq("id", appointmentId).select().single();
  if (error) return res.status(404).json({ error: "Cita no encontrada." });

  if (status === "in-consultation") {
    const { data: appt } = await supabase.from("appointments").select("doctor_dni").eq("id", appointmentId).single();
    if (appt) await supabase.from("users").update({ status: "active" }).eq("dni", appt.doctor_dni);
  }

  res.json({ success: true, appointment: fromDbAppointment(updated) });
});

// 8. Register vitals
app.post("/api/appointments/add-vitals", async (req, res) => {
  const { appointmentId, bp, hr, temp, weight } = req.body;
  const { data: appt } = await supabase.from("appointments").select("*").eq("id", appointmentId).single();
  if (!appt) return res.status(404).json({ error: "Cita no encontrada." });

  await supabase.from("appointments").update({ vitals_registered: true }).eq("id", appointmentId);

  const { data: existing } = await supabase.from("clinical_records").select("id").eq("patient_dni", appt.patient_dni).eq("date", appt.date).single();

  if (existing) {
    await supabase.from("clinical_records").update({ vitals_bp: bp, vitals_hr: hr, vitals_temp: temp, vitals_weight: weight }).eq("id", existing.id);
  } else {
    await supabase.from("clinical_records").insert([{ id: `cr${Date.now()}`, date: appt.date, patient_dni: appt.patient_dni, doctor_dni: appt.doctor_dni, doctor_name: appt.doctor_name, diagnosis: "En espera / Triaje completado", treatment: "Sintomático", notes: "Triaje realizado por recepción.", vitals_bp: bp, vitals_hr: hr, vitals_temp: temp, vitals_weight: weight }]);
  }

  const { data: updatedAppt } = await supabase.from("appointments").select("*").eq("id", appointmentId).single();
  res.json({ success: true, appointment: fromDbAppointment(updatedAppt) });
});

// 9. Add clinical record
app.post("/api/clinical-records/add", async (req, res) => {
  const { patientDni, doctorDni, diagnosis, treatment, notes, bp, hr, temp, weight } = req.body;

  const { data: doctor } = await supabase.from("users").select("name").eq("dni", doctorDni).single();
  const doctorName = doctor?.name || "Médico Vivanco";

  const newRecord = { id: `cr${Date.now()}`, date: new Date().toISOString().split("T")[0], patient_dni: patientDni, doctor_dni: doctorDni, doctor_name: doctorName, diagnosis, treatment, notes, vitals_bp: bp || null, vitals_hr: hr || null, vitals_temp: temp || null, vitals_weight: weight || null };

  await supabase.from("clinical_records").insert([newRecord]);
  await supabase.from("appointments").update({ status: "completed" }).eq("patient_dni", patientDni).eq("doctor_dni", doctorDni).neq("status", "completed");

  res.json({ success: true, record: fromDbClinicalRecord(newRecord) });
});

// 10. Notify patients (AI alert)
app.post("/api/notifications/notify-patients", async (req, res) => {
  const { messageText, reason } = req.body;

  await supabase.from("appointments").update({ status: "delayed" }).in("status", ["waiting", "scheduled"]);

  const notif = { id: `n${Date.now()}`, type: "alert", title: "AI Delay Alert: Notificaciones Enviadas", body: `Alerta masiva enviada a pacientes por: ${reason || "Conflicto de agendas"}. Mensaje: "${messageText}"`, timestamp: new Date().toISOString(), read: false };
  await supabase.from("notifications").insert([notif]);

  res.json({ success: true, notification: fromDbNotification(notif) });
});

// 10b. Update user
app.post("/api/users/update", async (req, res) => {
  const { dni, name, email, phone, role, speciality, branchId, password } = req.body;
  if (!dni) return res.status(400).json({ error: "DNI requerido." });

  const updates: any = {};
  if (name) updates.name = name;
  if (email) updates.email = email;
  if (phone) updates.phone = phone;
  if (role) updates.role = role;
  if (speciality !== undefined) updates.speciality = speciality;
  if (branchId !== undefined) updates.branch_id = branchId;
  if (password) updates.password = password;

  const { data: updated, error } = await supabase.from("users").update(updates).eq("dni", dni).select().single();
  if (error) return res.status(404).json({ error: "Usuario no encontrado." });

  return res.json({ success: true, user: fromDbUser(updated) });
});

// 10c. Delete user
app.post("/api/users/delete", async (req, res) => {
  const { dni } = req.body;
  if (!dni) return res.status(400).json({ error: "DNI requerido." });
  const { error } = await supabase.from("users").delete().eq("dni", dni);
  if (error) return res.status(404).json({ error: "Usuario no encontrado." });
  return res.json({ success: true });
});

// 11. Mark notification read
app.post("/api/notifications/read", async (req, res) => {
  const { notificationId } = req.body;
  await supabase.from("notifications").update({ read: true }).eq("id", notificationId);
  res.json({ success: true });
});

// 12. Send chat message
app.post("/api/chat/send", async (req, res) => {
  const { fromDni, toDni, text } = req.body;
  const newMsg = { id: `m${Date.now()}`, from_dni: fromDni, to_dni: toDni, text, timestamp: new Date().toISOString(), is_ai: false };
  await supabase.from("chat_messages").insert([newMsg]);
  res.json({ success: true, message: fromDbChatMessage(newMsg) });
});

// ==========================================
// GEMINI AI COPILOT
// ==========================================

function buildFallbackAnalysisMessages(doctorName: string, appointments: any[], branches: any[]) {
  const firstName = doctorName.split(" ")[0];
  const delayed = appointments.filter((a: any) => a.delayMinutes > 0 || a.status === "delayed");
  const urgent = appointments.filter((a: any) => a.priority === "urgent" || a.priority === "immediate");
  const alertBranches = branches.filter((b: any) => b.delayMinutes > 0 || b.status !== "normal");
  const now = new Date().toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" });

  const msgs: any[] = [];
  msgs.push({
    sender: "ai",
    text: `Buenos días, Dr. ${firstName}. Tienes ${appointments.length} cita${appointments.length !== 1 ? "s" : ""} programada${appointments.length !== 1 ? "s" : ""} para hoy.${urgent.length > 0 ? ` ${urgent.length} con prioridad alta.` : " Sin casos de alta urgencia por el momento."}`,
    timestamp: now,
  });

  if (delayed.length > 0) {
    const names = delayed.slice(0, 3).map((a: any) => a.patientName).join(", ");
    msgs.push({
      sender: "ai",
      text: `Alerta de retraso detectada: ${delayed.length} paciente${delayed.length > 1 ? "s" : ""} con demoras (${names}). Recomiendo notificarlos de inmediato para minimizar tiempos de espera.`,
      timestamp: now,
      isAlert: true,
      hasActions: true,
      actionType: "whatsapp",
    });
  }

  if (alertBranches.length > 0) {
    const list = alertBranches.map((b: any) => `${b.name} (+${b.delayMinutes} min)`).join(", ");
    msgs.push({
      sender: "ai",
      text: `Alerta multisede: ${list} reportan demoras activas. Ten esto en cuenta para derivaciones o traslados de pacientes urgentes.`,
      timestamp: now,
      isAlert: true,
    });
  }

  if (delayed.length === 0 && alertBranches.length === 0) {
    msgs.push({
      sender: "ai",
      text: "Tu agenda está sin conflictos detectados por el momento. Monitoreo activo en tiempo real.",
      timestamp: now,
    });
  }

  return msgs;
}

app.post("/api/copilot/schedule-analysis", async (req, res) => {
  const { doctorName, speciality, appointments, branches, personalEvents } = req.body;

  if (!openaiApiKey) {
    return res.json({ messages: buildFallbackAnalysisMessages(doctorName, appointments, branches) });
  }

  const now = new Date().toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" });
  const dateStr = new Date().toLocaleDateString("es-PE", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  const apptLines = appointments.slice(0, 10).map((a: any) =>
    `${a.scheduledTime} ${a.patientName}${a.delayMinutes > 0 ? ` [+${a.delayMinutes}m demora]` : ""} ${a.priority !== "normal" ? `[${a.priority}]` : ""} ${a.status}`
  ).join(", ");

  const branchAlerts = branches
    .filter((b: any) => b.delayMinutes > 0 || b.status !== "normal")
    .map((b: any) => `${b.name}+${b.delayMinutes}min`)
    .join(", ");

  const personalLine = personalEvents && personalEvents.length > 0
    ? personalEvents.map((e: any) => `${e.time} ${e.title}`).join(", ")
    : "ninguno";

  const prompt = `Eres Vivanco AI Copilot. Analiza esta agenda médica y responde en 3 párrafos cortos (sin asteriscos, sin listas, solo texto).

Dr. ${doctorName} | ${speciality || "Médico"} | ${dateStr}
Citas (${appointments.length}): ${apptLines || "ninguna"}
Eventos personales: ${personalLine}
Alertas sedes: ${branchAlerts || "ninguna"}

Párrafo 1: Saludo + resumen del día con cantidad de citas y urgentes.
Párrafo 2: Alertas de retraso con nombres y horas afectadas, o confirmación de que todo está en orden.
Párrafo 3: Una recomendación concreta para optimizar el día.
Responde en español, tono profesional, sin markdown.`;

  try {
    const response = await ai.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [{ role: "user", content: prompt }],
      max_tokens: 400,
    });
    const rawText = (response.choices[0].message.content || "").trim();
    const paragraphs = rawText.split(/\n\n+/).map((p: string) => p.trim()).filter((p: string) => p.length > 0);

    const hasDelays = appointments.some((a: any) => a.delayMinutes > 0 || a.status === "delayed");
    const msgs: any[] = [];

    if (paragraphs[0]) {
      msgs.push({ sender: "ai", text: paragraphs[0], timestamp: now });
    }
    if (paragraphs[1]) {
      msgs.push({
        sender: "ai",
        text: paragraphs[1],
        timestamp: now,
        isAlert: hasDelays,
        hasActions: hasDelays,
        actionType: hasDelays ? "whatsapp" : undefined,
      });
    }
    for (let i = 2; i < paragraphs.length; i++) {
      msgs.push({ sender: "ai", text: paragraphs[i], timestamp: now });
    }

    res.json({ messages: msgs.length > 0 ? msgs : buildFallbackAnalysisMessages(doctorName, appointments, branches) });
  } catch (err: any) {
    const is429 = err?.status === 429 || (err?.message || "").includes("429");
    if (is429) {
      console.warn("[OpenAI] Cuota excedida (429) — usando análisis inteligente local.");
    } else {
      console.error("OpenAI Schedule Analysis Error:", err);
    }
    res.json({ messages: buildFallbackAnalysisMessages(doctorName, appointments, branches) });
  }
});

app.post("/api/copilot/chat", async (req, res) => {
  const { message, userContext } = req.body;

  if (!openaiApiKey) {
    return res.json({ text: "Hola, soy el Copiloto Inteligente de Clínica Vivanco. Para respuestas inteligentes detalladas, configura tu OPENAI_API_KEY en el archivo .env del proyecto." });
  }

  try {
    const systemPrompt = `Eres "Vivanco AI Copilot", el asistente inteligente de Clínica Vivanco (sedes en San Isidro, Miraflores y Surco).
Usuario: ${userContext?.name || "Usuario"} | Rol: ${userContext?.role || "Desconocido"}${userContext?.speciality ? ` | Especialidad: ${userContext.speciality}` : ""}
Ayuda a médicos/admin a gestionar la clínica. Con pacientes, usa tono empático y tranquilizador.
Habla siempre en español. Sin markdown, sin asteriscos. Responde de forma concisa y profesional.`;

    const response = await ai.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: message },
      ],
      max_tokens: 300,
    });
    res.json({ text: response.choices[0].message.content || "" });
  } catch (err: any) {
    const is429 = err?.status === 429 || (err?.message || "").includes("429");
    if (is429) {
      console.warn("[OpenAI] Cuota excedida (429) en chat.");
      res.json({ text: "Límite de consultas de IA alcanzado temporalmente. Por favor espera unos minutos e intenta de nuevo. Mientras tanto puedes usar el análisis de agenda que ya está cargado." });
    } else {
      console.error("OpenAI Chat Error:", err);
      res.json({ text: "Disculpa, hubo un problema al procesar tu solicitud con el motor de IA." });
    }
  }
});

// 13a. Patient requests a time change for their appointment
app.post("/api/appointments/request-time-change", async (req, res) => {
  const { appointmentId, patientName, patientDni, requestedTime, currentTime } = req.body;
  if (!appointmentId || !requestedTime) return res.status(400).json({ error: "Faltan datos." });

  const displayBody = `${patientName} solicita cambiar su cita de ${currentTime || "hora actual"} a las ${requestedTime}.||APPT:${appointmentId}||TIME:${requestedTime}`;

  await supabase.from("notifications").insert([{
    id: `n${Date.now()}`,
    type: "alert",
    title: "Solicitud de Cambio de Hora",
    body: displayBody,
    timestamp: new Date().toISOString(),
    target_dni: patientDni,
    read: false,
  }]);

  res.json({ success: true });
});

// 13b. Admin approves a patient's time change request
app.post("/api/appointments/approve-time-change", async (req, res) => {
  const { appointmentId, newTime } = req.body;
  if (!appointmentId || !newTime) return res.status(400).json({ error: "Faltan datos." });

  const { data: appt } = await supabase.from("appointments").select("*").eq("id", appointmentId).single();
  if (!appt) return res.status(404).json({ error: "Cita no encontrada." });

  const { data: updated } = await supabase
    .from("appointments")
    .update({ original_time: newTime, scheduled_time: newTime, status: "checked-in", delay_minutes: 0 })
    .eq("id", appointmentId)
    .select()
    .single();

  await supabase.from("notifications").insert([{
    id: `n${Date.now()}`,
    type: "general",
    title: "Cambio de Hora Aprobado",
    body: `Tu solicitud de cambio de hora fue aprobada. Tu nueva hora de atención es las ${newTime}.`,
    timestamp: new Date().toISOString(),
    target_dni: appt.patient_dni,
    read: false,
  }]);

  res.json({ success: true, appointment: fromDbAppointment(updated) });
});

// 13. Patient AI chat — detects appointment booking intent
app.post("/api/copilot/patient-chat", async (req, res) => {
  const { message, patientContext, conversationHistory, doctors } = req.body;

  const doctorLines = (doctors || [])
    .filter((d: any) => d.role === "doctor")
    .map((d: any) => `${d.name} — ${d.speciality || "General"}`)
    .join(", ");

  const systemPrompt = `Eres "Vivanco AI Copilot", asistente de salud de Clínica Vivanco.
Paciente: ${patientContext?.name || "Paciente"}.
Médicos disponibles: ${doctorLines || "Dr. Mateo Vivanco — Cardiología, Dra. Sofía Valenzuela — Pediatría, Dr. Carlos Mendoza — Traumatología"}.
Sedes: San Isidro, Miraflores, Surco.

Ayuda al paciente con consultas de salud. Si desea agendar una cita, guíale para recopilar:
1. Especialidad médica requerida
2. Motivo de consulta (síntomas o razón)
3. Fecha preferida (si no la menciona, sugiere mañana)
4. Hora preferida (si no la menciona, sugiere 09:00)

Cuando tengas todos los datos, termina tu respuesta con EXACTAMENTE esta línea sin espacios extra:
[CITA:{"specialty":"ESPECIALIDAD","reason":"MOTIVO","preferredTime":"HH:MM","preferredDate":"YYYY-MM-DD"}]

Si el paciente NO quiere agendar una cita, responde con empatía médica. Sin markdown. En español.`;

  if (!openaiApiKey) {
    return res.json({ text: "Hola, soy el Copiloto de Clínica Vivanco. ¿En qué puedo ayudarte? Si deseas agendar una cita médica, dime qué especialidad necesitas." });
  }

  try {
    const historyMsgs = (conversationHistory || []).slice(-8).map((m: any) => ({
      role: m.fromDni === patientContext?.dni ? "user" as const : "assistant" as const,
      content: m.text.replace("[AI Copilot Vivanco]: ", ""),
    }));

    const response = await ai.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [
        { role: "system", content: systemPrompt },
        ...historyMsgs,
        { role: "user", content: message },
      ],
      max_tokens: 350,
    });

    const rawText = (response.choices[0].message.content || "").trim();
    const bookingMatch = rawText.match(/\[CITA:(\{[^}]+\})\]/);
    let bookingIntent = null;
    let cleanText = rawText;

    if (bookingMatch) {
      try {
        bookingIntent = JSON.parse(bookingMatch[1]);
        cleanText = rawText.replace(bookingMatch[0], "").trim();
      } catch {}
    }

    res.json({ text: cleanText, bookingIntent });
  } catch (err: any) {
    const is429 = err?.status === 429 || (err?.message || "").includes("429");
    if (is429) {
      res.json({ text: "Límite de consultas de IA alcanzado. Espera unos minutos e intenta de nuevo." });
    } else {
      console.error("Patient Chat Error:", err);
      res.json({ text: "Hubo un problema al procesar tu consulta. ¿Puedo ayudarte con algo más?" });
    }
  }
});

// 14. Create pending appointment request from patient
app.post("/api/appointments/request", async (req, res) => {
  const { patientDni, patientName, specialty, reason, preferredDate, preferredTime } = req.body;

  const tomorrow = new Date(Date.now() + 86400000).toISOString().split("T")[0];

  const newAppt = {
    id: `a${Date.now()}`,
    patient_dni: patientDni,
    patient_name: patientName,
    doctor_dni: "00000001",
    doctor_name: "Pendiente de asignación",
    branch_id: "b1",
    date: preferredDate || tomorrow,
    original_time: preferredTime || "09:00",
    scheduled_time: preferredTime || "09:00",
    status: "pending",
    delay_minutes: 0,
    priority: "normal",
    reason: reason || `Consulta de ${specialty}`,
    notes: `Especialidad solicitada: ${specialty}. Solicitud vía chatbot paciente.`,
    vitals_registered: false,
  };

  await supabase.from("appointments").insert([newAppt]);
  await supabase.from("notifications").insert([{
    id: `n${Date.now()}`,
    type: "general" as const,
    title: "Nueva Solicitud de Cita",
    body: `${patientName} solicita cita de ${specialty}: "${reason}". Pendiente de asignación de médico.`,
    timestamp: new Date().toISOString(),
    read: false,
  }]);

  res.json({ success: true, appointment: fromDbAppointment(newAppt) });
});

// 15. Admin AI chat — analyzes pending requests and suggests doctor assignments
app.post("/api/copilot/admin-chat", async (req, res) => {
  const { message, adminContext, allAppointments, doctors } = req.body;

  const pending = (allAppointments || []).filter((a: any) => a.status === "pending");
  const doctorList = (doctors || []).filter((d: any) => d.role === "doctor");

  // Fallback: simple specialty-based matching (no AI needed)
  const buildAutoAssignments = () => {
    return pending.map((a: any) => {
      const reasonLower = (a.reason + " " + (a.notes || "")).toLowerCase();
      let matched = doctorList[0];
      for (const doc of doctorList) {
        const spec = (doc.speciality || "").toLowerCase();
        const specWords = spec.split(/\s+/);
        if (specWords.some((w: string) => w.length > 3 && reasonLower.includes(w))) {
          matched = doc;
          break;
        }
      }
      return { appointmentId: a.id, doctorDni: matched?.dni, doctorName: matched?.name };
    });
  };

  if (!openaiApiKey) {
    if (pending.length === 0) {
      return res.json({ text: "No hay solicitudes de cita pendientes en este momento. Todo está al día." });
    }
    const assignments = buildAutoAssignments();
    const lines = assignments.map((a: any) => {
      const appt = pending.find((p: any) => p.id === a.appointmentId);
      return `• ${appt?.patientName}: asignado a ${a.doctorName}`;
    }).join("\n");
    return res.json({
      text: `Tengo ${pending.length} solicitud${pending.length > 1 ? "es" : ""} pendiente${pending.length > 1 ? "s" : ""}. Analicé los motivos y asigné médicos según especialidad:\n${lines}`,
      assignments,
    });
  }

  const pendingLines = pending.map((a: any) =>
    `ID:${a.id} | Paciente:${a.patientName} | Motivo:${a.reason} | Fecha:${a.date} ${a.originalTime || "09:00"}`
  ).join("\n");

  const doctorLines = doctorList.map((d: any) =>
    `DNI:${d.dni} | ${d.name} | ${d.speciality || "General"}`
  ).join("\n");

  const systemPrompt = `Eres "Vivanco AI Copilot" para el administrador de Clínica Vivanco.
Admin: ${adminContext?.name || "Administrador"}.

Solicitudes de cita pendientes de asignación (${pending.length}):
${pendingLines || "Ninguna"}

Médicos disponibles:
${doctorLines || "Sin médicos registrados"}

Tarea: Analiza el motivo de cada solicitud pendiente y asigna el médico más adecuado por especialidad. Si ya están todas asignadas, informa que no hay pendientes.

Cuando sugieras asignaciones, termina tu respuesta con EXACTAMENTE:
[ASIGNACIONES:[{"appointmentId":"ID","doctorDni":"DNI","doctorName":"NOMBRE"}]]

Responde en español, tono profesional, sin markdown, sin asteriscos.`;

  try {
    const response = await ai.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: message },
      ],
      max_tokens: 400,
    });

    const rawText = (response.choices[0].message.content || "").trim();
    const assignMatch = rawText.match(/\[ASIGNACIONES:(\[[\s\S]*?\])\]/);
    let assignments = null;
    let cleanText = rawText;

    if (assignMatch) {
      try {
        assignments = JSON.parse(assignMatch[1]);
        cleanText = rawText.replace(assignMatch[0], "").trim();
      } catch {}
    }

    if (!assignments && pending.length > 0) {
      assignments = buildAutoAssignments();
    }

    res.json({ text: cleanText, assignments });
  } catch (err: any) {
    const is429 = err?.status === 429 || (err?.message || "").includes("429");
    if (is429) {
      const assignments = pending.length > 0 ? buildAutoAssignments() : null;
      res.json({
        text: pending.length > 0
          ? `Límite de IA alcanzado. Apliqué asignación automática por especialidad para ${pending.length} solicitud${pending.length > 1 ? "es" : ""}.`
          : "No hay solicitudes de cita pendientes.",
        assignments,
      });
    } else {
      console.error("Admin Chat Error:", err);
      res.json({ text: "Error al procesar la solicitud de asignación." });
    }
  }
});

// 16. Assign doctors to pending appointments
app.post("/api/appointments/assign", async (req, res) => {
  const { assignments } = req.body as { assignments: { appointmentId: string; doctorDni: string; doctorName?: string }[] };

  const results = [];
  for (const item of assignments) {
    const { data: doctor } = await supabase.from("users").select("name").eq("dni", item.doctorDni).single();
    const doctorName = doctor?.name || item.doctorName || "Médico Vivanco";

    const { data: updated } = await supabase
      .from("appointments")
      .update({ doctor_dni: item.doctorDni, doctor_name: doctorName, status: "scheduled" })
      .eq("id", item.appointmentId)
      .select()
      .single();

    if (updated) {
      results.push(fromDbAppointment(updated));
      await supabase.from("notifications").insert([{
        id: `n${Date.now()}_${item.appointmentId}`,
        type: "general" as const,
        title: "Médico Asignado a tu Cita",
        body: `Tu cita del ${updated.date} a las ${updated.original_time} fue asignada a ${doctorName}. Tu turno está confirmado.`,
        timestamp: new Date().toISOString(),
        target_dni: updated.patient_dni,
        read: false,
      }]);
    }
  }

  res.json({ success: true, count: results.length, appointments: results });
});

// ==========================================
// VITE DEV SERVER / STATIC SERVING
// ==========================================
async function startServer() {
  await seedDatabase();

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({ server: { middlewareMode: true }, appType: "spa" });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => res.sendFile(path.join(distPath, "index.html")));
  }

  app.listen(PORT, "0.0.0.0", () => console.log(`Server running on http://localhost:${PORT}`));
}

startServer();
