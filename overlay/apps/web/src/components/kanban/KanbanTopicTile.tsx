import type { ProjectIconColor, ThreadGroup } from "@t3tools/contracts";
import { MessageSquareIcon } from "lucide-react";

import { cn } from "~/lib/utils";
import { groupIconColor } from "../../projectIconColors";
import { ThreadGroupIcon } from "../ProjectFavicon";

// The 600 shades keep a white icon readable, which the lighter shared swatches do not.
const TILE_CLASSES: Record<ProjectIconColor, string> = {
  gray: "bg-gray-600",
  red: "bg-red-600",
  orange: "bg-orange-600",
  amber: "bg-amber-600",
  yellow: "bg-yellow-600",
  lime: "bg-lime-600",
  green: "bg-green-600",
  emerald: "bg-emerald-600",
  teal: "bg-teal-600",
  cyan: "bg-cyan-600",
  sky: "bg-sky-600",
  blue: "bg-blue-600",
  indigo: "bg-indigo-600",
  violet: "bg-violet-600",
  purple: "bg-purple-600",
  fuchsia: "bg-fuchsia-600",
  pink: "bg-pink-600",
  rose: "bg-rose-600",
};

/** The thread's group as a colored tile. Gray when it has no group or the group has no color. */
export function KanbanTopicTile(props: {
  readonly group: ThreadGroup | null;
  /** On the solid amber card, a white tile keeps the group's color readable. */
  readonly onAmber: boolean;
}) {
  const color = groupIconColor(props.group?.icon) ?? "gray";
  // The shared icon colors its inner element, so white has to reach past it.
  const iconClassName = cn("size-4", !props.onAmber && "text-white **:text-white!");
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex size-7.5 shrink-0 items-center justify-center rounded-lg",
        props.onAmber ? "bg-white text-black" : TILE_CLASSES[color],
      )}
    >
      {props.group ? (
        <ThreadGroupIcon icon={props.group.icon} className={iconClassName} />
      ) : (
        <MessageSquareIcon className={iconClassName} />
      )}
    </span>
  );
}
