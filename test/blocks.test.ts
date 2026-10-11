import * as Blockly from "blockly";
import { pythonGenerator } from "blockly/python";
import { loadPyodide } from "pyodide";
import { beforeAll, describe, expect, it } from "vitest";
import { getTopics } from "../src/lib/content";
import { judge, programFor } from "../src/lib/runner/check";
import { installHarness, type RunResult } from "../src/lib/runner/harness";
import { setupBlockly } from "../src/vendor/blockly/custom-blocks.js";
import toolbox from "../src/vendor/blockly/toolbox.xml?raw";

let run: (source: string, stdin: string) => RunResult;

beforeAll(async () => {
  setupBlockly(Blockly, pythonGenerator);
  run = installHarness(await loadPyodide());
});

const python = (xml: string) => {
  const workspace = new Blockly.Workspace();
  Blockly.Xml.domToWorkspace(Blockly.utils.xml.textToDom(`<xml>${xml}</xml>`), workspace);
  return pythonGenerator.workspaceToCode(workspace);
};

const number = (value: number) =>
  `<block type="values_number"><field name="NUM">${value}</field></block>`;
const text = (value: string) =>
  `<block type="values_string"><field name="TEXT">${value}</field></block>`;

describe("the block-based editor's blocks", () => {
  const binary = getTopics("en").find((topic) => topic.slug === "binary-numbers")!;
  const challenge = (slug: string) => binary.challenges.find((c) => c.slug === slug)!;
  const passes = (slug: string, xml: string) => {
    const code = python(xml);
    for (const testCase of challenge(slug).testCases) {
      const { source, stdin } = programFor(code, testCase);
      expect(judge(testCase, run(source, stdin)), code).toMatchObject({ status: "Passed" });
    }
  };

  it("defines every block the toolbox offers", () => {
    const types = new Set(Array.from(toolbox.matchAll(/<block type="([^"]+)"/g), (m) => m[1]!));
    expect(types.size).toBeGreaterThan(20);
    for (const type of types) {
      expect(Blockly.Blocks[type], type).toBeDefined();
      expect(pythonGenerator.forBlock[type], type).toBeDefined();
    }
  });

  it("solves a challenge with a variable and a loop", () => {
    passes(
      "binary-numbers-using-variable",
      `<variables><variable id="dots">number of dots</variable></variables>
       <block type="variables_set"><field name="VAR" id="dots">number of dots</field>
         <value name="VALUE">${number(1)}</value>
         <next><block type="controls_repeat_num_times"><value name="num">${number(5)}</value>
           <statement name="body">
             <block type="looks_say"><value name="value">
               <block type="variables_get"><field name="VAR" id="dots">number of dots</field></block>
             </value>
             <next><block type="variables_set"><field name="VAR" id="dots">number of dots</field>
               <value name="VALUE"><block type="operators_multiply">
                 <value name="x"><block type="variables_get"><field name="VAR" id="dots">number of dots</field></block></value>
                 <value name="y">${number(2)}</value>
               </block></value>
             </block></next>
             </block>
           </statement>
         </block></next>
       </block>`,
    );
  });

  it("reads input without printing the question", () => {
    const code = python(
      `<block type="looks_say"><value name="value"><block type="operators_add">
         <value name="x"><block type="sensing_ask_and_wait_number">
           <value name="question">${text("How many?")}</value></block></value>
         <value name="y">${number(1)}</value>
       </block></value></block>`,
    );
    const testCase = { id: 1, type: "input" as const, given: "41", expected: "42" };
    const { source, stdin } = programFor(code, testCase);
    expect(judge(testCase, run(source, stdin)), code).toMatchObject({ status: "Passed" });
  });
});
