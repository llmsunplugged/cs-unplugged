// Closes gaps in a document's heading levels. Upstream content sometimes
// jumps from the page title straight to "####", which reads as a skipped
// level to a screen reader; the text itself is left as written.

interface Node {
  type: string;
  depth?: number;
  children?: Node[];
}

export function remarkHeadingOrder() {
  return (tree: Node) => {
    // every document renders beneath its page's <h1>
    let previous = 1;
    const visit = (node: Node) => {
      if (node.type === "heading" && node.depth !== undefined) {
        node.depth = Math.min(node.depth, previous + 1);
        previous = node.depth;
      }
      node.children?.forEach(visit);
    };
    visit(tree);
  };
}
