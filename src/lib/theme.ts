/** Accent colour helpers. The default matches the original orange token. */
export const DEFAULT_ACCENT = "#d98a2e";

export function normalizeHex(input: string | null | undefined): string | null {
  if (!input) return null;
  const value = input.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(value)) return value;
  if (/^#[0-9a-f]{3}$/.test(value)) {
    return `#${value.slice(1).split("").map((part) => part + part).join("")}`;
  }
  return null;
}

function channelToLinear(channel: number): number {
  const value = channel / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const red = channelToLinear(parseInt(hex.slice(1, 3), 16));
  const green = channelToLinear(parseInt(hex.slice(3, 5), 16));
  const blue = channelToLinear(parseInt(hex.slice(5, 7), 16));
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrastForeground(hex: string): string {
  return luminance(hex) > 0.5 ? "#111111" : "#f5f5f5";
}

function shade(hex: string, amount: number): string {
  const factor = 1 - amount;
  const parts = [1, 3, 5].map((start) => {
    const value = Math.round(parseInt(hex.slice(start, start + 2), 16) * factor);
    return Math.max(0, Math.min(255, value)).toString(16).padStart(2, "0");
  });
  return `#${parts.join("")}`;
}

/** Apply an accent colour to every themed surface at runtime. */
export function applyAccent(color?: string | null): void {
  if (typeof document === "undefined") return;
  const accent = normalizeHex(color) ?? DEFAULT_ACCENT;
  const root = document.documentElement;
  const foreground = contrastForeground(accent);
  root.style.setProperty("--primary", accent);
  root.style.setProperty("--primary-foreground", foreground);
  root.style.setProperty("--primary-hover", shade(accent, 0.14));
  root.style.setProperty("--ring", accent);
  root.style.setProperty("--chart-1", accent);
  root.style.setProperty("--sidebar-primary", accent);
  root.style.setProperty("--sidebar-primary-foreground", foreground);
  root.style.setProperty("--sidebar-ring", accent);
  root.dataset["accent"] = accent;
}
