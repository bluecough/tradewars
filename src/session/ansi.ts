const ESC = '\x1b[';
export const RESET = `${ESC}0m`;

function code(c: number, text: string): string {
  return `${ESC}${c}m${text}${RESET}`;
}

export const red = (t: string) => code(31, t);
export const green = (t: string) => code(32, t);
export const yellow = (t: string) => code(33, t);
export const blue = (t: string) => code(34, t);
export const magenta = (t: string) => code(35, t);
export const cyan = (t: string) => code(36, t);
export const white = (t: string) => code(37, t);
export const brightRed = (t: string) => code(91, t);
export const brightGreen = (t: string) => code(92, t);
export const brightYellow = (t: string) => code(93, t);
export const brightBlue = (t: string) => code(94, t);
export const brightMagenta = (t: string) => code(95, t);
export const brightCyan = (t: string) => code(96, t);
export const bold = (t: string) => `${ESC}1m${t}${RESET}`;
export const dim = (t: string) => `${ESC}2m${t}${RESET}`;

export function clearScreen(): string {
  return `${ESC}2J${ESC}H`;
}

export function pad(text: string, width: number): string {
  return text.length >= width ? text : text + ' '.repeat(width - text.length);
}

export function padNum(n: number | string, width: number): string {
  const s = String(n);
  return s.length >= width ? s : ' '.repeat(width - s.length) + s;
}

export function rule(width = 62, char = '-'): string {
  return dim(char.repeat(width));
}
