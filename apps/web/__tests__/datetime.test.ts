import { formatRange, toIso, todayInputValue } from '@/lib/datetime';

describe('datetime', () => {
  it('formats range in Kyiv time zone (winter UTC+2, summer UTC+3)', () => {
    expect(formatRange('2030-03-05T08:00:00Z', '2030-03-05T09:30:00Z')).toBe(
      '05.03.2030, 10:00–11:30',
    );
    expect(formatRange('2030-07-10T05:00:00Z', '2030-07-10T06:00:00Z')).toBe(
      '10.07.2030, 08:00–09:00',
    );
  });

  it('converts local date and time inputs to ISO', () => {
    expect(toIso('2030-03-05', '10:00')).toBe(new Date('2030-03-05T10:00').toISOString());
  });

  it('formats date for input[type=date]', () => {
    expect(todayInputValue(new Date(2030, 0, 7))).toBe('2030-01-07');
  });
});
