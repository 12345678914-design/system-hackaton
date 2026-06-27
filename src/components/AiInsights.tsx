import React, { useState, useEffect, useRef } from "react";
import { UserSession, Appointment, SystemNotification, Branch } from "../types";
import {
  Sparkles, Send, Mic, Paperclip, Clock, MapPin, AlertTriangle,
  Check, Loader2, Plus, X, Calendar, Building2, Zap, Coffee, Stethoscope,
  UserCheck, ClipboardList,
} from "lucide-react";

interface AiInsightsProps {
  session: UserSession;
  appointments: Appointment[];
  notifications: SystemNotification[];
  branches: Branch[];
  users?: UserSession[];
  onRefreshData: () => void;
}

interface AssignmentItem {
  appointmentId: string;
  doctorDni: string;
  doctorName: string;
}

interface AiChatMessage {
  sender: "ai" | "user";
  text: string;
  timestamp: string;
  hasActions?: boolean;
  actionType?: "whatsapp" | "assignments";
  isAlert?: boolean;
  assignments?: AssignmentItem[];
}

interface PersonalEvent {
  id: string;
  time: string;
  title: string;
  type: "personal" | "meeting" | "break";
}

export default function AiInsights({ session, appointments, branches, users = [], onRefreshData }: AiInsightsProps) {

  const isAdmin = session.role === "admin";
  const [messages, setMessages] = useState<AiChatMessage[]>([]);
  const [isAssigning, setIsAssigning] = useState(false);
  const [assignedIds, setAssignedIds] = useState<Set<string>>(new Set());
  const [inputVal, setInputVal] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [whatsappApplied, setWhatsappApplied] = useState(false);
  const [executingAction, setExecutingAction] = useState<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const [personalEvents, setPersonalEvents] = useState<PersonalEvent[]>([
    { id: "pe1", time: "13:00", title: "Almuerzo — Pausa clínica", type: "break" },
    { id: "pe2", time: "17:00", title: "Reunión semanal de médicos", type: "meeting" },
  ]);
  const [showAddEvent, setShowAddEvent] = useState(false);
  const [newEventTime, setNewEventTime] = useState("");
  const [newEventTitle, setNewEventTitle] = useState("");
  const [newEventType, setNewEventType] = useState<"personal" | "meeting" | "break">("personal");

  const today = new Date().toISOString().split("T")[0];
  const todayAppts = appointments
    .filter(a => a.doctorDni === session.dni && (a.date === today || !a.date))
    .sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime));

  const alertBranches = branches.filter(b => b.delayMinutes > 0 || b.status !== "normal");

  useEffect(() => {
    triggerAnalysis();
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

  const pendingAppointments = appointments.filter(a => a.status === "pending");

  const triggerAnalysis = async () => {
    setIsAnalyzing(true);
    setMessages([]);
    const now = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    try {
      if (isAdmin) {
        const res = await fetch("/api/copilot/admin-chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: "Analiza las solicitudes de cita pendientes y asigna el médico más adecuado según la especialidad de cada caso.",
            adminContext: { name: session.name, role: session.role, dni: session.dni },
            allAppointments: appointments,
            doctors: users,
          }),
        });
        const data = await res.json();
        const msg: AiChatMessage = {
          sender: "ai",
          text: data.text,
          timestamp: now,
          hasActions: !!data.assignments && data.assignments.length > 0,
          actionType: data.assignments?.length > 0 ? "assignments" : undefined,
          assignments: data.assignments || [],
        };
        setMessages([msg]);
      } else {
        const res = await fetch("/api/copilot/schedule-analysis", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            doctorName: session.name,
            speciality: session.speciality || "Médico General",
            appointments: todayAppts,
            branches,
            personalEvents,
          }),
        });
        const data = await res.json();
        setMessages(data.messages || []);
      }
    } catch {
      setMessages([{
        sender: "ai",
        text: "No se pudo conectar al motor de análisis. Verifica que el servidor esté activo.",
        timestamp: now,
      }]);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleConfirmAssignments = async (assignments: AssignmentItem[]) => {
    if (isAssigning || assignedIds.has(assignments[0]?.appointmentId)) return;
    setIsAssigning(true);
    const now = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    try {
      const res = await fetch("/api/appointments/assign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assignments }),
      });
      const data = await res.json();
      setAssignedIds(prev => {
        const next = new Set(prev);
        assignments.forEach(a => next.add(a.appointmentId));
        return next;
      });
      setMessages(prev => [...prev, {
        sender: "ai",
        text: `Asignación completada. ${data.count} cita${data.count !== 1 ? "s" : ""} confirmada${data.count !== 1 ? "s" : ""} y pacientes notificados automáticamente.`,
        timestamp: now,
      }]);
      onRefreshData();
    } catch {
      setMessages(prev => [...prev, {
        sender: "ai",
        text: "Error al confirmar las asignaciones. Intenta nuevamente.",
        timestamp: now,
      }]);
    } finally {
      setIsAssigning(false);
    }
  };

  const handleSendMessage = async (textToSend?: string) => {
    const text = textToSend || inputVal;
    if (!text.trim()) return;
    if (!textToSend) setInputVal("");

    const now = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    setMessages(prev => [...prev, { sender: "user", text, timestamp: now }]);
    setIsTyping(true);

    try {
      let data: any;
      if (isAdmin) {
        const res = await fetch("/api/copilot/admin-chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: text,
            adminContext: { name: session.name, role: session.role, dni: session.dni },
            allAppointments: appointments,
            doctors: users,
          }),
        });
        data = await res.json();
      } else {
        const res = await fetch("/api/copilot/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: text,
            userContext: { name: session.name, role: session.role, dni: session.dni, speciality: session.speciality },
          }),
        });
        data = await res.json();
      }
      setIsTyping(false);
      const newMsg: AiChatMessage = {
        sender: "ai",
        text: data.text,
        timestamp: now,
        hasActions: !!data.assignments && data.assignments.length > 0,
        actionType: data.assignments?.length > 0 ? "assignments" : undefined,
        assignments: data.assignments || [],
      };
      setMessages(prev => [...prev, newMsg]);
    } catch {
      setIsTyping(false);
      setMessages(prev => [...prev, {
        sender: "ai",
        text: "No se pudo conectar con el copiloto en este momento.",
        timestamp: now,
      }]);
    }
  };

  const handleNotifyPatients = async () => {
    if (whatsappApplied) return;
    setExecutingAction("whatsapp");
    try {
      await fetch("/api/notifications/notify-patients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messageText: "Estimado paciente de Clínica Vivanco, su médico tiene un imprevisto que generará un breve retraso. Le confirmaremos su nueva hora a la brevedad. Gracias por su comprensión.",
          reason: "Retraso detectado por Vivanco AI Copilot",
        }),
      });
      setWhatsappApplied(true);
      onRefreshData();
      setMessages(prev => [...prev, {
        sender: "ai",
        text: "Notificaciones enviadas a todos los pacientes afectados. Sus turnos han sido marcados para reprogramación y recibirán confirmación.",
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      }]);
    } catch (err) {
      console.error(err);
    } finally {
      setExecutingAction(null);
    }
  };

  const handleAddEvent = () => {
    if (!newEventTime || !newEventTitle.trim()) return;
    setPersonalEvents(prev => [...prev, {
      id: `pe${Date.now()}`,
      time: newEventTime,
      title: newEventTitle.trim(),
      type: newEventType,
    }]);
    setNewEventTime("");
    setNewEventTitle("");
    setNewEventType("personal");
    setShowAddEvent(false);
  };

  const allTimeline = [
    ...todayAppts.map(a => ({ time: a.scheduledTime, kind: "appt" as const, appt: a })),
    ...personalEvents.map(e => ({ time: e.time, kind: "event" as const, evt: e })),
  ].sort((a, b) => a.time.localeCompare(b.time));

  const apptDotClass = (status: string) => {
    if (status === "completed") return "border-green-500 bg-green-100";
    if (status === "in-consultation") return "border-blue-500 bg-blue-50";
    if (status === "waiting" || status === "checked-in") return "border-amber-500 bg-amber-50";
    if (status === "delayed") return "border-red-500 bg-red-50 animate-pulse";
    return "border-slate-300 bg-white";
  };

  const apptCardClass = (status: string) => {
    if (status === "completed") return "border-green-200 bg-green-50/60";
    if (status === "in-consultation") return "border-blue-300 bg-blue-50/60";
    if (status === "waiting" || status === "checked-in") return "border-amber-300 bg-amber-50/60";
    if (status === "delayed") return "border-red-300 bg-red-50/60";
    return "border-[#e2e5eb] bg-white";
  };

  const eventCardClass = (type: string) => {
    if (type === "meeting") return "border-purple-200 bg-purple-50/60";
    if (type === "break") return "border-green-200 bg-green-50/60";
    return "border-slate-200 bg-slate-50/60";
  };

  const eventDotClass = (type: string) => {
    if (type === "meeting") return "border-purple-500 bg-purple-100";
    if (type === "break") return "border-green-500 bg-green-100";
    return "border-slate-400 bg-slate-100";
  };

  const statusLabel = (status: string) => {
    const map: Record<string, string> = {
      completed: "Completado", "in-consultation": "En consulta",
      waiting: "Esperando", "checked-in": "En triaje",
      delayed: "Retrasado", scheduled: "Programado", postponed: "Pospuesto",
    };
    return map[status] || status;
  };

  const statusBadgeClass = (status: string) => {
    if (status === "completed") return "bg-green-100 text-green-800";
    if (status === "in-consultation") return "bg-blue-100 text-blue-800";
    if (status === "waiting" || status === "checked-in") return "bg-amber-100 text-amber-800";
    if (status === "delayed") return "bg-red-100 text-red-800";
    return "bg-gray-100 text-gray-600";
  };

  return (
    <div id="ai-insights-root" className="h-[calc(100vh-64px)] overflow-hidden flex flex-col lg:flex-row bg-[#f5f7fc]">

      {/* ─── LEFT: Agenda del día / Solicitudes pendientes (admin) ─── */}
      <div className="flex-1 overflow-y-auto border-r border-[#e2e5eb] flex flex-col">

        {/* Header sticky */}
        <div className="px-6 pt-5 pb-4 border-b border-[#e2e5eb] bg-white sticky top-0 z-10 shadow-sm">
          <div className="flex justify-between items-start">
            <div>
              <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
                {isAdmin
                  ? <ClipboardList className="h-4 w-4 text-[#005fb8]" />
                  : <Calendar className="h-4 w-4 text-[#005fb8]" />}
                {isAdmin ? "Solicitudes de Cita Pendientes" : "Agenda del Día"}
              </h2>
              <p className="text-[11px] text-[#7a8295] font-semibold mt-0.5">
                {isAdmin
                  ? `${pendingAppointments.length} solicitud${pendingAppointments.length !== 1 ? "es" : ""} esperando asignación de médico`
                  : `${new Date().toLocaleDateString("es-PE", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}${session.speciality ? ` · ${session.speciality}` : ""}`}
              </p>
            </div>
            {!isAdmin && (
            <button
              onClick={() => setShowAddEvent(v => !v)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-[#005fb8] hover:bg-blue-700 text-white text-xs font-bold rounded-xl transition-all shadow-sm"
            >
              <Plus className="h-3.5 w-3.5" />
              Evento
            </button>
            )}
          </div>

          {showAddEvent && (
            <div className="mt-4 p-4 bg-[#f4f7fd] border border-[#dde3f0] rounded-xl space-y-3">
              <p className="text-[11px] font-bold text-gray-600 uppercase tracking-wider">Nuevo evento personal</p>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="time"
                  value={newEventTime}
                  onChange={e => setNewEventTime(e.target.value)}
                  className="px-2 py-1.5 bg-white border border-[#d9dadd] rounded-lg text-xs focus:ring-1 focus:ring-[#005fb8] focus:outline-none"
                />
                <input
                  type="text"
                  placeholder="Descripción"
                  value={newEventTitle}
                  onChange={e => setNewEventTitle(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && handleAddEvent()}
                  className="col-span-2 px-2 py-1.5 bg-white border border-[#d9dadd] rounded-lg text-xs focus:ring-1 focus:ring-[#005fb8] focus:outline-none"
                />
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={newEventType}
                  onChange={e => setNewEventType(e.target.value as PersonalEvent["type"])}
                  className="px-2 py-1.5 bg-white border border-[#d9dadd] rounded-lg text-xs focus:outline-none flex-1"
                >
                  <option value="personal">Personal</option>
                  <option value="meeting">Reunión</option>
                  <option value="break">Pausa / Descanso</option>
                </select>
                <button onClick={handleAddEvent} className="px-3 py-1.5 bg-[#006d31] text-white text-xs font-bold rounded-lg hover:bg-green-800">
                  Agregar
                </button>
                <button onClick={() => setShowAddEvent(false)} className="px-3 py-1.5 border border-[#d9dadd] text-gray-500 text-xs font-bold rounded-lg hover:bg-gray-50">
                  Cancelar
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="p-6 flex-1 space-y-5">

          {/* ── ADMIN: lista de solicitudes pendientes ── */}
          {isAdmin && (
            pendingAppointments.length === 0 ? (
              <div className="py-14 text-center">
                <UserCheck className="h-10 w-10 text-green-300 mx-auto mb-3" />
                <p className="text-xs text-gray-400 font-semibold">No hay solicitudes pendientes.</p>
                <p className="text-[11px] text-gray-300 mt-1">Todas las citas tienen médico asignado.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {pendingAppointments.map(a => (
                  <div key={a.id} className="bg-white border border-[#e2e5eb] rounded-xl p-3.5 space-y-2 shadow-sm hover:shadow-md hover:border-blue-300 transition-all">
                    <div className="flex justify-between items-start gap-2">
                      <div className="min-w-0">
                        <span className="text-[10px] bg-amber-50 text-amber-800 border border-amber-200 font-black px-2 py-0.5 rounded-full uppercase tracking-wider">
                          Pendiente de asignación
                        </span>
                        <p className="text-xs font-black text-gray-900 mt-1.5 truncate">{a.patientName}</p>
                        <p className="text-[10px] text-[#5c6066] mt-0.5 font-mono">DNI {a.patientDni}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-[10px] text-gray-400 font-mono">{a.date}</p>
                        <p className="text-xs font-black text-[#005fb8]">{a.originalTime}</p>
                      </div>
                    </div>
                    <div className="pt-2 border-t border-gray-100">
                      <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Motivo / Especialidad solicitada</p>
                      <p className="text-xs text-gray-700 mt-0.5 leading-relaxed">{a.reason}</p>
                    </div>
                    {a.notes && (
                      <p className="text-[10px] text-[#5c6066] italic bg-[#f4f7fd] px-2.5 py-1.5 rounded-lg">{a.notes}</p>
                    )}
                  </div>
                ))}
              </div>
            )
          )}

          {/* ── DOCTOR: alertas de otras sedes ── */}
          {!isAdmin && alertBranches.length > 0 && (
            <div className="space-y-2">
              <p className="text-[10px] font-black uppercase tracking-wider text-[#7a8295] flex items-center gap-1.5">
                <Building2 className="h-3.5 w-3.5" />
                Alertas de otras sedes
              </p>
              {alertBranches.map(branch => (
                <div key={branch.id} className="flex items-center justify-between px-3.5 py-2.5 bg-amber-50 border border-amber-200 rounded-xl">
                  <div className="flex items-center gap-2">
                    <MapPin className="h-3.5 w-3.5 text-amber-700 shrink-0" />
                    <div>
                      <p className="text-xs font-bold text-amber-900">{branch.name}</p>
                      <p className="text-[10px] text-amber-700">{branch.address}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {branch.delayMinutes > 0 && (
                      <span className="text-[10px] bg-amber-100 border border-amber-300 text-amber-800 font-black px-2 py-0.5 rounded-full">
                        +{branch.delayMinutes} min
                      </span>
                    )}
                    {branch.status === "danger" && (
                      <AlertTriangle className="h-3.5 w-3.5 text-red-500 animate-pulse" />
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* ── DOCTOR: Timeline unificada ── */}
          {!isAdmin && allTimeline.length === 0 ? (
            <div className="py-14 text-center">
              <Calendar className="h-10 w-10 text-gray-200 mx-auto mb-3" />
              <p className="text-xs text-gray-400 font-semibold">No hay citas ni eventos para hoy.</p>
              <p className="text-[11px] text-gray-300 mt-1">Agrega un evento personal con el botón superior.</p>
            </div>
          ) : (
            <div className="relative pl-5 border-l-2 border-[#e2e5eb] space-y-4">
              {allTimeline.map((item) => {
                if (item.kind === "appt") {
                  const a = item.appt!;
                  return (
                    <div key={a.id} className="relative">
                      <span className={`absolute -left-[25px] top-4 h-3.5 w-3.5 rounded-full border-2 ${apptDotClass(a.status)}`} />
                      <div className="flex items-start gap-3">
                        <span className="text-[11px] font-black text-[#005fb8] font-mono mt-3.5 shrink-0 w-10 text-right leading-none">
                          {a.scheduledTime}
                        </span>
                        <div className={`flex-1 rounded-xl border p-3.5 ${apptCardClass(a.status)}`}>
                          <div className="flex justify-between items-start gap-2 flex-wrap">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <Stethoscope className="h-3 w-3 text-[#005fb8] shrink-0" />
                                <span className="text-xs font-black text-gray-900 truncate">{a.patientName}</span>
                                {a.priority === "urgent" && (
                                  <span className="text-[9px] bg-amber-100 border border-amber-200 text-amber-800 font-black px-1.5 py-0.5 rounded-full shrink-0">Urgente</span>
                                )}
                                {a.priority === "immediate" && (
                                  <span className="text-[9px] bg-red-100 border border-red-200 text-red-800 font-black px-1.5 py-0.5 rounded-full shrink-0 animate-pulse">Inmediata</span>
                                )}
                              </div>
                              <p className="text-[10px] text-gray-500 mt-0.5 truncate">
                                {a.reason} · <span className="font-mono">DNI {a.patientDni}</span>
                              </p>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              {a.delayMinutes > 0 && (
                                <span className="text-[9px] bg-amber-50 border border-amber-300 text-amber-700 font-black px-1.5 py-0.5 rounded-full">
                                  +{a.delayMinutes}m
                                </span>
                              )}
                              <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${statusBadgeClass(a.status)}`}>
                                {statusLabel(a.status)}
                              </span>
                            </div>
                          </div>
                          {a.originalTime !== a.scheduledTime && (
                            <p className="text-[10px] text-amber-700 mt-1.5 font-semibold flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              Original: <span className="line-through text-gray-400">{a.originalTime}</span> → <span className="font-black">{a.scheduledTime}</span>
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                } else {
                  const e = item.evt!;
                  return (
                    <div key={e.id} className="relative">
                      <span className={`absolute -left-[25px] top-4 h-3.5 w-3.5 rounded-full border-2 ${eventDotClass(e.type)}`} />
                      <div className="flex items-start gap-3">
                        <span className="text-[11px] font-black text-purple-600 font-mono mt-3.5 shrink-0 w-10 text-right leading-none">
                          {e.time}
                        </span>
                        <div className={`flex-1 rounded-xl border p-3.5 ${eventCardClass(e.type)} flex items-center justify-between`}>
                          <div className="flex items-center gap-2 min-w-0">
                            {e.type === "break" ? (
                              <Coffee className="h-3.5 w-3.5 text-green-600 shrink-0" />
                            ) : (
                              <Building2 className="h-3.5 w-3.5 text-purple-600 shrink-0" />
                            )}
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-gray-800 truncate">{e.title}</p>
                              <span className="text-[10px] text-gray-400">
                                {e.type === "break" ? "Pausa" : e.type === "meeting" ? "Reunión" : "Personal"}
                              </span>
                            </div>
                          </div>
                          <button
                            onClick={() => setPersonalEvents(prev => prev.filter(x => x.id !== e.id))}
                            className="p-1 text-gray-300 hover:text-red-400 rounded-lg transition-colors shrink-0 ml-2"
                            title="Eliminar evento"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                }
              })}
            </div>
          )}
        </div>
      </div>

      {/* ─── RIGHT: AI Copilot ─── */}
      <div className="w-full lg:w-[460px] bg-white border-l border-[#e2e5eb] flex flex-col shrink-0 shadow-xl">

        {/* Header */}
        <div className="p-4 border-b border-[#2a2f3a] bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="h-8 w-8 rounded-lg bg-blue-500 flex items-center justify-center shadow-inner">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-xs font-black tracking-wider uppercase">Vivanco AI Copilot</h3>
              <div className="flex items-center space-x-1 mt-0.5">
                <span className={`h-1.5 w-1.5 rounded-full ${isAnalyzing ? "bg-amber-400 animate-pulse" : "bg-cyan-400 animate-pulse"}`} />
                <span className={`text-[9px] font-bold tracking-wider uppercase ${isAnalyzing ? "text-amber-400" : "text-cyan-400"}`}>
                  {isAnalyzing ? "Analizando agenda con IA..." : "Monitoreo activo"}
                </span>
              </div>
            </div>
          </div>
          <button
            onClick={triggerAnalysis}
            disabled={isAnalyzing}
            className="p-1.5 bg-slate-700 hover:bg-slate-600 rounded-lg transition-all disabled:opacity-40"
            title="Re-analizar agenda ahora"
          >
            <Zap className={`h-3.5 w-3.5 text-cyan-400 ${isAnalyzing ? "animate-pulse" : ""}`} />
          </button>
        </div>

        {/* Messages */}
        <div className="flex-1 p-4 overflow-y-auto space-y-3 bg-slate-50/50 min-h-0">

          {isAnalyzing && messages.length === 0 && (
            <div className="mr-auto max-w-[88%]">
              <div className="p-3.5 bg-white border border-[#e2e5eb] rounded-xl rounded-bl-none shadow-sm text-xs text-slate-600 flex items-center gap-2">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#005fb8] shrink-0" />
                <span className="animate-pulse">
                  {isAdmin ? "Revisando solicitudes pendientes con IA..." : "Analizando tu agenda con IA..."}
                </span>
              </div>
            </div>
          )}

          {messages.map((msg, idx) => (
            <div
              key={idx}
              className={`flex flex-col space-y-1 max-w-[88%] ${msg.sender === "user" ? "ml-auto items-end" : "mr-auto items-start"}`}
            >
              <div className={`p-3.5 rounded-xl text-xs leading-relaxed ${
                msg.sender === "user"
                  ? "bg-[#005fb8] text-white rounded-br-none shadow-sm"
                  : msg.isAlert
                  ? "bg-amber-50 border border-amber-200 text-amber-900 rounded-bl-none shadow-sm"
                  : msg.hasActions
                  ? "bg-slate-900 text-white rounded-bl-none shadow-md"
                  : "bg-white text-gray-800 border border-[#e2e5eb] rounded-bl-none shadow-sm"
              }`}>
                {msg.isAlert && !msg.hasActions && (
                  <div className="flex items-center gap-1.5 mb-2 text-amber-700 font-bold text-[10px] uppercase tracking-wider">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Alerta de retraso
                  </div>
                )}
                {msg.text}

                {msg.hasActions && msg.actionType === "whatsapp" && (
                  <div className="mt-3 pt-3 border-t border-slate-700 flex flex-wrap gap-2">
                    <button
                      onClick={handleNotifyPatients}
                      disabled={whatsappApplied || executingAction !== null}
                      className={`px-3 py-1.5 rounded-lg text-[10px] font-black flex items-center gap-1.5 transition-all ${
                        whatsappApplied
                          ? "bg-green-800/80 text-green-200 border border-green-700 cursor-default"
                          : "bg-blue-500 hover:bg-blue-400 text-white shadow-sm cursor-pointer"
                      }`}
                    >
                      {executingAction === "whatsapp" ? (
                        <><Loader2 className="h-3 w-3 animate-spin" /><span>Enviando...</span></>
                      ) : whatsappApplied ? (
                        <><Check className="h-3 w-3" /><span>Notificado</span></>
                      ) : (
                        <><Send className="h-3 w-3" /><span>Notificar pacientes</span></>
                      )}
                    </button>
                  </div>
                )}

                {msg.hasActions && msg.actionType === "assignments" && msg.assignments && msg.assignments.length > 0 && (
                  <div className="mt-3 pt-3 border-t border-slate-700 space-y-2">
                    <div className="space-y-1.5">
                      {msg.assignments.map(a => {
                        const appt = appointments.find(ap => ap.id === a.appointmentId);
                        const done = assignedIds.has(a.appointmentId);
                        return (
                          <div key={a.appointmentId} className={`flex items-center justify-between text-[10px] px-2.5 py-1.5 rounded-lg ${done ? "bg-green-900/40" : "bg-slate-700/60"}`}>
                            <span className="font-semibold truncate mr-2">{appt?.patientName || a.appointmentId}</span>
                            <span className={`font-black shrink-0 ${done ? "text-green-300" : "text-cyan-300"}`}>
                              {done ? "✓ " : "→ "}{a.doctorName}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                    <button
                      onClick={() => handleConfirmAssignments(msg.assignments!)}
                      disabled={isAssigning || msg.assignments.every(a => assignedIds.has(a.appointmentId))}
                      className={`w-full px-3 py-2 rounded-lg text-[10px] font-black flex items-center justify-center gap-1.5 transition-all ${
                        msg.assignments.every(a => assignedIds.has(a.appointmentId))
                          ? "bg-green-800/80 text-green-200 border border-green-700 cursor-default"
                          : "bg-[#005fb8] hover:bg-blue-500 text-white shadow-sm cursor-pointer"
                      }`}
                    >
                      {isAssigning ? (
                        <><Loader2 className="h-3 w-3 animate-spin" /><span>Asignando...</span></>
                      ) : msg.assignments.every(a => assignedIds.has(a.appointmentId)) ? (
                        <><Check className="h-3 w-3" /><span>Asignaciones confirmadas</span></>
                      ) : (
                        <><UserCheck className="h-3 w-3" /><span>Confirmar asignaciones ({msg.assignments.length})</span></>
                      )}
                    </button>
                  </div>
                )}
              </div>
              <span className="text-[9px] text-gray-400 font-mono px-1">{msg.timestamp}</span>
            </div>
          ))}

          {isTyping && (
            <div className="mr-auto max-w-[80%]">
              <div className="p-3 bg-white border border-[#e2e5eb] rounded-xl rounded-bl-none text-xs text-gray-500 flex items-center space-x-2 shadow-sm">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#005fb8]" />
                <span className="animate-pulse font-medium">Copiloto analizando...</span>
              </div>
            </div>
          )}

          <div ref={chatEndRef} />
        </div>

        {/* Input */}
        <div className="p-4 border-t border-[#e2e5eb] bg-[#f8f9fc] space-y-2.5">
          <div className="flex gap-2 overflow-x-auto pb-1">
            {(isAdmin ? [
              "Asignar médicos a solicitudes pendientes",
              "¿Cuántas citas hay pendientes?",
              "Resumen del estado de citas",
            ] : [
              "¿Qué retrasos predices para hoy?",
              "Resume mis citas urgentes",
              "¿Cómo optimizo mi agenda?",
            ]).map(q => (
              <button
                key={q}
                onClick={() => handleSendMessage(q)}
                className="shrink-0 px-2.5 py-1 bg-white border border-[#e2e5eb] hover:border-[#005fb8] hover:text-[#005fb8] text-[#7a8295] text-[10px] font-bold rounded-full transition-all"
              >
                {q}
              </button>
            ))}
          </div>

          <div className="relative">
            <input
              type="text"
              placeholder={isAdmin ? "Gestionar citas, asignar médicos, consultar estado..." : "Pregunta sobre tu agenda, pacientes o predicciones..."}
              value={inputVal}
              onChange={e => setInputVal(e.target.value)}
              onKeyDown={e => e.key === "Enter" && handleSendMessage()}
              className="w-full pl-3 pr-10 py-3 bg-white border border-[#e2e5eb] rounded-xl text-xs placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#005fb8]/30 focus:border-[#005fb8] shadow-sm text-[#141414]"
            />
            <button
              onClick={() => handleSendMessage()}
              className="absolute right-2 top-2 p-1.5 bg-[#005fb8] text-white rounded-lg hover:bg-blue-700 transition-all"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex justify-between items-center px-0.5">
            <div className="flex items-center space-x-1 text-gray-400">
              <button
                onClick={() => handleSendMessage("¿Qué retrasos predices para las próximas 2 horas?")}
                className="p-1.5 hover:bg-slate-200 hover:text-gray-700 rounded-lg transition-colors"
                title="Consulta rápida de retrasos"
              >
                <Mic className="h-4 w-4" />
              </button>
              <button className="p-1.5 hover:bg-slate-200 hover:text-gray-700 rounded-lg transition-colors" title="Adjuntar">
                <Paperclip className="h-4 w-4" />
              </button>
            </div>
            <span className="text-[10px] text-gray-400 font-medium">Impulsado por Groq · Llama 3.3</span>
          </div>
        </div>

      </div>
    </div>
  );
}
