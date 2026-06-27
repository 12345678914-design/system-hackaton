import React, { useState, useEffect, useRef } from "react";
import { UserSession, Appointment, ClinicalRecord, ChatMessage } from "../types";
import {
  Heart,
  Clock,
  MapPin,
  User,
  MessageSquare,
  CheckCircle2,
  Sparkles,
  Accessibility,
  Coffee,
  Send,
  Loader2,
  LogOut,
  FileText,
  Phone,
  Settings,
  Sun,
  Moon,
} from "lucide-react";
import { useTheme } from "../context/ThemeContext";

interface PatientAppProps {
  session: UserSession;
  appointments: Appointment[];
  clinicalRecords: ClinicalRecord[];
  chatMessages: ChatMessage[];
  users: UserSession[];
  onRefreshData: () => void;
  onLogout: () => void;
}

interface BookingIntent {
  specialty: string;
  reason: string;
  preferredTime: string;
  preferredDate: string;
}

const CALMING_QUOTES = [
  "En Clínica Vivanco nos tomamos el tiempo para dar un cuidado de máxima calidad. Respira hondo, tu salud está en manos expertas.",
  "Contamos con café, té y áreas de descanso templadas preparadas para ti en el hall central.",
  "La medicina de calidad requiere precisión y paciencia. Agradecemos su confianza.",
  "Mantener la calma reduce la presión arterial. Disfruta un momento en nuestra sala de espera.",
];

type Tab = "home" | "schedule" | "chat" | "profile";

