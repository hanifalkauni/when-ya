'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Check, RotateCcw, Share2 } from 'lucide-react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Button } from '@/components/ui/button';
import {
  formatIDR,
  parseQuickSimSearchParams,
  QUICK_SIM_DEFAULTS,
  runQuickSimulation,
  type QuickSimParams,
  type QuickSimPoint,
} from '@/lib/finance';

interface SimTooltipItem {
  name?: string;
  value?: number;
  color?: string;
  payload?: QuickSimPoint;
}

function QuickSimTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: SimTooltipItem[];
}) {
  if (!active || !payload || payload.length === 0) return null;
  const pt = payload[0]?.payload;
  if (!pt) return null;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-lg text-xs">
      <p className="font-semibold text-slate-900 mb-1.5">{pt.label}</p>
      <div className="space-y-1 tabular-nums">
        <div className="flex items-center justify-between gap-4">
          <span className="text-[#2563eb] font-medium">Rekomendasi Snowball</span>
          <span className="font-semibold text-slate-900">{formatIDR(pt.acc)}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-500">Flat Rp 1 Jt/bln + THR</span>
          <span className="font-medium text-slate-700">{formatIDR(pt.flat)}</span>
        </div>
        <div className="flex items-center justify-between gap-4 border-t border-slate-100 pt-1">
          <span className="text-emerald-600">Target Nikah</span>
          <span className="font-medium text-emerald-700">{formatIDR(pt.target)}</span>
        </div>
      </div>
    </div>
  );
}

