const GENERIC_MEMORY_HEADINGS = new Set([
  "memory",
  "shared memory",
  "long-term memory",
  "long term memory",
  "durable memory",
  "durable memories",
]);

function normalizeMemoryLine(line: string): string {
  return line
    .trim()
    .replace(/^#{1,6}\s*/, "")
    .replace(/^[-*+]\s+/, "")
    .replace(/^\d+[.)]\s+/, "")
    .replace(/^>\s*/, "")
    .replace(/\[(.+?)\]\((.+?)\)/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

export function extractMemoryHighlights(content: string, limit = 3): string[] {
  const lines = content.replace(/\r\n?/g, "\n").split("\n");
  const output: string[] = [];
  const seen = new Set<string>();
  let inFrontMatter = false;
  let inFence = false;

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? "";
    const trimmed = line.trim();

    if (index === 0 && trimmed === "---") {
      inFrontMatter = true;
      continue;
    }
    if (inFrontMatter) {
      if (trimmed === "---") {
        inFrontMatter = false;
      }
      continue;
    }
    if (trimmed.startsWith("```")) {
      inFence = !inFence;
      continue;
    }
    if (inFence || !trimmed) {
      continue;
    }

    const normalized = normalizeMemoryLine(trimmed);
    if (!normalized || GENERIC_MEMORY_HEADINGS.has(normalized.toLowerCase())) {
      continue;
    }
    const key = normalized.toLowerCase();
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    output.push(normalized);
    if (output.length >= limit) {
      break;
    }
  }

  return output;
}

export function summarizeMemoryContent(content: string, maxChars = 220): string {
  const highlights = extractMemoryHighlights(content, Math.max(4, Math.ceil(maxChars / 48)));
  const summary = highlights.join(" ").trim();
  if (!summary) {
    return "";
  }
  if (summary.length <= maxChars) {
    return summary;
  }
  return `${summary.slice(0, Math.max(0, maxChars - 3)).trimEnd()}...`;
}
