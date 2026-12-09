import { definePanelPlugin } from "@abinest/plugin-sdk-panel";

import PlanPokerButton from "./PlanPokerButton.vue";

export default definePanelPlugin({
  setup(ctx) {
    ctx.slots.register("room.header.actions", PlanPokerButton);
  },
});
