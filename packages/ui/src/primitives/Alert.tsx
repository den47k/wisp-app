import type { ReactNode } from "react";
import { cn } from "../cn";
import { Icon } from "../icons";

interface AlertProps {
  children: ReactNode;
  tone?: "danger" | "success";
  className?: string;
}

export const Alert = ({ children, tone = "danger", className }: AlertProps) => (
  <div
    className={cn("wh-alert", tone === "success" && "wh-alert--success", className)}
    role={tone === "danger" ? "alert" : "status"}
  >
    <span className="wh-alert-ico">
      <Icon name={tone === "success" ? "check" : "alert"} size={14} />
    </span>
    <span className="wh-alert-txt">{children}</span>
  </div>
);
