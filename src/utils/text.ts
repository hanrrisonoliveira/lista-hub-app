/** Minúsculas, sem acento e sem espaços repetidos, para comparar textos. */
export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** Corta sem partir um emoji ao meio: meio emoji é texto inválido para o banco. */
export const truncate = (text: string, max: number): string => [...text].slice(0, max).join('').trimEnd();

export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
