// Every pop-up is a components/ui/ModalSheet and its buttons are a
// components/ui/ModalFooter, which owns their order, sizes and busy state. This
// guard reads the source and fails when a screen goes back to Paper's dialog or
// to a footer of its own.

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
});
