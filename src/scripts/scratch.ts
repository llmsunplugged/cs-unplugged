// Draws Scratch blocks over the code that src/lib/remark-scratch.ts marked.
// The renderer is only fetched on pages that have some.

async function render() {
  const { default: scratchblocks } = await import("scratchblocks");
  scratchblocks.renderMatching("pre.scratchblocks", { style: "scratch3" });
  scratchblocks.renderMatching("code.scratchblocks-inline", { style: "scratch3", inline: true });
}

if (document.querySelector(".scratchblocks, .scratchblocks-inline")) void render();
