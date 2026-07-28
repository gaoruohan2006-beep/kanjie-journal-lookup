"use client";

import { FormEvent, useEffect, useState } from "react";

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
type Language = "zh" | "en";

const examples = ["Nature", "Cell", "The Lancet", "IEEE Access", "2045-2322"];
const ui = {
  zh: {
    navLabel: "主导航",
    homeLabel: "刊界首页",
    navSearch: "期刊查询",
    navSources: "数据来源",
    navContact: "Contact us",
    languageLabel: "切换至英文",
    languageButton: "EN",
    eyebrow: "2026 数据口径已更新",
    heroLead: "查期刊，",
    heroAccent: "一步到位。",
    heroCopy: "输入期刊名称、ISSN、出版社或研究方向，一次查看中科院分区、JCR 分区、新锐分区、影响因子、期刊主页与开放指标。",
    searchLabel: "搜索期刊",
    searchPlaceholder: "例如：Nature、IEEE Access、2045-2322…",
    searching: "查询中",
    searchAction: "开始查询",
    popular: "热门：",
    dataLoadError: "期刊数据暂时加载失败，请刷新页面后重试。",
    resultLabel: (term: string) => `“${term}”的查询结果`,
    finding: "正在查找期刊…",
    resultCount: (count: number) => `找到 ${count} 条匹配记录 · 23,051 本期刊全量库`,
    exportCsv: "导出 CSV ↓",
    noResults: "没有找到匹配期刊",
    noResultsHint: "试试完整刊名、ISSN，或减少关键词。",
    publisherUnknown: "出版机构待核验",
    casTop: "中科院 TOP",
    copyInfo: "复制信息",
    visitJournal: "访问期刊网站",
    findJournal: "查找期刊网站",
    notIndexed: "未收录",
    casPartition: "中科院分区",
    casFallback: "2025 发布版",
    jcrPartition: "JCR 分区",
    jcrFallback: "2026 JCR · 2025 数据",
    xinruiPartition: "新锐分区",
    xinruiFallback: "2026 新锐分区",
    jifLabel: "影响因子 JIF",
    jifNote: "2025 JIF · 2026 年发布",
    openWorks: "开放目录收录论文",
    openCitations: "开放目录被引次数",
    openTwoYear: "OpenAlex 2 年平均被引",
    openHIndex: "OpenAlex h-index",
    casShort: "中科院",
    xinruiShort: "新锐",
    metricDisclaimer: "分区与 JIF 来自年度社区镜像，适合快速选刊与初筛；正式认定请回到官方平台核验。OpenAlex“2 年平均被引”不是 JIF。",
    sourceTitle: "每个数字，都有来处。",
    sourceIntro: "本站汇集中科院分区、JCR 与 JIF、新锐分区，并补充 OpenAlex 开放期刊信息。",
    sourceCards: [
      { title: "社区年度数据镜像", meta: "三表合并 · 23,051 本", description: "汇集年度分区与影响因子数据，本站按 ISSN 优先匹配。" },
      { title: "Journal Citation Reports", meta: "JCR 2025 · 22,643 条", description: "提供影响因子、JCR 分区及学科排名。" },
      { title: "新锐期刊分区", meta: "2026 · 22,299 条", description: "提供期刊分区及部分出版信息。" },
      { title: "OpenAlex", meta: "开放学术目录", description: "补充期刊名称、ISSN、出版社、主页和开放引用指标。" },
    ],
    howTitle: "三步，查清一本期刊",
    steps: [
      { title: "输入线索", description: "刊名、ISSN、出版社或研究方向都可以。" },
      { title: "核对身份", description: "先用 ISSN 与出版社确认，避免同名期刊误匹配。" },
      { title: "查看期刊指标", description: "集中查看分区、影响因子及开放学术指标。" },
    ],
    contactTitle: "学术交流与反馈",
    contactCopy: "如需就数据勘误、指标释义或功能改进进行学术交流，欢迎通过电子邮件联系。",
    emailAction: "发送邮件",
    footerTagline: "让期刊信息更清楚，也更诚实。",
    footerNote: "指标仅供选刊参考，请以各官方平台实时结果为准。",
    copied: (name: string) => `已复制 ${name} 的核心信息。`,
    copySourceNote: "来源：刊界年度静态数据库（正式认定请以官方平台为准）",
    csvHeaders: ["期刊名称", "ISSN", "中科院2025", "JCR 2025", "新锐2026", "JIF 2025", "出版社", "期刊网站"],
    filePrefix: "刊界",
  },
  en: {
    navLabel: "Primary navigation",
    homeLabel: "Kanjie home",
    navSearch: "Journal Search",
    navSources: "Data Sources",
    navContact: "Contact us",
    languageLabel: "切换至中文",
    languageButton: "中文",
    eyebrow: "2026 data release available",
    heroLead: "Find the right journal, ",
    heroAccent: "all in one place.",
    heroCopy: "Search by journal title, ISSN, publisher, or research field to view CAS ranking, JCR quartile, XinRui ranking, Journal Impact Factor, journal homepage, and open metrics.",
    searchLabel: "Search journals",
    searchPlaceholder: "Try Nature, IEEE Access, or 2045-2322…",
    searching: "Searching",
    searchAction: "Search",
    popular: "Popular:",
    dataLoadError: "Journal data could not be loaded. Please refresh the page and try again.",
    resultLabel: (term: string) => `Results for “${term}”`,
    finding: "Searching journals…",
    resultCount: (count: number) => `${count} matches · 23,051 journals in the database`,
    exportCsv: "Export CSV ↓",
    noResults: "No matching journals found",
    noResultsHint: "Try the full journal title, an ISSN, or fewer keywords.",
    publisherUnknown: "Publisher to be verified",
    casTop: "CAS TOP",
    copyInfo: "Copy details",
    visitJournal: "Visit journal website",
    findJournal: "Find journal website",
    notIndexed: "Not indexed",
    casPartition: "CAS Ranking",
    casFallback: "2025 release",
    jcrPartition: "JCR Quartile",
    jcrFallback: "2025 data · released 2026",
    xinruiPartition: "XinRui Ranking",
    xinruiFallback: "XinRui 2026",
    jifLabel: "Journal Impact Factor",
    jifNote: "2025 JIF · released 2026",
    openWorks: "Works indexed by OpenAlex",
    openCitations: "Citations in OpenAlex",
    openTwoYear: "OpenAlex 2-year mean citedness",
    openHIndex: "OpenAlex h-index",
    casShort: "CAS",
    xinruiShort: "XinRui",
    metricDisclaimer: "Rankings and JIF values are drawn from annual community mirrors and are intended for journal discovery and preliminary screening. Please consult the official platforms for formal evaluation. OpenAlex 2-year mean citedness is not JIF.",
    sourceTitle: "Every figure has a source.",
    sourceIntro: "Kanjie brings together CAS rankings, JCR quartiles and JIF, XinRui rankings, and complementary open journal information from OpenAlex.",
    sourceCards: [
      { title: "Annual community mirrors", meta: "23,051 merged journals", description: "Annual ranking and impact-factor datasets matched primarily by ISSN." },
      { title: "Journal Citation Reports", meta: "JCR 2025 · 22,643 records", description: "Journal Impact Factor, JCR quartiles, and subject rankings." },
      { title: "XinRui Journal Ranking", meta: "2026 · 22,299 records", description: "Journal rankings and selected publication information." },
      { title: "OpenAlex", meta: "Open scholarly catalogue", description: "Journal titles, ISSNs, publishers, homepages, and open citation metrics." },
    ],
    howTitle: "Understand a journal in three steps",
    steps: [
      { title: "Enter a clue", description: "Use a journal title, ISSN, publisher, or research field." },
      { title: "Confirm its identity", description: "Check the ISSN and publisher to avoid confusing journals with similar names." },
      { title: "Review the indicators", description: "See rankings, Journal Impact Factor, and open scholarly metrics together." },
    ],
    contactTitle: "Academic enquiries and feedback",
    contactCopy: "For data corrections, questions about indicator definitions, or suggestions for improving the service, please contact us by email.",
    emailAction: "Send an email",
    footerTagline: "Clearer, more transparent journal information.",
    footerNote: "Indicators are for journal discovery only. Please consult the official platforms for current results.",
    copied: (name: string) => `Core information for ${name} has been copied.`,
    copySourceNote: "Source: Kanjie annual static database. Please consult the official platforms for formal evaluation.",
    csvHeaders: ["Journal Title", "ISSN", "CAS 2025", "JCR 2025", "XinRui 2026", "JIF 2025", "Publisher", "Journal Website"],
    filePrefix: "Kanjie",
  },
} as const;
let journalDataPromise: Promise<JournalPayload> | null = null;

