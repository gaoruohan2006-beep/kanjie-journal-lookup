"use client";

import { ChangeEvent, FormEvent, useMemo, useRef, useState } from "react";

type OpenAlexSource = {
  id: string;
  display_name: string;
  issn_l?: string | null;
  issn?: string[] | null;
  host_organization_name?: string | null;
  homepage_url?: string | null;
  works_count?: number;
  cited_by_count?: number;
  summary_stats?: { "2yr_mean_citedness"?: number | null; h_index?: number | null };
  cas?: CasRecord;
};

type CasRecord = {
  j: string;
  i: string;
  v: string;
  c: string;
  z: string;
  zr: string;
  t: 0 | 1;
  r: 0 | 1;
  o: 0 | 1;
  m: string;
  s: [string, string][];
};

type CasPayload = { meta: { recordCount: number; version: string }; records: CasRecord[] };

type LicensedRow = {
  title: string;
  issn: string;
  cas: string;
  jcr: string;
  xinrui: string;
  jif: string;
  website: string;
};

const examples = ["Nature", "Cell", "The Lancet", "IEEE Access", "2045-2322"];
const emptyLicensed: LicensedRow = { title: "", issn: "", cas: "", jcr: "", xinrui: "", jif: "", website: "" };
let casDataPromise: Promise<CasPayload> | null = null;

function clean(value?: string | null) {
  return (value || "").trim().toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]/g, "");
}

function titleKey(value?: string | null) {
  const normalized = clean(value);
  return normalized.startsWith("the") ? normalized.slice(3) : normalized;
}

