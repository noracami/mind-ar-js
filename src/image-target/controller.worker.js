import { Matcher } from './matching/matcher.js';
import { Estimator } from './estimation/estimator.js';

let projectionTransform = null;
let matchingDataList = null;
let debugMode = false;
let matcher = null;
let estimator = null;

onmessage = (msg) => {
  const { data } = msg;

  switch (data.type) {
    case "setup":
      projectionTransform = data.projectionTransform;
      matchingDataList = data.matchingDataList;
      debugMode = data.debugMode;
      matcher = new Matcher(data.inputWidth, data.inputHeight, debugMode);
      estimator = new Estimator(data.projectionTransform);
      break;

    case "match":
      const interestedTargetIndexes = data.targetIndexes;

      let matchedTargetIndex = -1;
      let matchedModelViewTransform = null;
      let matchedDebugExtra = null;
      let bestInlierCount = 0;

      for (let i = 0; i < interestedTargetIndexes.length; i++) {
        const matchingIndex = interestedTargetIndexes[i];

        const { keyframeIndex, screenCoords, worldCoords, debugExtra } = matcher.matchDetection(matchingDataList[matchingIndex], data.featurePoints);

        if (keyframeIndex !== -1) {
          if (screenCoords.length > bestInlierCount) {
            const modelViewTransform = estimator.estimate({ screenCoords, worldCoords });

            if (modelViewTransform) {
              bestInlierCount = screenCoords.length;
              matchedTargetIndex = matchingIndex;
              matchedModelViewTransform = modelViewTransform;
              matchedDebugExtra = debugExtra;
            }
          }
        }
      }

      postMessage({
        type: 'matchDone',
        targetIndex: matchedTargetIndex,
        modelViewTransform: matchedModelViewTransform,
        debugExtra: matchedDebugExtra
      });
      break;

    case 'trackUpdate':
      const { modelViewTransform, worldCoords, screenCoords } = data;
      const finalModelViewTransform = estimator.refineEstimate({ initialModelViewTransform: modelViewTransform, worldCoords, screenCoords });
      postMessage({
        type: 'trackUpdateDone',
        modelViewTransform: finalModelViewTransform,
      });
      break;

    case "dispose":
      close();
      break;

    default:
      throw new Error(`Invalid message type '${data.type}'`);
  }
};

