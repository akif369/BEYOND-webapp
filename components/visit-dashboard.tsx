"use client";

import { useMemo, useState } from "react";
import { Activity, CalendarCheck2, CalendarDays, ChevronDown, Clock3, Flame, Footprints, MapPin } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import type { Visit } from "@/lib/member-api-contract";
import { duration, visitDay, visitInsights, visitLength, visitZone } from "@/lib/visit-insights";
import "./visit-dashboard.css";

const clock = new Intl.DateTimeFormat("en-IN", { timeZone: visitZone, hour: "numeric", minute: "2-digit", hour12: true });
const format = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...options });
const shortDay = format({ month: "short", day: "numeric" });
const weekday = format({ weekday: "long" });
const monthLabel = format({ month: "long", year: "numeric" });
const monthShort = format({ month: "short" });
const fullDate = format({ day: "numeric", month: "short", year: "numeric" });
type Insights = ReturnType<typeof visitInsights>;
type Week = Insights["bars"][number];
const plural = (n: number, noun: string) => n + " " + noun + (n === 1 ? "" : "s");
const rangeText = (start: string, end: string) =>
  shortDay.format(Date.parse(start)) + " – " + shortDay.format(Date.parse(end));
const weekText = (bar: Week, unit = "active day") => bar.count === null ? "Not loaded" :
  (bar.partial ? "At least " : "") + plural(bar.count, unit);

function WeeklyVisits({ data }: { data: Insights }) {
  const bars = data.weeklyVisits.map((bar, index) => ({
    ...bar, week: "W" + (index + 1),
    label: bar.count === null ? "—" : String(bar.count) + (bar.partial ? "+" : ""),
  }));
  const max = Math.max(3, ...bars.map(bar => bar.count ?? 0));
  const step = Math.ceil(max / 3);
  const axis = { fill: "#b7b7b7", fontSize: 12 };
  return <section className="visit-panel weekly-visits" aria-labelledby="weekly-visits-title">
    <div className="visit-heading">
      <h2 id="weekly-visits-title">Weekly visits</h2><span>Last 8 weeks</span>
    </div>
    {data.visitsPerWeek === null
      ? <p className="weekly-incomplete">Load earlier visits to see your weekly average.</p>
      : <p className="weekly-average">{data.visitsPerWeek.toFixed(1)} visits/week</p>}
    <div className="weekly-chart">
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <BarChart data={bars} margin={{ top: 26, right: 4, bottom: 0, left: 0 }} barCategoryGap="18%">
          <CartesianGrid vertical={false} stroke="#ffffff20" />
          <YAxis width={max >= 100 ? 36 : 24} tickMargin={6} axisLine={false} tickLine={false}
            ticks={[0, step, step * 2, step * 3]} domain={[0, step * 3]} tick={axis} />
          <XAxis dataKey="week" interval={0} tickMargin={10} axisLine={false} tickLine={false} tick={axis} />
          <Tooltip cursor={{ fill: "#ffffff0a" }} filterNull={false} content={({ active, payload }) => {
            const bar = payload?.[0]?.payload as Week | undefined;
            return active && bar ? <div className="visit-tooltip">
              <span>{rangeText(bar.date, bar.end)}</span><strong>{weekText(bar, "visit")}</strong>
            </div> : null;
          }} />
          <Bar dataKey="count" name="Visits" maxBarSize={64} minPointSize={2} radius={[6, 6, 0, 0]} isAnimationActive={false}>
            {bars.map((bar, i) => <Cell key={bar.date} fill={bar.count === null ? "transparent" :
              i === bars.length - 1 ? "#10bb89" : "#168363"} />)}
            <LabelList dataKey="label" position="top" fill="#f1f1f1" fontWeight={600} fontSize={13} offset={7} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
    <p className="weekly-caption"><span>{rangeText(bars[0].date, data.today)}</span><span>W8 is this week so far</span></p>
    <ul className="sr-only" aria-label="Weekly visit counts">{bars.map(bar =>
      <li key={bar.date}>{bar.week}, {rangeText(bar.date, bar.end)}, {weekText(bar, "visit")}</li>)}</ul>
  </section>;
}

