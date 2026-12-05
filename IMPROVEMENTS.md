# @igrajs/body — Improvement List

Findings from a full architecture pass (2026-10-24). Verified against source. Tags: severity 🔴 high / 🟡 medium / 🟢 low · effort **S** <1h, **M** hours, **L** days.

## 🐛 Bugs

| # | Item | Location | Sev | Effort |
| --- | --- | --- | --- | --- |
| 1 | **Distance requires camera calibration** — `Observer.distance` now stays undefined unless `pov.calibration.focalLengthPx` is supplied; document a calibration recipe for sketches that need physical units | [src/BodyRecognition.ts](src/BodyRecognition.ts) | 🟡 | S |
| 2 | **Disabled pose module fallback** — observer queries now return an empty list and POV uses its center/cache fallback. Add focused regression coverage when tests are permitted | [src/BodyRecognition.ts](src/BodyRecognition.ts) | 🟢 | S |
| 3 | **`getModelConfig()` has no validation** — bad model/URL combinations produce TF errors deep in the stack instead of a clear message at config time | [src/poseDetection/PoseDetection.ts](src/poseDetection/PoseDetection.ts) | 🟡 | S |

## 🏛️ Architecture

| # | Item | Sev | Effort |
| --- | --- | --- | --- |
| 1 | **TF.js backend as global state** — `_global.tfInitialized` means one backend per process, shared across instances, no reset path. Move backend ownership into a small factory/manager so tests and multi-instance setups are possible | 🟡 | M |
| 2 | **Dead file removed** — the abandoned NestJS streaming gateway has been deleted from the package | 🟢 | S |
| 3 | **MediaPipe script cache has no eviction** — `loadedScripts` Map in [src/mediaPipe.ts](src/mediaPipe.ts) blocks reloads/test isolation. Add an unregister/reset for tests | 🟢 | S |
| 4 | **Divergent update contract vs. `@igrajs/audio`** — body sub-modules use core's `Renderer` (good); audio hand-rolls an interval (bad). Standardize on `Renderer` across plugins so "when does data refresh?" has one answer | 🟡 | M |
| 5 | **Observer distance math is single-factor** — eye-distance-only estimation fails for rotated faces / occlusions. At minimum document the limitation; consider keypoint-confidence weighting | 🟢 | M |

## 🔧 DX & Tooling

| # | Item | Sev | Effort |
| --- | --- | --- | --- |
| 1 | **Camera calibration is invisible** — focal length, `avgEyeDistanceCm`, and POV ranges belong in documented options with a calibration recipe in the README | 🟡 | S |
| 2 | **Commented-out model configs** in [src/poseDetection/PoseDetection.options.ts](src/poseDetection/PoseDetection.options.ts) — remove or annotate why they're kept | 🟢 | S |
| 3 | **No tests** — model-config construction and Observer derivation are pure-ish and testable with mocked poses | 🟡 | M |
| 4 | **Naming convention drift** — `BodyRecognition.plugin.ts` vs audio's `AudioPlugin.ts`; `PoseDetection`/`BodySegmentation` vs `AudioAnalyser`. Pick one plugin-file convention across packages | 🟢 | S |

## Priority shortlist

1. Document camera calibration and distance units.
2. Add focused coverage for the new Tasks adapters and disabled-module fallbacks when tests are permitted.
