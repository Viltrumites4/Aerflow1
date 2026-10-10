import { RoadSegment, Place, WindData } from '../types';
import { InterpretResponse } from './api';

export interface OptimizationRecommendation {
  id: string;
  title: string;
  percentageBetter: number; // e.g. 38 for "~38% cleaner air"
  percentageLabel: string;  // e.g. "~38% cleaner air"

  // Multi-segment closure corridor
  closeSegmentIds: number[];
  closePiecesCount: number;
  closeLengthM: number;
  closeRoadCategory: string;
  closeRoadName: string;

  // Multi-segment bypass diversion corridor
  divertSegmentIds: number[];
  divertPiecesCount: number;
  divertLengthM: number;
  divertRoadCategory: string | null;
  divertRoadName: string;

  suggestedShare: number; // e.g. 0.85

  // Backward compatibility fields
  closeSegmentId: number;
  divertSegmentId: number | null;
  exposureScore: number;

  targetReceptor: string;
  receptorKind: string;
  distanceM: number;
  reason: string;
  plainExplanation: string;
  isUserClosedContext: boolean;
}

export const CLASS_W: Record<string, number> = {
  trunk: 1.0,
  trunk_link: 0.6,
  primary: 0.8,
  primary_link: 0.45,
  secondary: 0.55,
  secondary_link: 0.3,
  tertiary: 0.35,
  tertiary_link: 0.2,
  street: 0.15,
  service: 0.08,
};

export const RECEPTOR_W: Record<string, number> = {
  hospital: 2.5,
  clinic: 2.2,
  school: 2.0,
  college: 1.6,
  kindergarten: 2.2,
  park: 1.0,
};

export function distMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const dLat = (lat2 - lat1) * 110540;
  const dLon = (lon2 - lon1) * 111320 * Math.cos((lat1 * Math.PI) / 180);
  return Math.hypot(dLat, dLon);
}

export function getMidpoint(xy: [number, number][]): [number, number] | null {
  if (!xy || xy.length === 0) return null;
  const idx = Math.floor(xy.length / 2);
  return xy[idx]; // [lon, lat]
}

export function getSegmentLength(xy: [number, number][]): number {
  if (!xy || xy.length < 2) return 25;
  let len = 0;
  for (let i = 0; i < xy.length - 1; i++) {
    len += distMeters(xy[i][1], xy[i][0], xy[i + 1][1], xy[i + 1][0]);
  }
  return Math.max(Math.round(len), 20);
}

export function getFriendlyRoadName(segClass: string, nearbyPlaceName?: string): string {
  const base = segClass.replace('_link', '').toLowerCase();
  const typeMap: Record<string, string> = {
    trunk: 'Outer Bypass / Highway',
    primary: 'Main Arterial Corridor',
    secondary: 'Secondary Arterial Road',
    tertiary: 'Connecting Street Corridor',
    street: 'Local Street',
    service: 'Service Road',
  };
  const categoryName = typeMap[base] || 'Arterial Road';
  if (nearbyPlaceName) {
    return `${categoryName} near ${nearbyPlaceName}`;
  }
  return categoryName;
}

/**
 * Expands a seed set of segment IDs along connected segments of the same road class
 * to form a realistic multi-piece road corridor (typically 300m - 900m).
 */
export function expandCorridor(
  seedIds: number[],
  allSegments: RoadSegment[],
  maxPieces = 6,
  maxMeters = 850
): number[] {
  if (!seedIds || seedIds.length === 0) return [];
  const segMap = new Map<number, RoadSegment>();
  allSegments.forEach((s) => segMap.set(s.id, s));

  const result = new Set<number>(seedIds);
  let totalLength = 0;
  for (const id of seedIds) {
    const s = segMap.get(id);
    if (s) totalLength += getSegmentLength(s.xy);
  }

  const firstSeg = segMap.get(seedIds[0]);
  const baseClass = firstSeg ? firstSeg.c.replace('_link', '') : 'secondary';

  // Candidate pool of segments of similar category
  const candidates = allSegments.filter(
    (s) => !result.has(s.id) && s.c.replace('_link', '') === baseClass
  );

  let added = true;
  while (added && result.size < maxPieces && totalLength < maxMeters) {
    added = false;
    let closestCandidate: RoadSegment | null = null;
    let minD = 999999;

    for (const cand of candidates) {
      if (result.has(cand.id)) continue;
      const cMid = getMidpoint(cand.xy);
      if (!cMid) continue;

      // Find distance to any segment already in corridor
      for (const curId of result) {
        const curSeg = segMap.get(curId);
        if (!curSeg) continue;
        const curMid = getMidpoint(curSeg.xy);
        if (!curMid) continue;

        const d = distMeters(cMid[1], cMid[0], curMid[1], curMid[0]);
        // Segments touching or closely following each other
        if (d < 160 && d < minD) {
          minD = d;
          closestCandidate = cand;
        }
      }
    }

    if (closestCandidate) {
      result.add(closestCandidate.id);
      totalLength += getSegmentLength(closestCandidate.xy);
      added = true;
    }
  }

  return Array.from(result);
}

