import React from "react";
import { UserSession } from "../types";
import { 
  LayoutDashboard, 
  Clock, 
  Users, 
  BrainCircuit, 
  BarChart3, 
  MapPin, 
  Settings, 
  LogOut, 
  ShieldAlert, 
  FileText,
  UserPlus,
  X
} from "lucide-react";

interface SidebarProps {
  session: UserSession;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onLogout: () => void;
  emergencyCount: number;
  onClose?: () => void;
  isMobileView?: boolean;
}

export default function Sidebar({ session, activeTab, setActiveTab, onLogout, emergencyCount, onClose, isMobileView }: SidebarProps) {
  
  // Custom navigation items depending on role
  const isAdmin = session.role === "admin";
  
  const menuItems = [
    { id: "dashboard", label: "Panel Principal", icon: LayoutDashboard },
    { id: "appointments", label: "Citas y Turnos", icon: Clock },
    { id: "patients", label: "Fichas y CRM", icon: Users },
    ...(isAdmin ? [{ id: "users", label: "Usuarios", icon: UserPlus }] : []),
    { id: "ai-delay", label: "Análisis IA", icon: BrainCircuit, badge: "AI" },
    ...(isAdmin ? [
      { id: "analytics", label: "Métricas Ejecutivas", icon: BarChart3 },
      { id: "branches", label: "Multisede & Mapa", icon: MapPin },
    ] : []),
  ];

  return (
    <aside id="sidebar-aside" className={`w-[260px] bg-white dark:bg-[#161b22] border-r border-[#e2e5eb] dark:border-[#30363d] shadow-sm flex flex-col justify-between shrink-0 h-screen sticky top-0 ${isMobileView ? "flex" : "hidden lg:flex"}`}>

      {/* Top Profile & Brand Header */}
      <div>
        <div className="p-5 border-b border-[#e2e5eb] dark:border-[#30363d] flex items-center justify-between bg-gradient-to-r from-[#f0f6ff] to-white dark:from-[#1a2332] dark:to-[#161b22]">
          <div className="flex items-center space-x-3">
            <div className="h-10 w-10 rounded-xl bg-[#005fb8] text-white flex items-center justify-center font-black text-sm shadow-md shadow-blue-300/40">
              CV
            </div>
            <div>
              <h2 className="text-sm font-black text-[#005fb8] tracking-tight leading-tight">Clínica Vivanco</h2>
              <span className="text-[10px] uppercase font-bold text-[#7a8295] dark:text-[#6e7681] tracking-widest block mt-0.5">
                CRM v2.0
              </span>
            </div>
          </div>
          {onClose && (
            <button
              onClick={onClose}
              className="p-1.5 text-gray-500 hover:bg-gray-100 dark:hover:bg-[#21262d] rounded-lg lg:hidden cursor-pointer"
              title="Cerrar menú"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* Current User Card */}
        <div className="px-4 py-4 m-3 bg-[#f4f7fd] dark:bg-[#1e2633] rounded-xl border border-[#dde3f0] dark:border-[#30363d]">
          <div className="flex items-center space-x-3">
            <div className="h-9 w-9 rounded-lg bg-blue-100 dark:bg-[#1c3050] text-[#005fb8] dark:text-[#58a6ff] font-bold text-xs flex items-center justify-center">
              {session.name.split(" ").slice(0, 2).map(n => n[0]).join("")}
            </div>
            <div className="overflow-hidden">
              <h4 className="text-xs font-bold text-[#141414] dark:text-[#e6edf3] truncate">{session.name}</h4>
              <p className="text-[10px] text-[#5c6066] dark:text-[#8b949e] font-semibold uppercase tracking-wider mt-0.5">
                {session.role === "admin" ? "Administrador" : `Dr. - ${session.speciality || "Especialista"}`}
              </p>
            </div>
          </div>
        </div>

        {/* Navigation List Items */}
        <nav className="px-3 mt-4 space-y-1">
          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center justify-between px-3.5 py-3 rounded-lg text-xs font-semibold tracking-wide transition-all ${
                  isActive
                    ? "bg-[#e1f0ff] dark:bg-[#1c3050] text-[#005fb8] dark:text-[#58a6ff] border-l-4 border-[#005fb8] pl-2.5"
                    : "text-[#5c6066] dark:text-[#8b949e] hover:bg-[#f2f3f6] dark:hover:bg-[#21262d] hover:text-[#141414] dark:hover:text-[#e6edf3]"
                }`}
              >
                <div className="flex items-center space-x-3">
                  <Icon className={`h-4.5 w-4.5 ${isActive ? "text-[#005fb8]" : "text-gray-400"}`} />
                  <span>{item.label}</span>
                </div>
                {item.badge && (
                  <span className="bg-[#005fb8] text-white text-[9px] font-bold px-1.5 py-0.5 rounded-full uppercase tracking-wider">
                    {item.badge}
                  </span>
                )}
                {item.id === "patients" && emergencyCount > 0 && (
                  <span className="bg-red-500 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-full animate-pulse">
                    {emergencyCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Sidebar Footer Info */}
      <div className="p-4 border-t border-[#e2e5eb] dark:border-[#30363d]">
        <div className="text-[10px] text-[#9aa0ad] dark:text-[#6e7681] font-mono text-center mb-3 bg-[#f8f9fc] dark:bg-[#21262d] py-1.5 rounded-lg border border-[#e8eaf0] dark:border-[#30363d]">
          DNI: {session.dni}
        </div>
        <button
          onClick={onLogout}
          className="w-full flex items-center justify-center space-x-2 py-2.5 px-3 border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 hover:border-red-300 text-xs font-bold rounded-xl transition-all"
        >
          <LogOut className="h-4 w-4" />
          <span>Cerrar Sesión</span>
        </button>
      </div>
    </aside>
  );
}
