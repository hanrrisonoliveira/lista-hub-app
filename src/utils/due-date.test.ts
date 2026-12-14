import { dueGroup, formatDay } from './due-date';

test('agrupa e escreve datas', () => {
  const today = new Date(2026, 11, 30);
  expect(dueGroup('2026-12-29', today)).toBe('overdue');
  expect(dueGroup('2026-12-30', today)).toBe('today');
  expect(dueGroup('2027-01-06', today)).toBe('week');
  expect(dueGroup('2027-01-07', today)).toBe('later');
  expect(dueGroup(null, today)).toBe('none');
  expect(formatDay('2026-12-31', today)).toBe('Amanhã');
  expect(formatDay('2027-01-02', today)).toBe('Sábado, 02/01/2027');
});
