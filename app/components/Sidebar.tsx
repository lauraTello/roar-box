"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Calendar,
  Users,
  DollarSign,
  ShoppingBag,
  Receipt,
  BookUser,
  LogOut,
  ScanLine,
  CalendarCheck,
  ShoppingCart,
  Plus
} from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import { useRol } from "../../lib/RolContext";

const enlacesAdmin = [
  { href: "/", label: "Vista Principal", icon: Calendar },
  { href: "/usuarios", label: "La Manada (Usuarios)", icon: Users },
  { href: "/pagos", label: "Trazabilidad de Pagos", icon: DollarSign },
  { href: "/tienda", label: "Inventario Tienda", icon: ShoppingBag },
  { href: "/tienda/ventas", label: "Ventas Tienda", icon: Receipt },
  { href: "/tienda/cuentas", label: "Cuentas Abiertas", icon: BookUser },
  { href: "/asistencias", label: "Control de Asistencias", icon: CalendarCheck },
  { href: "/tienda/compras", label: "Compras Tienda", icon: ShoppingCart },
 

];

const enlacesEntrenador = [
  { href: "/escanear", label: "Registrar Asistencia", icon: Plus },
  { href: "/usuarios", label: "La Manada (Usuarios)", icon: Users },
  { href: "/tienda", label: "Inventario Tienda", icon: ShoppingBag },
  { href: "/tienda/ventas", label: "Ventas Tienda", icon: Receipt },
  { href: "/tienda/cuentas", label: "Cuentas Abiertas", icon: BookUser },
];

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { rol } = useRol();

  async function cerrarSesion() {
    await supabase.auth.signOut();
    router.push("/login");
  }

  const enlaces = rol === "entrenador" ? enlacesEntrenador : enlacesAdmin;

  return (
    <aside className="w-64 bg-[#121212] border-r border-[#1F1F1F] flex flex-col justify-between">
      <div>
        <div className="relative mb-6">
          <img
            src="/fondoRoarLogo.png"
            alt="ROAR Control Panel"
            className="block w-full"
            style={{ display: "block", width: "100%", height: "auto" }}
          />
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
          {enlaces.map(({ href, label, icon: Icono }) => {
            const activo = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold transition ${
                  activo
                    ? "bg-[#c43232] text-white"
                    : "text-gray-400 hover:bg-[#1F1F1F] hover:text-white"
                }`}
              >
                <Icono size={20} /> {label}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="px-6 pb-6">
        <button
          onClick={cerrarSesion}
          className="w-full flex items-center gap-2 justify-center text-gray-500 hover:text-[#c43232] text-sm font-semibold py-2 transition"
        >
          <LogOut size={16} /> Cerrar Sesión
        </button>
        <p className="text-[10px] text-gray-600 italic text-center mt-2">
          El miedo huye cuando ruge el león
        </p>
      </div>
    </aside>
  );
}