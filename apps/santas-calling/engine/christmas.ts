/** Where today stands to Christmas, by the caller's own calendar. */
export type Season = { phase: 'before'; days: number } | { phase: 'eve' } | { phase: 'day' } | { phase: 'after' };

export function seasonOf(today: Date): Season {
  const month = today.getMonth(), date = today.getDate();
  if (month === 11 && date === 24) return { phase: 'eve' };
  if (month === 11 && date === 25) return { phase: 'day' };
  if (month === 11 && date > 25) return { phase: 'after' };
  // Whole days between the two dates, whatever the clock does in between.
  const year = today.getFullYear();
  const days = Math.round((Date.UTC(year, 11, 25) - Date.UTC(year, month, date)) / 86_400_000);
  return { phase: 'before', days };
}

export function seasonWords(season: Season): string {
  switch (season.phase) {
    case 'before': return `Christmas is ${season.days} days away. The sleigh is in the workshop being polished, and the reindeer are out practising their landings.`;
    case 'eve': return 'It is Christmas Eve. The sleigh is packed and the reindeer are in their harness, ready to fly tonight.';
    case 'day': return 'It is Christmas Day. The sleigh is home again and the reindeer are asleep in warm straw.';
    case 'after': return 'Christmas has just been. The sleigh is home and the reindeer are resting until next year.';
  }
}
