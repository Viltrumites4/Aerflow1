import React, { useState, useEffect } from 'react';
import {
  SnapshotResponse,
  Place,
  ScenarioResponse,
  SelectionMode,
} from './types';
import { getSnapshot, getNearbyPlaces, postScenario, searchNominatim, InterpretResponse } from './services/api';
import { OptimizationRecommendation } from './services/optimizer';
import { Header } from './components/Header';
import { LeftSidebar } from './components/LeftSidebar';
import { MapEngine } from './components/MapEngine';
import { PlacesList } from './components/PlacesList';
import { ResultsPanel } from './components/ResultsPanel';
import { ImpactTab } from './components/ImpactTab';
import { LearnTab } from './components/LearnTab';
import { AboutTab } from './components/AboutTab';
import { AlertCircle, Check } from 'lucide-react';

export default function App() {
  const [activeTab, setActiveTab] = useState<string>('Explore');
  const [snapshot, setSnapshot] = useState<SnapshotResponse | null>(null);
  const [places, setPlaces] = useState<Place[]>([]);
  const [scenarioResult, setScenarioResult] = useState<ScenarioResponse | null>(null);
  const [closedRoads, setClosedRoads] = useState<Set<number>>(new Set());
  const [targetRoads, setTargetRoads] = useState<Set<number>>(new Set());
  const [mode, setMode] = useState<SelectionMode>('close');
  const [trafficShare, setTrafficShare] = useState<number>(1);
  const [vehicleClass, setVehicleClass] = useState<string | null>(null);
  const [manualClose, setManualClose] = useState<string>('');
  const [manualDivert, setManualDivert] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [statusMessage, setStatusMessage] = useState<string>('Initializing digital twin...');
  const [currentCenter, setCurrentCenter] = useState<{ lat: number; lon: number } | null>(null);
  const [errorToast, setErrorToast] = useState<string | null>(null);
  const [reportToast, setReportToast] = useState<boolean>(false);

  // Real hospitals / schools / parks around a centre (the receptors on the map and dashboard)
  const loadPlaces = async (c: { lat: number; lon: number }) => {
    try {
      setPlaces(await getNearbyPlaces(c.lat, c.lon));
    } catch (e) {
      console.warn('Nearby places unavailable:', e);
      setPlaces([]);
    }
  };

  // Initial Data Fetch
  useEffect(() => {
    let mounted = true;
    async function init() {
      try {
        setIsLoading(true);
        setStatusMessage('Connecting to dispersion engine and road network...');
        const snapData = await getSnapshot();
        if (!mounted) return;
        setSnapshot(snapData);
        setCurrentCenter(snapData.center);
        setStatusMessage(`Loaded ${snapData.segments.length} road segments in active view.`);
        loadPlaces(snapData.center);
      } catch (err: any) {
        if (!mounted) return;
        console.error('Initialization error:', err);
        setErrorToast(err.message || 'Failed to initialize snapshot');
      } finally {
        if (mounted) setIsLoading(false);
      }
    }
    init();

    return () => {
      mounted = false;
    };
  }, []);

  // Search Area via Nominatim
  const handleSearch = async (query: string) => {
    try {
      setIsLoading(true);
      setStatusMessage(`Searching "${query}"...`);
      const results = await searchNominatim(query);
      if (!results || results.length === 0) {
        throw new Error(`Location "${query}" not found.`);
      }
      const lat = parseFloat(results[0].lat);
      const lon = parseFloat(results[0].lon);

      setStatusMessage(`Fetching network and wind field for ${query}...`);
      const newSnap = await getSnapshot(lat, lon);
      setSnapshot(newSnap);
      setCurrentCenter({ lat, lon });
      handleReset();
      setStatusMessage(`Study area centered on ${query}.`);
      loadPlaces({ lat, lon });
    } catch (err: any) {
      console.error('Search error:', err);
      setErrorToast(err.message || 'Search failed');
    } finally {
      setIsLoading(false);
    }
  };

  // Locate Current View
  const handleLocateCurrentView = async () => {
    if (!currentCenter) return;
    try {
      setIsLoading(true);
      setStatusMessage(`Re-sampling road network for current viewport...`);
      const newSnap = await getSnapshot(currentCenter.lat, currentCenter.lon);
      setSnapshot(newSnap);
      setCurrentCenter(newSnap.center);
      handleReset();
      setStatusMessage(`Refreshed network for current viewport.`);
      loadPlaces(newSnap.center);
    } catch (err: any) {
      console.error('Locate view error:', err);
      setErrorToast(err.message || 'Failed to re-sample view');
    } finally {
      setIsLoading(false);
    }
  };

  // Helper to extract road coordinate string
  const getRoadCoord = (id: number): string | null => {
    if (!snapshot) return null;
    const seg = snapshot.segments.find((s) => s.id === id);
    if (!seg || !seg.xy || seg.xy.length === 0) return null;
    const midIdx = Math.floor(seg.xy.length / 2);
    const [lon, lat] = seg.xy[midIdx];
    return `${lat.toFixed(5)},${lon.toFixed(5)}`;
  };

  const addLine = (text: string, line: string) => {
    const list = text.split('\n').map((l) => l.trim()).filter(Boolean);
    if (!list.includes(line)) list.push(line);
    return list.join('\n');
  };

  const removeLine = (text: string, line: string) => {
    const list = text.split('\n').map((l) => l.trim()).filter(Boolean);
    return list.filter((l) => l !== line).join('\n');
  };

  // Toggle Road Click Selection
  const handleToggleRoad = (id: number) => {
    const coord = getRoadCoord(id);
    if (mode === 'close') {
      const willClose = !closedRoads.has(id);
      setClosedRoads((prev) => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
      });
      setTargetRoads((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      if (coord) {
        if (willClose) {
          setManualClose((prev) => addLine(prev, coord));
          setManualDivert((prev) => removeLine(prev, coord));
        } else {
          setManualClose((prev) => removeLine(prev, coord));
        }
      }
    } else {
      const willTarget = !targetRoads.has(id);
      setTargetRoads((prev) => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
      });
      setClosedRoads((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      if (coord) {
        if (willTarget) {
          setManualDivert((prev) => addLine(prev, coord));
          setManualClose((prev) => removeLine(prev, coord));
        } else {
          setManualDivert((prev) => removeLine(prev, coord));
        }
      }
    }
  };

  // Run Scenario
  const handleRunScenario = async () => {
    if (!snapshot) return;
    const lines = (text: string) =>
      text
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);

    const closePayload: (string | number)[] = [...Array.from(closedRoads), ...lines(manualClose)];
    const divertPayload: (string | number)[] = [...Array.from(targetRoads), ...lines(manualDivert)];

    if (closePayload.length === 0) {
      setErrorToast('Click at least one road to close (or type "lat,lon" coordinates) first.');
      return;
    }

    try {
      setIsLoading(true);
      setStatusMessage('Solving traffic redistribution and pollutant dispersion...');
      const result = await postScenario({
        snapshot: snapshot.key,
        close: closePayload,
        divert_to: divertPayload,
        share: trafficShare,
        vehicle_class: vehicleClass,
        receptors: places.slice(0, 15).map((p) => ({ name: p.name, kind: p.kind, lat: p.lat, lon: p.lon })),
      });

      setScenarioResult(result);
      // Show expanded roads from the server
      setClosedRoads(new Set(result.closed_ids));
      setTargetRoads(new Set(result.target_ids));

      setStatusMessage(
        `Simulation completed: ${result.closed_pieces} road pieces closed (${result.closed_m} m), ${result.moved_pct}% of their traffic moved onto ${result.receiving_pieces} pieces.`
      );
    } catch (err: any) {
      console.error('Scenario execution error:', err);
      setErrorToast(err.message || 'Simulation execution failed');
    } finally {
      setIsLoading(false);
    }
  };

  // Feature B: Apply Smart Clean-Air / Diversion Optimization
  const handleApplyOptimization = (rec: OptimizationRecommendation) => {
    const finalClosed =
      rec.closeSegmentIds && rec.closeSegmentIds.length > 0
        ? rec.closeSegmentIds
        : [rec.closeSegmentId];

    const finalDivert =
      rec.divertSegmentIds && rec.divertSegmentIds.length > 0
        ? rec.divertSegmentIds
        : rec.divertSegmentId !== null
        ? [rec.divertSegmentId]
        : [];

    setClosedRoads(new Set(finalClosed));
    setTargetRoads(new Set(finalDivert));
    if (rec.suggestedShare !== undefined) {
      setTrafficShare(rec.suggestedShare);
    }
    setManualClose('');
    setManualDivert('');
    setMode('close');
    setStatusMessage(
      `Applied ${rec.title}: ${rec.percentageLabel}. Set ${finalClosed.length} closed pieces and ${finalDivert.length} bypass pieces. Click "Run Simulation" to calculate air impact.`
    );
  };

  // Feature D: Apply Interpreted AI Scenario
  const handleApplyInterpretedScenario = async (scenario: InterpretResponse) => {
    if (!snapshot) return;
    setClosedRoads(new Set(scenario.close_ids));
    setTargetRoads(new Set(scenario.divert_to_ids));
    setTrafficShare(scenario.share);
    if (scenario.vehicle_class) {
      setVehicleClass(scenario.vehicle_class);
    }
    setManualClose('');
    setManualDivert('');

    try {
      setIsLoading(true);
      setStatusMessage(`Running AI Scenario: ${scenario.summary || 'Solving dispersion...'}`);
      const result = await postScenario({
        snapshot: snapshot.key,
        close: scenario.close_ids,
        divert_to: scenario.divert_to_ids,
        share: scenario.share,
        vehicle_class: scenario.vehicle_class || null,
        receptors: places.slice(0, 15).map((p) => ({ name: p.name, kind: p.kind, lat: p.lat, lon: p.lon })),
      });

      setScenarioResult(result);
      setClosedRoads(new Set(result.closed_ids));
      setTargetRoads(new Set(result.target_ids));
      setStatusMessage(
        `AI Simulation completed: ${result.closed_pieces} road pieces closed (${result.closed_m} m), ${result.moved_pct}% moved.`
      );
    } catch (err: any) {
      console.error('AI Scenario execution error:', err);
      setErrorToast(err.message || 'AI Scenario execution failed');
    } finally {
      setIsLoading(false);
    }
  };

  // Reset Selection
  const handleReset = () => {
    setClosedRoads(new Set());
    setTargetRoads(new Set());
    setManualClose('');
    setManualDivert('');
    setVehicleClass(null);
    setScenarioResult(null);
    setStatusMessage('Simulation reset. Select roads or enter locations to begin.');
  };

  // Report Generator Handler
  const handleGenerateReport = () => {
    if (!scenarioResult) {
      setErrorToast('Run a simulation first, then generate the report.');
      return;
    }
    const reportData = {
      project: 'AerFlow Atmospheric Simulation',
      time: new Date().toISOString(),
      snapshot: scenarioResult.snapshot_key,
      closed_pieces: scenarioResult.closed_pieces,
      closed_m: scenarioResult.closed_m,
      traffic_share_moved: `${scenarioResult.moved_pct}%`,
      area_mean_pm25_change: `${scenarioResult.area.mean_change} µg/m³`,
      receptors: scenarioResult.receptors,
      warnings: scenarioResult.warnings,
      notes: scenarioResult.notes,
    };
    navigator.clipboard.writeText(JSON.stringify(reportData, null, 2));
    setReportToast(true);
    setTimeout(() => setReportToast(false), 2400);
  };

  return (
    <div className="min-h-screen bg-[#f4f6fa] text-[#0f172a] font-sans flex flex-col selection:bg-indigo-500/20 selection:text-indigo-950">
      {/* Header */}
      <Header
        activeTab={activeTab}
        onSelectTab={setActiveTab}
      />

      {/* Tab Content Routing */}
      {activeTab === 'Explore' && (
        <main className="flex-1 max-w-[1720px] w-full mx-auto p-4 sm:p-6 lg:p-8 flex flex-col lg:flex-row gap-6">
          {/* Left Column: Hero Intro, Search Location, Simulation Setup */}
          <LeftSidebar
            onSearch={handleSearch}
            mode={mode}
            onChangeMode={setMode}
            trafficShare={trafficShare}
            onChangeTrafficShare={setTrafficShare}
            manualClose={manualClose}
            onChangeManualClose={setManualClose}
            manualDivert={manualDivert}
            onChangeManualDivert={setManualDivert}
            onRunScenario={handleRunScenario}
            onReset={handleReset}
            isLoading={isLoading}
            statusMessage={statusMessage}
            closedRoadsCount={closedRoads.size}
            targetRoadsCount={targetRoads.size}
            closedRoads={closedRoads}
            targetRoads={targetRoads}
            onLocateCurrentView={handleLocateCurrentView}
            vehicleClass={vehicleClass}
            onChangeVehicleClass={setVehicleClass}
            trafficStatus={snapshot?.traffic_status}
            snapshot={snapshot}
            places={places}
            onApplyInterpretedScenario={handleApplyInterpretedScenario}
            onApplyOptimization={handleApplyOptimization}
          />

          {/* Center Column: Interactive Map + Places on the Map */}
          <section className="flex-1 flex flex-col gap-4 min-w-0">
            <MapEngine
              snapshot={snapshot}
              places={places}
              scenarioResult={scenarioResult}
              closedRoads={closedRoads}
              targetRoads={targetRoads}
              onToggleRoad={handleToggleRoad}
              mode={mode}
              gridOpacity={0.65}
              showHeatmap={true}
              onMapMoveCenter={(lat, lon) => setCurrentCenter({ lat, lon })}
              onMapClickCoord={(lat, lon) => setStatusMessage(`Clicked ${lat}, ${lon}`)}
            />

            {/* Places on the Map Cards */}
            <PlacesList
              places={places}
              onSelectPlace={(p) => {
                const coord = `${p.lat},${p.lon}`;
                if (mode === 'close') {
                  setManualClose((prev) => (prev ? `${prev}\n${coord}` : coord));
                } else {
                  setManualDivert((prev) => (prev ? `${prev}\n${coord}` : coord));
                }
              }}
            />
          </section>

          {/* Right Column: Simulation Results, Air Quality Table, Area Change, Key Insights */}
          <aside className="w-full lg:w-[360px] xl:w-[410px] shrink-0">
            <ResultsPanel
              result={scenarioResult}
              onGenerateReport={handleGenerateReport}
            />
          </aside>
        </main>
      )}

      {activeTab === 'Impact' && (
        <main className="flex-1 w-full">
          <ImpactTab onGoToExplore={() => setActiveTab('Explore')} />
        </main>
      )}

      {activeTab === 'Learn' && (
        <main className="flex-1 w-full">
          <LearnTab onGoToExplore={() => setActiveTab('Explore')} />
        </main>
      )}

      {activeTab === 'About' && (
        <main className="flex-1 w-full">
          <AboutTab onGoToExplore={() => setActiveTab('Explore')} />
        </main>
      )}

      {/* Floating Error Toast */}
      {errorToast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 p-3.5 bg-rose-50 border border-rose-200 text-rose-800 rounded-2xl shadow-xl text-xs animate-in fade-in duration-200">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span className="font-semibold">{errorToast}</span>
          <button
            onClick={() => setErrorToast(null)}
            className="ml-2 text-rose-500 hover:text-rose-800 font-bold cursor-pointer"
          >
            ×
          </button>
        </div>
      )}

      {/* Report Copied Toast */}
      {reportToast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 p-3 bg-white border border-[#e2e8f0] text-[#0f172a] rounded-2xl shadow-2xl text-xs font-semibold animate-in fade-in duration-200">
          <div className="w-5 h-5 rounded-full bg-[#ecfdf5] text-[#10b981] flex items-center justify-center">
            <Check className="w-3.5 h-3.5" />
          </div>
          <span>Report JSON copied to clipboard!</span>
        </div>
      )}
    </div>
  );
}
