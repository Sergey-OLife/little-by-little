import { createEmptyCard, fsrs, Rating } from './assets/fsrs.mjs';

export { Rating };
export const MINUTE = 60_000;
export const DAY = 24 * 60 * MINUTE;
export const MAX_REVIEW_INTERVAL = 3650;
export const DEFAULT_SETTINGS = { dailyLimit: 12, explanationLanguage: 'ru', pilotMinutes: 10 };
const DIALOGUE_REVIEW_DAYS = [2, 7, 21, 60, 180];

const engine = fsrs({
  request_retention: 0.9,
  maximum_interval: MAX_REVIEW_INTERVAL,
  enable_short_term: true,
  learning_steps: ['1m', '10m'],
  relearning_steps: ['10m'],
  enable_fuzz: false,
});

function asCard(saved, now) {
  if (!saved) return createEmptyCard(now);
  return {
    ...saved, due: new Date(saved.due),
    last_review: saved.last_review ? new Date(saved.last_review) : undefined,
  };
}

function localDayNum(d) {
  return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000);
}

// ts-fsrs считает elapsed_days по UTC-датам. Нам нужна локальная граница 00:00,
// поэтому подменяем только входной last_review на дату с нужной разницей дат.
export function reviewChoices(saved, now) {
  const card = asCard(saved, now);
  const nowDate = new Date(now);
  if (card.last_review) {
    const days = Math.max(0, localDayNum(nowDate) - localDayNum(new Date(card.last_review)));
    card.last_review = new Date(Date.UTC(nowDate.getUTCFullYear(), nowDate.getUTCMonth(), nowDate.getUTCDate() - days));
  }
  return engine.repeat(card, now);
}

export function retrievability(card, now) {
  if (!card) return 0;
  return engine.get_retrievability(asCard(card, now), now, false);
}

export function dayKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return [year, month, day].join('-');
}

export function shiftDay(date, days) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

export function nextDialogueReview(reviewsDone, now) {
  const days = DIALOGUE_REVIEW_DAYS[reviewsDone];
  return {
    reviews_done: reviewsDone,
    next_review_date: days === undefined ? null : dayKey(shiftDay(now, days)),
  };
}

export function isDialogueReviewRecommended(progress, now) {
  const interval = DIALOGUE_REVIEW_DAYS[progress?.reviews_done];
  if (!interval || !progress.next_review_date) return false;
  const daysLate = (Date.parse(dayKey(now)) - Date.parse(progress.next_review_date)) / DAY;
  // The due day is visible. The course hides the reminder during the short overdue grace period.
  return daysLate === 0 || daysLate >= interval / 4;
}

export function streakFrom(days, now = new Date()) {
  let date = now;
  if (!days[dayKey(date)]?.answers) date = shiftDay(date, -1);
  let count = 0;
  while (days[dayKey(date)]?.answers) {
    count += 1;
    date = shiftDay(date, -1);
  }
  return count;
}

export function dueCards(cards, saved, now = new Date()) {
  return cards.filter(card => saved[card.id] && timeOf(saved[card.id].due) <= +now)
    .sort((a, b) => timeOf(saved[a.id].due) - timeOf(saved[b.id].due));
}

export function difficultyScore(card, saved) {
  const progress = saved[card.id];
  return (progress?.difficulty ?? 0) + (progress?.lapses ?? 0);
}

export function timeOf(date) {
  return new Date(date).getTime();
}

export function intervalText(now, due) {
  const gap = Math.max(MINUTE, due - now);
  if (gap < 60 * MINUTE) return 'через ' + Math.round(gap / MINUTE) + ' мин';
  if (gap < DAY) return 'через ' + Math.round(gap / (60 * MINUTE)) + ' ч';
  return 'через ' + Math.round(gap / DAY) + ' дн.';
}

export function normalize(value) {
  return value.toLowerCase().normalize('NFKC').replace(/ё/g, 'е')
    .replace(/[’‘`´]/g, "'")
    .replace(/[.!?,:;"“”«»]/g, '')
    .replace(/\s+/g, ' ').trim();
}

function shiftMonth(date, offset) {
  const month = new Date(date.getFullYear(), date.getMonth() + offset, 1);
  const lastDay = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  month.setDate(Math.min(date.getDate(), lastDay));
  return month;
}

export function scheduledYear(dueDates, now) {
  const months = Array.from({ length: 12 }, (_, index) => ({
    from: shiftMonth(now, index), until: shiftMonth(now, index + 1), count: 0,
  }));
  for (const value of dueDates) {
    const due = timeOf(value);
    const month = months.find(({ from, until }) => due > +now && due >= +from && due < +until);
    if (month) month.count += 1;
  }
  return months;
}
