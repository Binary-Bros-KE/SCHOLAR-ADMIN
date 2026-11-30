export function Brand({ light = false }: { light?: boolean }) {
  return (
    <div className={"brand " + (light ? "light" : "")}>
      <span className="brand-icon">
        <img src="/scholar-icon.png" alt="" width={45} height={45} />
      </span>
      <span>
        scholar<span className="brand-caption">INSTITUTION MANAGEMENT</span>
      </span>
    </div>
  );
}
