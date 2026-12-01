// E2E 用：APP00 の設問定義（ID と形式）を JSON で出力する（vite-node で実行）
import { QUESTS } from "../../src/features/app00/content";
console.log(JSON.stringify(QUESTS.map((q) => ({ no: q.no, en: q.en, questions: q.questions.map((x) => ({ id: x.id, type: x.type, optional: Boolean(x.optional) })) }))));
