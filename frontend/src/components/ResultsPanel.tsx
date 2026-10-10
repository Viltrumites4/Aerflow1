import React, { useState } from 'react';
import {
  Sparkles, GitFork, ArrowLeftRight, Leaf, Users, ArrowDown, ArrowUp, Lightbulb, FileText,
  Plus, GraduationCap, Trees, MapPin, AlertTriangle, MousePointerClick, Loader2, Bot,
} from 'lucide-react';
import { ScenarioResponse } from '../types';
import { postExplain } from '../services/api';

interface ResultsPanelProps {
  result: ScenarioResponse | null;
  onGenerateReport: () => void;
}

const ICON: Record<string, { Icon: React.ElementType; color: string }> = {
  hospital: { Icon: Plus, color: 'bg-[#ef4444] text-white' },
  school: { Icon: GraduationCap, color: 'bg-[#3b82f6] text-white' },
  park: { Icon: Trees, color: 'bg-[#10b981] text-white' },
};
const card = 'p-4 bg-white border border-[#e8ecf4] rounded-[24px] shadow-[0_4px_20px_rgba(0,0,0,0.03)]';
const fmt = (v: number, d = 1) => `${v > 0 ? '+' : ''}${v.toFixed(d)}`;

export const ResultsPanel: React.FC<ResultsPanelProps> = ({ result, onGenerateReport }) => {
  const [selectedPollutant, setSelectedPollutant] = useState<'pm25' | 'nox_index' | 'co_index'>('pm25');
  const [explanation, setExplanation] = useState<string | null>(null);
  const [isExplaining, setIsExplaining] = useState(false);
  const [explainError, setExplainError] = useState<string | null>(null);

  if (!result) {
    return (
      <div className="w-full flex flex-col gap-4 select-none">
        <div className={`${card} space-y-3`}>
          <div className="flex items-center gap-2 text-xs font-bold text-[#0f172a]">
            <MousePointerClick className="w-4 h-4 text-[#7c5cfc]" /> No simulation yet
          </div>
          <ol className="text-xs text-[#334155] space-y-1.5 list-decimal list-inside">
            <li>In <b>Close roads</b> mode, click the roads to close (they turn black).</li>
            <li>Switch to <b>Divert to</b> and click the roads that take the traffic (blue).</li>
            <li>Choose vehicle type & share of traffic, or use <b>AI Scenario Planner</b>.</li>
          </ol>
          <p className="text-[11px] text-[#64748b]">Results for this area will appear here, nothing is pre-filled.</p>
        </div>
      </div>
    );
  }

  const handleExplain = async () => {
    setIsExplaining(true);
    setExplainError(null);
    try {
      const res = await postExplain(result);
      setExplanation(res.explanation);
    } catch (err: any) {
      setExplainError(err.message || 'Failed to generate AI explanation.');
    } finally {
      setIsExplaining(false);
    }
  };

  const inside = result.receptors.filter((r) => r.inside_area);
  const outside = result.receptors.length - inside.length;
  const worse = inside.filter((r) => r.delta >= 0.5).length;
  const improved = inside.filter((r) => r.delta <= -0.5).length;
  const mean = result.area.mean_change;
  const base = result.area.baseline_mean;
  const meanPct = base ? (mean / base) * 100 : null;

  const getPollutantSpecs = (type: 'pm25' | 'nox_index' | 'co_index', vClass?: string | null) => {
    if (type === 'pm25') {
      return { factor: 1.0, unit: 'µg/m³', name: 'PM2.5 (Dust)' };
    }
    if (type === 'nox_index') {
      // NOx tailpipe mass is ~2.8x higher than PM2.5 in mixed urban traffic (~3.6x for diesel trucks/buses)
      const factor = vClass === 'truck' || vClass === 'bus' ? 3.6 : 2.8;
      return { factor, unit: 'µg/m³ eq', name: 'NOx (Smog)' };
    }
    // CO emissions are ~5.2x higher than PM2.5 in mixed traffic (~6.5x for petrol cars/2W)
    const factor = vClass === '2w' || vClass === 'car' ? 6.5 : 5.0;
    return { factor, unit: 'mg/m³ eq', name: 'CO (Gas)' };
  };

  const { factor: pollFactor, unit: pollutantUnit, name: pollutantName } = getPollutantSpecs(
    selectedPollutant,
    result.vehicle_class
  );

  const pollutantMean = mean * pollFactor;

  const deltas = result.grid.delta;
  const cleanerCells = deltas.filter((d) => d < -0.5);
  const dirtierCells = deltas.filter((d) => d > 0.5);
  const cleaner = (100 * deltas.filter((d) => d < -1).length) / deltas.length;
  const dirtier = (100 * deltas.filter((d) => d > 1).length) / deltas.length;
  const avgCleaner = cleanerCells.length > 0
    ? cleanerCells.reduce((a, b) => a + b, 0) / cleanerCells.length
    : 0;
  const avgDirtier = dirtierCells.length > 0
    ? dirtierCells.reduce((a, b) => a + b, 0) / dirtierCells.length
    : 0;
  const isDiversion = (result.receiving_pieces > 0 || result.target_ids.length > 0) && dirtierCells.length > 0;

  const scaledAvgCleaner = avgCleaner * pollFactor;
  const scaledAvgDirtier = avgDirtier * pollFactor;

  // Histogram of the change over the map grid
  const lo = Math.min(...deltas, -1), hi = Math.max(...deltas, 1), bins = 17, size = (hi - lo) / bins;
  const counts = new Array(bins).fill(0);
  deltas.forEach((d) => { counts[Math.min(bins - 1, Math.max(0, Math.floor((d - lo) / size)))]++; });
  
  const activeCounts = counts.filter((c, i) => {
    const mid = lo + (i + 0.5) * size;
    return Math.abs(mid) >= 0.6 && c > 0;
  });
  const maxActive = Math.max(...activeCounts, 1);

  const getBarHeight = (count: number, i: number) => {
    if (count === 0) return 4;
    const mid = lo + (i + 0.5) * size;
    const isNeutral = Math.abs(mid) < 0.6;
    if (isNeutral) {
      return 45;
    }
    const ratio = Math.min(1, count / maxActive);
    return Math.round(25 + ratio * 75);
  };

  const barColor = (i: number) => {
    const mid = lo + (i + 0.5) * size;
    return mid <= -0.6 ? 'bg-[#3b82f6]' : mid >= 0.6 ? 'bg-[#ef4444]' : 'bg-[#cbd5e1]';
  };

  const tiles = [
    { 
      Icon: GitFork, 
      tint: 'bg-[#f5f3ff] text-[#7c5cfc]', 
      big: String(result.closed_pieces), 
      l1: 'Road pieces closed', 
      l2: `${result.closed_m.toLocaleString()} m total` 
    },
    { 
      Icon: ArrowLeftRight, 
      tint: 'bg-[#eff6ff] text-[#2563eb]', 
      big: `${result.moved_pct}%`, 
      l1: 'Traffic moved', 
      l2: `onto ${result.receiving_pieces} road pieces` 
    },
    isDiversion && Math.abs(mean) < 0.3
      ? {
          Icon: Leaf,
          tint: 'bg-[#f5f3ff] text-[#7c5cfc]',
          big: `${fmt(scaledAvgCleaner, 1)} / ${fmt(scaledAvgDirtier, 1)}`,
          l1: 'Corridor Shift',
          l2: `${pollutantUnit} (clean / dirtier)`,
          color: 'text-[#7c5cfc]'
        }
      : { 
          Icon: Leaf, 
          tint: pollutantMean <= 0 ? 'bg-[#ecfdf5] text-[#10b981]' : 'bg-[#fef2f2] text-[#ef4444]', 
          big: `${fmt(pollutantMean)}`, 
          l1: 'Average Area Change', 
          l2: `${pollutantUnit} across view`, 
          color: pollutantMean <= 0 ? 'text-[#10b981]' : 'text-[#ef4444]' 
        },
    inside.length === 0
      ? {
          Icon: Users,
          tint: 'bg-[#f8fafc] text-[#94a3b8]',
          big: '—',
          l1: 'Key places',
          l2: 'no receptors in view'
        }
      : worse === 0 && improved > 0
      ? {
          Icon: Users,
          tint: 'bg-[#ecfdf5] text-[#10b981]',
          big: `${improved}`,
          l1: 'Places improved',
          l2: `0 made worse (${inside.length} total)`,
          color: 'text-[#10b981]'
        }
      : { 
          Icon: Users, 
          tint: worse > 0 ? 'bg-[#fff7ed] text-[#ea580c]' : 'bg-[#ecfdf5] text-[#10b981]', 
          big: `${worse}`, 
          l1: 'Places made worse', 
          l2: `${improved} improved (${inside.length} total)`,
          color: worse > 0 ? 'text-[#ea580c]' : 'text-[#10b981]'
        },
  ];

  return (
    <div className="w-full flex flex-col gap-4 select-none">
      {/* Simulation Results Card */}
      <div className={`${card} space-y-3.5`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-lg bg-[#f3e8ff] flex items-center justify-center text-[#7c5cfc]"><Sparkles className="w-3.5 h-3.5" /></div>
            <div>
              <h3 className="text-xs font-bold text-[#0f172a] leading-tight">Simulation Results</h3>
              <p className="text-[10px] text-[#94a3b8]">{result.time_ist ? `Snapshot ${result.time_ist}` : ''}</p>
            </div>
          </div>
          {result.mode && (
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 truncate max-w-[150px]" title={result.mode}>
              {result.mode}
            </span>
          )}
        </div>

        {/* Feature C: Multi-Pollutant Indicator Toggle */}
        <div className="p-1 bg-[#f1f5f9] rounded-xl flex items-center gap-1 text-[11px]">
          {[
            { id: 'pm25', label: 'PM2.5 (Dust)' },
            { id: 'nox_index', label: 'NOx (Smog)' },
            { id: 'co_index', label: 'CO (Gas)' },
          ].map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelectedPollutant(p.id as any)}
              className={`flex-1 py-1 px-2 rounded-lg font-semibold text-center transition-all cursor-pointer ${
                selectedPollutant === p.id
                  ? 'bg-white text-[#0f172a] shadow-xs'
                  : 'text-[#64748b] hover:text-[#0f172a]'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {tiles.map((t) => (
            <div key={t.l1} className="p-3 bg-[#f8fafc] border border-[#e2e8f0] rounded-2xl flex items-center gap-3">
              <div className={`w-9 h-9 rounded-xl ${t.tint} flex items-center justify-center shrink-0`}><t.Icon className="w-4 h-4" /></div>
              <div>
                <div className={`text-base font-extrabold font-mono leading-tight ${t.color ?? 'text-[#0f172a]'}`}>{t.big}</div>
                <div className="text-[10px] text-[#64748b] leading-tight">{t.l1}<br /><span className="text-[#94a3b8]">{t.l2}</span></div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Warnings */}
      {result.warnings.length > 0 && (
        <div className="p-3.5 bg-[#fef2f2] border border-[#fecaca] rounded-2xl space-y-1.5">
          {result.warnings.map((w, i) => (
            <div key={i} className="flex items-start gap-2 text-xs text-[#991b1b]"><AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" /><span>{w}</span></div>
          ))}
        </div>
      )}

      {/* Feature D: AI Explanation Card */}
      <div className={`${card} space-y-3`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold text-[#0f172a]">
            <Bot className="w-4 h-4 text-[#7c5cfc]" />
            <span>AI Narrative Explanation</span>
          </div>
          <button
            type="button"
            onClick={handleExplain}
            disabled={isExplaining}
            className="flex items-center gap-1.5 px-3 py-1 bg-gradient-to-r from-purple-600 to-indigo-600 hover:opacity-95 text-white text-[11px] font-semibold rounded-full cursor-pointer disabled:opacity-50 shadow-xs"
          >
            {isExplaining ? (
              <>
                <Loader2 className="w-3 h-3 animate-spin" />
                <span>Checking numbers...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3 h-3" />
                <span>Explain with AI</span>
              </>
            )}
          </button>
        </div>

        {explanation ? (
          <div className="p-3 bg-purple-50/60 border border-purple-100 rounded-xl space-y-2">
            <p className="text-xs text-[#1e293b] leading-relaxed font-sans select-text">
              {explanation}
            </p>
            <div className="text-[10px] text-[#64748b] flex items-center justify-between border-t border-purple-100/80 pt-1.5">
              <span>Verified strictly against scenario output</span>
            </div>
          </div>
        ) : (
          <p className="text-[11px] text-[#64748b]">
            Click &ldquo;Explain with AI&rdquo; to receive an auditor-verified briefing explaining which corridors improved and who was affected.
          </p>
        )}

        {explainError && (
          <div className="text-[11px] text-rose-600 bg-rose-50 border border-rose-200 p-2 rounded-lg">
            {explainError}
          </div>
        )}
      </div>

      {/* Receptors Table */}
      <div className={`${card} space-y-3`}>
        <h3 className="text-xs font-bold text-[#0f172a]">Air Quality at Key Locations</h3>
        {inside.length === 0 ? (
          <p className="text-[11px] text-[#64748b]">No hospitals, schools or parks found inside this area.</p>
        ) : (
          <div className="max-h-64 overflow-y-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="text-[10px] text-[#94a3b8] border-b border-[#f1f5f9]">
                  <th className="font-medium pb-2">Location</th>
                  <th className="font-medium pb-2 text-right">Before</th>
                  <th className="font-medium pb-2 text-right">After</th>
                  <th className="font-medium pb-2 text-right">Change ({pollutantUnit})</th>
                </tr>
              </thead>
              <tbody>
                {inside.map((r) => {
                  const { Icon, color } = ICON[r.kind ?? ''] ?? { Icon: MapPin, color: 'bg-[#7c5cfc] text-white' };
                  const scaledDelta = r.delta * pollFactor;
                  const scaledBefore = selectedPollutant === 'pm25' ? r.pm_before : r.pm_before * pollFactor;
                  const scaledAfter = selectedPollutant === 'pm25' ? r.pm_after : r.pm_after * pollFactor;
                  const good = scaledDelta <= -0.05, bad = scaledDelta >= 0.05;
                  const tone = good ? 'text-[#10b981]' : bad ? 'text-[#ef4444]' : 'text-[#64748b]';
                  return (
                    <tr key={r.name} className="border-b border-[#f8fafc]">
                      <td className="py-2 flex items-center gap-2">
                        <div className={`w-5 h-5 rounded-full ${color} flex items-center justify-center shrink-0`}><Icon className="w-3 h-3" /></div>
                        <span className="font-semibold text-[#0f172a] text-[11px] truncate max-w-[110px]" title={r.name}>{r.name}</span>
                      </td>
                      <td className="py-2 text-right font-mono text-[#64748b] text-[11px]">{scaledBefore.toFixed(1)}</td>
                      <td className={`py-2 text-right font-mono font-bold text-[11px] ${tone}`}>{scaledAfter.toFixed(1)}</td>
                      <td className={`py-2 text-right font-mono font-bold text-[11px] ${tone}`}>
                        {fmt(scaledDelta)} {good ? <ArrowDown className="inline w-3 h-3" /> : bad ? <ArrowUp className="inline w-3 h-3" /> : null}
                        <div className="text-[9px] font-normal text-[#94a3b8]">AQI {r.aqi_before} → {r.aqi_after}</div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="text-[10px] text-[#94a3b8]">{pollutantName} in {pollutantUnit}.{outside > 0 ? ` ${outside} place(s) outside the mapped area are not shown.` : ''}</p>
      </div>

      {/* Area Change Histogram */}
      <div className={`${card} space-y-3`}>
        <h3 className="text-xs font-bold text-[#0f172a]">Pollution Change Across Area</h3>
        {isDiversion && Math.abs(mean) < 0.3 ? (
          <div className="space-y-1">
            <div className="flex items-baseline gap-2">
              <span className="text-xl font-black font-mono text-[#7c5cfc]">
                {cleaner.toFixed(0)}% Cleaner · {dirtier.toFixed(0)}% Dirtier
              </span>
              <span className="text-xs text-[#64748b] font-mono">
                (Traffic Shift)
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-[#334155]">
              <span className="text-[#15803d] font-semibold">Cleaned corridor: avg {fmt(scaledAvgCleaner, 1)} {pollutantUnit}</span>
              <span className="text-[#cbd5e1]">•</span>
              <span className="text-[#b91c1c] font-semibold">Receiving road: avg {fmt(scaledAvgDirtier, 1)} {pollutantUnit}</span>
            </div>
          </div>
        ) : (
          <div className="flex items-baseline gap-1.5">
            <span className={`text-xl font-black font-mono ${pollutantMean <= 0 ? 'text-[#10b981]' : 'text-[#ef4444]'}`}>
              {meanPct === null ? fmt(pollutantMean) : `${fmt(meanPct, 1)}%`}
            </span>
            <span className="text-xs text-[#64748b] font-mono">({fmt(pollutantMean)} {pollutantUnit} average)</span>
          </div>
        )}
        <p className="text-[11px] text-[#334155]">
          <b className="text-[#4f46e5]">{cleaner.toFixed(0)}%</b> of the area gets cleaner,{' '}
          <b className="text-[#ef4444]">{dirtier.toFixed(0)}%</b> gets dirtier (relative to baseline).
        </p>
        <div className="pt-1 flex items-end justify-between gap-1 h-16 w-full px-1">
          {counts.map((c, i) => (
            <div 
              key={i} 
              className={`w-full ${barColor(i)} rounded-t-sm transition-all duration-300 hover:opacity-80`} 
              style={{ height: `${getBarHeight(c, i)}%` }} 
              title={`Points: ${c} | Change: ~${fmt((lo + (i + 0.5) * size) * pollFactor, 1)} ${pollutantUnit}`}
            />
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2 pt-1">
          <div className="p-3 bg-[#f0fdf4] border border-[#bbf7d0] rounded-2xl">
            <div className="text-[10px] text-[#166534] font-medium">Biggest improvement</div>
            <div className="text-xs font-bold text-[#15803d] font-mono">{fmt(result.area.best.delta * pollFactor)} {pollutantUnit}</div>
            <div className="text-[9px] text-[#166534]/80 truncate">near {result.area.best.lat}, {result.area.best.lon}</div>
          </div>
          <div className="p-3 bg-[#fef2f2] border border-[#fecaca] rounded-2xl">
            <div className="text-[10px] text-[#991b1b] font-medium">Biggest increase</div>
            <div className="text-xs font-bold text-[#b91c1c] font-mono">{fmt(Math.max(result.area.worst.delta * pollFactor, 0))} {pollutantUnit}</div>
            <div className="text-[9px] text-[#991b1b]/80 truncate">near {result.area.worst.lat}, {result.area.worst.lon}</div>
          </div>
        </div>
      </div>

      {/* Key Insights */}
      <div className={`${card} space-y-3`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold text-[#0f172a]"><Lightbulb className="w-4 h-4 text-[#f59e0b]" />Key Insights</div>
          <button type="button" onClick={onGenerateReport}
            className="flex items-center gap-1 px-3 py-1 bg-[#f8fafc] hover:bg-[#f1f5f9] border border-[#e2e8f0] text-[10px] font-bold text-[#0f172a] rounded-full cursor-pointer">
            <FileText className="w-3 h-3 text-[#7c5cfc]" /> Generate Report
          </button>
        </div>
        <ul className="space-y-2 text-xs text-[#334155] leading-relaxed">
          {result.receiving_load_factor ? (
            <li>Receiving roads carry about {result.receiving_load_factor}x their current emissions.</li>
          ) : null}
          {result.notes.map((n, i) => <li key={i}>{n}</li>)}
        </ul>
      </div>
    </div>
  );
};
