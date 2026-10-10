import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Wind,
  Car,
  Compass,
  CheckCircle,
  AlertCircle,
  Sparkles,
  ArrowRight,
  ShieldAlert,
  Info,
} from 'lucide-react';

interface LearnTabProps {
  onGoToExplore: () => void;
}

export const LearnTab: React.FC<LearnTabProps> = ({ onGoToExplore }) => {
  // Collapsible cards state: start with first 3 open
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    pm25: true,
    colors: true,
    physics: true,
    howTo: true,
    tips: false,
    faq: false,
  });

  const toggleSection = (key: string) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const aqiTable = [
    {
      badge: '0–50',
      color: 'bg-emerald-500',
      textBadge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      level: 'Good',
      description: 'Little or no risk for any demographic.',
    },
    {
      badge: '51–100',
      color: 'bg-yellow-400',
      textBadge: 'bg-yellow-50 text-yellow-700 border-yellow-200',
      level: 'Moderate',
      description: 'Unusually sensitive individuals may experience mild irritation.',
    },
    {
      badge: '101–150',
      color: 'bg-orange-500',
      textBadge: 'bg-orange-50 text-orange-700 border-orange-200',
      level: 'Unhealthy for Sensitive Groups',
      description: 'Children, older adults, and individuals with lung/heart conditions should take precautions.',
    },
    {
      badge: '151–200',
      color: 'bg-red-500',
      textBadge: 'bg-red-50 text-red-700 border-red-200',
      level: 'Unhealthy',
      description: 'Everyone may begin to experience health effects; sensitive groups experience more serious effects.',
    },
    {
      badge: '201–300',
      color: 'bg-purple-600',
      textBadge: 'bg-purple-50 text-purple-700 border-purple-200',
      level: 'Very Unhealthy',
      description: 'Health alert: increased risk of health effects for the entire population.',
    },
    {
      badge: '301–500',
      color: 'bg-[#78350f]',
      textBadge: 'bg-amber-950/10 text-amber-900 border-amber-300',
      level: 'Hazardous',
      description: 'Health emergency: emergency conditions; everyone is more likely to be affected.',
    },
  ];

  return (
    <div className="max-w-[1080px] mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 space-y-8 select-none animate-in fade-in duration-300">
      {/* Header */}
      <section className="text-center max-w-2xl mx-auto space-y-3">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-100/80 text-[11px] font-semibold text-[#7c5cfc]">
          <HelpCircle className="w-3.5 h-3.5" />
          <span>Interactive Primer & Guide</span>
        </div>

        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0f172a]">
          Understand the air you breathe.
        </h1>

        <p className="text-sm text-[#64748b] leading-relaxed">
          How traffic exhaust, micro-wind corridors, and urban geometry determine the invisible plumes in your neighborhood.
        </p>
      </section>

      {/* Accordion Cards Container */}
      <div className="space-y-4">
        {/* 1. What is PM2.5? */}
        <div className="bg-white border border-[#e8ecf4] rounded-[24px] shadow-[0_4px_20px_rgba(0,0,0,0.02)] overflow-hidden transition-all">
          <button
            type="button"
            onClick={() => toggleSection('pm25')}
            className="w-full p-5 flex items-center justify-between text-left cursor-pointer hover:bg-[#fafbfe]"
          >
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-purple-50 text-[#7c5cfc] flex items-center justify-center font-bold text-xs">
                01
              </div>
              <h2 className="text-sm sm:text-base font-bold text-[#0f172a]">
                What is PM2.5?
              </h2>
            </div>
            {openSections.pm25 ? (
              <ChevronUp className="w-4 h-4 text-[#94a3b8]" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[#94a3b8]" />
            )}
          </button>

          {openSections.pm25 && (
            <div className="px-5 pb-5 pt-1 border-t border-[#f1f5f9] space-y-4 text-xs text-[#64748b] leading-relaxed">
              <p>
                <strong className="text-[#0f172a]">Fine Particulate Matter (PM2.5)</strong> consists of microscopic airborne particles that measure 2.5 micrometres or smaller in aerodynamic diameter. Emitted heavily by internal combustion engines, industrial burning, brake friction, and tire abrasion.
              </p>

              {/* Particle Scale Diagram Card */}
              <div className="p-4 bg-[#f8fafc] border border-[#e2e8f0] rounded-2xl grid grid-cols-1 sm:grid-cols-3 gap-3 font-sans">
                <div className="p-3 bg-white rounded-xl border border-[#e2e8f0] space-y-1">
                  <span className="text-[10px] text-[#94a3b8] font-bold uppercase">Human Hair</span>
                  <div className="text-sm font-extrabold text-[#0f172a]">50–70 µm</div>
                  <p className="text-[11px] text-[#64748b]">Visible to the naked eye; filtered by nasal cilia.</p>
                </div>

                <div className="p-3 bg-white rounded-xl border border-[#e2e8f0] space-y-1">
                  <span className="text-[10px] text-[#94a3b8] font-bold uppercase">PM10 (Dust & Pollen)</span>
                  <div className="text-sm font-extrabold text-[#0f172a]">≤ 10 µm</div>
                  <p className="text-[11px] text-[#64748b]">Inhalable dust that deposits in the upper airways.</p>
                </div>

                <div className="p-3 bg-white rounded-xl border border-[#7c5cfc]/30 shadow-2xs space-y-1">
                  <span className="text-[10px] text-[#7c5cfc] font-bold uppercase">PM2.5 (Traffic Fumes)</span>
                  <div className="text-sm font-extrabold text-[#7c5cfc]">≤ 2.5 µm</div>
                  <p className="text-[11px] text-[#64748b]">Penetrates deep into alveolar lung tissue and blood vessels.</p>
                </div>
              </div>

              <div className="p-3 bg-amber-50/60 border border-amber-200/60 rounded-xl text-amber-900 flex items-center gap-2">
                <Info className="w-4 h-4 text-amber-700 shrink-0" />
                <span>
                  <strong>National Benchmark:</strong> India's national ambient standard for 24-hour average PM2.5 is <strong>60 µg/m³</strong> (compared to the WHO 24-hour guideline of <strong>15 µg/m³</strong>).
                </span>
              </div>
            </div>
          )}
        </div>

        {/* 2. How to Read the Colours */}
        <div className="bg-white border border-[#e8ecf4] rounded-[24px] shadow-[0_4px_20px_rgba(0,0,0,0.02)] overflow-hidden transition-all">
          <button
            type="button"
            onClick={() => toggleSection('colors')}
            className="w-full p-5 flex items-center justify-between text-left cursor-pointer hover:bg-[#fafbfe]"
          >
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-purple-50 text-[#7c5cfc] flex items-center justify-center font-bold text-xs">
                02
              </div>
              <h2 className="text-sm sm:text-base font-bold text-[#0f172a]">
                How to Read the Colours (US EPA Scale)
              </h2>
            </div>
            {openSections.colors ? (
              <ChevronUp className="w-4 h-4 text-[#94a3b8]" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[#94a3b8]" />
            )}
          </button>

          {openSections.colors && (
            <div className="px-5 pb-5 pt-1 border-t border-[#f1f5f9] space-y-3">
              <p className="text-xs text-[#64748b]">
                AerFlow colors map to standard air quality indices. In the simulation view, cool blue denotes improvements while warm crimson highlights exhaust pooling.
              </p>

              <div className="border border-[#e2e8f0] rounded-2xl overflow-hidden bg-white">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#f8fafc] text-[#64748b] border-b border-[#e2e8f0] text-[10px] font-bold font-mono">
                      <th className="py-2.5 px-3">TIER</th>
                      <th className="py-2.5 px-3">AQI BAND</th>
                      <th className="py-2.5 px-3">HEALTH LEVEL</th>
                      <th className="py-2.5 px-3">IN PLAIN WORDS</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f1f5f9]">
                    {aqiTable.map((row, idx) => (
                      <tr key={idx} className="hover:bg-[#fbfcfe] transition-colors">
                        <td className="py-3 px-3">
                          <span className={`w-3.5 h-3.5 rounded-full ${row.color} inline-block`} />
                        </td>
                        <td className="py-3 px-3 font-mono font-bold text-[#0f172a]">
                          {row.badge}
                        </td>
                        <td className="py-3 px-3">
                          <span className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold ${row.textBadge}`}>
                            {row.level}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-[#475569] text-[11px] leading-relaxed">
                          {row.description}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* 3. Why Traffic and Wind Matter */}
        <div className="bg-white border border-[#e8ecf4] rounded-[24px] shadow-[0_4px_20px_rgba(0,0,0,0.02)] overflow-hidden transition-all">
          <button
            type="button"
            onClick={() => toggleSection('physics')}
            className="w-full p-5 flex items-center justify-between text-left cursor-pointer hover:bg-[#fafbfe]"
          >
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-purple-50 text-[#7c5cfc] flex items-center justify-center font-bold text-xs">
                03
              </div>
              <h2 className="text-sm sm:text-base font-bold text-[#0f172a]">
                Why Traffic and Wind Matter
              </h2>
            </div>
            {openSections.physics ? (
              <ChevronUp className="w-4 h-4 text-[#94a3b8]" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[#94a3b8]" />
            )}
          </button>

          {openSections.physics && (
            <div className="px-5 pb-5 pt-1 border-t border-[#f1f5f9] grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="p-4 bg-[#f8fafc] border border-[#e2e8f0] rounded-2xl space-y-1.5">
                <div className="w-8 h-8 rounded-xl bg-orange-100 text-orange-700 flex items-center justify-center">
                  <Car className="w-4 h-4" />
                </div>
                <h3 className="text-xs font-bold text-[#0f172a]">Stop-and-Go Inefficiency</h3>
                <p className="text-xs text-[#64748b] leading-relaxed">
                  Slow crawling traffic (below 15 km/h) multiplies tailpipe emissions per vehicle-kilometre compared to steady flow.
                </p>
              </div>

              <div className="p-4 bg-[#f8fafc] border border-[#e2e8f0] rounded-2xl space-y-1.5">
                <div className="w-8 h-8 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center">
                  <Wind className="w-4 h-4" />
                </div>
                <h3 className="text-xs font-bold text-[#0f172a]">Atmospheric Stagnation</h3>
                <p className="text-xs text-[#64748b] leading-relaxed">
                  Light wind (under 2 m/s) fails to ventilate narrow street canyons, trapping toxic plumes at pedestrian breathing height.
                </p>
              </div>

              <div className="p-4 bg-[#f8fafc] border border-[#e2e8f0] rounded-2xl space-y-1.5">
                <div className="w-8 h-8 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center">
                  <Compass className="w-4 h-4" />
                </div>
                <h3 className="text-xs font-bold text-[#0f172a]">Downwind Plume Trajectory</h3>
                <p className="text-xs text-[#64748b] leading-relaxed">
                  Fumes travel with the wind vector. The worst air quality is frequently not on the road itself, but 50–150m immediately downwind.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* 4. How to Use the Tool in 3 Steps */}
        <div className="bg-white border border-[#e8ecf4] rounded-[24px] shadow-[0_4px_20px_rgba(0,0,0,0.02)] overflow-hidden transition-all">
          <button
            type="button"
            onClick={() => toggleSection('howTo')}
            className="w-full p-5 flex items-center justify-between text-left cursor-pointer hover:bg-[#fafbfe]"
          >
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-purple-50 text-[#7c5cfc] flex items-center justify-center font-bold text-xs">
                04
              </div>
              <h2 className="text-sm sm:text-base font-bold text-[#0f172a]">
                How to Use the Tool in Three Steps
              </h2>
            </div>
            {openSections.howTo ? (
              <ChevronUp className="w-4 h-4 text-[#94a3b8]" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[#94a3b8]" />
            )}
          </button>

          {openSections.howTo && (
            <div className="px-5 pb-5 pt-1 border-t border-[#f1f5f9] space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="p-4 bg-[#f8fafc] border border-[#e2e8f0] rounded-2xl space-y-2">
                  <span className="w-6 h-6 rounded-full bg-[#0f172a] text-white flex items-center justify-center text-xs font-bold font-mono">
                    1
                  </span>
                  <h3 className="text-xs font-bold text-[#0f172a]">Pick a Place on the Map</h3>
                  <p className="text-xs text-[#64748b] leading-relaxed">
                    Search your city or pan the canvas to your neighborhood school or workplace corridor.
                  </p>
                </div>

                <div className="p-4 bg-[#f8fafc] border border-[#e2e8f0] rounded-2xl space-y-2">
                  <span className="w-6 h-6 rounded-full bg-[#0f172a] text-white flex items-center justify-center text-xs font-bold font-mono">
                    2
                  </span>
                  <h3 className="text-xs font-bold text-[#0f172a]">Read Baseline Fumes & Wind</h3>
                  <p className="text-xs text-[#64748b] leading-relaxed">
                    Inspect the color tiers, monitored station AQI scores, and the wind vector compass.
                  </p>
                </div>

                <div className="p-4 bg-[#f8fafc] border border-[#e2e8f0] rounded-2xl space-y-2">
                  <span className="w-6 h-6 rounded-full bg-[#0f172a] text-white flex items-center justify-center text-xs font-bold font-mono">
                    3
                  </span>
                  <h3 className="text-xs font-bold text-[#0f172a]">Simulate What-If Diversions</h3>
                  <p className="text-xs text-[#64748b] leading-relaxed">
                    Select a road to close, designate receiving bypass routes, and watch the school gate update.
                  </p>
                </div>
              </div>

              <div className="text-center pt-1">
                <button
                  type="button"
                  onClick={onGoToExplore}
                  className="px-5 py-2.5 rounded-full bg-[#0f172a] hover:bg-[#1e293b] text-white text-xs font-semibold shadow-xs transition-all cursor-pointer inline-flex items-center gap-2"
                >
                  <span>Launch Interactive Map</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 5. Small Things That Help */}
        <div className="bg-white border border-[#e8ecf4] rounded-[24px] shadow-[0_4px_20px_rgba(0,0,0,0.02)] overflow-hidden transition-all">
          <button
            type="button"
            onClick={() => toggleSection('tips')}
            className="w-full p-5 flex items-center justify-between text-left cursor-pointer hover:bg-[#fafbfe]"
          >
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-purple-50 text-[#7c5cfc] flex items-center justify-center font-bold text-xs">
                05
              </div>
              <h2 className="text-sm sm:text-base font-bold text-[#0f172a]">
                Small Everyday Changes That Help
              </h2>
            </div>
            {openSections.tips ? (
              <ChevronUp className="w-4 h-4 text-[#94a3b8]" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[#94a3b8]" />
            )}
          </button>

          {openSections.tips && (
            <div className="px-5 pb-5 pt-1 border-t border-[#f1f5f9] space-y-2 text-xs text-[#64748b]">
              <div className="p-3 bg-[#f8fafc] rounded-xl border border-[#e2e8f0] flex items-start gap-2.5">
                <CheckCircle className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                <div>
                  <strong className="text-[#0f172a]">Switch engines off while waiting:</strong>
                  <span> Cut idling in school pickup zones and signal queues to eliminate direct ground-level plume buildup.</span>
                </div>
              </div>

              <div className="p-3 bg-[#f8fafc] rounded-xl border border-[#e2e8f0] flex items-start gap-2.5">
                <CheckCircle className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                <div>
                  <strong className="text-[#0f172a]">Walk windward of the roadway:</strong>
                  <span> Pedestrians on the upwind sidewalk inhale substantially lower tailpipe concentrations than those on the downwind side.</span>
                </div>
              </div>

              <div className="p-3 bg-[#f8fafc] rounded-xl border border-[#e2e8f0] flex items-start gap-2.5">
                <CheckCircle className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                <div>
                  <strong className="text-[#0f172a]">Choose residential bypass alleys:</strong>
                  <span> Shifting one block away from major transit arterials cuts particulate inhalation by up to 40%.</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* 6. FAQ */}
        <div className="bg-white border border-[#e8ecf4] rounded-[24px] shadow-[0_4px_20px_rgba(0,0,0,0.02)] overflow-hidden transition-all">
          <button
            type="button"
            onClick={() => toggleSection('faq')}
            className="w-full p-5 flex items-center justify-between text-left cursor-pointer hover:bg-[#fafbfe]"
          >
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-purple-50 text-[#7c5cfc] flex items-center justify-center font-bold text-xs">
                06
              </div>
              <h2 className="text-sm sm:text-base font-bold text-[#0f172a]">
                Frequently Asked Questions
              </h2>
            </div>
            {openSections.faq ? (
              <ChevronUp className="w-4 h-4 text-[#94a3b8]" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[#94a3b8]" />
            )}
          </button>

          {openSections.faq && (
            <div className="px-5 pb-5 pt-1 border-t border-[#f1f5f9] space-y-3 text-xs text-[#64748b]">
              <div className="space-y-1">
                <h3 className="font-bold text-[#0f172a]">Is this the official AQI?</h3>
                <p className="leading-relaxed">
                  No. It is an indicative estimate calculated on the US EPA scale. Official government AQI (such as CPCB in India) relies on 24-hour weighted averages from physical monitoring stations.
                </p>
              </div>

              <div className="space-y-1 pt-2 border-t border-[#f1f5f9]">
                <h3 className="font-bold text-[#0f172a]">Why doesn't it match my consumer AQI app?</h3>
                <p className="leading-relaxed">
                  Weather and AQI apps report broad regional readings (often single readings spanning 20 km²). AerFlow models hyper-local street-level variances governed by live traffic blockages.
                </p>
              </div>

              <div className="space-y-1 pt-2 border-t border-[#f1f5f9]">
                <h3 className="font-bold text-[#0f172a]">If a road is closed, doesn't traffic just move?</h3>
                <p className="leading-relaxed">
                  Yes, exactly. That is why AerFlow requires designating receiving diversion corridors and explicitly computes the spillover burden on neighboring streets.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
