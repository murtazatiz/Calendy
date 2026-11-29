import { colours, personColour, type PersonColourId } from "@calendy/core";
import { useColorScheme } from "react-native";

/** Font families loaded in the root layout. */
export const fonts = {
  regular: "DMSans_400Regular",
  medium: "DMSans_500Medium",
  semibold: "DMSans_600SemiBold",
  bold: "DMSans_700Bold",
  display: "Newsreader_500Medium",
  displayItalic: "Newsreader_500Medium_Italic",
} as const;

/** The shared design colours (packages/core) for the phone's light or dark mode. */
export function useTheme() {
  const scheme = useColorScheme() === "dark" ? "dark" : "light";
  return {
    scheme,
    c: colours[scheme],
    person: (id: PersonColourId) => personColour(id, scheme),
  } as const;
}
