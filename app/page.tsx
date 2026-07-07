"use client";

import { useState, useEffect } from "react";
import { supabase } from "../lib/supabaseClient";
import {
  Calendar,
  Users,
  DollarSign,
  Bell,
  Search,
  Plus,
  MessageCircle,
  AlertTriangle,
  FileDown,
  Loader2,
  Pencil,
  Trash2,
} from "lucide-react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";

/* ------------------------------------------------------------------ */
/* DATOS DE PRUEBA (mock) — reemplazar luego por fetch a tu API/BD     */
/* ------------------------------------------------------------------ */

const datosIngresos = [
  { mes: "Ene", ingresos: 1900 },
  { mes: "Feb", ingresos: 1500 },
  { mes: "Mar", ingresos: 1500 },
  { mes: "Abr", ingresos: 2400 },
  { mes: "May", ingresos: 3200 },
  { mes: "Jun", ingresos: 2800 },
];

const alertasVencimiento = [
  { id: 1, nombre: "Marcos L.", restante: "Vence hoy", urgencia: "alta" },
  { id: 2, nombre: "Sofía P.", restante: "En 2 días", urgencia: "media" },
  { id: 3, nombre: "Alejandra G.", restante: "En 3 días", urgencia: "media" },
];

const transacciones = [
  { id: 1, fecha: "1/2026", monto: "$50", metodo: "Efectivo", cliente: "Alejandro G." },
  { id: 2, fecha: "1/2026", monto: "$50", metodo: "Efectivo", cliente: "Alejandro G." },
  { id: 3, fecha: "1/2026", monto: "$50", metodo: "Efectivo", cliente: "Alejandro G." },
];

/* ------------------------------------------------------------------ */
/* COMPONENTES PEQUEÑOS                                                */
/* ------------------------------------------------------------------ */

function StatCard({
  label,
  value,
  icon,
  destacado = false,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  destacado?: boolean;
}) {
  return (
    <div
      className={`rounded-2xl p-5 flex flex-col gap-3 border ${
        destacado
          ? "bg-[#c43232]/10 border-[#c43232]/40"
          : "bg-[#121212] border-[#1F1F1F]"
      }`}
    >
      <div className="flex items-center justify-between">
        <span
          className={`text-sm font-medium ${
            destacado ? "text-[#c43232]" : "text-gray-400"
          }`}
        >
          {label}
        </span>
        <span className={destacado ? "text-[#c43232]" : "text-gray-500"}>
          {icon}
        </span>
      </div>
      <span
        className={`text-3xl font-black ${
          destacado ? "text-[#c43232]" : "text-white"
        }`}
      >
        {value}
      </span>
    </div>
  );
}

