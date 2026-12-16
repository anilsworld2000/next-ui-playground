import { ICON_SIZES } from "@/app/utils";

type Props = {
    onClick: () => void;
    tooltip: string;
    icon: React.FC<{ size: number; strokeWidth: number }>;
    ariaLabel: string;
};

export default function InlineActionButton({
    onClick,
    tooltip,
    icon: Icon,
    ariaLabel,
}: Props) {
    return (
        <button
            type="button"
            onClick={(event) => {
                event.stopPropagation();
                onClick();
            }}
            className="cursor-pointer rounded-full p-2 text-xs text-main hover:bg-surface-hover hover:text-link-hover"
            title={tooltip}
            aria-label={ariaLabel}
        >
            <Icon size={ICON_SIZES.lg} strokeWidth={1} />
        </button>
    );
}