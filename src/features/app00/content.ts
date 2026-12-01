/**
 * APP00 SELF DISCOVERY のカリキュラム定義（QUEST 共通エンジンの設問マスター）。
 * 原典：開発仕様書 v1.0（技術精査用）の設問「再構成案」と構想書 v1.0。
 * 仕様書 §01 のとおり、設問文・個別プロンプトは原文照合前の再構成案。STORY（教育文）は本実装用の草案。
 * 正式公開前に教育責任者が原文と照合し、CURRICULUM_VERSION を上げて固定する（docs/app00/APP00_QUEST_CONTENT.md）。
 */

export const CURRICULUM_VERSION = "1.0-draft";
export const APP00_CONSENT_VERSION = "2026-12";
export const A0 = "/apps/APP00";

export type SceneId = "dawn" | "awakening" | "roots" | "roman" | "legacy" | "summit" | "book";
export type SectionId = "awakening" | "roots" | "roman" | "legacy" | "discovery";

export const SECTIONS: { id: SectionId; no: string; en: string; ja: string; theme: string; scene: SceneId; quests: number[] }[] = [
  { id: "awakening", no: "SECTION 01", en: "AWAKENING", ja: "人生への関心", theme: "朝日が差し込む道", scene: "awakening", quests: [1, 2, 3] },
  { id: "roots", no: "SECTION 02", en: "ROOTS", ja: "自分の原点・価値観・可能性", theme: "深く根を張る大樹", scene: "roots", quests: [4, 5, 6, 7, 8, 9, 10, 11] },
  { id: "roman", no: "SECTION 03", en: "ROMAN", ja: "自分が心から望む人生", theme: "広大な海と未来の地平線", scene: "roman", quests: [12, 13] },
  { id: "legacy", no: "SECTION 04", en: "LEGACY", ja: "人や社会に届けたい価値", theme: "周囲へ広がる光", scene: "legacy", quests: [14] },
  { id: "discovery", no: "SECTION 05", en: "DISCOVERY", ja: "自己発見の統合", theme: "山頂から見渡す世界", scene: "summit", quests: [15] },
];

export type QType =
  | { kind: "text" }
  | { kind: "area" }
  | { kind: "lines"; count: number; min: number }
  | { kind: "scale"; min: number; max: number; withReason?: boolean; lo?: string; hi?: string }
  | { kind: "choice"; options: string[]; multi?: boolean; other?: boolean }
  | { kind: "yesno"; withReason?: boolean };

export type Question = {
  id: string;
  text: string;
  type: QType;
  /** 未入力でも先へ進める任意設問 */
  optional?: boolean;
  hint?: string;
  example?: string;
  /** MISSION 内の小見出し（Q02 の作品、Q07 の欲求など） */
  group?: string;
  /** 小見出しの最初に表示する案内（視聴案内など） */
  groupIntro?: string;
};

export type Quest = {
  no: number;
  section: SectionId;
  en: string;
  ja: string;
  /** HOOK：心に残る問い */
  hook: string;
  /** このQUESTで得られる発見 */
  gain: string;
  minutes: number;
  /** 理解度目標（L1〜L5） */
  level: string;
  /** STORY：物語のように読める教育文（1要素＝1画面） */
  story: { title: string; body: string }[];
  questions: Question[];
  /** MY TREASURE（成果物）の名前 */
  artifact: string;
  /** MY TREASURE の書き出しの問い */
  treasurePrompt: string;
  /** 個別 AI プロンプト（再構成案） */
  ai: string;
  /** 到達状態 */
  goal: string;
  /** 確定時に特別演出を出す STATEMENT */
  statement?: "roots" | "roman" | "legacy";
};

const s = (id: string, text: string, extra: Partial<Question> = {}): Question => ({ id, text, type: { kind: "area" }, ...extra });
const line = (id: string, text: string, count: number, min = count, extra: Partial<Question> = {}): Question =>
  ({ id, text, type: { kind: "lines", count, min }, ...extra });
const scale10 = (id: string, text: string): Question => ({ id, text, type: { kind: "scale", min: 0, max: 10, withReason: true, lo: "0 まったく", hi: "10 とても" } });

export const VALUE_CANDIDATES = [
  "家族", "誠実", "成長", "自由", "挑戦", "貢献", "安心", "信頼", "感謝", "健康",
  "楽しさ", "仲間", "創造", "責任", "学び", "豊かさ", "思いやり", "誇り", "やさしさ", "情熱",
];

export const NEEDS = [
  { key: "survival", ja: "生存", en: "SURVIVAL", desc: "健康・安全・お金の安心など、生きていくための土台。" },
  { key: "love", ja: "愛・所属", en: "LOVE & BELONGING", desc: "大切な人とのつながり、仲間として受け入れられる安心。" },
  { key: "power", ja: "力", en: "POWER", desc: "認められる、役に立つ、成し遂げるといった達成と価値の実感。" },
  { key: "freedom", ja: "自由", en: "FREEDOM", desc: "自分で選び、自分のペースで決められること。" },
  { key: "fun", ja: "楽しみ", en: "FUN", desc: "学ぶ喜び、夢中になる時間、笑いやわくわく。" },
] as const;

export const EMOTIONS = ["わくわく", "期待", "穏やか", "決意", "感謝", "不安", "迷い", "焦り"];

const CINEMA_GUIDE =
  "作品は各自で、正規の配信サービス・DVD・映画館などでご覧ください（アプリ内での配信はありません。視聴の費用はご自身の負担です）。視聴が難しい場合は、公式のあらすじを読むか、自分の人生で近い経験を思い出して答えてもかまいません。";

const conditions = ["お金", "時間", "信頼", "環境"].flatMap((c, i) => [
  s(`CN-D01-${i + 1}a`, `【${c}】作品の中で印象的だった場面は？`, { group: "4つの実現条件", groupIntro: i === 0 ? "4作品を通して見えた「人生を実現する4つの条件」（お金・時間・信頼・環境）を、一つずつ考えます。" : undefined }),
  s(`CN-D01-${i + 1}b`, `【${c}】人生の中でどんな役割を果たしている？`, { group: "4つの実現条件" }),
  s(`CN-D01-${i + 1}c`, `【${c}】その本質は何だと思う？`, { group: "4つの実現条件" }),
  s(`CN-D01-${i + 1}d`, `【${c}】10年後の自分にとって、なぜ必要？`, { group: "4つの実現条件" }),
  { id: `CN-D01-${i + 1}e`, text: `【${c}】今の自分で実現できている？（理由も）`, type: { kind: "yesno", withReason: true }, group: "4つの実現条件" } as Question,
]);

