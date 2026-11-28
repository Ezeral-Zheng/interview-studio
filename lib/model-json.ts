// Some provider tool arguments contain literal control characters inside JSON
// strings (notably multiline code). Escape them without changing their text.
export function parseModelJson(value: string): unknown {
  let quoted = false,
    escaped = false,
    normalized = "";
  for (const char of value) {
    if (quoted && char.charCodeAt(0) < 32) {
      if (escaped) normalized += "\\";
      normalized += `\\u${char.charCodeAt(0).toString(16).padStart(4, "0")}`;
      escaped = false;
      continue;
    }
    normalized += char;
    if (escaped) escaped = false;
    else if (char === "\\" && quoted) escaped = true;
    else if (char === '"') quoted = !quoted;
  }
  return JSON.parse(normalized);
}
