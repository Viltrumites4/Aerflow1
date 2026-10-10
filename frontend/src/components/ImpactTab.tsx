import React, { useState } from 'react';
import {
  Wind,
  Activity,
  AlertTriangle,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  TrendingDown,
  TrendingUp,
  School,
  Building,
  Home,
  Users,
  Compass,
  ArrowLeftRight,
  MapPin,
  ExternalLink,
  ChevronRight,
  Sparkles,
} from 'lucide-react';

interface ImpactTabProps {
  onGoToExplore: () => void;
}

export const ImpactTab: React.FC<ImpactTabProps> = ({ onGoToExplore }) => {
  const [activeScenario, setActiveScenario] = useState<'baseline' | 'diverted'>('diverted');

  const scrollToExample = () => {
    document.getElementById('live-example-section')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="max-w-[1240px] mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 space-y-12 select-none animate-in fade-in duration-300">
      {/* 1. Hero Section */}
      <section className="text-center max-w-3xl mx-auto space-y-4">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-100/80 text-[11px] font-semibold text-[#7c5cfc]">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Real Cities. Real Actionable Impact.</span>
        </div>

        <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#0f172a] leading-[1.15]">
          See which street is hurting your air,<br className="hidden sm:inline" />
          <span className="text-[#7c5cfc]"> and test the fix before you try it.</span>
        </h1>

        <p className="text-sm sm:text-base text-[#64748b] leading-relaxed max-w-2xl mx-auto">
          AerFlow turns live traffic and wind vectors into a street-level air map for Indian cities, starting with Mumbai. Test traffic diversions on screen before ordering them on the ground.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={onGoToExplore}
            className="px-6 py-3 rounded-full bg-[#0f172a] hover:bg-[#1e293b] text-white text-xs font-semibold shadow-[0_4px_14px_rgba(15,23,42,0.18)] transition-all cursor-pointer flex items-center gap-2 active:scale-95"
          >
            <span>Try the Tool</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={scrollToExample}
            className="px-6 py-3 rounded-full bg-white hover:bg-[#f8fafc] border border-[#e2e8f0] text-[#0f172a] text-xs font-semibold shadow-xs transition-colors cursor-pointer"
          >
            See Live Example
          </button>
        </div>
      </section>

      {/* 2. Live Example Card */}
      <section id="live-example-section" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold text-[#0f172a] tracking-tight">
              Live Mumbai Corridor: Kurla–Kalina
            </h2>
            <p className="text-xs text-[#64748b]">
              Along the Santa Cruz–Chembur Link Road (19.0728° N, 72.8826° E) · Verified Real-Data Run
            </p>
          </div>
          <span className="px-3 py-1 rounded-full bg-[#f1f5f9] border border-[#e2e8f0] text-[11px] font-mono font-medium text-[#475569] self-start sm:self-auto">
            Mumbai Metropolitan Region
          </span>
        </div>

        {/* 4 Telemetry Tiles */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {/* Wind */}
          <div className="p-4 bg-white border border-[#e8ecf4] rounded-2xl shadow-[0_4px_16px_rgba(0,0,0,0.02)] space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-[#94a3b8] uppercase tracking-wider">Atmospheric Flow</span>
              <Wind className="w-4 h-4 text-[#3b82f6]" />
            </div>
            <div className="text-lg font-extrabold text-[#0f172a] font-mono">
              3.6 m/s
            </div>
            <p className="text-xs text-[#64748b]">
              Wind from North-North-West (338°) drifting exhaust toward school zone.
            </p>
          </div>

          {/* Traffic */}
          <div className="p-4 bg-white border border-[#e8ecf4] rounded-2xl shadow-[0_4px_16px_rgba(0,0,0,0.02)] space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-[#94a3b8] uppercase tracking-wider">Link Road Congestion</span>
              <Activity className="w-4 h-4 text-[#f97316]" />
            </div>
            <div className="text-lg font-extrabold text-[#0f172a] font-mono">
              ~1/5th Speed
            </div>
            <p className="text-xs text-[#64748b]">
              Busiest arterial pieces crawl at 20% of free-flow velocity, surging emissions.
            </p>
          </div>

          {/* Exposure Percentile */}
          <div className="p-4 bg-white border border-[#e8ecf4] rounded-2xl shadow-[0_4px_16px_rgba(0,0,0,0.02)] space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-[#94a3b8] uppercase tracking-wider">Exposure Hotspot</span>
              <AlertTriangle className="w-4 h-4 text-[#ef4444]" />
            </div>
            <div className="text-lg font-extrabold text-[#ef4444] font-mono">
              Top 6% Hotspot
            </div>
            <p className="text-xs text-[#64748b]">
              Center point scored higher in traffic exposure than 94% of the surrounding 1 km².
            </p>
          </div>

          {/* Air Quality */}
          <div className="p-4 bg-white border border-[#e8ecf4] rounded-2xl shadow-[0_4px_16px_rgba(0,0,0,0.02)] space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-[#94a3b8] uppercase tracking-wider">Baseline Air Quality</span>
              <span className="w-2 h-2 rounded-full bg-[#f43f5e]" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-lg font-extrabold text-[#0f172a] font-mono">
                60.8 µg/m³
              </span>
              <span className="text-xs font-bold text-[#f43f5e] font-mono">
                AQI 154
              </span>
            </div>
            <p className="text-xs text-[#64748b]">
              Unhealthy band; particulate concentration exceeds Indian 24-hr threshold.
            </p>
          </div>
        </div>

        {/* Interactive Before & After Fix Card */}
        <div className="p-5 sm:p-6 bg-white border border-[#e8ecf4] rounded-[24px] shadow-[0_4px_24px_rgba(0,0,0,0.03)] space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-md bg-[#7c5cfc]/10 text-[#7c5cfc] font-bold text-[10px] uppercase tracking-wider">
                  What-If Scenario
                </span>
                <h3 className="text-base font-bold text-[#0f172a]">
                  Change one thing. See what happens next door.
                </h3>
              </div>
              <p className="text-xs text-[#64748b] mt-0.5">
                Simulating heavy transit diversion away from the Kurla school gate onto the Santa Cruz link bypass.
              </p>
            </div>

            {/* Scenario Toggle */}
            <div className="p-1 bg-[#f1f5f9] rounded-xl flex items-center gap-1 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setActiveScenario('baseline')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  activeScenario === 'baseline'
                    ? 'bg-white text-[#0f172a] shadow-xs'
                    : 'text-[#64748b] hover:text-[#0f172a]'
                }`}
              >
                Normal Traffic
              </button>
              <button
                type="button"
                onClick={() => setActiveScenario('diverted')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  activeScenario === 'diverted'
                    ? 'bg-[#7c5cfc] text-white shadow-xs'
                    : 'text-[#64748b] hover:text-[#0f172a]'
                }`}
              >
                Diverted Link Road
              </button>
            </div>
          </div>

          {/* Comparison Display */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* School Gate Impact */}
            <div className="p-4 rounded-2xl bg-[#f8fafc] border border-[#e2e8f0] space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-xs">
                    🏫
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-[#0f172a]">School Gate Receptor</h4>
                    <span className="text-[10px] text-[#64748b]">Adjacent to Santa Cruz Arterial</span>
                  </div>
                </div>
                {activeScenario === 'diverted' && (
                  <span className="flex items-center gap-1 text-[11px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                    <TrendingDown className="w-3.5 h-3.5" />
                    -14.6 µg/m³
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1 font-mono">
                <div className="p-2.5 rounded-xl bg-white border border-[#e2e8f0]">
                  <span className="text-[10px] text-[#94a3b8] block">PM2.5 CONCENTRATION</span>
                  <div className="text-base font-extrabold text-[#0f172a]">
                    {activeScenario === 'baseline' ? '60.8 µg/m³' : '46.2 µg/m³'}
                  </div>
                  <span className="text-[10px] text-[#64748b]">
                    {activeScenario === 'baseline' ? 'Above national standard' : 'Significant drop'}
                  </span>
                </div>

                <div className="p-2.5 rounded-xl bg-white border border-[#e2e8f0]">
                  <span className="text-[10px] text-[#94a3b8] block">US AQI BAND</span>
                  <div className={`text-base font-extrabold ${activeScenario === 'baseline' ? 'text-[#f43f5e]' : 'text-[#ea580c]'}`}>
                    {activeScenario === 'baseline' ? 'AQI 154 (Unhealthy)' : 'AQI 127 (Moderate)'}
                  </div>
                  <span className="text-[10px] text-[#64748b]">
                    {activeScenario === 'baseline' ? 'Hazardous for kids' : 'Improved safety'}
                  </span>
                </div>
              </div>
            </div>

            {/* Spillover Corridor Impact */}
            <div className="p-4 rounded-2xl bg-[#f8fafc] border border-[#e2e8f0] space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center font-bold text-xs">
                    🛣️
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-[#0f172a]">Nearby Peripheral Bypass</h4>
                    <span className="text-[10px] text-[#64748b]">Receiving 50% Diverted Vehicular Flow</span>
                  </div>
                </div>
                {activeScenario === 'diverted' && (
                  <span className="flex items-center gap-1 text-[11px] font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                    <TrendingUp className="w-3.5 h-3.5" />
                    +4.1 µg/m³
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1 font-mono">
                <div className="p-2.5 rounded-xl bg-white border border-[#e2e8f0]">
                  <span className="text-[10px] text-[#94a3b8] block">PM2.5 CONCENTRATION</span>
                  <div className="text-base font-extrabold text-[#0f172a]">
                    {activeScenario === 'baseline' ? '38.4 µg/m³' : '42.5 µg/m³'}
                  </div>
                  <span className="text-[10px] text-[#64748b]">
                    {activeScenario === 'baseline' ? 'Normal flow' : 'Mild spillover absorption'}
                  </span>
                </div>

                <div className="p-2.5 rounded-xl bg-white border border-[#e2e8f0]">
                  <span className="text-[10px] text-[#94a3b8] block">NET TRADE-OFF</span>
                  <div className="text-base font-extrabold text-emerald-600">
                    {activeScenario === 'baseline' ? 'Baseline' : '+10.5 Net Gain'}
                  </div>
                  <span className="text-[10px] text-[#64748b]">
                    Protects dense youth population
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="p-3 bg-[#f8fafc] rounded-xl border border-[#e8ecf4] text-xs text-[#64748b] flex items-center justify-between gap-2">
            <span className="italic">
              * Modeled result: Divert SC Link Road piece from 4:45 PM. School gate PM2.5 falls from 60.8 to 46.2 µg/m³ (AQI 154 → 127), while nearby bypass rises slightly by +4.1 µg/m³.
            </span>
            <button
              onClick={onGoToExplore}
              className="text-xs font-bold text-[#7c5cfc] hover:underline shrink-0 cursor-pointer"
            >
              Test on map →
            </button>
          </div>
        </div>
      </section>

      {/* 3. The Problem in India: Sourced Statistics */}
      <section className="space-y-4">
        <div>
          <span className="text-[11px] font-bold text-[#7c5cfc] uppercase tracking-wider font-sans">
            Sourced Epidemiology
          </span>
          <h2 className="text-xl font-bold text-[#0f172a] tracking-tight">
            The Problem: Traffic PM2.5 in Indian Cities
          </h2>
          <p className="text-xs text-[#64748b]">
            Multi-city data published in <span className="font-semibold text-[#0f172a]">The Lancet Planetary Health (2024)</span> analyzing daily mortality risks across ten Indian metropolitan centres, including Mumbai.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Card 1 */}
          <div className="p-5 bg-white border border-[#e8ecf4] rounded-[22px] shadow-[0_4px_16px_rgba(0,0,0,0.02)] space-y-2">
            <div className="text-2xl sm:text-3xl font-extrabold text-[#ef4444] font-mono tabular-data">
              +1.4%
            </div>
            <h3 className="text-xs font-bold text-[#0f172a]">Higher Daily Deaths Per 10 µg/m³ Rise</h3>
            <p className="text-xs text-[#64748b] leading-relaxed">
              A 10 µg/m³ rise in two-day average PM2.5 was linked to 1.4% higher daily mortality (95% CI 0.7–2.2%) across ten major Indian cities, including Mumbai.
            </p>
          </div>

          {/* Card 2 */}
          <div className="p-5 bg-white border border-[#e8ecf4] rounded-[22px] shadow-[0_4px_16px_rgba(0,0,0,0.02)] space-y-2">
            <div className="text-2xl sm:text-3xl font-extrabold text-[#ea580c] font-mono tabular-data">
              7.2%
            </div>
            <h3 className="text-xs font-bold text-[#0f172a]">Of All Daily Deaths Attributed to PM2.5</h3>
            <p className="text-xs text-[#64748b] leading-relaxed">
              About 7.2% of all daily deaths were attributed to particulate exposure above the WHO 24-hour health guideline of 15 µg/m³.
            </p>
          </div>

          {/* Card 3 */}
          <div className="p-5 bg-white border border-[#e8ecf4] rounded-[22px] shadow-[0_4px_16px_rgba(0,0,0,0.02)] space-y-2">
            <div className="text-2xl sm:text-3xl font-extrabold text-[#7c5cfc] font-mono tabular-data">
              &lt; 60 µg/m³
            </div>
            <h3 className="text-xs font-bold text-[#0f172a]">Risk Persists Below National Standard</h3>
            <p className="text-xs text-[#64748b] leading-relaxed">
              Significant health risk was documented even on days below India's 60 µg/m³ 24-hour ambient threshold, underscoring the urgency of local street mitigation.
            </p>
          </div>
        </div>

        <div className="p-3.5 bg-[#f8fafc] border border-[#e2e8f0] rounded-2xl text-xs text-[#64748b] leading-relaxed">
          <p>
            <strong className="text-[#0f172a]">Careful framing:</strong> Researchers stressed that locally generated vehicular pollution is particularly toxic and responsive to interventions. These represent population-level epidemiological associations, not street-level death predictions.
          </p>
          <span className="text-[10px] text-[#94a3b8] mt-1 block font-mono">
            Source: The Lancet Planetary Health, 2024 · Multi-city Indian Urban Cohort.
          </span>
        </div>
      </section>

      {/* 4. Who Benefits (Four Cards) */}
      <section className="space-y-4">
        <div>
          <span className="text-[11px] font-bold text-[#7c5cfc] uppercase tracking-wider font-sans">
            Beneficiaries
          </span>
          <h2 className="text-xl font-bold text-[#0f172a] tracking-tight">
            Who AerFlow Helps
          </h2>
          <p className="text-xs text-[#64748b]">
            Giving schools, municipal wards, and residents clear spatial data to act proactively.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1: Schools & Parents */}
          <div className="p-5 bg-white border border-[#e8ecf4] rounded-[22px] shadow-[0_4px_16px_rgba(0,0,0,0.02)] space-y-2.5 flex flex-col justify-between">
            <div className="space-y-2">
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                <School className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-[#0f172a]">School Managements & Parents</h3>
              <p className="text-xs text-[#64748b] leading-relaxed">
                Pick the cleaner gate and hour for drop-off and pick-up. Shift student assembly and outdoor sports away from peak exhaust hours.
              </p>
            </div>
            <span className="text-[11px] font-semibold text-[#7c5cfc]">Protects young lungs →</span>
          </div>

          {/* Card 2: Traffic Police & Ward Officers */}
          <div className="p-5 bg-white border border-[#e8ecf4] rounded-[22px] shadow-[0_4px_16px_rgba(0,0,0,0.02)] space-y-2.5 flex flex-col justify-between">
            <div className="space-y-2">
              <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
                <Building className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-[#0f172a]">Ward Officers & Traffic Police</h3>
              <p className="text-xs text-[#64748b] leading-relaxed">
                Test a road diversion, truck ban, or no-parking corridor on screen first. Avoid inadvertently pushing toxic fumes into hospital zones.
              </p>
            </div>
            <span className="text-[11px] font-semibold text-[#7c5cfc]">Data-backed governance →</span>
          </div>

          {/* Card 3: Housing Societies & RWAs */}
          <div className="p-5 bg-white border border-[#e8ecf4] rounded-[22px] shadow-[0_4px_16px_rgba(0,0,0,0.02)] space-y-2.5 flex flex-col justify-between">
            <div className="space-y-2">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <Home className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-[#0f172a]">Housing Societies & RWAs</h3>
              <p className="text-xs text-[#64748b] leading-relaxed">
                Back a petition for traffic calming or bus-stop repositioning with verified plume simulations rather than anecdotal complaints.
              </p>
            </div>
            <span className="text-[11px] font-semibold text-[#7c5cfc]">Evidence for civic action →</span>
          </div>

          {/* Card 4: Residents & Commuters */}
          <div className="p-5 bg-white border border-[#e8ecf4] rounded-[22px] shadow-[0_4px_16px_rgba(0,0,0,0.02)] space-y-2.5 flex flex-col justify-between">
            <div className="space-y-2">
              <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                <Users className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-[#0f172a]">Residents & Pedestrians</h3>
              <p className="text-xs text-[#64748b] leading-relaxed">
                Understand why your street is shrouded in exhaust at 9 AM but clears at 3 PM. Choose clean-air walking paths for daily commutes.
              </p>
            </div>
            <span className="text-[11px] font-semibold text-[#7c5cfc]">Personal agency & health →</span>
          </div>
        </div>
      </section>

      {/* 5. Where It Can Go (Roadmap) */}
      <section className="p-6 bg-gradient-to-br from-[#0f172a] to-[#1e1b4b] rounded-[26px] text-white space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="px-2.5 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 text-[10px] font-bold uppercase tracking-wider">
              Urban Scaling
            </span>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight mt-1">
              Built for Mumbai. Ready for any Indian city.
            </h2>
          </div>
          <button
            type="button"
            onClick={onGoToExplore}
            className="px-4 py-2 rounded-xl bg-white text-[#0f172a] text-xs font-bold hover:bg-slate-100 transition-colors cursor-pointer self-start sm:self-auto"
          >
            Launch Twin
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-1">
          <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-1.5">
            <div className="text-xs font-bold text-indigo-300">Pan-India Coverage</div>
            <p className="text-xs text-slate-300 leading-relaxed">
              TomTom road speeds and Open-Meteo wind vectors cover every Indian metropolitan area with zero hardware setup.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-1.5">
            <div className="text-xs font-bold text-indigo-300">Nightly School-Run Alerts</div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Automated forecasts predicting tomorrow morning's cleanest gate and arrival corridor for participating schools.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-1.5">
            <div className="text-xs font-bold text-indigo-300">Continuous Calibration</div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Direct anchoring against continuous ambient monitoring stations (CPCB & MPCB) for hyper-localized tuning.
            </p>
          </div>
        </div>
      </section>

      {/* 6. Honest Numbers Box */}
      <section className="p-5 bg-white border border-[#e8ecf4] rounded-[22px] space-y-3">
        <div className="flex items-center gap-2 text-xs font-bold text-[#0f172a]">
          <ShieldCheck className="w-4 h-4 text-[#7c5cfc]" />
          <span>Honest Numbers: What This Model Is and Isn't</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-[#64748b]">
          <div className="p-3 bg-[#f8fafc] rounded-xl border border-[#e2e8f0]">
            <strong className="text-[#0f172a] block mb-1">Estimates, not sensors:</strong>
            These are mathematical dispersion estimates, not physical at-the-curb hardware measurements.
          </div>
          <div className="p-3 bg-[#f8fafc] rounded-xl border border-[#e2e8f0]">
            <strong className="text-[#0f172a] block mb-1">Traffic-specific focus:</strong>
            The street layer isolates vehicular tailpipe exhaust; it does not model regional stubble or industrial plumes.
          </div>
          <div className="p-3 bg-[#f8fafc] rounded-xl border border-[#e2e8f0]">
            <strong className="text-[#0f172a] block mb-1">Satellite baseline:</strong>
            Regional background levels are calibrated from Copernicus CAMS reanalysis and local reference stations.
          </div>
        </div>
      </section>
    </div>
  );
};
