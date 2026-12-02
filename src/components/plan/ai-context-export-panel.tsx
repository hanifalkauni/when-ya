'use client';

import { useMemo, useState } from 'react';
import { Check, Copy, Download, Sparkles, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/input';
import {
  buildAiAnalysisContext,
  type AiExportFormat,
  type LocalGoal,
  type MultiPlanComparison,
} from '@/lib/finance';

export function AiContextExportPanel({
  goals,
  comparison,
  todayIso,
  onClose,
}: {
  goals: LocalGoal[];
  comparison: MultiPlanComparison;
  todayIso: string;
  onClose: () => void;
}) {
  const [selectedPlanId, setSelectedPlanId] = useState<string>('all');
  const [format, setFormat] = useState<AiExportFormat>('markdown');
  const [includePromptTemplate, setIncludePromptTemplate] = useState(true);
  const [includeInactiveOutcomes, setIncludeInactiveOutcomes] = useState(true);
  const [copied, setCopied] = useState(false);

  const resolvedPlanId =
    selectedPlanId === 'all' ||
    comparison.evaluatedPlans.some((ep) => ep.plan.id === selectedPlanId)
      ? selectedPlanId
      : 'all';

  const exportText = useMemo(
    () =>
      buildAiAnalysisContext({
        goals,
        comparison,
        todayIso,
        options: {
          format,
          selectedPlanId: resolvedPlanId,
          includePromptTemplate,
          includeInactiveOutcomes,
        },
      }),
    [
      goals,
      comparison,
      todayIso,
      format,
      resolvedPlanId,
      includePromptTemplate,
      includeInactiveOutcomes,
    ]
  );

  const approxTokens = Math.max(1, Math.ceil(exportText.length / 4));

  const handleCopy = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(exportText);
      } else {
        throw new Error('Clipboard API unavailable');
      }
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = exportText;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleDownload = () => {
    const ext = format === 'json' ? 'json' : 'md';
    const mimeType =
      format === 'json' ? 'application/json;charset=utf-8' : 'text/markdown;charset=utf-8';
    const blob = new Blob([exportText], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `when-ya-ai-context-${todayIso}.${ext}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <Card className="border-indigo-200 ring-1 ring-indigo-100">
      <CardHeader className="border-b border-slate-100 bg-indigo-50/50 pb-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-[#4F46E5]">
              <Sparkles className="h-4.5 w-4.5" />
            </span>
            <div>
              <CardTitle>Export Context untuk Analisa AI</CardTitle>
              <CardDescription>
                Salin atau unduh ringkasan plan kamu sebagai prompt siap pakai ke ChatGPT, Claude,
                atau Gemini untuk evaluasi cashflow dan strategi target goal.
              </CardDescription>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Badge variant="indigo" className="tabular-nums">
              {exportText.length.toLocaleString('id-ID')} karakter • ~
              {approxTokens.toLocaleString('id-ID')} token
            </Badge>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              onClick={onClose}
              aria-label="Tutup panel export AI context"
              className="h-8 w-8 text-slate-500"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 pt-4">
        {/* Export Controls */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end">
          <div className="md:col-span-4 space-y-1">
            <Label htmlFor="ai-export-scope">Cakupan Plan</Label>
            <select
              id="ai-export-scope"
              value={resolvedPlanId}
              onChange={(e) => setSelectedPlanId(e.target.value)}
              className="flex h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs sm:text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
            >
              <option value="all">Semua Plan (Perbandingan)</option>
              {comparison.evaluatedPlans.map((ep) => (
                <option key={ep.plan.id} value={ep.plan.id}>
                  Hanya: {ep.plan.name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-4 space-y-1">
            <span className="block text-xs font-medium text-slate-700 leading-none">
              Format Output
            </span>
            <div
              role="group"
              aria-label="Pilih format export AI context"
              className="inline-flex h-9 w-full rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs"
            >
              <button
                type="button"
                onClick={() => setFormat('markdown')}
                className={`flex-1 rounded-md px-2.5 transition-colors cursor-pointer ${
                  format === 'markdown'
                    ? 'bg-white font-semibold text-[#4F46E5] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Markdown (Siap Paste)
              </button>
              <button
                type="button"
                onClick={() => setFormat('json')}
                className={`flex-1 rounded-md px-2.5 transition-colors cursor-pointer ${
                  format === 'json'
                    ? 'bg-white font-semibold text-[#4F46E5] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                JSON Terstruktur
              </button>
            </div>
          </div>

          <div className="md:col-span-4 flex flex-wrap items-center gap-2 md:justify-end">
            <Button
              type="button"
              size="sm"
              variant="indigo"
              onClick={handleCopy}
              className="h-9 flex-1 md:flex-none"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Tersalin ke Clipboard!
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy Context
                </>
              )}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleDownload}
              className="h-9"
            >
              <Download className="h-3.5 w-3.5" />
              Download .{format === 'json' ? 'json' : 'md'}
            </Button>
          </div>
        </div>

        {/* Toggle options */}
        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700">
          <label className="inline-flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includePromptTemplate}
              onChange={(e) => setIncludePromptTemplate(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-[#4F46E5] focus:ring-[#4F46E5]"
            />
            <span>Sertakan Prompt Analisa AI (di bagian atas)</span>
          </label>

          <label className="inline-flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeInactiveOutcomes}
              onChange={(e) => setIncludeInactiveOutcomes(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-[#4F46E5] focus:ring-[#4F46E5]"
            />
            <span>Sertakan Outcome Nonaktif (sebagai info simulasi)</span>
          </label>
        </div>

        {/* Read-only preview */}
        <div className="space-y-1.5">
          <Label htmlFor="ai-context-preview">Pratinjau Context</Label>
          <textarea
            id="ai-context-preview"
            readOnly
            value={exportText}
            rows={12}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs leading-relaxed text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
          />
        </div>
      </CardContent>
    </Card>
  );
}
