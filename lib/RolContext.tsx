"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { supabase } from "./supabaseClient";

type Rol = "admin" | "entrenador" | null;

const RolContext = createContext<{ rol: Rol; cargandoRol: boolean }>({
  rol: null,
  cargandoRol: true,
});

export function RolProvider({ children }: { children: React.ReactNode }) {
  const [rol, setRol] = useState<Rol>(null);
  const [cargandoRol, setCargandoRol] = useState(true);

  useEffect(() => {
    cargarRol();

    const { data: listener } = supabase.auth.onAuthStateChange(() => {
      cargarRol();
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, []);

  async function cargarRol() {
    const { data: sesion } = await supabase.auth.getSession();
    if (!sesion.session) {
      setRol(null);
      setCargandoRol(false);
      return;
    }

    const { data, error } = await supabase
      .from("perfiles")
      .select("rol")
      .eq("id", sesion.session.user.id)
      .single();

    if (error || !data) {
      console.error("Error cargando perfil:", error?.message);
      setRol(null);
    } else {
      setRol(data.rol as Rol);
    }
    setCargandoRol(false);
  }

  return (
    <RolContext.Provider value={{ rol, cargandoRol }}>
      {children}
    </RolContext.Provider>
  );
}

export function useRol() {
  return useContext(RolContext);
}