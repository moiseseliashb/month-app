import React from 'react';

/**
 * Fundo estilo RedotPay: preto puro e totalmente estático.
 * Sem blobs animados, sem gradientes coloridos, sem grelha —
 * apenas uma transição vertical impercetível de preto para um
 * cinza quase impercetível no topo (profundidade sem distrair).
 */
export const LiquidBackground: React.FC = () => {
  return (
    <div
      className="pointer-events-none fixed inset-0 -z-10 bg-black"
      aria-hidden="true"
      style={{
        background:
          'linear-gradient(180deg, #050505 0%, #000000 28%, #000000 100%)',
      }}
    />
  );
};