function Panel({
  title,
  icon,
  children,
  action,
}: {
  title: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="bg-[#121212] border border-[#1F1F1F] rounded-2xl p-5 flex flex-col gap-4 h-full">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-white font-bold text-sm uppercase tracking-wider">
          {icon}
          {title}
        </h2>
        {action}
      </div>
      {children}
    </div>
  );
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

/* ------------------------------------------------------------------ */
/* TIPOS                                                               */
/* ------------------------------------------------------------------ */

type Usuario = {
  id: string;
  nombre_completo: string;
  numero_documento: string;
  telefono: string | null;
  plan: string;
  fecha_inicio: string;
  fecha_vencimiento: string;
  estado: string;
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

const formularioVacio: FormularioUsuario = {
  nombre_completo: "",
  numero_documento: "",
  telefono: "",
  plan: "Pase Libre",
  fecha_inicio: "",
  fecha_vencimiento: "",
  metodo_pago: "Efectivo",
  monto: "",
};

/* ------------------------------------------------------------------ */
/* DASHBOARD PRINCIPAL                                                 */
/* ------------------------------------------------------------------ */

export default function Dashboard() {
  const [mostrarModal, setMostrarModal] = useState(false);
  const [busqueda, setBusqueda] = useState("");

  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [cargandoUsuarios, setCargandoUsuarios] = useState(true);

  const [formulario, setFormulario] = useState<FormularioUsuario>(formularioVacio);
  const [guardando, setGuardando] = useState(false);
  const [errorFormulario, setErrorFormulario] = useState<string | null>(null);

  // null = modo "crear nuevo". Si tiene un id, estamos editando ese usuario.
  const [usuarioEditandoId, setUsuarioEditandoId] = useState<string | null>(null);

  // Id del usuario que se está por eliminar (controla el popup de confirmación)
  const [usuarioAEliminar, setUsuarioAEliminar] = useState<Usuario | null>(null);
  const [eliminando, setEliminando] = useState(false);

  // Ingresos del mes actual, calculados desde la tabla "pagos"
  const [ingresosMes, setIngresosMes] = useState<number>(0);
  const [cargandoIngresos, setCargandoIngresos] = useState(true);

  // Carga inicial: usuarios + ingresos del mes
  useEffect(() => {
    cargarUsuarios();
    cargarIngresosMes();
  }, []);

  async function cargarIngresosMes() {
    setCargandoIngresos(true);

    // Calculamos el primer y último día del mes actual en formato YYYY-MM-DD
    const ahora = new Date();
    const primerDia = new Date(ahora.getFullYear(), ahora.getMonth(), 1)
      .toISOString()
      .split("T")[0];
    const primerDiaSiguienteMes = new Date(
      ahora.getFullYear(),
      ahora.getMonth() + 1,
      1
    )
      .toISOString()
      .split("T")[0];

    const { data, error } = await supabase
      .from("pagos")
      .select("monto")
      .gte("fecha_pago", primerDia)
      .lt("fecha_pago", primerDiaSiguienteMes);

    if (error) {
      console.error("Error cargando ingresos del mes:", error.message);
    } else if (data) {
      const total = (data as { monto: number }[]).reduce(
        (suma, p) => suma + Number(p.monto),
        0
      );
      setIngresosMes(total);
    }
    setCargandoIngresos(false);
  }

  async function cargarUsuarios() {
    setCargandoUsuarios(true);
    const { data, error } = await supabase
      .from("usuarios")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error cargando usuarios:", error.message);
    } else if (data) {
      setUsuarios(data as Usuario[]);
    }
    setCargandoUsuarios(false);
  }

  function actualizarCampo(campo: keyof FormularioUsuario, valor: string) {
    setFormulario((prev) => ({ ...prev, [campo]: valor }));
  }

  // Abre el modal en modo "crear" (formulario vacío)
  function abrirModalCrear() {
    setUsuarioEditandoId(null);
    setFormulario(formularioVacio);
    setErrorFormulario(null);
    setMostrarModal(true);
  }

  // Abre el modal en modo "editar", precargado con los datos del usuario
  function abrirModalEditar(u: Usuario) {
    setUsuarioEditandoId(u.id);
    setFormulario({
      nombre_completo: u.nombre_completo,
      numero_documento: u.numero_documento,
      telefono: u.telefono || "",
      plan: u.plan,
      fecha_inicio: u.fecha_inicio,
      fecha_vencimiento: u.fecha_vencimiento,
      metodo_pago: "Efectivo",
      monto: "",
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

    setGuardando(true);

    if (usuarioEditandoId) {
      // ---------- MODO EDITAR: update sobre el usuario existente ----------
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

      // Si además se ingresó un monto, registramos un pago nuevo asociado
      if (formulario.monto) {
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
    } else {
      // ---------- MODO CREAR: insert de un usuario nuevo ----------
      const { data: nuevoUsuario, error: errorUsuario } = await supabase
        .from("usuarios")
        .insert({
          nombre_completo: formulario.nombre_completo,
          numero_documento: formulario.numero_documento,
          telefono: formulario.telefono || null,
          plan: formulario.plan,
          fecha_inicio: formulario.fecha_inicio,
          fecha_vencimiento: formulario.fecha_vencimiento,
          estado: "Activa",
        })
        .select()
        .single();

      if (errorUsuario || !nuevoUsuario) {
        setErrorFormulario(
          errorUsuario?.message.includes("duplicate")
            ? "Ya existe un usuario con ese número de documento."
            : "No se pudo guardar el usuario. Intenta de nuevo."
        );
        setGuardando(false);
        return;
      }

      if (formulario.monto) {
        const { error: errorPago } = await supabase.from("pagos").insert({
          usuario_id: nuevoUsuario.id,
          monto: parseFloat(formulario.monto),
          metodo_pago: formulario.metodo_pago,
          fecha_pago: formulario.fecha_inicio,
        });
        if (errorPago) {
          console.error("Usuario creado, pero el pago falló:", errorPago.message);
        }
      }
    }

    await cargarUsuarios();
    await cargarIngresosMes();
    setFormulario(formularioVacio);
    setGuardando(false);
    cerrarModal();
  }

  // Confirma y ejecuta el borrado del usuario seleccionado
  async function confirmarEliminar() {
    if (!usuarioAEliminar) return;
    setEliminando(true);

    const { error } = await supabase
      .from("usuarios")
      .delete()
      .eq("id", usuarioAEliminar.id);

    if (error) {
      console.error("Error eliminando usuario:", error.message);
    }

    await cargarUsuarios();
    await cargarIngresosMes();
    setEliminando(false);
    setUsuarioAEliminar(null);
  }

  const usuariosFiltrados = usuarios.filter((u) =>
    u.nombre_completo.toLowerCase().includes(busqueda.toLowerCase())
  );

  // ----- Stats calculadas en tiempo real a partir de los datos cargados -----
  const usuariosActivos = usuarios.filter((u) => u.estado === "Activa").length;

  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const enSieteDias = new Date(hoy);
  enSieteDias.setDate(hoy.getDate() + 7);

  const proximosAVencer = usuarios.filter((u) => {
    const fechaVenc = new Date(u.fecha_vencimiento + "T00:00:00");
    return fechaVenc >= hoy && fechaVenc <= enSieteDias;
  }).length;

  const ingresosMesFormateado = ingresosMes.toLocaleString("es-CO", {
    style: "currency",
    currency: "COP",
    minimumFractionDigits: 0,
  });

  return (
    <div className="flex min-h-screen bg-[#0B0B0B] text-white">
      {/* 1. BARRA LATERAL (Sidebar) */}
      <aside className="w-64 bg-[#121212] border-r border-[#1F1F1F] flex flex-col justify-between">
        <div>
          {/* Banner del logo: imagen completa, sin recortar, ancho del sidebar */}
          <div className="relative mb-6">
          <img
            src="/fondoRoarLogo.png"
            alt="ROAR Control Panel"
            className="block w-full"
            style={{ display: "block", width: "100%", height: "auto" }}
          />
          {/* Degradado que mezcla el final de la imagen con el fondo del sidebar */}
          <div
            className="absolute bottom-0 left-0 w-full h-16 pointer-events-none"
            style={{
              background: "linear-gradient(to bottom, transparent, #121212)",
            }}
          />
          <span className="block text-center text-lg font-mono text-[#c43232] tracking-wider font-bold uppercase pt-2 pb-5 -mt-1 relative ">
          Control Panel
          </span>
    </div>

          <nav className="space-y-2 px-6">
            <a
              href="#"
              className="flex items-center gap-3 px-4 py-3 bg-[#c43232] text-white rounded-xl font-bold transition"
            >
              <Calendar size={20} /> Vista Principal
            </a>
            <a
              href="#"
              className="flex items-center gap-3 px-4 py-3 text-gray-400 hover:bg-[#1F1F1F] hover:text-white rounded-xl transition"
            >
              <Users size={20} /> La Manada (Usuarios)
            </a>
            <a
              href="#"
              className="flex items-center gap-3 px-4 py-3 text-gray-400 hover:bg-[#1F1F1F] hover:text-white rounded-xl transition"
            >
              <DollarSign size={20} /> Trazabilidad de Pagos
            </a>
          </nav>
        </div>

        <p className="text-[10px] text-gray-600 italic text-center px-6 pb-6">
          El miedo huye cuando ruge el león
        </p>
      </aside>

      {/* CONTENIDO PRINCIPAL */}
      <main
        className="flex-1 p-8 overflow-y-auto relative bg-cover bg-center bg-no-repeat bg-fixed"
        style={{ backgroundImage: "url('/fondoRoar.png')" }}
      >
        {/* Overlay oscuro suave, solo para que el texto se lea sin tapar la imagen */}
        <div className="absolute inset-0 bg-[#0B0B0B]/50 pointer-events-none" />

        {/* Todo el contenido va dentro de este wrapper, por encima del overlay */}
        <div className="relative z-10">
        {/* HEADER */}
        <div className="flex items-start justify-between mb-8">
          <div>
            <h1 className="text-3xl font-black text-white">
              Roar Box  - Dashboard
            </h1>
            <p className="text-gray-500 text-sm mt-1">
              Jamundí, Valle del Cauca · 1 de Junio, 2026
            </p>
          </div>
          <button
            onClick={abrirModalCrear}
            className="flex items-center gap-2 bg-[#c43232] hover:bg-[#c41840] text-white font-bold px-5 py-3 rounded-xl transition shadow-[0_0_20px_rgba(225,29,72,0.25)]"
          >
            <Plus size={18} /> Añadir Usuario
          </button>
        </div>

        {/* FILA DE STATS */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-6">
          <StatCard
            label="Usuarios Activos"
            value={cargandoUsuarios ? "..." : String(usuariosActivos)}
            icon={<Users size={20} />}
          />
          <StatCard label="Asistencia Hoy" value="0" icon={<Calendar size={20} />} />
          <StatCard
            label="Ingresos Mes"
            value={cargandoIngresos ? "..." : ingresosMesFormateado}
            icon={<DollarSign size={20} />}
          />
          <StatCard
            label="Próximos a Vencer (7 días)"
            value={cargandoUsuarios ? "..." : String(proximosAVencer)}
            icon={<Bell size={20} />}
            destacado
          />
        </div>

        {/* GRILLA DE 4 CUADRANTES */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* CUADRANTE 1: Gestión de usuarios (La Manada) */}
          <Panel
            title="Gestión de Usuarios (La Manada)"
            icon={<Users size={16} className="text-[#c43232]" />}
            action={
              <button
                onClick={abrirModalCrear}
                className="bg-[#c43232] hover:bg-[#c43232] rounded-lg p-1.5 transition"
              >
                <Plus size={16} />
              </button>
            }
          >
            <div className="relative">
              <Search
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500"
              />
              <input
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar 'león'..."
                className="w-full bg-[#0B0B0B] border border-[#1F1F1F] rounded-lg pl-9 pr-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-[#c43232] transition"
              />
            </div>

            <div className="flex flex-col divide-y divide-[#1F1F1F]">
              {cargandoUsuarios && (
                <p className="flex items-center justify-center gap-2 text-sm text-gray-500 py-6">
                  <Loader2 size={16} className="animate-spin" /> Cargando la
                  manada...
                </p>
              )}

              {!cargandoUsuarios &&
                usuariosFiltrados.map((u) => (
                  <div
                    key={u.id}
                    className="group flex items-center justify-between py-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 shrink-0 rounded-full bg-[#1F1F1F] flex items-center justify-center text-xs font-bold text-gray-400">
                        {u.nombre_completo
                          .split(" ")
                          .map((n) => n[0])
                          .slice(0, 2)
                          .join("")}
                      </div>
                      <div className="flex flex-col min-w-0">
                        <span className="text-sm font-semibold text-white truncate">
                          {u.nombre_completo}
                        </span>
                        <span className="text-xs text-gray-500">{u.plan}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <EstadoBadge estado={u.estado} />

                      {/* Acciones: aparecen siempre en móvil, con hover en desktop */}
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => abrirModalEditar(u)}
                          title="Editar usuario"
                          className="p-1.5 rounded-lg text-gray-500 hover:text-white hover:bg-[#1F1F1F] transition"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          onClick={() => setUsuarioAEliminar(u)}
                          title="Eliminar usuario"
                          className="p-1.5 rounded-lg text-gray-500 hover:text-[#c43232] hover:bg-[#c43232]/10 transition"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}

              {!cargandoUsuarios && usuariosFiltrados.length === 0 && (
                <p className="text-sm text-gray-600 py-4 text-center">
                  No se encontraron usuarios.
                </p>
              )}
            </div>
          </Panel>

          {/* CUADRANTE 2: Alertas de Vencimiento */}
          <Panel
            title="Alertas de Vencimiento Críticas"
            icon={<AlertTriangle size={16} className="text-[#c43232]" />}
          >
            <div className="flex flex-col gap-3">
              {alertasVencimiento.map((a) => (
                <div
                  key={a.id}
                  className="flex items-center justify-between bg-[#0B0B0B] border border-[#1F1F1F] rounded-xl px-4 py-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-white">
                      {a.nombre}
                    </p>
                    <p
                      className={`text-xs font-medium ${
                        a.urgencia === "alta"
                          ? "text-[#c43232]"
                          : "text-amber-400"
                      }`}
                    >
                      {a.restante}
                    </p>
                  </div>
                  <button className="flex items-center gap-1.5 bg-emerald-600/90 hover:bg-emerald-600 text-white text-xs font-bold px-3 py-2 rounded-lg transition">
                    <MessageCircle size={14} /> Recordatorio WA
                  </button>
                </div>
              ))}
            </div>
          </Panel>

          {/* CUADRANTE 3: Trazabilidad de Ingresos (Recharts) */}
          <Panel
            title="Trazabilidad de Ingresos"
            icon={<DollarSign size={16} className="text-[#c43232]" />}
          >
            <div className="h-56 -ml-2">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={datosIngresos}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#1F1F1F"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="mes"
                    stroke="#6B7280"
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    stroke="#6B7280"
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                    width={45}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "#121212",
                      border: "1px solid #1F1F1F",
                      borderRadius: 10,
                      color: "#fff",
                    }}
                    labelStyle={{ color: "#c43232", fontWeight: 700 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="ingresos"
                    stroke="#c43232"
                    strokeWidth={3}
                    dot={{ fill: "#c43232", r: 4 }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Panel>

          {/* CUADRANTE 4: Últimas transacciones */}
          <Panel
            title="Últimas Transacciones"
            icon={<FileDown size={16} className="text-[#c43232]" />}
            action={
              <button className="text-xs font-bold text-[#c43232] hover:underline">
                Generar Reporte
              </button>
            }
          >
            <div className="flex flex-col divide-y divide-[#1F1F1F]">
              {transacciones.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between py-3 text-sm"
                >
                  <div className="flex flex-col">
                    <span className="font-semibold text-white">
                      {t.cliente}
                    </span>
                    <span className="text-xs text-gray-500">{t.fecha}</span>
                  </div>
                  <div className="flex flex-col items-end">
                    <span className="font-bold text-emerald-400">
                      {t.monto}
                    </span>
                    <span className="text-xs text-gray-500">{t.metodo}</span>
                  </div>
                </div>
              ))}
            </div>
          </Panel>
        </div>
        {/* cierre del wrapper relative z-10 */}
        </div>
      </main>

      {/* MODAL: Añadir / Editar Usuario */}
      {mostrarModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-[#121212] border border-[#1F1F1F] rounded-2xl p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-bold text-white mb-1">
              {usuarioEditandoId ? "Editar Usuario" : "Añadir Usuario"}
            </h3>
            <p className="text-sm text-gray-500 mb-5">
              {usuarioEditandoId
                ? "Actualiza los datos de este miembro de la manada."
                : "Registra un nuevo miembro de la manada."}
            </p>

            <form onSubmit={manejarEnvioFormulario} className="space-y-4">
              {/* Nombre completo */}
              <div>
                <label className="block text-xs font-semibold text-gray-400 mb-1.5">
                  Nombre completo *
                </label>
                <input
                  type="text"
                  required
                  value={formulario.nombre_completo}
                  onChange={(e) =>
                    actualizarCampo("nombre_completo", e.target.value)
                  }
                  placeholder="Ej: Marcos López"
                  className="w-full bg-[#0B0B0B] border border-[#1F1F1F] rounded-lg px-3 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-[#c43232] transition"
                />
              </div>

              {/* Número de documento + Teléfono */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1.5">
                    N° Documento *
                  </label>
                  <input
                    type="text"
                    required
                    value={formulario.numero_documento}
                    onChange={(e) =>
                      actualizarCampo("numero_documento", e.target.value)
                    }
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
                    onChange={(e) =>
                      actualizarCampo("telefono", e.target.value)
                    }
                    placeholder="300 123 4567"
                    className="w-full bg-[#0B0B0B] border border-[#1F1F1F] rounded-lg px-3 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-[#c43232] transition"
                  />
                </div>
              </div>

              {/* Plan */}
              <div>
                <label className="block text-xs font-semibold text-gray-400 mb-1.5">
                  Plan
                </label>
                <select
                  value={formulario.plan}
                  onChange={(e) => actualizarCampo("plan", e.target.value)}
                  className="w-full bg-[#0B0B0B] border border-[#1F1F1F] rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none focus:border-[#c43232] transition"
                >
                  <option value="Pase Libre">Pase Libre</option>
                  <option value="Pase P.">Pase P.</option>
                  <option value="Mensualidad">Mensualidad</option>
                  <option value="Clase Suelta">Clase Suelta</option>
                </select>
              </div>

              {/* Fechas */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1.5">
                    Fecha de inicio *
                  </label>
                  <input
                    type="date"
                    required
                    value={formulario.fecha_inicio}
                    onChange={(e) =>
                      actualizarCampo("fecha_inicio", e.target.value)
                    }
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
                    onChange={(e) =>
                      actualizarCampo("fecha_vencimiento", e.target.value)
                    }
                    className="w-full bg-[#0B0B0B] border border-[#1F1F1F] rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none focus:border-[#c43232] transition [color-scheme:dark]"
                  />
                </div>
              </div>

              <div className="border-t border-[#1F1F1F] pt-4">
                <p className="text-xs font-bold text-[#c43232] uppercase tracking-wider mb-3">
                  {usuarioEditandoId
                    ? "Registrar nuevo pago (opcional)"
                    : "Pago inicial (opcional)"}
                </p>

                {/* Método de pago + Monto */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-400 mb-1.5">
                      Método de pago
                    </label>
                    <select
                      value={formulario.metodo_pago}
                      onChange={(e) =>
                        actualizarCampo("metodo_pago", e.target.value)
                      }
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
                      onChange={(e) =>
                        actualizarCampo("monto", e.target.value)
                      }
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
                  {guardando
                    ? "Guardando..."
                    : usuarioEditandoId
                    ? "Guardar Cambios"
                    : "Guardar Usuario"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Confirmación de eliminar */}
      {usuarioAEliminar && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-[#121212] border border-[#1F1F1F] rounded-2xl p-6 w-full max-w-sm">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-full bg-[#c43232]/10 flex items-center justify-center shrink-0">
                <Trash2 size={18} className="text-[#c43232]" />
              </div>
              <h3 className="text-lg font-bold text-white">
                ¿Eliminar usuario?
              </h3>
            </div>
            <p className="text-sm text-gray-400 mb-6">
              Vas a eliminar a{" "}
              <span className="text-white font-semibold">
                {usuarioAEliminar.nombre_completo}
              </span>
              . Esta acción no se puede deshacer y también borrará su
              historial de pagos asociado.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setUsuarioAEliminar(null)}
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
