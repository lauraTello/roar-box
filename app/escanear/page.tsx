"use client";

import { useState, useEffect,useRef } from "react";
import { supabase } from "../../lib/supabaseClient";
import { Html5Qrcode } from "html5-qrcode";
import Sidebar from "../components/Sidebar";
import { ScanLine, CheckCircle2, XCircle, Users } from "lucide-react";

type Usuario = {
  id: string;
  nombre_completo: string;
  fecha_vencimiento: string;
  plan: string;
};

type AsistenciaHoy = {
  id: string;
  fecha_hora: string;
  usuarios: { nombre_completo: string } | null;
};

type ResumenSemanal = {
  usuarioId: string;
  nombre: string;
  visitas: number;
  limite: number;
};
// Planes con límite de visitas semanales (lunes a sábado)
const LIMITE_VISITAS_SEMANA: Record<string, number> = {
  "Plan f.": 3,
  "Plan f. 2": 2,
};

// Devuelve el rango lunes 00:00 → domingo 00:00 (exclusivo) de la semana de "fecha"
function obtenerRangoSemana(fecha: Date) {
  const dia = fecha.getDay(); // 0=domingo, 1=lunes, ... 6=sábado
  const diffALunes = dia === 0 ? -6 : 1 - dia;

  const lunes = new Date(fecha);
  lunes.setDate(fecha.getDate() + diffALunes);
  lunes.setHours(0, 0, 0, 0);

  const domingoSiguiente = new Date(lunes);
  domingoSiguiente.setDate(lunes.getDate() + 6);

  return {
    inicio: lunes.toISOString(),
    finExclusivo: domingoSiguiente.toISOString(),
  };
}
function calcularEstado(fechaVencimiento: string): string {
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const vencimiento = new Date(fechaVencimiento + "T00:00:00");
  return vencimiento >= hoy ? "Activa" : "Vencida";
}