export const QUESTS: Quest[] = [
  {
    no: 1, section: "awakening", en: "CURRENT POSITION", ja: "人生の現在地",
    hook: "今のあなたの人生を、一言で表すとしたら？",
    gain: "仕事・経済・健康・人間関係・成長・時間の「今」を、自分の言葉で説明できるようになります。",
    minutes: 15, level: "L3", artifact: "INITIAL LIFE MAP",
    story: [
      { title: "地図は、現在地から始まる", body: "旅に出るとき、最初に確かめるのは目的地ではなく「今いる場所」です。現在地が分かると、これから進む道が見えてきます。" },
      { title: "6つの領域で見つめる", body: "仕事・経済・健康・人間関係・成長・時間。6つの領域に、今の満足度を 0〜10 でつけてみましょう。点数は良し悪しではなく、今の自分を知るための目盛りです。" },
      { title: "数字の奥にある理由", body: "大切なのは点数そのものより「なぜその点数なのか」。理由を言葉にすると、自分が何を大切にしているかが少しずつ見えてきます。" },
    ],
    questions: [
      { id: "Q01-01", text: "今の人生を一言で表すと？", type: { kind: "text" }, example: "挑戦の途中にいる人生" },
      scale10("Q01-02", "仕事の満足度と、その理由は？"),
      scale10("Q01-03", "経済（お金）の満足度と、その理由は？"),
      scale10("Q01-04", "健康の満足度と、その理由は？"),
      scale10("Q01-05", "人間関係の満足度と、その理由は？"),
      scale10("Q01-06", "成長の満足度と、その理由は？"),
      scale10("Q01-07", "時間の満足度と、その理由は？"),
      s("Q01-08", "今、大切にしたいことは？"),
    ],
    treasurePrompt: "6つの領域を見て、今の自分の現在地をどう感じましたか？",
    ai: "6領域の値と理由を整理し、本人が気になる領域を確認する。数値から人格や幸福を断定しない。",
    goal: "本人が現在地と理由を説明できる。",
  },
  {
    no: 2, section: "awakening", en: "LIFE REVIEW", ja: "映画からの発見（SELF DISCOVERY CINEMA）",
    hook: "物語の主人公に心が動いたとき、そこにはあなた自身の何が映っていたのでしょう？",
    gain: "4つの作品を通して、心が動いた理由を自分の経験と価値観に結びつけます。",
    minutes: 120, level: "L3〜L4", artifact: "MY LIFE REVIEW",
    story: [
      { title: "物語は、自分を映す鏡", body: "映画やドラマで心が動く場面には、自分が大切にしているものや、本当は望んでいることが映っています。" },
      { title: "4つの作品を旅する", body: "『六本木クラス』『最高の人生の見つけ方』『ペイ・フォワード』『海賊とよばれた男』。作品ごとに、見る前・見た後のワークがあります。1作品ずつ、自分のペースで進めてください。" },
      { title: "場面・感情・理由・自分の経験", body: "どの場面で、どんな気持ちになり、それはなぜか。そして自分の人生のどんな経験と重なるのか。この4つを区別して書くと、発見が深まります。" },
    ],
    questions: [
      { id: "CN-A01", text: "見る前に。今の自分の人生・生き方を一言で表すと？", type: { kind: "text" }, group: "視聴の前に", groupIntro: CINEMA_GUIDE },
      line("CN-A02", "心が一番動いたシーンは？（3つ以上）", 5, 3, { group: "六本木クラス", groupIntro: "『六本木クラス』を見たあとに答えます。" }),
      line("CN-A03", "主人公の価値観は？（5つ）", 5, 5, { group: "六本木クラス" }),
      line("CN-A04", "自分が望む仲間と、その理由は？（3組）", 3, 3, { group: "六本木クラス", example: "目標に本気な仲間 ― 一緒に高め合えるから" }),
      line("CN-A05", "今の自分に足りているものは？（3つ）", 3, 3, { group: "六本木クラス" }),
      line("CN-A06", "今の自分に足りないものは？（5つ）", 5, 5, { group: "六本木クラス" }),
      line("CN-B01", "心が動いた場面・言葉は？（3つ）", 3, 3, { group: "最高の人生の見つけ方", groupIntro: "『最高の人生の見つけ方』を見たあとに答えます。" }),
      line("CN-B02", "人生で後悔しそうなことは？（5つ）", 5, 5, { group: "最高の人生の見つけ方" }),
      line("CN-B03", "望まない未来は？（3つ）", 3, 3, { group: "最高の人生の見つけ方" }),
      line("CN-B04", "最高の未来は？（3つ）", 3, 3, { group: "最高の人生の見つけ方" }),
      line("CN-B05", "心が動いた場面は？（3つ）", 3, 3, { group: "ペイ・フォワード", groupIntro: "『ペイ・フォワード』を見たあとに答えます。" }),
      line("CN-B06", "他者のために生きる意味は？（5行）", 5, 5, { group: "ペイ・フォワード" }),
      line("CN-B07", "価値を届けたい3人と、その影響は？（3組）", 3, 3, { group: "ペイ・フォワード", example: "後輩 ― 挑戦する勇気を持てる" }),
      line("CN-B08", "10年後の恩送りは？（5つ）", 5, 5, { group: "ペイ・フォワード" }),
      line("CN-C01", "主人公の尊敬する特性は？（5つ）", 5, 5, { group: "海賊とよばれた男", groupIntro: "『海賊とよばれた男』を見たあとに答えます。" }),
      line("CN-C02", "人が主人公を慕う理由は？（5つ）", 5, 5, { group: "海賊とよばれた男" }),
      line("CN-C03", "10年後に築きたい信頼は？（5行）", 5, 5, { group: "海賊とよばれた男" }),
      line("CN-C04", "10年後の覚悟は？（5行）", 5, 5, { group: "海賊とよばれた男" }),
      line("CN-C05", "4作品の共通テーマは？（5つ）", 5, 5, { group: "4作品の統合", groupIntro: "4作品をふり返り、共通して見えたものを整理します。" }),
      line("CN-C06", "避けたい人生は？（5つ）", 5, 5, { group: "4作品の統合" }),
      line("CN-C07", "望む人生は？（5つ）", 5, 5, { group: "4作品の統合" }),
      line("CN-C08", "主人公たちの本質は？（5つ）", 5, 5, { group: "4作品の統合" }),
      line("CN-C09", "今の自分に不足するものは？（7つ）", 7, 7, { group: "4作品の統合" }),
      ...conditions,
      line("CN-D02", "今の自分へのメッセージ（10行）", 10, 10, { group: "最終ワーク", groupIntro: "最後に、未来の自分と今の自分をつなぎます。" }),
      s("CN-D03", "10年後の自分から聞きたい言葉は？", { group: "最終ワーク" }),
      s("CN-D04", "10年後の自分から聞きたくない言葉は？", { group: "最終ワーク" }),
      { id: "CN-D05", text: "未来を思い描いたときの気持ちは？（あてはまるものを選び、自由に書いてください）", type: { kind: "choice", options: EMOTIONS, multi: true, other: true }, group: "最終ワーク" },
      s("CN-D06", "未来逆算の LIFE DESIGN（APP01）へ引き継ぎたいことは？", { group: "最終ワーク", optional: true }),
    ],
    treasurePrompt: "4つの作品を通して、あなた自身について発見したことは？",
    ai: "場面、感情、理由、本人の経験を区別し、作品ごとの発見と横断テーマを提示する。作品の内容を捏造しない。",
    goal: "各作品と統合ワークを確認し、心が動いた理由を本人の経験と関連づける。",
  },
  {
    no: 3, section: "awakening", en: "LIFE FINITENESS", ja: "時間の有限性",
    hook: "もし時間が限られていると知ったら、あなたは何から始めますか？",
    gain: "限られた時間を、何のために、誰と使いたいのかが見えてきます。",
    minutes: 20, level: "L4", artifact: "MY TIME VALUES",
    story: [
      { title: "時間は、人生そのもの", body: "お金は増やせても、時間は誰にとっても1日24時間。時間の使い方は、そのまま生き方になります。" },
      { title: "「いつか」を見つける", body: "「いつかやりたい」と思いながら、先延ばしにしていることはありませんか？ 怖がる必要はありません。大切なものに気づくための問いです。" },
      { title: "今日からの選択", body: "減らしたい時間と、増やしたい時間。小さな選択を一つ変えるだけで、人生の景色は少しずつ変わっていきます。" },
    ],
    questions: [
      s("Q03-01", "今、大切にしている時間は？"),
      s("Q03-02", "先延ばしにしていることは？"),
      s("Q03-03", "やらずに後悔しそうなことは？"),
      s("Q03-04", "これから経験したいことは？"),
      s("Q03-05", "誰と時間を過ごしたい？"),
      s("Q03-06", "減らしたい時間の使い方は？"),
      s("Q03-07", "今日から選びたい時間の使い方は？"),
    ],
    treasurePrompt: "あなたは、これからの時間を何に使いたいですか？ その理由は？",
    ai: "時間の優先順位を整理する。寿命予測や恐怖による誘導は禁止。",
    goal: "本人が時間を何に使いたいか理由とともに説明する。",
  },
  {
    no: 4, section: "roots", en: "MY ROOTS", ja: "人生の原点",
    hook: "今のあなたをつくった、最初の物語はどこから始まりましたか？",
    gain: "幼少期から今までの経験と転機を年表にし、今の自分を形づくったものが分かります。",
    minutes: 30, level: "L3〜L4", artifact: "MY LIFE TIMELINE / MY LIFE STORY — ROOTS",
    story: [
      { title: "根が見えると、幹が分かる", body: "大きな樹は、見えない根に支えられています。今の自分の考え方や大切にしていることにも、必ず根があります。" },
      { title: "時期・出来事・感情・選択", body: "幼少期、学生時代、社会人になってから。それぞれの時期の出来事と、そのときの気持ち、自分で選んだことを思い出してみましょう。" },
      { title: "転機は、物語の章の変わり目", body: "人生には、前と後で何かが変わった「転機」があります。転機を見つけると、自分の物語の章立てが見えてきます。" },
    ],
    questions: [
      s("Q04-01", "幼少期の印象的な経験は？"),
      s("Q04-02", "学生時代の印象的な経験は？"),
      s("Q04-03", "社会人になってからの経験は？"),
      s("Q04-04", "現在の生活につながった出来事は？"),
      s("Q04-05", "影響を受けた人は？"),
      s("Q04-06", "そのときの感情は？"),
      s("Q04-07", "自分で選んだことは？"),
      s("Q04-08", "その選択の結果は？"),
      s("Q04-09", "今も大切にしていることは？"),
      s("Q04-10", "人生の転機は？"),
      s("Q04-11", "転機の前後で何が変わった？"),
      s("Q04-12", "その経験は、今にどう影響している？"),
      s("Q04-13", "今の自分を形成したものは？"),
    ],
    treasurePrompt: "あなたの原点を、過去から現在への短い物語として書くと？",
    ai: "時期、出来事、感情、選択、影響を整理。本人の申告と推測を分離し、年表と過去から現在の物語を作る。",
    goal: "本人が原点を説明し、年表と文章を確認する。",
  },
  {
    no: 5, section: "roots", en: "LIFE VICTORY LOG", ja: "人生の勝利の記録（VICTORY JOURNEY）",
    hook: "あなたは、これまでにどれだけのことを乗り越えてきたでしょう？",
    gain: "達成・挑戦・克服・貢献・継続・成長の経験を記録し、経験を根拠に自分の強みが分かります。",
    minutes: 40, level: "L4", artifact: "LIFE VICTORY ARCHIVE / VICTORY PROFILE",
    story: [
      { title: "勝利は、大きな成功だけではない", body: "続けてきたこと、困難から立ち直ったこと、誰かの役に立ったこと。小さな一歩も、あなたの人生の大切な勝利です。" },
      { title: "6つの記録", body: "達成・挑戦・困難の克服・貢献・継続・成長。思い出した経験を、時期と一緒に一つずつ記録していきます。経験に優劣や順位はありません。" },
      { title: "経験が、自信の根拠になる", body: "「自分には何もない」と感じるときこそ、過去の経験が力になります。記録した経験は、光の階段や道として、あなただけの作品になります。" },
    ],
    questions: [
      s("Q05-08", "記録した経験の中で、どんな選択や行動をしましたか？（共通して見えたことを書きます）"),
      s("Q05-09", "どんな結果や学びがありましたか？"),
      s("Q05-10", "これから生かせる力は？"),
    ],
    treasurePrompt: "経験を根拠にすると、あなたの強みは何ですか？",
    ai: "6分類で記録し、具体的行動を根拠に強みの仮説を提示。本人確認後に作品を生成する。",
    goal: "本人が強みと根拠を説明する。",
  },
  {
    no: 6, section: "roots", en: "GRATITUDE", ja: "受け取った支援",
    hook: "あなたの人生を、そっと支えてくれていたのは誰でしょう？",
    gain: "人・環境・機会から受け取ってきたものに気づき、自分の人生のつながりが見えてきます。",
    minutes: 20, level: "L4", artifact: "GRATITUDE MAP",
    story: [
      { title: "一人で歩いてきた道はない", body: "家族、先生、友人、仲間、そして環境や機会。振り返ると、たくさんのものに支えられてここまで来ています。" },
      { title: "感謝は、強制されるものではない", body: "感謝しなければ、と思う必要はありません。ただ「受け取っていたもの」に気づくこと。それだけで、人生の見え方は変わります。" },
      { title: "これから大切にしたい関係", body: "受け取ったものに気づくと、これから大切にしたい人や関係も見えてきます。" },
    ],
    questions: [
      s("Q06-01", "支えてくれた人は？"),
      s("Q06-02", "どんな支援を受けた？"),
      s("Q06-03", "どんな機会を得た？"),
      s("Q06-04", "環境から受けたものは？"),
      s("Q06-05", "そのとき、どう感じた？"),
      s("Q06-06", "今振り返ると、どんな意味がある？"),
      s("Q06-07", "自分の人生にどう影響した？"),
      s("Q06-08", "これから大切にしたい関係は？"),
    ],
    treasurePrompt: "あなたが受け取ってきたものを、自分の言葉で表すと？",
    ai: "人・環境・機会と受け取った価値を関連づける。感謝や和解を強制しない。",
    goal: "本人が受けた支援を自分の言葉で説明する。",
  },
  {
    no: 7, section: "roots", en: "BASIC NEEDS", ja: "幸福の条件",
    hook: "あなたが「満たされている」と感じるのは、どんなときですか？",
    gain: "生存・愛と所属・力・自由・楽しみの5つの欲求から、自分の幸福の条件が分かります。",
    minutes: 30, level: "L3〜L4", artifact: "BASIC NEEDS PROFILE",
    story: [
      { title: "5つの基本的な欲求", body: "人には、生存・愛と所属・力・自由・楽しみという5つの基本的な欲求があると言われます。どれが強いかは、人によって違います。" },
      { title: "強さと、満たされ具合は別のもの", body: "大切さ（強さ）と、今どれだけ満たされているか（充足）を分けて考えます。診断ではなく、自分を知るための問いです。" },
      { title: "自分で選べること", body: "満たされる条件が分かると、自分で選べる行動も見えてきます。" },
    ],
    questions: NEEDS.flatMap((n) => [
      s(`Q07-${n.key}-1`, `【${n.ja}】この欲求を感じる経験は？`, { group: `${n.ja}（${n.en}）`, groupIntro: n.desc }),
      { id: `Q07-${n.key}-2`, text: `【${n.ja}】あなたにとって、どの程度大切？`, type: { kind: "scale", min: 1, max: 5, lo: "1 あまり", hi: "5 とても" }, group: `${n.ja}（${n.en}）` } as Question,
      { id: `Q07-${n.key}-3`, text: `【${n.ja}】今、どの程度満たされている？`, type: { kind: "scale", min: 1, max: 5, lo: "1 あまり", hi: "5 とても" }, group: `${n.ja}（${n.en}）` } as Question,
      s(`Q07-${n.key}-4`, `【${n.ja}】満たされる条件は？`, { group: `${n.ja}（${n.en}）` }),
      s(`Q07-${n.key}-5`, `【${n.ja}】満たされないと感じる状況は？`, { group: `${n.ja}（${n.en}）` }),
      s(`Q07-${n.key}-6`, `【${n.ja}】自分で選択できる行動は？`, { group: `${n.ja}（${n.en}）` }),
    ]),
    treasurePrompt: "あなたが幸福を感じる条件を、自分の言葉で表すと？",
    ai: "生存・愛所属・力・自由・楽しみの各欲求で同じ6問を実施。強さと充足を別軸にし、診断や優劣をつけない。",
    goal: "本人が幸福を感じる条件を説明する。",
  },
  {
    no: 8, section: "roots", en: "MY VALUES", ja: "価値観",
    hook: "迷ったとき、あなたが最後に選ぶ基準は何ですか？",
    gain: "経験と選択を根拠に、自分が大切にする価値観を最大5つに整理します。",
    minutes: 25, level: "L4", artifact: "VALUE MAP",
    story: [
      { title: "価値観は、選択の中にある", body: "価値観は頭で考えるより、実際に迷って選んだ経験の中に表れます。" },
      { title: "譲れないもの", body: "尊敬する人の特徴、心が動いた経験、譲れないこと。これまでの QUEST の発見も手がかりになります。" },
      { title: "5つに絞る意味", body: "大切なものを5つに絞ると、これからの判断の軸になります。候補にない言葉は、自由に書き足してください。" },
    ],
    questions: [
      s("Q08-01", "心が動いた経験は？"),
      s("Q08-02", "大切にしてきたことは？"),
      s("Q08-03", "譲れないことは？"),
      s("Q08-04", "尊敬する人の特徴は？"),
      s("Q08-05", "選択に迷った経験は？"),
      s("Q08-06", "そのとき何を優先した？"),
      s("Q08-07", "その理由は？"),
      { id: "Q08-08", text: "価値観の候補を選ぶと？（いくつでも）", type: { kind: "choice", options: VALUE_CANDIDATES, multi: true, other: true } },
      line("Q08-09", "最大5つに整理すると？", 5, 1),
      s("Q08-10", "これからの判断にどう使いたい？"),
    ],
    treasurePrompt: "あなたの価値観と、それが大切な理由は？",
    ai: "映画・経験・欲求から候補を示し、根拠を添える。自由記述、否認、修正を許可。",
    goal: "本人が価値観と理由、判断への活用を説明する。",
  },
  {
    no: 9, section: "roots", en: "SELF RELATIONSHIP MAP", ja: "思考と行動の関係",
    hook: "同じ出来事でも、受け止め方で行動が変わるとしたら？",
    gain: "出来事→受け止め方→感情・身体→行動→結果のつながりを、具体例で図にします。",
    minutes: 25, level: "L4", artifact: "SELF RELATIONSHIP MAP",
    story: [
      { title: "出来事と反応のあいだ", body: "出来事そのものより、それをどう受け止めたかが、感情や行動を左右します。" },
      { title: "一つの具体例で考える", body: "印象的な出来事を一つ選び、何が起きて、どう考え、どんな気持ちや体の反応があり、どう行動したかをたどります。" },
      { title: "変えられること・変えられないこと", body: "外の条件は変えられなくても、受け止め方と次の行動は選べます。自分を責めるためではなく、次の選択を増やすための地図です。" },
    ],
    questions: [
      s("Q09-01", "印象的な出来事は？"),
      s("Q09-02", "何が起きた？"),
      s("Q09-03", "どう受け止めた？"),
      s("Q09-04", "どんな考えが浮かんだ？"),
      s("Q09-05", "どんな感情があった？"),
      s("Q09-06", "体の反応は？"),
      s("Q09-07", "どんな行動を選んだ？"),
      s("Q09-08", "結果は？"),
      s("Q09-09", "変えられることは？"),
      s("Q09-10", "変えられない条件は？"),
      s("Q09-11", "別の選択肢は？"),
      s("Q09-12", "次はどう行動したい？"),
    ],
    treasurePrompt: "この出来事から見えた、あなたの思考と行動の関係は？",
    ai: "出来事→解釈→感情・身体→行動→結果→次の選択を図解。外部要因を本人の責任にしない。",
    goal: "本人が具体例で関係と次の選択を説明する。",
  },
  {
    no: 10, section: "roots", en: "CHARACTER QUALITY", ja: "ありたい人間像",
    hook: "あなたは、どんな人として覚えていてほしいですか？",
    gain: "尊敬する在り方と具体的な行動を結びつけ、育てたい人間性が分かります。",
    minutes: 20, level: "L4", artifact: "CHARACTER PROFILE",
    story: [
      { title: "尊敬は、未来の自分の姿", body: "尊敬する人に惹かれるのは、そこに自分が育てたい姿があるからかもしれません。" },
      { title: "在り方は、行動に表れる", body: "優しさや誠実さは、具体的な行動として表れます。理想の在り方を、日々の行動に結びつけてみましょう。" },
      { title: "採点しない", body: "できている・できていないを採点するのではなく、今できている行動と、これから育てたい行動を見つけます。" },
    ],
    questions: [
      s("Q10-01", "尊敬する人は？"),
      s("Q10-02", "どんな在り方を尊敬する？"),
      s("Q10-03", "その人の具体的な行動は？"),
      s("Q10-04", "自分がありたい姿は？"),
      s("Q10-05", "今できている行動は？"),
      s("Q10-06", "育てたい行動は？"),
      s("Q10-07", "難しい場面では、どうありたい？"),
      s("Q10-08", "今日から選ぶ行動は？"),
    ],
    treasurePrompt: "育てたい在り方と、それを表す行動は？",
    ai: "理想の在り方と行動を対応させる。人格採点は禁止。",
    goal: "育てたい在り方と具体的行動を説明する。",
  },
  {
    no: 11, section: "roots", en: "DREAM KILLER LAB", ja: "可能性の研究所",
    hook: "「どうせ無理」という声は、本当にあなたの声ですか？",
    gain: "不安・思い込み・現実の障壁を区別し、選べる小さな一歩が見えてきます。最後に ROOTS STATEMENT をまとめます。",
    minutes: 30, level: "L4", artifact: "POSSIBILITY MAP / ROOTS STATEMENT", statement: "roots",
    story: [
      { title: "夢を止めるもの", body: "挑戦をためらう理由の中には、事実と、まだ確かめていない予測が混ざっています。" },
      { title: "事実・予測・制約を分ける", body: "実際に起きたこと、将来の予測、現実の制約。分けて見ると、本当に越えるべき壁と、思い込みが区別できます。周りの助言を敵にする必要はありません。" },
      { title: "小さく試す", body: "過去の経験から使える力と、相談できる人。小さく試せることから始めれば、可能性は広がります。" },
    ],
    questions: [
      s("Q11-01", "挑戦をためらうことは？"),
      s("Q11-02", "どんな不安がある？"),
      s("Q11-03", "実際に起きた事実は？"),
      s("Q11-04", "将来の予測は？"),
      s("Q11-05", "現実の制約は？"),
      s("Q11-06", "根拠がまだ確かめられていない考えは？"),
      s("Q11-07", "過去の経験から使える力は？"),
      s("Q11-08", "相談できる人は？"),
      s("Q11-09", "小さく試せることは？"),
      s("Q11-10", "次に選びたい行動は？"),
    ],
    treasurePrompt: "ROOTS STATEMENT：あなたの原点・強み・価値観・受けた支援・可能性を一つの文章にすると？",
    ai: "事実・解釈・未確認・現実的制約・選択肢を分離。助言者を敵扱いしない。ROOTS STATEMENT では原点・強み・価値観・支援・可能性を統合する。",
    goal: "本人が障壁と選択肢を説明し ROOTS を確認する。",
  },
  {
    no: 12, section: "roman", en: "MY ROMAN", ja: "望む人生",
    hook: "何の制約もなかったら、あなたはどんな人生を生きたいですか？",
    gain: "心が動く暮らし・経験・場所・人間関係から、本当に望む人生と理由が見えてきます。",
    minutes: 30, level: "L4", artifact: "ROMAN COLLECTION",
    story: [
      { title: "ROMAN ― 心が震える願い", body: "ROMAN とは、理屈を超えて心が動く願いのこと。これまでの発見を土台に、望む人生を描きます。" },
      { title: "願望には理由がある", body: "行きたい場所、経験したいこと、大切にしたい人。それぞれの願いの奥にある理由を探すと、本当に大切なものが見えます。" },
      { title: "言葉で描く", body: "画像や言葉で表してみましょう。正式なビジョンボードは APP01 でつくります。" },
    ],
    questions: [
      s("Q12-01", "心が動く暮らしは？"),
      s("Q12-02", "経験したいことは？"),
      s("Q12-03", "行きたい場所は？"),
      s("Q12-04", "大切にしたい人間関係は？"),
      s("Q12-05", "どんな仕事や活動をしたい？"),
      s("Q12-06", "どんな時間を過ごしたい？"),
      s("Q12-07", "どんな安心を得たい？"),
      s("Q12-08", "どんな自由を得たい？"),
      s("Q12-09", "どんな楽しみがほしい？"),
      s("Q12-10", "その願望の理由は？"),
      s("Q12-11", "望む人生を、情景や言葉で表すと？", { hint: "目に浮かぶ風景・音・誰といるか、などを書いてみましょう。" }),
      s("Q12-12", "特に大切な願望は？"),
      s("Q12-13", "自分の言葉で、望む人生を表すと？"),
    ],
    treasurePrompt: "ROMAN COLLECTION：あなたが心から望む人生と、その理由は？",
    ai: "本人の経験・欲求・価値観を参照して願望の意味を整理。画像選択は任意、正式 VISION BOARD は APP01。",
    goal: "望む人生と理由を説明する。",
  },
  {
    no: 13, section: "roman", en: "LIFE CONDITIONS", ja: "実現の条件",
    hook: "望む人生を実現するために、本当に必要なものは何でしょう？",
    gain: "お金・時間・信頼・環境の4つの条件を、望む人生に照らして整理し、ROMAN STATEMENT をまとめます。",
    minutes: 20, level: "L4", artifact: "LIFE CONDITIONS / ROMAN STATEMENT", statement: "roman",
    story: [
      { title: "4つの条件、ふたたび", body: "映画ワークで考えたお金・時間・信頼・環境。今度は、自分が望む人生に照らして考えます。" },
      { title: "何のために必要か", body: "お金も時間も、それ自体が目的ではありません。「何のために」必要かを言葉にすると、本当に大切なものが見えます。" },
      { title: "具体的な計画は APP01 で", body: "必要な金額や家計の計画は、APP01 で具体的にします。ここでは条件の意味を整理します。" },
    ],
    questions: [
      s("Q13-01", "お金は、何のために必要？"),
      s("Q13-02", "時間は、何のために必要？"),
      s("Q13-03", "信頼は、何のために必要？"),
      s("Q13-04", "環境は、何のために必要？"),
      s("Q13-05", "今ある条件は？"),
      s("Q13-06", "不足している条件は？"),
      s("Q13-07", "優先して考えたい条件は？"),
      s("Q13-08", "望む人生を、自分の言葉でまとめると？"),
    ],
    treasurePrompt: "ROMAN STATEMENT：あなたが望む人生と、その実現に必要な条件を一つの文章にすると？",
    ai: "映画ワークの4条件を再利用し、現在と望む状態を整理。具体的家計・能力計画は APP01 へ。",
    goal: "本人が4条件の意味を説明し ROMAN STATEMENT を確認する。",
  },
  {
    no: 14, section: "legacy", en: "MY LEGACY", ja: "届けたい価値",
    hook: "あなたの人生は、誰の未来を明るくできるでしょう？",
    gain: "大切な人・社会・未来に届けたい価値と、今できる小さな行動が見えてきます。LEGACY STATEMENT をまとめます。",
    minutes: 25, level: "L4", artifact: "LEGACY IMPACT MAP / LEGACY STATEMENT", statement: "legacy",
    story: [
      { title: "LEGACY ― 人に残るもの", body: "LEGACY は大きな偉業だけではありません。誰かの心に残る言葉や、そっと差し出した手も、あなたが届ける価値です。" },
      { title: "受け取ったものを、次へ", body: "これまで受け取ってきた支援を、誰に、どんな形で生かしたいでしょう。小さな貢献も大切な LEGACY です。" },
      { title: "今できる一歩", body: "大きな使命を背負う必要はありません。今日できる小さな行動から始めましょう。" },
    ],
    questions: [
      s("Q14-01", "大切な人は？"),
      s("Q14-02", "誰に、どんな価値を届けたい？"),
      s("Q14-03", "どんな経験を共有したい？"),
      s("Q14-04", "どんな支援ができる？"),
      s("Q14-05", "自分が受けた支援を、どう生かしたい？"),
      s("Q14-06", "どんな関係を築きたい？"),
      s("Q14-07", "どんな影響を残したい？"),
      s("Q14-08", "なぜ、それが大切なのか？"),
      s("Q14-09", "今できる小さな行動は？"),
      s("Q14-10", "自分の言葉で表すと？"),
    ],
    treasurePrompt: "LEGACY STATEMENT：あなたが誰に、どんな価値を届けたいかを一つの文章にすると？",
    ai: "貢献の対象・価値・理由・行動を整理。大きな使命や恩返しを強制しない。",
    goal: "本人が届けたい価値を説明し LEGACY を確認する。",
  },
  {
    no: 15, section: "discovery", en: "SELF DISCOVERY", ja: "自己発見の統合",
    hook: "旅の終わりに見えた、あなた自身の姿は？",
    gain: "ROOTS・ROMAN・LEGACY の3つの発見を統合し、自分の言葉で説明できるようになります。",
    minutes: 30, level: "L4", artifact: "MY SELF DISCOVERY",
    story: [
      { title: "山頂から、旅をふり返る", body: "ここまでの QUEST で見つけた発見を、一つの景色として見渡します。これまでの答えは、各設問の下に参考として表示されます。" },
      { title: "7つのテーマ", body: "原点（ROOTS）、強み（STRENGTH）、価値観（VALUES）、望む人生（ROMAN）、届けたい価値（LEGACY）、新しい発見（DISCOVERY）、次の選択（NEXT）。" },
      { title: "まだ分からないことも、発見", body: "すべてに答えが出ていなくても大丈夫。「まだ分からない」と気づくことも、大切な自己発見です。" },
    ],
    questions: [
      s("Q15-01", "自分の原点は？"),
      s("Q15-02", "自分の強みと、その根拠は？"),
      s("Q15-03", "大切な価値観は？"),
      s("Q15-04", "望む人生は？"),
      s("Q15-05", "届けたい価値は？"),
      s("Q15-06", "新しく気づいたことは？"),
      s("Q15-07", "次に選びたいことは？"),
      s("Q15-08", "旅の間に実践した行動は？"),
      s("Q15-09", "その学びは？"),
      s("Q15-10", "発見の中で修正したいことは？", { optional: true }),
      s("Q15-11", "まだ分からないことは？", { optional: true }),
      s("Q15-12", "次に学びたいことは？"),
    ],
    treasurePrompt: "MY SELF DISCOVERY：旅を終えた今、あなたは自分をどんな人だと説明しますか？",
    ai: "確定済みの発見を7テーマに整理し、重複質問を省く。本人の説明を確認し、未確認を明示。",
    goal: "READY 12項目を根拠付きで確認。APP01 参加は別の選択。",
  },
];