function parseCsv(text: string): LicensedRow[] {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter(Boolean);
  if (lines.length < 2) return [];
  const split = (line: string) => line.split(/,(?=(?:[^\"]*\"[^\"]*\")*[^\"]*$)/).map((v) => v.trim().replace(/^\"|\"$/g, "").replace(/\"\"/g, "\""));
  const headers = split(lines[0]).map(clean);
  const pick = (row: string[], keys: string[]) => {
    const index = headers.findIndex((header) => keys.some((key) => header.includes(clean(key))));
    return index >= 0 ? row[index] || "" : "";
  };
  return lines.slice(1).map(split).map((row) => ({
    title: pick(row, ["期刊名称", "刊名", "journal title", "title"]),
    issn: pick(row, ["eissn", "issn"]),
    cas: pick(row, ["中科院分区", "cas区", "cas"]),
    jcr: pick(row, ["jcr分区", "jcr quartile", "quartile"]),
    xinrui: pick(row, ["新锐分区", "xinrui"]),
    jif: pick(row, ["影响因子", "impact factor", "jif"]),
    website: pick(row, ["期刊网站", "官网", "homepage", "website"]),
  })).filter((row) => row.title || row.issn);
}

function number(value?: number) {
  return typeof value === "number" ? new Intl.NumberFormat("zh-CN").format(value) : "—";
}

function loadCasData() {
  if (!casDataPromise) {
    casDataPromise = fetch("/cas-2025.json").then((response) => {
      if (!response.ok) throw new Error("中科院静态数据加载失败");
      return response.json();
    });
  }
  return casDataPromise;
}

function casScore(record: CasRecord, query: string) {
  const needle = titleKey(query);
  const title = titleKey(record.j);
  const issn = clean(record.i);
  if (!needle) return 0;
  if (title === needle || record.i.split("/").some((value) => clean(value) === needle)) return 100;
  if (title.startsWith(needle)) return 80;
  if (title.includes(needle) || issn.includes(needle)) return 60;
  if (clean(record.c).includes(needle)) return 40;
  if (record.s.some(([name]) => clean(name).includes(needle))) return 30;
  return 0;
}

export default function JournalFinder() {
  const [query, setQuery] = useState("");
  const [searched, setSearched] = useState("");
  const [sources, setSources] = useState<OpenAlexSource[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [licensed, setLicensed] = useState<LicensedRow[]>([]);
  const [notice, setNotice] = useState("");
  const [showInfo, setShowInfo] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const findLicensed = (source: OpenAlexSource) => licensed.find((row) => {
    const sourceIssns = [source.issn_l, ...(source.issn || [])].map(clean);
    return (row.issn && sourceIssns.includes(clean(row.issn))) || (row.title && clean(row.title) === clean(source.display_name));
  }) || emptyLicensed;

  const search = async (term = query) => {
    const value = term.trim();
    if (!value) return;
    setQuery(value);
    setSearched(value);
    setLoading(true);
    setError("");
    setSources([]);
    try {
      const [casPayload, openSources] = await Promise.all([
        loadCasData(),
        fetch(`https://api.openalex.org/sources?search=${encodeURIComponent(value)}&filter=type:journal&per-page=8`)
          .then((response) => response.ok ? response.json() : { results: [] })
          .then((data) => (data.results || []) as OpenAlexSource[])
          .catch(() => [] as OpenAlexSource[]),
      ]);
      const casMatches = casPayload.records
        .map((record) => ({ record, score: casScore(record, value) }))
        .filter((item) => item.score > 0)
        .sort((a, b) => b.score - a.score || a.record.j.localeCompare(b.record.j))
        .slice(0, 8)
        .map((item) => item.record);

      if (casMatches.length) {
        const merged = casMatches.map((cas) => {
          const casIssns = cas.i.split("/").map(clean);
          const open = openSources.find((source) => titleKey(source.display_name) === titleKey(cas.j)
            || [source.issn_l, ...(source.issn || [])].some((issn) => casIssns.includes(clean(issn))));
          return {
            ...(open || { id: `cas-${clean(cas.j)}-${clean(cas.i)}`, display_name: cas.j, issn_l: cas.i.split("/")[0], issn: cas.i.split("/") }),
            cas,
          };
        });
        setSources(merged);
      } else {
        setSources(openSources.slice(0, 8));
      }
    } catch {
      setError("静态期刊数据暂时加载失败，请刷新页面后重试。 ");
    } finally {
      setLoading(false);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    search();
  };

  const importCsv = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const rows = parseCsv(await file.text());
    setLicensed(rows);
    setNotice(rows.length ? `已在本机临时载入 ${number(rows.length)} 条授权数据；刷新页面即清除。` : "没有识别到数据，请检查 CSV 表头。 ");
    event.target.value = "";
  };

  const hasResults = sources.length > 0;
  const resultLabel = useMemo(() => searched ? `“${searched}”的查询结果` : "", [searched]);

  return (
    <main>
      <header className="nav-shell">
        <nav className="nav" aria-label="主导航">
          <a className="brand" href="#top" aria-label="刊界首页">
            <span className="brand-mark">刊</span><span>刊界</span>
          </a>
          <div className="nav-links">
            <a href="#search">期刊查询</a>
            <a href="#sources">数据来源</a>
            <button className="text-button" onClick={() => setShowInfo(true)}>接入说明</button>
          </div>
          <button className="import-button" onClick={() => fileRef.current?.click()}>
            <span aria-hidden="true">＋</span> 导入授权数据
          </button>
          <input ref={fileRef} className="visually-hidden" type="file" accept=".csv,text/csv" onChange={importCsv} />
        </nav>
      </header>

      <section className="hero" id="top">
        <div className="soft-orb orb-one" />
        <div className="soft-orb orb-two" />
        <div className="hero-inner">
          <div className="eyebrow"><span className="pulse" /> 2026 数据口径已更新</div>
          <h1>查期刊，<em>一步到位。</em></h1>
              <p className="hero-copy">输入期刊名称、ISSN 或研究方向，直接查询内置的 21,772 条中科院 2025 分区记录，并补充期刊主页与开放指标。</p>

          <form className="search-box" id="search" onSubmit={submit}>
            <span className="search-icon" aria-hidden="true">⌕</span>
            <label className="visually-hidden" htmlFor="journal-search">搜索期刊</label>
            <input id="journal-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="例如：Nature、IEEE Access、2045-2322…" autoComplete="off" />
            <button type="submit" disabled={loading}>{loading ? "查询中" : "开始查询"}<span aria-hidden="true">→</span></button>
          </form>

          <div className="examples" aria-label="热门搜索">
            <span>热门：</span>
            {examples.map((item) => <button key={item} onClick={() => search(item)}>{item}</button>)}
          </div>
          {notice && <div className="local-notice">✓ {notice}</div>}
        </div>
      </section>

      {(loading || searched) && (
        <section className="results-section" aria-live="polite">
          <div className="section-heading">
            <div>
              <span className="kicker">SEARCH RESULTS</span>
              <h2>{loading ? "正在查找期刊…" : resultLabel}</h2>
            </div>
            {!loading && <span className="result-count">找到 {sources.length} 条匹配记录 · 中科院 2025 静态库</span>}
          </div>

          {loading && <div className="loading-card"><span /><span /><span /></div>}
          {error && <div className="message-card error-card">{error}</div>}
          {!loading && !error && !hasResults && <div className="message-card"><strong>没有找到匹配期刊</strong><p>试试完整刊名、ISSN，或减少关键词。</p></div>}

          <div className="results-list">
            {sources.map((source, index) => {
              const row = findLicensed(source);
              const directSite = row.website || source.homepage_url;
              const site = directSite || `https://www.google.com/search?q=${encodeURIComponent(`${source.display_name} journal official website`)}`;
              return (
                <article className="journal-card" key={source.id}>
                  <div className="journal-top">
                    <div className="journal-rank">{String(index + 1).padStart(2, "0")}</div>
                    <div className="journal-title-wrap">
                      <h3>{source.display_name}</h3>
                      <div className="journal-meta">
                        <span>ISSN {source.issn_l || source.issn?.[0] || "未收录"}</span>
                        <span>{source.host_organization_name || source.cas?.v || "出版机构待核验"}</span>
                      </div>
                      {source.cas && <div className="cas-badges">
                        <span>{source.cas.c}</span>
                        {source.cas.t === 1 && <span>TOP</span>}
                        {source.cas.o === 1 && <span>OA</span>}
                        {source.cas.r === 1 && <span>Review</span>}
                        {source.cas.m && <span>{source.cas.m}</span>}
                      </div>}
                    </div>
                    <a className="journal-site" href={site} target="_blank" rel="noreferrer">{directSite ? "访问期刊网站" : "查找期刊网站"} ↗</a>
                  </div>

                  <div className="metric-grid">
                    <Metric label="中科院分区" value={row.cas || (source.cas ? `${source.cas.z}区` : "未收录")} tone="mint" note={source.cas ? `${source.cas.c} · ${source.cas.zr}` : "2025 发布版"} locked={!row.cas && !source.cas} />
                    <Metric label="JCR 分区" value={row.jcr || "待接入"} tone="lilac" note="2026 JCR · 2025 数据" locked={!row.jcr} />
                    <Metric label="新锐分区" value={row.xinrui || "官方查询"} tone="peach" note="2026 新锐分区" locked={!row.xinrui} link="https://www.xr-scholar.com/Journals/Search" />
                    <Metric label="影响因子 JIF" value={row.jif || "待接入"} tone="blue" note="Clarivate 授权指标" locked={!row.jif} />
                  </div>

                  <div className="open-stats">
                    <div><span>开放目录收录论文</span><strong>{number(source.works_count)}</strong></div>
                    <div><span>开放目录被引次数</span><strong>{number(source.cited_by_count)}</strong></div>
                    <div><span>OpenAlex 2 年平均被引</span><strong>{source.summary_stats?.["2yr_mean_citedness"]?.toFixed(1) || "—"}</strong></div>
                    <div><span>OpenAlex h-index</span><strong>{number(source.summary_stats?.h_index || undefined)}</strong></div>
                  </div>
                  {source.cas?.s?.length ? <div className="subject-lines">
                    {source.cas.s.map(([name, ranking]) => <span key={`${name}-${ranking}`}><b>{ranking ? `${ranking.split(" ")[0]}区` : "—"}</b>{name}</span>)}
                  </div> : null}
                  <p className="metric-disclaimer">中科院分区为 2025 社区整理静态数据，仅供科研检索参考；正式认定请以官方平台为准。OpenAlex“2 年平均被引”不是 JIF。</p>
                </article>
              );
            })}
          </div>
        </section>
      )}

      <section className="source-section" id="sources">
        <div className="source-intro">
          <span className="kicker">TRUSTED SOURCES</span>
          <h2>每个数字，都有来处。</h2>
          <p>中科院 2025 分区已作为年度静态库内置，并保留来源、版本和免责声明；JCR 与 JIF 继续标记授权边界，不会用估算值冒充官方指标。</p>
          <button onClick={() => setShowInfo(true)}>查看数据接入方案 <span>→</span></button>
        </div>
        <div className="source-cards">
          <SourceCard index="01" title="中科院分区表" meta="2025 · 21,772 条" description="内置社区整理静态 CSV，覆盖 21 个大类；来源、版本与免责声明完整保留。" href="https://github.com/hitfyd/ShowJCR" />
          <SourceCard index="02" title="Journal Citation Reports" meta="2026 JCR" description="最新版对应 2025 引文数据。JIF 与 JCR 分区应通过 Clarivate Journals API 获取。" href="https://jcr.clarivate.com/" />
          <SourceCard index="03" title="新锐期刊分区" meta="2026 首发版" description="官方提供免费检索，并面向机构提供 Web API，适合稳定接入。" href="https://www.xr-scholar.com/" />
          <SourceCard index="04" title="OpenAlex" meta="实时开放目录" description="用于期刊名称、ISSN、出版社、主页和开放引用指标的即时检索。" href="https://openalex.org/" />
        </div>
      </section>

      <section className="how-section">
        <div className="how-head"><span className="kicker">HOW IT WORKS</span><h2>三步，查清一本期刊</h2></div>
        <div className="steps">
          <div><span>1</span><h3>输入线索</h3><p>刊名、ISSN、出版社或研究方向都可以。</p></div>
          <div><span>2</span><h3>核对身份</h3><p>先用 ISSN 与出版社确认，避免同名期刊误匹配。</p></div>
          <div><span>3</span><h3>查看权威指标</h3><p>分区、年份和来源并列展示，点击即可回到权威页面核验。</p></div>
        </div>
      </section>

      <footer>
        <a className="brand footer-brand" href="#top"><span className="brand-mark">刊</span><span>刊界</span></a>
        <p>让期刊信息更清楚，也更诚实。</p>
        <span>指标仅供选刊参考，请以各官方平台实时结果为准。</span>
      </footer>

      {showInfo && (
        <div className="modal-backdrop" role="presentation" onMouseDown={() => setShowInfo(false)}>
          <section className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" onMouseDown={(e) => e.stopPropagation()}>
            <button className="modal-close" aria-label="关闭" onClick={() => setShowInfo(false)}>×</button>
            <span className="kicker">DATA CONNECTION</span>
            <h2 id="modal-title">中科院已内置，其他指标按来源接入。</h2>
            <p>当前站点已内置 2025 中科院分区静态表，并用 ISSN 和刊名匹配。其他指标采用以下方式：</p>
            <ol>
              <li><strong>新锐分区：</strong>申请官方 Web API，用 ISSN 做主键匹配。</li>
              <li><strong>JCR 与 JIF：</strong>申请 Clarivate Web of Science Journals API，密钥只保存在服务端。</li>
              <li><strong>中科院分区：</strong>已内置 21,772 条社区整理记录；每年替换一次静态 JSON 即可更新。</li>
            </ol>
            <div className="modal-tip">也可以先点击“导入授权数据”，在浏览器本机临时载入 CSV。支持表头：期刊名称、ISSN、中科院分区、JCR分区、新锐分区、影响因子、期刊网站。</div>
            <button className="modal-primary" onClick={() => { setShowInfo(false); fileRef.current?.click(); }}>导入本地 CSV</button>
          </section>
        </div>
      )}
    </main>
  );
}

function Metric({ label, value, note, tone, locked, link }: { label: string; value: string; note: string; tone: string; locked: boolean; link?: string }) {
  const content = <><span className="metric-label">{label}</span><strong>{value}</strong><small>{note}</small>{locked && <span className="lock-note">{link ? "前往核验 ↗" : "需授权数据"}</span>}</>;
  return link ? <a className={`metric ${tone}`} href={link} target="_blank" rel="noreferrer">{content}</a> : <div className={`metric ${tone}`}>{content}</div>;
}

function SourceCard({ index, title, meta, description, href }: { index: string; title: string; meta: string; description: string; href: string }) {
  return <a className="source-card" href={href} target="_blank" rel="noreferrer"><span className="source-index">{index}</span><div><div className="source-title"><h3>{title}</h3><span>{meta}</span></div><p>{description}</p></div><span className="source-arrow">↗</span></a>;
}
