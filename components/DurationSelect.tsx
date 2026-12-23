import { durations, minutesBetween } from "@/lib/meetingTime";

type Slot = { startTime: string | Date; endTime: string | Date };
export default function DurationSelect({ en = false, slot, selected, onChange, locked = false }: {
  en?: boolean; slot?: Slot; selected?: number; onChange?: (value: number) => void; locked?: boolean;
}) {
  const value = slot ? minutesBetween(slot.startTime, slot.endTime) : selected ?? 30;
  const options = durations.includes(value) ? durations : [...durations, value];
  return <label className="block text-sm font-semibold text-slate-700">
    {en ? "Meeting duration" : "미팅 시간"}
    <select name="duration" defaultValue={value} disabled={locked} onChange={e => onChange?.(Number(e.target.value))}
      className="mt-1 block w-full rounded-xl border border-slate-200 bg-white p-3 text-sm">
      {options.map(n => <option key={n} value={n}>{n}{en ? " min" : "분"}</option>)}
    </select>
    {locked && <input type="hidden" name="duration" value={value}/>}
  </label>;
}
