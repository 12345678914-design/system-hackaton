import React, { useState } from "react";
import { UserSession, Appointment, Branch } from "../types";
import { 
  Calendar, 
  Clock, 
  Plus, 
  Edit, 
  Trash2, 
  Search, 
  User, 
  Filter, 
  AlertCircle, 
  CheckCircle2, 
  X, 
  MapPin, 
  Loader2, 
  Stethoscope, 
  AlertTriangle 
} from "lucide-react";

interface AppointmentsManagerProps {
  session: UserSession;
  appointments: Appointment[];
  users: UserSession[];
  branches: Branch[];
  onRefreshData: () => void;
}

export default function AppointmentsManager({
  session,
  appointments,
  users,
  branches,
  onRefreshData
}: AppointmentsManagerProps) {
  const isAdmin = session.role === "admin";
  const isDoctor = session.role === "doctor";
  const [isCompletingId, setIsCompletingId] = useState<string | null>(null);
  const [diagnosticApptId, setDiagnosticApptId] = useState<string | null>(null);
const [diagForm, setDiagForm] = useState({
  diagnosis: "", treatment: "", notes: "",
  vitals_bp: "", vitals_hr: "", vitals_temp: "", vitals_weight: ""
});
const [isDiagSubmitting, setIsDiagSubmitting] = useState(false);
const [diagError, setDiagError] = useState("");
const [diagSuccess, setDiagSuccess] = useState("");

  // Search & Filter state
  const [searchTerm, setSearchTerm] = useState("");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [filterPriority, setFilterPriority] = useState<string>("all");
  const [filterDate, setFilterDate] = useState<string>("");
  const [filterDoctor, setFilterDoctor] = useState<string>("all");

  // CRUD Form states
  const [showModal, setShowModal] = useState(false);
  const [modalType, setModalType] = useState<"create" | "edit">("create");
  const [selectedApptId, setSelectedApptId] = useState<string | null>(null);

  // Form Fields
  const [formPatientDni, setFormPatientDni] = useState("");
  const [formPatientName, setFormPatientName] = useState("");
  const [formDoctorDni, setFormDoctorDni] = useState("");
  const [formDate, setFormDate] = useState("");
  const [formTime, setFormTime] = useState("");
  const [formPriority, setFormPriority] = useState<"normal" | "urgent" | "immediate">("normal");
  const [formReason, setFormReason] = useState("");
  const [formBranchId, setFormBranchId] = useState("b1");
  const [formStatus, setFormStatus] = useState<Appointment["status"]>("scheduled");

  // Loading states
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeletingId, setIsDeletingId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // Filter patients and doctors
  const patientsList = users.filter(u => u.role === "patient");
  const doctorsList = users.filter(u => u.role === "doctor");

  // Handle DNI autocompletion in form
  const handleDniChange = (dni: string) => {
    setFormPatientDni(dni);
    const foundPatient = patientsList.find(p => p.dni === dni);
    if (foundPatient) {
      setFormPatientName(foundPatient.name);
    }
  };
  const handleComplete = async (appt: Appointment) => {
  // Primero actualiza el status a completed
  setIsCompletingId(appt.id);
  try {
    const res = await fetch("/api/appointments/update", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: appt.id, status: "completed" })
    });
    if (!res.ok) {
      const data = await res.json();
      throw new Error(data.error || "Error al completar la cita.");
    }
    onRefreshData();
    // Luego abre el formulario de diagnóstico
    setDiagForm({ diagnosis: "", treatment: "", notes: "", vitals_bp: "", vitals_hr: "", vitals_temp: "", vitals_weight: "" });
    setDiagError("");
    setDiagSuccess("");
    setDiagnosticApptId(appt.id);
  } catch (err: any) {
    alert(err.message);
  } finally {
    setIsCompletingId(null);
  }
};

  // Populate form for editing
  const handleOpenEdit = (appt: Appointment) => {
    setModalType("edit");
    setSelectedApptId(appt.id);
    setFormPatientDni(appt.patientDni);
    setFormPatientName(appt.patientName);
    setFormDoctorDni(appt.doctorDni);
    setFormDate(appt.date);
    setFormTime(appt.originalTime);
    setFormPriority(appt.priority);
    setFormReason(appt.reason);
    setFormBranchId(appt.branchId);
    setFormStatus(appt.status);
    setErrorMessage("");
    setSuccessMessage("");
    setShowModal(true);
  };

  // Open empty form for creating
  const handleOpenCreate = () => {
    setModalType("create");
    setSelectedApptId(null);
    setFormPatientDni("");
    setFormPatientName("");
    setFormDoctorDni(isDoctor ? session.dni : doctorsList[0]?.dni || "");
    setFormDate(new Date().toISOString().split("T")[0]);
    setFormTime("10:00");
    setFormPriority("normal");
    setFormReason("");
    setFormBranchId("b1");
    setFormStatus("scheduled");
    setErrorMessage("");
    setSuccessMessage("");
    setShowModal(true);
  };

  // Submit create or update
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formPatientDni || !formPatientName || !formDoctorDni || !formDate || !formTime || !formReason) {
      setErrorMessage("Por favor, complete todos los campos obligatorios.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage("");
    setSuccessMessage("");

    try {
      if (modalType === "create") {
        const res = await fetch("/api/appointments/create", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            patientDni: formPatientDni,
            patientName: formPatientName,
            doctorDni: formDoctorDni,
            originalTime: formTime,
            date: formDate,
            reason: formReason,
            priority: formPriority,
            branchId: formBranchId
          })
        });

        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "No se pudo crear la cita.");
        setSuccessMessage("¡Cita agendada correctamente!");
      } else {
        // Edit mode
        const res = await fetch("/api/appointments/update", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: selectedApptId,
            patientDni: formPatientDni,
            patientName: formPatientName,
            doctorDni: formDoctorDni,
            originalTime: formTime,
            date: formDate,
            reason: formReason,
            priority: formPriority,
            branchId: formBranchId,
            status: formStatus
          })
        });

        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "No se pudo actualizar la cita.");
        setSuccessMessage("¡Cita actualizada correctamente!");
      }

      setTimeout(() => {
        setShowModal(false);
        onRefreshData();
      }, 1000);

    } catch (err: any) {
      setErrorMessage(err.message || "Error al procesar la cita.");
    } finally {
      setIsSubmitting(false);
    }
  };
  

  // Delete appointment
  const handleDelete = async (id: string) => {
    if (!confirm("¿Está seguro de que desea eliminar permanentemente esta cita?")) return;

    setIsDeletingId(id);
    try {
      const res = await fetch("/api/appointments/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id })
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Error al eliminar la cita.");
      }
      onRefreshData();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setIsDeletingId(null);
    }
  };

  // Filter list of appointments to render
  const filteredAppointments = appointments.filter(appt => {
    // If logged in as Doctor, only show their own appointments
    if (isDoctor && appt.doctorDni !== session.dni) {
      return false;
    }

    // Search term (by patient name or DNI)
    const matchesSearch = 
      appt.patientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      appt.patientDni.includes(searchTerm);

    // Status filter
    const matchesStatus = filterStatus === "all" || appt.status === filterStatus;

    // Priority filter
    const matchesPriority = filterPriority === "all" || appt.priority === filterPriority;

    // Date filter
    const matchesDate = !filterDate || appt.date === filterDate;

    // Doctor filter (only relevant for Admin)
    const matchesDoctor = filterDoctor === "all" || appt.doctorDni === filterDoctor;

    return matchesSearch && matchesStatus && matchesPriority && matchesDate && matchesDoctor;
  });
  const handleDiagSubmit = async (e: React.FormEvent) => {
  e.preventDefault();
  const appt = appointments.find(a => a.id === diagnosticApptId);
  if (!appt) return;

  setIsDiagSubmitting(true);
  setDiagError("");
  try {
    const res = await fetch("/api/clinical-records/add", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        patientDni: appt.patientDni,
        doctorDni: appt.doctorDni,
        diagnosis: diagForm.diagnosis,
        treatment: diagForm.treatment,
        notes: diagForm.notes,
        bp: diagForm.vitals_bp,
        hr: diagForm.vitals_hr,
        temp: diagForm.vitals_temp,
        weight: diagForm.vitals_weight,
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "No se pudo registrar el diagnóstico.");
    setDiagSuccess("¡Registro clínico guardado correctamente!");
    setTimeout(() => setDiagnosticApptId(null), 1200);
  } catch (err: any) {
    setDiagError(err.message);
  } finally {
    setIsDiagSubmitting(false);
  }
};

  return (
    <div id="appointments-manager-root" className="bg-white rounded-xl border border-[#d9dadd] shadow-sm p-4 sm:p-6 space-y-6">
      
      {/* Top Action Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-[#d9dadd] pb-5">
        <div>
          <h2 className="text-lg font-extrabold text-gray-900 flex items-center space-x-2">
            <Calendar className="h-5 w-5 text-[#005fb8]" />
            <span>Módulo de Control de Citas Médicas</span>
          </h2>
          <p className="text-xs text-gray-500 mt-1">
            Administre, programe, edite y cancele las citas médicas registradas en la clínica.
          </p>
        </div>
        <button
          onClick={handleOpenCreate}
          className="w-full sm:w-auto px-4 py-2.5 bg-[#005fb8] hover:bg-blue-700 text-white text-xs font-bold rounded-lg flex items-center justify-center space-x-2 transition-all cursor-pointer shadow-md shadow-blue-50"
        >
          <Plus className="h-4 w-4" />
          <span>Nueva Cita Médica</span>
        </button>
      </div>

      {/* Filter Options Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 bg-[#f8f9fc] p-3.5 rounded-xl border border-[#d9dadd]">
        
        {/* Search */}
        <div className="relative">
          <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400">
            <Search className="h-4 w-4" />
          </span>
          <input
            type="text"
            placeholder="Buscar paciente o DNI..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-2 bg-white border border-[#d9dadd] rounded-lg text-xs placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#005fb8]"
          />
        </div>

        {/* Status Filter */}
        <div>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="w-full px-2 py-2 bg-white border border-[#d9dadd] rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-[#005fb8]"
          >
            <option value="all">Todos los Estados</option>
            <option value="scheduled">Programadas</option>
            <option value="checked-in">Triaje / Check-In</option>
            <option value="waiting">En Espera</option>
            <option value="in-consultation">En Consulta</option>
            <option value="completed">Completadas</option>
            <option value="delayed">Retrasadas</option>
          </select>
        </div>

        {/* Priority Filter */}
        <div>
          <select
            value={filterPriority}
            onChange={(e) => setFilterPriority(e.target.value)}
            className="w-full px-2 py-2 bg-white border border-[#d9dadd] rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-[#005fb8]"
          >
            <option value="all">Todas las Prioridades</option>
            <option value="normal">Normal</option>
            <option value="urgent">Urgente</option>
            <option value="immediate">Inmediata</option>
          </select>
        </div>

        {/* Date Filter */}
        <div>
          <input
            type="date"
            value={filterDate}
            onChange={(e) => setFilterDate(e.target.value)}
            className="w-full px-2.5 py-1.5 bg-white border border-[#d9dadd] rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-[#005fb8]"
          />
        </div>

        {/* Doctor Filter (Admin Only) */}
        <div>
          <select
            value={filterDoctor}
            onChange={(e) => setFilterDoctor(e.target.value)}
            disabled={isDoctor}
            className="w-full px-2 py-2 bg-white border border-[#d9dadd] rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-[#005fb8] disabled:opacity-50"
          >
            <option value="all">Todos los Médicos</option>
            {doctorsList.map(doc => (
              <option key={doc.dni} value={doc.dni}>{doc.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Structured Table Container (Responsive layout) */}
      <div className="overflow-hidden border border-[#d9dadd] rounded-xl">
        
        {/* Desktop View Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#f8f9fc] border-b border-[#d9dadd] text-[#5c6066] text-[10px] font-black uppercase tracking-wider">
                <th className="px-4 py-3">Paciente</th>
                <th className="px-4 py-3">Médico Asignado</th>
                <th className="px-4 py-3">Fecha y Hora</th>
                <th className="px-4 py-3">Prioridad</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3">Motivo / Sede</th>
                <th className="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#d9dadd] text-xs text-[#141414]">
              {filteredAppointments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-gray-400 font-medium bg-white">
                    <Calendar className="h-10 w-10 mx-auto text-gray-300 mb-2.5" />
                    No se encontraron citas médicas con los filtros seleccionados.
                  </td>
                </tr>
              ) : (
                filteredAppointments.map((appt) => (
                  <tr key={appt.id} className="hover:bg-[#f8f9fc] transition-colors">
                    <td className="px-4 py-3.5">
                      <span className="font-extrabold text-gray-900 block">{appt.patientName}</span>
                      <span className="text-[10px] text-gray-400 font-mono">DNI: {appt.patientDni}</span>
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-gray-800">
                      {appt.doctorName}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-col">
                        <span className="font-bold text-gray-800">{appt.date}</span>
                        <span className="text-[10px] text-gray-500 flex items-center space-x-1 mt-0.5">
                          <Clock className="h-3 w-3 text-[#005fb8]" />
                          <span>{appt.originalTime}</span>
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className={`inline-flex px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${
                        appt.priority === "immediate" ? "bg-red-50 border border-red-100 text-red-700 animate-pulse" :
                        appt.priority === "urgent" ? "bg-amber-50 border border-amber-200 text-amber-700" :
                        "bg-gray-50 border border-[#d9dadd] text-[#5c6066]"
                      }`}>
                        {appt.priority === "immediate" ? "Inmediata" :
                         appt.priority === "urgent" ? "Urgente" : "Normal"}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className={`inline-flex px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${
                        appt.status === "completed" ? "bg-green-100 text-green-800" :
                        appt.status === "in-consultation" ? "bg-blue-100 text-blue-800 animate-pulse" :
                        appt.status === "waiting" ? "bg-yellow-100 text-yellow-800" :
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
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-gray-700 max-w-[150px] truncate" title={appt.reason}>
                        {appt.reason}
                      </p>
                      <span className="text-[10px] text-gray-400 mt-0.5 block flex items-center">
                        <MapPin className="h-2.5 w-2.5 mr-0.5" />
                        {branches.find(b => b.id === appt.branchId)?.name || "Sede Principal"}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="flex items-center justify-end space-x-1">
                      <button
  onClick={() => handleComplete(appt)}   // <-- pasa el objeto completo
  disabled={isCompletingId === appt.id || appt.status === "completed"}
  className="p-1.5 hover:bg-green-50 text-green-600 rounded-lg transition-colors cursor-pointer disabled:opacity-40"
  title="Completar y Registrar Diagnóstico"
>
  {isCompletingId === appt.id ? (
    <Loader2 className="h-4 w-4 animate-spin" />
  ) : (
    <CheckCircle2 className="h-4 w-4" />
  )}
</button>
                        <button
                          onClick={() => handleOpenEdit(appt)}
                          className="p-1.5 hover:bg-blue-50 text-[#005fb8] rounded-lg transition-colors cursor-pointer"
                          title="Editar Cita"
                        >
                          <Edit className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(appt.id)}
                          disabled={isDeletingId === appt.id}
                          className="p-1.5 hover:bg-red-50 text-red-600 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                          title="Eliminar Cita"
                        >
                          {isDeletingId === appt.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Trash2 className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Responsive Cards (visible only on screens smaller than md) */}
        <div className="block md:hidden divide-y divide-[#d9dadd] bg-white">
          {filteredAppointments.length === 0 ? (
            <div className="py-12 text-center text-gray-400 font-medium">
              <Calendar className="h-10 w-10 mx-auto text-gray-300 mb-2.5" />
              No se encontraron citas médicas.
            </div>
          ) : (
            filteredAppointments.map((appt) => (
              <div key={appt.id} className="p-4 space-y-3 hover:bg-[#f8f9fc] transition-colors">
                <div className="flex justify-between items-start">
                  <div>
                    <span className="text-xs font-black text-gray-900 block">{appt.patientName}</span>
                    <span className="text-[10px] text-gray-500 font-mono">DNI: {appt.patientDni}</span>
                  </div>
                  <div className="flex space-x-1 shrink-0">
                    <button
                      onClick={() => handleOpenEdit(appt)}
                      className="p-1.5 bg-blue-50 text-[#005fb8] rounded-lg cursor-pointer"
                    >
                      <Edit className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => handleDelete(appt.id)}
                      disabled={isDeletingId === appt.id}
                      className="p-1.5 bg-red-50 text-red-600 rounded-lg cursor-pointer disabled:opacity-50"
                    >
                      {isDeletingId === appt.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px] text-[#5c6066]">
                  <div>
                    <span className="text-[9px] uppercase tracking-wider font-bold text-gray-400 block">Médico:</span>
                    <span className="font-semibold text-gray-800 block truncate">{appt.doctorName}</span>
                  </div>
                  <div>
                    <span className="text-[9px] uppercase tracking-wider font-bold text-gray-400 block">Sede:</span>
                    <span className="font-semibold text-gray-800 block truncate">
                      {branches.find(b => b.id === appt.branchId)?.name || "Sede Principal"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[9px] uppercase tracking-wider font-bold text-gray-400 block">Fecha y Hora:</span>
                    <span className="font-bold text-gray-900 block">{appt.date} a las {appt.originalTime}</span>
                  </div>
                  <div>
                    <span className="text-[9px] uppercase tracking-wider font-bold text-gray-400 block">Prioridad / Estado:</span>
                    <div className="flex flex-wrap gap-1 mt-0.5">
                      <span className={`px-1.5 py-0.2 rounded text-[9px] font-bold uppercase tracking-wider ${
                        appt.priority === "immediate" ? "bg-red-50 text-red-700" :
                        appt.priority === "urgent" ? "bg-amber-50 text-amber-700" :
                        "bg-gray-100 text-[#5c6066]"
                      }`}>
                        {appt.priority === "immediate" ? "Inmed." :
                         appt.priority === "urgent" ? "Urg." : "Normal"}
                      </span>
                      <span className={`px-1.5 py-0.2 rounded text-[9px] font-semibold uppercase ${
                        appt.status === "completed" ? "bg-green-100 text-green-800" :
                        appt.status === "in-consultation" ? "bg-blue-100 text-blue-800" :
                        appt.status === "waiting" ? "bg-yellow-100 text-yellow-800" :
                        appt.status === "checked-in" ? "bg-sky-100 text-sky-800" :
                        "bg-gray-100 text-gray-600"
                      }`}>
                        {appt.status === "completed" ? "Comp" :
                         appt.status === "in-consultation" ? "Cons" :
                         appt.status === "waiting" ? "Espe" :
                         appt.status === "checked-in" ? "Triaj" : "Pend"}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="bg-slate-50 p-2 rounded-lg border border-[#eef0f2] text-xs">
                  <span className="font-bold text-[10px] text-gray-500 block">Motivo de consulta:</span>
                  <p className="text-gray-700 mt-0.5">{appt.reason}</p>
                </div>
              </div>
            ))
          )}
        </div>

      </div>

      {/* MODAL FORM FOR CREATE/EDIT */}
      
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Backdrop */}
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs" onClick={() => setShowModal(false)} />
          
          {/* Modal Panel */}
          <div className="relative bg-white w-full max-w-lg rounded-xl border border-[#d9dadd] shadow-2xl overflow-hidden z-10 animate-fade-in max-h-[90vh] flex flex-col">
            
            {/* Modal Header */}
            <div className="p-5 border-b border-[#d9dadd] flex justify-between items-center bg-[#f8f9fc]">
              <div>
                <h3 className="text-sm font-extrabold text-gray-900">
                  {modalType === "create" ? "Nueva Cita Médica" : "Editar Cita Registrada"}
                </h3>
                <p className="text-[11px] text-gray-500 mt-0.5">
                  Programe o actualice la agenda médica del paciente.
                </p>
              </div>
              <button
                onClick={() => setShowModal(false)}
                className="p-1 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal Form Scrollable Body */}
            <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto flex-1">
              
              {errorMessage && (
                <div className="p-3 bg-red-50 text-red-700 text-xs rounded-lg border border-red-200 flex items-start space-x-2">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {successMessage && (
                <div className="p-3 bg-green-50 text-green-800 text-xs rounded-lg border border-green-200 flex items-start space-x-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-green-600" />
                  <span>{successMessage}</span>
                </div>
              )}

              {/* Patient Selector Row */}
              <div className="space-y-3">
                <div className="p-3 bg-blue-50/50 border border-blue-100 rounded-lg space-y-3">
                  <span className="text-[10px] font-bold text-[#005fb8] uppercase tracking-wide">
                    Paciente de la Cita
                  </span>
                  
                  {/* Select patient from list */}
                  <div>
                    <label className="block text-[10px] font-bold text-gray-600 uppercase tracking-wider mb-1">
                      Seleccionar de Pacientes Existentes
                    </label>
                    <select
                      onChange={(e) => handleDniChange(e.target.value)}
                      value={formPatientDni}
                      className="w-full px-2.5 py-2 bg-white border border-[#d9dadd] rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-[#005fb8]"
                    >
                      <option value="">-- Buscar Paciente --</option>
                      {patientsList.map(p => (
                        <option key={p.dni} value={p.dni}>{p.name} (DNI: {p.dni})</option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                        DNI de Paciente (Obligatorio)
                      </label>
                      <input
                        type="text"
                        maxLength={8}
                        placeholder="Ej. 70000001"
                        value={formPatientDni}
                        onChange={(e) => handleDniChange(e.target.value.replace(/\D/g, ""))}
                        className="w-full px-2.5 py-2 bg-white border border-[#d9dadd] rounded-lg text-xs font-mono focus:outline-none focus:ring-2 focus:ring-[#005fb8]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                        Nombre Completo
                      </label>
                      <input
                        type="text"
                        placeholder="Nombre de Paciente"
                        value={formPatientName}
                        onChange={(e) => setFormPatientName(e.target.value)}
                        className="w-full px-2.5 py-2 bg-white border border-[#d9dadd] rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-[#005fb8]"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Doctor Selector */}
              <div>
                <label className="block text-[11px] font-bold text-gray-700 uppercase tracking-wider mb-1">
                  Médico Especialista
                </label>
                <select
                  value={formDoctorDni}
                  onChange={(e) => setFormDoctorDni(e.target.value)}
                  disabled={isDoctor}
                  className="w-full px-2.5 py-2 bg-white border border-[#d9dadd] rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-[#005fb8] disabled:bg-gray-100"
                >
                  {isDoctor ? (
                    <option value={session.dni}>{session.name}</option>
                  ) : (
                    doctorsList.map(doc => (
                      <option key={doc.dni} value={doc.dni}>{doc.name} - {doc.speciality}</option>
                    ))
                  )}
                </select>
              </div>

              {/* Date & Time Row */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 uppercase tracking-wider mb-1">
                    Día / Fecha (Asignar)
                  </label>
                  <input
                    type="date"
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="w-full px-2.5 py-2 bg-white border border-[#d9dadd] rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-[#005fb8]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 uppercase tracking-wider mb-1">
                    Hora Programada
                  </label>
                  <input
                    type="time"
                    value={formTime}
                    onChange={(e) => setFormTime(e.target.value)}
                    className="w-full px-2.5 py-2 bg-white border border-[#d9dadd] rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-[#005fb8]"
                  />
                </div>
              </div>

              {/* Priority & Branch */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 uppercase tracking-wider mb-1">
                    Prioridad
                  </label>
                  <select
                    value={formPriority}
                    onChange={(e) => setFormPriority(e.target.value as any)}
                    className="w-full px-2.5 py-2 bg-white border border-[#d9dadd] rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-[#005fb8]"
                  >
                    <option value="normal">Normal</option>
                    <option value="urgent">Urgente</option>
                    <option value="immediate">Inmediata</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 uppercase tracking-wider mb-1">
                    Sede
                  </label>
                  <select
                    value={formBranchId}
                    onChange={(e) => setFormBranchId(e.target.value)}
                    className="w-full px-2.5 py-2 bg-white border border-[#d9dadd] rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-[#005fb8]"
                  >
                    {branches.map(b => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Conditional Edit Status */}
              {modalType === "edit" && (
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 uppercase tracking-wider mb-1">
                    Estado de la Cita
                  </label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as any)}
                    className="w-full px-2.5 py-2 bg-white border border-[#d9dadd] rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-[#005fb8]"
                  >
                    <option value="scheduled">Programada</option>
                    <option value="checked-in">Triaje / Check-In</option>
                    <option value="waiting">En Espera</option>
                    <option value="in-consultation">En Consulta</option>
                    <option value="completed">Completada</option>
                    <option value="delayed">Retrasada</option>
                  </select>
                </div>
              )}

              {/* Reason */}
              <div>
                <label className="block text-[11px] font-bold text-gray-700 uppercase tracking-wider mb-1">
                  Motivo de Consulta Médica
                </label>
                <textarea
                  rows={2}
                  placeholder="Ej. Chequeo mensual, dolor de garganta..."
                  value={formReason}
                  onChange={(e) => setFormReason(e.target.value)}
                  className="w-full px-2.5 py-2 bg-white border border-[#d9dadd] rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-[#005fb8]"
                />
              </div>

              {/* Submit Buttons */}
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-2.5 px-4 bg-[#005fb8] hover:bg-blue-700 text-white rounded-lg text-xs font-bold shadow-md transition-all flex items-center justify-center space-x-2 disabled:opacity-50 cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Guardando cambios...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    <span>{modalType === "create" ? "Agendar Nueva Cita" : "Guardar Cambios de Cita"}</span>
                  </>
                )}
              </button>

            </form>
          </div>
        </div>
      )}
      {/* MODAL DE DIAGNÓSTICO CLÍNICO */}
{diagnosticApptId && (() => {
  const appt = appointments.find(a => a.id === diagnosticApptId);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs" onClick={() => setDiagnosticApptId(null)} />
      <div className="relative bg-white w-full max-w-lg rounded-xl border border-[#d9dadd] shadow-2xl overflow-hidden z-10 max-h-[90vh] flex flex-col">

        {/* Header */}
        <div className="p-5 border-b border-[#d9dadd] flex justify-between items-center bg-green-50">
          <div>
            <h3 className="text-sm font-extrabold text-gray-900 flex items-center gap-2">
              <Stethoscope className="h-4 w-4 text-green-600" />
              Registro de Diagnóstico Clínico
            </h3>
            <p className="text-[11px] text-gray-500 mt-0.5">
              Paciente: <span className="font-bold text-gray-700">{appt?.patientName}</span> — {appt?.date}
            </p>
          </div>
          <button onClick={() => setDiagnosticApptId(null)} className="p-1 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg cursor-pointer">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleDiagSubmit} className="p-5 space-y-4 overflow-y-auto flex-1">

          {diagError && (
            <div className="p-3 bg-red-50 text-red-700 text-xs rounded-lg border border-red-200 flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{diagError}</span>
            </div>
          )}
          {diagSuccess && (
            <div className="p-3 bg-green-50 text-green-800 text-xs rounded-lg border border-green-200 flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-green-600" />
              <span>{diagSuccess}</span>
            </div>
          )}

          {/* Signos vitales */}
          <div className="p-3 bg-slate-50 border border-[#d9dadd] rounded-lg space-y-2">
            <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wide">Signos Vitales (Opcional)</span>
            <div className="grid grid-cols-2 gap-2">
              {[
                { key: "vitals_bp", label: "Presión Arterial", placeholder: "Ej. 120/80 mmHg" },
                { key: "vitals_hr", label: "Frec. Cardíaca", placeholder: "Ej. 72 bpm" },
                { key: "vitals_temp", label: "Temperatura", placeholder: "Ej. 36.5 °C" },
                { key: "vitals_weight", label: "Peso", placeholder: "Ej. 70 kg" },
              ].map(({ key, label, placeholder }) => (
                <div key={key}>
                  <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">{label}</label>
                  <input
                    type="text"
                    placeholder={placeholder}
                    value={diagForm[key as keyof typeof diagForm]}
                    onChange={e => setDiagForm(f => ({ ...f, [key]: e.target.value }))}
                    className="w-full px-2.5 py-2 bg-white border border-[#d9dadd] rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-green-500"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Diagnóstico */}
          <div>
            <label className="block text-[11px] font-bold text-gray-700 uppercase tracking-wider mb-1">Diagnóstico</label>
            <textarea
              rows={2}
              placeholder="Ej. Faringitis aguda, Hipertensión arterial..."
              value={diagForm.diagnosis}
              onChange={e => setDiagForm(f => ({ ...f, diagnosis: e.target.value }))}
              className="w-full px-2.5 py-2 bg-white border border-[#d9dadd] rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-green-500"
            />
          </div>

          {/* Tratamiento */}
          <div>
            <label className="block text-[11px] font-bold text-gray-700 uppercase tracking-wider mb-1">Tratamiento</label>
            <textarea
              rows={2}
              placeholder="Ej. Amoxicilina 500mg cada 8h por 7 días..."
              value={diagForm.treatment}
              onChange={e => setDiagForm(f => ({ ...f, treatment: e.target.value }))}
              className="w-full px-2.5 py-2 bg-white border border-[#d9dadd] rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-green-500"
            />
          </div>

          {/* Notas */}
          <div>
            <label className="block text-[11px] font-bold text-gray-700 uppercase tracking-wider mb-1">Notas Adicionales <span className="text-gray-400 normal-case font-normal">(Opcional)</span></label>
            <textarea
              rows={2}
              placeholder="Observaciones, indicaciones de seguimiento..."
              value={diagForm.notes}
              onChange={e => setDiagForm(f => ({ ...f, notes: e.target.value }))}
              className="w-full px-2.5 py-2 bg-white border border-[#d9dadd] rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-green-500"
            />
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setDiagnosticApptId(null)}
              className="flex-1 py-2.5 px-4 border border-[#d9dadd] text-gray-600 rounded-lg text-xs font-bold transition-all hover:bg-gray-50 cursor-pointer"
            >
              Omitir por ahora
            </button>
            <button
              type="submit"
              disabled={isDiagSubmitting}
              className="flex-1 py-2.5 px-4 bg-green-600 hover:bg-green-700 text-white rounded-lg text-xs font-bold shadow-sm transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              {isDiagSubmitting ? (
                <><Loader2 className="h-4 w-4 animate-spin" /><span>Guardando...</span></>
              ) : (
                <><CheckCircle2 className="h-4 w-4" /><span>Guardar Registro Clínico</span></>
              )}
            </button>
          </div>

        </form>
      </div>
    </div>
  );
})()}
    </div>
  );
}