export const questByNo = (no: number) => QUESTS.find((q) => q.no === no);
export const sectionOf = (no: number) => SECTIONS.find((x) => x.quests.includes(no))!;

/* ---------- VICTORY JOURNEY ---------- */
export const VICTORY_CATEGORIES = [
  { value: "achievement", ja: "達成", en: "ACHIEVEMENT" },
  { value: "challenge", ja: "挑戦", en: "CHALLENGE" },
  { value: "overcome", ja: "困難の克服", en: "OVERCOME" },
  { value: "contribution", ja: "貢献", en: "CONTRIBUTION" },
  { value: "continuation", ja: "継続", en: "CONTINUATION" },
  { value: "growth", ja: "成長", en: "GROWTH" },
] as const;
export const PERIODS = [
  { value: "childhood", ja: "幼少期" },
  { value: "student", ja: "学生時代" },
  { value: "adult", ja: "社会人" },
  { value: "present", ja: "現在" },
] as const;
export const TEMPLATES = [
  { value: "stairway", en: "THE STAIRWAY", ja: "人生の階段" },
  { value: "journey", en: "THE JOURNEY", ja: "人生の道" },
  { value: "roots", en: "THE ROOTS", ja: "成長の樹" },
  { value: "ascent", en: "THE ASCENT", ja: "人生の山" },
] as const;
export const JOURNEY_REFLECTION = [
  { key: "feel", en: "MY REFLECTION", text: "自分の人生をこうして見て、どんなことを感じましたか？" },
  { key: "message", en: "MESSAGE TO MYSELF", text: "これまでの自分に、どんな言葉をかけてあげたいですか？" },
  { key: "possibility", en: "MY POSSIBILITY", text: "これまでの経験を踏まえて、これからの自分にどんな可能性を感じますか？" },
] as const;

