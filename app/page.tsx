"use client";

import { useState, useEffect } from "react";
import { supabase } from "../lib/supabaseClient";
import Sidebar from "./components/Sidebar";
import Link from "next/link";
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
  RefreshCw,
  Eye,
  EyeOff,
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
/* Duracion Plan Dias                                                 */
/* ------------------------------------------------------------------ */
const DURACION_PLAN_DIAS: Record<string, number> = {
  "Plan f.": 13,
  "Plan f. 2": 10,
  "Mensualidad": 30,
  "Promociones": 8,
  "Clase Dia": 1,
};

                  
function formatearFecha(fecha: Date): string {
  return fecha.toISOString().split("T")[0];
}

function sumarUnMes(fechaTexto: string): string {
  const [anio, mes, dia] = fechaTexto.split("-").map(Number);
  const fecha = new Date(anio, mes - 1 + 1, dia);
  return formatearFecha(fecha);
}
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
/* ------------------------------------------------------------------ */
/* Calcular estado                                                    */
/* ------------------------------------------------------------------ */

function calcularEstado(fechaVencimiento: string): string {
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const vencimiento = new Date(fechaVencimiento + "T00:00:00");
  return vencimiento >= hoy ? "Activa" : "Vencida";
}
/* ------------------------------------------------------------------ */
/* CALCULAR ALERTAS                                                   */
/* ------------------------------------------------------------------ */
function calcularAlertas(usuarios: Usuario[]): Alerta[] {
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);

  return usuarios
    .filter((u) => u.activo && u.plan !== "Clase Dia")
    .map((u) => {
      const vencimiento = new Date(u.fecha_vencimiento + "T00:00:00");
      const dias = Math.round(
        (vencimiento.getTime() - hoy.getTime()) / (1000 * 60 * 60 * 24)
      );
      return { ...u, dias };
    })
    .filter((u) => u.dias <= 7)
    .sort((a, b) => a.dias - b.dias)
    .map((u) => {
      let restante: string;
      let urgencia: "alta" | "media";

      if (u.dias < 0) {
        const diasVencido = Math.abs(u.dias);
        restante = `Venció hace ${diasVencido} día${diasVencido === 1 ? "" : "s"}`;
        urgencia = "alta";
      } else if (u.dias === 0) {
        restante = "Vence hoy";
        urgencia = "alta";
      } else if (u.dias <= 2) {
        restante = `En ${u.dias} día${u.dias === 1 ? "" : "s"}`;
        urgencia = "alta";
      } else {
        restante = `En ${u.dias} días`;
        urgencia = "media";
      }

      return { id: u.id, nombre: u.nombre_completo, telefono: u.telefono, restante, urgencia };
    });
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
type Alerta = {
  id: string;
  nombre: string;
  telefono: string | null;
  restante: string;
  urgencia: "alta" | "media";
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

type Pago = {
  id: string;
  monto: number;
  metodo_pago: string;
  fecha_pago: string;
  usuarios: { nombre_completo: string } | null;
};

/* ------------------------------------------------------------------ */
/* DASHBOARD PRINCIPAL                                                 */
/* ------------------------------------------------------------------ */

export default function Dashboard() {
  const [mostrarModal, setMostrarModal] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  const [mostrarSensibles, setMostrarSensibles] = useState(false);
  const [filtroAlertas, setFiltroAlertas] = useState<"todos" | "vencidos" | "por_vencer">("todos");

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

  
  // Modal de registro rápido de Clase Día (usuario genérico)
  const [mostrarModalClase, setMostrarModalClase] = useState(false);
  const [montoClase, setMontoClase] = useState("");
  const [metodoClase, setMetodoClase] = useState("Efectivo");
  const [fechaClase, setFechaClase] = useState("");
  const [guardandoClase, setGuardandoClase] = useState(false);
  const [errorClase, setErrorClase] = useState<string | null>(null);


  // Asistencias registradas hoy (para el card del dashboard)
  const [asistenciasHoy, setAsistenciasHoy] = useState<number>(0);

  // Ingresos del mes actual, calculados desde la tabla "pagos"
  const [ingresosMes, setIngresosMes] = useState<number>(0);
  const [cargandoIngresos, setCargandoIngresos] = useState(true);

  //pagos
  const [ultimosPagos, setUltimosPagos] = useState<Pago[]>([]);
  const [cargandoPagos, setCargandoPagos] = useState(true);
  const [datosIngresosMensuales, setDatosIngresosMensuales] = useState<{ mes: string; ingresos: number }[]>([]);
  const [cargandoGrafica, setCargandoGrafica] = useState(true);

  // Carga inicial: usuarios + ingresos del mes
  useEffect(() => {
    cargarUsuarios();
    cargarIngresosMes();
    cargarUltimosPagos();
    cargarIngresosPorMes();
    cargarAsistenciasHoy();
  }, []);
  // Inicia/detiene la cámara cada vez que se abre o cierra el modal del escáner
  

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

  // Trae los últimos 5 pagos registrados, con el nombre del usuario asociado
  async function cargarUltimosPagos() {
    setCargandoPagos(true);
    const { data, error } = await supabase
      .from("pagos")
      .select("id, monto, metodo_pago, fecha_pago, usuarios(nombre_completo)")
      .order("fecha_pago", { ascending: false })
      .limit(5);

    if (error) {
      console.error("Error cargando últimas transacciones:", error.message);
    } else if (data) {
      setUltimosPagos(data as unknown as Pago[]);
    }
    setCargandoPagos(false);
  }

  // Agrupa los pagos de los últimos 6 meses (incluyendo el actual) para la gráfica
  async function cargarIngresosPorMes() {
    setCargandoGrafica(true);
    const ahora = new Date();
    const inicioRango = new Date(ahora.getFullYear(), ahora.getMonth() - 5, 1);

    const { data, error } = await supabase
      .from("pagos")
      .select("monto, fecha_pago")
      .gte("fecha_pago", formatearFecha(inicioRango));

    if (error) {
      console.error("Error cargando histórico de ingresos:", error.message);
      setCargandoGrafica(false);
      return;
    }

    const nombresMes = [
      "Ene", "Feb", "Mar", "Abr", "May", "Jun",
      "Jul", "Ago", "Sep", "Oct", "Nov", "Dic",
    ];

    const meses: { mes: string; ingresos: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const fecha = new Date(ahora.getFullYear(), ahora.getMonth() - i, 1);
      meses.push({ mes: nombresMes[fecha.getMonth()], ingresos: 0 });
    }

    (data as { monto: number; fecha_pago: string }[]).forEach((p) => {
      const conHora =
        p.fecha_pago.length === 10 ? `${p.fecha_pago}T00:00:00` : p.fecha_pago;
      const fechaPago = new Date(conHora);
      const diffMeses =
        (ahora.getFullYear() - fechaPago.getFullYear()) * 12 +
        (ahora.getMonth() - fechaPago.getMonth());
      const indice = 5 - diffMeses;
      if (indice >= 0 && indice < 6) {
        meses[indice].ingresos += Number(p.monto);
      }
    });

    setDatosIngresosMensuales(meses);
    setCargandoGrafica(false);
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

  async function cargarAsistenciasHoy() {
    const hoy = new Date();
    const inicioDia = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()).toISOString();
    const finDia = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + 1).toISOString();

    const { count, error } = await supabase
      .from("asistencias")
      .select("*", { count: "exact", head: true })
      .gte("fecha_hora", inicioDia)
      .lt("fecha_hora", finDia);

    if (error) {
      console.error("Error cargando asistencias de hoy:", error.message);
    } else {
      setAsistenciasHoy(count ?? 0);
    }
  }

  // Trae el monto del pago más reciente de un usuario, para prellenar el formulario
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

  // Abre el modal en modo "crear" (formulario vacío)
  function abrirModalCrear() {
    setUsuarioEditandoId(null);
    setFormulario(formularioVacio);
    setErrorFormulario(null);
    setMostrarModal(true);
  }

  // Abre el modal en modo "editar", precargado con los datos del usuario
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

  //Abrir modal renovar
  // Abre el modal en modo "renovar": fecha_inicio = hoy, fecha_vencimiento =
  // hoy + duración del plan. Listo para registrar el pago de la renovación.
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

    // Si se ingresó algo en "Monto", debe ser un número mayor a cero
    if (formulario.monto && parseFloat(formulario.monto) <= 0) {
      setErrorFormulario("El monto debe ser mayor a $0. Déjalo vacío si no vas a registrar un pago.");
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

      if (formulario.monto && parseFloat(formulario.monto) > 0) {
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
    await cargarUltimosPagos();
    await cargarIngresosPorMes();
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
    await cargarUltimosPagos();
    setEliminando(false);
    setUsuarioAEliminar(null);
  }
  async function registrarClaseDia(e: React.FormEvent) {
    e.preventDefault();
    setErrorClase(null);

    const monto = parseFloat(montoClase);
    if (!monto || monto <= 0) {
      setErrorClase("Ingresa un monto válido.");
      return;
    }

    setGuardandoClase(true);

    const usuarioGenerico = usuarios.find((u) => u.es_generico);
    if (!usuarioGenerico) {
      setErrorClase("No se encontró el usuario genérico de Clase Día. Contacta soporte.");
      setGuardandoClase(false);
      return;
    }

    const { error } = await supabase.from("pagos").insert({
      usuario_id: usuarioGenerico.id,
      monto,
      metodo_pago: metodoClase,
      fecha_pago: fechaClase || formatearFecha(new Date()),
    });

    if (error) {
      setErrorClase("No se pudo registrar el pago. Intenta de nuevo.");
      setGuardandoClase(false);
      return;
    }

    await cargarIngresosMes();
    await cargarUltimosPagos();
    await cargarIngresosPorMes();
    setMontoClase("");
    setGuardandoClase(false);
    setMostrarModalClase(false);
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

  const usuariosFiltrados = usuarios.filter(
    (u) =>
      !u.es_generico &&
      u.nombre_completo.toLowerCase().includes(busqueda.toLowerCase())
  );

  // ----- Stats calculadas en tiempo real a partir de los datos cargados -----
  const usuariosActivos = usuarios.filter(
    (u) => u.activo && u.plan !== "Clase Dia" && calcularEstado(u.fecha_vencimiento) === "Activa"
  ).length;
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const enSieteDias = new Date(hoy);
  enSieteDias.setDate(hoy.getDate() + 7);

  const proximosAVencer = usuarios.filter((u) => {
    if (!u.activo || u.plan === "Clase Dia") return false;
    const fechaVenc = new Date(u.fecha_vencimiento + "T00:00:00");
    return fechaVenc >= hoy && fechaVenc <= enSieteDias;
  }).length;

  const ingresosMesFormateado = ingresosMes.toLocaleString("es-CO", {
    style: "currency",
    currency: "COP",
    minimumFractionDigits: 0,
  });
  const alertas = calcularAlertas(usuarios).filter((a) => {
    if (filtroAlertas === "vencidos") return a.urgencia === "alta" && a.restante.includes("Venció");
    if (filtroAlertas === "por_vencer") return !a.restante.includes("Venció");
    return true;
  });

  return (
    <div className="flex min-h-screen bg-[#0B0B0B] text-white">
      {/* 1. BARRA LATERAL (Sidebar) */}
      <Sidebar />

      {/* CONTENIDO PRINCIPAL */}
      <main
        className="flex-1 p-8 overflow-y-auto relative bg-cover bg-center bg-no-repeat bg-fixed"
        style={{ backgroundImage: "url('/FondoRoar.png')" }}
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
           <p className="text-white text-sm mt-1">
              Jamundí, Valle del Cauca ·{" "}
              {new Date().toLocaleDateString("es-CO", {
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMostrarSensibles((prev) => !prev)}
              title={mostrarSensibles ? "Ocultar cifras" : "Mostrar cifras"}
              className="flex items-center gap-2 bg-[#121212] hover:bg-[#1F1F1F] border border-[#1F1F1F] text-gray-400 hover:text-white font-bold px-4 py-3 rounded-xl transition"
            >
              {mostrarSensibles ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
            <Link
              href="/escanear"
              className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-5 py-3 rounded-xl transition"
            >
               <Plus size={18}/> Ingresar Asistencia
            </Link>
            <button
              onClick={() => {
                setMontoClase("");
                setFechaClase(formatearFecha(new Date()));
                setErrorClase(null);
                setMostrarModalClase(true);
              }}
              className="flex items-center gap-2 bg-amber-600 hover:bg-amber-500 text-white font-bold px-5 py-3 rounded-xl transition"
            >
              <Plus size={18} /> Clase Día
            </button>
            <button
              onClick={abrirModalCrear}
              className="flex items-center gap-2 bg-[#c43232] hover:bg-[#c41840] text-white font-bold px-5 py-3 rounded-xl transition shadow-[0_0_20px_rgba(225,29,72,0.25)]"
            >
              <Plus size={18} /> Añadir Usuario
            </button>
          </div>
        </div>

        {/* FILA DE STATS */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-6">
          <StatCard
            label="Usuarios Activos"
            value={
              !mostrarSensibles
                ? "•••"
                : cargandoUsuarios
                ? "..."
                : String(usuariosActivos)
            }
            icon={<Users size={20} />}
          />
          <StatCard label="Asistencia Hoy" value={String(asistenciasHoy)} icon={<Calendar size={20} />} />
          <StatCard
            label="Ingresos Mes"
            value={
              !mostrarSensibles
                ? "•••"
                : cargandoIngresos
                ? "..."
                : ingresosMesFormateado
            }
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

            <div className="flex flex-col divide-y divide-[#1F1F1F] max-h-[420px] overflow-y-auto">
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
                      <EstadoBadge estado={calcularEstado(u.fecha_vencimiento)} />

                      {/* Acciones: aparecen siempre en móvil, con hover en desktop */}
                      <div className="flex items-center gap-1">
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
            <div className="flex gap-2 mb-1">
              <button
                onClick={() => setFiltroAlertas("todos")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  filtroAlertas === "todos"
                    ? "bg-[#1F1F1F] text-white"
                    : "text-gray-500 hover:text-white"
                }`}
              >
                Todos
              </button>
              <button
                onClick={() => setFiltroAlertas("por_vencer")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  filtroAlertas === "por_vencer"
                    ? "bg-amber-500/20 text-amber-400 border border-amber-500/40"
                    : "text-gray-500 hover:text-amber-400"
                }`}
              >
                Por Vencer
              </button>
              <button
                onClick={() => setFiltroAlertas("vencidos")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  filtroAlertas === "vencidos"
                    ? "bg-[#c43232]/20 text-[#c43232] border border-[#c43232]/40"
                    : "text-gray-500 hover:text-[#c43232]"
                }`}
              >
                Vencidos
              </button>
            </div>

            <div className="flex flex-col gap-3 max-h-[420px] overflow-y-auto">
              {!cargandoUsuarios && alertas.length === 0 && (
                <p className="text-sm text-gray-600 py-4 text-center">
                  No hay vencimientos próximos. 🦁
                </p>
              )}
              {alertas.map((a) => (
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
                  {a.telefono ? (
                    <a
                      href={`https://wa.me/57${a.telefono.replace(/\D/g, "")}?text=${encodeURIComponent(
                        `🦁 ¡Hola ${a.nombre}! Desde ROAR Box te recordamos que tu membresía necesita renovarse. Recuerda: el miedo huye cuando ruge el león. ¡Te esperamos en la Manada! 💪`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1.5 bg-emerald-600/90 hover:bg-emerald-600 text-white text-xs font-bold px-3 py-2 rounded-lg transition"
                    >
                      <MessageCircle size={14} /> Recordatorio WA
                    </a>
                  ) : (
                    <span className="text-xs text-gray-600 italic px-3">Sin teléfono</span>
                  )}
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
              {cargandoGrafica ? (
                <p className="flex items-center justify-center gap-2 text-sm text-gray-500 h-full">
                  <Loader2 size={16} className="animate-spin" /> Cargando gráfica...
                </p>
              ) : (
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <LineChart data={datosIngresosMensuales}>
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
                      formatter={(value) => formatearMoneda(Number(value))}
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
              )}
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
              {cargandoPagos && (
                <p className="flex items-center justify-center gap-2 text-sm text-gray-500 py-6">
                  <Loader2 size={16} className="animate-spin" /> Cargando transacciones...
                </p>
              )}

              {!cargandoPagos && ultimosPagos.length === 0 && (
                <p className="text-sm text-gray-600 py-4 text-center">
                  Aún no hay transacciones registradas.
                </p>
              )}

              {!cargandoPagos &&
                ultimosPagos.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between py-3 text-sm"
                  >
                    <div className="flex flex-col">
                      <span className="font-semibold text-white">
                        {t.usuarios?.nombre_completo ?? "Usuario eliminado"}
                      </span>
                      <span className="text-xs text-gray-500">
                        {formatearFechaCorta(t.fecha_pago)}
                      </span>
                    </div>
                    <div className="flex flex-col items-end">
                      <span className="font-bold text-emerald-400">
                        {formatearMoneda(t.monto)}
                      </span>
                      <span className="text-xs text-gray-500">{t.metodo_pago}</span>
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
                  
                  <option value="Plan f.">Plan Frecuencia.</option>
                  <option value="Plan f. 2">Plan Frecuencia (2x semana)</option>
                  <option value="Mensualidad">Mensualidad</option>
                  <option value="Promociones">Promociones</option>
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

      

      {/* MODAL: Registrar Clase Día (usuario genérico) */}
      {mostrarModalClase && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-[#121212] border border-[#1F1F1F] rounded-2xl p-6 w-full max-w-sm">
            <h3 className="text-lg font-bold text-white mb-1">Registrar Clase Día</h3>
            <p className="text-sm text-gray-500 mb-5">
              Para clientes eventuales que van por una sola clase. No queda registrado
              individualmente en La Manada, solo el pago cuenta en los ingresos.
            </p>

            <form onSubmit={registrarClaseDia} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-400 mb-1.5">
                  Fecha
                </label>
                <input
                  type="date"
                  value={fechaClase}
                  onChange={(e) => setFechaClase(e.target.value)}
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
                  value={montoClase}
                  onChange={(e) => setMontoClase(e.target.value)}
                  placeholder="15000"
                  className="w-full bg-[#0B0B0B] border border-[#1F1F1F] rounded-lg px-3 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-[#c43232] transition"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-400 mb-1.5">
                  Método de pago
                </label>
                <select
                  value={metodoClase}
                  onChange={(e) => setMetodoClase(e.target.value)}
                  className="w-full bg-[#0B0B0B] border border-[#1F1F1F] rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none focus:border-[#c43232] transition"
                >
                  <option value="Efectivo">Efectivo</option>
                  <option value="Transferencia">Transferencia</option>
                  <option value="Tarjeta">Tarjeta</option>
                  <option value="Nequi/Daviplata">Nequi/Daviplata</option>
                </select>
              </div>

              {errorClase && (
                <p className="text-sm text-[#c43232] bg-[#c43232]/10 border border-[#c43232]/30 rounded-lg px-3 py-2">
                  {errorClase}
                </p>
              )}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setMostrarModalClase(false)}
                  className="flex-1 bg-[#1F1F1F] hover:bg-[#2A2A2A] text-white font-bold py-2.5 rounded-xl transition"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardandoClase}
                  className="flex-1 flex items-center justify-center gap-2 bg-amber-600 hover:bg-amber-500 disabled:opacity-60 text-white font-bold py-2.5 rounded-xl transition"
                >
                  {guardandoClase && <Loader2 size={16} className="animate-spin" />}
                  {guardandoClase ? "Guardando..." : "Registrar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}