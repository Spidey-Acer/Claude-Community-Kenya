/**
 * HeroUI (v2, MIT) theme in Claude Community Kenya brand tokens. Dark (Claude-style warm
 * charcoal) is the default; light is available through the theme toggle. No HeroUI default
 * blue survives: primary is clay, focus is clay, surfaces are paper or charcoal.
 */
import { heroui } from "@heroui/theme";

export default heroui({
  defaultTheme: "dark",
  layout: {
    radius: { small: "10px", medium: "14px", large: "24px" },
    borderWidth: { small: "1px", medium: "1.5px", large: "2px" },
    disabledOpacity: "0.5",
  },
  themes: {
    light: {
      colors: {
        background: "#f4eee3",
        foreground: "#23201b",
        divider: "#ddd3c2",
        focus: "#a84e2d",
        overlay: "#23201b",
        content1: { DEFAULT: "#fbf7f0", foreground: "#23201b" },
        content2: { DEFAULT: "#efe7d8", foreground: "#23201b" },
        content3: { DEFAULT: "#e4dac8", foreground: "#23201b" },
        content4: { DEFAULT: "#ddd3c2", foreground: "#23201b" },
        default: {
          50: "#fbf7f0", 100: "#f4eee3", 200: "#efe7d8", 300: "#e4dac8", 400: "#ddd3c2",
          500: "#958b7c", 600: "#756a5c", 700: "#5c5349", 800: "#3b352d", 900: "#23201b",
          DEFAULT: "#e4dac8", foreground: "#23201b",
        },
        primary: {
          50: "#fbf1ec", 100: "#f6dccf", 200: "#efbca5", 300: "#e6906f", 400: "#d97757",
          500: "#a84e2d", 600: "#8f4023", 700: "#73331c", 800: "#572615", 900: "#3b1a0e",
          DEFAULT: "#a84e2d", foreground: "#fbf7f0",
        },
        secondary: { DEFAULT: "#23201b", foreground: "#fbf7f0" },
        success: { DEFAULT: "#3f6b3a", foreground: "#fbf7f0" },
        warning: { DEFAULT: "#d97757", foreground: "#141413" },
        danger: { DEFAULT: "#a03024", foreground: "#fbf7f0" },
      },
    },
    dark: {
      colors: {
        background: "#262624",
        foreground: "#faf9f5",
        divider: "rgba(222,220,209,0.15)",
        focus: "#d97757",
        overlay: "#141413",
        content1: { DEFAULT: "#30302e", foreground: "#faf9f5" },
        content2: { DEFAULT: "#262624", foreground: "#faf9f5" },
        content3: { DEFAULT: "#1f1e1d", foreground: "#faf9f5" },
        content4: { DEFAULT: "#3d3d3a", foreground: "#faf9f5" },
        default: {
          50: "#1f1e1d", 100: "#262624", 200: "#30302e", 300: "#3d3d3a", 400: "#4a4a46",
          500: "#9c9a92", 600: "#a9a79e", 700: "#c2c0b6", 800: "#e3e1d8", 900: "#faf9f5",
          DEFAULT: "#3d3d3a", foreground: "#faf9f5",
        },
        primary: {
          50: "#3b1a0e", 100: "#572615", 200: "#73331c", 300: "#8f4023", 400: "#c96442",
          500: "#d97757", 600: "#e6906f", 700: "#efbca5", 800: "#f6dccf", 900: "#fbf1ec",
          DEFAULT: "#d97757", foreground: "#141413",
        },
        secondary: { DEFAULT: "#faf9f5", foreground: "#141413" },
        success: { DEFAULT: "#7fa776", foreground: "#141413" },
        warning: { DEFAULT: "#d97757", foreground: "#141413" },
        danger: { DEFAULT: "#e5877c", foreground: "#141413" },
      },
    },
  },
});
