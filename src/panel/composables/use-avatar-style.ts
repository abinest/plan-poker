import { useThemeVars } from "naive-ui";

export type AvatarRole = "moderator" | "voter" | "observer";

/** Avatars say who a member is in the session: moderator, voter or observer. Theme colors only. */
export function useAvatarStyle() {
  const theme = useThemeVars();

  function avatarStyle(role: AvatarRole): Record<string, string> {
    const { infoColor, primaryColor, warningColor, cardColor, textColor1 } = theme.value;
    const hue = { moderator: infoColor, voter: primaryColor, observer: warningColor }[role];
    return {
      boxSizing: "border-box",
      border: `2px ${role === "observer" ? "dashed" : "solid"} ${hue}`,
      backgroundColor: `color-mix(in srgb, ${hue} 20%, ${cardColor})`,
      color: textColor1,
    };
  }

  return { avatarStyle };
}
