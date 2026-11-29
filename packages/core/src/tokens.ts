// Design colours shared by the web app and the Android app, taken from the mockups
// (https://claude.ai/artifact/36URDjkGXJMh78TFDzWPVs). Status colours follow D-047.

export const colours = {
  light: {
    page: "#ECEEF3",
    screen: "#F7F8FB",
    surface: "#FFFFFF",
    ink: "#18202E",
    muted: "#5D6677",
    line: "#E1E4EB",
    lineStrong: "#B9C0CC",
    accent: "#2E5BD7",
    onAccent: "#FFFFFF",
    onPerson: "#FFFFFF",
    danger: "#C23030",
    statusRed: "#D33B3B",
    statusAmber: "#D88A0E",
    statusBlue: "#2F6BDE",
    statusNeutral: "#8A93A3",
    statusDone: "#A3A9B4",
  },
  dark: {
    page: "#0B0E14",
    screen: "#11151D",
    surface: "#1A1F2B",
    ink: "#E9ECF2",
    muted: "#9AA3B5",
    line: "#2A3142",
    lineStrong: "#4A5368",
    accent: "#7FA2FF",
    onAccent: "#0B0E14",
    onPerson: "#0B0E14",
    danger: "#FF7A7A",
    statusRed: "#FF6767",
    statusAmber: "#F2AE45",
    statusBlue: "#6F9DFF",
    statusNeutral: "#8E97A8",
    statusDone: "#626A7A",
  },
} as const;

export type ColourScheme = keyof typeof colours;
export type ColourToken = keyof (typeof colours)["light"];
