const PALETTE = [
  "#C97B5C",
  "#7B8A6B",
  "#4F6D7A",
  "#A8836A",
  "#8E5572",
  "#5C7457",
  "#B27E55",
  "#6E5773",
  "#A56B5D",
  "#5E7C8B",
];

export function avatarColorForName(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) {
    h = (h * 31 + name.charCodeAt(i)) >>> 0;
  }
  return PALETTE[h % PALETTE.length]!;
}
