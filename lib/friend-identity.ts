/** The visible tag is derived from the existing code, so old accounts keep the same tag without a migration. */
export function friendTag(code: string): string {
  return (`0000${code.replace(/[^0-9]/g, "")}`).slice(-4);
}

export function parseFriendSearch(value: string): { name: string; tag: string } | null {
  const match = /^([^#]+?)\s*#([0-9]{4})$/.exec(value.trim());
  if (!match) return null;
  const name = match[1].trim();
  return name.length >= 2 && name.length <= 16 ? { name, tag: match[2] } : null;
}
