"use client";

import { useState, useEffect } from "react";
import { supabase } from "../../lib/supabaseClient";
import Sidebar from "../components/Sidebar";
import { CalendarCheck, Loader2, Check, X, Search } from "lucide-react";

type Usuario = {
  id: string;
  nombre_completo: string;
};

export default function PaginaAsistencias() {
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [diasAsistidos, setDiasAsistidos] = useState<Map<string, Set<number>>>(new Map());
  const [cargando, setCargando] = useState(true);
  const [busqueda, setBusqueda] = useState("");

  const hoy = new Date();
  const anio = hoy.getFullYear();
  const mes = hoy.getMonth();
  const diaHoy = hoy.getDate();
  const diasEnElMes = new Date(anio, mes + 1, 0).getDate();
  const diasDelMes = Array.from({ length: diasEnElMes }, (_, i) => i + 1);

  // Cuenta cuántos días hábiles (sin domingos) han transcurrido este mes, incluyendo hoy
  function contarDiasHabilesTranscurridos(): number {
    let contador = 0;
    for (let dia = 1; dia <= diaHoy; dia++) {
      if (new Date(anio, mes, dia).getDay() !== 0) {
        contador++;
      }
    }
    return contador;
  }

  const diasHabilesTranscurridos = contarDiasHabilesTranscurridos();

  useEffect(() => {
    cargarDatos();
  }, []);

  async function cargarDatos() {
    setCargando(true);

    const { data: usuariosData, error: errorUsuarios } = await supabase
      .from("usuarios")
      .select("id, nombre_completo")
      .order("nombre_completo", { ascending: true });

    if (errorUsuarios) {
      console.error("Error cargando usuarios:", errorUsuarios.message);
      setCargando(false);
      return;
    }
    setUsuarios((usuariosData as Usuario[]) ?? []);

    const inicioMes = new Date(anio, mes, 1).toISOString();
    const inicioMesSiguiente = new Date(anio, mes + 1, 1).toISOString();

    const { data: asistenciasData, error: errorAsistencias } = await supabase
      .from("asistencias")
      .select("usuario_id, fecha_hora")
      .gte("fecha_hora", inicioMes)
      .lt("fecha_hora", inicioMesSiguiente);

    if (errorAsistencias) {
      console.error("Error cargando asistencias:", errorAsistencias.message);
      setCargando(false);
      return;
    }

    const mapa = new Map<string, Set<number>>();
    (asistenciasData as { usuario_id: string; fecha_hora: string }[]).forEach((a) => {
      const dia = new Date(a.fecha_hora).getDate();
      if (!mapa.has(a.usuario_id)) {
        mapa.set(a.usuario_id, new Set());
      }
      mapa.get(a.usuario_id)!.add(dia);
    });

    setDiasAsistidos(mapa);
    setCargando(false);
  }

  // Determina si un día del mes actual es domingo
  function esDomingo(dia: number): boolean {
    return new Date(anio, mes, dia).getDay() === 0;
  }

  const nombreMes = hoy.toLocaleDateString("es-CO", { month: "long", year: "numeric" });

  const usuariosFiltrados = usuarios.filter((u) =>
    u.nombre_completo.toLowerCase().includes(busqueda.toLowerCase())
  );

  return (
    <div className="flex min-h-screen bg-[#0B0B0B] text-white">
      <Sidebar />

      <main className="flex-1 p-8 overflow-y-auto">
        <div className="flex items-center gap-2 mb-1">
          <CalendarCheck size={22} className="text-[#c43232]" />
          <h1 className="text-3xl font-black text-white capitalize">
            Control de Asistencias — {nombreMes}
          </h1>
        </div>
        <p className="text-gray-500 text-sm mb-6">
          Verde = asistió. Rojo = no asistió. Gris = día futuro. Amarillo = domingo (el gym no abre).
        </p>

        <div className="relative mb-4 max-w-xs">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500"
          />
          <input
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar usuario..."
            className="w-full bg-[#121212] border border-[#1F1F1F] rounded-lg pl-9 pr-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-[#c43232] transition"
          />
        </div>

        {cargando && (
          <p className="flex items-center justify-center gap-2 text-sm text-gray-500 py-10">
            <Loader2 size={16} className="animate-spin" /> Cargando asistencias...
          </p>
        )}

        {!cargando && usuariosFiltrados.length === 0 && (
          <p className="text-sm text-gray-600 py-10 text-center">
            No se encontraron usuarios.
          </p>
        )}

        {!cargando && usuariosFiltrados.length > 0 && (
          <div className="bg-[#121212] border border-[#1F1F1F] rounded-2xl overflow-auto max-h-[600px]">
            <table className="text-sm border-collapse">
              <thead>
                <tr>
                  <th className="sticky left-0 bg-[#121212] px-4 py-3 text-left text-gray-500 text-xs uppercase tracking-wider border-b border-[#1F1F1F] z-10">
                    Usuario
                  </th>
                  <th className="px-3 py-3 text-center text-gray-500 text-xs uppercase tracking-wider border-b border-[#1F1F1F] whitespace-nowrap">
                    Total
                  </th>
                  {diasDelMes.map((dia) => (
                    <th
                      key={dia}
                      className={`px-2 py-3 text-center text-xs font-semibold border-b border-[#1F1F1F] ${
                        dia === diaHoy
                          ? "text-[#c43232]"
                          : esDomingo(dia)
                          ? "text-amber-500"
                          : "text-gray-500"
                      }`}
                    >
                      {dia}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F1F1F]">
                {usuariosFiltrados.map((u) => {
                  const diasDeEsteUsuario = diasAsistidos.get(u.id) ?? new Set();
                  const totalMes = diasDeEsteUsuario.size;

                  return (
                    <tr key={u.id}>
                      <td className="sticky left-0 bg-[#121212] px-4 py-2 font-semibold text-white whitespace-nowrap border-r border-[#1F1F1F]">
                        {u.nombre_completo}
                      </td>
                      <td className="px-3 py-2 text-center text-xs font-bold text-gray-400 border-r border-[#1F1F1F]">
                        {totalMes}/{diasHabilesTranscurridos}
                      </td>
                      {diasDelMes.map((dia) => {
                        const esFuturo = dia > diaHoy;
                        const domingo = esDomingo(dia);
                        const asistio = diasDeEsteUsuario.has(dia);

                        // Domingo: el gym no abre, así que siempre se marca como cerrado
                        if (domingo) {
                          return (
                            <td key={dia} className="px-2 py-2 text-center">
                              <span className="inline-block w-5 h-5 rounded bg-amber-500/20 border border-amber-500/40" />
                            </td>
                          );
                        }

                        if (esFuturo && !asistio) {
                          return (
                            <td key={dia} className="px-2 py-2 text-center">
                              <span className="inline-block w-5 h-5 rounded bg-[#1F1F1F]" />
                            </td>
                          );
                        }

                        return (
                          <td key={dia} className="px-2 py-2 text-center">
                            {asistio ? (
                              <span className="inline-flex items-center justify-center w-5 h-5 rounded bg-emerald-500/20 text-emerald-400">
                                <Check size={14} />
                              </span>
                            ) : (
                              <span className="inline-flex items-center justify-center w-5 h-5 rounded bg-[#c43232]/20 text-[#c43232]">
                                <X size={14} />
                              </span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}