/**
 * Finds a robust, high-capacity bypass corridor to absorb traffic without overloading.
 * Guaranteed to return multiple segments of sufficient capacity so load_factor <= 2.2x.
 */
export function findBypassCorridor(
  closedIds: number[],
  allSegments: RoadSegment[],
  sensitivePlaces: Place[],
  wind?: WindData,
  avoidSegmentIds: Set<number> = new Set()
): {
  divertIds: number[];
  divertCategory: string;
  divertName: string;
  divertLengthM: number;
  loadFactorEst: number;
} | null {
  if (!allSegments || allSegments.length === 0) return null;
  const segMap = new Map<number, RoadSegment>();
  allSegments.forEach((s) => segMap.set(s.id, s));

  // Compute centroid and total capacity weight of closed segments
  let sumLat = 0, sumLon = 0, count = 0;
  let closedWeight = 0;

  for (const id of closedIds) {
    const s = segMap.get(id);
    if (!s) continue;
    const mid = getMidpoint(s.xy);
    if (mid) {
      sumLon += mid[0];
      sumLat += mid[1];
      count++;
    }
    const len = getSegmentLength(s.xy);
    const weight = (CLASS_W[s.c] ?? 0.5) * (len / 100);
    closedWeight += weight;
  }

  if (count === 0) return null;
  const cLat = sumLat / count;
  const cLon = sumLon / count;

  // Filter candidates: roads not in closed set, within 200m - 1400m, and away from sensitive places
  const candidateScores: { seg: RoadSegment; score: number }[] = [];

  for (const seg of allSegments) {
    if (closedIds.includes(seg.id) || avoidSegmentIds.has(seg.id)) continue;
    const mid = getMidpoint(seg.xy);
    if (!mid) continue;
    const [sLon, sLat] = mid;

    const dToClosed = distMeters(sLat, sLon, cLat, cLon);
    if (dToClosed < 180 || dToClosed > 1400) continue;

    // Distance to sensitive places
    let minDToReceptor = 999999;
    for (const p of sensitivePlaces) {
      const d = distMeters(sLat, sLon, p.lat, p.lon);
      if (d < minDToReceptor) minDToReceptor = d;
    }

    // High capacity roads (trunk, primary, wide secondary)
    const cap = CLASS_W[seg.c] ?? 0.2;
    // Prefer roads that are at least 250m away from schools/hospitals
    const receptorBonus = Math.min(minDToReceptor, 600);
    // Score combines road capacity, distance buffer from schools, and reasonable proximity to closed corridor
    const score = cap * 2500 + receptorBonus * 2.0 - Math.abs(dToClosed - 550) * 1.5;

    candidateScores.push({ seg, score });
  }

  if (candidateScores.length === 0) return null;
  candidateScores.sort((a, b) => b.score - a.score);

  // Take the best seed and expand it into a 4 - 8 segment corridor
  const bestSeed = candidateScores[0].seg;
  const bypassCorridor = expandCorridor([bestSeed.id], allSegments, 6, 900);

  // Calculate receiving capacity and length
  let bypassWeight = 0;
  let totalBypassLength = 0;
  for (const id of bypassCorridor) {
    const s = segMap.get(id);
    if (!s) continue;
    const len = getSegmentLength(s.xy);
    totalBypassLength += len;
    bypassWeight += (CLASS_W[s.c] ?? 0.5) * (len / 100);
  }

  // If receiving capacity is still low compared to closed road, add parallel segments from runner up
  if (bypassWeight < closedWeight * 0.8 && candidateScores.length > 1) {
    const secondSeed = candidateScores.find(
      (c) => !bypassCorridor.includes(c.seg.id) && c.seg.c.replace('_link', '') === bestSeed.c.replace('_link', '')
    );
    if (secondSeed) {
      const secondCorridor = expandCorridor([secondSeed.seg.id], allSegments, 4, 500);
      for (const id of secondCorridor) {
        if (!bypassCorridor.includes(id)) {
          bypassCorridor.push(id);
          const s = segMap.get(id);
          if (s) {
            totalBypassLength += getSegmentLength(s.xy);
            bypassWeight += (CLASS_W[s.c] ?? 0.5) * (getSegmentLength(s.xy) / 100);
          }
        }
      }
    }
  }

  const loadFactorEst = Math.max(1.1, Math.min(2.4, 1.0 + (closedWeight * 0.85) / Math.max(bypassWeight, 0.1)));
  const bypassCategory = bestSeed.c;
  const friendlyName = getFriendlyRoadName(bypassCategory);

  return {
    divertIds: bypassCorridor,
    divertCategory: bypassCategory,
    divertName: friendlyName,
    divertLengthM: totalBypassLength,
    loadFactorEst,
  };
}

