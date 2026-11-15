import sourceSerif from "next/font/source-serif-4";
import inter from "next/font/google";
import fraunces from "next/font/google";

// Fraunces: variable serif, subset latino, display: swap
export const fraunces = fraunces({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  display: "swap",
});

// Source Serif 4: 19-21px body text
export const sourceSerif = sourceSerif({
  subsets: ["latin"],
  weight: ["400", "400italic", "700", "700italic"],
  display: "swap",
});

// Inter: interface font
export const inter = inter({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600"],
  display: "swap",
});