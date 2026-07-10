"use client";

import { useState, useEffect } from "react";
import { supabase } from "../../../lib/supabaseClient";
import Sidebar from "../../components/Sidebar";
import {
  BookUser,
  Plus,
  Loader2,
  X,
  ShoppingCart,
  Wallet,
} from "lucide-react";

/* ------------------------------------------------------------------ */
/* TIPOS                                                               */
/* ------------------------------------------------------------------ */

type Usuario = {
  id: string;
  nombre_completo: string;
};

type Producto = {
  id: string;
  nombre: string;
  precio: number;
  stock: number;
};

type CuentaTienda = {
  id: string;
  usuario_id: string;
  estado: string;
  fecha_apertura: string;
  usuarios: { nombre_completo: string } | null;
};

type CuentaItem = {
  id: string;
  cuenta_id: string;
  cantidad: number;
  precio_unitario: number;
  fecha_agregado: string;
  productos: { nombre: string } | null;
};

type CuentaAbono = {
  id: string;
  cuenta_id: string;
  monto: number;
  metodo_pago: string;
  fecha_abono: string;
};

/* ------------------------------------------------------------------ */
/* HELPERS                                                             */
/* ------------------------------------------------------------------ */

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
    hour: "2-digit",
    minute: "2-digit",
  });
}

/* ------------------------------------------------------------------ */
/* PÁGINA CUENTAS ABIERTAS                                             */
/* ------------------------------------------------------------------ */

