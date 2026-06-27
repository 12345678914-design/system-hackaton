import { useState } from "react";
import { UserSession, Appointment, Branch, SystemNotification } from "../types";
import AppointmentsManager from "./AppointmentsManager";
import UsersManager from "./UsersManager";
import AiInsights from "./AiInsights";
import {
  Building2,
  MapPin,
  Activity,
  Sparkles,
  Send,
  Loader2,
  TrendingUp,
  Users,
  Sliders,
} from "lucide-react";

interface AdminDashboardProps {
  session: UserSession;
  appointments: Appointment[];
  branches: Branch[];
  notifications: SystemNotification[];
  onRefreshData: () => void;
  activeTab: string;
  users: UserSession[];
}

export default function AdminDashboard({ 
  session, 
  appointments, 
  branches, 
  notifications,
  onRefreshData,
  activeTab,
  users
}: AdminDashboardProps) {

  // Selected branch for MAP-SPLIT view
  const [selectedBranchId, setSelectedBranchId] = useState<string>("b1");

  // AI Delay Solver state
  const [showAiSolver, setShowAiSolver] = useState(true);
  const [isExecutingAiAction, setIsExecutingAiAction] = useState(false);
  const [aiSuccessMsg, setAiSuccessMsg] = useState("");

  const activeBranch = branches.find(b => b.id === selectedBranchId) || branches[0];

  // Calculations for Admin Stats
  const totalPatients = appointments.length;
  const delayedAppointments = appointments.filter(a => a.status === "delayed" || a.delayMinutes > 0);
  const delayPercent = totalPatients > 0 ? Math.round((delayedAppointments.length / totalPatients) * 100) : 0;

  // AI Delay Management data
  const affectedPatients = appointments.filter(a => ["scheduled", "waiting", "delayed"].includes(a.status));

  // Handle execute preventive action (resolves delays in system)
  const handleExecutePredictiveAction = async () => {
    setIsExecutingAiAction(true);
    setAiSuccessMsg("");
    try {
      const res = await fetch("/api/notifications/notify-patients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messageText: "Estimado paciente de Clínica Vivanco, nuestro sistema AI ha optimizado su turno. Su nueva hora se ha sincronizado en tiempo real.",
          reason: "Ejecución de acción preventiva de agenda inteligente",
        }),
      });
      if (res.ok) {
        setAiSuccessMsg("¡Acción Preventiva de la IA ejecutada! SMS de optimización despachados en masa.");
        setTimeout(() => {
          setShowAiSolver(false);
          onRefreshData();
        }, 2500);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsExecutingAiAction(false);
    }
  };

  return (
    <div id="admin-dashboard-main" className="p-6 space-y-6 overflow-y-auto max-h-[calc(100vh-64px)] bg-[#f5f7fc]">
      
      {activeTab === "dashboard" && (
        <>
          {/* Executive Analytics Metrics row */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-5">
            <div className="bg-white p-5 rounded-2xl border border-[#e2e5eb] shadow-sm hover:shadow-md transition-shadow">
              <span className="text-[10px] uppercase font-bold text-[#7a8295] tracking-wider block">Pacientes Registrados</span>
              <p className="text-2xl font-black text-[#141414] mt-1">{totalPatients} Activos</p>
              <div className="flex items-center space-x-1.5 mt-1.5">
                <span className="text-[10px] bg-blue-50 text-[#005fb8] font-bold px-1.5 py-0.5 rounded-full">Sede Central</span>
                <span className="text-[10px] text-[#7a8295] font-semibold">Sincronizado</span>
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-[#e2e5eb] border-l-4 border-l-amber-400 shadow-sm hover:shadow-md transition-shadow">
              <span className="text-[10px] uppercase font-bold text-[#7a8295] tracking-wider block">Tasa de Demoras</span>
              <p className="text-2xl font-black text-amber-600 mt-1">{delayPercent}% de Citas</p>
              <div className="flex items-center space-x-1.5 mt-1.5">
                <span className="text-[10px] bg-amber-50 text-amber-700 font-bold px-1.5 py-0.5 rounded-full">Mediana Prioridad</span>
                <span className="text-[10px] text-[#7a8295] font-semibold">Alerta AI</span>
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-[#e2e5eb] shadow-sm hover:shadow-md transition-shadow">
              <span className="text-[10px] uppercase font-bold text-[#7a8295] tracking-wider block">Eficiencia General SLA</span>
              <p className="text-2xl font-black text-[#005fb8] mt-1">94.2%</p>
              <div className="flex items-center space-x-1.5 mt-1.5">
                <span className="text-[10px] bg-green-50 text-green-700 font-bold px-1.5 py-0.5 rounded-full">Excelente</span>
                <span className="text-[10px] text-[#7a8295] font-semibold">Bajo Umbral</span>
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-[#e2e5eb] shadow-sm hover:shadow-md transition-shadow">
              <span className="text-[10px] uppercase font-bold text-[#7a8295] tracking-wider block">Sedes Conectadas</span>
              <p className="text-2xl font-black text-indigo-900 mt-1">3 Sedes</p>
              <div className="flex items-center space-x-1.5 mt-1.5">
                <span className="text-[10px] bg-indigo-50 text-indigo-700 font-bold px-1.5 py-0.5 rounded-full">RLS Supabase</span>
                <span className="text-[10px] text-green-600 font-bold">Online</span>
              </div>
            </div>
          </div>

          {/* Quick Info Bar */}
          <div className="bg-[#e1f0ff] border border-[#d9dadd] p-4 rounded-xl flex items-center justify-between shadow-sm">
            <div className="flex items-center space-x-3">
              <Sparkles className="h-5 w-5 text-[#005fb8]" />
              <p className="text-xs text-blue-900 font-semibold">
                Sincronización en tiempo real habilitada con seguridad RLS. Monitoreando congestión multisede y demoras en triajes.
              </p>
            </div>
            <button
              onClick={() => setShowAiSolver(true)}
              className="text-xs font-black text-[#005fb8] hover:underline"
            >
              Ver conflicto actual
            </button>
          </div>
        </>
      )}

      {/* ==============================================
         AI PREDICTIVE DELAY ANALYSIS (Gantt, affected table)
         ============================================== */}
      {(activeTab === "ai-delay" || (activeTab === "dashboard" && showAiSolver)) && (
        <AiInsights
          session={session}
          appointments={appointments}
          notifications={notifications}
          branches={branches}
          users={users}
          onRefreshData={onRefreshData}
        />
      )}
      {false && (activeTab === "ai-delay" || (activeTab === "dashboard" && showAiSolver)) && (
        <div className="bg-white p-6 rounded-xl border border-[#d9dadd] shadow-sm space-y-6">
          
          {/* Header */}
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-[#d9dadd] pb-4 gap-4">
            <div className="flex items-center space-x-3">
              <Sliders className="h-6 w-6 text-[#005fb8]" />
              <div>
                <h3 className="text-base font-extrabold text-gray-900">
                  Schedule Conflict Detected (Conflicto de Turno Detectado por AI)
                </h3>
                <p className="text-xs text-[#5c6066] mt-0.5">
                  El sistema detectó un retraso inusual en la consulta de Cardiología con un puntaje de impacto de 8.4/10.
                </p>
              </div>
            </div>

            <div className="p-3 bg-[#fffaf0] border border-[#d9dadd] rounded-xl text-center flex items-center space-x-4 shrink-0">
              <div>
                <span className="text-[9px] text-amber-700 font-bold block uppercase tracking-wider">Riesgo de Congestión</span>
                <span className="text-base font-black text-amber-950">84%</span>
              </div>
              <div className="h-6 border-l border-[#d9dadd]"></div>
              <div>
                <span className="text-[9px] text-[#5c6066] font-bold block uppercase tracking-wider">Pacientes Afectados</span>
                <span className="text-base font-black text-amber-950">{affectedPatients.length}</span>
              </div>
            </div>
          </div>

          {/* Two-pane split */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            
            {/* Left Column: Gantt Chart of Planned vs Predicted Blocks */}
            <div className="space-y-4">
              <div className="flex items-center space-x-2">
                <Activity className="h-4 w-4 text-[#005fb8]" />
                <h4 className="text-xs font-black text-gray-900 uppercase tracking-wide">
                  Gantt Predictivo de Bloques Horarios
                </h4>
              </div>
              <p className="text-xs text-gray-500">
                Comparación interactiva de ocupación planificada frente al bloqueo estimado por demoras de emergencias clínicas.
              </p>

              {/* High fidelity simulated Gantt Chart */}
              <div className="bg-[#f8f9fc] p-4 rounded-xl border border-[#d9dadd] space-y-4">
                
                {/* 9:00 - 10:00 Slot */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-[10px] font-bold text-[#5c6066]">
                    <span>Turno 09:00 - 10:00</span>
                    <span className="text-green-700">Libre (SLA Normal)</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 h-4">
                    <div className="bg-green-700/80 rounded-sm text-[8px] text-white flex items-center justify-center font-bold">
                      Planificado: 1 Paciente
                    </div>
                    <div className="bg-green-700/80 rounded-sm text-[8px] text-white flex items-center justify-center font-bold">
                      Predicho: OK
                    </div>
                  </div>
                </div>

                {/* 11:00 - 12:00 Slot */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-[10px] font-bold text-[#5c6066]">
                    <span>Turno 11:00 - 12:00</span>
                    <span className="text-amber-700 animate-pulse">Retraso Crítico (+45m)</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 h-4">
                    <div className="bg-amber-600/70 rounded-sm text-[8px] text-white flex items-center justify-center font-bold">
                      Planificado: 2 Pacientes
                    </div>
                    <div className="bg-red-600/80 rounded-sm text-[8px] text-white flex items-center justify-center font-bold animate-pulse">
                      Bloqueo AI: Sobrecarga (+45m)
                    </div>
                  </div>
                </div>

                {/* 12:00 - 13:00 Slot */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-[10px] font-bold text-[#5c6066]">
                    <span>Turno 12:00 - 13:00</span>
                    <span className="text-red-700">Conflicto en Cola</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 h-4">
                    <div className="bg-amber-500/60 rounded-sm text-[8px] text-white flex items-center justify-center font-bold">
                      Planificado: 1 Paciente
                    </div>
                    <div className="bg-red-500/70 rounded-sm text-[8px] text-white flex items-center justify-center font-bold">
                      Afectado por Turno Anterior
                    </div>
                  </div>
                </div>

              </div>

              {/* AI Strategy Text Block */}
              <div className="p-3.5 bg-[#e1f0ff] border border-[#d9dadd] rounded-xl space-y-1.5">
                <span className="text-[10px] font-black text-blue-700 uppercase tracking-wider flex items-center space-x-1">
                  <Sparkles className="h-3.5 w-3.5 text-[#005fb8]" />
                  <span>Estrategia de Mitigación AI sugerida</span>
                </span>
                <p className="text-xs text-blue-950 font-semibold leading-relaxed">
                  "Se recomienda posponer automáticamente 15 minutos a los pacientes de las 12:00 y redireccionar triajes de menor prioridad a Medicina General para equilibrar la carga."
                </p>
              </div>

            </div>

            {/* Right Column: Affected Patients Table */}
            <div className="space-y-4">
              <div className="flex items-center space-x-2">
                <Users className="h-4 w-4 text-[#005fb8]" />
                <h4 className="text-xs font-black text-gray-900 uppercase tracking-wide">
                  Pacientes Afectados por el Conflicto
                </h4>
              </div>

              <div className="overflow-x-auto border border-[#d9dadd] rounded-xl">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#f8f9fc] border-b border-[#d9dadd] text-[#5c6066] text-[10px] font-black uppercase tracking-wider">
                      <th className="p-2.5">Paciente</th>
                      <th className="p-2.5">Original</th>
                      <th className="p-2.5">Sugerido AI</th>
                      <th className="p-2.5">Impacto</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#d9dadd] text-[#141414]">
                    {affectedPatients.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="p-4 text-center text-gray-400">
                          No hay pacientes afectados actualmente.
                        </td>
                      </tr>
                    ) : (
                      affectedPatients.map((pat) => (
                        <tr key={pat.id} className="hover:bg-slate-50/50">
                          <td className="p-2.5">
                            <span className="font-extrabold text-gray-900 block">{pat.patientName}</span>
                            <span className="text-[10px] text-gray-400">Especialidad: Cardiología</span>
                          </td>
                          <td className="p-2.5 font-semibold text-gray-500">{pat.originalTime}</td>
                          <td className="p-2.5 font-bold text-[#005fb8]">{pat.scheduledTime}</td>
                          <td className="p-2.5">
                            <span className="bg-red-50 text-red-700 px-1.5 py-0.5 rounded font-bold text-[10px]">
                              +{pat.delayMinutes || 15}m
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

          </div>

          {/* Sticky footer action button "Confirm & Send SMS" */}
          {aiSuccessMsg && (
            <div className="p-3 bg-green-50 text-green-800 text-xs rounded-xl border border-green-200">
              {aiSuccessMsg}
            </div>
          )}

          <div className="pt-4 border-t border-[#d9dadd] flex justify-between items-center bg-[#f8f9fc] -m-6 p-6 rounded-b-xl">
            <span className="text-[10px] text-[#5c6066] font-semibold leading-relaxed max-w-md">
              Al confirmar, el sistema Vivanco Smart Systems despachará alertas masivas personalizadas de reprogramación automática vía canal SMS.
            </span>
            <button
              onClick={handleExecutePredictiveAction}
              disabled={isExecutingAiAction}
              className="px-5 py-2.5 bg-[#006d31] hover:bg-green-800 text-white text-xs font-bold rounded-lg shadow-md hover:scale-[1.01] transition-all flex items-center space-x-2"
            >
              {isExecutingAiAction ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Enviando SMS Masivo...</span>
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  <span>Confirmar & Enviar SMS</span>
                </>
              )}
            </button>
          </div>

        </div>
      )}

      {/* ==============================================
         EXECUTIVE ANALYTICS MODULE (Dashboard charts)
         ============================================== */}
      {activeTab === "analytics" && (
        <div className="bg-white p-6 rounded-xl border border-[#d9dadd] shadow-sm space-y-6">
          
          <div className="border-b border-[#d9dadd] pb-4">
            <h3 className="text-base font-extrabold text-gray-900">Métricas de Rendimiento Clínico</h3>
            <p className="text-xs text-[#5c6066] mt-0.5">
              Análisis cuantitativo de tiempos de espera, efectividad de triaje y satisfacción del paciente.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* Waiting times trend (SVG Line Chart) */}
            <div className="p-5 border border-[#d9dadd] rounded-xl bg-[#f8f9fc] space-y-4">
              <div className="flex justify-between items-center">
                <h4 className="text-xs font-black uppercase text-gray-900 tracking-wide flex items-center space-x-1.5">
                  <TrendingUp className="h-4 w-4 text-[#005fb8]" />
                  <span>Tendencia Tiempos de Espera (min)</span>
                </h4>
                <div className="flex space-x-3 text-[10px] font-bold">
                  <span className="text-[#005fb8]">● San Isidro</span>
                  <span className="text-amber-600">● Miraflores</span>
                </div>
              </div>

              {/* Dynamic SVG Line Chart */}
              <div className="relative h-48 bg-white border border-[#d9dadd] rounded-lg p-2">
                <svg viewBox="0 0 400 200" className="w-full h-full">
                  {/* Grid lines */}
                  <line x1="50" y1="50" x2="350" y2="50" stroke="#f1f5f9" strokeWidth="1" />
                  <line x1="50" y1="100" x2="350" y2="100" stroke="#f1f5f9" strokeWidth="1" />
                  <line x1="50" y1="150" x2="350" y2="150" stroke="#f1f5f9" strokeWidth="1" />
                  
                  {/* X Axis Labels */}
                  <text x="50" y="180" fill="#94a3b8" fontSize="10" textAnchor="middle">09:00</text>
                  <text x="150" y="180" fill="#94a3b8" fontSize="10" textAnchor="middle">11:00</text>
                  <text x="250" y="180" fill="#94a3b8" fontSize="10" textAnchor="middle">13:00</text>
                  <text x="350" y="180" fill="#94a3b8" fontSize="10" textAnchor="middle">15:00</text>
                  
                  {/* Y Axis Labels */}
                  <text x="40" y="55" fill="#94a3b8" fontSize="10" textAnchor="end">60 min</text>
                  <text x="40" y="105" fill="#94a3b8" fontSize="10" textAnchor="end">30 min</text>
                  <text x="40" y="155" fill="#94a3b8" fontSize="10" textAnchor="end">10 min</text>

                  {/* Line 1 (San Isidro) */}
                  <path 
                    d="M 50,150 L 150,130 L 250,90 L 350,120" 
                    fill="none" 
                    stroke="#005fb8" 
                    strokeWidth="3.5" 
                    strokeLinecap="round" 
                  />
                  <circle cx="50" cy="150" r="4.5" fill="#005fb8" />
                  <circle cx="150" cy="130" r="4.5" fill="#005fb8" />
                  <circle cx="250" cy="90" r="4.5" fill="#005fb8" />
                  <circle cx="350" cy="120" r="4.5" fill="#005fb8" />

                  {/* Line 2 (Miraflores) */}
                  <path 
                    d="M 50,120 L 150,100 L 250,50 L 350,80" 
                    fill="none" 
                    stroke="#d97706" 
                    strokeWidth="3.5" 
                    strokeLinecap="round" 
                  />
                  <circle cx="50" cy="120" r="4.5" fill="#d97706" />
                  <circle cx="150" cy="100" r="4.5" fill="#d97706" />
                  <circle cx="250" cy="50" r="4.5" fill="#d97706" />
                  <circle cx="350" cy="80" r="4.5" fill="#d97706" />
                </svg>
              </div>
            </div>

            {/* SLA Success Rates (SVG Radial Gauge) */}
            <div className="p-5 border border-[#d9dadd] rounded-xl bg-[#f8f9fc] space-y-4 flex flex-col justify-between">
              <div>
                <h4 className="text-xs font-black uppercase text-gray-900 tracking-wide">
                  Tasa de Éxito SLA del Triaje
                </h4>
                <p className="text-xs text-[#5c6066] mt-1">
                  Porcentaje de pacientes que ingresan a su consulta en menos de 15 minutos del tiempo pactado.
                </p>
              </div>

              {/* Radial gauge blueprint */}
              <div className="flex items-center justify-around py-4">
                <div className="relative flex items-center justify-center">
                  <svg className="w-32 h-32" viewBox="0 0 36 36">
                    <path
                      className="text-slate-200"
                      strokeWidth="3.5"
                      stroke="currentColor"
                      fill="none"
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                    />
                    <path
                      className="text-green-700"
                      strokeDasharray="94, 100"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      stroke="currentColor"
                      fill="none"
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                    />
                  </svg>
                  <div className="absolute text-center">
                    <p className="text-2xl font-black text-gray-900">94%</p>
                    <p className="text-[9px] font-bold text-gray-400 uppercase">San Isidro</p>
                  </div>
                </div>

                <div className="relative flex items-center justify-center">
                  <svg className="w-32 h-32" viewBox="0 0 36 36">
                    <path
                      className="text-slate-200"
                      strokeWidth="3.5"
                      stroke="currentColor"
                      fill="none"
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                    />
                    <path
                      className="text-amber-600"
                      strokeDasharray="72, 100"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      stroke="currentColor"
                      fill="none"
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                    />
                  </svg>
                  <div className="absolute text-center">
                    <p className="text-2xl font-black text-gray-900">72%</p>
                    <p className="text-[9px] font-bold text-gray-400 uppercase">Miraflores</p>
                  </div>
                </div>
              </div>

            </div>

          </div>

        </div>
      )}

      {/* ==============================================
         MULTI-BRANCH MANAGEMENT (Map split view)
         ============================================== */}
      {activeTab === "branches" && (
        <div className="bg-white p-6 rounded-xl border border-[#d9dadd] shadow-sm space-y-6">
          
          <div className="border-b border-[#d9dadd] pb-4">
            <h3 className="text-base font-extrabold text-gray-900">Gestión de Sedes & Congestión</h3>
            <p className="text-xs text-[#5c6066] mt-0.5">
              Estado operativo en tiempo real e indicadores de volumen en los consultorios físicos.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            
            {/* Sede lists (Left, 5 cols) */}
            <div className="lg:col-span-5 space-y-3.5">
              {branches.map((branch) => (
                <button
                  key={branch.id}
                  onClick={() => setSelectedBranchId(branch.id)}
                  className={`w-full text-left p-4 rounded-xl border text-xs transition-all cursor-pointer flex justify-between items-center ${
                    selectedBranchId === branch.id 
                      ? "bg-[#e1f0ff] border-[#005fb8] ring-2 ring-blue-100" 
                      : "bg-white border-[#d9dadd] hover:bg-[#f2f3f6]"
                  }`}
                >
                  <div className="space-y-1 overflow-hidden pr-2">
                    <div className="flex items-center space-x-1.5">
                      <Building2 className="h-4.5 w-4.5 text-[#005fb8] shrink-0" />
                      <span className="font-extrabold text-gray-900 truncate">{branch.name}</span>
                    </div>
                    <p className="text-gray-500 truncate mt-1">{branch.address}</p>
                    <span className="text-[10px] text-gray-400 font-mono block mt-1">Tel: {branch.phone}</span>
                  </div>

                  <div className="text-right shrink-0">
                    <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase ${
                      branch.status === "normal" ? "bg-green-100 text-green-800" :
                      branch.status === "warning" ? "bg-amber-100 text-amber-800 animate-pulse" :
                      "bg-red-100 text-red-800 animate-pulse"
                    }`}>
                      {branch.status === "normal" ? "Fluido" :
                       branch.status === "warning" ? "Congestión" : "Sobrecarga"}
                    </span>
                    <p className="font-extrabold text-gray-900 mt-1.5">{branch.patientCount} Pacientes</p>
                  </div>
                </button>
              ))}
            </div>

            {/* Blueprint Lima Map layout (Right, 7 cols) */}
            <div className="lg:col-span-7 border border-[#d9dadd] rounded-xl bg-slate-900 p-5 relative overflow-hidden h-[340px] flex flex-col justify-between">
              
              <div className="absolute inset-0 opacity-10">
                {/* Simulated geographic blueprint grid */}
                <svg className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
                  <defs>
                    <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
                      <rect width="20" height="20" fill="none" />
                      <path d="M 20 0 L 0 0 0 20" fill="none" stroke="white" strokeWidth="1" />
                    </pattern>
                  </defs>
                  <rect width="100%" height="100%" fill="url(#grid)" />
                </svg>
              </div>

              {/* Map Title Overlay */}
              <div className="relative z-10 flex justify-between items-center text-white">
                <div>
                  <span className="text-[9px] text-blue-400 font-black uppercase tracking-wider block">Localizador Satelital</span>
                  <h4 className="text-sm font-bold tracking-tight">Geolocalización de Sedes - Lima</h4>
                </div>
                <span className="text-[10px] bg-blue-500/30 text-blue-200 font-mono px-2 py-0.5 rounded">
                  GPS Active
                </span>
              </div>

              {/* Dynamic Coordinate Indicators on Blueprint Vector Map */}
              <div className="relative w-full h-48 my-auto flex items-center justify-center">
                
                {/* Sede San Isidro (Coordinate Node 1) */}
                <button
                  onClick={() => setSelectedBranchId("b1")}
                  className="absolute left-[30%] top-[45%] group flex flex-col items-center"
                >
                  <span className="absolute -top-7 bg-slate-900 border border-slate-700 text-[9px] text-white font-bold px-1.5 py-0.5 rounded shadow-lg opacity-0 group-hover:opacity-100 transition-all">
                    Sede San Isidro
                  </span>
                  <span className="relative flex h-5 w-5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                    <span className={`relative inline-flex rounded-full h-5 w-5 items-center justify-center font-bold text-[9px] text-white ${
                      selectedBranchId === "b1" ? "bg-green-500 ring-4 ring-green-100" : "bg-green-600"
                    }`}>
                      SI
                    </span>
                  </span>
                </button>

                {/* Sede Miraflores (Coordinate Node 2) */}
                <button
                  onClick={() => setSelectedBranchId("b2")}
                  className="absolute left-[50%] top-[65%] group flex flex-col items-center"
                >
                  <span className="absolute -top-7 bg-slate-900 border border-slate-700 text-[9px] text-white font-bold px-1.5 py-0.5 rounded shadow-lg opacity-0 group-hover:opacity-100 transition-all">
                    Sede Miraflores
                  </span>
                  <span className="relative flex h-5 w-5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                    <span className={`relative inline-flex rounded-full h-5 w-5 items-center justify-center font-bold text-[9px] text-white ${
                      selectedBranchId === "b2" ? "bg-amber-500 ring-4 ring-amber-100" : "bg-amber-600"
                    }`}>
                      MF
                    </span>
                  </span>
                </button>

                {/* Sede Surco (Coordinate Node 3) */}
                <button
                  onClick={() => setSelectedBranchId("b3")}
                  className="absolute right-[25%] top-[55%] group flex flex-col items-center"
                >
                  <span className="absolute -top-7 bg-slate-900 border border-slate-700 text-[9px] text-white font-bold px-1.5 py-0.5 rounded shadow-lg opacity-0 group-hover:opacity-100 transition-all">
                    Sede Surco
                  </span>
                  <span className="relative flex h-5 w-5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                    <span className={`relative inline-flex rounded-full h-5 w-5 items-center justify-center font-bold text-[9px] text-white ${
                      selectedBranchId === "b3" ? "bg-red-500 ring-4 ring-red-100" : "bg-red-600"
                    }`}>
                      SC
                    </span>
                  </span>
                </button>

              </div>

              {/* Map Footer status detail */}
              <div className="relative z-10 text-xs text-slate-300 bg-slate-800/80 p-3 rounded-lg border border-slate-700 flex justify-between items-center">
                <span className="font-semibold">{activeBranch.name}</span>
                <span className="text-[10px] text-gray-400">Lat: {activeBranch.mapCoords.lat} · Lng: {activeBranch.mapCoords.lng}</span>
              </div>

            </div>

          </div>

        </div>
      )}

      {/* ==============================================
         MÓDULO DE USUARIOS (CRUD COMPLETO)
         ============================================== */}
      {activeTab === "users" && (
        <UsersManager
          users={users}
          branches={branches}
          onRefreshData={onRefreshData}
        />
      )}

      {/* ==============================================
         GESTOR DE CITAS Y TURNOS (FULL CRUD & TABLE)
         ============================================== */}
      {activeTab === "appointments" && (
        <AppointmentsManager 
          session={session}
          appointments={appointments}
          users={users}
          branches={branches}
          onRefreshData={onRefreshData}
        />
      )}

    </div>
  );
}
