import { createAiPrReviewScene } from './aiPrReview.js';
import { createAnimePvTrailerScene } from './animePvTrailer.js';
import { createBentoMetricsScene } from './bentoMetrics.js';
import { createCodeToMotionScene } from './codeToMotion.js';
import { createDiagramsShowcaseScene } from './diagramsTake.js';
import { createFlagshipReelScene } from './flagshipReel.js';
import { createGpuParticlesShowcaseScene } from './gpuParticlesShowcase.js';
import { createIndieGameTrailerScene } from './indieGameTrailer.js';
import { createLaunchReelScene } from './launchReel.js';
import { createCommandCenterScene } from './saasCommandCenter.js';
import { createWebgpuCinemaScene } from './webgpuCinema.js';
import type { MotionScene } from '../types.js';

export {
  createFlagshipReelScene,
  createGpuParticlesShowcaseScene,
  createIndieGameTrailerScene,
  createAnimePvTrailerScene,
  createWebgpuCinemaScene,
  createCommandCenterScene,
  createAiPrReviewScene,
  createLaunchReelScene,
  createBentoMetricsScene,
  createCodeToMotionScene,
  createDiagramsShowcaseScene,
};

export function getBuiltInDemos(
  diagramsAssets?: Record<string, string>,
  trailerAssets?: Record<string, string>
): MotionScene[] {
  return [
    createFlagshipReelScene(trailerAssets),
    createGpuParticlesShowcaseScene(trailerAssets),
    createIndieGameTrailerScene(trailerAssets),
    createAnimePvTrailerScene(trailerAssets),
    createWebgpuCinemaScene(),
    createCommandCenterScene(),
    createAiPrReviewScene(),
    createLaunchReelScene(),
    createBentoMetricsScene(),
    createCodeToMotionScene(),
    createDiagramsShowcaseScene(diagramsAssets),
  ];
}