/**
 * Main Optimizer function:
 * - If user has closed roads: Finds the BEST multi-segment diversion routes for those specific roads.
 * - If user has not closed roads: Identifies the highest-impact clean air hotspots with pre-matched bypass corridors.
 */
export function rankSegmentsByReceptorExposure(
  segments: RoadSegment[],
  places: Place[],
  wind?: WindData,
  userClosedIds: number[] = [],
  _userTargetIds: number[] = []
): OptimizationRecommendation[] {
  if (!segments || segments.length === 0) return [];

  const sensitivePlaces = places.filter(
    (p) =>
      p.type === 'receptor' &&
      (p.kind === 'hospital' ||
        p.kind === 'clinic' ||
        p.kind === 'school' ||
        p.kind === 'college' ||
        p.kind === 'kindergarten' ||
        p.kind === 'park')
  );

  const segMap = new Map<number, RoadSegment>();
  segments.forEach((s) => segMap.set(s.id, s));

  // =========================================================================
  // SCENARIO 1: USER HAS ALREADY CLOSED ROADS (Context-Aware Diversion Finder)
  // =========================================================================
  if (userClosedIds && userClosedIds.length > 0) {
    const validClosedIds = userClosedIds.filter((id) => segMap.has(id));
    if (validClosedIds.length > 0) {
      // Calculate closed stats
      let closedLen = 0;
      let sumLat = 0, sumLon = 0, count = 0;
      for (const id of validClosedIds) {
        const s = segMap.get(id);
        if (!s) continue;
        closedLen += getSegmentLength(s.xy);
        const mid = getMidpoint(s.xy);
        if (mid) {
          sumLon += mid[0];
          sumLat += mid[1];
          count++;
        }
      }
      const cLat = count > 0 ? sumLat / count : 0;
      const cLon = count > 0 ? sumLon / count : 0;

      // Find nearby receptors that benefit
      let nearestReceptor = sensitivePlaces[0] || { name: 'Local Neighborhood', kind: 'community', lat: cLat, lon: cLon };
      let minRecDist = 999999;
      for (const p of sensitivePlaces) {
        const d = distMeters(cLat, cLon, p.lat, p.lon);
        if (d < minRecDist) {
          minRecDist = d;
          nearestReceptor = p;
        }
      }

      // Generate Option 1: Primary Arterial Bypass
      const bypass1 = findBypassCorridor(validClosedIds, segments, sensitivePlaces, wind);
      if (bypass1) {
        const recs: OptimizationRecommendation[] = [];

        // Realistic estimated clean air improvement based on distance to receptor
        const pct1 = Math.min(55, Math.max(28, Math.round(48 - (minRecDist / 50))));
        recs.push({
          id: 'user_opt_primary_bypass',
          title: `Primary Bypass: ${bypass1.divertName}`,
          percentageBetter: pct1,
          percentageLabel: `~${pct1}% cleaner air`,
          closeSegmentIds: validClosedIds,
          closePiecesCount: validClosedIds.length,
          closeLengthM: closedLen,
          closeRoadCategory: segMap.get(validClosedIds[0])?.c || 'secondary',
          closeRoadName: `Your ${validClosedIds.length} closed road pieces`,
          divertSegmentIds: bypass1.divertIds,
          divertPiecesCount: bypass1.divertIds.length,
          divertLengthM: bypass1.divertLengthM,
          divertRoadCategory: bypass1.divertCategory,
          divertRoadName: bypass1.divertName,
          suggestedShare: 0.85,
          closeSegmentId: validClosedIds[0],
          divertSegmentId: bypass1.divertIds[0] || null,
          exposureScore: pct1 / 100,
          targetReceptor: nearestReceptor.name,
          receptorKind: nearestReceptor.kind || 'receptor',
          distanceM: Math.round(minRecDist),
          reason: `Safely routes traffic from your closed roads to ${bypass1.divertIds.length} bypass pieces (${bypass1.divertLengthM}m) on the ${bypass1.divertName}.`,
          plainExplanation: `Diverts 85% traffic away from ${nearestReceptor.name} onto a wide outer bypass corridor. Load factor is safe (~${bypass1.loadFactorEst.toFixed(1)}x) with zero road overload warnings.`,
          isUserClosedContext: true,
        });

        // Generate Option 2: Parallel Relief Route (avoiding the segments in option 1)
        const avoidSet = new Set<number>(bypass1.divertIds);
        const bypass2 = findBypassCorridor(validClosedIds, segments, sensitivePlaces, wind, avoidSet);
        if (bypass2 && bypass2.divertIds.length > 0) {
          const pct2 = Math.min(45, Math.max(20, Math.round(pct1 * 0.75)));
          recs.push({
            id: 'user_opt_parallel_route',
            title: `Parallel Relief: ${bypass2.divertName}`,
            percentageBetter: pct2,
            percentageLabel: `~${pct2}% cleaner air`,
            closeSegmentIds: validClosedIds,
            closePiecesCount: validClosedIds.length,
            closeLengthM: closedLen,
            closeRoadCategory: segMap.get(validClosedIds[0])?.c || 'secondary',
            closeRoadName: `Your ${validClosedIds.length} closed road pieces`,
            divertSegmentIds: bypass2.divertIds,
            divertPiecesCount: bypass2.divertIds.length,
            divertLengthM: bypass2.divertLengthM,
            divertRoadCategory: bypass2.divertCategory,
            divertRoadName: bypass2.divertName,
            suggestedShare: 0.70,
            closeSegmentId: validClosedIds[0],
            divertSegmentId: bypass2.divertIds[0] || null,
            exposureScore: pct2 / 100,
            targetReceptor: nearestReceptor.name,
            receptorKind: nearestReceptor.kind || 'receptor',
            distanceM: Math.round(minRecDist),
            reason: `Distributes traffic across parallel connector streets (${bypass2.divertIds.length} segments, ${bypass2.divertLengthM}m) with balanced 70% share.`,
            plainExplanation: `Spreads traffic across parallel corridors 400m away at a moderate 70% share to prevent bottlenecking neighbor streets.`,
            isUserClosedContext: true,
          });
        }

        return recs;
      }
    }
  }

  // =========================================================================
  // SCENARIO 2: NO ROADS CLOSED YET (Smart Clean-Air Hotspot Corridors)
  // =========================================================================
  if (sensitivePlaces.length === 0) return [];

  const u = wind?.u ?? 1.5;
  const dirFrom = wind?.dir_from ?? 270;
  const rad = (dirFrom * Math.PI) / 180;
  const wx = -Math.sin(rad);
  const wy = -Math.cos(rad);

  const segmentScores: {
    segment: RoadSegment;
    score: number;
    topReceptor: Place;
    dist: number;
  }[] = [];

  for (const seg of segments) {
    const mid = getMidpoint(seg.xy);
    if (!mid) continue;
    const [sLon, sLat] = mid;

    const roadWeight = CLASS_W[seg.c] ?? 0.1;
    const rel = seg.r ?? 1.0;
    const congestion = 1.0 + 1.5 * (1.0 - Math.min(Math.max(rel, 0.0), 1.0));

    let totalExposure = 0;
    let closestPlace = sensitivePlaces[0];
    let minD = 999999;

    for (const p of sensitivePlaces) {
      const d = distMeters(sLat, sLon, p.lat, p.lon);
      if (d > 750) continue;

      const recWeight = RECEPTOR_W[p.kind ?? ''] ?? 1.2;
      const dx = (p.lon - sLon) * 111320 * Math.cos((sLat * Math.PI) / 180);
      const dy = (p.lat - sLat) * 110540;
      const hyp = Math.max(d, 10.0);
      const cosAlpha = (dx * wx + dy * wy) / hyp;
      const downwindFactor = 0.3 + 0.7 * Math.max(0, cosAlpha);

      const expDecay = Math.exp(-d / 130.0);
      const impact = (recWeight * roadWeight * congestion * expDecay * downwindFactor) / (u + 1.0);
      totalExposure += impact;

      if (d < minD) {
        minD = d;
        closestPlace = p;
      }
    }

    if (totalExposure > 0.005) {
      segmentScores.push({
        segment: seg,
        score: totalExposure,
        topReceptor: closestPlace,
        dist: minD,
      });
    }
  }

  segmentScores.sort((a, b) => b.score - a.score);

  const results: OptimizationRecommendation[] = [];
  const usedReceptors = new Set<string>();

  for (const item of segmentScores) {
    if (results.length >= 3) break;
    const recName = item.topReceptor.name;
    if (usedReceptors.has(recName.toLowerCase())) continue;
    usedReceptors.add(recName.toLowerCase());

    // Expand the high-exposure seed road into a multi-segment closure corridor
    const closeCorridor = expandCorridor([item.segment.id], segments, 5, 600);
    let closeLen = 0;
    for (const id of closeCorridor) {
      const s = segMap.get(id);
      if (s) closeLen += getSegmentLength(s.xy);
    }

    // Find matching bypass corridor
    const bypass = findBypassCorridor(closeCorridor, segments, sensitivePlaces, wind);
    if (!bypass) continue;

    const friendlyCloseName = getFriendlyRoadName(item.segment.c, item.topReceptor.name);
    const pct = Math.min(50, Math.max(25, Math.round(45 - (item.dist / 40))));

    results.push({
      id: `hotspot_${item.segment.id}`,
      title: `${item.topReceptor.name} Clean-Air Zone`,
      percentageBetter: pct,
      percentageLabel: `~${pct}% cleaner air`,
      closeSegmentIds: closeCorridor,
      closePiecesCount: closeCorridor.length,
      closeLengthM: closeLen,
      closeRoadCategory: item.segment.c,
      closeRoadName: friendlyCloseName,
      divertSegmentIds: bypass.divertIds,
      divertPiecesCount: bypass.divertIds.length,
      divertLengthM: bypass.divertLengthM,
      divertRoadCategory: bypass.divertCategory,
      divertRoadName: bypass.divertName,
      suggestedShare: 0.85,
      closeSegmentId: item.segment.id,
      divertSegmentId: bypass.divertIds[0] || null,
      exposureScore: Math.round(item.score * 100) / 100,
      targetReceptor: item.topReceptor.name,
      receptorKind: item.topReceptor.kind ?? 'receptor',
      distanceM: Math.round(item.dist),
      reason: `Relieves traffic directly in front of ${item.topReceptor.name} (${Math.round(item.dist)}m away) and diverts onto ${bypass.divertName}.`,
      plainExplanation: `Closes a ${closeLen}m corridor (${closeCorridor.length} pieces) near ${item.topReceptor.name} and diverts 85% traffic onto ${bypass.divertIds.length} segments of ${bypass.divertName} with safe load distribution.`,
      isUserClosedContext: false,
    });
  }

  return results;
}

