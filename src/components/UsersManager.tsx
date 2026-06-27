import React, { useState, useMemo } from "react";
import { UserSession, Branch } from "../types";
import {
  Users, UserPlus, Search, Edit2, Trash2, X, Loader2,
  CheckCircle2, AlertCircle, Shield, Stethoscope, User as UserIcon, Save, BadgeCheck,
} from "lucide-react";

interface ReniecData {
  firstName: string;
  firstLastName: string;
  secondLastName: string;
  fullName: string;
}

interface UsersManagerProps {
  users: UserSession[];
  branches: Branch[];
  onRefreshData: () => void;
}

const ROLE_LABEL: Record<string, string> = { admin: "Admin", doctor: "Médico", patient: "Paciente" };
const ROLE_COLOR: Record<string, string> = {
  admin: "bg-purple-100 text-purple-800",
  doctor: "bg-blue-100 text-[#005fb8]",
  patient: "bg-green-100 text-green-800",
};
const SPECIALITIES = ["Cardiología", "Pediatría", "Traumatología", "Medicina General", "Neurología", "Dermatología"];
const BRANCH_LABELS: Record<string, string> = { b1: "San Isidro", b2: "Miraflores", b3: "Surco" };

function avatarInitials(name: string) {
  return name.split(" ").slice(0, 2).map(n => n[0]).join("").toUpperCase();
}

