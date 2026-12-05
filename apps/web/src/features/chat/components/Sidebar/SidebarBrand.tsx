import { useConnectionProblem } from "../../hooks/useConnectionProblem";

export const SidebarBrand = () => {
  const { visible, online } = useConnectionProblem();

  if (!visible) {
    return (
      <div className="wh-sb-brand">
        <span>Wisp</span>
      </div>
    );
  }

  return (
    <div className="wh-sb-brand wh-sb-brand--status" role="status">
      <span className="wh-sb-brand-dot" />
      <span>{online ? "Connecting…" : "Waiting for network…"}</span>
    </div>
  );
};
