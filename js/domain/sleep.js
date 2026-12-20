// Medidor de sono: duração, dívida da semana e regularidade.

import { tr } from '../i18n.js';
import { addDays, toClock, toMinutes, today } from './dates.js';

/** Minutos dormidos entre dois horários, mesmo passando da meia-noite. */
export function sleepMinutes(bed, wake) {
  return (toMinutes(wake) - toMinutes(bed) + 1440) % 1440;
}

/** Horas recomendadas por idade (National Sleep Foundation). */
export function recommendedSleep(age) {
  if (age == null) return [7, 9];
  if (age < 14) return [9, 11];
  if (age < 18) return [8, 10];
  if (age < 65) return [7, 9];
  return [7, 8];
}

export function sleepStats(db, goal, date = today(), days = 14) {
  const nights = Array.from({ length: days }, (_, i) => {
    const day = addDays(date, i - days + 1);
    return { date: day, record: db.sleep.find((s) => s.date === day) || null };
  });
  const logged = nights.filter((n) => n.record);
  const week = nights.slice(-7).filter((n) => n.record);
  const average = week.length ? week.reduce((sum, n) => sum + n.record.minutes, 0) / week.length : null;
  const debt = week.reduce((sum, n) => sum + (goal - n.record.minutes), 0);
  return { nights, logged: logged.length, average, debt: Math.max(0, debt), regularity: regularity(logged.map((n) => n.record.bed)) };
}

/** Quanto o horário de dormir varia, em minutos (desvio médio). Trata 23:50 e 00:10 como vizinhos. */
export function regularity(beds) {
  if (beds.length < 3) return null;
  const values = beds.map((b) => (toMinutes(b) + 720) % 1440);
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  return {
    average: toClock(mean - 720),
    deviation: Math.round(values.reduce((sum, v) => sum + Math.abs(v - mean), 0) / values.length),
  };
}

/** Hora de ir para a cama: acordar menos a meta, menos 15 minutos para pegar no sono. */
export const bedtimeFor = (wake, goal) => toClock(toMinutes(wake) - goal - 15);

export const QUALITY = [tr('Péssimo'), tr('Ruim'), tr('Ok'), tr('Bom'), tr('Ótimo')];
