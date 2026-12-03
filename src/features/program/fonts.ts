import { Cinzel, Cormorant_Garamond, Noto_Sans_JP, Noto_Serif_JP } from "next/font/google";

// 書体は自前配信（CSP の font-src 'self' のまま）。和文は分割配信のため preload しない
const cinzel = Cinzel({ subsets: ["latin"], weight: ["400", "600", "700"], variable: "--ls-font-en", display: "swap" });
// 正式表記「LIFE STAGE Program」「Login」は小文字を含むため、小文字のある欧文セリフ体を使う
const display = Cormorant_Garamond({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--ls-font-display", display: "swap" });
const serif = Noto_Serif_JP({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--ls-font-serif", display: "swap", preload: false });
const sans = Noto_Sans_JP({ subsets: ["latin"], weight: ["400", "500", "700"], variable: "--ls-font-sans", display: "swap", preload: false });

/** .ls-root に付けるフォント変数 */
export const programFonts = `${cinzel.variable} ${display.variable} ${serif.variable} ${sans.variable}`;
