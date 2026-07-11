"use client";

import { useEffect, useState } from "react";

type Props = {
  tapado: boolean;
};

export default function LeonMascota({ tapado }: Props) {
  const [ojoX, setOjoX] = useState(0);
  const [ojoY, setOjoY] = useState(0);

  useEffect(() => {
    function manejarMovimiento(e: MouseEvent) {
      const centroX = window.innerWidth / 2;
      const centroY = window.innerHeight / 3;

      const deltaX = (e.clientX - centroX) / centroX;
      const deltaY = (e.clientY - centroY) / centroY;

      setOjoX(Math.max(-4, Math.min(4, deltaX * 4)));
      setOjoY(Math.max(-3, Math.min(3, deltaY * 3)));
    }

    window.addEventListener("mousemove", manejarMovimiento);
    return () => window.removeEventListener("mousemove", manejarMovimiento);
  }, []);

  return (
    <svg viewBox="0 0 200 200" className="w-32 h-32 mx-auto">
      {/* Melena */}
      <circle cx="100" cy="100" r="85" fill="#c43232" />
      <circle cx="100" cy="100" r="85" fill="#c43232" opacity="0.5" transform="rotate(20 100 100)" />

      {/* Cara */}
      <circle cx="100" cy="105" r="60" fill="#F5D0A9" />

      {/* Orejas */}
      <circle cx="60" cy="55" r="14" fill="#c43232" />
      <circle cx="140" cy="55" r="14" fill="#c43232" />
      <circle cx="60" cy="55" r="7" fill="#8B3A3A" />
      <circle cx="140" cy="55" r="7" fill="#8B3A3A" />

      {/* Ojos (blanco fijo) */}
      <circle cx="78" cy="100" r="14" fill="white" />
      <circle cx="122" cy="100" r="14" fill="white" />

      {/* Pupilas (se mueven siguiendo el cursor) */}
      {!tapado && (
        <>
          <circle cx={78 + ojoX} cy={100 + ojoY} r="6" fill="#1a1a1a" />
          <circle cx={122 + ojoX} cy={100 + ojoY} r="6" fill="#1a1a1a" />
        </>
      )}

      {/* Nariz */}
      <ellipse cx="100" cy="125" rx="10" ry="7" fill="#1a1a1a" />

      {/* Bigotes */}
      <line x1="60" y1="125" x2="30" y2="120" stroke="#1a1a1a" strokeWidth="2" />
      <line x1="60" y1="132" x2="30" y2="132" stroke="#1a1a1a" strokeWidth="2" />
      <line x1="140" y1="125" x2="170" y2="120" stroke="#1a1a1a" strokeWidth="2" />
      <line x1="140" y1="132" x2="170" y2="132" stroke="#1a1a1a" strokeWidth="2" />

      {/* Patas tapando los ojos, animadas al escribir contraseña */}
      <g
        style={{
          transform: tapado ? "translateY(0)" : "translateY(80px)",
          transition: "transform 0.3s ease",
        }}
      >
        <ellipse cx="78" cy="100" rx="18" ry="16" fill="#c43232" />
        <ellipse cx="122" cy="100" rx="18" ry="16" fill="#c43232" />
        <circle cx="70" cy="94" r="3" fill="#8B3A3A" />
        <circle cx="78" cy="90" r="3" fill="#8B3A3A" />
        <circle cx="86" cy="94" r="3" fill="#8B3A3A" />
        <circle cx="114" cy="94" r="3" fill="#8B3A3A" />
        <circle cx="122" cy="90" r="3" fill="#8B3A3A" />
        <circle cx="130" cy="94" r="3" fill="#8B3A3A" />
      </g>
    </svg>
  );
}