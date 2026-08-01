"use client";

import { useState, useEffect } from "react";
import { supabase } from "../../lib/supabaseClient";
import Sidebar from "../components/Sidebar";
import { Search, Loader2, Users, Pencil, RefreshCw } from "lucide-react";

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

type FormularioUsuario = {
  nombre_completo: string;
  numero_documento: string;
  telefono: string;
  plan: string;
  fecha_inicio: string;
  fecha_vencimiento: string;
  metodo_pago: string;
  monto: string;
};

const DURACION_PLAN_DIAS: Record<string, number> = {
  "Plan f.": 13,
  "Plan f. 2": 10,
  "Mensualidad": 30,
  "Promociones": 8,
  "Clase Dia": 1,
};

const formularioVacio: FormularioUsuario = {
  nombre_completo: "",
  numero_documento: "",
  telefono: "",
  plan: "Clase Dia",
  fecha_inicio: "",
  fecha_vencimiento: "",
  metodo_pago: "Efectivo",
  monto: "",
};

function calcularEstado(fechaVencimiento: string): string {
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const vencimiento = new Date(fechaVencimiento + "T00:00:00");
  return vencimiento >= hoy ? "Activa" : "Vencida";
}

function formatearFecha(fecha: Date): string {
  return fecha.toISOString().split("T")[0];
}

