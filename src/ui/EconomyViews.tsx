/**
 * Vistas Región e Imperio de la pestaña Isla (maquetas aprobadas el 7-11-2026).
 * Todo sale de core/economy.ts; aquí solo se presenta y se navega.
 */
import { Icon, type IconName } from "./Icons";
import { useMemo, useState, type ReactNode } from "react";
import { buildings, chainForProduct, productName, providerOf, regionName, regionsFor, type Region } from "../data/catalog";
import { regionEconomy, routeTransport, type IslandProduct, type Recommendation, type RegionProduct } from "../core/economy";
import { tradeRoutes } from "../core/routes";
import { capitalOf, islandPop, sumPop } from "./stats";
import { nice } from "../i18n";
import { useApp } from "./context";
import { ProductIcon, RegionGlyph } from "./Emblems";
import { FilterTabs, Segmented, ViewTabs, Num } from "./parts";
import { DivBars, HBars } from "./Charts";
import { GrowthView } from "./GrowthView";

const BASE = import.meta.env.BASE_URL;

/** Iconos de las tarjetas de resumen: la familia común (Icons.tsx) con nombres propios de esta vista. */
const ICO_ALIAS = { islands: "island", ship: "routes", map: "region", laurel: "empire", hammer: "build", warn: "alert" } as const;
type IcoName = keyof typeof ICO_ALIAS | IconName;
export const Ico = ({ name, size = 20 }: { name: IcoName; size?: number }) =>
  <Icon name={(ICO_ALIAS as Record<string, IconName>)[name] ?? (name as IconName)} size={size} />;

/** Emblema de región dentro de un círculo de su color. */
export const RegionCoin = ({ region, size = 34 }: { region: string; size?: number }) => (
  <span className={`coin ${region.toLowerCase()}`} style={{ width: size, height: size }}><RegionGlyph region={region} size={Math.round(size * 0.56)} /></span>
);

const useFmt = () => {
  const { lang } = useApp();
  return (x: number) => nice(Math.round(x * 10) / 10, lang);
};

// ── Región ────────────────────────────────────────────────────────────────

type Filter = "all" | "surplus" | "deficit" | "balanced";

