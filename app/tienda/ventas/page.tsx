"use client";

import { useState, useEffect } from "react";
import { supabase } from "../../../lib/supabaseClient";
import Sidebar from "../../components/Sidebar";
import { Receipt, Loader2 } from "lucide-react";

type Producto = {
  id: string;
  nombre: string;
  precio: number;
  stock: number;
};

type VentaTienda = {
  id: string;
  cantidad: number;
  precio_unitario: number;
  fecha_venta: string;
  productos: { nombre: string } | null;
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

export default function PaginaVentasTienda() {
  const [productos, setProductos] = useState<Producto[]>([]);
  const [cargandoProductos, setCargandoProductos] = useState(true);

  const [ventas, setVentas] = useState<VentaTienda[]>([]);
  const [cargandoVentas, setCargandoVentas] = useState(true);

  // Mes que se está consultando en el historial, formato "YYYY-MM"
  const [mesSeleccionado, setMesSeleccionado] = useState(() => {
    const hoy = new Date();
    return `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}`;
  });

  const [productoVentaId, setProductoVentaId] = useState("");
  const [cantidadVenta, setCantidadVenta] = useState("1");
  const [registrandoVenta, setRegistrandoVenta] = useState(false);
  const [errorVenta, setErrorVenta] = useState<string | null>(null);

  useEffect(() => {
    cargarProductos();
  }, []);

  useEffect(() => {
    cargarVentas(mesSeleccionado);
  }, [mesSeleccionado]);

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

  async function cargarVentas(mes: string) {
    setCargandoVentas(true);

    const [anio, mesNumero] = mes.split("-").map(Number);
    const inicioMes = new Date(anio, mesNumero - 1, 1).toISOString();
    const inicioMesSiguiente = new Date(anio, mesNumero, 1).toISOString();

    const { data, error } = await supabase
      .from("ventas_tienda")
      .select("id, cantidad, precio_unitario, fecha_venta, productos(nombre)")
      .gte("fecha_venta", inicioMes)
      .lt("fecha_venta", inicioMesSiguiente)
      .order("fecha_venta", { ascending: false });

    if (error) {
      console.error("Error cargando ventas:", error.message);
    } else if (data) {
      setVentas(data as unknown as VentaTienda[]);
    }
    setCargandoVentas(false);
  }

  async function registrarVenta(e: React.FormEvent) {
    e.preventDefault();
    setErrorVenta(null);

    const producto = productos.find((p) => p.id === productoVentaId);
    const cantidad = parseInt(cantidadVenta);

    if (!producto) {
      setErrorVenta("Selecciona un producto.");
      return;
    }
    if (!cantidad || cantidad <= 0) {
      setErrorVenta("Ingresa una cantidad válida.");
      return;
    }
    if (cantidad > producto.stock) {
      setErrorVenta(`Stock insuficiente. Solo quedan ${producto.stock} unidades.`);
      return;
    }

    setRegistrandoVenta(true);

    const { error: errorVentaInsert } = await supabase.from("ventas_tienda").insert({
      producto_id: producto.id,
      cantidad,
      precio_unitario: producto.precio,
    });

    if (errorVentaInsert) {
      setErrorVenta("No se pudo registrar la venta. Intenta de nuevo.");
      setRegistrandoVenta(false);
      return;
    }

    const { error: errorStock } = await supabase
      .from("productos")
      .update({ stock: producto.stock - cantidad })
      .eq("id", producto.id);

    if (errorStock) {
      console.error("Venta registrada, pero no se pudo actualizar el stock:", errorStock.message);
    }

    await cargarProductos();
    await cargarVentas(mesSeleccionado);
    setProductoVentaId("");
    setCantidadVenta("1");
    setRegistrandoVenta(false);
  }

  const totalVentas = ventas.reduce(
    (suma, v) => suma + v.cantidad * v.precio_unitario,
    0
  );

  return (
    <div className="flex min-h-screen bg-[#0B0B0B] text-white">
      <Sidebar />

      <main className="flex-1 p-8 overflow-y-auto">
        <div className="flex items-center gap-2 mb-2">
          <Receipt size={22} className="text-[#c43232]" />
          <h1 className="text-3xl font-black text-white">Ventas Tienda</h1>
        </div>
        <p className="text-gray-500 text-sm mb-8">
          Registra una venta y consulta el historial.
        </p>

       <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* REGISTRAR VENTA */}
          <div className="bg-[#121212] border border-[#1F1F1F] rounded-2xl p-5 h-fit">
            <h2 className="text-white font-bold text-sm uppercase tracking-wider mb-4">
              Registrar Venta
            </h2>

            <form onSubmit={registrarVenta} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-400 mb-1.5">
                  Producto
                </label>
                <select
                  value={productoVentaId}
                  onChange={(e) => setProductoVentaId(e.target.value)}
                  className="w-full bg-[#0B0B0B] border border-[#1F1F1F] rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none focus:border-[#c43232] transition"
                >
                  <option value="">Selecciona un producto...</option>
                  {productos.map((p) => (
                    <option key={p.id} value={p.id} disabled={p.stock === 0}>
                      {p.nombre} — {formatearMoneda(p.precio)}{" "}
                      {p.stock === 0 ? "(sin stock)" : `(${p.stock} disp.)`}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-400 mb-1.5">
                  Cantidad
                </label>
                <input
                  type="number"
                  min="1"
                  value={cantidadVenta}
                  onChange={(e) => setCantidadVenta(e.target.value)}
                  className="w-full bg-[#0B0B0B] border border-[#1F1F1F] rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none focus:border-[#c43232] transition"
                />
              </div>

              {errorVenta && (
                <p className="text-sm text-[#c43232] bg-[#c43232]/10 border border-[#c43232]/30 rounded-lg px-3 py-2">
                  {errorVenta}
                </p>
              )}

              <button
                type="submit"
                disabled={registrandoVenta}
                className="w-full flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white font-bold py-2.5 rounded-xl transition"
              >
                {registrandoVenta && <Loader2 size={16} className="animate-spin" />}
                {registrandoVenta ? "Registrando..." : "Registrar Venta"}
              </button>
            </form>
          </div>

          {/* HISTORIAL DE VENTAS */}
          <div className="lg:col-span-3 bg-[#121212] border border-[#1F1F1F] rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
              <h2 className="text-white font-bold text-sm uppercase tracking-wider">
                Historial de Ventas
              </h2>
              <div className="flex items-center gap-3">
                <input
                  type="month"
                  value={mesSeleccionado}
                  onChange={(e) => setMesSeleccionado(e.target.value)}
                  className="bg-[#0B0B0B] border border-[#1F1F1F] rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-[#c43232] transition [color-scheme:dark]"
                />
                {!cargandoVentas && (
                  <span className="text-sm font-bold text-emerald-400">
                    Total: {formatearMoneda(totalVentas)}
                  </span>
                )}
              </div>
            </div>

            {cargandoVentas && (
              <p className="flex items-center justify-center gap-2 text-sm text-gray-500 py-10">
                <Loader2 size={16} className="animate-spin" /> Cargando ventas...
              </p>
            )}

            {!cargandoVentas && ventas.length === 0 && (
              <p className="text-sm text-gray-600 py-10 text-center">
                Aún no hay ventas registradas.
              </p>
            )}

            {!cargandoVentas && ventas.length > 0 && (
              <div className="max-h-[500px] overflow-y-auto">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-[#121212]">
                    <tr className="border-b border-[#1F1F1F] text-left text-gray-500 text-xs uppercase tracking-wider">
                      <th className="px-3 py-2">Producto</th>
                      <th className="px-3 py-2">Cantidad</th>
                      <th className="px-3 py-2">Fecha</th>
                      <th className="px-3 py-2 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1F1F1F]">
                    {ventas.map((v) => (
                      <tr key={v.id} className="hover:bg-[#1a1a1a] transition">
                        <td className="px-3 py-2.5 font-semibold text-white">
                          {v.productos?.nombre ?? "Producto eliminado"}
                        </td>
                        <td className="px-3 py-2.5 text-gray-400">{v.cantidad}</td>
                        <td className="px-3 py-2.5 text-gray-400">
                          {formatearFechaCorta(v.fecha_venta)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-bold text-emerald-400">
                          {formatearMoneda(v.cantidad * v.precio_unitario)}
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
   </div>
  );
}