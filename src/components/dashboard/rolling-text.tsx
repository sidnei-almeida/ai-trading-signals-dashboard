/**
 * Text whose characters roll in when they change. Positions count from the
 * right, so the cents of a price stay in place when it gains a digit.
 */
export function RollingText({ text }: { text: string }) {
  const chars = [...text];
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden>
        {chars.map((char, i) => (
          <span
            key={`${chars.length - i}${char}`}
            className="rolling-char"
            style={{ animationDelay: `${i * 18}ms` }}
          >
            {char}
          </span>
        ))}
      </span>
    </>
  );
}
