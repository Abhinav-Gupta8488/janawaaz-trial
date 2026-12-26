import React from "react";

export default function CivicSeal({ className = "w-10 h-10" }) {
  const spokes = Array.from({ length: 12 }, (_, i) => i * 30);
  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Outer gold crest ring */}
      <circle cx="32" cy="32" r="30" fill="#0B2545" stroke="#E0B22B" strokeWidth="2.5" />
      <circle cx="32" cy="32" r="24" stroke="#F6C945" strokeWidth="1" strokeDasharray="2 2.5" />
      {/* Inner ivory medallion */}
      <circle cx="32" cy="32" r="17" fill="#FFFFFF" stroke="#133B6B" strokeWidth="1.5" />
      {/* Subtle 12-spoke civic wheel */}
      {spokes.map((angle) => {
        const rad = (angle * Math.PI) / 180;
        const x1 = 32 + Math.cos(rad) * 5.5;
        const y1 = 32 + Math.sin(rad) * 5.5;
        const x2 = 32 + Math.cos(rad) * 14.5;
        const y2 = 32 + Math.sin(rad) * 14.5;
        return (
          <line
            key={angle}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke="#0B2545"
            strokeWidth="1.1"
            strokeLinecap="round"
          />
        );
      })}
      <circle cx="32" cy="32" r="14.5" stroke="#FF9933" strokeWidth="1.2" />
      {/* Center saffron-gold hub */}
      <circle cx="32" cy="32" r="5" fill="#FF9933" stroke="#0B2545" strokeWidth="1.4" />
      <circle cx="32" cy="32" r="1.8" fill="#FFFFFF" />
    </svg>
  );
}
