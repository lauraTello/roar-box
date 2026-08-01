"use client";

import { useState, useEffect } from "react";
import { supabase } from "../../lib/supabaseClient";
import Sidebar from "../components/Sidebar";
import { DollarSign, Loader2, Filter, FileSpreadsheet, Trash2, Pencil } from "lucide-react";
import * as XLSX from "xlsx";

type Pago = {
  id: string;
  monto: number;
  metodo_pago: string;
  fecha_pago: string;
  usuarios: { nombre_completo: string } | null;
};

function formatearMoneda(valor: number): string {
  return valor.toLocaleString("es-CO", {
    style: "currency",
    currency: "COP",
    minimumFractionDigits: 0,
  });
}

function formatearFechaCorta(fecha: string): string {
  const conHora = fecha.length === 10 ? `${fecha}T00:00:00` : fecha;
  return new Date(conHora).toLocaleDateString("es-CO", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function PaginaPagos() {
  const [pagos, setPagos] = useState<Pago[]>([]);
  const [cargando, setCargando] = useState(true);

 const [busquedaUsuario, setBusquedaUsuario] = useState("");
  const [fechaDesde, setFechaDesde] = useState("");
  const [fechaHasta, setFechaHasta] = useState("");
  const [pagoAEliminar, setPagoAEliminar] = useState<Pago | null>(null);
  const [eliminando, setEliminando] = useState(false);

  const [pagoEditando, setPagoEditando] = useState<Pago | null>(null);
  const [montoEdicion, setMontoEdicion] = useState("");
  const [metodoEdicion, setMetodoEdicion] = useState("Efectivo");
  const [fechaEdicion, setFechaEdicion] = useState("");
  const [guardandoEdicion, setGuardandoEdicion] = useState(false);
  const [errorEdicion, setErrorEdicion] = useState<string | null>(null);

  useEffect(() => {
    cargarPagos();
  }, []);

  async function cargarPagos() {
    setCargando(true);
    const { data, error } = await supabase
      .from("pagos")
      .select("id, monto, metodo_pago, fecha_pago, usuarios(nombre_completo)")
      .order("fecha_pago", { ascending: false });

    if (error) {
      console.error("Error cargando pagos:", error.message);
    } else if (data) {
      setPagos(data as unknown as Pago[]);
    }
    setCargando(false);
  }

  async function confirmarEliminarPago() {
    if (!pagoAEliminar) return;
    setEliminando(true);

    const { error } = await supabase
      .from("pagos")
      .delete()
      .eq("id", pagoAEliminar.id);

    if (error) {
      console.error("Error eliminando pago:", error.message);
    }

    await cargarPagos();
    setEliminando(false);
    setPagoAEliminar(null);
  }
  function abrirEdicionPago(pago: Pago) {
    setPagoEditando(pago);
    setMontoEdicion(String(pago.monto));
    setMetodoEdicion(pago.metodo_pago);
    setFechaEdicion(pago.fecha_pago.slice(0, 10));
    setErrorEdicion(null);
  }

  function cerrarEdicionPago() {
    setPagoEditando(null);
    setErrorEdicion(null);
  }

  async function guardarEdicionPago(e: React.FormEvent) {
    e.preventDefault();
    if (!pagoEditando) return;
    setErrorEdicion(null);

    const montoNumero = parseFloat(montoEdicion);
    if (!montoNumero || montoNumero <= 0) {
      setErrorEdicion("Ingresa un monto válido.");
      return;
    }

    setGuardandoEdicion(true);

    const { error } = await supabase
      .from("pagos")
      .update({
        monto: montoNumero,
        metodo_pago: metodoEdicion,
        fecha_pago: fechaEdicion,
      })
      .eq("id", pagoEditando.id);

    if (error) {
      setErrorEdicion("No se pudo actualizar el pago. Intenta de nuevo.");
      setGuardandoEdicion(false);
      return;
    }

    await cargarPagos();
    setGuardandoEdicion(false);
    cerrarEdicionPago();
  }

  const pagosFiltrados = pagos.filter((p) => {
    const nombre = p.usuarios?.nombre_completo?.toLowerCase() || "";
    const coincideNombre = nombre.includes(busquedaUsuario.toLowerCase());

    const fechaPago = p.fecha_pago.slice(0, 10); // YYYY-MM-DD
    const cumpleDesde = !fechaDesde || fechaPago >= fechaDesde;
    const cumpleHasta = !fechaHasta || fechaPago <= fechaHasta;

    return coincideNombre && cumpleDesde && cumpleHasta;
  });

  const totalFiltrado = pagosFiltrados.reduce(
    (suma, p) => suma + Number(p.monto),
    0
  );

  function limpiarFiltros() {
    setBusquedaUsuario("");
    setFechaDesde("");
    setFechaHasta("");
  }

  function exportarExcel() {
    const filas = pagosFiltrados.map((p) => ({
      Usuario: p.usuarios?.nombre_completo ?? "Usuario eliminado",
      Fecha: formatearFechaCorta(p.fecha_pago),
      Método: p.metodo_pago,
      Monto: p.monto,
    }));

    const hoja = XLSX.utils.json_to_sheet(filas);
    const libro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(libro, hoja, "Pagos");

    // Nombre del archivo según el rango de fechas seleccionado, si aplica
    let nombreArchivo = "trazabilidad-pagos";
    if (fechaDesde || fechaHasta) {
      nombreArchivo += `_${fechaDesde || "inicio"}_a_${fechaHasta || "hoy"}`;
    }
    nombreArchivo += ".xlsx";

    XLSX.writeFile(libro, nombreArchivo);
  }

  return (
    <div className="flex min-h-screen bg-[#0B0B0B] text-white">
      <Sidebar />

      <main className="flex-1 p-8 overflow-y-auto">
        <div className="flex items-center gap-2 mb-2">
          <DollarSign size={22} className="text-[#c43232]" />
          <h1 className="text-3xl font-black text-white">
            Trazabilidad de Pagos
          </h1>
        </div>
        <p className="text-gray-500 text-sm mb-6">
          Historial completo de transacciones, con filtros por usuario o fecha.
        </p>

        {/* FILTROS */}
        <div className="bg-[#121212] border border-[#1F1F1F] rounded-2xl p-5 mb-6">
          <div className="flex items-center gap-2 mb-4">
            <Filter size={16} className="text-[#c43232]" />
            <h2 className="text-sm font-bold uppercase tracking-wider text-white">
              Filtros
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-400 mb-1.5">
                Buscar por usuario
              </label>
              <input
                value={busquedaUsuario}
                onChange={(e) => setBusquedaUsuario(e.target.value)}
                placeholder="Nombre del usuario..."
                className="w-full bg-[#0B0B0B] border border-[#1F1F1F] rounded-lg px-3 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-[#c43232] transition"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-400 mb-1.5">
                Desde
              </label>
              <input
                type="date"
                value={fechaDesde}
                onChange={(e) => setFechaDesde(e.target.value)}
                className="w-full bg-[#0B0B0B] border border-[#1F1F1F] rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none focus:border-[#c43232] transition [color-scheme:dark]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-400 mb-1.5">
                Hasta
              </label>
              <input
                type="date"
                value={fechaHasta}
                onChange={(e) => setFechaHasta(e.target.value)}
                className="w-full bg-[#0B0B0B] border border-[#1F1F1F] rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none focus:border-[#c43232] transition [color-scheme:dark]"
              />
            </div>
          </div>
          {(busquedaUsuario || fechaDesde || fechaHasta) && (
            <button
              onClick={limpiarFiltros}
              className="mt-4 text-xs font-bold text-[#c43232] hover:underline"
            >
              Limpiar filtros
            </button>
          )}
        </div>

        {/* TOTAL FILTRADO + EXPORTAR */}
        {!cargando && (
          <div className="flex items-center gap-3 mb-6 flex-wrap">
            <div className="bg-[#c43232]/10 border border-[#c43232]/40 rounded-xl px-5 py-3 inline-block">
              <span className="text-xs text-gray-400 mr-2">
                Total ({pagosFiltrados.length} transacciones):
              </span>
              <span className="text-lg font-black text-[#c43232]">
                {formatearMoneda(totalFiltrado)}
              </span>
            </div>

            {pagosFiltrados.length > 0 && (
              <button
                onClick={exportarExcel}
                className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-4 py-2.5 rounded-xl transition text-sm"
              >
                <FileSpreadsheet size={16} /> Exportar a Excel
              </button>
            )}
          </div>
        )}

        {/* TABLA */}
        <div className="bg-[#121212] border border-[#1F1F1F] rounded-2xl overflow-auto max-h-[600px]">
          {cargando && (
            <p className="flex items-center justify-center gap-2 text-sm text-gray-500 py-10">
              <Loader2 size={16} className="animate-spin" /> Cargando pagos...
            </p>
          )}

          {!cargando && pagosFiltrados.length === 0 && (
            <p className="text-sm text-gray-600 py-10 text-center">
              No se encontraron transacciones con esos filtros.
            </p>
          )}

          {!cargando && pagosFiltrados.length > 0 && (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#1F1F1F] text-left text-gray-500 text-xs uppercase tracking-wider">
                  <th className="px-5 py-3">Usuario</th>
                  <th className="px-5 py-3">Fecha</th>
                  <th className="px-5 py-3">Método</th>
                  <th className="px-5 py-3 text-right">Monto</th>
                  <th className="px-5 py-3 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F1F1F]">
                {pagosFiltrados.map((p) => (
                  <tr key={p.id} className="hover:bg-[#1a1a1a] transition">
                    <td className="px-5 py-3 font-semibold text-white">
                      {p.usuarios?.nombre_completo ?? "Usuario eliminado"}
                    </td>
                    <td className="px-5 py-3 text-gray-400">
                      {formatearFechaCorta(p.fecha_pago)}
                    </td>
                    <td className="px-5 py-3 text-gray-400">
                      {p.metodo_pago}
                    </td>
                    <td className="px-5 py-3 text-right font-bold text-emerald-400">
                      {formatearMoneda(p.monto)}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => abrirEdicionPago(p)}
                          title="Editar pago"
                          className="p-1.5 rounded-lg text-gray-500 hover:text-white hover:bg-[#1F1F1F] transition"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          onClick={() => setPagoAEliminar(p)}
                          title="Eliminar pago"
                          className="p-1.5 rounded-lg text-gray-500 hover:text-[#c43232] hover:bg-[#c43232]/10 transition"
                        >
                          <Trash2 size={14} />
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

      {/* MODAL: Confirmación de eliminar pago */}
      {pagoAEliminar && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-[#121212] border border-[#1F1F1F] rounded-2xl p-6 w-full max-w-sm">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-full bg-[#c43232]/10 flex items-center justify-center shrink-0">
                <Trash2 size={18} className="text-[#c43232]" />
              </div>
              <h3 className="text-lg font-bold text-white">¿Eliminar este pago?</h3>
            </div>
            <p className="text-sm text-gray-400 mb-2">
              Vas a eliminar el pago de{" "}
              <span className="text-white font-semibold">
                {pagoAEliminar.usuarios?.nombre_completo ?? "Usuario eliminado"}
              </span>{" "}
              por {formatearMoneda(pagoAEliminar.monto)}.
            </p>
            <p className="text-sm text-amber-500 mb-6">
              Esto solo elimina el registro del pago. Si fue una renovación, recuerda
              corregir manualmente la fecha de vencimiento del usuario en "Editar"
              dentro de La Manada.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setPagoAEliminar(null)}
                disabled={eliminando}
                className="flex-1 bg-[#1F1F1F] hover:bg-[#2A2A2A] text-white font-bold py-2.5 rounded-xl transition disabled:opacity-60"
              >
                Cancelar
              </button>
              <button
                onClick={confirmarEliminarPago}
                disabled={eliminando}
                className="flex-1 flex items-center justify-center gap-2 bg-[#c43232] hover:bg-[#c41840] disabled:opacity-60 text-white font-bold py-2.5 rounded-xl transition"
              >
                {eliminando && <Loader2 size={16} className="animate-spin" />}
                {eliminando ? "Eliminando..." : "Sí, eliminar"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Editar pago */}
      {pagoEditando && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-[#121212] border border-[#1F1F1F] rounded-2xl p-6 w-full max-w-sm">
            <h3 className="text-lg font-bold text-white mb-1">Editar Pago</h3>
            <p className="text-sm text-gray-500 mb-5">
              {pagoEditando.usuarios?.nombre_completo ?? "Usuario eliminado"}
            </p>

            <form onSubmit={guardarEdicionPago} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-400 mb-1.5">
                  Fecha
                </label>
                <input
                  type="date"
                  value={fechaEdicion}
                  onChange={(e) => setFechaEdicion(e.target.value)}
                  className="w-full bg-[#0B0B0B] border border-[#1F1F1F] rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none focus:border-[#c43232] transition [color-scheme:dark]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-400 mb-1.5">
                  Monto
                </label>
                <input
                  type="number"
                  min="0"
                  step="100"
                  value={montoEdicion}
                  onChange={(e) => setMontoEdicion(e.target.value)}
                  className="w-full bg-[#0B0B0B] border border-[#1F1F1F] rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none focus:border-[#c43232] transition"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-400 mb-1.5">
                  Método de pago
                </label>
                <select
                  value={metodoEdicion}
                  onChange={(e) => setMetodoEdicion(e.target.value)}
                  className="w-full bg-[#0B0B0B] border border-[#1F1F1F] rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none focus:border-[#c43232] transition"
                >
                  <option value="Efectivo">Efectivo</option>
                  <option value="Transferencia">Transferencia</option>
                  <option value="Tarjeta">Tarjeta</option>
                  <option value="Nequi/Daviplata">Nequi/Daviplata</option>
                </select>
              </div>

              {errorEdicion && (
                <p className="text-sm text-[#c43232] bg-[#c43232]/10 border border-[#c43232]/30 rounded-lg px-3 py-2">
                  {errorEdicion}
                </p>
              )}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={cerrarEdicionPago}
                  className="flex-1 bg-[#1F1F1F] hover:bg-[#2A2A2A] text-white font-bold py-2.5 rounded-xl transition"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardandoEdicion}
                  className="flex-1 flex items-center justify-center gap-2 bg-[#c43232] hover:bg-[#c41840] disabled:opacity-60 text-white font-bold py-2.5 rounded-xl transition"
                >
                  {guardandoEdicion && <Loader2 size={16} className="animate-spin" />}
                  {guardandoEdicion ? "Guardando..." : "Guardar Cambios"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}