export default function PatientApp({
  session,
  appointments,
  clinicalRecords,
  chatMessages,
  users,
  onRefreshData,
  onLogout,
}: PatientAppProps) {
  const [activeTab, setActiveTab] = useState<Tab>("home");
  const [accessibleMode, setAccessibleMode] = useState(false);
  const [showSettingsMenu, setShowSettingsMenu] = useState(false);
  const [quoteIdx, setQuoteIdx] = useState(0);
  const [typedMessage, setTypedMessage] = useState("");
  const [isSendingMessage, setIsSendingMessage] = useState(false);
  const [isAiAnswering, setIsAiAnswering] = useState(false);
  const [pendingBooking, setPendingBooking] = useState<BookingIntent | null>(null);
  const [isConfirmingBooking, setIsConfirmingBooking] = useState(false);
  const chatBottomRef = useRef<HTMLDivElement>(null);
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  useEffect(() => {
    const timer = setInterval(() => setQuoteIdx(p => (p + 1) % CALMING_QUOTES.length), 10000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (activeTab === "chat") {
      chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [chatMessages, isAiAnswering, activeTab]);

  const myAppointments = appointments.filter(a => a.patientDni === session.dni);
  const activeAppointment = myAppointments.find(a =>
    ["scheduled", "checked-in", "waiting", "delayed", "postponed"].includes(a.status)
  );
  const myRecords = clinicalRecords.filter(r => r.patientDni === session.dni);
  const conversation = chatMessages.filter(m => m.fromDni === session.dni || m.toDni === session.dni);

  // DNI del doctor para el chat (activo, histórico, o sistema)
  const chatDoctorDni =
    activeAppointment?.doctorDni ||
    myAppointments[myAppointments.length - 1]?.doctorDni ||
    "00000001";

  const handlePostpone = async (minutes: number) => {
    if (!activeAppointment) return;
    try {
      await fetch("/api/appointments/postpone", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ appointmentId: activeAppointment.id, minutes }),
      });
      onRefreshData();
    } catch (err) { console.error(err); }
  };

  const [showTimeChangeForm, setShowTimeChangeForm] = useState(false);
  const [requestedTime, setRequestedTime] = useState("");
  const [isRequestingTime, setIsRequestingTime] = useState(false);
  const [timeChangeSent, setTimeChangeSent] = useState(false);

  const handleRequestTimeChange = async () => {
    if (!activeAppointment || !requestedTime || isRequestingTime) return;
    setIsRequestingTime(true);
    try {
      await fetch("/api/appointments/request-time-change", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          appointmentId: activeAppointment.id,
          patientName: session.name,
          patientDni: session.dni,
          requestedTime,
          currentTime: activeAppointment.scheduledTime,
        }),
      });
      setTimeChangeSent(true);
      setShowTimeChangeForm(false);
      onRefreshData();
    } catch (err) { console.error(err); } finally {
      setIsRequestingTime(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!typedMessage.trim() || isSendingMessage || isAiAnswering) return;

    const userMsg = typedMessage;
    setTypedMessage("");
    setIsSendingMessage(true);
    setPendingBooking(null);

    try {
      await fetch("/api/chat/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fromDni: session.dni, toDni: chatDoctorDni, text: userMsg }),
      });
      onRefreshData();

      setIsAiAnswering(true);
      const aiRes = await fetch("/api/copilot/patient-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: userMsg,
          patientContext: session,
          doctors: users,
          conversationHistory: conversation.slice(-8),
        }),
      });
      const aiData = await aiRes.json();

      await fetch("/api/chat/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fromDni: chatDoctorDni,
          toDni: session.dni,
          text: `[AI Copilot Vivanco]: ${aiData.text}`,
        }),
      });
      onRefreshData();

      if (aiData.bookingIntent) {
        setPendingBooking(aiData.bookingIntent);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsSendingMessage(false);
      setIsAiAnswering(false);
    }
  };

  const handleConfirmBooking = async () => {
    if (!pendingBooking || isConfirmingBooking) return;
    setIsConfirmingBooking(true);
    try {
      await fetch("/api/appointments/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientDni: session.dni,
          patientName: session.name,
          specialty: pendingBooking.specialty,
          reason: pendingBooking.reason,
          preferredDate: pendingBooking.preferredDate,
          preferredTime: pendingBooking.preferredTime,
        }),
      });
      await fetch("/api/chat/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fromDni: chatDoctorDni,
          toDni: session.dni,
          text: `[AI Copilot Vivanco]: Tu solicitud de cita de ${pendingBooking.specialty} para el ${pendingBooking.preferredDate} a las ${pendingBooking.preferredTime} ha sido enviada. El administrador asignará tu médico en breve y recibirás una confirmación.`,
        }),
      });
      setPendingBooking(null);
      onRefreshData();
    } catch (err) {
      console.error(err);
    } finally {
      setIsConfirmingBooking(false);
    }
  };

  const navItems: { id: Tab; label: string; Icon: React.ElementType }[] = [
    { id: "home",     label: "Inicio",    Icon: Heart },
    { id: "schedule", label: "Historial", Icon: FileText },
    { id: "chat",     label: "Chat",      Icon: MessageSquare },
    { id: "profile",  label: "Mi Perfil", Icon: User },
  ];

  return (
    <div className={`min-h-screen bg-[#f0f4f8] flex flex-col w-full ${accessibleMode ? "text-lg" : "text-sm"}`}>

      {/* ── Header ─────────────────────────────────────── */}
      <header className="bg-white border-b border-[#e2e5eb] sticky top-0 z-50 shadow-sm">
        <div className="max-w-4xl mx-auto px-3 h-14 flex items-center justify-between gap-2">

          {/* Brand */}
          <div className="flex items-center space-x-2 shrink-0">
            <div className="bg-[#005fb8] text-white p-1.5 rounded-lg shadow-sm">
              <Heart className="h-4 w-4 stroke-[2.5]" />
            </div>
            <div>
              <h1 className={`font-black text-gray-900 leading-tight ${accessibleMode ? "text-base" : "text-sm"}`}>
                MiSalud Vivanco
              </h1>
              <p className="text-[9px] text-[#5c6066] uppercase tracking-widest font-bold hidden sm:block">Portal del Paciente</p>
            </div>
          </div>

          {/* Desktop Nav */}
          <nav className="hidden md:flex items-center space-x-0.5">
            {navItems.map(({ id, label, Icon }) => (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                className={`relative px-3 py-2 text-xs font-bold rounded-lg transition-all flex items-center space-x-1.5 ${
                  activeTab === id
                    ? "bg-[#e1f0ff] text-[#005fb8]"
                    : "text-[#5c6066] hover:bg-[#f4f7fd] hover:text-[#141414]"
                }`}
              >
                <Icon className="h-3.5 w-3.5 stroke-[2.5]" />
                <span>{label}</span>
                {id === "chat" && conversation.length > 0 && activeTab !== "chat" && (
                  <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-indigo-500 animate-pulse" />
                )}
              </button>
            ))}
          </nav>

          {/* Right controls */}
          <div className="flex items-center space-x-1.5 shrink-0">
            <button
              onClick={() => setAccessibleMode(v => !v)}
              title="Vista Accesible"
              className={`flex items-center space-x-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-bold transition-all ${
                accessibleMode
                  ? "bg-amber-50 border-amber-300 text-amber-800"
                  : "bg-[#f4f7fd] border-[#dde3f0] text-[#5c6066] hover:border-[#005fb8] hover:text-[#005fb8]"
              }`}
            >
              <Accessibility className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">{accessibleMode ? "Vista Accesible ON" : "Vista Accesible"}</span>
            </button>

            {/* Settings button with dropdown */}
            <div className="relative">
              <button
                onClick={() => setShowSettingsMenu(v => !v)}
                title="Configuración"
                className={`p-2 rounded-lg transition-all ${
                  showSettingsMenu
                    ? "bg-[#e1f0ff] text-[#005fb8]"
                    : "text-[#5c6066] hover:text-[#141414] hover:bg-[#f4f7fd]"
                }`}
              >
                <Settings className="h-4 w-4" />
              </button>

              {showSettingsMenu && (
                <div className="absolute right-0 mt-2 w-60 bg-white border border-[#e2e5eb] rounded-2xl shadow-2xl shadow-blue-100/30 z-50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-[#e2e5eb] bg-[#f8f9fc]">
                    <span className="text-[10px] font-extrabold text-[#141414] uppercase tracking-wider">Configuración</span>
                  </div>

                  <div className="p-4 space-y-3">
                    <p className="text-[10px] font-bold text-[#5c6066] uppercase tracking-widest">Apariencia</p>
                    <div className="flex items-center justify-between p-3 bg-[#f4f7fd] rounded-xl border border-[#dde3f0]">
                      <div className="flex items-center space-x-2.5">
                        {isDark
                          ? <Moon className="h-4 w-4 text-[#58a6ff]" />
                          : <Sun className="h-4 w-4 text-amber-500" />}
                        <div>
                          <p className="text-xs font-bold text-[#141414]">{isDark ? "Modo Oscuro" : "Modo Claro"}</p>
                          <p className="text-[10px] text-[#5c6066]">{isDark ? "Tema oscuro activo" : "Tema claro activo"}</p>
                        </div>
                      </div>
                      <button
                        onClick={toggleTheme}
                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-200 focus:outline-none ${isDark ? "bg-[#005fb8]" : "bg-[#d9dadd]"}`}
                      >
                        <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-md transition-transform duration-200 ${isDark ? "translate-x-6" : "translate-x-1"}`} />
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={() => { if (isDark) toggleTheme(); }}
                        className={`flex items-center justify-center space-x-1.5 py-2 px-3 rounded-lg text-[10px] font-bold border transition-all ${
                          !isDark ? "bg-[#e1f0ff] border-[#005fb8] text-[#005fb8]" : "bg-transparent border-[#e2e5eb] text-[#5c6066] hover:bg-[#f4f7fd]"
                        }`}
                      >
                        <Sun className="h-3 w-3" />
                        <span>Claro</span>
                      </button>
                      <button
                        onClick={() => { if (!isDark) toggleTheme(); }}
                        className={`flex items-center justify-center space-x-1.5 py-2 px-3 rounded-lg text-[10px] font-bold border transition-all ${
                          isDark ? "bg-[#1c3050] border-[#58a6ff] text-[#58a6ff]" : "bg-transparent border-[#e2e5eb] text-[#5c6066] hover:bg-[#f4f7fd]"
                        }`}
                      >
                        <Moon className="h-3 w-3" />
                        <span>Oscuro</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={onLogout}
              title="Cerrar sesión"
              className="flex items-center space-x-1.5 px-2.5 py-1.5 rounded-lg border border-red-100 text-red-500 hover:bg-red-50 hover:border-red-200 text-xs font-bold transition-all"
            >
              <LogOut className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">Salir</span>
            </button>
          </div>
        </div>
      </header>

      {/* ── Main Content ───────────────────────────────── */}
      <div className="flex-1 w-full max-w-4xl mx-auto px-3 py-4 space-y-4 pb-20 md:pb-6">

        {/* ══ HOME ══ */}
        {activeTab === "home" && (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">

            {/* Left — 8 cols */}
            <div className="md:col-span-8 space-y-4">

              {/* Welcome banner */}
              <div className="bg-gradient-to-br from-[#005fb8] to-[#0074e0] text-white rounded-2xl p-5 relative overflow-hidden shadow-md">
                <div className="absolute top-0 right-0 w-40 h-40 bg-white/10 rounded-full -mr-10 -mt-10 blur-2xl" />
                <p className="text-blue-200 text-[11px] font-bold uppercase tracking-wider">¡Bienvenido de nuevo!</p>
                <h2 className={`font-extrabold tracking-tight mt-1 ${accessibleMode ? "text-2xl" : "text-xl"}`}>
                  {session.name.split(" ")[0]} {session.name.split(" ")[2] || ""}
                </h2>
                <div className="flex items-center space-x-1.5 mt-3 text-blue-200 text-xs">
                  <MapPin className="h-3.5 w-3.5 shrink-0" />
                  <span className="font-semibold">Sede San Isidro · Av. Javier Prado</span>
                </div>
              </div>

              {/* Cita activa o sin citas */}
              {activeAppointment ? (
                <div className="bg-white border border-[#e2e5eb] rounded-2xl p-4 shadow-sm space-y-3">
                  <div className="flex justify-between items-start">
                    <div>
                      <span className="bg-[#e1f0ff] text-[#005fb8] text-[10px] font-extrabold px-2.5 py-1 rounded-full uppercase tracking-wider">
                        Cita Activa
                      </span>
                      <h3 className={`font-black text-gray-900 mt-2 ${accessibleMode ? "text-xl" : "text-sm"}`}>
                        {activeAppointment.reason}
                      </h3>
                      <p className="text-xs text-[#5c6066] mt-0.5 font-medium">{activeAppointment.doctorName}</p>
                    </div>
                    <div className="p-2 bg-[#e1f0ff] rounded-xl text-[#005fb8] shrink-0">
                      <Clock className="h-5 w-5 animate-pulse" />
                    </div>
                  </div>

                  {/* Horario */}
                  <div className="bg-[#f4f7fd] p-3 rounded-xl border border-[#dde3f0] flex items-center justify-between gap-3">
                    <div>
                      <span className="text-[10px] text-[#5c6066] font-bold uppercase block">Hora programada</span>
                      <div className="flex items-center space-x-2 mt-0.5">
                        {activeAppointment.delayMinutes > 0 ? (
                          <>
                            <span className={`line-through text-gray-400 font-bold ${accessibleMode ? "text-lg" : "text-base"}`}>
                              {activeAppointment.originalTime}
                            </span>
                            <span className={`font-black text-[#005fb8] ${accessibleMode ? "text-2xl" : "text-xl"}`}>
                              {activeAppointment.scheduledTime}
                            </span>
                          </>
                        ) : (
                          <span className={`font-black text-gray-800 ${accessibleMode ? "text-2xl" : "text-xl"}`}>
                            {activeAppointment.originalTime}
                          </span>
                        )}
                      </div>
                    </div>
                    {activeAppointment.delayMinutes > 0 && (
                      <div className="bg-amber-50 text-amber-800 px-3 py-1.5 rounded-lg border border-amber-200 text-center shrink-0">
                        <p className="text-[9px] font-black uppercase">Retraso</p>
                        <p className="text-sm font-extrabold">+{activeAppointment.delayMinutes} min</p>
                      </div>
                    )}
                  </div>

                  {/* Frase tranquilizadora */}
                  <div className="p-3 bg-green-50 border border-green-200 rounded-xl flex items-start space-x-2">
                    <Coffee className="h-4 w-4 text-green-700 shrink-0 mt-0.5" />
                    <p className="text-xs text-green-800 italic font-semibold leading-relaxed">
                      "{CALMING_QUOTES[quoteIdx]}"
                    </p>
                  </div>

                  {/* Acciones */}
                  <div className="space-y-2">

                    {/* Solicitud de cambio de hora */}
                    {timeChangeSent ? (
                      <div className="flex items-center space-x-2 p-3 bg-green-50 border border-green-200 rounded-xl">
                        <CheckCircle2 className="h-4 w-4 text-green-700 shrink-0" />
                        <p className={`text-green-800 font-bold ${accessibleMode ? "text-sm" : "text-xs"}`}>
                          Solicitud enviada al administrador. Te notificaremos cuando sea aprobada.
                        </p>
                      </div>
                    ) : showTimeChangeForm ? (
                      <div className="bg-[#f4f7fd] border border-[#dde3f0] rounded-xl p-3 space-y-2.5">
                        <p className={`font-bold text-gray-700 ${accessibleMode ? "text-sm" : "text-xs"}`}>
                          Selecciona tu nueva hora preferida:
                        </p>
                        <input
                          type="time"
                          value={requestedTime}
                          onChange={e => setRequestedTime(e.target.value)}
                          className={`w-full px-3 py-2 bg-white border border-[#dde3f0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#005fb8]/30 focus:border-[#005fb8] font-mono ${accessibleMode ? "text-base" : "text-xs"}`}
                        />
                        <div className="flex space-x-2">
                          <button
                            onClick={handleRequestTimeChange}
                            disabled={!requestedTime || isRequestingTime}
                            className={`flex-1 bg-[#005fb8] hover:bg-blue-700 text-white rounded-xl font-bold transition-all flex items-center justify-center space-x-2 disabled:opacity-50 ${accessibleMode ? "py-3 text-sm" : "py-2 text-xs"}`}
                          >
                            {isRequestingTime
                              ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              : <Send className="h-3.5 w-3.5" />}
                            <span>{isRequestingTime ? "Enviando..." : "Enviar solicitud"}</span>
                          </button>
                          <button
                            onClick={() => setShowTimeChangeForm(false)}
                            className={`px-3 border border-[#dde3f0] text-[#5c6066] rounded-xl font-bold hover:bg-white transition-all ${accessibleMode ? "py-3 text-sm" : "py-2 text-xs"}`}
                          >
                            Cancelar
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        onClick={() => { setShowTimeChangeForm(true); setRequestedTime(activeAppointment.scheduledTime); }}
                        className={`w-full bg-[#005fb8] hover:bg-blue-700 text-white rounded-xl font-bold shadow-sm transition-all flex items-center justify-center space-x-2 ${
                          accessibleMode ? "py-4 text-base" : "py-2.5 text-xs"
                        }`}
                      >
                        <Clock className="h-4 w-4 stroke-[2.5]" />
                        <span>Solicitar cambio de hora</span>
                      </button>
                    )}

                    <div className="grid grid-cols-2 gap-2">
                      {[15, 30].map(min => (
                        <button
                          key={min}
                          onClick={() => handlePostpone(min)}
                          className={`border border-[#dde3f0] text-[#5c6066] rounded-xl font-bold hover:bg-[#f4f7fd] transition-all flex items-center justify-center space-x-1.5 ${
                            accessibleMode ? "py-4 text-base" : "py-2 text-xs"
                          }`}
                        >
                          <Clock className="h-3.5 w-3.5 text-[#005fb8]" />
                          <span>Posponer +{min} min</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="bg-white border border-[#e2e5eb] rounded-2xl p-6 text-center shadow-sm space-y-3">
                  <CheckCircle2 className="h-10 w-10 text-[#006d31] mx-auto" />
                  <h3 className="font-extrabold text-gray-900 text-sm">Sin citas programadas hoy</h3>
                  <p className="text-xs text-[#5c6066] leading-relaxed max-w-xs mx-auto">
                    Tus consultas anteriores están disponibles en la sección Historial.
                  </p>
                  <button
                    onClick={() => setActiveTab("chat")}
                    className="mt-2 inline-flex items-center space-x-1.5 px-4 py-2 bg-[#e1f0ff] text-[#005fb8] text-xs font-bold rounded-xl hover:bg-blue-100 transition-all"
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    <span>Consultar con el Copiloto IA</span>
                  </button>
                </div>
              )}
            </div>

            {/* Right — 4 cols */}
            <div className="md:col-span-4 space-y-4">
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-start space-x-3">
                <Sparkles className="h-4 w-4 text-amber-700 shrink-0 mt-0.5 animate-bounce" />
                <div>
                  <h4 className="text-xs font-extrabold text-amber-900">Copiloto Vivanco</h4>
                  <p className="text-xs text-amber-800 leading-relaxed mt-1">
                    Parking inteligente gratuito validando tu ticket de atención en recepción de San Isidro.
                  </p>
                </div>
              </div>

              <div className="bg-white border border-[#e2e5eb] rounded-2xl p-4 space-y-3 shadow-sm">
                <h4 className="font-extrabold text-gray-900 text-xs flex items-center space-x-2 pb-2 border-b border-gray-100">
                  <Heart className="h-3.5 w-3.5 text-[#005fb8]" />
                  <span>Tu Sede de Atención</span>
                </h4>
                <div className="space-y-2 text-xs text-[#5c6066]">
                  <div className="flex items-start space-x-2">
                    <MapPin className="h-3.5 w-3.5 text-[#005fb8] shrink-0 mt-0.5" />
                    <span>Av. Javier Prado Este 1024, San Isidro</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Phone className="h-3.5 w-3.5 text-[#005fb8] shrink-0" />
                    <span>(01) 411-8000</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Clock className="h-3.5 w-3.5 text-[#005fb8] shrink-0" />
                    <span>Lun–Sáb: 7:00 AM – 9:00 PM</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ══ HISTORIAL ══ */}
        {activeTab === "schedule" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className={`font-black text-gray-900 ${accessibleMode ? "text-xl" : "text-base"}`}>
                Historial de Consultas
              </h3>
              <span className="text-[10px] text-[#5c6066] font-bold bg-white px-2.5 py-1 rounded-full border border-[#e2e5eb]">
                {myRecords.length} registro{myRecords.length !== 1 ? "s" : ""}
              </span>
            </div>

            {myRecords.length === 0 ? (
              <div className="p-8 text-center bg-white border border-[#e2e5eb] rounded-2xl text-xs text-gray-400 font-medium">
                No tienes consultas previas registradas en el sistema.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {myRecords.map(record => (
                  <div key={record.id} className="bg-white border border-[#e2e5eb] rounded-2xl p-4 space-y-3 shadow-sm hover:shadow-md hover:border-blue-300 transition-all">
                    <div className="flex justify-between items-start gap-2">
                      <div className="min-w-0">
                        <span className="text-[10px] bg-blue-50 text-[#005fb8] font-bold px-2 py-0.5 rounded-full inline-block truncate max-w-full">
                          {record.doctorName}
                        </span>
                        <h4 className="font-bold text-gray-900 mt-1.5 text-xs leading-snug">{record.diagnosis}</h4>
                      </div>
                      <span className="text-[10px] text-gray-400 font-mono shrink-0">{record.date}</span>
                    </div>

                    <div className="pt-2 border-t border-gray-100">
                      <span className="text-[9px] text-[#5c6066] font-black uppercase tracking-wider block mb-1">Tratamiento</span>
                      <p className="text-xs text-gray-700 leading-relaxed">{record.treatment}</p>
                    </div>

                    {record.notes && (
                      <div className="p-2.5 bg-[#f4f7fd] border border-[#dde3f0] rounded-lg">
                        <p className="text-[10px] text-gray-500 italic leading-relaxed">"{record.notes}"</p>
                      </div>
                    )}

                    {record.vitals && (
                      <div className="grid grid-cols-4 gap-1 pt-2 border-t border-gray-100">
                        {[
                          { label: "P.A.", value: record.vitals.bp },
                          { label: "Pulso", value: `${record.vitals.hr} bpm` },
                          { label: "Temp.", value: `${record.vitals.temp}°C` },
                          { label: "Peso", value: `${record.vitals.weight} kg` },
                        ].map(v => (
                          <div key={v.label} className="text-center">
                            <p className="text-[9px] text-gray-400 font-bold uppercase">{v.label}</p>
                            <p className="text-[10px] font-black text-gray-800 font-mono mt-0.5">{v.value}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ══ CHAT ══ */}
        {activeTab === "chat" && (
          <div className="flex flex-col" style={{ height: "calc(100vh - 130px)" }}>
            <div className="flex flex-col h-full bg-white rounded-2xl border border-[#e2e5eb] overflow-hidden shadow-sm">

              {/* Chat header */}
              <div className="px-4 py-3 bg-[#f4f7fd] border-b border-[#e2e5eb] flex items-center space-x-3 shrink-0">
                <div className="h-9 w-9 rounded-full bg-[#e1f0ff] text-[#005fb8] font-black text-xs flex items-center justify-center shrink-0">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="text-xs font-bold text-gray-900">Vivanco AI Copilot</h4>
                  <div className="flex items-center space-x-1.5 mt-0.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-green-500"></span>
                    <span className="text-[10px] text-[#5c6066] font-semibold">Asistente Médico IA · Siempre disponible</span>
                  </div>
                </div>
              </div>

              {/* Messages */}
              <div className="flex-1 p-3 overflow-y-auto space-y-3 bg-[#f8f9fc]">
                {/* Info card */}
                <div className="p-3 bg-[#e1f0ff] border border-blue-200 rounded-xl flex items-start space-x-2">
                  <Sparkles className="h-3.5 w-3.5 text-[#005fb8] shrink-0 mt-0.5" />
                  <p className="text-[11px] text-blue-900 leading-relaxed font-semibold">
                    Puedes hacer consultas de salud. El Copiloto Vivanco te orientará con empatía médica en tiempo real.
                  </p>
                </div>

                {conversation.map(msg => {
                  const isMe = msg.fromDni === session.dni;
                  const isAi = msg.text.startsWith("[AI Copilot Vivanco]");
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col max-w-[85%] ${isMe ? "ml-auto items-end" : "mr-auto items-start"}`}
                    >
                      {isAi && (
                        <div className="flex items-center space-x-1 mb-1 ml-1">
                          <Sparkles className="h-2.5 w-2.5 text-indigo-600" />
                          <span className="text-[9px] font-black text-indigo-600 uppercase tracking-wider">Vivanco AI</span>
                        </div>
                      )}
                      <div className={`px-3 py-2.5 rounded-2xl text-xs leading-relaxed font-medium ${
                        isMe
                          ? "bg-[#005fb8] text-white rounded-tr-sm"
                          : isAi
                          ? "bg-indigo-50 border border-indigo-200 text-gray-800 rounded-tl-sm"
                          : "bg-white border border-[#e2e5eb] text-gray-800 rounded-tl-sm"
                      }`}>
                        {isAi ? msg.text.replace("[AI Copilot Vivanco]: ", "") : msg.text}
                      </div>
                      <span className="text-[9px] text-gray-400 font-mono mt-0.5 px-1">
                        {new Date(msg.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </span>
                    </div>
                  );
                })}

                {isAiAnswering && (
                  <div className="flex items-center space-x-2 max-w-[75%]">
                    <div className="bg-indigo-50 border border-indigo-200 px-3 py-2.5 rounded-2xl rounded-tl-sm text-xs text-indigo-800 font-semibold flex items-center space-x-2">
                      <Loader2 className="h-3 w-3 animate-spin" />
                      <span>El copiloto está analizando tu consulta...</span>
                    </div>
                  </div>
                )}

                <div ref={chatBottomRef} />
              </div>

              {/* Booking confirmation card */}
              {pendingBooking && (
                <div className="px-3 pb-3 shrink-0">
                  <div className="bg-[#e1f0ff] border border-[#005fb8]/30 rounded-xl p-3 space-y-2.5">
                    <div className="flex items-center space-x-2">
                      <Sparkles className="h-3.5 w-3.5 text-[#005fb8] shrink-0" />
                      <span className="text-[10px] font-black text-[#005fb8] uppercase tracking-wider">Solicitud de Cita Lista</span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                      <div className="bg-white/70 rounded-lg px-2.5 py-1.5">
                        <p className="text-gray-400 font-bold uppercase">Especialidad</p>
                        <p className="font-black text-gray-900 mt-0.5">{pendingBooking.specialty}</p>
                      </div>
                      <div className="bg-white/70 rounded-lg px-2.5 py-1.5">
                        <p className="text-gray-400 font-bold uppercase">Fecha y Hora</p>
                        <p className="font-black text-gray-900 mt-0.5">{pendingBooking.preferredDate} · {pendingBooking.preferredTime}</p>
                      </div>
                      <div className="bg-white/70 rounded-lg px-2.5 py-1.5 col-span-2">
                        <p className="text-gray-400 font-bold uppercase">Motivo</p>
                        <p className="font-semibold text-gray-800 mt-0.5 leading-relaxed">{pendingBooking.reason}</p>
                      </div>
                    </div>
                    <div className="flex space-x-2">
                      <button
                        onClick={handleConfirmBooking}
                        disabled={isConfirmingBooking}
                        className="flex-1 py-2 bg-[#005fb8] hover:bg-blue-700 text-white text-xs font-bold rounded-lg transition-all flex items-center justify-center space-x-1.5 disabled:opacity-60"
                      >
                        {isConfirmingBooking ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                        <span>{isConfirmingBooking ? "Enviando..." : "Confirmar Cita"}</span>
                      </button>
                      <button
                        onClick={() => setPendingBooking(null)}
                        className="px-3 py-2 border border-[#dde3f0] text-[#5c6066] text-xs font-bold rounded-lg hover:bg-white transition-all"
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Input */}
              <form onSubmit={handleSendMessage} className="p-3 border-t border-[#e2e5eb] bg-white shrink-0 flex space-x-2">
                <input
                  type="text"
                  placeholder="Escribe tu consulta médica..."
                  value={typedMessage}
                  onChange={e => setTypedMessage(e.target.value)}
                  disabled={isSendingMessage || isAiAnswering}
                  className="flex-1 px-3 py-2 bg-[#f4f7fd] border border-[#dde3f0] rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-[#005fb8]/30 focus:border-[#005fb8] focus:bg-white transition-all disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={!typedMessage.trim() || isSendingMessage || isAiAnswering}
                  className="p-2.5 bg-[#005fb8] hover:bg-blue-700 text-white rounded-xl shadow-sm transition-all flex items-center justify-center shrink-0 disabled:opacity-40"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </div>
          </div>
        )}

        {/* ══ PERFIL ══ */}
        {activeTab === "profile" && (
          <div className="max-w-xl mx-auto w-full space-y-4">

            {/* Avatar card */}
            <div className="bg-white border border-[#e2e5eb] rounded-2xl p-4 shadow-sm">
              <div className="flex items-center space-x-4">
                <div className="h-14 w-14 rounded-2xl bg-[#e1f0ff] text-[#005fb8] font-black text-base flex items-center justify-center shrink-0 shadow-inner">
                  {session.name.split(" ").slice(0, 2).map(n => n[0]).join("")}
                </div>
                <div>
                  <h4 className="font-black text-gray-900 text-sm">{session.name}</h4>
                  <p className="text-[10px] text-[#5c6066] font-mono mt-0.5">DNI: {session.dni}</p>
                  <span className="mt-1.5 inline-block text-[10px] bg-[#e1f0ff] text-[#005fb8] font-bold px-2 py-0.5 rounded-full">
                    Paciente Activo
                  </span>
                </div>
              </div>
            </div>

            {/* Info */}
            <div className="bg-white border border-[#e2e5eb] rounded-2xl p-4 shadow-sm space-y-0 divide-y divide-gray-100">
              {[
                { label: "Correo electrónico", value: session.email || "No especificado" },
                { label: "Teléfono celular",   value: session.phone || "No especificado" },
                { label: "Sede de afiliación", value: "Sede San Isidro" },
              ].map(row => (
                <div key={row.label} className="flex justify-between items-center py-3 gap-2">
                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider shrink-0">{row.label}</span>
                  <span className="text-xs font-semibold text-[#141414] text-right break-all">{row.value}</span>
                </div>
              ))}
              <div className="flex justify-between items-center py-3 gap-2">
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider shrink-0">Especialidad</span>
                <span className="text-[10px] font-bold text-[#005fb8] bg-blue-50 px-2.5 py-1 rounded-full">Cardiología</span>
              </div>
            </div>

            {/* Vista Accesible toggle en perfil */}
            <div className="bg-white border border-[#e2e5eb] rounded-2xl p-4 shadow-sm flex items-center justify-between">
              <div>
                <h4 className="font-bold text-gray-900 text-xs">Vista Accesible</h4>
                <p className="text-[10px] text-[#5c6066] mt-0.5">Amplía fuentes para facilitar la lectura.</p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={accessibleMode}
                  onChange={() => setAccessibleMode(v => !v)}
                  className="sr-only peer"
                />
                <div className="w-10 h-5 bg-gray-200 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border after:border-gray-300 after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#005fb8]"></div>
              </label>
            </div>

          </div>
        )}

      </div>

      {/* ── Bottom Navigation (mobile) ─────────────────── */}
      <nav className={`md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-[#e2e5eb] z-40 grid grid-cols-4 ${accessibleMode ? "h-20" : "h-16"}`}>
        {navItems.map(({ id, label, Icon }) => (
          <button
            key={id}
            onClick={() => setActiveTab(id)}
            className={`relative flex flex-col items-center justify-center space-y-0.5 transition-all ${
              activeTab === id ? "text-[#005fb8]" : "text-[#9aa0ad] hover:text-[#5c6066]"
            }`}
          >
            {activeTab === id && (
              <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 bg-[#005fb8] rounded-full" />
            )}
            <Icon className={`stroke-[2.5] ${accessibleMode ? "h-6 w-6" : "h-5 w-5"}`} />
            <span className={`font-bold tracking-wide ${accessibleMode ? "text-xs" : "text-[10px]"}`}>{label}</span>
            {id === "chat" && conversation.length > 0 && activeTab !== "chat" && (
              <span className="absolute top-2 right-6 h-2 w-2 rounded-full bg-indigo-500 animate-pulse" />
            )}
          </button>
        ))}
      </nav>

    </div>
  );
}
