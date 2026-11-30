'use client';

import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { formatDisplayDate, formatIDR, type TrajectoryComparisonResult } from '@/lib/finance';

interface ChartTooltipPayloadItem {
  name?: string;
  value?: number;
  color?: string;
  payload?: TrajectoryComparisonResult['points'][number];
}

function CustomTrajectoryTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: ChartTooltipPayloadItem[];
}) {
  if (!active || !payload || payload.length === 0) return null;
  const pt = payload[0]?.payload;
  if (!pt) return null;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-lg text-xs">
      <p className="font-heading font-semibold text-slate-900 mb-1.5">{pt.label}</p>
      <div className="space-y-1 tabular-nums">
        {pt.baselineBalance !== null && (
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-500">Baseline Plan</span>
            <span className="font-medium text-slate-700">{formatIDR(pt.baselineBalance)}</span>
          </div>
        )}
        {pt.actualBalance !== null && (
          <div className="flex items-center justify-between gap-4">
            <span className="text-[#059669]">Actual Logged</span>
            <span className="font-semibold text-[#059669]">{formatIDR(pt.actualBalance)}</span>
          </div>
        )}
        {pt.forecastBalance !== null && (
          <div className="flex items-center justify-between gap-4">
            <span className="text-[#0F766E]">Updated Forecast</span>
            <span className="font-semibold text-[#0F766E]">{formatIDR(pt.forecastBalance)}</span>
          </div>
        )}
        {(pt.monthContributions !== 0 || pt.monthYield !== 0) && (
          <div className="mt-1.5 border-t border-slate-100 pt-1.5 space-y-0.5 text-[11px] text-slate-500">
            <div className="flex justify-between gap-4">
              <span>Month Deposit:</span>
              <span>{formatIDR(pt.monthContributions, { signed: true })}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span>Est. Yield:</span>
              <span>+{formatIDR(pt.monthYield)}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function TrajectoryChart({
  trajectory,
  simulatedPoints,
}: {
  trajectory: TrajectoryComparisonResult;
  simulatedPoints?: Array<{ monthIso: string; simulatedBalance: number }>;
}) {
  const simMap = new Map(
    (simulatedPoints ?? []).map((p) => [p.monthIso.slice(0, 7), p.simulatedBalance])
  );

  const chartData = trajectory.points.map((pt) => ({
    ...pt,
    simulatedBalance: simMap.get(pt.monthIso.slice(0, 7)) ?? null,
  }));

  const varianceVariant =
    trajectory.variance.kind === 'ahead' || trajectory.variance.kind === 'on_track'
      ? 'emerald'
      : trajectory.variance.kind === 'behind'
        ? 'amber'
        : 'slate';

  return (
    <Card>
      <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle>Projected vs. Actual Growth</CardTitle>
          <CardDescription>
            Tracks your original baseline, verified actual deposits, and live recalculated forecast.
          </CardDescription>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={varianceVariant}>{trajectory.variance.label}</Badge>
          {trajectory.variance.forecastDateIso && (
            <Badge variant="slate">
              Finish: {formatDisplayDate(trajectory.variance.forecastDateIso)}
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent>
        <div
          className="h-[300px] w-full min-w-0"
          role="region"
          aria-label={`Projected versus actual savings trajectory chart. Current status: ${trajectory.variance.label}.`}
        >
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartData} margin={{ top: 10, right: 12, left: 4, bottom: 0 }}>
              <defs>
                <linearGradient id="forecastGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#0F766E" stopOpacity={0.18} />
                  <stop offset="95%" stopColor="#0F766E" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: '#64748B', fontSize: 11 }}
                tickLine={false}
                axisLine={{ stroke: '#E2E8F0' }}
                minTickGap={28}
              />
              <YAxis
                tickFormatter={(val: number) => formatIDR(val, { compact: true })}
                tick={{ fill: '#64748B', fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                width={72}
              />
              <Tooltip content={<CustomTrajectoryTooltip />} />
              <Line
                type="monotone"
                dataKey="baselineBalance"
                name="Baseline Plan"
                stroke="#94A3B8"
                strokeWidth={2}
                strokeDasharray="5 5"
                dot={false}
                connectNulls
              />
              <Area
                type="monotone"
                dataKey="forecastBalance"
                name="Updated Forecast"
                stroke="#0F766E"
                strokeWidth={2}
                strokeDasharray="2 3"
                fill="url(#forecastGrad)"
                dot={false}
                connectNulls
              />
              <Line
                type="monotone"
                dataKey="actualBalance"
                name="Actual Balance"
                stroke="#059669"
                strokeWidth={3}
                dot={{ r: 3, fill: '#059669' }}
                activeDot={{ r: 5 }}
                connectNulls
              />
              {simulatedPoints && simulatedPoints.length > 0 && (
                <Line
                  type="monotone"
                  dataKey="simulatedBalance"
                  name="What-If Scenario"
                  stroke="#4F46E5"
                  strokeWidth={2.5}
                  dot={false}
                  connectNulls
                />
              )}
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 border-t-2 border-dashed border-slate-400" />
            Baseline Plan
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1 w-4 rounded-full bg-[#059669]" />
            Actual Logged
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 border-t-2 border-dotted border-[#0F766E]" />
            Dynamic Forecast
          </span>
          {simulatedPoints && simulatedPoints.length > 0 && (
            <span className="inline-flex items-center gap-1.5 font-medium text-[#4F46E5]">
              <span className="h-1 w-4 rounded-full bg-[#4F46E5]" />
              What-If Accelerator
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
