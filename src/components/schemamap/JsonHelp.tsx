import { ChevronDown, Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { EXAMPLE_JSON, POSTGRES_QUERY } from "@/lib/importHelp";

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success("Query copied");
  } catch {
    toast.error("Could not copy");
  }
}

const block = "max-h-48 overflow-auto rounded-md border border-border bg-muted p-2 font-mono text-[10px] leading-snug whitespace-pre";

export function JsonHelp() {
  return (
    <Collapsible className="border-t border-border pt-3">
      <CollapsibleTrigger className="group flex w-full items-center justify-between text-xs font-semibold">
        Get the JSON from your database
        <ChevronDown className="h-4 w-4 transition-transform group-data-[state=open]:rotate-180" />
      </CollapsibleTrigger>
      <CollapsibleContent className="mt-3 space-y-3">
        <div>
          <div className="mb-1 text-[11px] text-muted-foreground">Expected shape</div>
          <pre className={block}>{EXAMPLE_JSON}</pre>
        </div>
        <div>
          <div className="mb-1 flex items-center justify-between">
            <span className="text-[11px] font-semibold">PostgreSQL</span>
            <Button variant="ghost" size="sm" className="h-6 px-2 text-xs" onClick={() => void copy(POSTGRES_QUERY)}>
              <Copy className="h-3 w-3" /> Copy
            </Button>
          </div>
          <pre className={block}>{POSTGRES_QUERY}</pre>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