export function RegionView({ initial }: { initial?: Region }) {
  const { state, island, econ, empire, t, lang, setState, go } = useApp();
  const fmt = useFmt();
  const withIslands = regionsFor(state.dlcs).filter((r) => state.islands.some((i) => i.region === r));
  const [region, setRegion] = useState<Region>(initial ?? island.region);
  const [query, setQuery] = useState("");
  const [filterPick, setFilter] = useState<Filter | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const [info, setInfo] = useState(false);
  const islands = state.islands;
  const sum = useMemo(() => regionEconomy(region, islands.map((i) => ({ id: i.id, name: i.name, region: i.region, built: i.built })), econ), [region, islands, econ]);
  // Sin elegir, se abre en los déficits (lo primero que hay que mirar), si los hay.
  const filter: Filter = filterPick ?? (sum.deficit ? "deficit" : "all");
  const nameOf = (id: string) => islands.find((i) => i.id === id)?.name ?? "?";
  const q = query.trim().toLowerCase();
  const list = sum.products.filter((p) =>
    (filter === "all" || p.status === filter) && (!q || productName(p.product)[lang].toLowerCase().includes(q)));
  const count = (f: Filter) => sum.products.filter((p) => p.status === f).length;
  const LIMIT = 8;
  const shown = all || q || filter !== "all" ? list : list.slice(0, LIMIT);
  const flowMax = Math.max(sum.produce, sum.consume, 1e-9);
  const netRows = useMemo(() => {
    const neg = sum.products.filter((p) => p.net < -0.05).sort((a, b) => a.net - b.net).slice(0, 5);
    const pos = sum.products.filter((p) => p.net > 0.05).sort((a, b) => b.net - a.net).slice(0, 5);
    return [...neg, ...pos].map((p) => ({ key: p.product, name: productName(p.product)[lang], value: p.net, icon: <ProductIcon product={p.product} size={18} /> }));
  }, [sum, lang]);
  const pickProduct = (id: string) => {
    const p = sum.products.find((x) => x.product === id);
    if (!p) return;
    setQuery(""); setFilter(p.status); setOpen(id);
    requestAnimationFrame(() => document.querySelector(".reg-prod")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };
  const openIsland = (id: string, tab: "build" | "chains", product?: string) => {
    const isl = islands.find((i) => i.id === id);
    if (!isl) return;
    const chain = product && chainForProduct(isl.region, product);
    setState({ ...state, current: id });
    go(tab === "chains" && chain ? { tab: "chains", chain: chain.id } : { tab: "build" });
  };

  return (
    <div className="econ region-view">
      <div className="region-chips" role="radiogroup" aria-label={t("region")}>
        {withIslands.map((r) => (
          <button type="button" key={r} role="radio" aria-checked={r === region} className={`region-chip big ${r.toLowerCase()}`} onClick={() => { setRegion(r); setOpen(null); }}>
            <RegionGlyph region={r} size={15} />{regionName(r, lang)}
          </button>
        ))}
      </div>

      <div className="reg-left">
      <section className="card econ-card reg-sum">
        <header className="econ-head">
          <span className={`head-glyph ${region.toLowerCase()}`}><RegionGlyph region={region} size={22} /></span>
          <h2>{t("regionSummary", { region: regionName(region, lang) })}</h2>
          <button type="button" className="icon-btn" aria-expanded={info} aria-label={t("regionInfo")} onClick={() => setInfo(!info)}><Ico name="info" /></button>
        </header>
        {info && <p className="fine econ-info">{t("regionInfoText")}</p>}
        <ul className="stat-row">
          <li><Ico name="islands" /><b><Num value={sum.islands.length} /></b><span>{t("statIslands")}</span></li>
          <li className="down"><Ico name="down" /><b><Num value={sum.deficit} /></b><span>{t("statDeficit")}</span></li>
          <li className="up"><Ico name="up" /><b><Num value={sum.surplus} /></b><span>{t("statSurplus")}</span></li>
          <li className="muted"><Ico name="temple" /><b><Num value={sum.estimated} /></b><span>{t("statEstimated")}</span></li>
        </ul>
        <p className="flow-guide">{t("flowGuide")}</p>
        <ul className="flow-row">
          <li><span><Ico name="factory" size={16} />{t("statProduce")}</span><b><Num value={sum.produce} format={fmt} /></b><i className="fr-bar" style={{ ["--w" as string]: `${(sum.produce / flowMax) * 100}%` }} aria-hidden="true" /></li>
          <li><span><Ico name="people" size={16} />{t("statConsume")}</span><b><Num value={sum.consume} format={fmt} /></b><i className="fr-bar" style={{ ["--w" as string]: `${(sum.consume / flowMax) * 100}%` }} aria-hidden="true" /></li>
          <li className={sum.net < -0.1 ? "down" : sum.net > 0.1 ? "up" : ""}><span><Ico name="scale" size={16} />{t("statBalance")}</span><b>{sum.net > 0.05 ? "+" : sum.net < -0.05 ? "−" : ""}<Num value={Math.abs(sum.net)} format={fmt} /></b></li>
        </ul>
        <p className="fine flow-note">
          {sum.importIn > 0.05 || sum.exportOut > 0.05
            ? t("flowNote", { a: fmt(sum.produce), b: fmt(sum.consume), i: fmt(sum.importIn), e: fmt(sum.exportOut) })
            : t("flowUnit")}
        </p>
      </section>

      {netRows.length > 0 && (
        <section className="chart-card reg-net" aria-labelledby="reg-net">
          <h2 id="reg-net" className="chart-t">{t("chartRegionNet")}</h2>
          <p className="fine reg-net-sub">{t("chartRegionNetSub")}</p>
          <div className="div-legend" aria-hidden="true"><span className="neg"><i />{t("chartShort")}</span><span className="pos">{t("chartExtra")}<i /></span></div>
          <DivBars rows={netRows} label={t("chartRegionNet")} fmt={fmt} onPick={pickProduct} />
        </section>
      )}

      <section className="card econ-card reg-isl" aria-labelledby="reg-isl">
        <header className="econ-head">
          <span className="head-glyph"><Ico name="islands" size={22} /></span>
          <h2 id="reg-isl">{t("regionIslands", { n: sum.islands.length })}</h2>
        </header>
        <ul className="region-isles">
          {sum.islands.map((id) => {
            const isl = islands.find((i) => i.id === id)!;
            const pop = islandPop(isl, state.dlcs);
            const def = econ.filter((x) => x.island === id && x.saldo < -0.1).length;
            const capital = capitalOf(islands)?.id === id;
            return (
              <li key={id}>
                <button type="button" className={`region-isle${id === island.id ? " current" : ""}`} onClick={() => { setState({ ...state, current: id }); go({ tab: "chains" }); }}>
                  <span className={`ri-dot ${def ? "down" : "up"}`} aria-hidden="true" />
                  <b>{isl.name}{capital && <span className="cap-badge sm">{t("capital")}</span>}</b>
                  <span className="ri-pop">{pop.estimated && pop.residents ? "≈" : ""}{Math.round(pop.residents).toLocaleString(lang)} {t("habShort")}</span>
                  <span className={`ri-def ${def ? "down" : "up"}`}>{def ? t("deficitN", { n: def }) : t("noDeficit")}</span>
                  <Ico name="chev" size={16} />
                </button>
              </li>
            );
          })}
        </ul>
        {(() => {
          const rel = empire.pairs.filter((p) => p.from === region || p.to === region);
          if (!rel.length) return null;
          return (
            <>
              <h3 className="dash-sub">{t("regionRelations")}</h3>
              <ul className="corridors compact">
                {rel.map((p) => (
                  <li key={`${p.from}>${p.to}`}><span className={`corridor static${p.rate > 0 ? "" : " none"}`}>
                    <span className="c-regions"><RegionCoin region={p.from} size={20} /><b>{regionName(p.from, lang)}</b><span className="arrow">→</span><RegionCoin region={p.to} size={20} /><b>{regionName(p.to, lang)}</b></span>
                    <span className="c-state">{p.rate > 0 ? <><b>{fmt(p.rate)}</b><small>t/min</small></> : <em>{t("noShipments")}</em>}</span>
                    {p.missing && <span className="c-warn"><Ico name="warn" size={14} />{t("pairMissing", { good: productName(p.missing.product)[lang], n: fmt(p.missing.rate) })}</span>}
                  </span></li>
                ))}
              </ul>
            </>
          );
        })()}
      </section>

      </div>
      <section className="card econ-card reg-prod">
        <header className="econ-head">
          <span className="head-glyph"><Ico name="boxes" size={22} /></span>
          <h2>{t("regionProducts")}</h2>
          {list.length > LIMIT && !q && filter === "all" && (
            <button type="button" className="link more-link" onClick={() => setAll(!all)}>{all ? t("showLess") : t("seeAll")} →</button>
          )}
        </header>
        <input type="search" className="econ-search" placeholder={t("searchProduct")} aria-label={t("searchProduct")} value={query} onChange={(e) => setQuery(e.target.value)} />
        <FilterTabs<Filter> label={t("filter")} value={filter} onChange={(f) => { setFilter(f); setAll(false); }}
          options={[{ v: "all", text: t("fAll") },
            { v: "deficit", text: t("fDeficit"), n: count("deficit"), tone: "danger" },
            { v: "surplus", text: t("fSurplus"), n: count("surplus"), tone: "ok" },
            { v: "balanced", text: t("fBalanced"), n: count("balanced") }]} />
        {shown.length === 0 && <p className="fine">{sum.products.length ? t("noMatches") : t("regionEmpty")}</p>}
        <ul className="eprods">
          {shown.map((p) => (
            <ProductRow key={p.product} p={p} chainable={!!chainForProduct(region, p.product)} open={open === p.product} onToggle={() => setOpen(open === p.product ? null : p.product)}
              nameOf={nameOf} recs={empire.recommendations.filter((r) => r.product === p.product && sum.islands.includes(r.to))}
              onChain={(id) => openIsland(id, "chains", p.product)} onBuild={(id) => openIsland(id, "build")} />
          ))}
        </ul>
      </section>
    </div>
  );
}

function ProductRow({ p, chainable, open, onToggle, nameOf, recs, onChain, onBuild }: {
  p: RegionProduct; chainable: boolean; open: boolean; onToggle: () => void; nameOf: (id: string) => string; recs: Recommendation[];
  onChain: (island: string) => void; onBuild: (island: string) => void;
}) {
  const { t, lang, state } = useApp();
  const fmt = useFmt();
  const regionsOf = (ids: string[]) => [...new Set(ids.map((id) => state.islands.find((i) => i.id === id)?.region).filter(Boolean) as string[])].map((r) => regionName(r, lang)).join(", ");
  const home = state.islands.find((i) => i.id === p.islands[0]?.island)?.region;
  const outside = (list: { island: string }[]) => list.map((f) => f.island).filter((id) => state.islands.find((i) => i.id === id)?.region !== home);
  const max = Math.max(p.produce + p.importIn, p.consume + p.exportOut + p.stored, 0.0001);
  const sign = (x: number) => (x > 0.05 ? "+" : x < -0.05 ? "−" : "");
  const label = p.status === "deficit" ? t("fDeficit1") : p.status === "surplus" ? t("fSurplus1") : t("fBalanced1");
  const extra = [
    p.importIn > 0.05 ? t("arrivesFrom", { n: fmt(p.importIn), regions: regionsOf(outside(p.islands.flatMap((x) => x.from))) }) : "",
    p.exportOut > 0.05 ? t("sendsOut", { n: fmt(p.exportOut), regions: regionsOf(outside(p.islands.flatMap((x) => x.to))) }) : "",
    p.unsourced > 0.05 ? t("noSourceShort", { n: fmt(p.unsourced) }) : "",
    p.stored > 0.05 ? t("storedShort", { n: fmt(p.stored) }) : "",
  ].filter(Boolean).join(" · ");
  const top = [...p.islands].sort((a, b) => b.produce - a.produce)[0];
  const builder = recs.find((r) => r.state === "build")?.build?.island ?? top?.island;
  const hint = hintFor(p, recs, nameOf, fmt, t, lang);
  return (
    <li className={`eprod ${p.status}${open ? " open" : ""}`}>
      <button type="button" className="eprod-main" aria-expanded={open} onClick={onToggle}>
        <ProductIcon product={p.product} fallback="ship" size={40} />
        <span className="eprod-mid">
          <b>{productName(p.product)[lang]}</b>
          <span className="bars" aria-hidden="true">
            <span className="b made" style={{ width: `${((p.produce + p.importIn) / max) * 100}%` }} />
            <span className="b used" style={{ width: `${((p.consume + p.exportOut + p.stored) / max) * 100}%` }} />
          </span>
          <small>{t("produceConsume", { a: fmt(p.produce), b: fmt(p.consume) })}{extra ? ` · ${extra}` : ""}{p.estimated ? ` · ${t("estimatedShort")}` : ""}</small>
        </span>
        <span className="eprod-end">
          <span className={`pill-state ${p.status}`}>{label}</span>
          <span className="net">{sign(p.net)}{fmt(Math.abs(p.net))}<small> t/min</small></span>
        </span>
        <span className="chev" aria-hidden="true"><Ico name="chev" size={18} /></span>
      </button>
      {open && (
        <div className="eprod-detail">
          <div className="table-wrap">
            <table>
              <thead><tr><th>{t("colIsland")}</th><th>{t("colProduce")}</th><th>{t("colConsume")}</th><th>{t("colMoves")}</th><th>{t("colBalance")}</th></tr></thead>
              <tbody>
                {p.islands.map((x: IslandProduct) => {
                  const moves = x.inflow - x.outflow;
                  return (
                    <tr key={x.island}>
                      <td>{nameOf(x.island)}</td>
                      <td>{!x.hasBuilt && x.planned > 0 ? "≈" : ""}{fmt(x.produce)}</td>
                      <td>{fmt(x.consume)}</td>
                      <td>{Math.abs(moves) > 0.05 ? `${sign(moves)}${fmt(Math.abs(moves))}` : "—"}</td>
                      <td className={x.saldo < -0.1 ? "down" : x.saldo > 0.1 ? "up" : ""}>{Math.abs(x.saldo) > 0.05 ? `${sign(x.saldo)}${fmt(Math.abs(x.saldo))}` : "0"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {hint && <p className="hint"><Ico name="bulb" /><span>{hint}</span></p>}
          <div className="row-actions wrap">
            {top && chainable && <button type="button" onClick={() => onChain(top.island)}><Ico name="link" size={18} /> {t("seeChain")}</button>}
            {builder && <button type="button" onClick={() => onBuild(builder)}><Ico name="hammer" size={18} /> {t("buildAt", { island: nameOf(builder) })}</button>}
          </div>
        </div>
      )}
    </li>
  );
}

/** Frase de redistribución: quién puede abastecer a quién y qué falta construir. */
function hintFor(p: RegionProduct, recs: Recommendation[], nameOf: (id: string) => string, fmt: (x: number) => string, t: ReturnType<typeof useApp>["t"], lang: "es" | "en") {
  const parts: string[] = [];
  for (const r of recs) {
    if ((r.state === "assign" || r.state === "no-route") && r.from) parts.push(t("hintSupply", { from: nameOf(r.from), n: fmt(r.offer ?? r.rate), to: nameOf(r.to), m: fmt(r.rate) }));
  }
  const build = recs.filter((r) => r.state === "build");
  if (build.length) {
    const missing = build.reduce((s, r) => s + r.rate, 0);
    const b = build[0].build!;
    const count = build.reduce((s, r) => s + (r.build?.count ?? 0), 0);
    parts.push(t("hintBuild", { n: fmt(missing), k: count, name: (count === 1 ? buildings[b.building].name : buildings[b.building].plural)[lang].toLowerCase() }));
  }
  if (!parts.length && p.status === "surplus") parts.push(t("hintSurplus", { n: fmt(p.net) }));
  return parts.join(" ");
}

// ── Imperio ───────────────────────────────────────────────────────────────

type EmpireSection = "state" | "trade" | "plan";
// La vista del Imperio se recuerda al volver de una ruta o de otra pestaña (solo en esta sesión).
let lastEmpireSection: EmpireSection = "state";
/** Orden de prioridad de las causas: primero lo que ya falla en el juego. */
const CAUSE_ORDER: Recommendation["state"][] = ["short", "no-route", "assign", "build", "no-provider", "unchecked"];
const GROUP_LIMIT = 3;

export function EmpireView({ onRegion }: { onRegion?: (r: Region) => void }) {
  const { state, empire, world, t, lang, setState, go } = useApp();
  const fmt = useFmt();
  const int = (n: number) => Math.round(n).toLocaleString(lang);
  const [tab, setTab] = useState<"pending" | "covered">("pending");
  const [map, setMap] = useState(false);
  const [section, setSectionState] = useState<EmpireSection>(lastEmpireSection);
  const setSection = (v: EmpireSection) => { lastEmpireSection = v; setSectionState(v); };
  /** Grupos (por causa) desplegados con «Ver todas». */
  const [openGroups, setOpenGroups] = useState<string[]>([]);
  const [pairFilter, setPairFilter] = useState<string | null>(null);
  const islands = state.islands;
  const byId = Object.fromEntries(islands.map((i) => [i.id, i]));
  const nameOf = (id: string) => byId[id]?.name ?? "?";
  const regionOf = (id: string) => byId[id]?.region;
  const recs = empire.recommendations.filter((r) => {
    if (!pairFilter) return true;
    const [a, b] = pairFilter.split(">");
    return r.from && regionOf(r.from) === a && regionOf(r.to) === b;
  });
  const groups = CAUSE_ORDER.map((c) => ({ cause: c, list: recs.filter((r) => r.state === c) })).filter((g) => g.list.length);
  const allGroups = CAUSE_ORDER.map((c) => ({ cause: c, list: empire.recommendations.filter((r) => r.state === c) })).filter((g) => g.list.length);
  const act = (r: Recommendation) => {
    if (r.state === "no-route" || r.state === "assign") return go({ tab: "routes", intent: { from: r.from!, to: r.to, product: r.product, rate: r.rate } });
    if (r.state === "short" || r.state === "unchecked") return go({ tab: "routes", focus: `${r.route!.a}|${r.route!.b}` });
    const target = r.state === "build" ? r.build!.island : r.to;
    setState({ ...state, current: target });
    go(r.state === "build" ? { tab: "build" } : { tab: "houses" });
  };
  const total = sumPop(islands, state.dlcs);
  const capital = capitalOf(islands);
  const capPop = capital ? islandPop(capital, state.dlcs) : null;
  const routes = useMemo(() => tradeRoutes(world.flows).map((r) => routeTransport(r, state.ships).status), [world.flows, state.ships]);
  const econIslands = useMemo(() => islands.map((i) => ({ id: i.id, name: i.name, region: i.region, built: i.built })), [islands]);
  const { econ } = useApp();
  const regionCards = useMemo(() => empire.regions.map((r) => {
    const sum = regionEconomy(r, econIslands, econ);
    const list = islands.filter((i) => i.region === r);
    const pop = sumPop(list, state.dlcs);
    const ok = sum.products.length ? (sum.products.length - sum.deficit) / sum.products.length : 1;
    return { region: r, islands: list.length, pop, deficit: sum.deficit, surplus: sum.surplus, ok, products: sum.products.length };
  }), [empire.regions, econIslands, econ, islands, state.dlcs]);
  const causeLabel = (c: Recommendation["state"], n: number) => t(`cause_${c.replace("-", "_")}` as Parameters<typeof t>[0], { n });
  const causeTone = (c: Recommendation["state"]) => (c === "short" || c === "no-route" ? "danger" : c === "unchecked" ? "info" : "warn");
  const openTrade = (c?: string) => { setSection("trade"); setTab("pending"); setPairFilter(null); if (c) setOpenGroups([c]); };

  return (
    <div className="econ empire-view">
      <header className="dash-hero">
        <span className="dash-hero-icon gold"><Ico name="laurel" size={30} /></span>
        <div>
          <h1>{t("viewEmpire")}</h1>
          <p>{t("empireSub")}</p>
        </div>
      </header>
      <ViewTabs<EmpireSection> label={t("empireViews")} value={section} onChange={setSection}
        options={[{ v: "state", text: t("empireState") }, { v: "trade", text: t("empireTrade"), n: empire.recommendations.length || undefined }, { v: "plan", text: t("empirePlan"), n: (state.growth ?? []).length || undefined }]} />

      {section === "plan" && <GrowthView />}

      {section === "state" && <div className="emp-grid">
        <div className="emp-main">
        {capital && capPop && (
          <button type="button" className="card capital-card" onClick={() => { setState({ ...state, current: capital.id }); go({ tab: "houses" }); }}>
            <span className="cap-icon" aria-hidden="true"><Ico name="temple" size={30} /></span>
            <span className="cap-body">
              <span className="cap-title"><b>{capital.name}</b><span className="cap-badge">{t("capital")}</span></span>
              <span className="cap-stats">
                <span><Ico name="people" size={16} /><b>{capPop.estimated && capPop.residents ? "≈" : ""}{int(capPop.residents)}</b></span>
                <span><Icon name="houses" size={16} /><b>{int(capPop.houses)}</b></span>
              </span>
              <small>{capPop.estimated ? t("popEstimated") : t("popReal")}</small>
            </span>
            <span className="chev" aria-hidden="true"><Ico name="chev" size={18} /></span>
          </button>
        )}

        <ul className="region-cards">
          {regionCards.map((r) => (
            <li key={r.region}>
              <button type="button" className={`card region-card ${r.region.toLowerCase()}`} onClick={() => onRegion?.(r.region)}>
                <RegionCoin region={r.region} size={38} />
                <span className="rc-body">
                  <span className="rc-title"><b>{regionName(r.region, lang)}</b><span className="rc-n">{t(r.islands === 1 ? "islandsN1" : "islandsN", { n: r.islands })}</span></span>
                  <span className="rc-stats">
                    <span><Ico name="people" size={14} />{r.pop.estimated && r.pop.residents ? "≈" : ""}{int(r.pop.residents)}</span>
                    <span><Icon name="houses" size={14} />{int(r.pop.houses)}</span>
                    {r.products > 0 && <span className={r.deficit ? "down" : "up"} title={t("regionOkPct")}><Ico name="scale" size={14} />{Math.round(r.ok * 100)} %</span>}
                  </span>
                  <small>{r.products > 0 ? t("regionCardNote", { d: r.deficit, s: r.surplus }) : t("regionNoProduction")}</small>
                </span>
                <span className="chev" aria-hidden="true"><Ico name="chev" size={18} /></span>
              </button>
            </li>
          ))}
        </ul>

        <section className="dash-tiles" aria-label={t("empireGlobal")}>
          <div className="dash-tile"><span>{t("statResidents")}</span><b>{total.estimated && total.residents ? "≈" : ""}<Num value={total.residents} format={int} /></b><small>{t("islandsN", { n: islands.length })}</small></div>
          <button type="button" className={`dash-tile${empire.recommendations.length ? " warn" : " ok"}`} onClick={() => openTrade()}><span>{t("statPending")}</span><b><Num value={empire.recommendations.length} /></b><small>{t("empirePendingSub")}</small></button>
          <button type="button" className={`dash-tile${empire.shortRoutes ? " warn" : " ok"}`} onClick={() => openTrade("short")}><span>{t("statShortRoutes")}</span><b><Num value={empire.shortRoutes} /></b><small>{t("routesOfN", { n: routes.length })}</small></button>
        </section>
        {total.estimated && total.real > 0 && <p className="fine">{t("popMixedNote", { r: int(total.real) })}</p>}
        {islands.length > 1 && (
          <section className="chart-card" aria-labelledby="ep-t">
            <h2 id="ep-t" className="chart-t">{t("chartEmpirePop")}</h2>
            <HBars label={t("chartEmpirePop")} fmt={int}
              rows={islands.map((i) => ({ key: i.id, name: i.name, value: islandPop(i, state.dlcs).residents, group: i.region.toLowerCase() })).filter((r) => r.value > 0).sort((a, b) => b.value - a.value)} />
            <p className="hb-legend">{[...new Set(islands.map((i) => i.region))].map((r) => <span key={r}><i className={`hb-bar ${r.toLowerCase()}`} aria-hidden="true" />{regionName(r, lang)}</span>)}</p>
          </section>
        )}
        </div>
        <div className="emp-side">

        <section className="card dash-card" aria-labelledby="emp-att">
          <h2 id="emp-att"><Ico name="warn" size={20} /> {t("empireAttention")}</h2>
          {allGroups.length ? (
            <ul className="dash-lines">
              {allGroups.map((g) => (
                <li key={g.cause}>
                  <button type="button" className={`dash-line ${causeTone(g.cause)}`} onClick={() => openTrade(g.cause)}>
                    <span className="dl-dot" aria-hidden="true">!</span>
                    <span className="dl-text">{causeLabel(g.cause, g.list.length)}</span>
                    <Ico name="chev" size={16} />
                  </button>
                </li>
              ))}
            </ul>
          ) : <p className="fine">{t("allCovered")}</p>}
          <h3 className="dash-sub">{t("empireOpps")}</h3>
          <ul className="dash-lines">
            <li><button type="button" className="dash-line ok" onClick={() => onRegion?.(regionCards.slice().sort((a, b) => b.surplus - a.surplus)[0]?.region)}>
              <span className="dl-dot" aria-hidden="true">+</span><span className="dl-text">{t("oppSurplus", { n: empire.surplusProducts })}</span><Ico name="chev" size={16} />
            </button></li>
            {empire.covered.length > 0 && <li><button type="button" className="dash-line ok" onClick={() => { openTrade(); setTab("covered"); }}>
              <span className="dl-dot" aria-hidden="true"><Ico name="ship" size={14} /></span><span className="dl-text">{t("oppRoutesOk", { n: empire.covered.length })}</span><Ico name="chev" size={16} />
            </button></li>}
          </ul>
        </section>

        <section className="card dash-card" aria-labelledby="emp-trade">
          <h2 id="emp-trade"><Ico name="ship" size={20} /> {t("empireTradeSummary")}</h2>
          <ul className="corridors compact">
            {empire.pairs.map((p) => (
              <li key={`${p.from}>${p.to}`}>
                <button type="button" className={`corridor${p.rate > 0 ? "" : " none"}`} onClick={() => { openTrade(); setPairFilter(`${p.from}>${p.to}`); }}>
                  <span className="c-regions"><RegionCoin region={p.from} size={20} /><b>{regionName(p.from, lang)}</b><span className="arrow">→</span><RegionCoin region={p.to} size={20} /><b>{regionName(p.to, lang)}</b></span>
                  <span className="c-state">{p.rate > 0 ? <><b>{fmt(p.rate)}</b><small>t/min</small></> : <em>{t("noShipments")}</em>}</span>
                  {p.missing && <span className="c-warn"><Ico name="warn" size={14} />{t("pairMissing", { good: productName(p.missing.product)[lang], n: fmt(p.missing.rate) })}</span>}
                </button>
              </li>
            ))}
          </ul>
          {!empire.pairs.length && <p className="fine">{t("networkEmpty")}</p>}
        </section>

        <button type="button" className="card dash-boosts" onClick={() => setSection("plan")}>
          <span className="dq-ico"><Ico name="up" size={20} /></span>
          <span><b>{t("growthTitle")}</b><small>{t("growthCardSub", { n: (state.growth ?? []).length })}</small></span>
          <Ico name="chev" size={18} />
        </button>
        </div>
      </div>}

      {section === "trade" && <>
        <ul className="route-stats card" aria-label={t("empireRoutes")}>
          <li><Ico name="ship" size={22} /><b>{routes.length}</b><span>{t(routes.length === 1 ? "routesActive1" : "routesActive")}</span></li>
          <li className="up"><b>{routes.filter((s) => s === "ok").length}</b><span>{t("routesOk")}</span></li>
          <li className="warn"><b>{routes.filter((s) => s === "unchecked").length}</b><span>{t("routesUnchecked")}</span></li>
          <li className="down"><b>{routes.filter((s) => s === "short").length}</b><span>{t("routesShortN")}</span></li>
        </ul>

        <section className="card econ-card network">
          <header className="econ-head">
            <span className="head-glyph"><Ico name="temple" size={24} /></span>
            <h2>{t("tradeNetwork")}</h2>
            {empire.pairs.length > 0 && (
              <button type="button" className="link more-link" aria-pressed={map} onClick={() => setMap(!map)}><Ico name="map" size={18} /> {map ? t("hideMap") : t("seeMap")}</button>
            )}
          </header>
          {empire.pairs.length === 0 && <p className="fine">{t("networkEmpty")}</p>}
          {map && <EmpireMap />}
          <ul className="corridors">
            {empire.pairs.map((p, n) => {
              const key = `${p.from}>${p.to}`;
              const on = pairFilter === key;
              return (
                <li key={key}>
                  <button type="button" className={`corridor${on ? " on" : ""}${p.rate > 0 ? "" : " none"}`} aria-pressed={on} onClick={() => { setPairFilter(on ? null : key); setTab("pending"); }}>
                    {map && <span className="cnum" aria-hidden="true">{n + 1}</span>}
                    <span className="c-regions">
                      <RegionCoin region={p.from} size={22} /><b>{regionName(p.from, lang)}</b>
                      <span className="arrow" aria-label={t("toWord")}>→</span>
                      <RegionCoin region={p.to} size={22} /><b>{regionName(p.to, lang)}</b>
                    </span>
                    <span className="c-state">
                      {p.rate > 0
                        ? <><Ico name="ship" size={16} /><b>{fmt(p.rate)}</b><small>t/min</small></>
                        : <em>{t("noShipments")}</em>}
                    </span>
                    <span className="chev" aria-hidden="true"><Ico name="chev" size={16} /></span>
                    {p.missing && <span className="c-warn"><Ico name="warn" size={14} />{t("pairMissing", { good: productName(p.missing.product)[lang], n: fmt(p.missing.rate) })}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
          {empire.pairs.length > 0 && <p className="fine">{t("corridorHelp")}</p>}
        </section>

        <Segmented<"pending" | "covered"> label={t("recommendations")} value={tab} onChange={setTab}
          options={[["pending", `${t("pendingTab")} ${recs.length}`], ["covered", `${t("coveredTab")} ${empire.covered.length}`]]} />
        {pairFilter && <button type="button" className="link" onClick={() => setPairFilter(null)}>{t("clearFilter")}</button>}

        {tab === "pending" ? (
          groups.length ? groups.map((g) => {
            const open = openGroups.includes(g.cause) || !!pairFilter;
            return (
              <section key={g.cause} className={`rec-group ${causeTone(g.cause)}`} aria-label={causeLabel(g.cause, g.list.length)}>
                <h3 className="rec-group-t"><span className="dl-dot" aria-hidden="true">!</span>{causeLabel(g.cause, g.list.length)}</h3>
                <ul className="recs">{(open ? g.list : g.list.slice(0, GROUP_LIMIT)).map((r) => <RecCard key={r.key} r={r} nameOf={nameOf} regionOf={regionOf} onAct={() => act(r)} />)}</ul>
                {!pairFilter && g.list.length > GROUP_LIMIT && (
                  <button type="button" className="ghost-btn more-recs" onClick={() => setOpenGroups(open ? openGroups.filter((x) => x !== g.cause) : [...openGroups, g.cause])}>
                    {open ? t("showLess") : `${t("seeAll")} (${g.list.length})`}
                  </button>
                )}
              </section>
            );
          }) : <p className="fine empty-note">{t("allCovered")}</p>
        ) : (
          <ul className="recs">
            {empire.covered.map((c) => (
              <li key={`${c.a}|${c.b}`} className="rec covered">
                <div className="rhead"><Ico name="ship" size={26} /><div><b>{nameOf(c.a)} ⇄ {nameOf(c.b)}</b><small>{c.products.map((p) => productName(p)[lang]).join(", ")} · {fmt(c.rate)} t/min</small></div></div>
                <span className="state ok">{t("stTransportOk")}</span>
              </li>
            ))}
            {!empire.covered.length && <p className="fine empty-note">{t("noneCovered")}</p>}
          </ul>
        )}
        <p className="fine">{t("priorityNote")}</p>
      </>}
    </div>
  );
}

function RecCard({ r, nameOf, regionOf, onAct }: { r: Recommendation; nameOf: (id: string) => string; regionOf: (id: string) => Region | undefined; onAct: () => void }) {
  const { t, lang } = useApp();
  const fmt = useFmt();
  const { state } = useApp();
  const good = productName(r.product)[lang];
  // Regiones (con vuestros DLC) que lo fabrican, aunque aún no tengáis islas allí.
  const makers = regionsFor(state.dlcs).filter((x) => !!providerOf(x, r.product));
  const reg = (id?: string) => (id && regionOf(id) ? regionName(regionOf(id)!, lang) : "");
  const title = r.route ? `${nameOf(r.route.a)} ⇄ ${nameOf(r.route.b)}` : `${good} → ${nameOf(r.to)}`;
  const sub = r.route ? `${fmt(r.rate)} t/min` : [reg(r.to), `${fmt(r.rate)} t/min`, r.from && r.state !== "build" ? t("fromIsl", { island: nameOf(r.from), region: reg(r.from) }) : ""].filter(Boolean).join(" · ");
  const S: Record<Recommendation["state"], { label: string; cls: string; why: string; action?: string }> = {
    "no-route": { label: t("stNoRoute"), cls: "none", why: t("whyNoRoute", { from: nameOf(r.from ?? ""), n: fmt(r.offer ?? 0), to: nameOf(r.to) }), action: t("doPrepare") },
    assign: { label: t("stAssign"), cls: "assigned", why: t("whyAssign", { from: nameOf(r.from ?? ""), n: fmt(r.offer ?? 0) }), action: t("doAssign") },
    short: { label: t("stShort"), cls: "warn", why: r.route?.missing ? t("whyShortShips", { n: r.route.missing }) : t("whyShortCargo"), action: t("doAdjust") },
    unchecked: { label: t("stUnchecked"), cls: "unk", why: t("whyUnchecked"), action: t("doComplete") },
    build: { label: t("stBuild"), cls: "build", why: r.build ? t("whyBuild", { island: nameOf(r.build.island), k: r.build.count, name: (r.build.count === 1 ? buildings[r.build.building].name : buildings[r.build.building].plural)[lang].toLowerCase() }) : "", action: r.build ? t("doBuild", { island: nameOf(r.build.island) }) : undefined },
    "no-provider": { label: t("stNoProvider"), cls: "build", why: makers.length ? t("whyNoIslandThere", { region: makers.map((x) => regionName(x, lang)).join(", ") }) : t("whyNoProvider"), action: t("doHouses") },
  };
  const s = S[r.state];
  return (
    <li className="rec">
      <div className="rhead">{r.route ? <Ico name="ship" size={30} /> : <ProductIcon product={r.product} fallback="ship" size={34} />}<div><b>{title}</b><small>{sub}</small></div></div>
      <span className={`state ${s.cls}`}>{s.label}</span>
      <p>{s.why}</p>
      {s.action && <button type="button" className="primary" onClick={onAct}>{s.action}</button>}
    </li>
  );
}

/**
 * Mapa comercial: una moneda por región y, para cada sentido, un carril recto con su flecha.
 * Cada sentido va a la derecha de su marcha, así ida y vuelta nunca se pisan. El número del carril
 * es el de la lista de debajo, donde están las cifras: el mapa solo enseña quién envía a quién.
 */
function EmpireMap() {
  const { empire, lang, t } = useApp();
  const regs = empire.regions;
  const POS: Record<string, [number, number]> = { Latium: [62, 58], Albion: [278, 58], Aegyptus: [170, 178] };
  const R = 30, LANE = 7;
  return (
    <figure className="emap-wrap">
      <svg className="emap" viewBox="0 0 340 222" role="img" aria-label={t("mapAria")}>
        <defs>
          <marker id="em-a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0 10 5 0 10z" fill="var(--bronze)" /></marker>
          <marker id="em-w" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0 10 5 0 10z" fill="var(--danger)" /></marker>
        </defs>
        {empire.pairs.map((p, n) => {
          const a = POS[p.from], b = POS[p.to];
          if (!a || !b) return null;
          const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
          const ux = dx / d, uy = dy / d, nx = -uy, ny = ux; // derecha de la marcha
          const x1 = a[0] + ux * (R + 6) + nx * LANE, y1 = a[1] + uy * (R + 6) + ny * LANE;
          const x2 = b[0] - ux * (R + 8) + nx * LANE, y2 = b[1] - uy * (R + 8) + ny * LANE;
          const bx = (x1 + x2) / 2 + nx * 13, by = (y1 + y2) / 2 + ny * 13;
          const none = p.rate <= 0;
          return (
            <g key={`${p.from}>${p.to}`} className={none ? "lane none" : "lane"}>
              <line x1={x1} y1={y1} x2={x2} y2={y2} strokeDasharray={none ? "5 5" : undefined} markerEnd={`url(#${none ? "em-w" : "em-a"})`} />
              <circle cx={bx} cy={by} r="10" className="badge" />
              <text x={bx} y={by + 4} textAnchor="middle" className="bn">{n + 1}</text>
            </g>
          );
        })}
        {regs.map((r) => POS[r] && (
          <g key={r} transform={`translate(${POS[r][0]} ${POS[r][1]})`}>
            <circle r={R} className={`mc ${r.toLowerCase()}`} />
            <text y="4" textAnchor="middle" className="mr">{regionName(r, lang)}</text>
          </g>
        ))}
      </svg>
      <figcaption className="emap-legend">
        <span><svg width="26" height="8" aria-hidden="true"><line x1="0" y1="4" x2="26" y2="4" stroke="var(--bronze)" strokeWidth="2.5" /></svg>{t("legendShip")}</span>
        <span><svg width="26" height="8" aria-hidden="true"><line x1="0" y1="4" x2="26" y2="4" stroke="var(--danger)" strokeWidth="2" strokeDasharray="5 4" /></svg>{t("legendNone")}</span>
      </figcaption>
    </figure>
  );
}
