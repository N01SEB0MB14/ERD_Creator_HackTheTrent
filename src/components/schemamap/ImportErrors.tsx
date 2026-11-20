import { AlertCircle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useImportStore } from "@/store/importStore";

const SHOWN = 8;

export function ImportErrors() {
  const errors = useImportStore((s) => s.errors);
  if (errors.length === 0) return null;
  return (
    <Alert variant="destructive" className="py-3">
      <AlertCircle className="h-4 w-4" />
      <AlertTitle className="text-xs">Could not load schema</AlertTitle>
      <AlertDescription>
        <ul className="mt-1 space-y-1 break-words font-mono text-[11px]">
          {errors.slice(0, SHOWN).map((e, i) => (
            <li key={i}>{e.path}: {e.message}</li>
          ))}
          {errors.length > SHOWN && <li>and {errors.length - SHOWN} more</li>}
        </ul>
      </AlertDescription>
    </Alert>
  );
}
