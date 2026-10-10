import React from 'react';
import {
  Server,
  Cloud,
  Database,
  ShieldCheck,
  ExternalLink,
  Code2,
  Mail,
  Cpu,
  Layers,
  Sparkles,
  GitBranch,
  ArrowRight,
} from 'lucide-react';

interface AboutTabProps {
  onGoToExplore: () => void;
}

export const AboutTab: React.FC<AboutTabProps> = ({ onGoToExplore }) => {
  return (
    <div className="max-w-[1080px] mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 space-y-10 select-none animate-in fade-in duration-300">
      {/* 1. Header & Mission */}
      <section className="text-center max-w-2xl mx-auto space-y-3 flex flex-col items-center">
        <img 
          src="/logo.png" 
          alt="AerFlow Logo" 
          className="w-16 h-16 rounded-2xl shadow-[0_8px_24px_rgba(124,92,252,0.22)] object-cover mb-1" 
        />
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-100/80 text-[11px] font-semibold text-[#7c5cfc]">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Mission & Transparency</span>
        </div>

        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0f172a]">
          About AerFlow
        </h1>

        <p className="text-sm sm:text-base text-[#475569] leading-relaxed font-medium">
          We believe a street's air shouldn't be a mystery. AerFlow turns live traffic and wind into a clear, actionable picture citizens and planners can test before altering the physical city.
        </p>
      </section>

      {/* 2. How It Works (Four-Step Pipeline) */}
      <section className="space-y-4">
        <div className="text-center sm:text-left">
          <h2 className="text-xs font-bold text-[#94a3b8] uppercase tracking-wider font-sans">
            Methodology & Pipeline
          </h2>
          <h3 className="text-xl font-bold text-[#0f172a]">
            How AerFlow Computes Street Plumes
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {/* Step 1 */}
          <div className="p-4 bg-white border border-[#e8ecf4] rounded-[22px] shadow-[0_4px_16px_rgba(0,0,0,0.02)] space-y-2">
            <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-mono font-bold text-xs">
              01
            </div>
            <h4 className="text-xs font-bold text-[#0f172a]">Live Traffic Ingestion</h4>
            <p className="text-xs text-[#64748b] leading-relaxed">
              TomTom road network API feeds current vehicle speeds, categories, and congestion ratios for hundreds of localized street segments.
            </p>
          </div>

          {/* Step 2 */}
          <div className="p-4 bg-white border border-[#e8ecf4] rounded-[22px] shadow-[0_4px_16px_rgba(0,0,0,0.02)] space-y-2">
            <div className="w-8 h-8 rounded-xl bg-purple-50 text-[#7c5cfc] flex items-center justify-center font-mono font-bold text-xs">
              02
            </div>
            <h4 className="text-xs font-bold text-[#0f172a]">Micro-Wind & CAMS</h4>
            <p className="text-xs text-[#64748b] leading-relaxed">
              Open-Meteo provides hourly wind velocities and directional bearings, blended with Copernicus satellite baseline particulate concentrations.
            </p>
          </div>

          {/* Step 3 */}
          <div className="p-4 bg-white border border-[#e8ecf4] rounded-[22px] shadow-[0_4px_16px_rgba(0,0,0,0.02)] space-y-2">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-mono font-bold text-xs">
              03
            </div>
            <h4 className="text-xs font-bold text-[#0f172a]">Street-Level Physics</h4>
            <p className="text-xs text-[#64748b] leading-relaxed">
              A line-source dispersion kernel propagates tailpipe emissions along downwind vectors, forming high-resolution 41×41 concentration grids.
            </p>
          </div>

          {/* Step 4 */}
          <div className="p-4 bg-white border border-[#e8ecf4] rounded-[22px] shadow-[0_4px_16px_rgba(0,0,0,0.02)] space-y-2">
            <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-mono font-bold text-xs">
              04
            </div>
            <h4 className="text-xs font-bold text-[#0f172a]">What-If Diversion Flux</h4>
            <p className="text-xs text-[#64748b] leading-relaxed">
              Reroutes fractional vehicular volume from closed roads to designated bypasses, predicting positive gains and spillover hotspots.
            </p>
          </div>
        </div>
      </section>

      {/* 3. Built on AWS Architecture Showcase */}
      <section className="p-6 bg-white border border-[#e8ecf4] rounded-[26px] shadow-[0_4px_24px_rgba(0,0,0,0.03)] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-md bg-[#ff9900]/15 text-[#d97706] font-bold text-[10px] font-mono">
                AWS POWERED
              </span>
              <h3 className="text-base font-bold text-[#0f172a]">
                Built on Amazon Web Services
              </h3>
            </div>
            <p className="text-xs text-[#64748b] mt-0.5">
              Production cloud architecture powering real-time mathematical dispersion solving and instant caching.
            </p>
          </div>

          <span className="text-[11px] font-mono text-[#64748b] bg-[#f8fafc] px-3 py-1 rounded-full border border-[#e2e8f0] self-start sm:self-auto">
            us-east-1 Region
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          <div className="p-4 rounded-2xl bg-[#f8fafc] border border-[#e2e8f0] space-y-1.5">
            <div className="flex items-center gap-2">
              <Cloud className="w-4 h-4 text-[#ff9900]" />
              <h4 className="text-xs font-bold text-[#0f172a]">Amazon API Gateway</h4>
            </div>
            <p className="text-xs text-[#64748b] leading-relaxed">
              Secure, token-authenticated REST endpoints managing snapshot distribution and scenario submission hooks with low latency.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-[#f8fafc] border border-[#e2e8f0] space-y-1.5">
            <div className="flex items-center gap-2">
              <Cpu className="w-4 h-4 text-[#ff9900]" />
              <h4 className="text-xs font-bold text-[#0f172a]">AWS Lambda</h4>
            </div>
            <p className="text-xs text-[#64748b] leading-relaxed">
              High-concurrency serverless microservices executing Gaussian dispersion equations and vector reallocations on demand.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-[#f8fafc] border border-[#e2e8f0] space-y-1.5">
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-[#ff9900]" />
              <h4 className="text-xs font-bold text-[#0f172a]">Amazon S3 Snapshots</h4>
            </div>
            <p className="text-xs text-[#64748b] leading-relaxed">
              Durable, timestamped JSON storage preserving traffic topologies, calibration constants, and pre-computed plume grids.
            </p>
          </div>
        </div>
      </section>

      {/* 4. What This Model Is and Isn't (Clearly Visible Boundary Box) */}
      <section className="p-6 bg-[#f8fafc] border-2 border-indigo-100 rounded-[26px] space-y-3.5">
        <div className="flex items-center gap-2 text-xs font-bold text-[#0f172a]">
          <ShieldCheck className="w-5 h-5 text-[#7c5cfc]" />
          <span className="text-sm">What This Model Is and Isn't</span>
        </div>

        <ul className="space-y-2 text-xs text-[#475569] leading-relaxed">
          <li className="flex items-start gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#7c5cfc] mt-1.5 shrink-0" />
            <span><strong>Indicative estimate, not a measurement:</strong> Simulates dispersion physics using real traffic speeds and wind vectors, but is not a physical hardware sensor.</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#7c5cfc] mt-1.5 shrink-0" />
            <span><strong>Satellite-based regional baseline:</strong> Background air-quality concentrations stem from coarse Copernicus atmospheric models.</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#7c5cfc] mt-1.5 shrink-0" />
            <span><strong>Tailpipe focus:</strong> Isolates vehicle exhaust dynamics; does not model industrial point stacks, construction dust, or agricultural fires.</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#7c5cfc] mt-1.5 shrink-0" />
            <span><strong>Station calibration:</strong> Most accurate when tuned against ground monitoring stations (such as MPCB/CPCB stations in India).</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#7c5cfc] mt-1.5 shrink-0" />
            <span><strong>Not medical advice:</strong> Designed for civic traffic engineering and exposure reduction, not clinical diagnosis.</span>
          </li>
        </ul>
      </section>

      {/* 5. Data & Credits */}
      <section className="p-6 bg-white border border-[#e8ecf4] rounded-[26px] shadow-[0_4px_20px_rgba(0,0,0,0.02)] space-y-4">
        <div>
          <h3 className="text-sm font-bold text-[#0f172a]">Data Sources & Attributions</h3>
          <p className="text-xs text-[#64748b]">AerFlow relies on open science and verified global datasets:</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3 bg-[#f8fafc] rounded-xl border border-[#e2e8f0]">
            <span className="text-[10px] text-[#94a3b8] font-mono block">TRAFFIC SPEEDS</span>
            <strong className="text-[#0f172a]">TomTom Traffic API</strong>
          </div>
          <div className="p-3 bg-[#f8fafc] rounded-xl border border-[#e2e8f0]">
            <span className="text-[10px] text-[#94a3b8] font-mono block">WEATHER & PLUMES</span>
            <strong className="text-[#0f172a]">Open-Meteo & Copernicus CAMS</strong>
          </div>
          <div className="p-3 bg-[#f8fafc] rounded-xl border border-[#e2e8f0]">
            <span className="text-[10px] text-[#94a3b8] font-mono block">CARTOGRAPHY</span>
            <strong className="text-[#0f172a]">© OpenStreetMap Contributors</strong>
          </div>
          <div className="p-3 bg-[#f8fafc] rounded-xl border border-[#e2e8f0]">
            <span className="text-[10px] text-[#94a3b8] font-mono block">EPIDEMIOLOGY</span>
            <strong className="text-[#0f172a]">The Lancet Planetary Health (2024)</strong>
          </div>
          <div className="p-3 bg-[#f8fafc] rounded-xl border border-[#e2e8f0]">
            <span className="text-[10px] text-[#94a3b8] font-mono block">AQI INDEXING</span>
            <strong className="text-[#0f172a]">United States EPA Scale</strong>
          </div>
          <div className="p-3 bg-[#f8fafc] rounded-xl border border-[#e2e8f0]">
            <span className="text-[10px] text-[#94a3b8] font-mono block">CLOUD COMPUTE</span>
            <strong className="text-[#0f172a]">Amazon Web Services (AWS)</strong>
          </div>
        </div>
      </section>

      {/* 6. Team & Open Source */}
      <section className="p-6 bg-white border border-[#e8ecf4] rounded-[26px] shadow-[0_4px_20px_rgba(0,0,0,0.02)] flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="space-y-1 text-center sm:text-left">
          <h3 className="text-sm font-bold text-[#0f172a]">AerFlow Engineering Team</h3>
          <p className="text-xs text-[#64748b]">
            Built with modern React, MapLibre GL, and serverless AWS microservices for urban environmental twin research.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onGoToExplore}
            className="px-5 py-2.5 rounded-full bg-[#0f172a] hover:bg-[#1e293b] text-white text-xs font-semibold shadow-xs transition-all cursor-pointer flex items-center gap-1.5"
          >
            <span>Launch Twin</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </section>
    </div>
  );
};
