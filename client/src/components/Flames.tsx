export function Flames({ level }: { level: 1 | 2 | 3 }) {
  return (
    <span className="flames" aria-hidden="true">
      {[1, 2, 3].map((n) => (
        <i key={n} className={n <= level ? 'on' : undefined} />
      ))}
    </span>
  );
}
