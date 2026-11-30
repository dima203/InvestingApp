const monthFormatter = new Intl.DateTimeFormat('ru-RU', { month: 'long', year: 'numeric' });
const todayFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'long',
  weekday: 'long'
});

export function todayLabel(): string {
  const text = todayFormatter.format(new Date());
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function monthLabel(offset: number): string {
  const date = new Date();
  date.setDate(1);
  date.setMonth(date.getMonth() + offset);
  const text = monthFormatter.format(date).replace(' г.', '');
  return text.charAt(0).toUpperCase() + text.slice(1);
}
