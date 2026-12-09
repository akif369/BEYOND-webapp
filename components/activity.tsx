"use client";

import { useState } from "react";
import { Activity, ArrowDown, ArrowUp, ArrowUpDown, Clock3, Dumbbell, Flame, Plus, Target } from "lucide-react";
import { createColumnHelper, flexRender, getCoreRowModel, getSortedRowModel, useReactTable, type SortingState } from "@tanstack/react-table";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { AppDrawer } from "@/components/ui/drawer";
import { toast } from "sonner";
import { gymDate } from "@/lib/member-passes";
import { type Member } from "@/lib/data";
import { useFitness } from "@/lib/store";
import { activitySummary, displayDay, displayLogDate, useActivityDate, useWorkoutHistory } from "@/lib/activity";

const periods = ["Week", "Month"] as const;
type Period = (typeof periods)[number];
type Entry = { id: string; title: string; date: string; minutes: number };
const column = createColumnHelper<Entry>();
const columns = [
  column.accessor("title", { header: "Workout", cell: (info) => <strong>{info.getValue()}</strong> }),
  column.accessor("date", { header: "Date", sortingFn: (a, b) => Date.parse(a.original.date) - Date.parse(b.original.date), cell: (info) => displayLogDate(info.getValue()) }),
  column.accessor("minutes", { header: "Duration", cell: (info) => `${info.getValue()} min` }),
];

export function ActivityPage({ member }: { member: Member }) {
  const [period, setPeriod] = useState<Period>("Week");
  const history = useWorkoutHistory(member);
  const [day, setDay] = useState("");
  const [logOpen, setLogOpen] = useState(false);
  const logActivity = useFitness((s) => s.logActivity);
  const date = useActivityDate();
  const summary = activitySummary(member, history, date, period);
  const filtered = day ? history.filter((e) => gymDate(new Date(e.date)) === day) : history;

  return (
    <>
      <div className="page-intro"><div className="section-kicker"><Activity size={15} /> YOUR PROGRESS</div><h1>Activity<span>.</span></h1><p>See the minutes you’ve put in and how they add up.</p></div>
      <div className="stats-grid">
        <Stat icon={<Clock3 size={20} />} label="Active minutes" value={`${summary.minutes} min`} tone="amber" />
        <Stat icon={<Dumbbell size={20} />} label="Sessions" value={String(summary.sessions)} tone="coral" />
        <Stat icon={<Target size={20} />} label={`${period === "Week" ? "Weekly" : "Monthly"} goal`} value={`${Math.round(summary.minutes / summary.goal * 100)}%`} tone="neutral" />
      </div>
      <section className="chart-panel" aria-labelledby="active-time-heading">
        <div className="chart-heading"><div><div className="section-kicker"><Flame size={15} /> ACTIVE TIME</div><h2 id="active-time-heading">Minutes in motion</h2></div>
          <div className="segmented" aria-label="Activity period">
            {periods.map((label) => <button key={label} aria-pressed={period === label} onClick={() => setPeriod(label)}>{label}</button>)}
          </div>
        </div>
        <div className="main-chart" role="img" aria-label={summary.bars.map(({ day, minutes }) => `${day} ${minutes} active minutes`).join(", ")}>
          <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
            <BarChart data={summary.bars} margin={{ top: 8, right: 5, bottom: 0, left: -14 }}>
              <CartesianGrid vertical={false} stroke="var(--line)" />
              <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: "var(--muted)", fontSize: 12 }} tickMargin={11} />
              <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: "var(--muted)", fontSize: 12 }} />
              <Tooltip cursor={{ fill: "var(--accent-soft)" }} formatter={(value) => [`${value} min`, "Active"]} contentStyle={{ color: "var(--ink)", borderRadius: 12, border: "1px solid var(--line)" }} />
              <Bar dataKey="minutes" maxBarSize={66} radius={[9, 9, 4, 4]} isAnimationActive={false}>
                {summary.bars.map(({ day }, index) => <Cell key={day} fill={period === "Week" ? (day === displayDay(date) ? "var(--accent)" : "var(--chart-secondary)") : (index === summary.bars.length - 1 ? "var(--accent)" : "var(--chart-secondary)")} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>
      <section className="history-section surface-panel" aria-labelledby="history-heading">
        <div className="library-heading"><h2 id="history-heading">Daily workout history</h2><Button variant="outline" onClick={() => setLogOpen(true)}><Plus size={16}/> Log workout</Button></div>
        <div className="history-controls"><label>Show date<input type="date" className="field" max={date} value={day} onChange={(e) => setDay(e.target.value)}/></label>
          <button className="section-link" onClick={() => setDay(date)}>Today</button><button className="section-link" onClick={() => setDay("")}>All dates</button></div>
        {day && <p className="field-note">{filtered.length} {filtered.length === 1 ? "session" : "sessions"} · {filtered.reduce((sum, e) => sum + e.minutes, 0)} active minutes</p>}
        {filtered.length ? <HistoryTable entries={filtered}/> : <p className="empty-state">No workouts logged for this day.</p>}
      </section>
      <AppDrawer open={logOpen} onOpenChange={setLogOpen} title="Log a workout" description={"Add a completed session for " + member.name + "."}>
        <form className="form-panel" onSubmit={(e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          const title = String(form.get("title") ?? "").trim();
          if (!title) { const input = e.currentTarget.elements.namedItem("title") as HTMLInputElement; input.setCustomValidity("Enter a workout name."); input.reportValidity(); return; }
          const on = String(form.get("date"));
          logActivity(title, Number(form.get("minutes")), on); setDay(on); setLogOpen(false); toast.success("Workout logged");
        }}>
          <label>Workout name<input name="title" required maxLength={80} onChange={(e) => e.currentTarget.setCustomValidity("")}/></label>
          <div className="form-pair"><label>Date<input type="date" name="date" max={date} defaultValue={day || date} required/></label>
          <label>Active minutes<input type="number" name="minutes" min={1} max={1440} required/></label></div>
          <Button type="submit">Save workout log</Button>
        </form>
      </AppDrawer>
    </>
  );
}

function Stat({ icon, label, value, tone }: { icon: React.ReactNode; label: string; value: string; tone: string }) {
  return <div className={`stat-card stat-${tone}`}><span>{icon}</span><p>{label}</p><strong>{value}</strong></div>;
}

function HistoryTable({ entries }: { entries: Entry[] }) {
  const [sorting, setSorting] = useState<SortingState>([{ id: "date", desc: true }]);
  const table = useReactTable({ data: entries, columns, state: { sorting }, onSortingChange: setSorting, getCoreRowModel: getCoreRowModel(), getSortedRowModel: getSortedRowModel() });
  return <div className="table-wrap"><table><thead>{table.getHeaderGroups().map((group) => <tr key={group.id}>{group.headers.map((header) => {
    const sorted = header.column.getIsSorted();
    const SortIcon = sorted === "asc" ? ArrowUp : sorted === "desc" ? ArrowDown : ArrowUpDown;
    return <th key={header.id} scope="col" aria-sort={sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : "none"}>
      <button type="button" onClick={header.column.getToggleSortingHandler()}>{flexRender(header.column.columnDef.header, header.getContext())}<SortIcon size={13} /></button>
    </th>;
  })}</tr>)}</thead><tbody>{table.getRowModel().rows.map((row) => <tr key={row.id}>{row.getVisibleCells().map((cell) => <td key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>)}</tr>)}</tbody></table></div>;
}

