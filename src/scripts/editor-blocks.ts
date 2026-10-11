// The block-based editor: a Blockly workspace of the Scratch-style blocks in
// src/vendor/blockly, each of which generates Python for the same runner the
// typed editor uses. An attempt is saved as the workspace's XML.

import * as Blockly from "blockly";
import { pythonGenerator } from "blockly/python";
import { setupBlockly } from "../vendor/blockly/custom-blocks.js";
import toolbox from "../vendor/blockly/toolbox.xml?raw";
import type { ProgramEditor } from "./editor";

// block and category colours chosen upstream to match Scratch's
const COLOURS = {
  values: ["#FF6680", "#FFABB9", "#FF4A68"],
  looks: ["#9966FF", "#BB99FF", "#774DCB"],
  control: ["#FFAB19", "#FFBE4D", "#CF8B17"],
  sensing: ["#5CB1D6", "#87BED6", "#2E8EB8"],
  operators: ["#59C059", "#7EBF7E", "#3D9438"],
  variable: ["#FF8D1A", "#FFA64D", "#DB6E00"],
} as const;

export function createEditor(saved: string, onChange: () => void): ProgramEditor {
  setupBlockly(Blockly, pythonGenerator);
  const theme = Blockly.Theme.defineTheme("block-based-scratch", {
    name: "block-based-scratch",
    base: Blockly.Themes.Classic,
    blockStyles: Object.fromEntries(
      Object.entries(COLOURS).map(([name, [primary, secondary, tertiary]]) => [
        `${name}_blocks`,
        { colourPrimary: primary, colourSecondary: secondary, colourTertiary: tertiary },
      ]),
    ),
    categoryStyles: Object.fromEntries(
      Object.entries(COLOURS).map(([name, [colour]]) => [`${name}_category`, { colour }]),
    ),
    componentStyles: { toolboxBackgroundColour: "#f7f7f7", flyoutBackgroundColour: "#e9ecef" },
  });
  const workspace = Blockly.inject("blocks", {
    theme,
    renderer: "zelos",
    toolbox,
    media: "/blockly-media/",
    trashcan: true,
    sounds: false,
    oneBasedIndex: true,
    zoom: { controls: true, startScale: 0.7, maxScale: 2, minScale: 0.5, scaleSpeed: 1.2 },
  });
  if (saved) Blockly.Xml.domToWorkspace(Blockly.utils.xml.textToDom(saved), workspace);
  workspace.addChangeListener((event) => {
    if (!event.isUiEvent) onChange();
  });

  const program = () => pythonGenerator.workspaceToCode(workspace);
  return {
    // an empty workspace is not an attempt
    saved: () =>
      workspace.getAllBlocks(false).length === 0
        ? ""
        : Blockly.Xml.domToText(Blockly.Xml.workspaceToDom(workspace)),
    download: program,
    program,
  };
}