export function QuickSimulationWorkspace() {
  const [params, setParams] = useState<QuickSimParams>(QUICK_SIM_DEFAULTS);
  const [urlHydrated, setUrlHydrated] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setParams(parseQuickSimSearchParams(window.location.search));
    setUrlHydrated(true);
  }, []);

  useEffect(() => {
    if (!urlHydrated) return;
    const url = new URL(window.location.href);
    (Object.keys(params) as Array<keyof QuickSimParams>).forEach((key) => {
      url.searchParams.set(key, String(params[key]));
    });
    window.history.replaceState({}, '', url.toString());
  }, [params, urlHydrated]);

  const sim = useMemo(() => runQuickSimulation(params), [params]);

  const updateParam = <K extends keyof QuickSimParams>(key: K, value: number) => {
    setParams((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const handleReset = () => {
    setParams(QUICK_SIM_DEFAULTS);
  };

  const handleShare = async () => {
    const shareUrl = window.location.href;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        throw new Error('Clipboard API unavailable');
      }
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = shareUrl;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 antialiased">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Header */}
        <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="mb-2 flex flex-wrap items-center gap-3 text-xs font-medium text-slate-500">
              <Link href="/" className="inline-flex items-center gap-1 hover:text-slate-900">
                <ArrowLeft className="h-3.5 w-3.5" />
                Kembali ke Beranda
              </Link>
              <span className="text-slate-300">•</span>
              <Link href="/plan" className="hover:text-[#0F766E] hover:underline">
                Budget Planner (/plan)
              </Link>
            </div>
            <h1 className="font-heading text-2xl sm:text-3xl font-bold text-slate-900">
              Simulasi Akselerasi Tabungan Nikah
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Perbandingan skenario statis vs strategi snowball pasca-cicilan, suntikan THR, side
              job, dan imbal hasil investasi.
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleReset}
              className="text-xs"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Default
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleShare}
              className={
                copied
                  ? 'bg-emerald-600 text-xs text-white hover:bg-emerald-700'
                  : 'bg-blue-600 text-xs text-white hover:bg-blue-700'
              }
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Link Tersalin!
                </>
              ) : (
                <>
                  <Share2 className="h-3.5 w-3.5" />
                  Salin Link Skenario
                </>
              )}
            </Button>
          </div>
        </header>

        {/* Summary Cards */}
        <section className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Target Dana Nikah
            </p>
            <p className="mt-1 text-xl font-bold text-slate-900 tabular-nums">
              {formatIDR(params.target)}
            </p>
            <p className="mt-1 text-xs text-slate-400">Acuan awal: Desember 2026</p>
          </div>

          <div className="relative overflow-hidden rounded-xl border border-blue-200 bg-white p-5 shadow-sm">
            <div className="pointer-events-none absolute top-0 right-0 h-16 w-16 rounded-bl-full bg-blue-50" />
            <p className="text-xs font-medium uppercase tracking-wider text-blue-600">
              Terkumpul (Rekomendasi)
            </p>
            <p className="mt-1 text-xl font-bold text-blue-700 tabular-nums">
              {formatIDR(sim.finalAcc)}
            </p>
            <p className="mt-1 text-xs font-medium text-emerald-600 tabular-nums">
              {sim.accEtaText}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Terkumpul (Flat + THR)
            </p>
            <p className="mt-1 text-xl font-bold text-slate-700 tabular-nums">
              {formatIDR(sim.finalFlat)}
            </p>
            <p className="mt-1 text-xs text-slate-500 tabular-nums">{sim.flatEtaText}</p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Efisiensi Waktu
            </p>
            <p className="mt-1 text-xl font-bold text-emerald-600 tabular-nums">
              {sim.timeSavedLabel}
            </p>
            <p className="mt-1 text-xs text-slate-400">Dibanding skenario flat</p>
          </div>
        </section>

        {/* Main Grid: Chart & Sliders */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Chart Section */}
          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-8">
            <div>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-base font-semibold text-slate-800">
                  Proyeksi Akumulasi Dana
                </h2>
                <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700">
                  Live Update
                </span>
              </div>
              <div className="h-80 w-full sm:h-[440px]">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart
                    data={sim.points}
                    margin={{ top: 10, right: 12, left: 4, bottom: 8 }}
                  >
                    <defs>
                      <linearGradient id="quickSimBlueGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#2563eb" stopOpacity={0.22} />
                        <stop offset="95%" stopColor="#2563eb" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="#f1f5f9" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      tickLine={false}
                      axisLine={{ stroke: '#e2e8f0' }}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(val: number) => `Rp ${(val / 1_000_000).toFixed(0)} Jt`}
                      width={72}
                    />
                    <Tooltip content={<QuickSimTooltip />} />
                    <Legend
                      verticalAlign="bottom"
                      iconType="circle"
                      wrapperStyle={{ fontSize: 12, paddingTop: 12 }}
                    />
                    <Area
                      type="monotone"
                      dataKey="acc"
                      name="Rekomendasi Snowball + Side Job + THR + RDPU"
                      stroke="#2563eb"
                      strokeWidth={2.5}
                      fill="url(#quickSimBlueGrad)"
                      dot={{ r: 2, fill: '#2563eb' }}
                      activeDot={{ r: 4 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="flat"
                      name="Flat Rp 1 Jt/bln + THR (0% Return)"
                      stroke="#64748b"
                      strokeWidth={2}
                      strokeDasharray="5 5"
                      dot={{ r: 1.5, fill: '#64748b' }}
                    />
                    <Line
                      type="monotone"
                      dataKey="target"
                      name="Garis Target Nikah"
                      stroke="#10b981"
                      strokeWidth={1.5}
                      strokeDasharray="3 3"
                      dot={false}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>
            <p className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-400">
              *Asumsi: Bulan 1–3 menggunakan tabungan awal + alokasi side job, lalu meningkat mulai
              bulan ke-4. Suntikan THR masuk setiap kelipatan 12 bulan (bulan ke-12, 24, 36, dst).
            </p>
          </div>

          {/* Controls / Sliders Section */}
          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-4">
            <h2 className="border-b border-slate-100 pb-3 text-base font-semibold text-slate-800">
              Parameter Simulasi
            </h2>

            {/* Target Goal */}
            <div>
              <div className="mb-1 flex justify-between text-sm">
                <label htmlFor="qs-target" className="font-medium text-slate-700">
                  Target Dana Nikah
                </label>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {formatIDR(params.target)}
                </span>
              </div>
              <input
                id="qs-target"
                type="range"
                min={30_000_000}
                max={150_000_000}
                step={5_000_000}
                value={params.target}
                onChange={(e) => updateParam('target', Number(e.target.value))}
                className="w-full cursor-pointer accent-[#2563eb]"
              />
            </div>

            {/* Base Monthly */}
            <div>
              <div className="mb-1 flex justify-between text-sm">
                <label htmlFor="qs-base" className="font-medium text-slate-700">
                  Tabungan Awal (Bln 1–3)
                </label>
                <span className="font-semibold text-blue-600 tabular-nums">
                  {formatIDR(params.base)}
                </span>
              </div>
              <input
                id="qs-base"
                type="range"
                min={500_000}
                max={3_000_000}
                step={250_000}
                value={params.base}
                onChange={(e) => updateParam('base', Number(e.target.value))}
                className="w-full cursor-pointer accent-[#2563eb]"
              />
            </div>

            {/* Boosted Monthly */}
            <div>
              <div className="mb-1 flex justify-between text-sm">
                <label htmlFor="qs-boost" className="font-medium text-slate-700">
                  Pasca-Cicilan (Bln 4+)
                </label>
                <span className="font-semibold text-blue-600 tabular-nums">
                  {formatIDR(params.boost)}
                </span>
              </div>
              <input
                id="qs-boost"
                type="range"
                min={1_000_000}
                max={6_000_000}
                step={250_000}
                value={params.boost}
                onChange={(e) => updateParam('boost', Number(e.target.value))}
                className="w-full cursor-pointer accent-[#2563eb]"
              />
            </div>

            {/* Side Job Income & Allocation */}
            <div className="space-y-3 rounded-lg border border-blue-100 bg-blue-50/60 p-3.5">
              <div>
                <div className="mb-1 flex justify-between text-sm">
                  <label htmlFor="qs-side-income" className="font-medium text-slate-700">
                    Income Side Job / Bln
                  </label>
                  <span className="font-semibold text-blue-700 tabular-nums">
                    {formatIDR(params.sideIncome)}
                  </span>
                </div>
                <input
                  id="qs-side-income"
                  type="range"
                  min={0}
                  max={10_000_000}
                  step={250_000}
                  value={params.sideIncome}
                  onChange={(e) => updateParam('sideIncome', Number(e.target.value))}
                  className="w-full cursor-pointer accent-[#2563eb]"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between text-sm">
                  <label htmlFor="qs-side-pct" className="font-medium text-slate-700">
                    Alokasi Side Job ke Nikah
                  </label>
                  <span className="font-semibold text-blue-700 tabular-nums">
                    {params.sidePct}%
                  </span>
                </div>
                <input
                  id="qs-side-pct"
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={params.sidePct}
                  onChange={(e) => updateParam('sidePct', Number(e.target.value))}
                  className="w-full cursor-pointer accent-[#2563eb]"
                />
              </div>

              <div className="flex items-center justify-between border-t border-blue-100 pt-1.5 text-xs">
                <span className="text-slate-500">Tambahan masuk tabungan:</span>
                <span className="font-bold text-emerald-600 tabular-nums">
                  +{formatIDR(sim.sideNet)} / bln
                </span>
              </div>
            </div>

            {/* THR Boost */}
            <div>
              <div className="mb-1 flex justify-between text-sm">
                <label htmlFor="qs-thr" className="font-medium text-slate-700">
                  Alokasi THR / Tahun
                </label>
                <span className="font-semibold text-blue-600 tabular-nums">
                  {formatIDR(params.thr)}
                </span>
              </div>
              <input
                id="qs-thr"
                type="range"
                min={0}
                max={15_000_000}
                step={250_000}
                value={params.thr}
                onChange={(e) => updateParam('thr', Number(e.target.value))}
                className="w-full cursor-pointer accent-[#2563eb]"
              />
            </div>

            {/* Annual Return */}
            <div>
              <div className="mb-1 flex justify-between text-sm">
                <label htmlFor="qs-rate" className="font-medium text-slate-700">
                  Imbal Hasil RDPU/SBN
                </label>
                <span className="font-semibold text-blue-600 tabular-nums">
                  {params.rate.toFixed(1)}% / thn
                </span>
              </div>
              <input
                id="qs-rate"
                type="range"
                min={0}
                max={10}
                step={0.5}
                value={params.rate}
                onChange={(e) => updateParam('rate', Number(e.target.value))}
                className="w-full cursor-pointer accent-[#2563eb]"
              />
            </div>

            {/* Months Horizon */}
            <div>
              <div className="mb-1 flex justify-between text-sm">
                <label htmlFor="qs-months" className="font-medium text-slate-700">
                  Durasi Grafik
                </label>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {params.months} Bulan
                </span>
              </div>
              <input
                id="qs-months"
                type="range"
                min={12}
                max={75}
                step={3}
                value={params.months}
                onChange={(e) => updateParam('months', Number(e.target.value))}
                className="w-full cursor-pointer accent-[#2563eb]"
              />
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