/* ---------- DAILY VICTORY・3 SCORE ---------- */
export const DAILY_QUESTIONS = [
  { key: "choice", label: "行動", text: "今日、自分で選択して実践したことは？" },
  { key: "done", label: "達成", text: "今日、できたこと・達成したことは？" },
  { key: "learning", label: "学び", text: "今日、どんな学びや気づきがあった？" },
  { key: "growth", label: "成長", text: "今日の自分にどんな成長を感じる？" },
  { key: "promise", label: "次の約束", text: "明日、自分とどんな約束をする？" },
] as const;

export const SCORE_AXES = [
  { key: "understanding", en: "SELF UNDERSTANDING", ja: "自己理解", items: [
    "自分の価値観を説明できる", "経験が自分に与えた影響を説明できる", "自分の感情や欲求の背景を理解している",
    "自分の強みと成長課題を説明できる", "望む人生を自分の言葉で説明できる"] },
  { key: "trust", en: "SELF TRUST", ja: "自己信頼", items: [
    "過去の経験から自分の強みを認識できる", "困難から学べると思う", "小さな達成に価値を感じる",
    "自分との約束を守れると思う", "失敗しても可能性を否定せず改善できる"] },
  { key: "leadership", en: "SELF LEADERSHIP", ja: "主体性", items: [
    "変えられる範囲を区別できる", "価値観で判断できる", "目的に沿う行動を選べる",
    "学びや支援を求められる", "振り返って改善できる"] },
] as const;
export const SCORE_TIMINGS = [
  { value: "start", ja: "APP00 開始時" },
  { value: "end", ja: "APP00 終了時" },
  { value: "app01_end", ja: "APP01 終了時" },
] as const;

