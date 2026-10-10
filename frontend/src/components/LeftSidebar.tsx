import React, { useState, useMemo, useEffect } from 'react';
import {
  Search,
  Crosshair,
  MinusCircle,
  ArrowRight,
  Sliders,
  MapPin,
  RotateCcw,
  Play,
  Loader2,
  ChevronDown,
  ChevronUp,
  Info,
  Trees,
  Sparkles,
  AlertTriangle,
  HelpCircle,
  Wand2,
  CheckCircle2,
  X,
} from 'lucide-react';
import { SelectionMode, SnapshotResponse, Place } from '../types';
import { postInterpret, InterpretResponse } from '../services/api';
import {
  rankSegmentsByReceptorExposure,
  OptimizationRecommendation,
  findLandmarkFromText,
  resolveLandmarkCorridor,
} from '../services/optimizer';

interface LeftSidebarProps {
  onSearch: (query: string) => Promise<void>;
  mode: SelectionMode;
  onChangeMode: (mode: SelectionMode) => void;
  trafficShare: number;
  onChangeTrafficShare: (share: number) => void;
  manualClose: string;
  onChangeManualClose: (val: string) => void;
  manualDivert: string;
  onChangeManualDivert: (val: string) => void;
  onRunScenario: () => Promise<void>;
  onReset: () => void;
  isLoading: boolean;
  statusMessage: string;
  closedRoadsCount: number;
  targetRoadsCount: number;
  closedRoads?: Set<number>;
  targetRoads?: Set<number>;
  onLocateCurrentView: () => void;
  // Feature enhancements
  vehicleClass: string | null;
  onChangeVehicleClass: (cls: string | null) => void;
  trafficStatus?: string;
  snapshot: SnapshotResponse | null;
  places: Place[];
  onApplyInterpretedScenario: (scenario: InterpretResponse) => void;
  onApplyOptimization: (rec: OptimizationRecommendation) => void;
}

