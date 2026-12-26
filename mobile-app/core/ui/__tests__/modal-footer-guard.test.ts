// Every pop-up is a components/ui/ModalSheet and its buttons are a
// components/ui/ModalFooter, which owns their order, sizes and busy state. A
// pop-up that is only left, with nothing to answer, is closed by the "x" of the
// sheet and not by a button. This guard reads the source and fails when a screen
// goes back to Paper's dialog, to a footer of its own or to a close button.

import { readdirSync, readFileSync, statSync } from "fs";
import { join } from "path";

const ROOT = join(__dirname, "..", "..", "..");
const DIRS = ["app", "components", "hooks", "modules"];

function sourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === "__tests__") continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...sourceFiles(full));
    else if (/\.tsx$/.test(name)) out.push(full);
  }
  return out;
}

const files = DIRS.flatMap((d) => sourceFiles(join(ROOT, d))).map((file) => ({
  name: file.replace(ROOT, ""),
  text: readFileSync(file, "utf8"),
}));

/** The expression of every `footer={...}` in a source file. */
function footerExpressions(text: string): string[] {
  return [...text.matchAll(/\bfooter=\{/g)].map((match) => {
    const start = match.index + match[0].length;
    let depth = 1;
    let end = start;
    while (end < text.length && depth > 0) {
      if (text[end] === "{") depth += 1;
      else if (text[end] === "}") depth -= 1;
      end += 1;
    }
    return text.slice(start, end - 1);
  });
}

/** The opening tag, with its props, of every `<ModalSheet` in a source file. */
function sheetTags(text: string): string[] {
  return [...text.matchAll(/<ModalSheet\b/g)].map((match) => {
    let depth = 0;
    let end = match.index + match[0].length;
    while (end < text.length && !(text[end] === ">" && depth === 0)) {
      if (text[end] === "{") depth += 1;
      else if (text[end] === "}") depth -= 1;
      end += 1;
    }
    return text.slice(match.index, end + 1);
  });
}

const sheets = files.flatMap(({ name, text }) => sheetTags(text).map((tag) => ({ name, tag })));

// A footer whose only button leaves the sheet: that is what the "x" is for.
const isLoneClose = (footer: string) =>
  /<ModalFooter\b/.test(footer) &&
  !/\b(confirm|secondary)=/.test(footer) &&
  /t\(["']common\.(close|cancel)["']\)/.test(footer);

// ModalFooter itself, or a local component or render function named after it.
const FOOTER = /<\w*Footer\b|\brender\w*Footer\(/;

const footers = files
  .filter(({ text }) => /<ModalSheet\b/.test(text))
  .flatMap(({ name, text }) =>
    footerExpressions(text).map((expression) => ({
      name,
      ok: FOOTER.test(expression) && /<ModalFooter\b/.test(text),
    })),
  );

describe("modal footer", () => {
  it("nobody uses Paper's Dialog", () => {
    const offenders = files
      .filter(
        ({ text }) =>
          /<Dialog[\s./>]/.test(text) || /import\s*\{[^}]*\bDialog\b[^}]*\}\s*from\s*"react-native-paper"/.test(text),
      )
      .map(({ name }) => name);
    expect(offenders).toEqual([]);
  });

  it("nobody uses the old footer and body pieces", () => {
    const offenders = files
      .filter(({ text }) => /\b(ModalActions|ModalActionsStacked|ModalBody|ModalTitle)\b/.test(text))
      .map(({ name }) => name);
    expect(offenders).toEqual([]);
  });

  it("every ModalSheet footer is a ModalFooter", () => {
    // Guards the guard: an empty list would pass without having checked anything.
    expect(footers.length).toBeGreaterThan(20);
    expect(footers.filter(({ ok }) => !ok).map(({ name }) => name)).toEqual([]);
  });

  it("no ModalSheet footer is only a Cancel or Close button", () => {
    const offenders = sheets
      .filter(({ tag }) => footerExpressions(tag).some(isLoneClose))
      .map(({ name }) => name);
    expect(offenders).toEqual([]);
  });

  it("a ModalSheet without a footer has the \"x\"", () => {
    const offenders = sheets
      .filter(({ tag }) => !/\bfooter=/.test(tag) && !/\bclose=/.test(tag))
      .map(({ name }) => name);
    expect(offenders).toEqual([]);
  });
});
