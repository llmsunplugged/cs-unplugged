// Marks Scratch code for the scratchblocks renderer (src/scripts/scratch.ts):
// fenced ```scratch blocks, and inline code that opens with "scratch:".
// Without JavaScript the block text still reads as plain code.

interface Node {
  type: string;
  lang?: string | null;
  value?: string;
  children?: Node[];
  data?: object;
}

const mark = (node: Node, tag: string, className: string, text: string) => {
  node.data = {
    hName: tag,
    hProperties: { className: [className] },
    hChildren: [{ type: "text", value: text }],
  };
};

function visit(node: Node) {
  if (node.type === "code" && node.lang === "scratch") {
    mark(node, "pre", "scratchblocks", node.value ?? "");
  } else if (node.type === "inlineCode" && node.value?.startsWith("scratch:")) {
    mark(node, "code", "scratchblocks-inline", node.value.slice("scratch:".length));
  }
  node.children?.forEach(visit);
}

export function remarkScratch() {
  return (tree: Node) => visit(tree);
}
