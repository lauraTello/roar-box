"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { supabase } from "../../lib/supabaseClient";
import { Loader2 } from "lucide-react";

export default function AuthGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [verificando, setVerificando] = useState(true);
  const [autenticado, setAutenticado] = useState(false);

  useEffect(() => {
    verificarSesion();

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setAutenticado(!!session);
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, []);

  async function verificarSesion() {
    const { data } = await supabase.auth.getSession();
    setAutenticado(!!data.session);
    setVerificando(false);

    if (!data.session && pathname !== "/login") {
      router.push("/login");
    }
  }

  // La página de login siempre se muestra directo, sin pedir sesión
  if (pathname === "/login") {
    return <>{children}</>;
  }

  if (verificando) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B0B0B]">
        <Loader2 size={24} className="animate-spin text-[#c43232]" />
      </div>
    );
  }

  if (!autenticado) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B0B0B]">
        <Loader2 size={24} className="animate-spin text-[#c43232]" />
      </div>
    );
  }

  return <>{children}</>;
}