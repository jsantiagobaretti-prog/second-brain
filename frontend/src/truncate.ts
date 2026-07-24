/** Truncates on a word boundary near maxLength, for showing long note text
 * (full journal-style entries can run to thousands of characters) as a
 * scannable snippet. The full text is always still available via a title
 * attribute or similar on the element using this. */
export function truncate(text: string, maxLength = 200): string {
  const collapsed = text.replace(/\s+/g, " ").trim();
  if (collapsed.length <= maxLength) return collapsed;
  const cut = collapsed.slice(0, maxLength);
  const lastSpace = cut.lastIndexOf(" ");
  return (lastSpace > 0 ? cut.slice(0, lastSpace) : cut) + "…";
}