/** 各軸 (合計 − 5) ÷ 20 × 100。15項目がそろわない場合は未測定（null）。 */
export function axisScores(answers: unknown): Record<string, number | null> {
  const a = Array.isArray(answers) ? answers.map(Number) : [];
  const ok = a.length === 15 && a.every((n) => Number.isInteger(n) && n >= 1 && n <= 5);
  return Object.fromEntries(SCORE_AXES.map((ax, i) => {
    if (!ok) return [ax.key, null];
    const sum = a.slice(i * 5, i * 5 + 5).reduce((x, y) => x + y, 0);
    return [ax.key, Math.round(((sum - 5) / 20) * 100)];
  }));
}

/* ---------- 30 DAYS PRACTICE ---------- */
export const PRACTICE_PHASES = [
  { from: 1, to: 7, ja: "経験と行動" },
  { from: 8, to: 14, ja: "価値観と選択" },
  { from: 15, to: 21, ja: "望む人生への行動" },
  { from: 22, to: 30, ja: "約束と改善" },
] as const;
export const practicePhase = (day: number) => PRACTICE_PHASES.find((p) => day >= p.from && day <= p.to)!;

/* ---------- MY SELF DISCOVERY BOOK（正式20章）---------- */
export type ChapterSource = { quests?: number[]; journey?: boolean; growth?: boolean; final?: boolean };
export const BOOK_CHAPTERS: { no: number; en: string; ja: string; src: ChapterSource }[] = [
  { no: 1, en: "INITIAL LIFE MAP", ja: "人生の現在地", src: { quests: [1] } },
  { no: 2, en: "MY LIFE REVIEW", ja: "映画からの発見", src: { quests: [2] } },
  { no: 3, en: "MY TIME VALUES", ja: "時間の価値", src: { quests: [3] } },
  { no: 4, en: "MY LIFE TIMELINE", ja: "人生年表", src: { quests: [4] } },
  { no: 5, en: "LIFE VICTORY ARCHIVE", ja: "勝利の記録", src: { quests: [5], journey: true } },
  { no: 6, en: "VICTORY PROFILE", ja: "強みのプロフィール", src: { quests: [5], journey: true } },
  { no: 7, en: "GRATITUDE MAP", ja: "受け取った支援", src: { quests: [6] } },
  { no: 8, en: "BASIC NEEDS PROFILE", ja: "幸福の条件", src: { quests: [7] } },
  { no: 9, en: "VALUE MAP", ja: "価値観", src: { quests: [8] } },
  { no: 10, en: "SELF RELATIONSHIP MAP", ja: "思考と行動の関係", src: { quests: [9] } },
  { no: 11, en: "CHARACTER PROFILE", ja: "ありたい人間像", src: { quests: [10] } },
  { no: 12, en: "POSSIBILITY MAP", ja: "可能性の地図", src: { quests: [11] } },
  { no: 13, en: "ROOTS STATEMENT", ja: "原点の宣言", src: { quests: [11] } },
  { no: 14, en: "ROMAN STATEMENT", ja: "望む人生の宣言", src: { quests: [12, 13] } },
  { no: 15, en: "LIFE CONDITIONS", ja: "実現の条件", src: { quests: [13] } },
  { no: 16, en: "LEGACY STATEMENT", ja: "届けたい価値の宣言", src: { quests: [14] } },
  { no: 17, en: "MY LIFE STORY — ROOTS", ja: "過去から現在への物語", src: { quests: [4, 5, 6, 7, 8, 9, 10, 11] } },
  { no: 18, en: "MY SELF DISCOVERY", ja: "自己発見の統合", src: { quests: [15], final: true } },
  { no: 19, en: "MY GROWTH RECORD", ja: "成長の記録", src: { growth: true, journey: true } },
  { no: 20, en: "NEXT JOURNEY", ja: "次の旅へ", src: { quests: [15] } },
];

