import React, { useState } from "react";
import { UserSession } from "../types";
import { Heart, AlertCircle, Loader2 } from "lucide-react";

interface LoginScreenProps {
  onLoginSuccess: (session: UserSession) => void;
}

export default function LoginScreen({ onLoginSuccess }: LoginScreenProps) {
  const [loginDni, setLoginDni] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const handleLoginDirect = async (dni: string, pass: string) => {
    setIsLoggingIn(true);
    setLoginError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dni, password: pass }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Error de inicio de sesión.");
      }
      onLoginSuccess(data.session);
    } catch (err: any) {
      setLoginError(err.message);
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginDni || !loginPassword) {
      setLoginError("Por favor complete todos los campos.");
      return;
    }
    handleLoginDirect(loginDni, loginPassword);
  };

  return (
    <div
      id="login-screen-root"
      className="min-h-screen flex items-center justify-center p-4"
      style={{ background: "linear-gradient(135deg, #e8f1fb 0%, #f8f9fc 50%, #eef2f8 100%)" }}
    >
      <div className="w-full max-w-sm">

        {/* Brand */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center h-16 w-16 bg-[#005fb8] text-white rounded-2xl shadow-lg shadow-blue-200 mb-4">
            <Heart className="h-8 w-8 stroke-[2.5]" />
          </div>
          <h1 className="text-2xl font-black text-gray-900 tracking-tight">Clínica Vivanco</h1>
          <p className="text-[11px] text-[#5c6066] uppercase tracking-widest font-bold mt-1">
            Sistema de Gestión Clínica
          </p>
        </div>

        {/* Card */}
        <div className="bg-white rounded-2xl border border-[#e2e5eb] shadow-xl shadow-blue-100/50 p-8">

          <h2 className="text-base font-extrabold text-gray-800 mb-6 text-center">Ingreso al Sistema</h2>

          {loginError && (
            <div className="mb-5 p-3 bg-red-50 text-red-700 text-xs rounded-xl border border-red-200 flex items-start space-x-2">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{loginError}</span>
            </div>
          )}

          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div>
              <label className="block text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-1.5">
                Número de DNI
              </label>
              <input
                type="text"
                maxLength={8}
                placeholder="12345678"
                value={loginDni}
                onChange={(e) => setLoginDni(e.target.value.replace(/\D/g, ""))}
                className="w-full px-4 py-3 bg-[#f8f9fc] border border-[#d9dadd] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#005fb8] focus:bg-white font-mono transition-all"
                autoComplete="username"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-1.5">
                Contraseña
              </label>
              <input
                type="password"
                placeholder="••••••••"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                className="w-full px-4 py-3 bg-[#f8f9fc] border border-[#d9dadd] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#005fb8] focus:bg-white transition-all"
                autoComplete="current-password"
              />
            </div>

            <button
              type="submit"
              disabled={isLoggingIn}
              className="w-full mt-2 py-3.5 px-4 bg-[#005fb8] hover:bg-blue-700 active:scale-[0.98] disabled:opacity-60 text-white rounded-xl text-sm font-bold shadow-md shadow-blue-200/60 transition-all flex items-center justify-center space-x-2"
            >
              {isLoggingIn ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Verificando identidad...</span>
                </>
              ) : (
                <span>Iniciar Sesión</span>
              )}
            </button>
          </form>
        </div>

        <p className="text-center text-[10px] text-gray-400 mt-6 font-mono">
          © 2026 Clínica Vivanco · Todos los derechos reservados
        </p>
      </div>
    </div>
  );
}
