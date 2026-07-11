"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useRol } from "../../lib/RolContext";

// Rutas a las que el entrenador NO tiene permitido entrar, aunque escriba la URL directamente
const RUTAS_SOLO_ADMIN = ["/", "/pagos", "/asistencias", "/tienda/compras"];

export default function RoleGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { rol, cargandoRol } = useRol();

  useEffect(() => {
    if (cargandoRol) return;

    if (rol === "entrenador" && RUTAS_SOLO_ADMIN.includes(pathname)) {
      router.push("/escanear");
    }
  }, [rol, cargandoRol, pathname, router]);

  return <>{children}</>;
}