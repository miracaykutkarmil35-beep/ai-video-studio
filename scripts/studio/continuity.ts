/**
 * Runs the continuity engine on a production's plan and writes the report.
 *
 *   npx tsx scripts/studio/continuity.ts <production-id>
 */
import { checkContinuity } from "../../src/studio/plan/continuity";
import {
  loadNarration,
  loadPlan,
  productionPaths,
  writeJson,
} from "./lib/production";

const id = process.argv[2];
if (!id) {
  throw new Error("Usage: continuity.ts <production-id>");
}
const report = checkContinuity(loadPlan(id), loadNarration(id));
writeJson(productionPaths(id).continuity, report);
for (const b of report.boundaries) {
  console.log(
    `${String(b.t).padStart(4)} s  camera ${b.cameraMoving ? "moving" : "still"} (${b.state.camera.turnSpeed}°/s)  sound: ${b.soundCrossing.join(", ") || "-"}  speech: ${b.speechCrossing ?? "-"}  overlays: ${b.overlaysCrossing.join(", ") || "-"}`,
  );
}
console.log(`maxima: ${JSON.stringify(report.maxima)}`);
report.warnings.forEach((w) => console.log(`warning: ${w}`));
report.errors.forEach((e) => console.log(`ERROR: ${e}`));
console.log(report.ok ? "Continuity: OK" : "Continuity: FAILED");
process.exit(report.ok ? 0 : 1);
