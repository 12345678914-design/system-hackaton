import React from "react";
import { UserSession, SystemNotification } from "../types";
import { Bell, Settings, Search, AlertTriangle, ShieldAlert, Menu, Sun, Moon, Monitor } from "lucide-react";
import { useTheme } from "../context/ThemeContext";

interface HeaderProps {
  session: UserSession;
  activeTab: string;
  notifications: SystemNotification[];
  onMarkRead: (id: string) => void;
  onTriggerEmergency: () => void;
  onOpenMobileMenu?: () => void;
  onApproveTimeChange?: (appointmentId: string, newTime: string, notifId: string) => Promise<void>;
}

export default function Header({ session, activeTab, notifications, onMarkRead, onTriggerEmergency, onOpenMobileMenu, onApproveTimeChange }: HeaderProps) {
  const [approvingId, setApprovingId] = React.useState<string | null>(null);
  const [showNotifMenu, setShowNotifMenu] = React.useState(false);
  const [showSettingsMenu, setShowSettingsMenu] = React.useState(false);
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";
  const unreadNotifs = notifications.filter(n => !n.read);

  const getBreadcrumbTitle = () => {
    switch (activeTab) {
      case "dashboard": return "Panel de Control";
      case "appointments": return "Gestión de Turnos y Citas";
      case "patients": return "Historial de Pacientes (CRM)";
      case "ai-delay": return "Análisis IA";
      case "analytics": return "KPIs y Métricas de Sede";
      case "branches": return "Administración Multisede & Geolocalización";
      default: return "Clínica Vivanco";
    }
  };

  return (
    <header id="header-root" className="h-16 border-b border-[#e2e5eb] dark:border-[#30363d] bg-white/95 dark:bg-[#161b22]/95 backdrop-blur-sm px-4 sm:px-6 flex items-center justify-between sticky top-0 z-40 shadow-sm">

      {/* Breadcrumbs Left */}
      <div className="flex items-center space-x-2">
        {onOpenMobileMenu && (
          <button
            onClick={onOpenMobileMenu}
            className="p-1.5 -ml-1.5 mr-1 text-[#5c6066] dark:text-[#8b949e] hover:text-[#141414] dark:hover:text-[#e6edf3] hover:bg-[#f2f3f6] dark:hover:bg-[#21262d] rounded-lg lg:hidden cursor-pointer"
            title="Abrir menú"
          >
            <Menu className="h-5 w-5" />
          </button>
        )}
        <span className="hidden sm:inline text-xs text-[#5c6066] dark:text-[#8b949e] font-semibold uppercase tracking-wider">Módulos</span>
        <span className="hidden sm:inline text-[#d9dadd] dark:text-[#30363d]">/</span>
        <h2 className="text-xs sm:text-sm font-extrabold text-[#141414] dark:text-[#e6edf3] tracking-tight truncate max-w-[120px] sm:max-w-none">{getBreadcrumbTitle()}</h2>
      </div>

      {/* Center Search Bar */}
      <div className="hidden md:flex items-center relative w-80">
        <Search className="h-4 w-4 absolute left-3 text-[#5c6066] dark:text-[#8b949e]" />
        <input
          type="text"
          placeholder="Buscar pacientes, médicos o especialidades..."
          className="w-full pl-9 pr-3 py-1.5 bg-[#f4f7fd] dark:bg-[#1e2633] border border-[#dde3f0] dark:border-[#30363d] rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-[#005fb8]/30 focus:bg-white dark:focus:bg-[#161b22] focus:border-[#005fb8] text-[#141414] dark:text-[#e6edf3] transition-all"
        />
      </div>

      {/* Right Controls */}
      <div className="flex items-center space-x-2 sm:space-x-4">

        {/* Quick Simulated Emergency Button for Doctors */}
        {session.role === "doctor" && (
          <button
            onClick={onTriggerEmergency}
            className="px-2.5 sm:px-3.5 py-1.5 bg-[#ba1a1a] hover:bg-red-700 active:scale-95 text-white text-[10px] sm:text-xs font-bold rounded-lg flex items-center space-x-1 sm:space-x-1.5 transition-all shadow-md shadow-red-100"
          >
            <ShieldAlert className="h-3.5 w-3.5 animate-pulse" />
            <span>Alerta</span>
          </button>
        )}

        {/* Real-time Status indicator */}
        <div className="flex items-center space-x-1 bg-green-50 dark:bg-green-900/20 px-2 sm:px-2.5 py-1 rounded-full border border-green-100 dark:border-green-900/40">
          <span className="h-1.5 w-1.5 rounded-full bg-green-500 animate-pulse shrink-0"></span>
          <span className="hidden xs:inline text-[9px] sm:text-[10px] text-green-700 dark:text-green-400 font-bold uppercase tracking-wide">Sync Activo</span>
        </div>

        {/* Notifications Icon with Floating Menu */}
        <div className="relative">
          <button
            onClick={() => { setShowNotifMenu(!showNotifMenu); setShowSettingsMenu(false); }}
            className="p-2 text-[#5c6066] dark:text-[#8b949e] hover:text-[#141414] dark:hover:text-[#e6edf3] hover:bg-[#f2f3f6] dark:hover:bg-[#21262d] rounded-lg relative transition-all"
          >
            <Bell className="h-5 w-5" />
            {unreadNotifs.length > 0 && (
              <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-red-500"></span>
            )}
          </button>

          {showNotifMenu && (
            <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-[#161b22] border border-[#e2e5eb] dark:border-[#30363d] rounded-2xl shadow-2xl shadow-blue-100/30 dark:shadow-black/40 z-50 overflow-hidden">
              <div className="p-3.5 border-b border-[#d9dadd] dark:border-[#30363d] bg-[#f8f9fc] dark:bg-[#21262d] flex justify-between items-center">
                <span className="text-xs font-extrabold text-[#141414] dark:text-[#e6edf3]">Notificaciones Recientes</span>
                <span className="text-[10px] font-bold text-[#005fb8] bg-blue-50 dark:bg-[#1c3050] px-2 py-0.5 rounded-full">
                  {unreadNotifs.length} nuevas
                </span>
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-[#d9dadd] dark:divide-[#30363d]">
                {notifications.length === 0 ? (
                  <div className="p-6 text-center text-xs text-gray-400 font-medium">
                    No tienes alertas pendientes.
                  </div>
                ) : (
                  notifications.map((notif) => {
                    const isTimeRequest = notif.title === "Solicitud de Cambio de Hora";
                    const parts = notif.body.split("||");
                    const displayBody = parts[0];
                    const apptId = parts.find(p => p.startsWith("APPT:"))?.replace("APPT:", "") ?? "";
                    const newTime = parts.find(p => p.startsWith("TIME:"))?.replace("TIME:", "") ?? "";
                    const isApproving = approvingId === notif.id;

                    return (
                    <div
                      key={notif.id}
                      className={`p-3 text-xs transition-all ${notif.read ? "opacity-60" : isTimeRequest ? "bg-amber-50/60 dark:bg-amber-900/10" : "bg-blue-50/40 dark:bg-[#1c3050]/30"}`}
                    >
                      <div className="flex justify-between items-start">
                        <span className="font-extrabold text-[#141414] dark:text-[#e6edf3] flex items-center space-x-1">
                          {isTimeRequest && <AlertTriangle className="h-3 w-3 text-amber-600 inline mr-1" />}
                          {!isTimeRequest && notif.type === "alert" && <AlertTriangle className="h-3 w-3 text-yellow-600 inline mr-1" />}
                          {notif.type === "emergency" && <ShieldAlert className="h-3 w-3 text-red-600 inline mr-1 animate-pulse" />}
                          <span>{notif.title}</span>
                        </span>
                        {!notif.read && (
                          <button
                            onClick={() => onMarkRead(notif.id)}
                            className="text-[10px] font-black text-[#005fb8] hover:underline shrink-0 ml-2"
                          >
                            Leído
                          </button>
                        )}
                      </div>
                      <p className="text-[#5c6066] dark:text-[#8b949e] mt-1">{displayBody}</p>
                      {isTimeRequest && onApproveTimeChange && apptId && !notif.read && (
                        <button
                          onClick={async () => {
                            setApprovingId(notif.id);
                            await onApproveTimeChange(apptId, newTime, notif.id);
                            setApprovingId(null);
                          }}
                          disabled={isApproving}
                          className="mt-2 w-full flex items-center justify-center space-x-1.5 py-1.5 bg-[#006d31] hover:bg-green-700 text-white text-[10px] font-black rounded-lg transition-all disabled:opacity-60"
                        >
                          {isApproving
                            ? <><span className="animate-spin mr-1">⟳</span><span>Aprobando...</span></>
                            : <><span>✓</span><span>Aprobar cambio a las {newTime}</span></>}
                        </button>
                      )}
                      <span className="text-[9px] text-gray-400 dark:text-[#484f58] font-mono block mt-1">
                        {new Date(notif.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* Settings button with dropdown */}
        <div className="relative">
          <button
            onClick={() => { setShowSettingsMenu(!showSettingsMenu); setShowNotifMenu(false); }}
            className={`p-2 rounded-lg transition-all ${showSettingsMenu ? "bg-[#e1f0ff] dark:bg-[#1c3050] text-[#005fb8]" : "text-[#5c6066] dark:text-[#8b949e] hover:text-[#141414] dark:hover:text-[#e6edf3] hover:bg-[#f2f3f6] dark:hover:bg-[#21262d]"}`}
          >
            <Settings className="h-5 w-5" />
          </button>

          {showSettingsMenu && (
            <div className="absolute right-0 mt-2 w-64 bg-white dark:bg-[#161b22] border border-[#e2e5eb] dark:border-[#30363d] rounded-2xl shadow-2xl shadow-blue-100/30 dark:shadow-black/40 z-50 overflow-hidden">
              <div className="p-3.5 border-b border-[#e2e5eb] dark:border-[#30363d] bg-[#f8f9fc] dark:bg-[#21262d]">
                <span className="text-xs font-extrabold text-[#141414] dark:text-[#e6edf3] uppercase tracking-wider">Configuración</span>
              </div>

              {/* Theme toggle */}
              <div className="p-4">
                <p className="text-[10px] font-bold text-[#5c6066] dark:text-[#8b949e] uppercase tracking-widest mb-3">Apariencia</p>
                <div className="flex items-center justify-between p-3 bg-[#f4f7fd] dark:bg-[#1e2633] rounded-xl border border-[#dde3f0] dark:border-[#30363d]">
                  <div className="flex items-center space-x-2.5">
                    {isDark ? <Moon className="h-4 w-4 text-[#58a6ff]" /> : <Sun className="h-4 w-4 text-amber-500" />}
                    <div>
                      <p className="text-xs font-bold text-[#141414] dark:text-[#e6edf3]">{isDark ? "Modo Oscuro" : "Modo Claro"}</p>
                      <p className="text-[10px] text-[#5c6066] dark:text-[#8b949e]">{isDark ? "Tema oscuro activo" : "Tema claro activo"}</p>
                    </div>
                  </div>
                  {/* Toggle switch */}
                  <button
                    onClick={toggleTheme}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-200 focus:outline-none ${isDark ? "bg-[#005fb8]" : "bg-[#d9dadd] dark:bg-[#30363d]"}`}
                  >
                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-md transition-transform duration-200 ${isDark ? "translate-x-6" : "translate-x-1"}`} />
                  </button>
                </div>

                <div className="mt-2 grid grid-cols-2 gap-2">
                  <button
                    onClick={() => !isDark || toggleTheme()}
                    className={`flex items-center justify-center space-x-1.5 py-2 px-3 rounded-lg text-[10px] font-bold border transition-all ${!isDark ? "bg-[#e1f0ff] border-[#005fb8] text-[#005fb8]" : "bg-transparent border-[#e2e5eb] dark:border-[#30363d] text-[#5c6066] dark:text-[#8b949e] hover:bg-[#f4f7fd] dark:hover:bg-[#1e2633]"}`}
                  >
                    <Sun className="h-3 w-3" />
                    <span>Claro</span>
                  </button>
                  <button
                    onClick={() => isDark || toggleTheme()}
                    className={`flex items-center justify-center space-x-1.5 py-2 px-3 rounded-lg text-[10px] font-bold border transition-all ${isDark ? "bg-[#1c3050] border-[#58a6ff] text-[#58a6ff]" : "bg-transparent border-[#e2e5eb] dark:border-[#30363d] text-[#5c6066] dark:text-[#8b949e] hover:bg-[#f4f7fd] dark:hover:bg-[#1e2633]"}`}
                  >
                    <Moon className="h-3 w-3" />
                    <span>Oscuro</span>
                  </button>
                </div>
              </div>

              <div className="px-4 pb-4 border-t border-[#e2e5eb] dark:border-[#30363d] pt-3">
                <p className="text-[10px] font-bold text-[#5c6066] dark:text-[#8b949e] uppercase tracking-widest mb-2">Sistema</p>
                <div className="flex items-center space-x-2 text-[10px] text-[#5c6066] dark:text-[#8b949e]">
                  <Monitor className="h-3.5 w-3.5 shrink-0" />
                  <span>Clínica Vivanco CRM v2.0</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* User avatar */}
        <div className="flex items-center space-x-2 border-l border-[#e2e5eb] dark:border-[#30363d] pl-3">
          <div className="h-8 w-8 rounded-full bg-[#005fb8] text-white font-extrabold text-xs flex items-center justify-center shadow-md shadow-blue-200">
            {session.name[0]}
          </div>
          <span className="hidden lg:inline text-xs font-extrabold text-gray-800 dark:text-[#e6edf3]">{session.name.split(" ")[0]}</span>
        </div>

      </div>
    </header>
  );
}
