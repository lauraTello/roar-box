"use client";

import { useState, useEffect, useRef } from "react";
import { supabase } from "../../lib/supabaseClient";
import Sidebar from "../components/Sidebar";
import { ScanLine, CheckCircle2, XCircle } from "lucide-react";

type Usuario = {
  id: string;
  nombre_completo: string;
  numero_documento: string;
  fecha_vencimiento: string;
  plan: string;
};

function calcularEstado(fechaVencimiento: string): string {
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const vencimiento = new Date(fechaVencimiento + "T00:00:00");
  return vencimiento >= hoy ? "Activa" : "Vencida";
}

const LIMITE_VISITAS_SEMANA: Record<string, number> = {
  "Plan f.": 3,
  "Plan f. 2": 2,
};

function obtenerRangoSemana(fecha: Date) {
  const dia = fecha.getDay();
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

function diasRestantes(fechaVencimiento: string): number {
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const vencimiento = new Date(fechaVencimiento + "T00:00:00");
  return Math.round(
    (vencimiento.getTime() - hoy.getTime()) / (1000 * 60 * 60 * 24),
  );
}

function formatearFechaCorta(fecha: string): string {
  const conHora = fecha.length === 10 ? `${fecha}T00:00:00` : fecha;
  return new Date(conHora).toLocaleDateString("es-CO", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export default function PaginaEscanear() {
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [cedula, setCedula] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const procesandoRef = useRef(false);

  const [resultadoEscaneo, setResultadoEscaneo] = useState<{
    tipo: "exito" | "error";
    nombre?: string;
    mensaje: string;
    fechaVencimiento?: string;
    dias?: number;
    visitasSemana?: { usadas: number; limite: number };
  } | null>(null);

  useEffect(() => {
    cargarUsuarios();
    inputRef.current?.focus();
  }, []);

  async function cargarUsuarios() {
    const { data, error } = await supabase
      .from("usuarios")
      .select("id, nombre_completo, numero_documento, fecha_vencimiento, plan");
    if (error) console.error("Error cargando usuarios:", error.message);
    else if (data) setUsuarios(data as Usuario[]);
  }

  async function registrarAsistenciaPorCedula(e: React.FormEvent) {
    e.preventDefault();
    if (procesandoRef.current) return;

    const documentoIngresado = cedula.trim();
    if (!documentoIngresado) return;

    procesandoRef.current = true;

    const usuario = usuarios.find(
      (u) => u.numero_documento === documentoIngresado,
    );

    if (!usuario) {
      setResultadoEscaneo({
        tipo: "error",
        mensaje: "No se encontró ningún usuario con esa cédula.",
      });
      procesandoRef.current = false;
      setCedula("");
      inputRef.current?.focus();
      return;
    }

    const hoy = new Date();
    const inicioDia = new Date(
      hoy.getFullYear(),
      hoy.getMonth(),
      hoy.getDate(),
    ).toISOString();
    const finDia = new Date(
      hoy.getFullYear(),
      hoy.getMonth(),
      hoy.getDate() + 1,
    ).toISOString();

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
      setCedula("");
      inputRef.current?.focus();
      return;
    }

    if (calcularEstado(usuario.fecha_vencimiento) === "Vencida") {
      setResultadoEscaneo({
        tipo: "error",
        mensaje: `${usuario.nombre_completo} tiene la membresía vencida. Renueva antes de ingresar.`,
      });
      procesandoRef.current = false;
      setCedula("");
      inputRef.current?.focus();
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
      setCedula("");
      inputRef.current?.focus();
      return;
    }

    const limiteSemanal = LIMITE_VISITAS_SEMANA[usuario.plan];
    let visitasSemana: { usadas: number; limite: number } | undefined;

    if (limiteSemanal) {
      const { inicio, finExclusivo } = obtenerRangoSemana(new Date());
      const { count } = await supabase
        .from("asistencias")
        .select("*", { count: "exact", head: true })
        .eq("usuario_id", usuario.id)
        .gte("fecha_hora", inicio)
        .lt("fecha_hora", finExclusivo);

      visitasSemana = { usadas: count ?? 0, limite: limiteSemanal };
    }

    const mensajesMotivadores = [
      "¡Asistencia registrada! A rugir en tu entreno",
      "¡Asistencia registrada! El miedo huye cuando ruge el león",
      "¡Asistencia registrada! Hoy se entrena como manada",
      "¡Asistencia registrada! Dale con toda, eres un@ guerrer@ de la manada",
      "¡Asistencia registrada! Hoy es un gran día para rugir y entrenar",
      "¡Asistencia registrada! Hagas lo que hagas, hazlo intensamente",
      "!¡Asistencia registrada! Las excusas no queman calorías ni construyen campeones.",
    ];
    const mensajeAleatorio =
      mensajesMotivadores[
        Math.floor(Math.random() * mensajesMotivadores.length)
      ];

    setResultadoEscaneo({
      tipo: "exito",
      nombre: usuario.nombre_completo,
      mensaje: mensajeAleatorio,
      fechaVencimiento: usuario.fecha_vencimiento,
      dias: diasRestantes(usuario.fecha_vencimiento),
      visitasSemana,
    });
    procesandoRef.current = false;
    setCedula("");
    inputRef.current?.focus();
  }

  return (
    <div className="flex min-h-screen bg-[#0B0B0B] text-white">
      <Sidebar />

      <main className="flex-1 p-8 flex items-center justify-center">
        <div className="w-full max-w-xl">
          <div className="flex items-center gap-3 mb-2 justify-center">
            <ScanLine size={36} className="text-[#c43232]" />
            <h1 className="text-4xl font-black text-white">
              Registrar Asistencia
            </h1>
          </div>
          <p className="text-gray-400 text-lg mb-10 text-center">
            Ingresa tu número de cédula y presiona Enter.
          </p>

          <form onSubmit={registrarAsistenciaPorCedula}>
            <input
              ref={inputRef}
              type="text"
              inputMode="numeric"
              value={cedula}
              onChange={(e) => setCedula(e.target.value)}
              placeholder="Número de cédula"
              autoFocus
              className="w-full bg-[#121212] border-2 border-[#1F1F1F] rounded-2xl px-6 py-8 text-center text-5xl font-bold text-white placeholder-gray-600 placeholder:text-3xl focus:outline-none focus:border-[#c43232] transition"
            />
          </form>

          {resultadoEscaneo && (
            <div
              className={`mt-8 rounded-2xl px-6 py-6 text-lg ${
                resultadoEscaneo.tipo === "exito"
                  ? "bg-emerald-500/10 text-emerald-400 border-2 border-emerald-500/30"
                  : "bg-[#c43232]/10 text-[#c43232] border-2 border-[#c43232]/30"
              }`}
            >
              <div className="flex items-start gap-3">
                {resultadoEscaneo.tipo === "exito" ? (
                  <CheckCircle2 size={32} className="shrink-0 mt-0.5" />
                ) : (
                  <XCircle size={32} className="shrink-0 mt-0.5" />
                )}
                <div className="flex flex-col gap-2">
                  {resultadoEscaneo.nombre && (
                    <span className="font-bold text-white text-2xl">
                      {resultadoEscaneo.nombre}
                    </span>
                  )}
                  <span>{resultadoEscaneo.mensaje}</span>
                  {resultadoEscaneo.fechaVencimiento && (
                    <span>
                      Vence el{" "}
                      {formatearFechaCorta(resultadoEscaneo.fechaVencimiento)}
                      {typeof resultadoEscaneo.dias === "number" && (
                        <>
                          {" "}
                          —{" "}
                          {resultadoEscaneo.dias === 0
                            ? "vence hoy"
                            : `quedan ${resultadoEscaneo.dias} día${resultadoEscaneo.dias === 1 ? "" : "s"}`}
                        </>
                      )}
                    </span>
                  )}
                  {resultadoEscaneo.visitasSemana && (
                    <span>
                      Visitas esta semana:{" "}
                      {resultadoEscaneo.visitasSemana.usadas} de{" "}
                      {resultadoEscaneo.visitasSemana.limite}
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
