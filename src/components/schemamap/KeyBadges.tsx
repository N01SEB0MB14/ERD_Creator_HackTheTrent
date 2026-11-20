const badge = "rounded px-1 text-[9px] font-bold";

export function KeyBadges({ pk, fk }: { pk: boolean; fk: boolean }) {
  return (
    <>
      {pk && <span className={`${badge} bg-primary/10 text-primary`}>PK</span>}
      {fk && <span className={`${badge} bg-secondary text-secondary-foreground`}>FK</span>}
    </>
  );
}
