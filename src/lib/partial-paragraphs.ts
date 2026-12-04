// Reads the answer's paragraphs out of JSON that is still being written, so they can be shown
// word by word. `{"paragraphs":["Breathe. Your mind is` gives ["Breathe. Your mind is"].
// Returns [] until the paragraphs have started.
export function partialParagraphs(json: string): string[] {
  const key = json.indexOf('"paragraphs"');
  if (key < 0) return [];
  let i = json.indexOf("[", key);
  if (i < 0) return [];
  const out: string[] = [];
  let cur: string | null = null; // the string being read, or null between strings
  for (i++; i < json.length; i++) {
    const c = json[i];
    if (cur === null) {
      if (c === "]") break;
      if (c === '"') cur = "";
      continue;
    }
    if (c === '"') {
      out.push(cur);
      cur = null;
    } else if (c === "\\") {
      const n = json[i + 1];
      if (n === undefined) break; // the escape isn't finished yet
      if (n === "u") {
        const hex = json.slice(i + 2, i + 6);
        if (hex.length < 4) break;
        cur += String.fromCharCode(parseInt(hex, 16));
        i += 5;
      } else {
        cur += ({ n: "\n", t: "\t", r: "", b: "", f: "" } as Record<string, string>)[n] ?? n;
        i++;
      }
    } else {
      cur += c;
    }
  }
  if (cur) out.push(cur);
  return out;
}
