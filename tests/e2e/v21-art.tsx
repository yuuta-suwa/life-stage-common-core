// E2E 用：ビジョンボードのダミー画像（自作 SVG）を出力する（vite-node で実行）
import { renderToStaticMarkup } from "react-dom/server";
import { AppArt } from "../../src/features/program/app-art";
const kinds = ["sunrise", "tree", "road", "summit"] as const;
console.log(JSON.stringify(kinds.map((k) => renderToStaticMarkup(<AppArt kind={k} className="x" />))));
