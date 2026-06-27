import React, { useState, useEffect } from "react";
import { UserSession, Appointment, ClinicalRecord, ChatMessage, SystemNotification, Branch } from "./types";
import LoginScreen from "./components/LoginScreen";
import Sidebar from "./components/Sidebar";
import Header from "./components/Header";
import DoctorDashboard from "./components/DoctorDashboard";
import PatientApp from "./components/PatientApp";
import AdminDashboard from "./components/AdminDashboard";
import { Loader2 } from "lucide-react";

export default function App() {
  const [session, setSession] = useState<UserSession | null>(() => {
    const stored = localStorage.getItem("vivanco_session");
    return stored ? JSON.parse(stored) : null;
  });

  const [activeTab, setActiveTab] = useState("dashboard");
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Unified Database State
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [clinicalRecords, setClinicalRecords] = useState<ClinicalRecord[]>([]);
  const [notifications, setNotifications] = useState<SystemNotification[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [users, setUsers] = useState<UserSession[]>([]);

  // Fetch complete real-time clinical state from our full-stack Express server
  const fetchClinicalDatabase = async () => {
    try {
      const res = await fetch("/api/db");
      if (!res.ok) throw new Error("Fallo al sincronizar base de datos.");
      const data = await res.json();
      
      setAppointments(data.appointments || []);
      setClinicalRecords(data.clinicalRecords || []);
      setNotifications(data.notifications || []);
      setChatMessages(data.chatMessages || []);
      setBranches(data.branches || []);
      setUsers(data.users || []);
    } catch (err) {
      console.error("Sync Error:", err);
    } finally {
      setIsLoading(false);
    }
  };

  // Poll database every 4 seconds to guarantee "Supabase Realtime" synchronization
  useEffect(() => {
    fetchClinicalDatabase();
    const interval = setInterval(() => {
      fetchClinicalDatabase();
    }, 4000);
    return () => clearInterval(interval);
  }, []);

  const handleLoginSuccess = (userSession: UserSession) => {
    setSession(userSession);
    localStorage.setItem("vivanco_session", JSON.stringify(userSession));
    
    // Redirect patients to home and admins/doctors to dashboard
    if (userSession.role === "patient") {
      setActiveTab("home");
    } else {
      setActiveTab("dashboard");
    }
    fetchClinicalDatabase();
  };

  const handleLogout = () => {
    setSession(null);
    localStorage.removeItem("vivanco_session");
  };

  const handleApproveTimeChange = async (appointmentId: string, newTime: string, notifId: string) => {
    try {
      await fetch("/api/appointments/approve-time-change", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ appointmentId, newTime }),
      });
      await fetch("/api/notifications/read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notificationId: notifId }),
      });
      fetchClinicalDatabase();
    } catch (err) { console.error(err); }
  };

  const handleMarkNotificationRead = async (notificationId: string) => {
    try {
      await fetch("/api/notifications/read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notificationId }),
      });
      fetchClinicalDatabase();
    } catch (err) {
      console.error(err);
    }
  };

  const handleTriggerDoctorEmergency = async () => {
    if (!session) return;
    try {
      // Create a warning message in notification log
      await fetch("/api/notifications/notify-patients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messageText: `[EMERGENCIA] El ${session.name} ha declarado una situación de asistencia inmediata en sala.`,
          reason: "Código Rojo en Sede San Isidro",
        }),
      });
      fetchClinicalDatabase();
    } catch (err) {
      console.error(err);
    }
  };

  // Calculate severe emergency badges for sidebar
  const activeEmergencies = notifications.filter(n => n.type === "emergency" && !n.read).length;

  if (isLoading && !session) {
    return (
      <div id="loading-fallback" className="h-screen bg-slate-50 dark:bg-[#0d1117] flex flex-col items-center justify-center space-y-4">
        <Loader2 className="h-10 w-10 animate-spin text-[#005fb8]" />
        <p className="text-xs text-gray-500 font-semibold uppercase tracking-widest animate-pulse">
          Sincronizando Base de Datos Vivanco CRM...
        </p>
      </div>
    );
  }

  if (!session) {
    return <LoginScreen onLoginSuccess={handleLoginSuccess} />;
  }

  // ==============================================
  // CLIENT LAYOUT: PATIENT APP MOBILE VIEW (No sidebar/header)
  // ==============================================
  if (session.role === "patient") {
    return (
      <PatientApp
        session={session}
        appointments={appointments}
        clinicalRecords={clinicalRecords}
        chatMessages={chatMessages}
        users={users}
        onRefreshData={fetchClinicalDatabase}
        onLogout={handleLogout}
      />
    );
  }

  // ==============================================
  // CLINICAL LAYOUT: DOCTOR & ADMIN DASHBOARDS
  // ==============================================
  return (
    <div id="full-app-root" className="flex h-screen bg-[#f8f9fc] dark:bg-[#0d1117] overflow-hidden relative">
      
      {/* Mobile Drawer Navigation (Slide-over overlay) */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          {/* Backdrop */}
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm" onClick={() => setIsMobileMenuOpen(false)} />
          {/* Drawer Panel */}
          <div className="relative flex bg-white h-full animate-slide-right shadow-2xl z-10">
            <Sidebar 
              session={session}
              activeTab={activeTab}
              setActiveTab={(tab) => {
                setActiveTab(tab);
                setIsMobileMenuOpen(false);
              }}
              onLogout={handleLogout}
              emergencyCount={activeEmergencies}
              onClose={() => setIsMobileMenuOpen(false)}
              isMobileView={true}
            />
          </div>
        </div>
      )}

      {/* Persistent Left Sidebar Navigation for Desktop */}
      <Sidebar 
        session={session}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onLogout={handleLogout}
        emergencyCount={activeEmergencies}
        isMobileView={false}
      />

      {/* Main Panel Frame */}
      <div className="flex-1 flex flex-col overflow-hidden">
        
        {/* Unified Top Navbar Header */}
        <Header
          session={session}
          activeTab={activeTab}
          notifications={notifications}
          onMarkRead={handleMarkNotificationRead}
          onTriggerEmergency={handleTriggerDoctorEmergency}
          onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
          onApproveTimeChange={handleApproveTimeChange}
        />

        {/* Content View Routing based on Session Role */}
        <main className="flex-1 overflow-hidden">
          {session.role === "doctor" ? (
            <DoctorDashboard 
              session={session}
              appointments={appointments}
              clinicalRecords={clinicalRecords}
              notifications={notifications}
              onRefreshData={fetchClinicalDatabase}
              activeTab={activeTab}
              users={users}
              branches={branches}
            />
          ) : (
            <AdminDashboard 
              session={session}
              appointments={appointments}
              branches={branches}
              notifications={notifications}
              onRefreshData={fetchClinicalDatabase}
              activeTab={activeTab}
              users={users}
            />
          )}
        </main>
      </div>


    </div>
  );
}
