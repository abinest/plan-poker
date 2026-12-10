// Server entry: `abinest build` bundles this path. The server plugin lives in `src/server`.
import { createPlanPokerPrisma } from "./server/db.js";
import { createPlanPokerPlugin } from "./server/plugin.js";

export { createPlanPokerPrisma } from "./server/db.js";
export { createPlanPokerPlugin } from "./server/plugin.js";

export default createPlanPokerPlugin(createPlanPokerPrisma);
