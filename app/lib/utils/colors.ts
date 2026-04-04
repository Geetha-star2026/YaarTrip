// Avatar colors from the prototype — assigned to members in order
const AVATAR_COLORS = [
  "#534AB7", // purple (organizer default)
  "#993C1D", // accent rust
  "#0F6E56", // success green
  "#854F0B", // gold
  "#A32D2D", // red
  "#185FA5", // blue
  "#7C3AED", // violet
  "#0E7490", // cyan
  "#B45309", // amber
  "#059669", // emerald
  "#6D28D9", // purple alt
  "#DC2626", // red alt
];

export function getAvatarColor(index: number): string {
  return AVATAR_COLORS[index % AVATAR_COLORS.length];
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}
