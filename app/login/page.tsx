"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabaseClient";
import { Loader2,Eye, EyeOff } from "lucide-react";
import LeonMascota from "./../components/LeonMascota";

export default function PaginaLogin() {
  const router = useRouter();
const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [contrasenaEnfocada, setContrasenaEnfocada] = useState(false);
  const [mostrarContrasena, setMostrarContrasena] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function manejarLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setCargando(true);

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      setError("Correo o contraseña incorrectos.");
      setCargando(false);
      return;
    }

    // Después de iniciar sesión, redirige según el rol del usuario
    const { data: sesion } = await supabase.auth.getSession();
    const { data: perfil } = await supabase
      .from("perfiles")
      .select("rol")
      .eq("id", sesion.session?.user.id)
      .single();

    if (perfil?.rol === "entrenador") {
      router.push("/escanear");
    } else {
      router.push("/");
    }
    router.refresh();
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0B0B0B] text-white p-4">
      <div className="w-full max-w-sm bg-[#121212] border border-[#1F1F1F] rounded-2xl p-8">
        <div className="text-center mb-4">
          <LeonMascota tapado={contrasenaEnfocada} />
          <h1 className="text-2xl font-black text-[#c43232] uppercase tracking-wider mt-2">
            Roar Box
          </h1>
          <p className="text-gray-500 text-sm mt-1">Login</p>
        </div>

        <form onSubmit={manejarLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-400 mb-1.5">
              Correo
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tu@correo.com"
              className="w-full bg-[#0B0B0B] border border-[#1F1F1F] rounded-lg px-3 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-[#c43232] transition"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-400 mb-1.5">
              Contraseña
            </label>
            <div className="relative">
              <input
                type={mostrarContrasena ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onFocus={() => setContrasenaEnfocada(true)}
                onBlur={() => setContrasenaEnfocada(false)}
                placeholder="••••••••"
                className="w-full bg-[#0B0B0B] border border-[#1F1F1F] rounded-lg px-3 py-2.5 pr-10 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-[#c43232] transition"
              />
              <button
                type="button"
                onClick={() => setMostrarContrasena((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white transition"
              >
                {mostrarContrasena ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          {error && (
            <p className="text-sm text-[#c43232] bg-[#c43232]/10 border border-[#c43232]/30 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={cargando}
            className="w-full flex items-center justify-center gap-2 bg-[#c43232] hover:bg-[#c41840] disabled:opacity-60 text-white font-bold py-2.5 rounded-xl transition"
          >
            {cargando && <Loader2 size={16} className="animate-spin" />}
            {cargando ? "Ingresando..." : "Ingresar"}
          </button>
        </form>
      </div>
    </div>
  );
}

///correo roar : adminRoar@roar.com contraseña: Roar2026. entrenadorRoar@roar.com contra:entrenador01