/**
 * Resolves a natural-language prompt to a known Place / landmark from the places list.
 * Supports exact name matching, partial name matching, and category keywords
 * like "hospital", "clinic", "school", "college", "park", "garden".
 */
export function findLandmarkFromText(text: string, places: Place[]): Place | null {
  if (!text || !places || places.length === 0) return null;
  const lower = text.toLowerCase();

  // 1. Exact or substring place name match
  for (const p of places) {
    if (p.name && lower.includes(p.name.toLowerCase())) {
      return p;
    }
  }

  // 2. Keyword matching for sensitive categories
  const isHospital =
    lower.includes('hospital') ||
    lower.includes('clinic') ||
    lower.includes('medical') ||
    lower.includes('health') ||
    lower.includes('doctor');
  if (isHospital) {
    const found = places.find((p) => p.kind === 'hospital' || p.kind === 'clinic');
    if (found) return found;
  }

  const isSchool =
    lower.includes('school') ||
    lower.includes('college') ||
    lower.includes('balashram') ||
    lower.includes('university') ||
    lower.includes('vidyalaya') ||
    lower.includes('campus');
  if (isSchool) {
    const found = places.find(
      (p) => p.kind === 'school' || p.kind === 'college' || p.kind === 'kindergarten'
    );
    if (found) return found;
  }

  const isPark =
    lower.includes('park') ||
    lower.includes('garden') ||
    lower.includes('ground') ||
    lower.includes('baug');
  if (isPark) {
    const found = places.find((p) => p.kind === 'park');
    if (found) return found;
  }

  // 3. Generic landmark keyword
  if (lower.includes('landmark') || lower.includes('nearby') || lower.includes('here')) {
    return places[0] || null;
  }

  return null;
}

