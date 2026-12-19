/** El signo de Tierra: la burbuja de un nivel. */
export function Signo({ lado = 28 }: { lado?: number }) {
  return (
    <svg width={lado} height={lado} viewBox="0 0 48 48" aria-hidden="true">
      <rect width="48" height="48" rx="13" fill="#0d6b5c" />
      <rect x="6.5" y="15" width="35" height="18" rx="9" fill="none" stroke="#fff" strokeWidth="3" />
      <path d="M17.5 15v18M30.5 15v18" stroke="#fff" strokeWidth="2" opacity="0.65" />
      <ellipse cx="24" cy="24" rx="5" ry="4.4" fill="#b9f3e4" />
    </svg>
  );
}

export function Marca() {
  return (
    <span className="marca">
      <Signo />
      Tierra
    </span>
  );
}
