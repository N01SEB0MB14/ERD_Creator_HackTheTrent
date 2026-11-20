import { Info } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useImportStore } from "@/store/importStore";

const SHOWN = 5;

export function ImportWarnings() {
  const warnings = useImportStore((s) => s.warnings);
  if (warnings.length === 0) return null;
  return (
    <Alert variant="warning" className="py-3">
      <Info className="h-4 w-4" />
      <AlertTitle className="text-xs">Loaded with notes</AlertTitle>
      <AlertDescription>
        <ul className="mt-1 space-y-1 break-words text-[11px]">
          {warnings.slice(0, SHOWN).map((w, i) => <li key={i}>{w}</li>)}
          {warnings.length > SHOWN && <li>and {warnings.length - SHOWN} more</li>}
        </ul>
      </AlertDescription>
    </Alert>
  );
}
