import { colours, personColour, type PersonColourId } from "@calendy/core";
import { useColorScheme } from "react-native";

/** Font families loaded in the root layout. */
export const fonts = {
  regular: "Figtree_400Regular",
  medium: "Figtree_500Medium",
  semibold: "Figtree_600SemiBold",
  bold: "Figtree_700Bold",
  display: "BricolageGrotesque_700Bold",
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
