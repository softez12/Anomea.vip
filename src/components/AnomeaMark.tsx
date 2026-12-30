/** The Anomea crystal "A" logo (public/brand/logo.png). */
export default function AnomeaMark({ className = "" }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/brand/logo.png"
      alt=""
      width={32}
      height={32}
      className={`anomea-mark object-contain ${className}`}
    />
  );
}