/* ---------- APP00 READY 12項目（構想書 §16） ---------- */
export const READY_ITEMS: { label: string; quests: number[] }[] = [
  { label: "原点を説明できる", quests: [4] },
  { label: "強みを経験から説明できる", quests: [5] },
  { label: "受けた支援を認識している", quests: [6] },
  { label: "欲求・価値観を理解している", quests: [7, 8] },
  { label: "思考と行動の関係を理解している", quests: [9] },
  { label: "育てたい人間性を説明できる", quests: [10] },
  { label: "思い込みと現実の障壁を区別できる", quests: [11] },
  { label: "望む人生を説明できる", quests: [12] },
  { label: "必要な条件を考えられる", quests: [13] },
  { label: "届けたい価値を考えられる", quests: [14] },
  { label: "ROOTS・ROMAN・LEGACY を統合できる", quests: [15] },
  { label: "自ら選択した実践を振り返れる", quests: [15] },
];

/* ---------- 回答の表示・検証 ---------- */
export type Answers = Record<string, unknown>;
export const str = (v: unknown) => (typeof v === "string" ? v : "");
export const rows = (v: unknown): string[] => (Array.isArray(v) ? v.map((x) => (typeof x === "string" ? x : "")) : []);

/** 回答が「答えた」とみなせるか（行数指定は最低件数、選択は1つ以上） */
export function isAnswered(q: Question, v: unknown): boolean {
  const t = q.type;
  if (t.kind === "lines") return rows(v).filter((x) => x.trim()).length >= t.min;
  if (t.kind === "scale") {
    const o = (v ?? {}) as { value?: number; reason?: string };
    return typeof o.value === "number" && (!t.withReason || str(o.reason).trim().length > 0);
  }
  if (t.kind === "choice") {
    const o = (v ?? {}) as { selected?: string[]; other?: string };
    return (o.selected?.length ?? 0) > 0 || str(o.other).trim().length > 0;
  }
  if (t.kind === "yesno") {
    const o = (v ?? {}) as { value?: string; reason?: string };
    return (o.value === "yes" || o.value === "no") && (!t.withReason || str(o.reason).trim().length > 0);
  }
  return str(v).trim().length > 0;
}

