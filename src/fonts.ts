import { Fraunces, Source_Serif_4, Inter } from "next/font/google";

/** Titulares: serif variable cálida */
export const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
});

/** Cuerpo de lectura: serif cómoda ~19-21px */
export const sourceSerif = Source_Serif_4({
  subsets: ["latin"],
  variable: "--font-source-serif",
  display: "swap",
});

/** Interfaz: botones, navegación, metadatos */
export const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});
