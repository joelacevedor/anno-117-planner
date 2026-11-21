import { useEffect, useMemo, useState } from "react";
import { chainById, productName, providerOf } from "../data/catalog";
import { perFinal } from "../core/plan";
import { mergeFlows, routeGaps, tradeRoutes, type MergedFlow, type RouteGap } from "../core/routes";
import { nice } from "../i18n";
import { useApp, type RouteIntent } from "./context";
import { SplitBars } from "./Charts";
import { proposeParts, routeTransport } from "../core/economy";
import { sourcesOf } from "../core/supply";
import { Icon } from "./Icons";
import { FilterTabs, NumberField, PageHero, RegionChip, Stepper, UiIcon } from "./parts";
import { DEFAULT_CAPACITY, assignBoat, boatOf, boatsIn, perShipDeadline, planLeg, shipsNeeded } from "../core/ships";
import { ProductIcon } from "./Emblems";
import { CircuitsPanel } from "./Circuits";
import { planCircuit } from "../core/circuits";

type View = "route" | "island" | "gaps" | "circuits";
const VIEW_KEY = "anno117-routes-view";

export function RoutesScreen({ intent, focus: focusRoute }: { intent?: RouteIntent; focus?: string } = {}) {
  const { state, world, t, lang, go, setState, wide } = useApp();
  const [done, setDone] = useState<RouteIntent | null>(null);
  // Desde Imperio: abrir la ruta indicada (vista por ruta, sin filtro) y llevarla a la vista.
  useEffect(() => {
    if (!focusRoute) return;
    const el = document.getElementById(`route-${focusRoute}`);
    el?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [focusRoute]);
  const proposal = intent && !done && (
    <RouteProposal intent={intent} onDone={() => { setDone(intent); go({ tab: "routes", focus: [intent.from, intent.to].sort().join("|") }); }} />
  );
  const doneNote = done && (
    <p className="msg" role="status">{t("proposalDone", { from: state.islands.find((i) => i.id === done.from)?.name ?? "?", to: state.islands.find((i) => i.id === done.to)?.name ?? "?" })}</p>
  );
  const ships = state.ships;
  const setShips = (patch: Partial<typeof ships>) => setState({ ...state, ships: { ...ships, ...patch } });
  const setTime = (key: string, min: number) => {
    const times = { ...ships.times };
    if (min > 0) times[key] = Math.min(600, min); else delete times[key];
    setShips({ times });
  };
  const tons = (n: number) => `${Math.round(n).toLocaleString(lang)} t`;
  const fmtMin = (m: number) => (m >= 120 ? `${nice(Math.round(m / 6) / 10, lang)} h` : `${Math.max(1, Math.round(m))} min`);
  const setLoad = (k: string, v: number) => {
    const loads = { ...ships.loads };
    if (v > 0) loads[k] = v; else delete loads[k];
    setShips({ loads });
  };
  const [view, setView] = useState<View>(() => { if (focusRoute) return "route"; try { const v = localStorage.getItem(VIEW_KEY); return v === "island" || v === "circuits" ? v : "route"; } catch { return "route"; } });
  /** Escritorio: ruta abierta en el panel de detalle. */
  const [sel, setSel] = useState<string | null>(focusRoute ?? null);
  const [focus, setFocus] = useState<string | null>(null);
  const [status, setStatus] = useState<"all" | "short" | "unchecked" | "ok">("all");
  // Las rutas se ven como lista; se abre la que se toca (o la que llega desde Imperio).
  const [opened, setOpened] = useState<Set<string>>(() => new Set(focusRoute ? [focusRoute] : []));

  const routes = useMemo(() => tradeRoutes(world.flows), [world.flows]);
  const merged = useMemo(() => mergeFlows(world.flows), [world.flows]);
  const gaps = useMemo(() => routeGaps(world), [world]);
  const byId = Object.fromEntries(state.islands.map((i) => [i.id, i]));
  const me = state.session?.player;
  const name = (id: string) => byId[id]?.name ?? "?";
  const rate = (r: number) => `${nice(Math.round(r * 10) / 10, lang)} ${t("perMinUnit")}`;
  const pname = (p: string) => productName(p)[lang];
  const mine = (id: string) => state.mode !== "versus" || !me || !byId[id]?.owner || byId[id].owner === me;
  const dot = (id: string) => (
    <span className={`who${mine(id) ? "" : " friend"}`} title={state.mode === "versus" ? byId[id]?.owner : undefined} aria-hidden="true" />
  );
  const total = world.flows.reduce((s, f) => s + f.rate, 0);
  const flowRows = useMemo(() => {
    const m = new Map<string, { a: number; b: number }>();
    for (const f of world.flows) {
      if (f.from === f.to || !(f.rate > 0)) continue;
      const o = m.get(f.from) ?? { a: 0, b: 0 }; o.a += f.rate; m.set(f.from, o);
      const d = m.get(f.to) ?? { a: 0, b: 0 }; d.b += f.rate; m.set(f.to, d);
    }
    return [...m].map(([id, v]) => ({ key: id, name: byId[id]?.name ?? "?", ...v })).sort((x, y) => (y.a + y.b) - (x.a + x.b));
  }, [world.flows, byId]);

  const pickView = (v: View) => { setView(v); try { localStorage.setItem(VIEW_KEY, v); } catch { /* opcional */ } };
  const toggle = (key: string) => setOpened((s) => { const n = new Set(s); if (n.has(key)) n.delete(key); else n.add(key); return n; });

  /** Lleva a donde se arregla: la obra de la isla (casas) o la cadena que trae el producto. */
  const fix = (g: RouteGap) => {
    const isl = byId[g.to];
    if (!isl) return;
    setState({ ...state, current: g.to });
    if (g.kind === "cantMake") {
      const b = providerOf(isl.region, g.product);
      const chain = world.plans[g.to]?.chains.map((c) => chainById[c.chainId]).find((c) => c && b && b in perFinal(c));
      if (chain) return go({ tab: "chains", chain: chain.id });
    }
    go({ tab: "build" });
  };

  if (state.islands.length < 2 || (routes.length === 0 && gaps.length === 0 && !proposal)) {
    return (
      <div className="routes-screen">
        <header className="screen-head">
          <h1>{t("routesTitle")}</h1>
          <p>{t("routesSub")}</p>
        </header>
        <div className="empty card">
          <Icon name="routes" size={48} />
          <p>{state.islands.length < 2 ? t("routesNeedIslands") : t("routesEmpty")}</p>
          <button type="button" className="primary" onClick={() => go(state.islands.length < 2 ? { tab: "manage" } : { tab: "chains" })}>
            {state.islands.length < 2 ? t("tabIslands") : t("tabChains")}
          </button>
        </div>
      </div>
    );
  }

  const transport = Object.fromEntries(routes.map((r) => [`${r.a}|${r.b}`, routeTransport(r, ships)]));
  const shortRoutes = Object.values(transport).filter((x) => x.status === "short").length;
  const nOf = (st: string) => Object.values(transport).filter((x) => x.status === st).length;
  const RANK = { short: 0, unchecked: 1, ok: 2 } as const;
  // Primero las que fallan, luego las que faltan por revisar y al final las que van bien.
  const visibleRoutes = routes
    .filter((r) => (!focus || r.a === focus || r.b === focus) && (status === "all" || transport[`${r.a}|${r.b}`].status === status))
    .sort((x, y) => RANK[transport[`${x.a}|${x.b}`].status] - RANK[transport[`${y.a}|${y.b}`].status] || y.total - x.total);
  const connected = (id: string) => !focus || id === focus || world.flows.some((f) => (f.from === focus && f.to === id) || (f.to === focus && f.from === id));
  const islands = state.islands.filter((i) => connected(i.id));

  const byCircuit = (key: string) => {
    const [x, y] = key.split("|");
    return (ships.circuits ?? []).filter((c) => planCircuit(c).deliveries.some((d) => (d.from === x && d.to === y) || (d.from === y && d.to === x))).map((c) => c.name);
  };
  const card = (r: (typeof routes)[number], i: number, mode?: "list" | "full") => {
            let { a, b, ab, ba } = r;
            if (focus === b) [a, b, ab, ba] = [b, a, ba, ab];
            const key = `${r.a}|${r.b}`;
            const open = mode === "full" ? true : mode === "list" ? false : opened.has(key);
            const tr = transport[key];
            const products = [...ab, ...ba];
            const cross = byId[a]?.region !== byId[b]?.region;
            const other = !mine(a) ? byId[a]?.owner : !mine(b) ? byId[b]?.owner : undefined;
            const T = ships.times[key] ?? 0;
            const cap = ships.capacity || DEFAULT_CAPACITY;
            const loadKey = (from: string, product: string) => `${key}|${from}|${product}`;
            const fixedFor = (from: string) =>
              Object.fromEntries(Object.entries(ships.loads).filter(([k]) => k.startsWith(`${key}|${from}|`)).map(([k, v]) => [k.split("|").pop()!, v]));
            const allKeys = [...ab.map((x) => loadKey(a, x.product)), ...ba.map((x) => loadKey(b, x.product))];
            const groups = boatsIn(ships.boats, allKeys);
            const multi = groups.length > 1;
            const boats = groups.map((n) => {
              const inBoat = (from: string) => (x: { product: string }) => boatOf(ships.boats, loadKey(from, x.product)) === n;
              const capKey = `${key}#${n}`;
              const c = ships.caps[capKey] || cap;
              const legAB = planLeg(ab.filter(inBoat(a)), c, fixedFor(a));
              const legBA = planLeg(ba.filter(inBoat(b)), c, fixedFor(b));
              const deadline = Math.min(legAB.deadline, legBA.deadline);
              const limiting = [...legAB.loads, ...legBA.loads].find((x) => x.minutes === deadline);
              const count = ships.counts[capKey] ?? 1;
              return { n, capKey, c, legAB, legBA, deadline, limiting, count, perShip: perShipDeadline(deadline, count), nShips: shipsNeeded(T, deadline) };
            });
            const tripLine = (bt: { count: number; nShips: number }, cls: string) =>
              bt.count >= bt.nShips
                ? <p className={`${cls} ok`}>{bt.count > 1 ? t("tripOk", { k: bt.count }) : t("shipsOne2")}</p>
                : <p className={`${cls} short`}>{t("tripShort", { n: bt.nShips, k: bt.count })}</p>;
            const pick = (from: string, product: string) => {
              if (allKeys.length < 2) return null;
              const k = loadKey(from, product);
              const cur = boatOf(ships.boats, k);
              const alone = allKeys.filter((x) => boatOf(ships.boats, x) === cur).length === 1;
              return (
                <select className="boat-pick" value={cur} aria-label={t("boatOf", { good: pname(product) })}
                  onChange={(e) => setShips(assignBoat({ boats: ships.boats, caps: ships.caps, counts: ships.counts }, key, allKeys, k, Number(e.target.value)))}>
                  {groups.map((n, i) => <option key={n} value={n}>{t("boatN", { n: i + 1 })}</option>)}
                  {!alone && <option value={groups[groups.length - 1] + 1}>{t("boatNew")}</option>}
                </select>
              );
            };
            const side = (from: string, to: string, leg: ReturnType<typeof planLeg>, c: number) =>
              leg.loads.length > 0 && (
                <div className="route-dir">
                  <h3>{name(from)} → {name(to)}<span className={`trip-total${leg.over ? " over" : ""}`}>{tons(leg.total)} / {tons(c)}</span></h3>
                  <ul>{leg.loads.map((x) => (
                    <li key={x.product}>
                      <span className="gname"><ProductIcon product={x.product} fallback="ship" size={28} /><span className="gtext">{pname(x.product)}{pick(from, x.product)}</span></span>
                      <span className="cargo">
                        <span className={`cargo-t${x.fixed ? " fixed" : ""}`}>
                          <NumberField value={x.fixed ? Math.round(x.load) : 0} placeholder={String(Math.round(x.load))} onChange={(v) => setLoad(loadKey(from, x.product), v)} max={9999} label={`${t("cargoOf", { good: pname(x.product) })}: ${name(from)} → ${name(to)}`} />
                          <span>t</span>
                        </span>
                        <small>{t("lasts", { m: fmtMin(x.minutes) })} · {rate(x.rate)}</small>
                      </span>
                    </li>
                  ))}</ul>
                  {leg.over && <p className="fine warn">{t("cargoOver")}</p>}
                </div>
              );
            return (
              <article id={mode === "full" ? `route-detail-${key}` : `route-${key}`} className={`route card${open ? "" : " closed"}${focusRoute === key && mode !== "full" ? " focused" : ""}${mode === "full" ? " detail" : ""}`} key={key} style={{ ["--i" as string]: Math.min(i, 12) }}>
                <button type="button" className="route-top" aria-expanded={mode === "list" ? undefined : open} aria-current={mode === "list" && selRoute && `${selRoute.a}|${selRoute.b}` === key ? "true" : undefined}
                  onClick={() => (mode === "list" ? setSel(key) : mode === "full" ? undefined : toggle(key))}>
                  <span className="ship"><Icon name="routes" size={26} /></span>
                  <span className="pair">
                    <span>{dot(a)}{name(a)}</span><span className="x" aria-label={t("andBack")}>⇄</span><span>{dot(b)}{name(b)}</span>
                    {cross && <span className="tag cross">{t("crossRegion")}</span>}
                    {other && <span className="tag friend">{t("withPlayer", { name: other })}</span>}
                  </span>
                  <span className="load"><b>{nice(Math.round(r.total * 10) / 10, lang)}</b>{t("perMinUnit")}<span className="chev" aria-hidden="true">▾</span></span>
                  {!open && (
                    <span className="route-sum">
                      <span className="route-goods" aria-label={products.map((x) => pname(x.product)).join(", ")}>
                        {products.slice(0, 6).map((x, k) => <ProductIcon key={k} product={x.product} fallback="ship" size={24} />)}
                        {products.length > 6 && <small>+{products.length - 6}</small>}
                      </span>
                      <span className="route-ships">{t(boats.reduce((n, bt) => n + bt.count, 0) === 1 ? "shipsN1" : "shipsN", { n: boats.reduce((n, bt) => n + bt.count, 0) })}</span>
                      <span className={`need-pill ${tr.status === "short" ? "short" : tr.status === "ok" ? "covered" : ""}`}>
                        {tr.status === "short" ? (tr.missing > 0 ? t("routeMissingShips", { n: tr.missing }) : t("routeOver")) : tr.status === "ok" ? t("routeOk") : t("routeUnchecked")}
                      </span>
                    </span>
                  )}
                </button>
                {open && <>
                  {byCircuit(key).length > 0 && <p className="fine circ-note"><Icon name="routes" size={16} /> {t("routeByCircuit", { names: byCircuit(key).join(", ") })}</p>}
                  {boats.map((bt, bi) => (
                    <section className={`boat${multi ? " multi" : ""}`} key={bt.n} aria-label={multi ? t("boatN", { n: bi + 1 }) : undefined}>
                      <div className="boat-head">
                        {multi && <b>{t("boatN", { n: bi + 1 })}</b>}
                        <div className="boat-count">
                          <span>{t("boatCount")}</span>
                          <Stepper size="sm" value={bt.count} max={50} unit="" lessLabel={`− ${t("boatCountOf", { route: t("boatN", { n: bi + 1 }) })}`} moreLabel={`+ ${t("boatCountOf", { route: t("boatN", { n: bi + 1 }) })}`}
                            label={t("boatCountOf", { route: t("boatN", { n: bi + 1 }) })}
                            onChange={(v) => { const counts = { ...ships.counts }; if (v > 1) counts[bt.capKey] = Math.min(50, v); else delete counts[bt.capKey]; setShips({ counts }); }} />
                        </div>
                        <label>
                          <span>{t("boatCarries")}</span>
                          <NumberField value={ships.caps[bt.capKey] ?? 0} placeholder={String(cap)} max={100000} label={`${t("boatCarries")} · ${t("boatN", { n: bi + 1 })}`}
                            onChange={(v) => { const caps = { ...ships.caps }; if (v > 0) caps[bt.capKey] = v; else delete caps[bt.capKey]; setShips({ caps }); }} />
                          <span>t</span>
                        </label>
                      </div>
                      {Number.isFinite(bt.deadline) && (
                        <p className="trip-deadline">
                          {t(bt.count > 1 ? "mustReturnN" : "mustReturn", { m: fmtMin(bt.perShip) })}
                          {bt.count > 1 && <small>{t("arrivesEvery", { k: bt.count, m: fmtMin(bt.deadline) })}</small>}
                          {bt.limiting && <small>{t("limitedBy", { good: pname(bt.limiting.product).toLowerCase() })}</small>}
                        </p>
                      )}
                      {side(a, b, bt.legAB, bt.c)}{side(b, a, bt.legBA, bt.c)}
                      {T > 0 && multi && tripLine(bt, "trip-ships boat-ships")}
                    </section>
                  ))}
                  <details className="trip-more" open={T > 0}>
                    <summary>{t("knowTrip")}</summary>
                    <div className="trip">
                    <label>
                      <span>{t("roundTrip")}</span>
                      <NumberField value={T} onChange={(v) => setTime(key, v)} max={600} label={`${t("roundTrip")}: ${name(a)} – ${name(b)}`} />
                      <span>min</span>
                    </label>
                    {T > 0 && !multi && tripLine(boats[0], "trip-ships")}
                    {T > 0 && multi && <p className="fine">{t("shipsPerRoute")}</p>}
                    </div>
                  </details>
                </>}
              </article>
            );
  };
  const selRoute = wide && view === "route" ? (visibleRoutes.find((r) => `${r.a}|${r.b}` === sel) ?? visibleRoutes[0]) : undefined;
  // Notas de un movimiento: lo lleva un circuito, llega sin demanda (almacén) o no está garantizado.
  const flowNote = (f: MergedFlow, dir: "in" | "out") => <>
    {f.circuit && <> · {t("flowCircuit")}</>}
    {dir === "in" && f.stored > 0.05 && <> · {t("flowStored", { x: rate(f.stored) })}</>}
    {f.circuit === "short" && <b className="flow-warn"> · {t("flowUnconfirmed")}</b>}
  </>;
  const islandCards = (
    <>{islands.map((isl, i) => {
            const inn = merged.filter((f) => f.to === isl.id);
            const out = merged.filter((f) => f.from === isl.id);
            const own = gaps.filter((g) => g.to === isl.id);
            const deps = new Set(out.map((f) => f.to)).size;
            return (
              <article className="isl-io card" key={isl.id} style={{ ["--i" as string]: Math.min(i, 12) }}>
                <div className="isl-io-top">
                  <h3>{dot(isl.id)}{isl.name} <RegionChip region={isl.region} /></h3>
                  <span className="deps">{deps ? t(deps === 1 ? "dependsOne" : "dependsMany", { n: deps }) : t("dependsNone")}</span>
                </div>
                <div className="io">
                  <div>
                    <h4>{t("receivesShort")}</h4>
                    {inn.map((f) => <p key={f.product + f.from}>{pname(f.product)} · {rate(f.rate)}<small>{t("fromIsland", { island: name(f.from) })}{flowNote(f, "in")}</small></p>)}
                    {own.map((g, k) => <p key={"g" + k} className="gap">{pname(g.product)} · {rate(g.rate)}<small>{t("noRoute")}</small></p>)}
                    {!inn.length && !own.length && <p className="none">{t("nothing")}</p>}
                  </div>
                  <div>
                    <h4>{t("sendsShort")}</h4>
                    {out.map((f) => <p key={f.product + f.to}>{pname(f.product)} · {rate(f.rate)}<small>{t("toIsland", { island: name(f.to) })}{flowNote(f, "out")}</small></p>)}
                    {!out.length && <p className="none">{t("nothing")}</p>}
                  </div>
                </div>
              </article>
            );
          })}</>
  );
  return (
    <div className="routes-screen">
      <PageHero title={t("routesTitle")} sub={t("routesSub")} icon={<Icon name="routes" size={30} />} />
      <ul className="route-stats card" aria-label={t("routesSummary")}>
        <li><Icon name="routes" size={22} /><b>{routes.length}</b><span>{t(routes.length === 1 ? "routesActive1" : "routesActive")}</span></li>
        <li className="up"><b>{nOf("ok")}</b><span>{t("routesOk")}</span></li>
        <li className="warn"><b>{nOf("unchecked")}</b><span>{t("routesUnchecked")}</span></li>
        <li className="down"><b>{shortRoutes}</b><span>{t("routesShortN")}</span></li>
      </ul>
      <header className="routes-head">
        <p className="fine">{t("movingTotal", { x: nice(Math.round(total * 10) / 10, lang) })}</p>
        {flowRows.length > 1 && (
          <section className="chart-card" aria-labelledby="flowc-t">
            <h2 id="flowc-t" className="chart-t">{t("chartFlowsTitle")}</h2>
            <SplitBars rows={flowRows} left={t("chartSends")} right={t("chartGets")} fmt={rate} label={t("chartFlowsTitle")} />
          </section>
        )}
        <label className="ship-cap">
          <Icon name="routes" size={20} />
          <span>{t("shipCapacity")}</span>
          <NumberField value={ships.capacity || DEFAULT_CAPACITY} onChange={(v) => setShips({ capacity: v })} max={100000} label={t("shipCapacity")} />
          <span>t</span>
        </label>
      </header>

      {proposal}
      {doneNote}

      <FilterTabs<View> label={t("routesView")} value={view} onChange={pickView}
        options={[{ v: "route", text: t("byRoute"), n: routes.length }, { v: "island", text: t("byIsland") }, { v: "circuits", text: t("circuitsTab"), n: (ships.circuits ?? []).length || undefined }, ...(gaps.length ? [{ v: "gaps" as View, text: t("noRouteTab"), n: gaps.length, tone: "warn" as const }] : [])]} />

      {view === "gaps" && gaps.length > 0 && (
        <section className="gaps" aria-labelledby="gaps-t">
          <h2 id="gaps-t">{t("gapsTitle", { n: gaps.length })}</h2>
          {gaps.map((g, i) => (
            <div className="gap-row" key={`${g.kind}-${g.product}-${g.to}-${i}`}>
              <strong className="gname"><ProductIcon product={g.product} fallback="ship" size={30} />{pname(g.product)} → {name(g.to)} <span>{rate(g.rate)}</span></strong>
              <small>{g.kind === "noSource" ? t("gapNoSource") : t("gapCantMake", { island: name(g.from) })}</small>
              <button type="button" onClick={() => fix(g)}>{t("gapFix")}</button>
            </div>
          ))}
        </section>
      )}


      {view === "route" && (
        <FilterTabs<typeof status> label={t("routesByStatus")} value={status} onChange={setStatus}
          options={[{ v: "all", text: t("filterAll"), n: routes.length }, { v: "short", text: t("routesShortTab"), n: shortRoutes, tone: "danger" },
            { v: "unchecked", text: t("routesUncheckedTab"), n: nOf("unchecked"), tone: "warn" }, { v: "ok", text: t("routesOkTab"), n: nOf("ok"), tone: "ok" }]} />
      )}
      {view !== "gaps" && view !== "circuits" && <div className="route-filter" role="group" aria-label={t("filterIsland")}>
        <button type="button" aria-pressed={!focus} onClick={() => setFocus(null)}>{t("all")}</button>
        {state.islands.map((i) => (
          <button type="button" key={i.id} aria-pressed={focus === i.id} onClick={() => setFocus(focus === i.id ? null : i.id)}>
            {dot(i.id)}{i.name}
          </button>
        ))}
      </div>}

      {view === "route" ? (
        <div className="route-list">
          {visibleRoutes.length === 0 && <p className="fine">{t("noRoutesFor", { island: name(focus ?? "") })}</p>}
          {wide && selRoute ? (
            <div className="routes-md">
              <div className="routes-md-list" role="list">{visibleRoutes.map((r, i) => card(r, i, "list"))}</div>
              <div className="routes-md-detail">{card(selRoute, 0, "full")}</div>
            </div>
          ) : visibleRoutes.map((r, i) => card(r, i))}
        </div>
      ) : view === "circuits" ? (
        <CircuitsPanel />
      ) : view === "island" ? (
        <div className="route-list">
          {islandCards}
        </div>
      ) : null}
      <p className="fine">{t("routesHint")}</p>
    </div>
  );
}

/**
 * Ruta propuesta desde Imperio: enseña lo que llegaría con el reparto real (partes 1–9) y no guarda nada
 * hasta «Confirmar el origen». Cancelar o volver no cambia la partida.
 */
function RouteProposal({ intent, onDone }: { intent: RouteIntent; onDone: () => void }) {
  const { state, econ, setSupplyFor, t, lang, go } = useApp();
  const from = state.islands.find((i) => i.id === intent.from);
  const to = state.islands.find((i) => i.id === intent.to);
  if (!from || !to) return null;
  const good = productName(intent.product)[lang];
  const x = econ.find((e) => e.island === to.id && e.product === intent.product);
  const offer = econ.find((e) => e.island === from.id && e.product === intent.product)?.saldo ?? intent.rate;
  const total = Math.max(intent.rate, x?.consume ?? intent.rate);
  // Lo que ya llega (o se hace aquí, si la región lo fabrica): se conserva su proporción.
  const current = { ...sourcesOf(to.id, to.supplies, intent.product) };
  if (!providerOf(to.region, intent.product)) delete current[to.id];
  const { parts, actual } = proposeParts(current, from.id, intent.rate, total);
  const partsText = Object.keys(parts).length > 1 ? Object.entries(parts).map(([id, n]) => `${state.islands.find((i) => i.id === id)?.name ?? "?"} ${n}`).join(" : ") : "";
  const cap = state.ships.capacity || DEFAULT_CAPACITY;
  const leg = planLeg([{ product: intent.product, rate: actual }], cap);
  const r1 = (n: number) => nice(Math.round(n * 10) / 10, lang);
  const mins = (m: number) => (m >= 120 ? `${r1(m / 60)} h` : `${Math.max(1, Math.round(m))} min`);
  return (
    <article className="proposal card" aria-label={t("proposalTag")}>
      <span className="tagp">{t("proposalTag")}</span>
      <div className="ptitle"><RegionChip region={from.region} /><b>{from.name}</b><span className="arrow" aria-hidden="true">→</span><RegionChip region={to.region} /><b>{to.name}</b></div>
      <div className="pline">
        <ProductIcon product={intent.product} fallback="ship" size={32} />
        <div><b>{good} · {r1(intent.rate)} {t("perMinUnit")}</b><small>{t("proposalFree", { from: from.name, n: r1(offer) })}</small></div>
      </div>
      {partsText && <p className="fine">{t("proposalParts", { parts: partsText, n: r1(actual), from: from.name })}</p>}
      {Number.isFinite(leg.deadline) && (
        <p className="trip-deadline">
          {t("mustReturn", { m: mins(leg.deadline) })}
          <small>{t("proposalLoad", { cap: `${Math.round(cap)} t`, load: `${Math.round(leg.loads[0].load)} t`, good: good.toLowerCase(), m: mins(leg.deadline) })}</small>
        </p>
      )}
      <p className="fine">{t("proposalNote", { from: from.name, good: good.toLowerCase(), to: to.name })}</p>
      <div className="row-actions wrap">
        <button type="button" className="primary" onClick={() => { setSupplyFor(to.id, intent.product, parts); onDone(); }}>{t("proposalConfirm")}</button>
        <button type="button" onClick={() => go({ tab: "islands" })}>{t("cancel")}</button>
      </div>
      <button type="button" className="link" onClick={() => go({ tab: "islands" })}>‹ {t("proposalBack")}</button>
    </article>
  );
}
