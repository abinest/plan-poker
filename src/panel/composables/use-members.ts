import { usePluginContext, usePluginI18n } from "@abinest/plugin-sdk-panel";

import { type en } from "../i18n";
import { injectRoomStore } from "../store/room-store";

/** Display names, initials and photos of session members, with the current member as "You". */
export function useMembers() {
  const i18n = usePluginI18n<typeof en>();
  const store = injectRoomStore();
  const ctx = usePluginContext();

  function isMe(userId: string): boolean {
    return userId === store.me;
  }

  /** A member without a name is shown by email. */
  function name(userId: string): string {
    if (isMe(userId)) return i18n.t("members.you");
    const profile = store.profile(userId);
    return profile?.name ?? profile?.email ?? i18n.t("members.unknown");
  }

  function initials(userId: string): string {
    return name(userId)
      .split(/\s+/)
      .filter((word) => word.length > 0)
      .slice(0, 2)
      .map((word) => word.charAt(0).toLocaleUpperCase(i18n.locale.value))
      .join("");
  }

  /** The URL of the member's profile photo; null when they have none. */
  function photo(userId: string): string | null {
    const profile = store.profile(userId);
    if (!profile) return null;
    return ctx.avatarUrl({ id: userId, avatarUpdatedAt: profile.avatarUpdatedAt }, "thumb");
  }

  return { name, initials, photo, isMe };
}
