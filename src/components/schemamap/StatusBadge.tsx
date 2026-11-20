import { Badge } from "@/components/ui/badge";
import type { Relationship } from "@/types/schema";

export function StatusBadge({ status }: { status: Relationship["status"] }) {
  return (
    <Badge variant={status === "detected" ? "secondary" : "default"} className="text-[10px]">
      {status === "detected" ? "Detected" : "User-added"}
    </Badge>
  );
}
