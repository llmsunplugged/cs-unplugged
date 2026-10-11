// The typed-Python editor: CodeMirror over the page's <textarea>.

import { indentWithTab } from "@codemirror/commands";
import { python } from "@codemirror/lang-python";
import { indentUnit } from "@codemirror/language";
import { keymap } from "@codemirror/view";
import { basicSetup, EditorView } from "codemirror";
import { blankInputPrompts } from "../lib/runner/check";
import type { ProgramEditor } from "./editor";

export function createEditor(saved: string, onChange: () => void): ProgramEditor {
  const textarea = document.querySelector<HTMLTextAreaElement>("#code")!;
  const view = new EditorView({
    doc: saved,
    extensions: [
      basicSetup,
      python(),
      indentUnit.of("    "),
      keymap.of([indentWithTab]),
      EditorView.updateListener.of((update) => {
        if (update.docChanged) onChange();
      }),
    ],
  });
  textarea.hidden = true;
  textarea.after(view.dom);
  const source = () => view.state.doc.toString();
  return {
    saved: source,
    download: source,
    // the prompt text of input("...") would otherwise count as output
    program: () => blankInputPrompts(source()),
  };
}
