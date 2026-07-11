"use client";

import { useState, useEffect } from "react";
import { supabase } from "../../lib/supabaseClient";
import Sidebar from "../components/Sidebar";
import { ShoppingBag, Plus, Pencil, Trash2, Loader2, Package } from "lucide-react";

type Producto = {
  id: string;
  nombre: string;
  precio: number;
  stock: number;
};

type FormularioProducto = {
  nombre: string;
  precio: string;
  stock: string;
};

const formularioProductoVacio: FormularioProducto = {
  nombre: "",
  precio: "",
  stock: "",
};

function formatearMoneda(valor: number): string {
  return valor.toLocaleString("es-CO", {
    style: "currency",
    currency: "COP",
    minimumFractionDigits: 0,
  });
}

export default function PaginaTienda() {
  const [productos, setProductos] = useState<Producto[]>([]);
  const [cargandoProductos, setCargandoProductos] = useState(true);

  const [mostrarModalProducto, setMostrarModalProducto] = useState(false);
  const [productoEditandoId, setProductoEditandoId] = useState<string | null>(null);
  const [formularioProducto, setFormularioProducto] = useState<FormularioProducto>(
    formularioProductoVacio
  );
  const [guardandoProducto, setGuardandoProducto] = useState(false);
  const [errorProducto, setErrorProducto] = useState<string | null>(null);

  const [productoAEliminar, setProductoAEliminar] = useState<Producto | null>(null);
  const [eliminandoProducto, setEliminandoProducto] = useState(false);

  useEffect(() => {
    cargarProductos();
  }, []);

  async function cargarProductos() {
    setCargandoProductos(true);
    const { data, error } = await supabase
      .from("productos")
      .select("*")
      .order("nombre", { ascending: true });

    if (error) {
      console.error("Error cargando productos:", error.message);
    } else if (data) {
      setProductos(data as Producto[]);
    }
    setCargandoProductos(false);
  }

  function actualizarCampoProducto(campo: keyof FormularioProducto, valor: string) {
    setFormularioProducto((prev) => ({ ...prev, [campo]: valor }));
  }

  function abrirModalCrearProducto() {
    setProductoEditandoId(null);
    setFormularioProducto(formularioProductoVacio);
    setErrorProducto(null);
    setMostrarModalProducto(true);
  }

  function abrirModalEditarProducto(p: Producto) {
    setProductoEditandoId(p.id);
    setFormularioProducto({
      nombre: p.nombre,
      precio: String(p.precio),
      stock: String(p.stock),
    });
    setErrorProducto(null);
    setMostrarModalProducto(true);
  }

  function cerrarModalProducto() {
    setMostrarModalProducto(false);
    setProductoEditandoId(null);
    setErrorProducto(null);
  }

  async function manejarEnvioProducto(e: React.FormEvent) {
    e.preventDefault();
    setErrorProducto(null);

    if (!formularioProducto.nombre || !formularioProducto.precio) {
      setErrorProducto("Completa al menos nombre y precio.");
      return;
    }

    setGuardandoProducto(true);

    const datosProducto = {
      nombre: formularioProducto.nombre,
      precio: parseFloat(formularioProducto.precio),
      stock: parseInt(formularioProducto.stock) || 0,
    };

    if (productoEditandoId) {
      const { error } = await supabase
        .from("productos")
        .update(datosProducto)
        .eq("id", productoEditandoId);

      if (error) {
        setErrorProducto("No se pudo actualizar el producto. Intenta de nuevo.");
        setGuardandoProducto(false);
        return;
      }
    } else {
      const { error } = await supabase.from("productos").insert(datosProducto);

      if (error) {
        setErrorProducto("No se pudo guardar el producto. Intenta de nuevo.");
        setGuardandoProducto(false);
        return;
      }
    }

    await cargarProductos();
    setGuardandoProducto(false);
    cerrarModalProducto();
  }

  async function confirmarEliminarProducto() {
    if (!productoAEliminar) return;
    setEliminandoProducto(true);

    const { error } = await supabase
      .from("productos")
      .delete()
      .eq("id", productoAEliminar.id);

    if (error) {
      console.error("Error eliminando producto:", error.message);
    }

    await cargarProductos();
    setEliminandoProducto(false);
    setProductoAEliminar(null);
  }

  return (
    <div className="flex min-h-screen bg-[#0B0B0B] text-white">
      <Sidebar />

      <main className="flex-1 p-8 overflow-y-auto">
        <div className="flex items-center justify-between mb-8">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <ShoppingBag size={22} className="text-[#c43232]" />
              <h1 className="text-3xl font-black text-white">Inventario</h1>
            </div>
            <p className="text-gray-500 text-sm">
              Productos disponibles en la tienda.
            </p>
          </div>
          <button
            onClick={abrirModalCrearProducto}
            className="flex items-center gap-2 bg-[#c43232] hover:bg-[#c41840] text-white font-bold px-5 py-3 rounded-xl transition"
          >
            <Plus size={18} /> Nuevo Producto
          </button>
        </div>

        <div className="bg-[#121212] border border-[#1F1F1F] rounded-2xl overflow-hidden max-h-[600px] overflow-y-auto">
          {cargandoProductos && (
            <p className="flex items-center justify-center gap-2 text-sm text-gray-500 py-10">
              <Loader2 size={16} className="animate-spin" /> Cargando productos...
            </p>
          )}

          {!cargandoProductos && productos.length === 0 && (
            <p className="text-sm text-gray-600 py-10 text-center">
              Aún no hay productos registrados.
            </p>
          )}

          {!cargandoProductos && productos.length > 0 && (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#1F1F1F] text-left text-gray-500 text-xs uppercase tracking-wider">
                  <th className="px-5 py-3">
                    <Package size={14} className="inline mr-1.5" />
                    Producto
                  </th>
                  <th className="px-5 py-3">Precio</th>
                  <th className="px-5 py-3">Stock</th>
                  <th className="px-5 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F1F1F]">
                {productos.map((p) => (
                  <tr key={p.id} className="hover:bg-[#1a1a1a] transition">
                    <td className="px-5 py-3 font-semibold text-white">
                      {p.nombre}
                    </td>
                    <td className="px-5 py-3 text-gray-400">
                      {formatearMoneda(p.precio)}
                    </td>
                    <td className="px-5 py-3">
                      <span className={p.stock <= 3 ? "text-[#c43232] font-bold" : "text-gray-400"}>
                        {p.stock}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => abrirModalEditarProducto(p)}
                          title="Editar producto"
                          className="p-1.5 rounded-lg text-gray-500 hover:text-white hover:bg-[#1F1F1F] transition"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          onClick={() => setProductoAEliminar(p)}
                          title="Eliminar producto"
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

      {/* MODAL: Crear/Editar Producto */}
      {mostrarModalProducto && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-[#121212] border border-[#1F1F1F] rounded-2xl p-6 w-full max-w-sm">
            <h3 className="text-lg font-bold text-white mb-4">
              {productoEditandoId ? "Editar Producto" : "Nuevo Producto"}
            </h3>

            <form onSubmit={manejarEnvioProducto} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-400 mb-1.5">
                  Nombre *
                </label>
                <input
                  type="text"
                  required
                  value={formularioProducto.nombre}
                  onChange={(e) => actualizarCampoProducto("nombre", e.target.value)}
                  placeholder="Ej: Batido de proteína"
                  className="w-full bg-[#0B0B0B] border border-[#1F1F1F] rounded-lg px-3 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-[#c43232] transition"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1.5">
                    Precio *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="100"
                    required
                    value={formularioProducto.precio}
                    onChange={(e) => actualizarCampoProducto("precio", e.target.value)}
                    placeholder="8000"
                    className="w-full bg-[#0B0B0B] border border-[#1F1F1F] rounded-lg px-3 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-[#c43232] transition"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1.5">
                    Stock
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={formularioProducto.stock}
                    onChange={(e) => actualizarCampoProducto("stock", e.target.value)}
                    placeholder="10"
                    className="w-full bg-[#0B0B0B] border border-[#1F1F1F] rounded-lg px-3 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-[#c43232] transition"
                  />
                </div>
              </div>

              {errorProducto && (
                <p className="text-sm text-[#c43232] bg-[#c43232]/10 border border-[#c43232]/30 rounded-lg px-3 py-2">
                  {errorProducto}
                </p>
              )}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={cerrarModalProducto}
                  className="flex-1 bg-[#1F1F1F] hover:bg-[#2A2A2A] text-white font-bold py-2.5 rounded-xl transition"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardandoProducto}
                  className="flex-1 flex items-center justify-center gap-2 bg-[#c43232] hover:bg-[#c41840] disabled:opacity-60 text-white font-bold py-2.5 rounded-xl transition"
                >
                  {guardandoProducto && <Loader2 size={16} className="animate-spin" />}
                  {guardandoProducto ? "Guardando..." : "Guardar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Confirmación de eliminar producto */}
      {productoAEliminar && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-[#121212] border border-[#1F1F1F] rounded-2xl p-6 w-full max-w-sm">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-full bg-[#c43232]/10 flex items-center justify-center shrink-0">
                <Trash2 size={18} className="text-[#c43232]" />
              </div>
              <h3 className="text-lg font-bold text-white">¿Eliminar producto?</h3>
            </div>
            <p className="text-sm text-gray-400 mb-6">
              Vas a eliminar{" "}
              <span className="text-white font-semibold">
                {productoAEliminar.nombre}
              </span>
              . Esta acción no se puede deshacer.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setProductoAEliminar(null)}
                disabled={eliminandoProducto}
                className="flex-1 bg-[#1F1F1F] hover:bg-[#2A2A2A] text-white font-bold py-2.5 rounded-xl transition disabled:opacity-60"
              >
                Cancelar
              </button>
              <button
                onClick={confirmarEliminarProducto}
                disabled={eliminandoProducto}
                className="flex-1 flex items-center justify-center gap-2 bg-[#c43232] hover:bg-[#c41840] disabled:opacity-60 text-white font-bold py-2.5 rounded-xl transition"
              >
                {eliminandoProducto && <Loader2 size={16} className="animate-spin" />}
                {eliminandoProducto ? "Eliminando..." : "Sí, eliminar"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}