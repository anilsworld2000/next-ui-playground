import cnClassNames from "../../utils";
import { statusColors } from "../../types/ui";

const statusClassNames: Record<string, string> = {
    Underfunded: `${statusColors["Warning-bg"]} ${statusColors["Warning-text"]}`,
    "On Track": `${statusColors["Success-bg"]} ${statusColors["Success-text"]}`,
    "Off Track": `${statusColors["Error-bg"]} ${statusColors["Error-text"]}`,
    Completed: `${statusColors["Completed-bg"]} ${statusColors["Completed-text"]}`,
    "Check inputs": "bg-surface-raised text-muted",
};

type StatusBadgeProps = {
    status: string;
    cssClass?: string;
};

export default function StatusBadge({ status, cssClass }: StatusBadgeProps) {
    return (
        <span
            className={cnClassNames(
                "text-xs px-2 py-0.5 rounded-full font-medium",
                statusClassNames[status],
                cssClass
            )}
        >
            {status}
        </span>
    );
  }