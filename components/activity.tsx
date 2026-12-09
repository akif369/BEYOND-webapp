"use client";

import { useMemo, useState } from "react";
import { Activity, ArrowDown, ArrowUp, ArrowUpDown, Clock3, Dumbbell, Flame, Target } from "lucide-react";
import { createColumnHelper, flexRender, getCoreRowModel, getSortedRowModel, useReactTable, type SortingState } from "@tanstack/react-table";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { workouts, type Member } from "@/lib/data";
import { useMemberData } from "@/lib/store";
import { activitySummary, displayDay, displayLogDate, useActivityDate } from "@/lib/activity";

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
  const { activity } = useMemberData();
  const date = useActivityDate();
  const summary = activitySummary(member, activity, date, period);
  const history = useMemo(() => [
    ...activity,
    { id: "sample-1", title: workouts[0].title, date: "2026-12-02T10:00:00+05:30", minutes: 32 },
    { id: "sample-2", title: workouts[1].title, date: "2026-12-01T10:00:00+05:30", minutes: 18 },
    { id: "sample-3", title: workouts[2].title, date: "2026-11-30T10:00:00+05:30", minutes: 24 },
  ].slice(0, activity.length + Math.min(3, member.series)), [activity, member.series]);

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
      <section className="history-section" aria-labelledby="history-heading"><h2 id="history-heading">Recent workouts</h2><HistoryTable entries={history} /></section>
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