export function missingQuestions(quest: Quest, answers: Answers): Question[] {
  return quest.questions.filter((q) => !q.optional && !isAnswered(q, answers[q.id]));
}

/** 回答を読みやすい文章にする（BOOK・相談文・確認画面で共通） */
export function answerText(q: Question, v: unknown): string {
  const t = q.type;
  if (t.kind === "lines") return rows(v).filter((x) => x.trim()).map((x, i) => `${i + 1}. ${x.trim()}`).join("\n");
  if (t.kind === "scale") {
    const o = (v ?? {}) as { value?: number; reason?: string };
    if (typeof o.value !== "number") return "";
    return `${o.value}／${t.max}${str(o.reason).trim() ? `（${str(o.reason).trim()}）` : ""}`;
  }
  if (t.kind === "choice") {
    const o = (v ?? {}) as { selected?: string[]; other?: string };
    return [...(o.selected ?? []), str(o.other).trim()].filter(Boolean).join("、");
  }
  if (t.kind === "yesno") {
    const o = (v ?? {}) as { value?: string; reason?: string };
    if (!o.value) return "";
    return `${o.value === "yes" ? "はい" : "いいえ"}${str(o.reason).trim() ? `（${str(o.reason).trim()}）` : ""}`;
  }
  return str(v).trim();
}

/* ---------- 発見カード（AI DISCOVERY） ---------- */
export const CARD_KINDS = ["価値観", "経験", "強み", "願望", "気づき"] as const;
export type CardKind = (typeof CARD_KINDS)[number];
export type DiscoveryCard = { id: string; kind: CardKind; text: string; status: "adopted" | "hold" | "rejected" };
export type Discovery = { ai_text?: string; cards?: DiscoveryCard[]; follow_ups?: number };

/** ChatGPT の回答から「【価値観】…」形式の行を発見カードにする（該当しない行は無視。本人が採否を選ぶ） */
export function parseCards(text: string, makeId: () => string): DiscoveryCard[] {
  const out: DiscoveryCard[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const m = raw.trim().replace(/^[-・*\d.\s]+/, "").match(/^[【\[](価値観|経験|強み|願望|気づき)[】\]]\s*[:：]?\s*(.+)$/);
    if (m && m[2].trim()) out.push({ id: makeId(), kind: m[1] as CardKind, text: m[2].trim().slice(0, 300), status: "hold" });
  }
  return out.slice(0, 20);
}
