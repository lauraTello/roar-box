"use client";

import { useState, useEffect } from "react";
import { supabase } from "../../lib/supabaseClient";
import Sidebar from "../components/Sidebar";
import { Search, Loader2, Users } from "lucide-react";

type Usuario = {
  id: string;
  nombre_completo: string;
  numero_documento: string;
  telefono: string | null;
  plan: string;
  fecha_inicio: string;
  fecha_vencimiento: string;
  estado: string;
  activo: boolean;
  es_generico: boolean;
};

function calcularEstado(fechaVencimiento: string): string {
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const vencimiento = new Date(fechaVencimiento + "T00:00:00");
  return vencimiento >= hoy ? "Activa" : "Vencida";
}

function formatearFechaCorta(fecha: string): string {
  const conHora = fecha.length === 10 ? `${fecha}T00:00:00` : fecha;
  return new Date(conHora).toLocaleDateString("es-CO", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function EstadoBadge({ estado }: { estado: string }) {
  const activa = estado === "Activa";
  return (
    <span
      className={`flex items-center gap-1.5 text-xs font-semibold ${
        activa ? "text-emerald-400" : "text-[#c43232]"
      }`}
    >
      <span
        className={`w-1.5 h-1.5 rounded-full ${
          activa ? "bg-emerald-400" : "bg-[#c43232]"
        }`}
      />
      {estado}
    </span>
  );
}

export default function PaginaUsuarios() {
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [cargando, setCargando] = useState(true);
  const [busqueda, setBusqueda] = useState("");

  useEffect(() => {
    cargarUsuarios();
  }, []);

  async function cargarUsuarios() {
    setCargando(true);
    const { data, error } = await supabase
      .from("usuarios")
      .select("*")
      .order("nombre_completo", { ascending: true });

    if (error) {
      console.error("Error cargando usuarios:", error.message);
    } else if (data) {
      setUsuarios(data as Usuario[]);
    }
    setCargando(false);
  }
  async function alternarActivo(usuario: Usuario) {
    const { error } = await supabase
      .from("usuarios")
      .update({ activo: !usuario.activo })
      .eq("id", usuario.id);

    if (error) {
      console.error("Error actualizando estado activo:", error.message);
      return;
    }

    await cargarUsuarios();
  }

  const usuariosFiltrados = usuarios.filter(
    (u) =>
      !u.es_generico &&
      u.nombre_completo.toLowerCase().includes(busqueda.toLowerCase())
  );

  return (
    <div className="flex min-h-screen bg-[#0B0B0B] text-white">
      <Sidebar />

      <main className="flex-1 p-8 overflow-y-auto">
        <div className="flex items-center gap-2 mb-2">
          <Users size={22} className="text-[#c43232]" />
          <h1 className="text-3xl font-black text-white">La Manada</h1>
        </div>
        <p className="text-gray-500 text-sm mb-8">
          Consulta completa de todos los usuarios registrados.
        </p>

        <div className="relative mb-6 max-w-md">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500"
          />
          <input
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar 'león'..."
            className="w-full bg-[#121212] border border-[#1F1F1F] rounded-lg pl-9 pr-3 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-[#c43232] transition"
          />
        </div>

        <div className="bg-[#121212] border border-[#1F1F1F] rounded-2xl overflow-hidden max-h-[600px] overflow-y-auto">
          {cargando && (
            <p className="flex items-center justify-center gap-2 text-sm text-gray-500 py-10">
              <Loader2 size={16} className="animate-spin" /> Cargando la manada...
            </p>
          )}

          {!cargando && usuariosFiltrados.length === 0 && (
            <p className="text-sm text-gray-600 py-10 text-center">
              No se encontraron usuarios.
            </p>
          )}

          {!cargando && usuariosFiltrados.length > 0 && (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#1F1F1F] text-left text-gray-500 text-xs uppercase tracking-wider">
                  <th className="px-5 py-3">Nombre</th>
                  <th className="px-5 py-3">Documento</th>
                  <th className="px-5 py-3">Teléfono</th>
                  <th className="px-5 py-3">Plan</th>
                  <th className="px-5 py-3">Inicio</th>
                  <th className="px-5 py-3">Vencimiento</th>
                  <th className="px-5 py-3">Estado</th>
                  <th className="px-5 py-3">Activo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F1F1F]">
                {usuariosFiltrados.map((u) => (
                  <tr key={u.id} className={`hover:bg-[#1a1a1a] transition ${!u.activo ? "opacity-40" : ""}`}>
                    <td className="px-5 py-3 font-semibold text-white">
                      {u.nombre_completo}
                    </td>
                    <td className="px-5 py-3 text-gray-400">
                      {u.numero_documento}
                    </td>
                    <td className="px-5 py-3 text-gray-400">
                      {u.telefono || "—"}
                    </td>
                    <td className="px-5 py-3 text-gray-400">{u.plan}</td>
                    <td className="px-5 py-3 text-gray-400">
                      {formatearFechaCorta(u.fecha_inicio)}
                    </td>
                    <td className="px-5 py-3 text-gray-400">
                      {formatearFechaCorta(u.fecha_vencimiento)}
                    </td>
                    <td className="px-5 py-3">
                      <EstadoBadge estado={calcularEstado(u.fecha_vencimiento)} />
                    </td>
                    <td className="px-5 py-3">
                      <button
                        onClick={() => alternarActivo(u)}
                        title={u.activo ? "Desactivar usuario" : "Activar usuario"}
                        className={`relative w-9 h-5 rounded-full transition ${
                          u.activo ? "bg-emerald-600" : "bg-[#1F1F1F]"
                        }`}
                      >
                        <span
                          className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform ${
                            u.activo ? "translate-x-4" : "translate-x-0.5"
                          }`}
                        />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </main>
    </div>
  );
}