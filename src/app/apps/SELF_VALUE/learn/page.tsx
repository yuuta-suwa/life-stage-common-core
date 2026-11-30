import Link from "next/link";
import { requirePage } from "@/lib/access";
import { PageHeader, SectionTitle } from "@/components/ui";
import { EDUCATION, REI, SV_BASE } from "@/features/self-value/content";

/** 教育資料：恩感力と三の礼（画像はタップで拡大。何度でも見返せる。仕様 §02） */
export default async function SvLearn() {
  await requirePage({ kind: "app", code: "SELF_VALUE" }, `${SV_BASE}/learn`);
  return (
    <>
      <PageHeader en="LEARN" ja="恩感力と三の礼" desc="恩に気づく力が恩感力。恩を価値に変える行動が三の礼。画像はタップすると拡大できます。" />
      <div className="sv-edu">
        {EDUCATION.map((e) => (
          <a key={e.src} href={e.src} target="_blank" rel="noopener" className="card sv-edu-item" title="タップで拡大">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={e.src} alt={e.alt} loading="lazy" />
            <span className="small muted">{e.alt}</span>
          </a>
        ))}
      </div>

      <SectionTitle en="DEFINITION" ja="恩感力とは" />
      <div className="card">
        <p>自分が意図・依頼していなくても、直接的・間接的に他者から受けている恩に気づく力。「頼んでいない」「勝手にやってくれただけ」という思考で、相手の時間、労力、配慮、善意を見落とさない。</p>
        <p className="small muted">恩に気づくことは、相手の要求に従う義務を意味しません。</p>
      </div>

      <SectionTitle en="THREE COURTESIES" ja="三の礼" />
      <div className="grid sv-rei-cards">
        {REI.map((r) => (
          <div key={r.stage} className="card kpi-card gold">
            <div className="label"><b>{r.en}</b>{r.name}</div>
            <div className="value" style={{ fontSize: 22 }}>{r.title}</div>
            <p className="small">{r.desc}</p>
            <p className="small muted">例：「{r.example}」</p>
          </div>
        ))}
      </div>
      <div className="card">
        <b>完了の定義</b>
        <p className="small">同じ恩について三段階をすべて実践し、実際に成果を報告した時点で1件完了です。感謝だけ、目標達成だけ、入力だけでは完了になりません。</p>
      </div>
      <div className="row"><Link className="btn gold" href={`${SV_BASE}/logs/new`}>＋ 恩に気づいたら記録する</Link></div>
    </>
  );
}
