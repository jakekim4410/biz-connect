export const durations = [30, 45, 60, 90, 120];
export const extension = 15;
export const capacity = 6;
export const warningMs = 5 * 60000;
export function minutesBetween(start: Date | string, end: Date | string) {
  return Math.round((new Date(end).getTime() - new Date(start).getTime()) / 60000);
}
export function slotEnd(start: Date, duration: number) {
  if (!durations.includes(duration) || !Number.isFinite(start.getTime())) return null;
  return new Date(start.getTime() + duration * 60000);
}