function formatearHora(fecha: string): string {
  return new Date(fecha).toLocaleTimeString("es-CO", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function PaginaEscanear() {
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const procesandoRef = useRef(false);
  const ultimoEscaneadoRef = useRef<{ id: string; hora: number } | null>(null);
  const [resultadoEscaneo, setResultadoEscaneo] = useState<{
    tipo: "exito" | "error";
    mensaje: string;
  } | null>(null);
  const [asistenciasHoy, setAsistenciasHoy] = useState<AsistenciaHoy[]>([]);
  const [resumenSemanal, setResumenSemanal] = useState<ResumenSemanal[]>([]);

  useEffect(() => {
    cargarUsuarios();
    cargarAsistenciasHoy();
  }, []);

  useEffect(() => {
    if (usuarios.length > 0) {
      cargarResumenSemanal();
    }
  }, [usuarios]);

 async function cargarUsuarios() {
    const { data, error } = await supabase
      .from("usuarios")
      .select("id, nombre_completo, fecha_vencimiento, plan");
    if (error) console.error("Error cargando usuarios:", error.message);
    else if (data) setUsuarios(data as Usuario[]);
  }

  async function cargarAsistenciasHoy() {
    const hoy = new Date();
    const inicioDia = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()).toISOString();
    const finDia = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + 1).toISOString();

    const { data, error } = await supabase
      .from("asistencias")
      .select("id, fecha_hora, usuarios(nombre_completo)")
      .gte("fecha_hora", inicioDia)
      .lt("fecha_hora", finDia)
      .order("fecha_hora", { ascending: false });

    if (error) {
      console.error("Error cargando asistencias de hoy:", error.message);
    } else if (data) {
      setAsistenciasHoy(data as unknown as AsistenciaHoy[]);
    }
  }

  async function cargarResumenSemanal() {
    const usuariosConLimite = usuarios.filter(
      (u) => LIMITE_VISITAS_SEMANA[u.plan]
    );

    if (usuariosConLimite.length === 0) {
      setResumenSemanal([]);
      return;
    }

    const { inicio, finExclusivo } = obtenerRangoSemana(new Date());
    const ids = usuariosConLimite.map((u) => u.id);

    const { data, error } = await supabase
      .from("asistencias")
      .select("usuario_id")
      .in("usuario_id", ids)
      .gte("fecha_hora", inicio)
      .lt("fecha_hora", finExclusivo);

    if (error) {
      console.error("Error cargando resumen semanal:", error.message);
      return;
    }

    const conteos = new Map<string, number>();
    (data as { usuario_id: string }[]).forEach((a) => {
      conteos.set(a.usuario_id, (conteos.get(a.usuario_id) ?? 0) + 1);
    });

    const resumen = usuariosConLimite.map((u) => ({
      usuarioId: u.id,
      nombre: u.nombre_completo,
      visitas: conteos.get(u.id) ?? 0,
      limite: LIMITE_VISITAS_SEMANA[u.plan],
    }));

    resumen.sort((a, b) => b.visitas - a.visitas);
    setResumenSemanal(resumen);
  }



  async function manejarEscaneoExitoso(idEscaneado: string) {
    // Bloquea escaneos simultáneos mientras se procesa uno
    if (procesandoRef.current) return;

    // Ignora el mismo QR si se detectó hace menos de 3 segundos
    const ahora = Date.now();
    if (
      ultimoEscaneadoRef.current &&
      ultimoEscaneadoRef.current.id === idEscaneado &&
      ahora - ultimoEscaneadoRef.current.hora < 3000
    ) {
      return;
    }

    procesandoRef.current = true;
    ultimoEscaneadoRef.current = { id: idEscaneado, hora: ahora };

    const usuario = usuarios.find((u) => u.id === idEscaneado);

    if (!usuario) {
      setResultadoEscaneo({
        tipo: "error",
        mensaje: "QR no reconocido. Este usuario no existe en el sistema.",
      });
      procesandoRef.current = false;
      return;
    }

    const hoy = new Date();
    const inicioDia = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()).toISOString();
    const finDia = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + 1).toISOString();

    const { data: yaRegistrado } = await supabase
      .from("asistencias")
      .select("id")
      .eq("usuario_id", usuario.id)
      .gte("fecha_hora", inicioDia)
      .lt("fecha_hora", finDia)
      .limit(1);

    if (yaRegistrado && yaRegistrado.length > 0) {
      setResultadoEscaneo({
        tipo: "error",
        mensaje: `${usuario.nombre_completo} ya registró asistencia hoy.`,
      });
      procesandoRef.current = false;
      return;
    }

    if (calcularEstado(usuario.fecha_vencimiento) === "Vencida") {
      setResultadoEscaneo({
        tipo: "error",
        mensaje: `${usuario.nombre_completo} tiene la membresía vencida. Renueva antes de ingresar.`,
      });
      procesandoRef.current = false;
      return;
    }

    const { error } = await supabase.from("asistencias").insert({
      usuario_id: usuario.id,
    });

    if (error) {
      setResultadoEscaneo({
        tipo: "error",
        mensaje: "No se pudo registrar la asistencia. Intenta de nuevo.",
      });
      procesandoRef.current = false;
      return;
    }

    setResultadoEscaneo({
      tipo: "exito",
      mensaje: `¡Bienvenido/a, ${usuario.nombre_completo}! Asistencia registrada.`,
    });
    cargarAsistenciasHoy();
    cargarResumenSemanal();
    procesandoRef.current = false;
  }

  useEffect(() => {
    let escaner: Html5Qrcode | null = null;
    let cancelado = false;
    let corriendo = false;

    const iniciar = async () => {
      try {
        escaner = new Html5Qrcode("lector-qr");
        await escaner.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 220, height: 220 } },
          (textoDecodificado) => {
            if (cancelado) return;
            manejarEscaneoExitoso(textoDecodificado);
          },
          undefined
        );
        corriendo = true;

        if (cancelado) {
          await escaner.stop();
          await escaner.clear();
        }
      } catch (err) {
        console.error("No se pudo iniciar la cámara:", err);
        setResultadoEscaneo({
          tipo: "error",
          mensaje: "No se pudo acceder a la cámara. Revisa los permisos.",
        });
      }
    };

    if (usuarios.length > 0) {
      iniciar();
    }

    return () => {
      cancelado = true;
      if (escaner && corriendo) {
        escaner
          .stop()
          .then(() => escaner?.clear())
          .catch(() => {});
      }
    };
  }, [usuarios]);

  return (
    <div className="flex min-h-screen bg-[#0B0B0B] text-white">
      <Sidebar />

      <main className="flex-1 p-8 overflow-y-auto">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 max-w-4xl mx-auto">
          {/* ESCÁNER */}
          <div>
            <div className="flex items-center gap-2 mb-1 justify-center">
              <ScanLine size={22} className="text-[#c43232]" />
              <h1 className="text-2xl font-black text-white">Escanear Asistencia</h1>
            </div>
            <p className="text-gray-500 text-sm mb-6 text-center">
              Coloca el código QR frente a la cámara.
            </p>

            <div
              id="lector-qr"
              className="rounded-xl overflow-hidden bg-black"
              style={{ width: "100%", minHeight: 300 }}
            />

            {resultadoEscaneo && (
              <div
                className={`mt-4 flex items-start gap-2 rounded-lg px-3 py-2.5 text-sm ${
                  resultadoEscaneo.tipo === "exito"
                    ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30"
                    : "bg-[#c43232]/10 text-[#c43232] border border-[#c43232]/30"
                }`}
              >
                {resultadoEscaneo.tipo === "exito" ? (
                  <CheckCircle2 size={18} className="shrink-0 mt-0.5" />
                ) : (
                  <XCircle size={18} className="shrink-0 mt-0.5" />
                )}
                <span>{resultadoEscaneo.mensaje}</span>
              </div>
            )}
          </div>

          {/* LISTA DE ASISTENCIAS DE HOY */}
          <div>
            <div className="flex items-center gap-2 mb-4">
              <Users size={18} className="text-[#c43232]" />
              <h2 className="text-white font-bold text-sm uppercase tracking-wider">
                Asistencias de Hoy ({asistenciasHoy.length})
              </h2>
            </div>

            <div className="bg-[#121212] border border-[#1F1F1F] rounded-2xl p-4 max-h-[420px] overflow-y-auto">
              {asistenciasHoy.length === 0 && (
                <p className="text-sm text-gray-600 py-6 text-center">
                  Aún no hay asistencias registradas hoy.
                </p>
              )}

              <div className="flex flex-col divide-y divide-[#1F1F1F]">
                {asistenciasHoy.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between py-2.5"
                  >
                    <span className="text-sm font-semibold text-white">
                      {a.usuarios?.nombre_completo ?? "Usuario eliminado"}
                    </span>
                    <span className="text-xs text-gray-500">
                      {formatearHora(a.fecha_hora)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {resumenSemanal.length > 0 && (
              <>
                <div className="flex items-center gap-2 mb-4 mt-6">
                  <Users size={18} className="text-[#c43232]" />
                  <h2 className="text-white font-bold text-sm uppercase tracking-wider">
                    Visitas Semanales (Plan Frecuencia)
                  </h2>
                </div>

                <div className="bg-[#121212] border border-[#1F1F1F] rounded-2xl p-4 max-h-[300px] overflow-y-auto">
                  <div className="flex flex-col divide-y divide-[#1F1F1F]">
                    {resumenSemanal.map((r) => {
                      const completo = r.visitas >= r.limite;
                      return (
                        <div
                          key={r.usuarioId}
                          className="flex items-center justify-between py-2.5"
                        >
                          <span className="text-sm font-semibold text-white">
                            {r.nombre}
                          </span>
                          <span
                            className={`text-xs font-bold ${
                              completo ? "text-[#c43232]" : "text-emerald-400"
                            }`}
                          >
                            {r.visitas} de {r.limite}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}