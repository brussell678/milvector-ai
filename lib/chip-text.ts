// The entries in text typed or pasted into a tag box (components/ui/chip-input.tsx):
// one per line, and one per comma where commas separate entries.
export function splitChipText(raw: string, commaSeparates: boolean): string[] {
  return raw
    .split(commaSeparates ? /[,\n]/ : /\n/)
    .map((x) => x.trim())
    .filter(Boolean)
    .filter((x, i, all) => all.indexOf(x) === i);
}