function ConsistencyGraph({ bars }: Pick<Insights, "bars">) {
  const max = Math.max(2, ...bars.map(bar => bar.count ?? 0));
  const tickLabels = bars.filter((_, index) => index % (bars.length / 4) === 0).map(bar => bar.date);
  return <div className="consistency-chart">
    <ResponsiveContainer width="100%" height="100%" minWidth={0}>
      <BarChart data={bars} margin={{ top: 8, right: 10, left: 0, bottom: 0 }} barCategoryGap="20%">
        <CartesianGrid vertical={false} stroke="#ffffff24" strokeDasharray="3 5" />
        <YAxis domain={[0, max]} allowDecimals={false} width={22} tickMargin={8} tickLine={false} axisLine={false}
          tick={{ fill: "#c6cbc7", fontSize: 12 }} />
        <XAxis dataKey="date" ticks={tickLabels} interval={0} tickLine={false} axisLine={false} tickMargin={10}
          tickFormatter={date => shortDay.format(Date.parse(date))} tick={{ fill: "#c6cbc7", fontSize: 12 }} />
        <Tooltip cursor={{ fill: "#ffffff0d" }} filterNull={false} content={({ active, payload }) => {
          const bar = payload?.[0]?.payload as Week | undefined;
          return active && bar ? <div className="visit-tooltip">
            <span>{rangeText(bar.date, bar.end)}</span><strong>{weekText(bar)}</strong>
          </div> : null;
        }} />
        <Bar dataKey="count" name="Active days" minPointSize={3} maxBarSize={36}
          background={{ fill: "#ffffff0c", radius: 6 }} radius={[6, 6, 2, 2]} isAnimationActive={false}>
          {bars.map(bar => <Cell key={bar.date} fill={bar.count === null ? "transparent" : bar.count === 0 ? "#85938c" : "var(--accent)"} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
    <ul className="sr-only" aria-label="Active days per week">{bars.map(bar =>
      <li key={bar.date}>{rangeText(bar.date, bar.end)}, {weekText(bar)}</li>)}</ul>
  </div>;
}

function VisitStats({ data }: { data: Insights }) {
  const stats = [
    { icon: Footprints, title: "Check-ins", value: data.checkIns, tone: "green" },
    { icon: Clock3, title: "Time at gym", value: data.time ? duration(data.time) : "—", tone: "blue" },
    { icon: Flame, title: "Best streak", value: plural(data.best, "day"), tone: "orange" },
    { icon: CalendarCheck2, title: "Active weeks", value: data.activeWeeks, tone: "purple" },
  ];
  return <section className="visit-stats visit-panel" aria-labelledby="visit-stats-title">
    <h2 id="visit-stats-title">Visit insights</h2>
    <dl>{stats.map(({ icon: Icon, title, value, tone }) =>
      <div key={title}><dt><span className={"metric-icon " + tone}><Icon size={18} aria-hidden="true" /></span>{title}</dt>
        <dd>{value}</dd></div>)}</dl>
    <p>Gym time counts completed visits once, even when they overlap.</p>
  </section>;
}

function VisitDay({ day, asOf, gym, today }: { day: Insights["days"][number]; asOf: string; gym: string; today: string }) {
  const date = Date.parse(day.date);
  const latest = day.entries[0];
  const branches = new Set(day.entries.map(entry => entry.branch ?? gym));
  const ongoing = !latest.checkOutAt && day.date === today;
  return <li><details>
    <summary>
      <time className="visit-date" dateTime={day.date}><span>{monthShort.format(date)}</span>{Number(day.date.slice(-2))}</time>
      <span className="visit-day-info">
        <strong>{day.date === today ? "Today" : weekday.format(date)}{day.date.slice(0,4) !== today.slice(0,4) && " · " + day.date.slice(0,4)}</strong>
        <span><MapPin size={13} aria-hidden="true" />{branches.size === 1 ? latest.branch ?? gym : branches.size + " branches"}</span>
      </span>
      <span className="visit-day-count">{plural(day.entries.length, "check-in")}</span>
      <span className="visit-day-time">{ongoing ? "Checked in" : day.time ? duration(day.time) : "—"}</span>
      <ChevronDown size={18} aria-hidden="true" />
    </summary>
    <ol aria-label={"Check-ins on " + fullDate.format(date)}>{day.entries.map(item => {
      const length = visitLength(item, asOf);
      return <li key={item.id}>
        <div><strong>{item.branch ?? gym}</strong>
          <div><time dateTime={item.checkInAt}>{clock.format(Date.parse(item.checkInAt))}</time>
            {length !== null && item.checkOutAt && <> – <time dateTime={item.checkOutAt}>
              {clock.format(Date.parse(item.checkOutAt))}{visitDay(item.checkOutAt) !== day.date &&
                " (" + shortDay.format(Date.parse(visitDay(item.checkOutAt))) + ")"}
            </time></>}
          </div>
        </div>
        <span>{length !== null ? duration(length) : item.checkOutAt ? "Invalid checkout" :
          day.date === today ? "Checked in" : "No checkout"}</span>
      </li>;
    })}</ol>
  </details></li>;
}

type Props = {
  items: Visit[]; asOf: string; gym: string; hasMore: boolean;
  loading: boolean; error: boolean; loadMore: () => void;
};

export default function VisitDashboard({ items, asOf, gym, hasMore, loading, error, loadMore }: Props) {
  const [weeks, setWeeks] = useState(16);
  const [month, setMonth] = useState("");
  const data = useMemo(() => visitInsights(items, asOf, weeks, hasMore), [items, asOf, weeks, hasMore]);
  const months = [...new Set(data.days.map(day => day.date.slice(0, 7)))];
  const history = data.days.filter(day => day.date.startsWith(month));
  const loadButton = <Button variant="outline" disabled={loading} onClick={loadMore}>
    {loading ? "Loading…" : "Load earlier visits"}</Button>;
  if (!data.days.length) return <div className="visit-panel visits-empty">
    <CalendarDays size={28} aria-hidden="true" /><h2>No visits yet</h2>
    <p>Your first gym check-in will start your weekly chart.</p>
  </div>;
  return <div className="visit-dashboard">
    <div className="visit-overview">
      <section className="visit-panel consistency-panel" aria-labelledby="consistency-title">
        <div className="visit-heading">
          <h2 id="consistency-title"><Activity size={21} aria-hidden="true" />Consistency</h2>
          <div role="group" aria-label="Consistency period" className="visit-period">
            {[4, 8, 16].map(n => <button key={n} type="button" aria-label={n + " weeks"}
              aria-pressed={weeks === n} onClick={() => setWeeks(n)}>{n}W</button>)}
          </div>
        </div>
        <div className="visit-total" aria-live="polite">
          <div><strong>{data.activeDays}</strong> active {data.activeDays === 1 ? "day" : "days"}</div>
          <span>{rangeText(data.start, data.today)}</span>
        </div>
        <ConsistencyGraph bars={data.bars} />
        <div className="visit-key"><span>Active days per week</span>{data.partial && <span>Gaps need more data</span>}</div>
      </section>
      <VisitStats data={data} />
    </div>
    <WeeklyVisits data={data} />
    {(data.partial || data.visitsPerWeek === null) && <aside className="visit-partial">
      <span>Only loaded visits are counted. Load earlier visits for complete totals.</span>{loadButton}
    </aside>}
    {error && <p role="alert">Couldn’t load earlier visits. Please try again.</p>}
    <section className="visit-history visit-panel" aria-labelledby="visit-history-title">
      <div className="visit-heading">
        <h2 id="visit-history-title">Visit history</h2>
        <label><CalendarDays size={16} aria-hidden="true" />
          <select aria-label="Filter history by month" value={month} onChange={event => setMonth(event.target.value)}>
            <option value="">All months</option>
            {months.map(key => <option key={key} value={key}>{monthLabel.format(Date.parse(key + "-01"))}</option>)}
          </select>
          <ChevronDown size={15} aria-hidden="true" />
        </label>
      </div>
      <ul className="member-visits" aria-label="Visit history">
        {history.map(day => <VisitDay key={day.date} day={day} gym={gym} asOf={asOf} today={data.today} />)}
      </ul>
      {hasMore && <div className="visit-load">{loadButton}</div>}
    </section>
  </div>;
}
