import React, { useState } from "react";
import { UserSession, Appointment, ClinicalRecord, SystemNotification, Branch } from "../types";
import AppointmentsManager from "./AppointmentsManager";
import AiInsights from "./AiInsights";
import { 
  Users, 
  Clock, 
  Hourglass, 
  AlertTriangle, 
  Stethoscope, 
  Calendar, 
  CheckCircle2, 
  Clipboard, 
  Send, 
  Loader2, 
  PlusCircle, 
  Heart, 
  Sparkles,
  UserCheck
} from "lucide-react";

interface DoctorDashboardProps {
  session: UserSession;
  appointments: Appointment[];
  clinicalRecords: ClinicalRecord[];
  notifications: SystemNotification[];
  onRefreshData: () => void;
  activeTab: string;
  users: UserSession[];
  branches: Branch[];
}

export default function DoctorDashboard({ 
  session, 
  appointments, 
  clinicalRecords, 
  notifications,
  onRefreshData,
  activeTab,
  users,
  branches
}: DoctorDashboardProps) {

  // Notification Modal state
  const [showNotifyModal, setShowNotifyModal] = useState(false);
  const [notifyReason, setNotifyReason] = useState("Retraso por Emergencia de Código Rojo");
  const [notifyMsg, setNotifyMsg] = useState(
    "Estimado paciente de Clínica Vivanco, le informamos que el consultorio de Cardiología presenta un retraso imprevisto de 45 min por atención de urgencia. Agradecemos su comprensión."
  );
  const [isSendingAlert, setIsSendingAlert] = useState(false);

  // Clinical Record Form state
  const [activeAppointment, setActiveAppointment] = useState<Appointment | null>(null);
  const [diagnosis, setDiagnosis] = useState("");
  const [treatment, setTreatment] = useState("");
  const [notes, setNotes] = useState("");
  const [bp, setBp] = useState("120/80");
  const [hr, setHr] = useState("72");
  const [temp, setTemp] = useState("36.5");
  const [weight, setWeight] = useState("70");
  const [isSavingRecord, setIsSavingRecord] = useState(false);
  const [recordSuccess, setRecordSuccess] = useState("");

  // Sub-navigation inside CRM tab
  const [crmSubTab, setCrmSubTab] = useState<"records" | "add-record">("records");

  // Filter appointments for active doctor
  const docAppointments = appointments.filter(a => a.doctorDni === session.dni);
  
  // Stats calculations
  const attendedCount = docAppointments.filter(a => a.status === "completed").length;
  const delayedCount = docAppointments.filter(a => a.status === "delayed" || a.delayMinutes > 0).length;
  const activeQueue = docAppointments.filter(a => ["checked-in", "waiting", "in-consultation"].includes(a.status));
  
  // Priority sorting helper
  const getPriorityWeight = (p: string) => {
    if (p === "immediate") return 3;
    if (p === "urgent") return 2;
    return 1;
  };

  const sortedQueue = [...activeQueue].sort((a, b) => {
    // Immediate first, then urgent, then normal
    const pA = getPriorityWeight(a.priority);
    const pB = getPriorityWeight(b.priority);
    if (pA !== pB) return pB - pA;
    // Then by scheduled time
    return a.scheduledTime.localeCompare(b.scheduledTime);
  });

  const handleNotifySubmit = async () => {
    setIsSendingAlert(true);
    try {
      const res = await fetch("/api/notifications/notify-patients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messageText: notifyMsg, reason: notifyReason }),
      });
      if (res.ok) {
        setShowNotifyModal(false);
        onRefreshData();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsSendingAlert(false);
    }
  };

  const handleStatusChange = async (appointmentId: string, status: string) => {
    try {
      await fetch("/api/appointments/update-status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ appointmentId, status }),
      });
      onRefreshData();
    } catch (err) {
      console.error(err);
    }
  };

  const handleStartConsultation = (appt: Appointment) => {
    setActiveAppointment(appt);
    setDiagnosis("");
    setTreatment("");
    setNotes(appt.reason || "");
    // Default vitals if already registered, otherwise template
    setBp("120/80");
    setHr("72");
    setTemp("36.5");
    setWeight("70");
    setCrmSubTab("add-record");
    handleStatusChange(appt.id, "in-consultation");
  };

  const handleSaveClinicalRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAppointment) return;
    setIsSavingRecord(true);
    setRecordSuccess("");
    try {
      const res = await fetch("/api/clinical-records/add", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientDni: activeAppointment.patientDni,
          doctorDni: session.dni,
          diagnosis,
          treatment,
          notes,
          bp,
          hr,
          temp,
          weight,
        }),
      });
      if (res.ok) {
        setRecordSuccess("¡Ficha Clínica guardada con éxito! Estado de cita actualizado a 'Completado'.");
        setTimeout(() => {
          setCrmSubTab("records");
          setActiveAppointment(null);
          setRecordSuccess("");
          onRefreshData();
        }, 2000);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsSavingRecord(false);
    }
  };

  return (
    <div id="doctor-dashboard-main" className="p-6 space-y-6 overflow-y-auto max-h-[calc(100vh-64px)] bg-[#f5f7fc]">
      
      {activeTab === "dashboard" ? (
        <>
          {/* Top Row: Core Medical Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            
            <div className="bg-white p-5 rounded-2xl border border-[#e2e5eb] shadow-sm shadow-green-50/80 flex items-center justify-between hover:shadow-md transition-shadow">
              <div>
                <span className="text-[10px] uppercase font-bold text-[#7a8295] tracking-wider">Pacientes Atendidos</span>
                <p className="text-2xl font-black text-gray-900 mt-1">{attendedCount} de {docAppointments.length}</p>
                <span className="text-xs text-green-700 font-semibold mt-1 inline-block">Citas hoy completadas</span>
              </div>
              <div className="h-12 w-12 bg-green-50 text-green-600 rounded-2xl flex items-center justify-center shadow-inner">
                <CheckCircle2 className="h-6 w-6 stroke-[2]" />
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-[#e2e5eb] border-l-4 border-l-amber-400 shadow-sm shadow-amber-50/80 flex items-center justify-between hover:shadow-md transition-shadow">
              <div>
                <span className="text-[10px] uppercase font-bold text-[#7a8295] tracking-wider">Retrasos Activos</span>
                <p className="text-2xl font-black text-amber-600 mt-1">{delayedCount} Turnos</p>
                <span className="text-xs text-amber-600 font-semibold mt-1 inline-block">Sujeto a triajes previos</span>
              </div>
              <div className="h-12 w-12 bg-amber-50 text-amber-600 rounded-2xl flex items-center justify-center shadow-inner">
                <Clock className="h-6 w-6 stroke-[2]" />
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-[#e2e5eb] shadow-sm shadow-blue-50/80 flex items-center justify-between hover:shadow-md transition-shadow">
              <div>
                <span className="text-[10px] uppercase font-bold text-[#7a8295] tracking-wider">Espera Promedio</span>
                <p className="text-2xl font-black text-[#005fb8] mt-1">18 min</p>
                <span className="text-xs text-blue-700 font-semibold mt-1 inline-block">Tiempo real de sede</span>
              </div>
              <div className="h-12 w-12 bg-[#e8f1fb] text-[#005fb8] rounded-2xl flex items-center justify-center shadow-inner">
                <Hourglass className="h-6 w-6 stroke-[2]" />
              </div>
            </div>

          </div>

          {/* Mid Row: Full-width alert banner */}
          <div className="bg-[#fffaf0] border border-[#d9dadd] border-l-4 border-l-[#ba1a1a] p-4.5 rounded-xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 shadow-sm shadow-red-50">
            <div className="flex items-start space-x-3">
              <AlertTriangle className="h-5.5 w-5.5 text-red-600 shrink-0 mt-0.5 animate-bounce" />
              <div>
                <h4 className="text-xs font-bold text-red-900 uppercase tracking-wide">
                  Retraso de Agenda Detectado (Alerta AI)
                </h4>
                <p className="text-xs text-[#5c6066] mt-1">
                  Se estiman retrasos de +25 minutos para las consultas de la tarde debido a un triaje de urgencia.
                  Notifique a todos sus pacientes asignados automáticamente vía SMS.
                </p>
              </div>
            </div>
            <button
              onClick={() => setShowNotifyModal(true)}
              className="px-4 py-2 bg-[#ba1a1a] hover:bg-red-700 active:scale-95 text-white text-xs font-bold rounded-lg transition-all whitespace-nowrap"
            >
              Notificar Pacientes
            </button>
          </div>

          {/* Bottom Row: Large Unified Schedule & Today's Timeline Split */}
          <div className="grid grid-cols-1 lg:grid-cols-10 gap-6">
            
            {/* Unified Schedule (70%) */}
            <div className="lg:col-span-7 bg-white p-6 rounded-2xl border border-[#e2e5eb] shadow-sm">
              <div className="flex justify-between items-center mb-4">
                <div className="flex items-center space-x-2">
                  <Calendar className="h-5 w-5 text-[#005fb8]" />
                  <h3 className="text-sm font-extrabold text-gray-900">Agenda de Citas del Día</h3>
                </div>
                <span className="text-[10px] bg-[#f8f9fc] border border-[#d9dadd] text-[#5c6066] font-bold px-2 py-0.5 rounded-full">
                  Hoy: 26 de Junio, 2026
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#d9dadd] text-[#5c6066] text-[10px] font-black uppercase tracking-wider">
                      <th className="pb-3">Paciente</th>
                      <th className="pb-3">Hora Programada</th>
                      <th className="pb-3">Prioridad</th>
                      <th className="pb-3">Estado</th>
                      <th className="pb-3 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#d9dadd] text-xs text-[#141414]">
                    {docAppointments.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-gray-400 font-medium">
                          No tiene citas programadas para el día de hoy.
                        </td>
                      </tr>
                    ) : (
                      docAppointments.map((appt) => (
                        <tr key={appt.id} className="hover:bg-[#f2f3f6]">
                          <td className="py-3">
                            <span className="font-extrabold text-gray-900 block">{appt.patientName}</span>
                            <span className="text-[10px] text-gray-400 font-mono">DNI: {appt.patientDni}</span>
                          </td>
                          <td className="py-3">
                            <div className="flex items-center space-x-1">
                              {appt.delayMinutes > 0 ? (
                                <>
                                  <span className="line-through text-gray-400 mr-1">{appt.originalTime}</span>
                                  <span className="font-bold text-[#005fb8]">{appt.scheduledTime}</span>
                                  <span className="text-[10px] bg-[#fffaf0] border border-amber-200 text-amber-700 px-1 py-0.2 rounded font-bold">
                                    +{appt.delayMinutes}m
                                  </span>
                                </>
                              ) : (
                                <span className="font-semibold text-gray-800">{appt.originalTime}</span>
                              )}
                            </div>
                          </td>
                          <td className="py-3">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              appt.priority === "immediate" ? "bg-red-50 border border-red-100 text-red-700 animate-pulse" :
                              appt.priority === "urgent" ? "bg-[#fffaf0] border border-amber-200 text-amber-700" :
                              "bg-[#f8f9fc] border border-[#d9dadd] text-[#5c6066]"
                            }`}>
                              {appt.priority === "immediate" ? "Inmediata" :
                               appt.priority === "urgent" ? "Urgente" : "Normal"}
                            </span>
                          </td>
                          <td className="py-3">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              appt.status === "completed" ? "bg-green-100 text-green-800" :
                              appt.status === "in-consultation" ? "bg-blue-100 text-blue-800" :
                              appt.status === "waiting" ? "bg-yellow-100 text-yellow-800 animate-pulse" :
                              appt.status === "checked-in" ? "bg-sky-100 text-sky-800" :
                              "bg-gray-100 text-gray-600"
                            }`}>
                              {appt.status === "completed" ? "Completado" :
                               appt.status === "in-consultation" ? "En Consulta" :
                               appt.status === "waiting" ? "En Espera" :
                               appt.status === "checked-in" ? "Triaje Listo" :
                               appt.status === "delayed" ? "Retrasado" : "Pendiente"}
                            </span>
                          </td>
                          <td className="py-3 text-right">
                            <div className="flex items-center justify-end space-x-1.5">
                              {appt.status === "checked-in" || appt.status === "waiting" ? (
                                <button
                                  onClick={() => handleStartConsultation(appt)}
                                  className="px-2.5 py-1 bg-[#005fb8] hover:bg-blue-700 text-white text-[10px] font-bold rounded-md flex items-center space-x-1"
                                >
                                  <Stethoscope className="h-3 w-3" />
                                  <span>Atender</span>
                                </button>
                              ) : appt.status === "in-consultation" ? (
                                <button
                                  onClick={() => {
                                    setActiveAppointment(appt);
                                    setCrmSubTab("add-record");
                                  }}
                                  className="px-2.5 py-1 bg-[#006d31] hover:bg-green-800 text-white text-[10px] font-bold rounded-md flex items-center space-x-1"
                                >
                                  <Clipboard className="h-3 w-3" />
                                  <span>Terminar Ficha</span>
                                </button>
                              ) : (
                                <span className="text-[10px] text-gray-400 italic">No requiere acción</span>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Today's Timeline (30%) */}
            <div className="lg:col-span-3 bg-white p-5 rounded-2xl border border-[#e2e5eb] shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center space-x-2 mb-4">
                  <Stethoscope className="h-5 w-5 text-[#005fb8]" />
                  <h3 className="text-sm font-extrabold text-gray-900">Cola Activa de Atención</h3>
                </div>
                <p className="text-[11px] text-[#5c6066] mb-4 font-medium leading-relaxed">
                  Pacientes que ya pasaron por triaje inicial ordenados automáticamente por nivel de prioridad inmediata.
                </p>

                <div className="space-y-3">
                  {sortedQueue.length === 0 ? (
                    <div className="text-center py-8 text-xs text-gray-400 font-semibold bg-[#f8f9fc] border border-[#d9dadd] rounded-lg">
                      No hay pacientes en triaje o sala de espera actualmente.
                    </div>
                  ) : (
                    sortedQueue.map((appt, index) => (
                      <div 
                        key={appt.id} 
                        className={`p-3 rounded-lg border flex items-start space-x-3 ${
                          appt.status === "in-consultation" ? "bg-[#e1f0ff] border-[#005fb8]" : "bg-white border-[#d9dadd]"
                        }`}
                      >
                        <span className="font-extrabold text-[#005fb8] text-xs h-6 w-6 rounded-full bg-blue-100 flex items-center justify-center shrink-0">
                          {index + 1}
                        </span>
                        <div className="flex-1 overflow-hidden">
                          <div className="flex justify-between items-center">
                            <span className="font-extrabold text-gray-900 truncate block">{appt.patientName}</span>
                            <span className={`text-[9px] font-extrabold uppercase px-1.5 py-0.2 rounded-full ${
                              appt.priority === "immediate" ? "bg-red-50 text-red-700 animate-pulse border border-red-100" :
                              appt.priority === "urgent" ? "bg-[#fffaf0] border border-amber-200 text-[#695f00]" :
                              "bg-[#f8f9fc] border border-[#d9dadd] text-gray-500"
                            }`}>
                              {appt.priority}
                            </span>
                          </div>
                          <span className="text-[10px] font-semibold text-gray-500 block mt-0.5">
                            Hora: {appt.scheduledTime} ({appt.originalTime})
                          </span>
                          <p className="text-[10px] text-gray-400 italic mt-1 line-clamp-2">"{appt.reason}"</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

          </div>
        </>
      ) : activeTab === "appointments" ? (
        <AppointmentsManager 
          session={session}
          appointments={appointments}
          users={users}
          branches={branches}
          onRefreshData={onRefreshData}
        />
      ) : activeTab === "patients" ? (
        /* ==============================================
           DOCTOR CRM: DIGITAL CLINICAL FILE (FICHAS CLINICAS)
           ============================================== */
        <div className="bg-white p-6 rounded-xl border border-[#d9dadd] shadow-sm space-y-6">
          <div className="flex justify-between items-center border-b border-[#d9dadd] pb-4">
            <div>
              <h3 className="text-base font-extrabold text-gray-900">Historiales de Pacientes & Ficha Clínica</h3>
              <p className="text-xs text-[#5c6066] mt-1">
                Visualice el historial clínico general y llene la ficha digital de la consulta en tiempo real.
              </p>
            </div>
            
            <div className="flex bg-[#f8f9fc] border border-[#d9dadd] p-1 rounded-lg">
              <button
                onClick={() => setCrmSubTab("records")}
                className={`px-3 py-1.5 text-xs font-bold rounded-md transition-all ${
                  crmSubTab === "records" ? "bg-white text-[#005fb8] shadow-sm border border-[#d9dadd]" : "text-[#5c6066] hover:text-black"
                }`}
              >
                Historiales Clínicos
              </button>
              <button
                onClick={() => setCrmSubTab("add-record")}
                disabled={!activeAppointment}
                className={`px-3 py-1.5 text-xs font-bold rounded-md transition-all disabled:opacity-40 disabled:cursor-not-allowed ${
                  crmSubTab === "add-record" ? "bg-white text-[#005fb8] shadow-sm border border-[#d9dadd]" : "text-[#5c6066] hover:text-black"
                }`}
              >
                {activeAppointment ? `Ficha de ${activeAppointment.patientName}` : "Ficha Clínica Activa"}
              </button>
            </div>
          </div>

          {crmSubTab === "records" ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {clinicalRecords.length === 0 ? (
                  <p className="text-xs text-gray-400 italic text-center py-8">No hay registros clínicos guardados.</p>
                ) : (
                  clinicalRecords.map((record) => (
                    <div key={record.id} className="p-4 border border-[#d9dadd] rounded-xl bg-[#f8f9fc] flex flex-col justify-between">
                      <div>
                        <div className="flex justify-between items-start mb-2">
                          <div>
                            <span className="text-[10px] bg-blue-100 text-[#005fb8] font-bold px-2 py-0.5 rounded">
                              {record.doctorName}
                            </span>
                            <h4 className="text-xs font-extrabold text-gray-900 mt-1.5">
                              DNI Paciente: {record.patientDni}
                            </h4>
                          </div>
                          <span className="text-[10px] text-gray-400 font-mono">{record.date}</span>
                        </div>
                        
                        <div className="space-y-2 mt-3">
                          <div>
                            <span className="text-[10px] uppercase font-black text-gray-400">Diagnóstico</span>
                            <p className="text-xs text-[#141414] mt-0.5 font-semibold">{record.diagnosis}</p>
                          </div>
                          <div>
                            <span className="text-[10px] uppercase font-black text-gray-400">Tratamiento / Receta</span>
                            <p className="text-xs text-[#5c6066] mt-0.5">{record.treatment}</p>
                          </div>
                        </div>
                      </div>

                      {record.vitals && (
                        <div className="grid grid-cols-4 gap-2 bg-white border border-[#d9dadd] p-2 rounded-lg mt-3.5 text-center text-[10px] font-mono text-gray-600">
                          <div>
                            <p className="text-gray-400">P.A.</p>
                            <p className="font-bold text-gray-900">{record.vitals.bp}</p>
                          </div>
                          <div>
                            <p className="text-gray-400">F.C.</p>
                            <p className="font-bold text-gray-900">{record.vitals.hr} bpm</p>
                          </div>
                          <div>
                            <p className="text-gray-400">T°</p>
                            <p className="font-bold text-gray-900">{record.vitals.temp} °C</p>
                          </div>
                          <div>
                            <p className="text-gray-400">Peso</p>
                            <p className="font-bold text-gray-900">{record.vitals.weight} kg</p>
                          </div>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          ) : (
            /* Digital Clinical Record Construction Form */
            <form onSubmit={handleSaveClinicalRecord} className="space-y-4">
              
              {recordSuccess && (
                <div className="p-3 bg-green-50 text-green-800 text-xs rounded-lg border border-green-200">
                  {recordSuccess}
                </div>
              )}

              <div className="bg-[#f8f9fc] p-4 rounded-xl border border-[#d9dadd] grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="col-span-2">
                  <span className="text-[10px] font-black text-gray-400 uppercase">Paciente Activo</span>
                  <p className="text-xs font-extrabold text-[#005fb8] mt-0.5">{activeAppointment?.patientName}</p>
                  <p className="text-[10px] text-[#5c6066] font-mono">DNI: {activeAppointment?.patientDni}</p>
                </div>
                <div>
                  <span className="text-[10px] font-black text-gray-400 uppercase">Hora de Turno</span>
                  <p className="text-xs font-semibold text-gray-800 mt-0.5">{activeAppointment?.scheduledTime}</p>
                </div>
                <div>
                  <span className="text-[10px] font-black text-gray-400 uppercase">Motivo Consulta</span>
                  <p className="text-xs font-semibold text-gray-600 mt-0.5 truncate">{activeAppointment?.reason}</p>
                </div>
              </div>

              {/* Vitals inputs */}
              <div>
                <span className="text-xs font-extrabold text-gray-900 block mb-2 flex items-center space-x-1.5 text-[#005fb8]">
                  <Heart className="h-4 w-4 stroke-[2.5] text-[#ba1a1a] animate-pulse" />
                  <span>Signos Vitales del Triaje (Triaje Clínico)</span>
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[10px] text-gray-400 font-black uppercase mb-1">Presión Arterial (P.A.)</label>
                    <input
                      type="text"
                      placeholder="120/80"
                      value={bp}
                      onChange={(e) => setBp(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white border border-[#d9dadd] rounded-lg text-xs focus:ring-1 focus:ring-[#005fb8]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-gray-400 font-black uppercase mb-1">Ritmo Cardíaco (F.C.)</label>
                    <input
                      type="text"
                      placeholder="72"
                      value={hr}
                      onChange={(e) => setHr(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white border border-[#d9dadd] rounded-lg text-xs focus:ring-1 focus:ring-[#005fb8]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-gray-400 font-black uppercase mb-1">Temperatura (T°)</label>
                    <input
                      type="text"
                      placeholder="36.5"
                      value={temp}
                      onChange={(e) => setTemp(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white border border-[#d9dadd] rounded-lg text-xs focus:ring-1 focus:ring-[#005fb8]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-gray-400 font-black uppercase mb-1">Peso (kg)</label>
                    <input
                      type="text"
                      placeholder="70"
                      value={weight}
                      onChange={(e) => setWeight(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white border border-[#d9dadd] rounded-lg text-xs focus:ring-1 focus:ring-[#005fb8]"
                    />
                  </div>
                </div>
              </div>

              {/* Diagnosis and Prescriptions */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-extrabold text-gray-700 uppercase tracking-wider mb-1.5">
                    Diagnóstico Clínico Inteligente
                  </label>
                  <textarea
                    rows={4}
                    placeholder="Escriba el diagnóstico del paciente (Ej. Hipertensión de grado 1 bajo control)..."
                    value={diagnosis}
                    onChange={(e) => setDiagnosis(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-[#d9dadd] rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-[#005fb8]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-extrabold text-gray-700 uppercase tracking-wider mb-1.5">
                    Tratamiento y Plan Farmacológico (Receta)
                  </label>
                  <textarea
                    rows={4}
                    placeholder="Detalle los medicamentos prescritos, frecuencia y duración (Ej. Paracetamol 500mg c/8 horas por 3 días)..."
                    value={treatment}
                    onChange={(e) => setTreatment(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-[#d9dadd] rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-[#005fb8]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-extrabold text-gray-700 uppercase tracking-wider mb-1.5">
                  Notas Clínicas Complementarias
                </label>
                <textarea
                  rows={2}
                  placeholder="Observaciones adicionales, sugerencias de reposo u órdenes para exámenes de laboratorio..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#d9dadd] rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-[#005fb8]"
                />
              </div>

              {/* Buttons */}
              <div className="flex space-x-2 justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setCrmSubTab("records")}
                  className="px-4 py-2 border border-[#d9dadd] text-[#5c6066] rounded-lg text-xs font-bold hover:bg-[#f2f3f6] transition-all"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSavingRecord || !diagnosis || !treatment}
                  className="px-5 py-2 bg-[#006d31] hover:bg-green-800 text-white rounded-lg text-xs font-bold shadow-md transition-all flex items-center space-x-1.5 disabled:opacity-50"
                >
                  {isSavingRecord ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Guardando Ficha...</span>
                    </>
                  ) : (
                    <>
                      <UserCheck className="h-3.5 w-3.5" />
                      <span>Guardar y Cerrar Consulta</span>
                    </>
                  )}
                </button>
              </div>

            </form>
          )}

        </div>
      ) : activeTab === "ai-delay" ? (
        <AiInsights
          session={session}
          appointments={appointments}
          notifications={notifications}
          branches={branches}
          onRefreshData={onRefreshData}
        />
      ) : (
        /* ==============================================
           GENERIC PLACEHOLDER FOR OTHER MODULES FOR DOCTOR
           ============================================== */
        <div className="bg-white p-12 text-center border border-[#d9dadd] rounded-xl max-w-xl mx-auto space-y-4 shadow-sm">
          <Sparkles className="h-10 w-10 text-[#005fb8] mx-auto animate-pulse" />
          <h3 className="text-sm font-extrabold text-gray-900">Módulo Administrativo en Curso</h3>
          <p className="text-xs text-[#5c6066] leading-relaxed max-w-sm mx-auto">
            Este módulo (Métricas o Gestión Multisede) es competencia directa del Administrador y la Recepción General. Puede cambiar al rol Administrador en el Login para interactuar con este panel.
          </p>
        </div>
      )}

      {/* ==============================================
         NOTIFY PATIENTS MODAL (DELAY ALERTS)
         ============================================== */}
      {showNotifyModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white p-6 rounded-xl border border-[#d9dadd] shadow-2xl max-w-md w-full space-y-4">
            <div className="flex items-center space-x-3 text-red-600">
              <AlertTriangle className="h-6 w-6 animate-pulse shrink-0" />
              <div>
                <h3 className="text-sm font-extrabold text-gray-900">Alerta: Notificar Retraso AI</h3>
                <p className="text-[11px] text-[#5c6066] font-medium">Envío masivo de alertas vía SMS/WhatsApp</p>
              </div>
            </div>

            <p className="text-xs text-[#5c6066] leading-relaxed">
              El motor inteligente predice un retraso de 45 minutos. Los pacientes de su agenda recibirán un aviso instantáneo en sus celulares para mitigar el malestar por esperas.
            </p>

            <div className="space-y-3">
              <div>
                <label className="block text-[10px] text-[#5c6066] font-black uppercase mb-1">Motivo del Retraso</label>
                <input
                  type="text"
                  value={notifyReason}
                  onChange={(e) => setNotifyReason(e.target.value)}
                  className="w-full p-2 bg-white border border-[#d9dadd] rounded-lg text-xs font-semibold focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[10px] text-[#5c6066] font-black uppercase mb-1">Mensaje de Texto (SMS)</label>
                <textarea
                  rows={3}
                  value={notifyMsg}
                  onChange={(e) => setNotifyMsg(e.target.value)}
                  className="w-full p-2 bg-white border border-[#d9dadd] rounded-lg text-xs text-[#5c6066] focus:outline-none leading-relaxed"
                />
              </div>
            </div>

            <div className="flex space-x-2 justify-end pt-2">
              <button
                onClick={() => setShowNotifyModal(false)}
                className="px-3 py-1.5 border border-[#d9dadd] text-[#5c6066] text-xs font-bold rounded-lg hover:bg-[#f2f3f6] transition-all"
              >
                Cancelar
              </button>
              <button
                onClick={handleNotifySubmit}
                disabled={isSendingAlert}
                className="px-4 py-1.5 bg-[#ba1a1a] hover:bg-red-700 text-white text-xs font-bold rounded-lg shadow-md transition-all flex items-center space-x-1.5"
              >
                {isSendingAlert ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Enviando SMS...</span>
                  </>
                ) : (
                  <>
                    <Send className="h-3.5 w-3.5" />
                    <span>Enviar SMS Masivo</span>
                  </>
                )}
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