function clean(value?: string | null) {
  return (value || "").trim().toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]/g, "");
}

function titleKey(value?: string | null) {
  const normalized = clean(value);
  return normalized.startsWith("the") ? normalized.slice(3) : normalized;
}

function number(value: number | undefined, language: Language) {
  return typeof value === "number" ? new Intl.NumberFormat(language === "zh" ? "zh-CN" : "en-US").format(value) : "—";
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
  const [language, setLanguage] = useState<Language>("zh");
  const [query, setQuery] = useState("");
  const [searched, setSearched] = useState("");
  const [sources, setSources] = useState<OpenAlexSource[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const t = ui[language];

  useEffect(() => {
    document.documentElement.lang = language === "zh" ? "zh-CN" : "en";
  }, [language]);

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
      setError(t.dataLoadError);
    } finally {
      setLoading(false);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    search();
  };

  const exportResults = () => {
    const quote = (value: unknown) => `"${String(value ?? "").replace(/"/g, '""')}"`;
    const rows = sources.map((source) => {
      const record = source.journal;
      return [
        source.display_name,
        record?.i.join(" / ") || source.issn_l || "",
        record?.c?.z ? (language === "zh" ? `${record.c.z}区` : `Zone ${record.c.z}`) : "",
        [...new Set((record?.q?.g || []).map((item) => item[1]).filter(Boolean))].join(" / "),
        record?.x?.z ? (language === "zh" ? `${record.x.z}区` : `Zone ${record.x.z}`) : "",
        record?.q?.f || "",
        record?.x?.p || source.host_organization_name || "",
        source.homepage_url || "",
      ];
    });
    const csv = [t.csvHeaders, ...rows]
      .map((row) => row.map(quote).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${t.filePrefix}-${searched || (language === "zh" ? "查询结果" : "results")}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const copyJournal = async (source: OpenAlexSource) => {
    const record = source.journal;
    const quartiles = [...new Set((record?.q?.g || []).map((item) => item[1]).filter(Boolean))].join(" / ");
    const summary = [
      source.display_name,
      `ISSN: ${record?.i.join(" / ") || source.issn_l || t.notIndexed}`,
      `${t.casPartition} 2025: ${record?.c?.z ? (language === "zh" ? `${record.c.z}区` : `Zone ${record.c.z}`) : t.notIndexed}`,
      `${t.jcrPartition} 2025: ${quartiles || t.notIndexed}`,
      `${t.xinruiPartition} 2026: ${record?.x?.z ? (language === "zh" ? `${record.x.z}区` : `Zone ${record.x.z}`) : t.notIndexed}`,
      `JIF 2025: ${record?.q?.f || t.notIndexed}`,
      t.copySourceNote,
    ].join("\n");
    await navigator.clipboard.writeText(summary);
    setNotice(t.copied(source.display_name));
  };

  const hasResults = sources.length > 0;
  const resultLabel = searched ? t.resultLabel(searched) : "";

  return (
    <main>
      <header className="nav-shell">
        <nav className="nav" aria-label={t.navLabel}>
          <a className="brand" href="#top" aria-label={t.homeLabel}>
            <span className="brand-mark">刊</span><span>{language === "zh" ? "刊界" : "Kanjie"}</span>
          </a>
          <div className="nav-links">
            <a href="#search">{t.navSearch}</a>
            <a href="#sources">{t.navSources}</a>
          </div>
          <div className="nav-actions">
            <a className="contact-nav" href="#contact">{t.navContact}</a>
            <button
              className="language-toggle"
              type="button"
              aria-label={t.languageLabel}
              title={t.languageLabel}
              onClick={() => setLanguage(language === "zh" ? "en" : "zh")}
            >
              {t.languageButton}
            </button>
          </div>
        </nav>
      </header>

      <section className="hero" id="top">
        <div className="soft-orb orb-one" />
        <div className="soft-orb orb-two" />
        <div className="hero-inner">
          <div className="eyebrow"><span className="pulse" /> {t.eyebrow}</div>
          <h1>{t.heroLead}<em>{t.heroAccent}</em></h1>
          <p className="hero-copy">{t.heroCopy}</p>

          <form className="search-box" id="search" onSubmit={submit}>
            <span className="search-icon" aria-hidden="true">⌕</span>
            <label className="visually-hidden" htmlFor="journal-search">{t.searchLabel}</label>
            <input id="journal-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t.searchPlaceholder} autoComplete="off" />
            <button type="submit" disabled={loading}>{loading ? t.searching : t.searchAction}<span aria-hidden="true">→</span></button>
          </form>

          <div className="examples" aria-label={t.popular}>
            <span>{t.popular}</span>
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
              <h2>{loading ? t.finding : resultLabel}</h2>
            </div>
            {!loading && <div className="result-actions"><span className="result-count">{t.resultCount(sources.length)}</span>{sources.length > 0 && <button onClick={exportResults}>{t.exportCsv}</button>}</div>}
          </div>

          {loading && <div className="loading-card"><span /><span /><span /></div>}
          {error && <div className="message-card error-card">{error}</div>}
          {!loading && !error && !hasResults && <div className="message-card"><strong>{t.noResults}</strong><p>{t.noResultsHint}</p></div>}

          <div className="results-list">
            {sources.map((source, index) => {
              const record = source.journal;
              const jcrQuartiles = [...new Set((record?.q?.g || []).map((item) => item[1]).filter(Boolean))];
              const jcrPrimary = record?.q?.g?.[0];
              const directSite = source.homepage_url;
              const site = directSite || `https://www.google.com/search?q=${encodeURIComponent(`${source.display_name} journal official website`)}`;
              return (
                <article className="journal-card" key={source.id}>
                  <div className="journal-top">
                    <div className="journal-rank">{String(index + 1).padStart(2, "0")}</div>
                    <div className="journal-title-wrap">
                      <h3>{source.display_name}</h3>
                      <div className="journal-meta">
                        <span>ISSN {record?.i?.join(" / ") || source.issn_l || source.issn?.[0] || t.notIndexed}</span>
                        <span>{record?.x?.p || source.host_organization_name || record?.c?.w || record?.q?.w || t.publisherUnknown}</span>
                      </div>
                      {record && <div className="cas-badges">
                        {(record.x?.d || record.c?.w || record.q?.w) && <span>{record.x?.d || record.c?.w || record.q?.w}</span>}
                        {record.x?.l && <span>{record.x.l}</span>}
                        {record.c?.t === 1 && <span>{t.casTop}</span>}
                        {record.c?.o === 1 && <span>OA</span>}
                        {record.c?.v === 1 && <span>Review</span>}
                        {record.c?.m && <span>{record.c.m}</span>}
                        {record.x?.u && <span className="warning-badge">{record.x.u}</span>}
                      </div>}
                    </div>
                    <div className="journal-actions">
                      <button onClick={() => copyJournal(source)}>{t.copyInfo}</button>
                      <a className="journal-site" href={site} target="_blank" rel="noreferrer">{directSite ? t.visitJournal : t.findJournal} ↗</a>
                    </div>
                  </div>

                  <div className="metric-grid">
                    <Metric label={t.casPartition} value={record?.c ? (language === "zh" ? `${record.c.z}区` : `Zone ${record.c.z}`) : t.notIndexed} tone="mint" note={record?.c ? `${record.c.a} · ${record.c.r}` : t.casFallback} />
                    <Metric label={t.jcrPartition} value={jcrQuartiles.join(" / ") || t.notIndexed} tone="lilac" note={jcrPrimary ? `${jcrPrimary[0]} · ${jcrPrimary[2]}` : t.jcrFallback} />
                    <Metric label={t.xinruiPartition} value={record?.x?.z ? (language === "zh" ? `${record.x.z}区` : `Zone ${record.x.z}`) : t.notIndexed} tone="peach" note={record?.x?.a ? `${record.x.a} · 2026` : t.xinruiFallback} link="https://www.xr-scholar.com/Journals/Search" />
                    <Metric label={t.jifLabel} value={record?.q?.f || t.notIndexed} tone="blue" note={t.jifNote} />
                  </div>

                  <div className="open-stats">
                    <div><span>{t.openWorks}</span><strong>{number(source.works_count, language)}</strong></div>
                    <div><span>{t.openCitations}</span><strong>{number(source.cited_by_count, language)}</strong></div>
                    <div><span>{t.openTwoYear}</span><strong>{source.summary_stats?.["2yr_mean_citedness"]?.toFixed(1) || "—"}</strong></div>
                    <div><span>{t.openHIndex}</span><strong>{number(source.summary_stats?.h_index || undefined, language)}</strong></div>
                  </div>
                  {record && <div className="subject-lines">
                    {(record.c?.s || []).slice(0, 4).map(([name, ranking]) => <span key={`cas-${name}-${ranking}`}><b>{t.casShort} {ranking ? (language === "zh" ? `${ranking.split(" ")[0]}区` : `Zone ${ranking.split(" ")[0]}`) : "—"}</b>{name}</span>)}
                    {(record.q?.g || []).slice(0, 4).map(([name, quartile, ranking]) => <span key={`jcr-${name}-${quartile}`}><b>JCR {quartile}</b>{name} · {ranking}</span>)}
                    {(record.x?.s || []).slice(0, 4).map(([english, chinese, ranking]) => <span key={`xr-${english}-${ranking}`}><b>{t.xinruiShort} {ranking ? (language === "zh" ? `${ranking}区` : `Zone ${ranking}`) : "—"}</b>{language === "zh" ? (chinese || english) : (english || chinese)}</span>)}
                  </div>}
                  <p className="metric-disclaimer">{t.metricDisclaimer}</p>
                </article>
              );
            })}
          </div>
        </section>
      )}

      <section className="source-section" id="sources">
        <div className="source-intro">
          <span className="kicker">TRUSTED SOURCES</span>
          <h2>{t.sourceTitle}</h2>
          <p>{t.sourceIntro}</p>
        </div>
        <div className="source-cards">
          {t.sourceCards.map((card, index) => (
            <SourceCard
              key={card.title}
              index={String(index + 1).padStart(2, "0")}
              title={card.title}
              meta={card.meta}
              description={card.description}
              href={["https://github.com/hitfyd/ShowJCR", "https://jcr.clarivate.com/", "https://www.xr-scholar.com/", "https://openalex.org/"][index]}
            />
          ))}
        </div>
      </section>

      <section className="how-section">
        <div className="how-head"><span className="kicker">HOW IT WORKS</span><h2>{t.howTitle}</h2></div>
        <div className="steps">
          {t.steps.map((step, index) => <div key={step.title}><span>{index + 1}</span><h3>{step.title}</h3><p>{step.description}</p></div>)}
        </div>
      </section>

      <section className="contact-section" id="contact">
        <div>
          <span className="kicker">CONTACT US</span>
          <h2>{t.contactTitle}</h2>
          <p>{t.contactCopy}</p>
        </div>
        <a href="mailto:gaoruohan@wust.edu.cn">
          <span>{t.emailAction}</span>
          <strong>gaoruohan@wust.edu.cn</strong>
          <span aria-hidden="true">↗</span>
        </a>
      </section>

      <footer>
        <a className="brand footer-brand" href="#top"><span className="brand-mark">刊</span><span>{language === "zh" ? "刊界" : "Kanjie"}</span></a>
        <p>{t.footerTagline}</p>
        <span className="footer-note">{t.footerNote}</span>
      </footer>
    </main>
  );
}

function Metric({ label, value, note, tone, link }: { label: string; value: string; note: string; tone: string; link?: string }) {
  const content = <><span className="metric-label">{label}</span><strong>{value}</strong><small>{note}</small></>;
  return link ? <a className={`metric ${tone}`} href={link} target="_blank" rel="noreferrer">{content}</a> : <div className={`metric ${tone}`}>{content}</div>;
}

function SourceCard({ index, title, meta, description, href }: { index: string; title: string; meta: string; description: string; href: string }) {
  return <a className="source-card" href={href} target="_blank" rel="noreferrer"><span className="source-index">{index}</span><div><div className="source-title"><h3>{title}</h3><span>{meta}</span></div><p>{description}</p></div><span className="source-arrow">↗</span></a>;
}
