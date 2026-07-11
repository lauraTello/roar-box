"use client";

import { useState, useEffect } from "react";
import { supabase } from "../../../lib/supabaseClient";
import Sidebar from "../../components/Sidebar";
import { ShoppingCart, Plus, Loader2, Trash2,Pencil } from "lucide-react";

type Compra = {
  id: string;
  descripcion: string;
  monto: number;
  fecha_compra: string;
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

export default function PaginaComprasTienda() {
  const [compras, setCompras] = useState<Compra[]>([]);
  const [cargando, setCargando] = useState(true);

  const [descripcion, setDescripcion] = useState("");
  const [monto, setMonto] = useState("");
  const [fecha, setFecha] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [compraEditandoId, setCompraEditandoId] = useState<string | null>(null);

  const [compraAEliminar, setCompraAEliminar] = useState<Compra | null>(null);
  const [eliminando, setEliminando] = useState(false);

  useEffect(() => {
    setFecha(new Date().toISOString().split("T")[0]);
    cargarCompras();
  }, []);

  async function cargarCompras() {
    setCargando(true);
    const { data, error } = await supabase
      .from("compras_tienda")
      .select("*")
      .order("fecha_compra", { ascending: false });

    if (error) {
      console.error("Error cargando compras:", error.message);
    } else if (data) {
      setCompras(data as Compra[]);
    }
    setCargando(false);
  }

  async function registrarCompra(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const montoNumero = parseFloat(monto);
    if (!descripcion.trim()) {
      setError("Escribe qué se compró.");
      return;
    }
    if (!montoNumero || montoNumero <= 0) {
      setError("Ingresa un monto válido.");
      return;
    }

    setGuardando(true);

    const datosCompra = {
      descripcion: descripcion.trim(),
      monto: montoNumero,
      fecha_compra: fecha || new Date().toISOString().split("T")[0],
    };

    if (compraEditandoId) {
      const { error: errorUpdate } = await supabase
        .from("compras_tienda")
        .update(datosCompra)
        .eq("id", compraEditandoId);

      if (errorUpdate) {
        setError("No se pudo actualizar la compra. Intenta de nuevo.");
        setGuardando(false);
        return;
      }
    } else {
      const { error: errorInsert } = await supabase.from("compras_tienda").insert(datosCompra);

      if (errorInsert) {
        setError("No se pudo registrar la compra. Intenta de nuevo.");
        setGuardando(false);
        return;
      }
    }

    await cargarCompras();
    setDescripcion("");
    setMonto("");
    setFecha(new Date().toISOString().split("T")[0]);
    setCompraEditandoId(null);
    setGuardando(false);
  }

  function abrirEdicion(compra: Compra) {
    setCompraEditandoId(compra.id);
    setDescripcion(compra.descripcion);
    setMonto(String(compra.monto));
    setFecha(compra.fecha_compra);
    setError(null);
  }

  function cancelarEdicion() {
    setCompraEditandoId(null);
    setDescripcion("");
    setMonto("");
    setFecha(new Date().toISOString().split("T")[0]);
    setError(null);
  }

  async function confirmarEliminar() {
    if (!compraAEliminar) return;
    setEliminando(true);

    const { error } = await supabase
      .from("compras_tienda")
      .delete()
      .eq("id", compraAEliminar.id);

    if (error) {
      console.error("Error eliminando compra:", error.message);
    }

    await cargarCompras();
    setEliminando(false);
    setCompraAEliminar(null);
  }

  const totalCompras = compras.reduce((suma, c) => suma + Number(c.monto), 0);

  return (
    <div className="flex min-h-screen bg-[#0B0B0B] text-white">
      <Sidebar />

      <main className="flex-1 p-8 overflow-y-auto">
        <div className="flex items-center gap-2 mb-1">
          <ShoppingCart size={22} className="text-[#c43232]" />
          <h1 className="text-3xl font-black text-white">Compras Tienda</h1>
        </div>
        <p className="text-gray-500 text-sm mb-8">
          Registra los gastos de insumos para la tienda (agua, leche, etc.).
        </p>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* REGISTRAR COMPRA */}
          <div className="bg-[#121212] border border-[#1F1F1F] rounded-2xl p-5 h-fit">
            <h2 className="text-white font-bold text-sm uppercase tracking-wider mb-4">
              {compraEditandoId ? "Editar Compra" : "Registrar Compra"}
            </h2>

            <form onSubmit={registrarCompra} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-400 mb-1.5">
                  ¿Qué se compró?
                </label>
                <input
                  type="text"
                  value={descripcion}
                  onChange={(e) => setDescripcion(e.target.value)}
                  placeholder="Ej: Paca de agua"
                  className="w-full bg-[#0B0B0B] border border-[#1F1F1F] rounded-lg px-3 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-[#c43232] transition"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-400 mb-1.5">
                  Fecha
                </label>
                <input
                  type="date"
                  value={fecha}
                  onChange={(e) => setFecha(e.target.value)}
                  className="w-full bg-[#0B0B0B] border border-[#1F1F1F] rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none focus:border-[#c43232] transition [color-scheme:dark]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-400 mb-1.5">
                  Monto pagado
                </label>
                <input
                  type="number"
                  min="0"
                  step="100"
                  value={monto}
                  onChange={(e) => setMonto(e.target.value)}
                  placeholder="20000"
                  className="w-full bg-[#0B0B0B] border border-[#1F1F1F] rounded-lg px-3 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-[#c43232] transition"
                />
              </div>

              {error && (
                <p className="text-sm text-[#c43232] bg-[#c43232]/10 border border-[#c43232]/30 rounded-lg px-3 py-2">
                  {error}
                </p>
              )}

              <div className="flex gap-2">
                {compraEditandoId && (
                  <button
                    type="button"
                    onClick={cancelarEdicion}
                    className="flex-1 bg-[#1F1F1F] hover:bg-[#2A2A2A] text-white font-bold py-2.5 rounded-xl transition"
                  >
                    Cancelar
                  </button>
                )}
                <button
                  type="submit"
                  disabled={guardando}
                  className="flex-1 flex items-center justify-center gap-2 bg-[#c43232] hover:bg-[#c41840] disabled:opacity-60 text-white font-bold py-2.5 rounded-xl transition"
                >
                  {guardando && <Loader2 size={16} className="animate-spin" />}
                  {guardando ? "Guardando..." : compraEditandoId ? "Guardar Cambios" : "Registrar"}
                </button>
              </div>
            </form>
          </div>

          {/* HISTORIAL DE COMPRAS */}
          <div className="lg:col-span-3 bg-[#121212] border border-[#1F1F1F] rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-white font-bold text-sm uppercase tracking-wider">
                Historial de Compras
              </h2>
              {!cargando && (
                <span className="text-sm font-bold text-[#c43232]">
                  Total: {formatearMoneda(totalCompras)}
                </span>
              )}
            </div>

            {cargando && (
              <p className="flex items-center justify-center gap-2 text-sm text-gray-500 py-10">
                <Loader2 size={16} className="animate-spin" /> Cargando compras...
              </p>
            )}

            {!cargando && compras.length === 0 && (
              <p className="text-sm text-gray-600 py-10 text-center">
                Aún no hay compras registradas.
              </p>
            )}

            {!cargando && compras.length > 0 && (
              <div className="max-h-[500px] overflow-y-auto">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-[#121212]">
                    <tr className="border-b border-[#1F1F1F] text-left text-gray-500 text-xs uppercase tracking-wider">
                      <th className="px-3 py-2">Descripción</th>
                      <th className="px-3 py-2">Fecha</th>
                      <th className="px-3 py-2 text-right">Monto</th>
                      <th className="px-3 py-2 text-right">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1F1F1F]">
                    {compras.map((c) => (
                      <tr key={c.id} className="hover:bg-[#1a1a1a] transition">
                        <td className="px-3 py-2.5 font-semibold text-white">
                          {c.descripcion}
                        </td>
                        <td className="px-3 py-2.5 text-gray-400">
                          {formatearFechaCorta(c.fecha_compra)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-bold text-[#c43232]">
                          {formatearMoneda(c.monto)}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => abrirEdicion(c)}
                              title="Editar compra"
                              className="p-1.5 rounded-lg text-gray-500 hover:text-white hover:bg-[#1F1F1F] transition"
                            >
                              <Pencil size={14} />
                            </button>
                            <button
                              onClick={() => setCompraAEliminar(c)}
                              title="Eliminar compra"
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
              </div>
            )}
          </div>
        </div>
      </main>

      {/* MODAL: Confirmación de eliminar compra */}
      {compraAEliminar && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-[#121212] border border-[#1F1F1F] rounded-2xl p-6 w-full max-w-sm">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-full bg-[#c43232]/10 flex items-center justify-center shrink-0">
                <Trash2 size={18} className="text-[#c43232]" />
              </div>
              <h3 className="text-lg font-bold text-white">¿Eliminar esta compra?</h3>
            </div>
            <p className="text-sm text-gray-400 mb-6">
              Vas a eliminar el registro de{" "}
              <span className="text-white font-semibold">{compraAEliminar.descripcion}</span>{" "}
              por {formatearMoneda(compraAEliminar.monto)}.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setCompraAEliminar(null)}
                disabled={eliminando}
                className="flex-1 bg-[#1F1F1F] hover:bg-[#2A2A2A] text-white font-bold py-2.5 rounded-xl transition disabled:opacity-60"
              >
                Cancelar
              </button>
              <button
                onClick={confirmarEliminar}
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
    </div>
  );
}