export const LeftSidebar: React.FC<LeftSidebarProps> = ({
  onSearch,
  mode,
  onChangeMode,
  trafficShare,
  onChangeTrafficShare,
  manualClose,
  onChangeManualClose,
  manualDivert,
  onChangeManualDivert,
  onRunScenario,
  onReset,
  isLoading,
  statusMessage,
  closedRoadsCount,
  targetRoadsCount,
  closedRoads,
  targetRoads,
  onLocateCurrentView,
  vehicleClass,
  onChangeVehicleClass,
  trafficStatus,
  snapshot,
  places,
  onApplyInterpretedScenario,
  onApplyOptimization,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [isSetupOpen, setIsSetupOpen] = useState(true);

  // Natural language AI scenario state & Landmark selection
  const [promptText, setPromptText] = useState('');
  const [selectedLandmark, setSelectedLandmark] = useState<Place | null>(null);
  const [isInterpreting, setIsInterpreting] = useState(false);
  const [interpretError, setInterpretError] = useState<string | null>(null);
  const [stagedScenario, setStagedScenario] = useState<InterpretResponse | null>(null);
  const [showOptimizer, setShowOptimizer] = useState(false);

  // Filter sensitive landmarks (hospitals, schools, parks, clinics)
  const availableLandmarks = useMemo(() => {
    const sensitive = places.filter(
      (p) =>
        p.name &&
        (p.kind === 'hospital' ||
          p.kind === 'clinic' ||
          p.kind === 'school' ||
          p.kind === 'college' ||
          p.kind === 'kindergarten' ||
          p.kind === 'park')
    );
    return sensitive.length > 0 ? sensitive : places.filter((p) => p.name);
  }, [places]);

  // Sync selected landmark if places update
  useEffect(() => {
    if (selectedLandmark && !places.some((p) => p.name === selectedLandmark.name)) {
      setSelectedLandmark(null);
    }
  }, [places, selectedLandmark]);

  const handleSelectLandmark = (place: Place | null) => {
    setSelectedLandmark(place);
    if (place) {
      const kindLabel = place.kind ? ` (${place.kind})` : '';
      setPromptText(`Divert heavy traffic away from ${place.name}${kindLabel} to bypass corridor`);
    }
  };

  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim() || isSearching) return;
    setIsSearching(true);
    try {
      await onSearch(searchQuery);
    } finally {
      setIsSearching(false);
    }
  };

  const handleQuickLocation = async (loc: string) => {
    setSearchQuery(loc);
    setIsSearching(true);
    try {
      await onSearch(loc);
    } finally {
      setIsSearching(false);
    }
  };

  const handleInterpretSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!promptText.trim() || isInterpreting || !snapshot) return;
    setIsInterpreting(true);
    setInterpretError(null);

    // Identify target landmark from state or natural language text
    const landmarkToTarget = selectedLandmark || findLandmarkFromText(promptText, places);

    try {
      const res = await postInterpret({
        text: promptText,
        lat: snapshot.center.lat,
        lon: snapshot.center.lon,
        selected_ids: closedRoads ? Array.from(closedRoads) : [],
        places: places.slice(0, 15).map((p) => ({ name: p.name, kind: p.kind, lat: p.lat, lon: p.lon })),
        landmark: landmarkToTarget?.name,
      });

      // 1. If backend returned concrete closed road segments, stage it!
      if (res && !res.error && res.close_ids && res.close_ids.length > 0) {
        setStagedScenario(res);
        return;
      }

      // 2. If backend asked for clarification or returned 0 closed roads, but we know the target landmark:
      if (landmarkToTarget) {
        const resolved = resolveLandmarkCorridor(
          landmarkToTarget,
          snapshot.segments,
          places,
          snapshot.wind,
          res?.vehicle_class || vehicleClass
        );
        if (resolved) {
          setStagedScenario(resolved);
          return;
        }
      }

      // 3. Fallback to server response or error
      if (res.error) {
        setInterpretError(res.error);
      } else {
        setStagedScenario(res);
      }
    } catch (err: any) {
      // If network failure but we have a landmark or keyword in prompt, auto-resolve client-side
      if (landmarkToTarget) {
        const resolved = resolveLandmarkCorridor(
          landmarkToTarget,
          snapshot.segments,
          places,
          snapshot.wind,
          vehicleClass
        );
        if (resolved) {
          setStagedScenario(resolved);
          return;
        }
      }
      setInterpretError(err.message || 'AI interpretation failed.');
    } finally {
      setIsInterpreting(false);
    }
  };

  const popularLocations = [
    'Delhi',
    'Mumbai',
    'Bengaluru',
    'Kolkata',
    'Chennai',
    'Hyderabad',
    'Pune',
    'Ahmedabad',
  ];

  const recommendations = rankSegmentsByReceptorExposure(
    snapshot?.segments || [],
    places,
    snapshot?.wind,
    closedRoads ? Array.from(closedRoads) : [],
    targetRoads ? Array.from(targetRoads) : []
  );

  return (
    <aside className="w-full lg:w-[350px] xl:w-[380px] flex flex-col gap-5 shrink-0 select-none">
      {/* 1. Hero / Editorial Intro Card */}
      <div className="flex flex-col gap-3">
        <span className="text-[11px] font-bold tracking-[0.18em] text-[#94a3b8] uppercase font-sans">
          Real Cities. Real Impact.
        </span>
        <h1 className="text-3xl xl:text-[38px] font-extrabold tracking-tight text-[#0f172a] leading-[1.1]">
          Rethink Traffic.<br />
          <span className="text-[#846ff9]">Breathe Better.</span>
        </h1>
        <p className="text-xs text-[#64748b] leading-relaxed">
          Simulate traffic changes, visualize pollution impact, and design healthier, more livable cities.
        </p>

        {/* Feature A: Limited Live Traffic Coverage banner */}
        {trafficStatus === 'low_coverage' && (
          <div className="p-3 bg-amber-50/90 border border-amber-200/80 rounded-2xl flex items-start gap-2.5 text-amber-900 text-xs shadow-xs animate-in fade-in duration-200">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div className="leading-snug">
              <span className="font-semibold block">Limited Live Traffic Coverage</span>
              <span className="text-[11px] text-amber-800">
                Limited live traffic data here; estimates are less reliable.
              </span>
            </div>
          </div>
        )}

      </div>

      {/* 2. Feature D: Natural Language AI Scenario Card with Landmark Selector */}
      <div className="p-4 bg-white border border-[#e8ecf4] rounded-[20px] shadow-[0_4px_20px_rgba(0,0,0,0.03)] space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#0f172a]">
            <Sparkles className="w-3.5 h-3.5 text-[#7c5cfc]" />
            <span>AI Scenario Planner</span>
          </div>
        </div>

        <p className="text-[11px] text-[#64748b] leading-tight">
          Describe a what-if in plain words, or select a landmark to automatically protect.
        </p>

        {/* Landmark Selector */}
        <div className="space-y-1.5 pt-0.5">
          <div className="flex items-center justify-between text-[11px] font-semibold text-[#0f172a]">
            <span className="flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#7c5cfc]" />
              <span>Choose Landmark to Protect</span>
            </span>
            {selectedLandmark && (
              <button
                type="button"
                onClick={() => handleSelectLandmark(null)}
                className="text-[10px] text-slate-400 hover:text-rose-500 font-normal cursor-pointer flex items-center gap-0.5"
              >
                <X className="w-3 h-3" />
                Clear
              </button>
            )}
          </div>

          <div className="relative">
            <select
              value={selectedLandmark?.name || ''}
              onChange={(e) => {
                const placeName = e.target.value;
                if (!placeName) {
                  handleSelectLandmark(null);
                  return;
                }
                const found = availableLandmarks.find((p) => p.name === placeName);
                if (found) handleSelectLandmark(found);
              }}
              className="w-full px-2.5 py-1.5 bg-[#f8fafc] hover:bg-[#f1f5f9] border border-[#e2e8f0] rounded-xl text-xs text-[#0f172a] focus:outline-none focus:border-[#7c5cfc] cursor-pointer appearance-none pr-8 transition-colors"
            >
              <option value="">
                {availableLandmarks.length > 0
                  ? '📍 Select a landmark (Hospital, School, Park)...'
                  : '📍 Detecting landmarks in view...'}
              </option>
              {availableLandmarks.map((place, idx) => {
                const icon =
                  place.kind === 'hospital' || place.kind === 'clinic'
                    ? '🏥'
                    : place.kind === 'school' || place.kind === 'college'
                    ? '🏫'
                    : place.kind === 'park'
                    ? '🌳'
                    : '📍';
                const kindName = place.kind ? ` • ${place.kind}` : '';
                return (
                  <option key={`${place.name}-${idx}`} value={place.name}>
                    {icon} {place.name}{kindName}
                  </option>
                );
              })}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-2.5 pointer-events-none" />
          </div>

          {/* Quick-select chips */}
          {availableLandmarks.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {availableLandmarks.slice(0, 4).map((place, idx) => {
                const isSelected = selectedLandmark?.name === place.name;
                const icon =
                  place.kind === 'hospital' || place.kind === 'clinic'
                    ? '🏥'
                    : place.kind === 'school' || place.kind === 'college'
                    ? '🏫'
                    : place.kind === 'park'
                    ? '🌳'
                    : '📍';
                return (
                  <button
                    key={`chip-${idx}`}
                    type="button"
                    onClick={() => {
                      if (isSelected) {
                        handleSelectLandmark(null);
                      } else {
                        handleSelectLandmark(place);
                      }
                    }}
                    className={`text-[10px] px-2 py-0.5 rounded-lg border font-medium flex items-center gap-1 transition-all cursor-pointer truncate max-w-[170px] ${
                      isSelected
                        ? 'bg-purple-100 border-purple-300 text-purple-900 font-semibold shadow-xs'
                        : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'
                    }`}
                    title={place.name}
                  >
                    <span>{icon}</span>
                    <span className="truncate">{place.name}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Active Landmark Badge */}
          {selectedLandmark && (
            <div className="p-2 bg-gradient-to-r from-purple-50 to-indigo-50 border border-purple-200 rounded-xl flex items-center justify-between text-xs text-purple-900 animate-in fade-in duration-150">
              <div className="flex items-center gap-1.5 truncate">
                <span className="text-[11px] font-semibold text-purple-700 shrink-0">Protecting:</span>
                <span className="font-bold truncate">{selectedLandmark.name}</span>
                {selectedLandmark.kind && (
                  <span className="text-[9px] px-1.5 py-0.5 bg-purple-200/80 text-purple-800 rounded font-semibold uppercase tracking-wider shrink-0">
                    {selectedLandmark.kind}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => handleSelectLandmark(null)}
                className="p-0.5 text-purple-400 hover:text-purple-700 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        <form onSubmit={handleInterpretSubmit} className="space-y-2">
          <div className="relative">
            <textarea
              rows={2}
              value={promptText}
              onChange={(e) => setPromptText(e.target.value)}
              placeholder="e.g. Divert 40% of trucks away from the hospital..."
              className="w-full px-3 py-2 bg-[#f8fafc] border border-[#e2e8f0] rounded-xl text-xs text-[#0f172a] placeholder:text-[#94a3b8] focus:outline-none focus:border-[#7c5cfc] resize-none"
            />
          </div>

          {interpretError && (
            <div className="text-[11px] text-rose-600 bg-rose-50 border border-rose-200 p-2 rounded-lg flex items-center gap-1.5">
              <AlertTriangle className="w-3 h-3 shrink-0" />
              <span>{interpretError}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={isInterpreting || !promptText.trim()}
            className="w-full py-2.5 px-3 rounded-xl bg-[#0f172a] hover:bg-[#1e293b] text-white text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-40"
          >
            {isInterpreting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Interpreting Scenario...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5 text-[#a855f7]" />
                <span>Interpret with AI</span>
              </>
            )}
          </button>
        </form>

        {/* Staged Scenario Confirmation Card */}
        {stagedScenario && (
          <div className="mt-3 p-3.5 bg-gradient-to-br from-[#faf5ff] to-[#f5f3ff] border border-purple-200 rounded-2xl space-y-2.5 animate-in fade-in duration-200">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-purple-950 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-purple-600" />
                <span>Interpreted AI Scenario</span>
              </span>
              <button
                type="button"
                onClick={() => setStagedScenario(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {stagedScenario.summary && (
              <p className="text-xs text-purple-900 font-medium leading-snug">
                {stagedScenario.summary}
              </p>
            )}

            {stagedScenario.question && (
              <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 text-xs flex items-start gap-1.5">
                <HelpCircle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                <span>{stagedScenario.question}</span>
              </div>
            )}

            {stagedScenario.close_ids.length === 0 && (
              <div className="p-2.5 bg-amber-50/90 border border-amber-200 rounded-xl text-amber-900 text-xs flex flex-col gap-2">
                <div className="flex items-start gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                  <span>Select a landmark above or click roads on the map to define the closure corridor.</span>
                </div>
                {availableLandmarks.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = selectedLandmark || availableLandmarks[0];
                      if (target && snapshot) {
                        const resolved = resolveLandmarkCorridor(
                          target,
                          snapshot.segments,
                          places,
                          snapshot.wind,
                          vehicleClass
                        );
                        if (resolved) setStagedScenario(resolved);
                      }
                    }}
                    className="py-1 px-2.5 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer self-start"
                  >
                    <Sparkles className="w-3 h-3 text-white" />
                    <span>Auto-Protect {selectedLandmark?.name || availableLandmarks[0].name}</span>
                  </button>
                )}
              </div>
            )}

            <div className="flex flex-wrap gap-1.5 text-[10px]">
              <span className="px-2 py-0.5 bg-white border border-purple-200 rounded-md font-semibold text-purple-800 uppercase">
                {stagedScenario.action}
              </span>
              <span className="px-2 py-0.5 bg-white border border-purple-200 rounded-md text-slate-700 font-mono">
                Share: {Number.isFinite(stagedScenario.share) ? Math.round(stagedScenario.share * 100) : 85}%
              </span>
              {stagedScenario.vehicle_class && (
                <span className="px-2 py-0.5 bg-indigo-50 border border-indigo-200 text-indigo-700 rounded-md font-semibold">
                  {stagedScenario.vehicle_class.toUpperCase()} only
                </span>
              )}
              <span className="px-2 py-0.5 bg-white border border-purple-200 rounded-md text-slate-600">
                {stagedScenario.close_ids.length} closed · {stagedScenario.divert_to_ids.length} receiving
              </span>
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                disabled={stagedScenario.close_ids.length === 0}
                onClick={() => {
                  onApplyInterpretedScenario(stagedScenario);
                  setStagedScenario(null);
                }}
                className="flex-1 py-2 px-3 bg-purple-700 hover:bg-purple-800 disabled:bg-slate-300 disabled:cursor-not-allowed text-white rounded-xl text-xs font-semibold shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Play className="w-3 h-3 fill-white" />
                <span>Confirm & Run Simulation</span>
              </button>
              <button
                type="button"
                onClick={() => setStagedScenario(null)}
                className="py-2 px-3 bg-white hover:bg-slate-100 text-slate-600 border border-slate-200 rounded-xl text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 3. Search a Location Card */}
      <div className="p-4 bg-white border border-[#e8ecf4] rounded-[20px] shadow-[0_4px_20px_rgba(0,0,0,0.03)] space-y-3.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#0f172a]">
            <Search className="w-3.5 h-3.5 text-[#7c5cfc]" />
            <span>Search a location</span>
          </div>
          <button
            type="button"
            onClick={onLocateCurrentView}
            className="text-[#94a3b8] hover:text-[#0f172a] transition-colors cursor-pointer"
            title="Re-center on current map view"
          >
            <Crosshair className="w-3.5 h-3.5" />
          </button>
        </div>

        <form onSubmit={handleSearchSubmit} className="relative flex items-center">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search city, area or landmark (e.g. Connaught Place, Delhi)..."
            className="w-full pl-3.5 pr-10 py-2.5 bg-[#f8fafc] border border-[#e2e8f0] rounded-xl text-xs text-[#0f172a] placeholder:text-[#94a3b8] focus:outline-none focus:border-[#7c5cfc] transition-all font-sans"
          />
          <button
            type="submit"
            disabled={isSearching || !searchQuery.trim()}
            className="absolute right-2 w-6 h-6 rounded-lg bg-[#f1f5f9] hover:bg-[#7c5cfc] hover:text-white text-[#64748b] flex items-center justify-center transition-all cursor-pointer disabled:opacity-40"
          >
            {isSearching ? <Loader2 className="w-3 h-3 animate-spin" /> : <ArrowRight className="w-3 h-3" />}
          </button>
        </form>

        <div className="space-y-2">
          <span className="text-[11px] font-medium text-[#64748b]">Popular locations</span>
          <div className="flex flex-wrap gap-1.5">
            {popularLocations.map((loc) => (
              <button
                key={loc}
                type="button"
                onClick={() => handleQuickLocation(loc)}
                className="px-2.5 py-1 bg-white hover:bg-[#f8fafc] border border-[#e2e8f0] text-[11px] font-medium text-[#475569] hover:text-[#0f172a] rounded-full transition-all cursor-pointer shadow-2xs"
              >
                {loc}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 4. Smart Clean Air & Diversion Optimizer */}
      <div className="p-4 bg-white border border-[#e8ecf4] rounded-[20px] shadow-[0_4px_20px_rgba(0,0,0,0.03)] space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#0f172a]">
            <Wand2 className="w-3.5 h-3.5 text-indigo-600" />
            <span>
              {closedRoadsCount > 0 ? 'Smart Diversion Optimizer' : 'Clean-Air Optimizer'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowOptimizer(!showOptimizer)}
            className="text-[10px] font-semibold text-indigo-600 hover:underline cursor-pointer"
          >
            {showOptimizer ? 'Hide' : `View ${recommendations.length} routes`}
          </button>
        </div>

        <p className="text-[11px] text-[#64748b] leading-tight">
          {closedRoadsCount > 0
            ? `Analyzing your ${closedRoadsCount} closed roads to find the safest bypass routes that protect clean air without overload:`
            : 'Select roads to close on the map, or explore recommended clean-air corridors below:'}
        </p>

        {showOptimizer && (
          <div className="space-y-2 pt-1">
            {recommendations.length === 0 ? (
              <p className="text-[11px] text-[#94a3b8] italic">
                {closedRoadsCount > 0
                  ? 'No suitable bypass road found in view. Try selecting more adjacent roads or zooming out.'
                  : 'Click roads to close on the map to calculate customized diversion routes.'}
              </p>
            ) : (
              recommendations.map((rec) => (
                <div
                  key={rec.id}
                  onClick={() => onApplyOptimization(rec)}
                  className="p-3 bg-[#f8fafc] hover:bg-indigo-50/70 border border-[#e2e8f0] hover:border-indigo-300 rounded-2xl transition-all cursor-pointer text-left space-y-2 group shadow-2xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-bold text-[#0f172a] text-xs leading-snug">
                      {rec.title}
                    </span>
                    <span className="shrink-0 text-[11px] px-2 py-0.5 bg-emerald-100/90 text-emerald-800 border border-emerald-300/60 rounded-full font-bold">
                      {rec.percentageLabel}
                    </span>
                  </div>

                  <p className="text-[11px] text-[#475569] leading-relaxed">
                    {rec.plainExplanation}
                  </p>

                  <div className="flex items-center justify-between pt-1 border-t border-[#e2e8f0]/60 text-[10px] text-[#64748b]">
                    <span>
                      {rec.closePiecesCount} closed → {rec.divertPiecesCount} bypass pieces ({rec.divertLengthM}m)
                    </span>
                    <span className="font-semibold text-indigo-600 group-hover:translate-x-0.5 transition-transform flex items-center gap-0.5">
                      Apply Route →
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* 5. Simulation Setup Card */}
      <div className="p-4 bg-white border border-[#e8ecf4] rounded-[20px] shadow-[0_4px_20px_rgba(0,0,0,0.03)] space-y-4">
        <div 
          className="flex items-center justify-between cursor-pointer"
          onClick={() => setIsSetupOpen(!isSetupOpen)}
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-[#0f172a]">
            <Sliders className="w-3.5 h-3.5 text-[#7c5cfc]" />
            <span>Simulation Setup</span>
          </div>
          {isSetupOpen ? (
            <ChevronUp className="w-4 h-4 text-[#94a3b8]" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[#94a3b8]" />
          )}
        </div>

        {isSetupOpen && (
          <div className="space-y-4 pt-1">
            {/* Step 1: Select Mode */}
            <div className="space-y-2">
              <span className="text-[11px] font-semibold text-[#0f172a]">1. Select mode</span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onChangeMode('close')}
                  className={`p-2.5 rounded-xl border flex items-center gap-2.5 transition-all cursor-pointer text-left ${
                    mode === 'close'
                      ? 'bg-[#0f172a] text-white border-[#0f172a] shadow-xs'
                      : 'bg-white hover:bg-[#f8fafc] text-[#0f172a] border-[#e2e8f0]'
                  }`}
                >
                  <MinusCircle className={`w-4 h-4 shrink-0 ${mode === 'close' ? 'text-[#f43f5e]' : 'text-[#ef4444]'}`} />
                  <div>
                    <div className="text-xs font-semibold leading-tight">Close roads</div>
                    <div className={`text-[10px] ${mode === 'close' ? 'text-slate-400' : 'text-[#64748b]'}`}>
                      (stop traffic)
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onChangeMode('target')}
                  className={`p-2.5 rounded-xl border flex items-center gap-2.5 transition-all cursor-pointer text-left ${
                    mode === 'target'
                      ? 'bg-[#0f172a] text-white border-[#0f172a] shadow-xs'
                      : 'bg-white hover:bg-[#f8fafc] text-[#0f172a] border-[#e2e8f0]'
                  }`}
                >
                  <ArrowRight className={`w-4 h-4 shrink-0 ${mode === 'target' ? 'text-[#38bdf8]' : 'text-[#0284c7]'}`} />
                  <div>
                    <div className="text-xs font-semibold leading-tight">Divert to</div>
                    <div className={`text-[10px] ${mode === 'target' ? 'text-slate-400' : 'text-[#64748b]'}`}>
                      (route traffic)
                    </div>
                  </div>
                </button>
              </div>

              <div className="flex items-center justify-between text-[10px] text-[#64748b] pt-0.5 px-0.5">
                <span>Selected on map:</span>
                <span className="font-medium text-[#0f172a]">
                  {closedRoadsCount} closed · {targetRoadsCount} divert
                </span>
              </div>
            </div>

            {/* Step 2: Traffic share slider */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[#0f172a]">2. Traffic share to move</span>
                <span className="px-2 py-0.5 rounded-md bg-[#f1f5f9] text-[11px] font-bold text-[#0f172a] font-mono">
                  {(trafficShare * 100).toFixed(0)}%
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={trafficShare}
                onChange={(e) => onChangeTrafficShare(parseFloat(e.target.value))}
                className="w-full accent-[#4f46e5] h-1.5 bg-[#e2e8f0] rounded-lg appearance-none cursor-pointer"
              />
              <p className="text-[10px] text-[#64748b]">
                Percentage of traffic to divert from closed roads to target roads.
              </p>
            </div>

            {/* Feature C: Vehicle Class Selector */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[#0f172a]">3. Vehicle type</span>
                <span className="text-[10px] text-[#64748b] italic">
                  Illustrative assumptions, editable
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: null, label: 'All types' },
                  { id: 'truck', label: 'Trucks' },
                  { id: 'bus', label: 'Buses' },
                  { id: 'car', label: 'Cars' },
                  { id: '2w', label: '2W / 3W' },
                ].map((v) => (
                  <button
                    key={String(v.id)}
                    type="button"
                    onClick={() => onChangeVehicleClass(v.id)}
                    className={`py-1.5 px-2 rounded-xl text-xs font-medium border text-center transition-all cursor-pointer ${
                      vehicleClass === v.id
                        ? 'bg-[#0f172a] text-white border-[#0f172a] shadow-xs'
                        : 'bg-white hover:bg-[#f8fafc] text-[#334155] border-[#e2e8f0]'
                    }`}
                  >
                    {v.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Step 4: Manual override inputs */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[#0f172a] flex items-center gap-1">
                  <span>4. Or type place names / coordinates</span>
                  <Info className="w-3 h-3 text-[#94a3b8]" />
                </span>
              </div>

              {/* Close input */}
              <div className="space-y-1">
                <span className="text-[10px] text-[#64748b] block font-medium">Close (one per line)</span>
                <div className="relative">
                  <MapPin className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-[#94a3b8]" />
                  <textarea
                    rows={2}
                    value={manualClose}
                    onChange={(e) => onChangeManualClose(e.target.value)}
                    placeholder={"e.g. Main Street\nor 28.6139,77.2090"}
                    className="w-full pl-8 pr-3 py-2 bg-[#f8fafc] border border-[#e2e8f0] rounded-xl text-[11px] font-mono text-[#0f172a] placeholder:text-[#94a3b8] focus:outline-none focus:border-[#7c5cfc] resize-none"
                  />
                </div>
              </div>

              {/* Divert input */}
              <div className="space-y-1">
                <span className="text-[10px] text-[#64748b] block font-medium">Divert to (one per line)</span>
                <div className="relative">
                  <MapPin className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-[#94a3b8]" />
                  <textarea
                    rows={2}
                    value={manualDivert}
                    onChange={(e) => onChangeManualDivert(e.target.value)}
                    placeholder={"e.g. Ring Road\nor 28.6129,77.2295"}
                    className="w-full pl-8 pr-3 py-2 bg-[#f8fafc] border border-[#e2e8f0] rounded-xl text-[11px] font-mono text-[#0f172a] placeholder:text-[#94a3b8] focus:outline-none focus:border-[#7c5cfc] resize-none"
                  />
                </div>
              </div>
            </div>

            {/* Gradient Primary Button */}
            <button
              type="button"
              onClick={onRunScenario}
              disabled={isLoading}
              className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-[#11131f] via-[#4338ca] to-[#c026d3] hover:opacity-95 text-white font-semibold text-xs shadow-[0_6px_20px_rgba(79,70,229,0.3)] transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-98 disabled:opacity-60"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
                  <span>Simulating Plume Dispersion...</span>
                </>
              ) : (
                <>
                  <Play className="w-3 h-3 fill-white" />
                  <span>Run What-If Simulation</span>
                </>
              )}
            </button>

            {/* Reset Selection Button */}
            <button
              type="button"
              onClick={onReset}
              className="w-full py-1 text-center text-xs font-medium text-[#64748b] hover:text-[#0f172a] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset Selection</span>
            </button>
          </div>
        )}
      </div>
    </aside>
  );
};