export default function PaginaCuentasTienda() {
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [productos, setProductos] = useState<Producto[]>([]);
  const [cuentas, setCuentas] = useState<CuentaTienda[]>([]);
  const [items, setItems] = useState<CuentaItem[]>([]);
  const [abonos, setAbonos] = useState<CuentaAbono[]>([]);
  const [cargando, setCargando] = useState(true);

  // Modal: abrir cuenta nueva
  const [mostrarModalAbrir, setMostrarModalAbrir] = useState(false);
  const [usuarioNuevaCuentaId, setUsuarioNuevaCuentaId] = useState("");
  const [abriendoCuenta, setAbriendoCuenta] = useState(false);
  const [errorAbrirCuenta, setErrorAbrirCuenta] = useState<string | null>(null);

  // Modal: detalle de una cuenta
  const [cuentaSeleccionadaId, setCuentaSeleccionadaId] = useState<string | null>(null);
  const [productoAgregarId, setProductoAgregarId] = useState("");
  const [cantidadAgregar, setCantidadAgregar] = useState("1");
  const [agregandoItem, setAgregandoItem] = useState(false);
  const [errorItem, setErrorItem] = useState<string | null>(null);

  const [montoAbono, setMontoAbono] = useState("");
  const [metodoAbono, setMetodoAbono] = useState("Efectivo");
  const [registrandoAbono, setRegistrandoAbono] = useState(false);
  const [errorAbono, setErrorAbono] = useState<string | null>(null);

  const [cerrandoCuenta, setCerrandoCuenta] = useState(false);
  const [errorCierre, setErrorCierre] = useState<string | null>(null);

  useEffect(() => {
    cargarTodo();
  }, []);

  async function cargarTodo() {
    setCargando(true);
    await Promise.all([cargarUsuarios(), cargarProductos(), cargarCuentas()]);
    setCargando(false);
  }

  async function cargarUsuarios() {
    const { data, error } = await supabase
      .from("usuarios")
      .select("id, nombre_completo")
      .order("nombre_completo", { ascending: true });
    if (error) console.error("Error cargando usuarios:", error.message);
    else if (data) setUsuarios(data as Usuario[]);
  }

  async function cargarProductos() {
    const { data, error } = await supabase
      .from("productos")
      .select("*")
      .order("nombre", { ascending: true });
    if (error) console.error("Error cargando productos:", error.message);
    else if (data) setProductos(data as Producto[]);
  }

  async function cargarCuentas() {
    const { data, error } = await supabase
      .from("cuentas_tienda")
      .select("id, usuario_id, estado, fecha_apertura, usuarios(nombre_completo)")
      .eq("estado", "abierta")
      .order("fecha_apertura", { ascending: true });

    if (error) {
      console.error("Error cargando cuentas:", error.message);
      return;
    }
    const cuentasData = (data as unknown as CuentaTienda[]) ?? [];
    setCuentas(cuentasData);

    const ids = cuentasData.map((c) => c.id);
    if (ids.length === 0) {
      setItems([]);
      setAbonos([]);
      return;
    }

    const [{ data: itemsData, error: errorItems }, { data: abonosData, error: errorAbonos }] =
      await Promise.all([
        supabase
          .from("cuenta_items")
          .select("id, cuenta_id, cantidad, precio_unitario, fecha_agregado, productos(nombre)")
          .in("cuenta_id", ids),
        supabase
          .from("cuenta_abonos")
          .select("id, cuenta_id, monto, metodo_pago, fecha_abono")
          .in("cuenta_id", ids),
      ]);

    if (errorItems) console.error("Error cargando items:", errorItems.message);
    else setItems((itemsData as unknown as CuentaItem[]) ?? []);

    if (errorAbonos) console.error("Error cargando abonos:", errorAbonos.message);
    else setAbonos((abonosData as CuentaAbono[]) ?? []);
  }

  function totalCuenta(cuentaId: string): number {
    return items
      .filter((i) => i.cuenta_id === cuentaId)
      .reduce((suma, i) => suma + i.cantidad * i.precio_unitario, 0);
  }

  function abonadoCuenta(cuentaId: string): number {
    return abonos
      .filter((a) => a.cuenta_id === cuentaId)
      .reduce((suma, a) => suma + Number(a.monto), 0);
  }

  function saldoCuenta(cuentaId: string): number {
    return totalCuenta(cuentaId) - abonadoCuenta(cuentaId);
  }

  /* ---------------- Abrir cuenta nueva ---------------- */

  function abrirModalAbrirCuenta() {
    setUsuarioNuevaCuentaId("");
    setErrorAbrirCuenta(null);
    setMostrarModalAbrir(true);
  }

  async function manejarAbrirCuenta(e: React.FormEvent) {
    e.preventDefault();
    setErrorAbrirCuenta(null);

    if (!usuarioNuevaCuentaId) {
      setErrorAbrirCuenta("Selecciona un usuario.");
      return;
    }

    const yaTiene = cuentas.some((c) => c.usuario_id === usuarioNuevaCuentaId);
    if (yaTiene) {
      setErrorAbrirCuenta("Este usuario ya tiene una cuenta abierta.");
      return;
    }

    setAbriendoCuenta(true);
    const { error } = await supabase.from("cuentas_tienda").insert({
      usuario_id: usuarioNuevaCuentaId,
      estado: "abierta",
    });

    if (error) {
      setErrorAbrirCuenta("No se pudo abrir la cuenta. Intenta de nuevo.");
      setAbriendoCuenta(false);
      return;
    }

    await cargarCuentas();
    setAbriendoCuenta(false);
    setMostrarModalAbrir(false);
  }

  /* ---------------- Detalle de cuenta ---------------- */

  const cuentaSeleccionada = cuentas.find((c) => c.id === cuentaSeleccionadaId) || null;
  const itemsSeleccionados = items.filter((i) => i.cuenta_id === cuentaSeleccionadaId);
  const abonosSeleccionados = abonos.filter((a) => a.cuenta_id === cuentaSeleccionadaId);

  function abrirDetalle(cuentaId: string) {
    setCuentaSeleccionadaId(cuentaId);
    setProductoAgregarId("");
    setCantidadAgregar("1");
    setErrorItem(null);
    setMontoAbono("");
    setErrorAbono(null);
    setErrorCierre(null);
  }

  function cerrarDetalle() {
    setCuentaSeleccionadaId(null);
  }

  async function manejarAgregarItem(e: React.FormEvent) {
    e.preventDefault();
    setErrorItem(null);

    const producto = productos.find((p) => p.id === productoAgregarId);
    const cantidad = parseInt(cantidadAgregar);

    if (!producto) {
      setErrorItem("Selecciona un producto.");
      return;
    }
    if (!cantidad || cantidad <= 0) {
      setErrorItem("Ingresa una cantidad válida.");
      return;
    }
    if (cantidad > producto.stock) {
      setErrorItem(`Stock insuficiente. Solo quedan ${producto.stock} unidades.`);
      return;
    }

    setAgregandoItem(true);

    const { error: errorInsert } = await supabase.from("cuenta_items").insert({
      cuenta_id: cuentaSeleccionadaId,
      producto_id: producto.id,
      cantidad,
      precio_unitario: producto.precio,
    });

    if (errorInsert) {
      setErrorItem("No se pudo agregar el producto. Intenta de nuevo.");
      setAgregandoItem(false);
      return;
    }

    await supabase
      .from("productos")
      .update({ stock: producto.stock - cantidad })
      .eq("id", producto.id);

    await Promise.all([cargarProductos(), cargarCuentas()]);
    setProductoAgregarId("");
    setCantidadAgregar("1");
    setAgregandoItem(false);
  }

  async function manejarRegistrarAbono(e: React.FormEvent) {
    e.preventDefault();
    setErrorAbono(null);

    const monto = parseFloat(montoAbono);
    if (!monto || monto <= 0) {
      setErrorAbono("Ingresa un monto válido.");
      return;
    }

    setRegistrandoAbono(true);

    const { error } = await supabase.from("cuenta_abonos").insert({
      cuenta_id: cuentaSeleccionadaId,
      monto,
      metodo_pago: metodoAbono,
    });

    if (error) {
      setErrorAbono("No se pudo registrar el abono. Intenta de nuevo.");
      setRegistrandoAbono(false);
      return;
    }

    await cargarCuentas();
    setMontoAbono("");
    setRegistrandoAbono(false);
  }

  async function manejarCerrarCuenta() {
    if (!cuentaSeleccionadaId) return;
    setErrorCierre(null);

    const saldoPendiente = saldoCuenta(cuentaSeleccionadaId);
    if (saldoPendiente > 0) {
      setErrorCierre(
        `Esta cuenta tiene un saldo pendiente de ${formatearMoneda(saldoPendiente)}. Registra el abono completo antes de cerrarla.`
      );
      return;
    }

    setCerrandoCuenta(true);

    // Registra cada producto anotado como una venta oficial en el historial
    const { data: itemsCompletos, error: errorItemsCompletos } = await supabase
      .from("cuenta_items")
      .select("producto_id, cantidad, precio_unitario, fecha_agregado")
      .eq("cuenta_id", cuentaSeleccionadaId);

    if (errorItemsCompletos) {
      console.error("Error leyendo items para cerrar cuenta:", errorItemsCompletos.message);
    } else if (itemsCompletos && itemsCompletos.length > 0) {
      const { error: errorVentas } = await supabase.from("ventas_tienda").insert(
        itemsCompletos.map((i) => ({
          producto_id: i.producto_id,
          cantidad: i.cantidad,
          precio_unitario: i.precio_unitario,
          fecha_venta: i.fecha_agregado,
        }))
      );
      if (errorVentas) {
        console.error("Error registrando ventas al cerrar cuenta:", errorVentas.message);
      }
    }

    const { error } = await supabase
      .from("cuentas_tienda")
      .update({ estado: "cerrada", fecha_cierre: new Date().toISOString() })
      .eq("id", cuentaSeleccionadaId);

    if (error) {
      console.error("Error cerrando cuenta:", error.message);
    }

    await cargarCuentas();
    setCerrandoCuenta(false);
    cerrarDetalle();
  }

  const usuariosSinCuenta = usuarios.filter(
    (u) => !cuentas.some((c) => c.usuario_id === u.id)
  );

  return (
    <div className="flex min-h-screen bg-[#0B0B0B] text-white">
      <Sidebar />

      <main className="flex-1 p-8 overflow-y-auto">
        <div className="flex items-center justify-between mb-8">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <BookUser size={22} className="text-[#c43232]" />
              <h1 className="text-3xl font-black text-white">Cuentas Abiertas</h1>
            </div>
            <p className="text-gray-500 text-sm">
              Anota productos a la cuenta de un usuario y cóbralos después.
            </p>
          </div>
          <button
            onClick={abrirModalAbrirCuenta}
            className="flex items-center gap-2 bg-[#c43232] hover:bg-[#c41840] text-white font-bold px-5 py-3 rounded-xl transition"
          >
            <Plus size={18} /> Abrir Cuenta
          </button>
        </div>

        {cargando && (
          <p className="flex items-center justify-center gap-2 text-sm text-gray-500 py-10">
            <Loader2 size={16} className="animate-spin" /> Cargando cuentas...
          </p>
        )}

        {!cargando && cuentas.length === 0 && (
          <p className="text-sm text-gray-600 py-10 text-center">
            No hay cuentas abiertas en este momento.
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {!cargando &&
            cuentas.map((c) => {
              const total = totalCuenta(c.id);
              const abonado = abonadoCuenta(c.id);
              const saldo = saldoCuenta(c.id);
              return (
                <button
                  key={c.id}
                  onClick={() => abrirDetalle(c.id)}
                  className="text-left bg-[#121212] border border-[#1F1F1F] hover:border-[#c43232] rounded-2xl p-5 transition"
                >
                  <h3 className="font-bold text-white mb-3">
                    {c.usuarios?.nombre_completo ?? "Usuario"}
                  </h3>
                  <div className="space-y-1 text-sm">
                    <div className="flex justify-between text-gray-400">
                      <span>Total:</span>
                      <span>{formatearMoneda(total)}</span>
                    </div>
                    <div className="flex justify-between text-gray-400">
                      <span>Abonado:</span>
                      <span>{formatearMoneda(abonado)}</span>
                    </div>
                    <div className="flex justify-between font-bold pt-1 border-t border-[#1F1F1F] mt-1">
                      <span className="text-white">Saldo:</span>
                      <span className={saldo > 0 ? "text-[#c43232]" : "text-emerald-400"}>
                        {formatearMoneda(saldo)}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
        </div>
      </main>

      {/* MODAL: Abrir cuenta nueva */}
      {mostrarModalAbrir && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-[#121212] border border-[#1F1F1F] rounded-2xl p-6 w-full max-w-sm">
            <h3 className="text-lg font-bold text-white mb-4">Abrir Cuenta</h3>

            <form onSubmit={manejarAbrirCuenta} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-400 mb-1.5">
                  Usuario
                </label>
                <select
                  value={usuarioNuevaCuentaId}
                  onChange={(e) => setUsuarioNuevaCuentaId(e.target.value)}
                  className="w-full bg-[#0B0B0B] border border-[#1F1F1F] rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none focus:border-[#c43232] transition"
                >
                  <option value="">Selecciona un usuario...</option>
                  {usuariosSinCuenta.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.nombre_completo}
                    </option>
                  ))}
                </select>
              </div>

              {errorAbrirCuenta && (
                <p className="text-sm text-[#c43232] bg-[#c43232]/10 border border-[#c43232]/30 rounded-lg px-3 py-2">
                  {errorAbrirCuenta}
                </p>
              )}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setMostrarModalAbrir(false)}
                  className="flex-1 bg-[#1F1F1F] hover:bg-[#2A2A2A] text-white font-bold py-2.5 rounded-xl transition"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={abriendoCuenta}
                  className="flex-1 flex items-center justify-center gap-2 bg-[#c43232] hover:bg-[#c41840] disabled:opacity-60 text-white font-bold py-2.5 rounded-xl transition"
                >
                  {abriendoCuenta && <Loader2 size={16} className="animate-spin" />}
                  {abriendoCuenta ? "Abriendo..." : "Abrir"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Detalle de cuenta */}
      {cuentaSeleccionada && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-[#121212] border border-[#1F1F1F] rounded-2xl p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-lg font-bold text-white">
                {cuentaSeleccionada.usuarios?.nombre_completo}
              </h3>
              <button
                onClick={cerrarDetalle}
                className="text-gray-500 hover:text-white transition"
              >
                <X size={20} />
              </button>
            </div>
            <p className="text-xs text-gray-500 mb-5">
              Abierta el {formatearFechaCorta(cuentaSeleccionada.fecha_apertura)}
            </p>

            {/* Resumen */}
            <div className="bg-[#0B0B0B] border border-[#1F1F1F] rounded-xl p-4 mb-5 space-y-1 text-sm">
              <div className="flex justify-between text-gray-400">
                <span>Total consumido:</span>
                <span>{formatearMoneda(totalCuenta(cuentaSeleccionada.id))}</span>
              </div>
              <div className="flex justify-between text-gray-400">
                <span>Total abonado:</span>
                <span>{formatearMoneda(abonadoCuenta(cuentaSeleccionada.id))}</span>
              </div>
              <div className="flex justify-between font-bold pt-1 border-t border-[#1F1F1F] mt-1">
                <span className="text-white">Saldo pendiente:</span>
                <span
                  className={
                    saldoCuenta(cuentaSeleccionada.id) > 0
                      ? "text-[#c43232]"
                      : "text-emerald-400"
                  }
                >
                  {formatearMoneda(saldoCuenta(cuentaSeleccionada.id))}
                </span>
              </div>
            </div>

            {/* Agregar producto */}
            <div className="mb-5">
              <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">
                <ShoppingCart size={14} /> Anotar Producto
              </h4>
              <form onSubmit={manejarAgregarItem} className="flex gap-2">
                <select
                  value={productoAgregarId}
                  onChange={(e) => setProductoAgregarId(e.target.value)}
                  className="flex-1 bg-[#0B0B0B] border border-[#1F1F1F] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-[#c43232] transition"
                >
                  <option value="">Producto...</option>
                  {productos.map((p) => (
                    <option key={p.id} value={p.id} disabled={p.stock === 0}>
                      {p.nombre} — {formatearMoneda(p.precio)}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min="1"
                  value={cantidadAgregar}
                  onChange={(e) => setCantidadAgregar(e.target.value)}
                  className="w-16 bg-[#0B0B0B] border border-[#1F1F1F] rounded-lg px-2 py-2 text-sm text-white text-center focus:outline-none focus:border-[#c43232] transition"
                />
                <button
                  type="submit"
                  disabled={agregandoItem}
                  className="bg-[#c43232] hover:bg-[#c41840] disabled:opacity-60 text-white font-bold px-4 rounded-lg transition"
                >
                  {agregandoItem ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
                </button>
              </form>
              {errorItem && (
                <p className="text-xs text-[#c43232] mt-2">{errorItem}</p>
              )}

              <div className="mt-3 flex flex-col divide-y divide-[#1F1F1F] max-h-32 overflow-y-auto">
                {itemsSeleccionados.map((i) => (
                  <div key={i.id} className="flex justify-between py-1.5 text-sm">
                    <span className="text-gray-300">
                      {i.cantidad}x {i.productos?.nombre}
                    </span>
                    <span className="text-gray-500">
                      {formatearMoneda(i.cantidad * i.precio_unitario)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Registrar abono */}
            <div className="mb-5">
              <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">
                <Wallet size={14} /> Registrar Abono
              </h4>
              <form onSubmit={manejarRegistrarAbono} className="flex gap-2">
                <input
                  type="number"
                  min="0"
                  step="100"
                  value={montoAbono}
                  onChange={(e) => setMontoAbono(e.target.value)}
                  placeholder="Monto"
                  className="flex-1 bg-[#0B0B0B] border border-[#1F1F1F] rounded-lg px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-[#c43232] transition"
                />
                <select
                  value={metodoAbono}
                  onChange={(e) => setMetodoAbono(e.target.value)}
                  className="bg-[#0B0B0B] border border-[#1F1F1F] rounded-lg px-2 py-2 text-sm text-white focus:outline-none focus:border-[#c43232] transition"
                >
                  <option value="Efectivo">Efectivo</option>
                  <option value="Transferencia">Transferencia</option>
                  <option value="Tarjeta">Tarjeta</option>
                  <option value="Nequi/Daviplata">Nequi/Daviplata</option>
                </select>
                <button
                  type="submit"
                  disabled={registrandoAbono}
                  className="bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white font-bold px-4 rounded-lg transition"
                >
                  {registrandoAbono ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
                </button>
              </form>
              {errorAbono && (
                <p className="text-xs text-[#c43232] mt-2">{errorAbono}</p>
              )}

              <div className="mt-3 flex flex-col divide-y divide-[#1F1F1F] max-h-24 overflow-y-auto">
                {abonosSeleccionados.map((a) => (
                  <div key={a.id} className="flex justify-between py-1.5 text-sm">
                    <span className="text-gray-300">
                      {formatearFechaCorta(a.fecha_abono)} · {a.metodo_pago}
                    </span>
                    <span className="text-emerald-400 font-semibold">
                      {formatearMoneda(a.monto)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {errorCierre && (
              <p className="text-sm text-[#c43232] bg-[#c43232]/10 border border-[#c43232]/30 rounded-lg px-3 py-2 mb-3">
                {errorCierre}
              </p>
            )}

            <button
              onClick={manejarCerrarCuenta}
              disabled={cerrandoCuenta}
              className="w-full flex items-center justify-center gap-2 bg-[#1F1F1F] hover:bg-[#2A2A2A] disabled:opacity-60 text-white font-bold py-2.5 rounded-xl transition"
            >
              {cerrandoCuenta && <Loader2 size={16} className="animate-spin" />}
              {cerrandoCuenta ? "Cerrando..." : "Cerrar Cuenta"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}