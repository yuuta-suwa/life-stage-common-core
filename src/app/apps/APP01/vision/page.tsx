import Link from "next/link";
import { redirect } from "next/navigation";
import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { hasApp01Consent, loadStageRows, signedVisionUrls } from "@/features/app01/data";
import { isOwnVisionKey, stageStates, str, visionImages } from "@/features/app01/logic";
import { VISION_STATUS_LABEL, desiresFrom, imagesFor, unlinkedImages, visionStatus } from "@/features/app01/v2";
import { FullscreenButton, UnlinkedImages } from "@/features/app01/vision-board";

/** VISION BOARD（Ver.2.0 §08〜§15）：STEP01 願望選択／GALLERY MODE／MY FUTURE MODE */
export default async function VisionBoardPage({ searchParams }: { searchParams: Promise<{ mode?: string }> }) {
  const access = await requirePage({ kind: "app", code: "APP01" }, "/apps/APP01/vision");
  const supabase = await createClient();
  if (!(await hasApp01Consent(supabase))) redirect("/apps/APP01");
  const sp = await searchParams;
  const future = sp.mode === "future";
  const rows = await loadStageRows(supabase);
  const states = stageStates(rows);
  const desires = desiresFrom(rows.find((r) => r.stage_no === 1)?.answers);
  const images = visionImages(rows.find((r) => r.stage_no === 3)?.answers ?? {}).filter((i) => isOwnVisionKey(i.key, access.user_id!));
  const { data: ws } = await supabase.from("app01_vision_workspace").select("desire_id, inputs");
  const wsIds = new Set((ws ?? []).map((w) => w.desire_id as string));
  const whenOf = (id: string) => str(((ws ?? []).find((w) => w.desire_id === id)?.inputs as { when?: string } | undefined)?.when);
  const urls = await signedVisionUrls(supabase, images.map((i) => i.key));

  const head = (
    <div className="a1-head">
      <p className="ls-eyebrow">VISION BOARD｜ビジョンボード</p>
      <h1>MY VISION BOARD｜叶えたい未来を、毎日見返したくなる一枚に</h1>
      <p>願望を選び、未来の場面を具体化して ChatGPT で画像を作り、APP01 に登録します（APP01 内で画像を生成したり、外部へ送信したりはしません）。</p>
    </div>
  );

  if (states[3] === "locked") {
    return (<>{head}<div className="notice info">ビジョンボードは LEVEL02 を確定すると使えるようになります。</div><Link className="ls-btn primary" href="/apps/APP01/quest">STAGE 一覧へ</Link></>);
  }
  if (!desires.length) {
    return (
      <>
        {head}
        <div className="notice warn" data-testid="a1-no-desires">
          まだ LEVEL01 に願望が登録されていません。ビジョンボードは、あなたが LEVEL01 で書いた願望ごとに画像を作ります。
        </div>
        <Link className="ls-btn primary" href="/apps/APP01/level/1">LEVEL01 で願望を登録する →</Link>
      </>
    );
  }

  const tabs = (
    <nav className="v2-tabs" aria-label="表示の切り替え">
      <Link href="/apps/APP01/vision" aria-current={!future ? "page" : undefined}>GALLERY｜願望別ギャラリー</Link>
      <Link href="/apps/APP01/vision?mode=future" aria-current={future ? "page" : undefined}>MY FUTURE｜ビジョンボード</Link>
    </nav>
  );

  if (future) {
    const tiles = desires.map((d) => ({ d, first: imagesFor(d.id, images, desires)[0]?.img })).filter((t) => t.first || t.d.priority);
    const withImg = tiles.filter((t) => t.first);
    const [hero, ...rest] = withImg;
    return (
      <>
        {head}{tabs}
        <div className="v2-future-wrap" id="a1-future">
          <div className="v2-actions" style={{ marginTop: 0, marginBottom: 12 }}><FullscreenButton target="a1-future" /></div>
          <div className="v2-future" data-testid="a1-future">
            {hero ? (
              <figure className="hero">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={urls[hero.first!.key] ?? ""} alt={hero.first!.caption || hero.d.name} />
                <figcaption><b>{hero.first!.caption || hero.d.name}</b><small>{hero.d.priority ? `優先順位 ${hero.d.priority}｜` : ""}{hero.d.summary}</small></figcaption>
              </figure>
            ) : null}
            {rest.map((t) => (
              <figure key={t.d.id}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={urls[t.first!.key] ?? ""} alt={t.first!.caption || t.d.name} loading="lazy" />
                <figcaption><b>{t.first!.caption || t.d.name}</b><small>{t.d.source}</small></figcaption>
              </figure>
            ))}
            {tiles.filter((t) => !t.first).map((t) => (
              <Link key={t.d.id} className="todo" href={`/apps/APP01/vision/${t.d.id}`}>
                <span><b style={{ color: "var(--ls-navy)" }}>{t.d.name}</b><br /><span className="ls-small">画像は未作成です。作成する →</span></span>
              </Link>
            ))}
          </div>
        </div>
        <p className="ls-small ls-sub" style={{ marginTop: 12 }}>
          画像のない願望は、仮の画像を表示せず「未作成」と表示します。すべての願望を画像にすることは修了の条件ではありません。
          <Link href="/apps/APP01/book/story">LIFE STORY を読む</Link>
        </p>
      </>
    );
  }

  const unlinked = unlinkedImages(images, desires).map((x) => x.img);
  const groups = [
    { title: "PRIORITY DESIRES｜優先したい願望", items: desires.filter((d) => d.priority) },
    { title: "OTHER DESIRES｜その他の願望", items: desires.filter((d) => !d.priority) },
  ].filter((g) => g.items.length);

  return (
    <>
      {head}{tabs}
      <ol className="v2-steps" aria-label="ビジョンボード作成の流れ">
        <li className="on">願望を選ぶ</li><li>イメージを具体化</li><li>表現方法</li><li>プロンプト作成</li><li>ChatGPT で生成</li><li>画像を登録</li><li>ボードに反映</li><li>LIFE STORY に活用</li>
      </ol>
      <p className="ls-small ls-sub">STEP01｜画像を作りたい願望を選んでください。願望ごとに何枚でも（全体で20枚まで）作成できます。</p>
      {groups.map((g) => (
        <section key={g.title} className="v2-section">
          <h2 className="v2-h2"><b>{g.title.split("｜")[0]}</b><span>{g.title.split("｜")[1]}</span></h2>
          <div className="v2-desires">
            {g.items.map((d) => {
              const st = visionStatus(d.id, images, desires, wsIds);
              const mine = imagesFor(d.id, images, desires);
              const main = mine[0]?.img;
              return (
                <article key={d.id} className="v2-desire" data-testid={`a1-desire-${d.id}`}>
                  <div className="ph">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {main ? <img src={urls[main.key] ?? ""} alt={main.caption || d.name} loading="lazy" /> : <span>画像はまだありません</span>}
                  </div>
                  <div className="body">
                    <div className="row2">
                      <span className={`v2-pill ${st === "registered" ? "ok" : st === "preparing" ? "gold" : "mute"}`}>{VISION_STATUS_LABEL[st]}</span>
                      {d.priority ? <span className="v2-pill">優先順位 {d.priority}</span> : <span className="v2-pill mute">{d.source}</span>}
                      {mine.length ? <span className="v2-pill mute">{mine.length} 枚</span> : null}
                    </div>
                    <h3>{d.name}</h3>
                    {d.summary !== d.name ? <p className="sum">{d.summary}</p> : null}
                    {whenOf(d.id) ? <p className="sum">実現時期：{whenOf(d.id)}</p> : null}
                    <Link className="ls-btn primary" href={`/apps/APP01/vision/${d.id}`} data-testid={`a1-make-${d.id}`}>{st === "registered" ? "画像を管理・追加" : "画像を作成"} →</Link>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ))}
      <UnlinkedImages images={unlinked} urls={urls} desires={desires} />
      <p className="ls-small ls-sub" style={{ marginTop: 16 }}>願望の追加・変更は <Link href="/apps/APP01/level/1">LEVEL01</Link> で行えます。願望の名前を変えても、登録した画像との紐づけはそのまま保たれます。</p>
    </>
  );
}
