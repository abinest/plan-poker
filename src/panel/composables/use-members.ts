import { usePluginI18n } from "@abinest/plugin-sdk-panel";

import { type en } from "../i18n";
import { CURRENT_MEMBER_ID, demoMemberName } from "../store/demo-data";

/** Display names and initials of session members, with the current member as "You". */
export function useMembers() {
  const i18n = usePluginI18n<typeof en>();

  function name(userId: string): string {
    if (userId === CURRENT_MEMBER_ID) return i18n.t("members.you");
    return demoMemberName(userId) ?? i18n.t("members.unknown");
  }

  function initials(userId: string): string {
    return name(userId)
      .split(/\s+/)
      .filter((word) => word.length > 0)
      .slice(0, 2)
      .map((word) => word.charAt(0).toLocaleUpperCase(i18n.locale.value))
      .join("");
  }

  function isMe(userId: string): boolean {
    return userId === CURRENT_MEMBER_ID;
  }

  return { name, initials, isMe };
}
