import type { BodyHand, BodyHandGestures, BodyKeypoint } from '../BodyRecognition.types.js';
import type { HandGestureOptions } from './HandDetection.options.js';

type ModelGesture = { categoryName: string; score: number };

function distance(a: BodyKeypoint, b: BodyKeypoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y, (a.z ?? 0) - (b.z ?? 0));
}

function straightness(points: BodyKeypoint[], mcp: number): number | undefined {
  const [a, b, c] = [points[mcp], points[mcp + 1], points[mcp + 3]];
  if (!a || !b || !c) return undefined;
  const ab = [b.x - a.x, b.y - a.y, (b.z ?? 0) - (a.z ?? 0)];
  const bc = [c.x - b.x, c.y - b.y, (c.z ?? 0) - (b.z ?? 0)];
  const length = Math.hypot(...ab) * Math.hypot(...bc);
  if (!length) return undefined;
  return (ab[0] * bc[0] + ab[1] * bc[1] + ab[2] * bc[2]) / length;
}

export function validateGestureOptions(options: HandGestureOptions): void {
  const pairs: [string, number, number, number, number][] = [
    ['pinch distances', options.pinchStartDistance, options.pinchEndDistance, 0, Infinity],
    ['point straightness', options.pointEndStraightness, options.pointStartStraightness, -1, 1],
    ['point curl', options.pointStartCurl, options.pointEndCurl, -1, 1],
    ['model confidence', options.modelEndConfidence, options.modelStartConfidence, 0, 1],
  ];
  for (const [name, low, high, min, max] of pairs) {
    if (!Number.isFinite(low) || !Number.isFinite(high) || low < min || high > max || low > high) {
      throw new RangeError(`Invalid hand gesture ${name} thresholds`);
    }
  }
}

export function recognizeHandGestures(
  hand: BodyHand,
  category: ModelGesture | undefined,
  options: HandGestureOptions,
  previous?: BodyHandGestures,
): BodyHandGestures {
  // World landmarks have consistent 3D units; pixel-space depth is not in pixel units.
  const points = hand.keypoints3D?.length >= 21
    ? hand.keypoints3D
    : hand.keypoints.map(({ x, y }) => ({ x, y }));
  const palm = points[0] && points[9] ? distance(points[0], points[9]) : 0;
  const pinchDistance = palm && points[4] && points[8] ? distance(points[4], points[8]) / palm : Infinity;
  const fingers = [5, 9, 13, 17].map((index) => straightness(points, index));
  const point = fingers.every((value) => value !== undefined) &&
    fingers[0] >= (previous?.point ? options.pointEndStraightness : options.pointStartStraightness) &&
    fingers.slice(1).every((value) => value <= (previous?.point ? options.pointEndCurl : options.pointStartCurl));
  const threshold = (active: boolean) => active ? options.modelEndConfidence : options.modelStartConfidence;
  const modelActive = (name: string, active: boolean) =>
    category?.categoryName === name && category.score >= threshold(active);

  return {
    pinch: pinchDistance <= (previous?.pinch ? options.pinchEndDistance : options.pinchStartDistance),
    point,
    openPalm: modelActive('Open_Palm', previous?.openPalm ?? false),
    grab: modelActive('Closed_Fist', previous?.grab ?? false),
    modelGesture: category ? { name: category.categoryName, score: category.score } : undefined,
  };
}

export function matchHands(hands: BodyHand[], previous: BodyHand[]): (BodyHand | undefined)[] {
  const candidates: { current: number; old: number; cost: number }[] = [];
  for (let current = 0; current < hands.length; current++) {
    const wrist = hands[current].keypoints[0];
    const palm = hands[current].keypoints[9];
    if (!wrist || !palm) continue;
    for (let old = 0; old < previous.length; old++) {
      const oldWrist = previous[old].keypoints[0];
      const oldPalm = previous[old].keypoints[9];
      if (!oldWrist || !oldPalm) continue;
      const scale = Math.max(
        Math.hypot(wrist.x - palm.x, wrist.y - palm.y),
        Math.hypot(oldWrist.x - oldPalm.x, oldWrist.y - oldPalm.y),
      );
      if (!scale) continue;
      const displacement = Math.hypot(wrist.x - oldWrist.x, wrist.y - oldWrist.y) / scale;
      if (displacement > 3) continue;
      const mismatch = hands[current].handedness && previous[old].handedness &&
        hands[current].handedness !== previous[old].handedness;
      candidates.push({ current, old, cost: displacement + (mismatch ? 1 : 0) });
    }
  }
  const matches: (BodyHand | undefined)[] = new Array(hands.length).fill(undefined);
  const used = new Set<number>();
  for (const candidate of candidates.sort((a, b) => a.cost - b.cost)) {
    if (matches[candidate.current] || used.has(candidate.old)) continue;
    matches[candidate.current] = previous[candidate.old];
    used.add(candidate.old);
  }
  return matches;
}
