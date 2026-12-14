/** Datas de tarefas são dias locais no formato AAAA-MM-DD, sem hora nem fuso. */
export function toDay(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function fromDay(day: string): Date {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(year, month - 1, date);
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

export const DUE_GROUPS = ['overdue', 'today', 'week', 'later', 'none'] as const;
export type DueGroup = (typeof DUE_GROUPS)[number];

export const DUE_GROUP_LABELS: Record<DueGroup, string> = {
  overdue: 'Atrasadas',
  today: 'Hoje',
  week: 'Próximos 7 dias',
  later: 'Depois',
  none: 'Sem data',
};

export function dueGroup(day: string | null, today: Date): DueGroup {
  if (!day) return 'none';
  const current = toDay(today);
  if (day < current) return 'overdue';
  if (day === current) return 'today';
  return day <= toDay(addDays(today, 7)) ? 'week' : 'later';
}

const WEEKDAYS = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];

export function formatDay(day: string, today: Date): string {
  if (day === toDay(today)) return 'Hoje';
  if (day === toDay(addDays(today, 1))) return 'Amanhã';
  const [year, month, date] = day.split('-');
  const short = Number(year) === today.getFullYear() ? `${date}/${month}` : `${date}/${month}/${year}`;
  return dueGroup(day, today) === 'week' ? `${WEEKDAYS[fromDay(day).getDay()]}, ${short}` : short;
}
