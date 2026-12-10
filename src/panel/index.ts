import { definePanelPlugin } from "@abinest/plugin-sdk-panel";
import { SpadeIcon } from "@lucide/vue";

import PokerRoom from "./components/PokerRoom.vue";
import { en, tr } from "./i18n";

export default definePanelPlugin({
  setup(ctx) {
    ctx.i18n.register({ en, tr });
    ctx.rooms.registerRenderer({
      type: "poker",
      label: "room.poker",
      icon: SpadeIcon,
      component: PokerRoom,
    });
  },
});
