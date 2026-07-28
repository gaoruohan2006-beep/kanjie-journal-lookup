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
  journal?: JournalRecord;
};

type JournalRecord = {
  n: string;
  i: string[];
  c?: { z: string; r: string; a: string; t: 0 | 1; v: 0 | 1; o: 0 | 1; w: string; m: string; s: [string, string][] };
  q?: { f: string; w: string; g: [string, string, string][] };
  x?: { z: string; a: string; t: 0 | 1; u: string; h: string; p: string; l: string; d: string; m: string; a2: [string, string, string, string][]; s: [string, string, string][] };
};

type JournalPayload = { meta: { recordCount: number; version: string }; records: JournalRecord[] };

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
let journalDataPromise: Promise<JournalPayload> | null = null;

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

function loadJournalData() {
  if (!journalDataPromise) {
    const dataUrl =
      typeof window === "undefined"
        ? "/journal-data.json"
        : new URL("journal-data.json", window.location.href).toString();
    journalDataPromise = fetch(dataUrl).then((response) => {
      if (!response.ok) throw new Error("期刊静态数据加载失败");
      return response.json();
    });
  }
  return journalDataPromise;
}

function journalScore(record: JournalRecord, query: string) {
  const needle = titleKey(query);
  const title = titleKey(record.n);
  const issn = clean(record.i.join("/"));
  if (!needle) return 0;
  if (title === needle || record.i.some((value) => clean(value) === needle)) return 100;
  if (title.startsWith(needle)) return 80;
  if (title.includes(needle) || issn.includes(needle)) return 60;
  if (clean(record.c?.a).includes(needle) || clean(record.x?.a).includes(needle) || clean(record.x?.p).includes(needle)) return 40;
  if (record.c?.s.some(([name]) => clean(name).includes(needle)) || record.q?.g.some(([name]) => clean(name).includes(needle)) || record.x?.s.some(([english, chinese]) => clean(`${english}${chinese}`).includes(needle))) return 30;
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
      const [journalPayload, openSources] = await Promise.all([
        loadJournalData(),
        fetch(`https://api.openalex.org/sources?search=${encodeURIComponent(value)}&filter=type:journal&per-page=8`)
          .then((response) => response.ok ? response.json() : { results: [] })
          .then((data) => (data.results || []) as OpenAlexSource[])
          .catch(() => [] as OpenAlexSource[]),
      ]);
      const journalMatches = journalPayload.records
        .map((record) => ({ record, score: journalScore(record, value) }))
        .filter((item) => item.score > 0)
        .sort((a, b) => b.score - a.score || a.record.n.localeCompare(b.record.n))
        .slice(0, 8)
        .map((item) => item.record);

      if (journalMatches.length) {
        const merged = journalMatches.map((journal) => {
          const journalIssns = journal.i.map(clean);
          const open = openSources.find((source) => titleKey(source.display_name) === titleKey(journal.n)
            || [source.issn_l, ...(source.issn || [])].some((issn) => journalIssns.includes(clean(issn))));
          return {
            ...(open || { id: `journal-${clean(journal.n)}-${clean(journal.i.join("-"))}`, display_name: journal.n, issn_l: journal.i[0], issn: journal.i }),
            journal,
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

  const exportResults = () => {
    const quote = (value: unknown) => `"${String(value ?? "").replace(/"/g, '""')}"`;
    const rows = sources.map((source) => {
      const record = source.journal;
      return [
        source.display_name,
        record?.i.join(" / ") || source.issn_l || "",
        record?.c?.z ? `${record.c.z}区` : "",
        [...new Set((record?.q?.g || []).map((item) => item[1]).filter(Boolean))].join(" / "),
        record?.x?.z ? `${record.x.z}区` : "",
        record?.q?.f || "",
        record?.x?.p || source.host_organization_name || "",
        source.homepage_url || "",
      ];
    });
    const csv = [["期刊名称", "ISSN", "中科院2025", "JCR 2025", "新锐2026", "JIF 2025", "出版社", "期刊网站"], ...rows]
      .map((row) => row.map(quote).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `刊界-${searched || "查询结果"}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const copyJournal = async (source: OpenAlexSource) => {
    const record = source.journal;
    const quartiles = [...new Set((record?.q?.g || []).map((item) => item[1]).filter(Boolean))].join(" / ");
    const summary = [
      source.display_name,
      `ISSN：${record?.i.join(" / ") || source.issn_l || "未收录"}`,
      `中科院 2025：${record?.c?.z ? `${record.c.z}区` : "未收录"}`,
      `JCR 2025：${quartiles || "未收录"}`,
      `新锐 2026：${record?.x?.z ? `${record.x.z}区` : "未收录"}`,
      `JIF 2025：${record?.q?.f || "未收录"}`,
      "来源：刊界年度静态数据库（正式认定请以官方平台为准）",
    ].join("\n");
    await navigator.clipboard.writeText(summary);
    setNotice(`已复制 ${source.display_name} 的核心信息。`);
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
              <p className="hero-copy">输入期刊名称、ISSN、出版社或研究方向，一次查看中科院分区、JCR 分区、新锐分区、影响因子、期刊主页与开放指标。</p>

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
            {!loading && <div className="result-actions"><span className="result-count">找到 {sources.length} 条匹配记录 · 23,051 本期刊全量库</span>{sources.length > 0 && <button onClick={exportResults}>导出 CSV ↓</button>}</div>}
          </div>

          {loading && <div className="loading-card"><span /><span /><span /></div>}
          {error && <div className="message-card error-card">{error}</div>}
          {!loading && !error && !hasResults && <div className="message-card"><strong>没有找到匹配期刊</strong><p>试试完整刊名、ISSN，或减少关键词。</p></div>}

          <div className="results-list">
            {sources.map((source, index) => {
              const row = findLicensed(source);
              const record = source.journal;
              const jcrQuartiles = [...new Set((record?.q?.g || []).map((item) => item[1]).filter(Boolean))];
              const jcrPrimary = record?.q?.g?.[0];
              const directSite = row.website || source.homepage_url;
              const site = directSite || `https://www.google.com/search?q=${encodeURIComponent(`${source.display_name} journal official website`)}`;
              return (
                <article className="journal-card" key={source.id}>
                  <div className="journal-top">
                    <div className="journal-rank">{String(index + 1).padStart(2, "0")}</div>
                    <div className="journal-title-wrap">
                      <h3>{source.display_name}</h3>
                      <div className="journal-meta">
                        <span>ISSN {record?.i?.join(" / ") || source.issn_l || source.issn?.[0] || "未收录"}</span>
                        <span>{record?.x?.p || source.host_organization_name || record?.c?.w || record?.q?.w || "出版机构待核验"}</span>
                      </div>
                      {record && <div className="cas-badges">
                        {(record.x?.d || record.c?.w || record.q?.w) && <span>{record.x?.d || record.c?.w || record.q?.w}</span>}
                        {record.x?.l && <span>{record.x.l}</span>}
                        {record.c?.t === 1 && <span>中科院 TOP</span>}
                        {record.c?.o === 1 && <span>OA</span>}
                        {record.c?.v === 1 && <span>Review</span>}
                        {record.c?.m && <span>{record.c.m}</span>}
                        {record.x?.u && <span className="warning-badge">{record.x.u}</span>}
                      </div>}
                    </div>
                    <div className="journal-actions">
                      <button onClick={() => copyJournal(source)}>复制信息</button>
                      <a className="journal-site" href={site} target="_blank" rel="noreferrer">{directSite ? "访问期刊网站" : "查找期刊网站"} ↗</a>
                    </div>
                  </div>

                  <div className="metric-grid">
                    <Metric label="中科院分区" value={row.cas || (record?.c ? `${record.c.z}区` : "未收录")} tone="mint" note={record?.c ? `${record.c.a} · ${record.c.r}` : "2025 发布版"} locked={!row.cas && !record?.c} />
                    <Metric label="JCR 分区" value={row.jcr || (jcrQuartiles.join(" / ") || "未收录")} tone="lilac" note={jcrPrimary ? `${jcrPrimary[0]} · ${jcrPrimary[2]}` : "2026 JCR · 2025 数据"} locked={!row.jcr && !record?.q} />
                    <Metric label="新锐分区" value={row.xinrui || (record?.x?.z ? `${record.x.z}区` : "未收录")} tone="peach" note={record?.x?.a ? `${record.x.a} · 2026` : "2026 新锐分区"} locked={!row.xinrui && !record?.x} link="https://www.xr-scholar.com/Journals/Search" />
                    <Metric label="影响因子 JIF" value={row.jif || record?.q?.f || "未收录"} tone="blue" note="2025 JIF · 2026 年发布" locked={!row.jif && !record?.q?.f} />
                  </div>

                  <div className="open-stats">
                    <div><span>开放目录收录论文</span><strong>{number(source.works_count)}</strong></div>
                    <div><span>开放目录被引次数</span><strong>{number(source.cited_by_count)}</strong></div>
                    <div><span>OpenAlex 2 年平均被引</span><strong>{source.summary_stats?.["2yr_mean_citedness"]?.toFixed(1) || "—"}</strong></div>
                    <div><span>OpenAlex h-index</span><strong>{number(source.summary_stats?.h_index || undefined)}</strong></div>
                  </div>
                  {record && <div className="subject-lines">
                    {(record.c?.s || []).slice(0, 4).map(([name, ranking]) => <span key={`cas-${name}-${ranking}`}><b>中科院 {ranking ? `${ranking.split(" ")[0]}区` : "—"}</b>{name}</span>)}
                    {(record.q?.g || []).slice(0, 4).map(([name, quartile, ranking]) => <span key={`jcr-${name}-${quartile}`}><b>JCR {quartile}</b>{name} · {ranking}</span>)}
                    {(record.x?.s || []).slice(0, 4).map(([english, chinese, ranking]) => <span key={`xr-${english}-${ranking}`}><b>新锐 {ranking ? `${ranking}区` : "—"}</b>{chinese || english}</span>)}
                  </div>}
                  <p className="metric-disclaimer">分区与 JIF 来自年度社区镜像，适合快速选刊与初筛；正式认定请回到官方平台核验。OpenAlex“2 年平均被引”不是 JIF。</p>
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
          <p>三套年度静态表已经合并为 23,051 本期刊目录，并用 ISSN 优先匹配。页面同时保留版本、覆盖数量、来源和免责声明，便于用户快速判断数据可信度。</p>
          <button onClick={() => setShowInfo(true)}>查看数据接入方案 <span>→</span></button>
        </div>
        <div className="source-cards">
          <SourceCard index="01" title="社区年度数据镜像" meta="三表合并 · 23,051 本" description="GitHub 开源项目提供中科院、JCR 与新锐原始 CSV；本站按 ISSN 合并并保留出处。" href="https://github.com/hitfyd/ShowJCR" />
          <SourceCard index="02" title="Journal Citation Reports" meta="JCR 2025 · 22,643 条" description="内置 2025 JIF、JCR 分区、学科排名；该版由 Clarivate 于 2026 年 6 月发布。" href="https://jcr.clarivate.com/" />
          <SourceCard index="03" title="新锐期刊分区" meta="2026 · 22,299 条" description="内置大类、小类、新锐分区、出版社、语种、数据库和预警标记。" href="https://www.xr-scholar.com/" />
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
            <h2 id="modal-title">核心指标已经全部内置。</h2>
            <p>当前站点把三份年度表合并成一份本地静态索引，搜索时无需跳转外站：</p>
            <ol>
              <li><strong>中科院分区：</strong>2025 版 21,772 条，含大类、小类、TOP、OA、Review 等字段。</li>
              <li><strong>JCR 与 JIF：</strong>JCR 2025 共 22,643 条，包含影响因子、各学科分区和名次。</li>
              <li><strong>新锐分区：</strong>2026 版 22,299 条，含出版社、语种、数据库与预警标记。</li>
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