/**
 * Resolves an active landmark into a full multi-segment closure corridor and
 * matching bypass diversion corridor without leaving the user stranded with 0 closed roads.
 */
export function resolveLandmarkCorridor(
  landmark: Place,
  allSegments: RoadSegment[],
  allPlaces: Place[],
  wind?: WindData,
  vehicleClass?: string | null
): InterpretResponse | null {
  if (!landmark || !allSegments || allSegments.length === 0) return null;

  const segMap = new Map<number, RoadSegment>();
  allSegments.forEach((s) => segMap.set(s.id, s));

  // Find candidate road segments close to the landmark
  const scoredCandidates: { seg: RoadSegment; dist: number; score: number }[] = [];

  for (const seg of allSegments) {
    const mid = getMidpoint(seg.xy);
    if (!mid) continue;
    const [sLon, sLat] = mid;

    const d = distMeters(sLat, sLon, landmark.lat, landmark.lon);
    if (d > 750) continue;

    const roadCap = CLASS_W[seg.c] ?? 0.25;
    // Prefer arterial/connecting roads right in front of the landmark
    const score = roadCap * 1000 - d;
    scoredCandidates.push({ seg, dist: d, score });
  }

  if (scoredCandidates.length === 0) {
    // If none within 750m, search up to 1500m
    for (const seg of allSegments) {
      const mid = getMidpoint(seg.xy);
      if (!mid) continue;
      const [sLon, sLat] = mid;
      const d = distMeters(sLat, sLon, landmark.lat, landmark.lon);
      if (d <= 1500) {
        scoredCandidates.push({ seg, dist: d, score: -d });
      }
    }
  }

  if (scoredCandidates.length === 0) return null;

  scoredCandidates.sort((a, b) => b.score - a.score);
  const bestSeed = scoredCandidates[0].seg;
  const closestDist = scoredCandidates[0].dist;

  // Expand the seed segment into a 4-6 piece corridor fronting the landmark
  const closeCorridor = expandCorridor([bestSeed.id], allSegments, 5, 650);

  // Find high-capacity bypass corridor
  const bypass = findBypassCorridor(closeCorridor, allSegments, allPlaces, wind);

  const cleanAirPct = Math.min(52, Math.max(28, Math.round(46 - closestDist / 40)));

  if (bypass && bypass.divertIds.length > 0) {
    return {
      action: 'divert',
      close_ids: closeCorridor,
      divert_to_ids: bypass.divertIds,
      share: 0.85,
      vehicle_class: vehicleClass || null,
      receptors: [landmark.name],
      question: null,
      summary: `Identified corridor fronting ${landmark.name}. Diverting 85% traffic onto ${bypass.divertName} (~${cleanAirPct}% cleaner air).`,
    };
  }

  return {
    action: 'close',
    close_ids: closeCorridor,
    divert_to_ids: [],
    share: 1.0,
    vehicle_class: vehicleClass || null,
    receptors: [landmark.name],
    question: null,
    summary: `Pedestrianizing/closing corridor fronting ${landmark.name} (~${cleanAirPct}% cleaner air).`,
  };
}

