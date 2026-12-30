/** The Anomea "A" mark, same shape as the landing page. */
export default function AnomeaMark({ className = "" }: { className?: string }) {
  return (
    <svg className={`anomea-mark ${className}`} viewBox="0 0 36 32" aria-hidden="true">
      <path fill="currentColor" fillRule="evenodd" d="M18 1 36 31H25l-3-5H10l-3 5H0L18 1Zm-1 13-4 7h8Z" />
    </svg>
  );
}
