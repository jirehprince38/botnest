"use client";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const axis = { stroke: "hsl(215 14% 45%)", fontSize: 11, tickLine: false, axisLine: false } as const;
const tip = { contentStyle: { background: "hsl(222 22% 9%)", border: "1px solid hsl(222 16% 22%)", borderRadius: 8, fontSize: 12 } };

export function UsageBars({ data, unit = "MB" }: { data: { name: string; used: number; limit: number }[]; unit?: string }) {
  if (!data.length) return <div className="flex h-56 items-center justify-center text-sm text-muted-foreground">No data yet</div>;
  return (
    <ResponsiveContainer width="100%" height={224}>
      <BarChart data={data} barGap={4}>
        <CartesianGrid stroke="hsl(222 16% 17%)" vertical={false} />
        <XAxis dataKey="name" {...axis} />
        <YAxis {...axis} width={40} unit={unit === "%" ? "%" : ""} />
        <Tooltip {...tip} cursor={{ fill: "hsl(222 18% 14%)" }} />
        <Bar dataKey="used" name="In use" fill="hsl(238 84% 67%)" radius={[4, 4, 0, 0]} />
        <Bar dataKey="limit" name="Allocated" fill="hsl(222 16% 26%)" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function HistoryChart({ data }: { data: { t: string; cpu: number; ram: number }[] }) {
  if (data.length < 2) return <div className="flex h-56 items-center justify-center text-sm text-muted-foreground">Collecting data - history appears after a minute of heartbeats.</div>;
  return (
    <ResponsiveContainer width="100%" height={224}>
      <AreaChart data={data}>
        <CartesianGrid stroke="hsl(222 16% 17%)" vertical={false} />
        <XAxis dataKey="t" {...axis} minTickGap={40} />
        <YAxis {...axis} width={36} domain={[0, 100]} unit="%" />
        <Tooltip {...tip} />
        <Area type="monotone" dataKey="cpu" name="CPU %" stroke="hsl(238 84% 67%)" fill="hsl(238 84% 67% / .15)" strokeWidth={2} />
        <Area type="monotone" dataKey="ram" name="RAM %" stroke="hsl(152 60% 45%)" fill="hsl(152 60% 45% / .12)" strokeWidth={2} />
      </AreaChart>
    </ResponsiveContainer>
  );
}
