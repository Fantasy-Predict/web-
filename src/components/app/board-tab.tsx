"use client";

import { ChevronDown } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { cn } from "../../app/lib/utils";

/** A leaderboard tab that drops down to choose Overall or one competition. */
export function BoardTab({
  label,
  active,
  competitions,
  selected,
  onSelect,
}: {
  label: string;
  active: boolean;
  competitions: { _id: string; name: string }[];
  selected: string;
  onSelect: (competition: string) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          "flex flex-1 items-center justify-center gap-1 rounded-md px-3 py-1.5 text-sm font-medium outline-none",
          active ? "bg-background text-foreground shadow-sm" : "text-muted-foreground",
        )}
      >
        {label} <ChevronDown className="size-3.5" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-h-72">
        {/* "overall" stands for no competition: a menu value can't be empty. */}
        <DropdownMenuRadioGroup value={selected || "overall"}>
          {[{ _id: "overall", name: "Overall" }, ...competitions].map((c) => (
            <DropdownMenuRadioItem key={c._id} value={c._id} onSelect={() => onSelect(c._id === "overall" ? "" : c._id)}>
              {c.name}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
