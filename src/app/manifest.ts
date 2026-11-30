import type { MetadataRoute } from "next";

/** ホーム画面に追加したときの設定（開くとアプリ一覧＝アカウント画面から始まる） */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "LIFE STAGE",
    short_name: "LIFE STAGE",
    description: "LIFE STAGE の各アプリ（APP01・APP02・APP03 ほか）",
    start_url: "/account",
    scope: "/",
    display: "standalone",
    background_color: "#f7f8fb",
    theme_color: "#13294b",
    lang: "ja",
    icons: [
      { src: "/icon.png", sizes: "512x512", type: "image/png" },
      { src: "/apple-icon.png", sizes: "180x180", type: "image/png" },
    ],
  };
}