function sumarUnMes(fechaTexto: string): string {
  const [anio, mes, dia] = fechaTexto.split("-").map(Number);
  const fecha = new Date(anio, mes - 1 + 1, dia);
  return formatearFecha(fecha);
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

  const [mostrarModal, setMostrarModal] = useState(false);
  const [usuarioEditandoId, setUsuarioEditandoId] = useState<string | null>(null);
  const [formulario, setFormulario] = useState<FormularioUsuario>(formularioVacio);
  const [guardando, setGuardando] = useState(false);
  const [errorFormulario, setErrorFormulario] = useState<string | null>(null);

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

  async function obtenerUltimoMonto(usuarioId: string): Promise<string> {
    const { data, error } = await supabase
      .from("pagos")
      .select("monto")
      .eq("usuario_id", usuarioId)
      .order("fecha_pago", { ascending: false })
      .limit(1)
      .single();

    if (error || !data) return "";
    return String(data.monto);
  }

  function actualizarCampo(campo: keyof FormularioUsuario, valor: string) {
    setFormulario((prev) => {
      if (campo === "fecha_inicio" && valor) {
        return { ...prev, fecha_inicio: valor, fecha_vencimiento: sumarUnMes(valor) };
      }
      return { ...prev, [campo]: valor };
    });
  }

  async function abrirModalEditar(u: Usuario) {
    const ultimoMonto = await obtenerUltimoMonto(u.id);

    setUsuarioEditandoId(u.id);
    setFormulario({
      nombre_completo: u.nombre_completo,
      numero_documento: u.numero_documento,
      telefono: u.telefono || "",
      plan: u.plan,
      fecha_inicio: u.fecha_inicio,
      fecha_vencimiento: u.fecha_vencimiento,
      metodo_pago: "Efectivo",
      monto: ultimoMonto,
    });
    setErrorFormulario(null);
    setMostrarModal(true);
  }

  async function abrirModalRenovar(u: Usuario) {
    const hoy = new Date();
    const dias = DURACION_PLAN_DIAS[u.plan] ?? 30;
    const nuevoVencimiento = new Date(hoy);
    nuevoVencimiento.setDate(hoy.getDate() + dias);

    const ultimoMonto = await obtenerUltimoMonto(u.id);

    setUsuarioEditandoId(u.id);
    setFormulario({
      nombre_completo: u.nombre_completo,
      numero_documento: u.numero_documento,
      telefono: u.telefono || "",
      plan: u.plan,
      fecha_inicio: formatearFecha(hoy),
      fecha_vencimiento: formatearFecha(nuevoVencimiento),
      metodo_pago: "Efectivo",
      monto: ultimoMonto,
    });
    setErrorFormulario(null);
    setMostrarModal(true);
  }

  function cerrarModal() {
    setMostrarModal(false);
    setUsuarioEditandoId(null);
    setErrorFormulario(null);
  }

  async function manejarEnvioFormulario(e: React.FormEvent) {
    e.preventDefault();
    setErrorFormulario(null);

    if (
      !formulario.nombre_completo ||
      !formulario.numero_documento ||
      !formulario.fecha_inicio ||
      !formulario.fecha_vencimiento
    ) {
      setErrorFormulario("Completa al menos nombre, documento y fechas.");
      return;
    }

    if (formulario.monto && parseFloat(formulario.monto) <= 0) {
      setErrorFormulario("El monto debe ser mayor a $0. Déjalo vacío si no vas a registrar un pago.");
      return;
    }

    if (!usuarioEditandoId) return;

    setGuardando(true);

    const { error: errorUpdate } = await supabase
      .from("usuarios")
      .update({
        nombre_completo: formulario.nombre_completo,
        numero_documento: formulario.numero_documento,
        telefono: formulario.telefono || null,
        plan: formulario.plan,
        fecha_inicio: formulario.fecha_inicio,
        fecha_vencimiento: formulario.fecha_vencimiento,
      })
      .eq("id", usuarioEditandoId);

    if (errorUpdate) {
      setErrorFormulario(
        errorUpdate.message.includes("duplicate")
          ? "Ya existe otro usuario con ese número de documento."
          : "No se pudo actualizar el usuario. Intenta de nuevo."
      );
      setGuardando(false);
      return;
    }

    if (formulario.monto && parseFloat(formulario.monto) > 0) {
      const { error: errorPago } = await supabase.from("pagos").insert({
        usuario_id: usuarioEditandoId,
        monto: parseFloat(formulario.monto),
        metodo_pago: formulario.metodo_pago,
        fecha_pago: formulario.fecha_inicio,
      });
      if (errorPago) {
        console.error("Usuario actualizado, pero el pago falló:", errorPago.message);
      }
    }

    await cargarUsuarios();
    setFormulario(formularioVacio);
    setGuardando(false);
    cerrarModal();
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
                  <th className="px-5 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F1F1F]">
                {usuariosFiltrados.map((u) => (
                  <tr
                    key={u.id}
                    className={`hover:bg-[#1a1a1a] transition ${!u.activo ? "opacity-40" : ""}`}
                  >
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
                    <td className="px-5 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        {calcularEstado(u.fecha_vencimiento) === "Vencida" && (
                          <button
                            onClick={() => abrirModalRenovar(u)}
                            title="Renovar membresía"
                            className="p-1.5 rounded-lg text-emerald-500 hover:text-emerald-400 hover:bg-emerald-500/10 transition"
                          >
                            <RefreshCw size={14} />
                          </button>
                        )}
                        <button
                          onClick={() => abrirModalEditar(u)}
                          title="Editar usuario"
                          className="p-1.5 rounded-lg text-gray-500 hover:text-white hover:bg-[#1F1F1F] transition"
                        >
                          <Pencil size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </main>

      {/* MODAL: Editar / Renovar Usuario */}
      {mostrarModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-[#121212] border border-[#1F1F1F] rounded-2xl p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-bold text-white mb-1">Editar Usuario</h3>
            <p className="text-sm text-gray-500 mb-5">
              Actualiza los datos de este miembro de la manada.
            </p>

            <form onSubmit={manejarEnvioFormulario} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-400 mb-1.5">
                  Nombre completo *
                </label>
                <input
                  type="text"
                  required
                  value={formulario.nombre_completo}
                  onChange={(e) => actualizarCampo("nombre_completo", e.target.value)}
                  placeholder="Ej: Marcos López"
                  className="w-full bg-[#0B0B0B] border border-[#1F1F1F] rounded-lg px-3 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-[#c43232] transition"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1.5">
                    N° Documento *
                  </label>
                  <input
                    type="text"
                    required
                    value={formulario.numero_documento}
                    onChange={(e) => actualizarCampo("numero_documento", e.target.value)}
                    placeholder="1234567890"
                    className="w-full bg-[#0B0B0B] border border-[#1F1F1F] rounded-lg px-3 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-[#c43232] transition"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1.5">
                    Teléfono / WhatsApp
                  </label>
                  <input
                    type="tel"
                    value={formulario.telefono}
                    onChange={(e) => actualizarCampo("telefono", e.target.value)}
                    placeholder="300 123 4567"
                    className="w-full bg-[#0B0B0B] border border-[#1F1F1F] rounded-lg px-3 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-[#c43232] transition"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-400 mb-1.5">
                  Plan
                </label>
                <select
                  value={formulario.plan}
                  onChange={(e) => actualizarCampo("plan", e.target.value)}
                  className="w-full bg-[#0B0B0B] border border-[#1F1F1F] rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none focus:border-[#c43232] transition"
                >
                  <option value="Clase Dia">Clase Dia</option>
                  <option value="Plan f.">Plan Frecuencia (3x semana)</option>
                  <option value="Plan f. 2">Plan Frecuencia (2x semana)</option>
                  <option value="Mensualidad">Plan Mensual</option>
                  <option value="Promociones">Promociones</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1.5">
                    Fecha de inicio *
                  </label>
                  <input
                    type="date"
                    required
                    value={formulario.fecha_inicio}
                    onChange={(e) => actualizarCampo("fecha_inicio", e.target.value)}
                    className="w-full bg-[#0B0B0B] border border-[#1F1F1F] rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none focus:border-[#c43232] transition [color-scheme:dark]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1.5">
                    Fecha de vencimiento *
                  </label>
                  <input
                    type="date"
                    required
                    value={formulario.fecha_vencimiento}
                    onChange={(e) => actualizarCampo("fecha_vencimiento", e.target.value)}
                    className="w-full bg-[#0B0B0B] border border-[#1F1F1F] rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none focus:border-[#c43232] transition [color-scheme:dark]"
                  />
                </div>
              </div>

              <div className="border-t border-[#1F1F1F] pt-4">
                <p className="text-xs font-bold text-[#c43232] uppercase tracking-wider mb-3">
                  Registrar nuevo pago (opcional)
                </p>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-400 mb-1.5">
                      Método de pago
                    </label>
                    <select
                      value={formulario.metodo_pago}
                      onChange={(e) => actualizarCampo("metodo_pago", e.target.value)}
                      className="w-full bg-[#0B0B0B] border border-[#1F1F1F] rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none focus:border-[#c43232] transition"
                    >
                      <option value="Efectivo">Efectivo</option>
                      <option value="Transferencia">Transferencia</option>
                      <option value="Tarjeta">Tarjeta</option>
                      <option value="Nequi/Daviplata">Nequi/Daviplata</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-400 mb-1.5">
                      Monto pagado
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={formulario.monto}
                      onChange={(e) => actualizarCampo("monto", e.target.value)}
                      placeholder="50.00"
                      className="w-full bg-[#0B0B0B] border border-[#1F1F1F] rounded-lg px-3 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-[#c43232] transition"
                    />
                  </div>
                </div>
              </div>

              {errorFormulario && (
                <p className="text-sm text-[#c43232] bg-[#c43232]/10 border border-[#c43232]/30 rounded-lg px-3 py-2">
                  {errorFormulario}
                </p>
              )}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={cerrarModal}
                  className="flex-1 bg-[#1F1F1F] hover:bg-[#2A2A2A] text-white font-bold py-2.5 rounded-xl transition"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardando}
                  className="flex-1 flex items-center justify-center gap-2 bg-[#c43232] hover:bg-[#c41840] disabled:opacity-60 text-white font-bold py-2.5 rounded-xl transition"
                >
                  {guardando && <Loader2 size={16} className="animate-spin" />}
                  {guardando ? "Guardando..." : "Guardar Cambios"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}