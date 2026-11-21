import CodeMirror from "@uiw/react-codemirror";
import { json } from "@codemirror/lang-json";
import { EditorView, keymap } from "@codemirror/view";
import { Prec } from "@codemirror/state";
import { useMemo } from "react";

type Props = { value: string; onChange: (v: string) => void; onSubmit: () => void };

const theme = EditorView.theme({
  "&": { fontSize: "12px", backgroundColor: "var(--card)", color: "var(--foreground)", height: "100%" },
  ".cm-scroller": { fontFamily: "var(--font-mono)" },
  ".cm-gutters": { backgroundColor: "var(--muted)", color: "var(--muted-foreground)", border: "none" },
  ".cm-activeLine, .cm-activeLineGutter": { backgroundColor: "color-mix(in oklch, var(--accent) 50%, transparent)" },
  "&.cm-focused": { outline: "none" },
  ".cm-placeholder": { color: "var(--muted-foreground)" },
});

export default function JsonEditor({ value, onChange, onSubmit }: Props) {
  const extensions = useMemo(
    () => [
      json(),
      theme,
      EditorView.lineWrapping,
      EditorView.contentAttributes.of({ "aria-label": "Schema JSON" }),
      Prec.highest(keymap.of([{ key: "Mod-Enter", run: () => { onSubmit(); return true; } }])),
    ],
    [onSubmit],
  );
  return (
    <CodeMirror
      value={value}
      onChange={onChange}
      extensions={extensions}
      placeholder="Paste schema JSON here"
      basicSetup={{ foldGutter: false, highlightActiveLine: true }}
      height="100%"
      className="h-full"
    />
  );
}