export default function UsersManager({ users, branches, onRefreshData }: UsersManagerProps) {
  // ─── Filters ───────────────────────────────────────────────────────────────
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | "admin" | "doctor" | "patient">("all");

  // ─── Create form ───────────────────────────────────────────────────────────
  const [showCreate, setShowCreate] = useState(false);
  const [regDni, setRegDni] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regName, setRegName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regRole, setRegRole] = useState<"patient" | "doctor">("patient");
  const [regSpeciality, setRegSpeciality] = useState("Medicina General");
  const [regBranchId, setRegBranchId] = useState("b1");
  const [isSearchingDni, setIsSearchingDni] = useState(false);
  const [dniMsg, setDniMsg] = useState("");
  const [reniecData, setReniecData] = useState<ReniecData | null>(null);
  const [createError, setCreateError] = useState("");
  const [createSuccess, setCreateSuccess] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  // ─── Edit modal ────────────────────────────────────────────────────────────
  const [editingUser, setEditingUser] = useState<UserSession | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editRole, setEditRole] = useState<"admin" | "doctor" | "patient">("patient");
  const [editSpeciality, setEditSpeciality] = useState("");
  const [editBranchId, setEditBranchId] = useState("");
  const [editPassword, setEditPassword] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [editError, setEditError] = useState("");

  // ─── Delete ────────────────────────────────────────────────────────────────
  const [confirmDeleteDni, setConfirmDeleteDni] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // ─── Derived ───────────────────────────────────────────────────────────────
  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return users.filter(u => {
      const matchRole = roleFilter === "all" || u.role === roleFilter;
      const matchSearch = !q || u.name.toLowerCase().includes(q) || u.dni.includes(q) || u.email?.toLowerCase().includes(q);
      return matchRole && matchSearch;
    });
  }, [users, search, roleFilter]);

  const counts = useMemo(() => ({
    all: users.length,
    admin: users.filter(u => u.role === "admin").length,
    doctor: users.filter(u => u.role === "doctor").length,
    patient: users.filter(u => u.role === "patient").length,
  }), [users]);

  // ─── Handlers: Create ──────────────────────────────────────────────────────
  const handleDniLookup = async () => {
    if (regDni.length !== 8) { setCreateError("El DNI debe tener 8 dígitos."); return; }
    setIsSearchingDni(true); setCreateError(""); setDniMsg(""); setReniecData(null);
    try {
      const res = await fetch(`/api/dni/lookup/${regDni}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setRegName(data.name);
      setRegEmail(data.email);
      setRegPhone(data.phone);
      if (data.source === "reniec_api" && data.firstName) {
        setReniecData({ firstName: data.firstName, firstLastName: data.firstLastName, secondLastName: data.secondLastName, fullName: data.fullName });
        setDniMsg("reniec");
      } else if (data.source === "cached") {
        setDniMsg("cached");
      } else {
        setDniMsg("generated");
      }
    } catch (err: any) {
      setCreateError(err.message);
    } finally {
      setIsSearchingDni(false);
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regDni || !regPassword || !regName || !regEmail || !regPhone) {
      setCreateError("Complete todos los campos, incluyendo la búsqueda del DNI.");
      return;
    }
    setIsCreating(true); setCreateError(""); setCreateSuccess("");
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dni: regDni, password: regPassword, name: regName, email: regEmail, phone: regPhone, role: regRole, speciality: regRole === "doctor" ? regSpeciality : undefined, branchId: regRole === "doctor" ? regBranchId : undefined }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setCreateSuccess(`¡${regName} registrado como ${ROLE_LABEL[regRole]} (DNI: ${regDni})!`);
      setRegDni(""); setRegPassword(""); setRegName(""); setRegEmail(""); setRegPhone(""); setDniMsg(""); setReniecData(null);
      onRefreshData();
    } catch (err: any) {
      setCreateError(err.message);
    } finally {
      setIsCreating(false);
    }
  };

  // ─── Handlers: Edit ────────────────────────────────────────────────────────
  const openEdit = (u: UserSession) => {
    setEditingUser(u);
    setEditName(u.name); setEditEmail(u.email || ""); setEditPhone(u.phone || "");
    setEditRole(u.role); setEditSpeciality(u.speciality || ""); setEditBranchId(u.branchId || "b1");
    setEditPassword(""); setEditError("");
  };

  const handleEditSave = async () => {
    if (!editingUser) return;
    setIsSaving(true); setEditError("");
    try {
      const res = await fetch("/api/users/update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dni: editingUser.dni, name: editName, email: editEmail, phone: editPhone, role: editRole, speciality: editRole === "doctor" ? editSpeciality : null, branchId: editRole === "doctor" ? editBranchId : null, ...(editPassword ? { password: editPassword } : {}) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setEditingUser(null);
      onRefreshData();
    } catch (err: any) {
      setEditError(err.message);
    } finally {
      setIsSaving(false);
    }
  };

  // ─── Handlers: Delete ──────────────────────────────────────────────────────
  const handleDelete = async (dni: string) => {
    setIsDeleting(true);
    try {
      await fetch("/api/users/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dni }),
      });
      setConfirmDeleteDni(null);
      onRefreshData();
    } catch (err) {
      console.error(err);
    } finally {
      setIsDeleting(false);
    }
  };

  // ─── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-5">

      {/* ── Header ── */}
      <div className="bg-white rounded-xl border border-[#d9dadd] shadow-sm p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center space-x-3">
          <div className="bg-blue-50 text-[#005fb8] p-2.5 rounded-xl">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-gray-900">Gestión de Usuarios</h2>
            <p className="text-xs text-[#5c6066] mt-0.5">{users.length} usuarios registrados en Supabase</p>
          </div>
        </div>
        <button
          onClick={() => { setShowCreate(!showCreate); setCreateError(""); setCreateSuccess(""); }}
          className="flex items-center space-x-2 px-4 py-2.5 bg-[#005fb8] hover:bg-blue-700 text-white text-xs font-bold rounded-lg shadow-md transition-all shrink-0"
        >
          {showCreate ? <X className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
          <span>{showCreate ? "Cancelar" : "Nuevo Usuario"}</span>
        </button>
      </div>

      {/* ── Create Form (slide-in panel) ── */}
      {showCreate && (
        <div className="bg-white rounded-xl border border-[#005fb8] border-2 shadow-lg p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-[#d9dadd] pb-4">
            <div className="flex items-center space-x-2.5">
              <UserPlus className="h-5 w-5 text-[#005fb8]" />
              <h3 className="text-sm font-extrabold text-gray-900">Registrar Nuevo Usuario</h3>
            </div>
            <button onClick={() => setShowCreate(false)} className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg">
              <X className="h-4 w-4" />
            </button>
          </div>

          {createError && (
            <div className="p-3 bg-red-50 text-red-700 text-xs rounded-lg border border-red-200 flex items-start space-x-2">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" /><span>{createError}</span>
            </div>
          )}
          {createSuccess && (
            <div className="p-3 bg-green-50 text-green-800 text-xs rounded-lg border border-green-200 flex items-start space-x-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-green-600" /><span>{createSuccess}</span>
            </div>
          )}
          {dniMsg === "reniec" && reniecData && (
            <div className="p-3.5 bg-green-50 border border-green-300 rounded-xl space-y-2">
              <div className="flex items-center space-x-2">
                <BadgeCheck className="h-4 w-4 text-green-600 shrink-0" />
                <span className="text-xs font-extrabold text-green-800 uppercase tracking-wide">Identidad verificada — RENIEC Perú</span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-[10px]">
                <div className="bg-white border border-green-200 rounded-lg p-2">
                  <p className="text-gray-400 font-bold uppercase tracking-wider mb-0.5">Nombres</p>
                  <p className="font-extrabold text-gray-800">{reniecData.firstName}</p>
                </div>
                <div className="bg-white border border-green-200 rounded-lg p-2">
                  <p className="text-gray-400 font-bold uppercase tracking-wider mb-0.5">Primer Apellido</p>
                  <p className="font-extrabold text-gray-800">{reniecData.firstLastName}</p>
                </div>
                <div className="bg-white border border-green-200 rounded-lg p-2">
                  <p className="text-gray-400 font-bold uppercase tracking-wider mb-0.5">Segundo Apellido</p>
                  <p className="font-extrabold text-gray-800">{reniecData.secondLastName}</p>
                </div>
              </div>
            </div>
          )}
          {dniMsg === "cached" && (
            <div className="p-3 bg-[#e1f0ff] text-blue-900 text-xs rounded-lg border border-blue-200 flex items-start space-x-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-[#005fb8]" /><span>Usuario del sistema — datos cargados.</span>
            </div>
          )}
          {dniMsg === "generated" && (
            <div className="p-3 bg-amber-50 text-amber-800 text-xs rounded-lg border border-amber-200 flex items-start space-x-2">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-amber-500" /><span>DNI no encontrado en RENIEC. Se generó una identidad provisional — completa los datos manualmente.</span>
            </div>
          )}

          <form onSubmit={handleCreateSubmit} className="space-y-4">
            {/* DNI Row */}
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">DNI (Perú)</label>
              <div className="flex space-x-2">
                <input
                  type="text" maxLength={8} placeholder="8 dígitos"
                  value={regDni} onChange={e => setRegDni(e.target.value.replace(/\D/g, ""))}
                  className="flex-1 px-3.5 py-2.5 bg-white border border-[#d9dadd] rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#005fb8]"
                />
                <button type="button" onClick={handleDniLookup} disabled={isSearchingDni || regDni.length !== 8}
                  className="px-4 py-2.5 bg-[#005fb8] hover:bg-blue-700 text-white text-xs font-bold rounded-lg flex items-center space-x-1.5 disabled:opacity-50 shrink-0">
                  {isSearchingDni ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
                  <span>Buscar</span>
                </button>
              </div>
            </div>

            {/* Auto-filled fields */}
            <div>
              <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                Nombre Completo
                {dniMsg === "reniec" && <span className="ml-2 text-green-600 normal-case font-bold">✓ Verificado con RENIEC</span>}
              </label>
              <input readOnly value={regName} placeholder="Se autocompleta desde RENIEC"
                className="w-full px-3.5 py-2.5 bg-[#f2f3f6] border border-[#d9dadd] rounded-lg text-sm text-gray-700 cursor-not-allowed focus:outline-none" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">Email</label>
                <input
                  type="email" value={regEmail} onChange={e => setRegEmail(e.target.value)}
                  placeholder="correo@ejemplo.com"
                  className="w-full px-3.5 py-2.5 bg-white border border-[#d9dadd] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#005fb8]" />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">Teléfono</label>
                <input
                  type="text" value={regPhone} onChange={e => setRegPhone(e.target.value)}
                  placeholder="+51 9XXXXXXXX"
                  className="w-full px-3.5 py-2.5 bg-white border border-[#d9dadd] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#005fb8]" />
              </div>
            </div>

            {/* Role & Doctor fields */}
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">Tipo de Cuenta</label>
              <div className="flex space-x-3">
                {(["patient", "doctor"] as const).map(r => (
                  <label key={r} className="flex-1 flex items-center space-x-2 p-3 border border-[#d9dadd] rounded-lg bg-[#f8f9fc] hover:bg-[#f2f3f6] cursor-pointer">
                    <input type="radio" name="regRole" checked={regRole === r} onChange={() => setRegRole(r)} className="text-[#005fb8]" />
                    <span className="text-xs font-bold text-gray-800">{r === "patient" ? "Paciente" : "Médico"}</span>
                  </label>
                ))}
              </div>
            </div>
            {regRole === "doctor" && (
              <div className="grid grid-cols-2 gap-4 p-4 bg-[#e1f0ff] border border-blue-200 rounded-xl">
                <div>
                  <label className="block text-xs font-bold text-[#005fb8] uppercase tracking-wider mb-1.5">Especialidad</label>
                  <select value={regSpeciality} onChange={e => setRegSpeciality(e.target.value)}
                    className="w-full px-3 py-2.5 bg-white border border-[#d9dadd] rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-[#005fb8]">
                    {SPECIALITIES.map(s => <option key={s}>{s}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#005fb8] uppercase tracking-wider mb-1.5">Sede</label>
                  <select value={regBranchId} onChange={e => setRegBranchId(e.target.value)}
                    className="w-full px-3 py-2.5 bg-white border border-[#d9dadd] rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-[#005fb8]">
                    {branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                  </select>
                </div>
              </div>
            )}
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">Contraseña</label>
              <input type="password" placeholder="Mínimo 4 caracteres" value={regPassword} onChange={e => setRegPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-white border border-[#d9dadd] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#005fb8]" />
            </div>
            <button type="submit" disabled={isCreating || !regName}
              className="w-full py-3 bg-[#005fb8] hover:bg-blue-700 text-white rounded-lg text-sm font-semibold shadow-md transition-all flex items-center justify-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed">
              {isCreating ? <><Loader2 className="h-4 w-4 animate-spin" /><span>Registrando...</span></> : <><UserPlus className="h-4 w-4" /><span>Registrar Usuario</span></>}
            </button>
          </form>
        </div>
      )}

      {/* ── Filter bar ── */}
      <div className="bg-white rounded-xl border border-[#d9dadd] shadow-sm p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            type="text" placeholder="Buscar por nombre, DNI o email..."
            value={search} onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-3.5 py-2.5 bg-[#f8f9fc] border border-[#d9dadd] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#005fb8] focus:bg-white"
          />
        </div>
        <div className="flex space-x-1.5 shrink-0">
          {(["all", "admin", "doctor", "patient"] as const).map(r => (
            <button key={r} onClick={() => setRoleFilter(r)}
              className={`px-3 py-2 rounded-lg text-xs font-bold transition-all ${roleFilter === r ? "bg-[#005fb8] text-white shadow-sm" : "bg-[#f8f9fc] text-[#5c6066] border border-[#d9dadd] hover:bg-[#f2f3f6]"}`}>
              {r === "all" ? `Todos (${counts.all})` : r === "admin" ? `Admin (${counts.admin})` : r === "doctor" ? `Médicos (${counts.doctor})` : `Pacientes (${counts.patient})`}
            </button>
          ))}
        </div>
      </div>

      {/* ── Table ── */}
      <div className="bg-white rounded-xl border border-[#d9dadd] shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#f8f9fc] border-b border-[#d9dadd]">
                <th className="px-4 py-3 text-[10px] font-black uppercase tracking-wider text-[#5c6066]">Usuario</th>
                <th className="px-4 py-3 text-[10px] font-black uppercase tracking-wider text-[#5c6066]">DNI</th>
                <th className="px-4 py-3 text-[10px] font-black uppercase tracking-wider text-[#5c6066]">Rol</th>
                <th className="px-4 py-3 text-[10px] font-black uppercase tracking-wider text-[#5c6066]">Especialidad / Sede</th>
                <th className="px-4 py-3 text-[10px] font-black uppercase tracking-wider text-[#5c6066]">Contacto</th>
                <th className="px-4 py-3 text-[10px] font-black uppercase tracking-wider text-[#5c6066] text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f2f3f6]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-gray-400">
                    {search ? "No se encontraron usuarios con ese criterio." : "No hay usuarios registrados."}
                  </td>
                </tr>
              ) : (
                filtered.map(u => (
                  <tr key={u.dni} className={`hover:bg-[#f8f9fc] transition-colors ${confirmDeleteDni === u.dni ? "bg-red-50" : ""}`}>
                    {/* Usuario */}
                    <td className="px-4 py-3.5">
                      <div className="flex items-center space-x-3">
                        <div className={`h-8 w-8 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 ${u.role === "admin" ? "bg-purple-100 text-purple-800" : u.role === "doctor" ? "bg-blue-100 text-[#005fb8]" : "bg-green-100 text-green-800"}`}>
                          {avatarInitials(u.name)}
                        </div>
                        <div>
                          <p className="text-xs font-bold text-gray-900">{u.name}</p>
                          <p className="text-[10px] text-gray-400">{u.email}</p>
                        </div>
                      </div>
                    </td>
                    {/* DNI */}
                    <td className="px-4 py-3.5 font-mono text-xs text-gray-600">{u.dni}</td>
                    {/* Rol */}
                    <td className="px-4 py-3.5">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${ROLE_COLOR[u.role]}`}>
                        {ROLE_LABEL[u.role]}
                      </span>
                    </td>
                    {/* Especialidad / Sede */}
                    <td className="px-4 py-3.5 text-xs text-gray-600">
                      {u.role === "doctor" ? (
                        <div>
                          <p className="font-semibold text-gray-800">{u.speciality || "—"}</p>
                          <p className="text-[10px] text-gray-400">{u.branchId ? (BRANCH_LABELS[u.branchId] || u.branchId) : "—"}</p>
                        </div>
                      ) : (
                        <span className="text-gray-400">—</span>
                      )}
                    </td>
                    {/* Contacto */}
                    <td className="px-4 py-3.5 text-[11px] text-gray-500">{u.phone || "—"}</td>
                    {/* Acciones */}
                    <td className="px-4 py-3.5">
                      {confirmDeleteDni === u.dni ? (
                        <div className="flex items-center justify-end space-x-2">
                          <span className="text-[10px] font-semibold text-red-700">¿Eliminar?</span>
                          <button onClick={() => handleDelete(u.dni)} disabled={isDeleting}
                            className="px-2.5 py-1.5 bg-red-600 hover:bg-red-700 text-white text-[10px] font-bold rounded-lg flex items-center space-x-1 disabled:opacity-50">
                            {isDeleting ? <Loader2 className="h-3 w-3 animate-spin" /> : <Trash2 className="h-3 w-3" />}
                            <span>Confirmar</span>
                          </button>
                          <button onClick={() => setConfirmDeleteDni(null)}
                            className="px-2.5 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-[10px] font-bold rounded-lg">
                            Cancelar
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-end space-x-1.5">
                          <button onClick={() => openEdit(u)} title="Editar"
                            className="p-1.5 text-[#005fb8] hover:bg-[#e1f0ff] rounded-lg transition-colors">
                            <Edit2 className="h-4 w-4" />
                          </button>
                          <button onClick={() => setConfirmDeleteDni(u.dni)} title="Eliminar"
                            className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg transition-colors">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Table footer */}
        {filtered.length > 0 && (
          <div className="px-4 py-3 border-t border-[#d9dadd] bg-[#f8f9fc] text-[10px] text-[#5c6066] font-semibold">
            Mostrando {filtered.length} de {users.length} usuarios
          </div>
        )}
      </div>

      {/* ── Edit Modal ── */}
      {editingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-[#d9dadd] w-full max-w-lg max-h-[90vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="p-6 border-b border-[#d9dadd] flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className={`h-10 w-10 rounded-xl text-sm font-bold flex items-center justify-center ${ROLE_COLOR[editingUser.role]}`}>
                  {avatarInitials(editingUser.name)}
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-gray-900">Editar Usuario</h3>
                  <p className="text-[10px] text-[#5c6066] font-mono mt-0.5">DNI: {editingUser.dni}</p>
                </div>
              </div>
              <button onClick={() => setEditingUser(null)} className="p-2 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-xl">
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-4">
              {editError && (
                <div className="p-3 bg-red-50 text-red-700 text-xs rounded-lg border border-red-200 flex items-start space-x-2">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" /><span>{editError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">Nombre Completo</label>
                <input type="text" value={editName} onChange={e => setEditName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white border border-[#d9dadd] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#005fb8]" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">Email</label>
                  <input type="email" value={editEmail} onChange={e => setEditEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-white border border-[#d9dadd] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#005fb8]" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">Teléfono</label>
                  <input type="text" value={editPhone} onChange={e => setEditPhone(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-white border border-[#d9dadd] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#005fb8]" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">Rol</label>
                <div className="flex space-x-2">
                  {(["admin", "doctor", "patient"] as const).map(r => (
                    <label key={r} className="flex-1 flex items-center space-x-2 p-2.5 border border-[#d9dadd] rounded-lg bg-[#f8f9fc] hover:bg-[#f2f3f6] cursor-pointer">
                      <input type="radio" name="editRole" checked={editRole === r} onChange={() => setEditRole(r)} className="text-[#005fb8]" />
                      <span className="text-[11px] font-bold text-gray-800">{ROLE_LABEL[r]}</span>
                    </label>
                  ))}
                </div>
              </div>

              {editRole === "doctor" && (
                <div className="grid grid-cols-2 gap-4 p-4 bg-[#e1f0ff] border border-blue-200 rounded-xl">
                  <div>
                    <label className="block text-xs font-bold text-[#005fb8] uppercase tracking-wider mb-1.5">Especialidad</label>
                    <select value={editSpeciality} onChange={e => setEditSpeciality(e.target.value)}
                      className="w-full px-3 py-2.5 bg-white border border-[#d9dadd] rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-[#005fb8]">
                      {SPECIALITIES.map(s => <option key={s}>{s}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#005fb8] uppercase tracking-wider mb-1.5">Sede</label>
                    <select value={editBranchId} onChange={e => setEditBranchId(e.target.value)}
                      className="w-full px-3 py-2.5 bg-white border border-[#d9dadd] rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-[#005fb8]">
                      {branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                    </select>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                  Nueva Contraseña <span className="text-gray-400 normal-case font-normal">(dejar vacío para no cambiar)</span>
                </label>
                <input type="password" placeholder="Opcional" value={editPassword} onChange={e => setEditPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white border border-[#d9dadd] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#005fb8]" />
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-6 border-t border-[#d9dadd] bg-[#f8f9fc] rounded-b-2xl flex justify-end space-x-3">
              <button onClick={() => setEditingUser(null)}
                className="px-4 py-2.5 border border-[#d9dadd] text-gray-700 text-xs font-bold rounded-lg hover:bg-white transition-all">
                Cancelar
              </button>
              <button onClick={handleEditSave} disabled={isSaving}
                className="px-5 py-2.5 bg-[#005fb8] hover:bg-blue-700 text-white text-xs font-bold rounded-lg shadow-md flex items-center space-x-2 disabled:opacity-50 transition-all">
                {isSaving ? <><Loader2 className="h-4 w-4 animate-spin" /><span>Guardando...</span></> : <><Save className="h-4 w-4" /><span>Guardar Cambios</span></>}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
