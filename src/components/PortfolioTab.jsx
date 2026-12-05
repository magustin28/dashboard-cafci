import { useState } from "react";
import InformeModal from "./InformeModal";
import { useAuth } from "../context/useAuth";
import { fmtMoney } from "../lib/utils";
import { claseSigno, fechaCorta, moneda } from "../lib/format";
import { filtrarCartera, enriquecerCartera, dividirTenencias, resumenCartera } from "../lib/portfolio";
import { PctCell, MonBadge, MoneyCell, VActualCell, CnvCell } from "./TableCells";
import ConfirmDialog from "./ConfirmDialog";
import Select from "./Select";
import { IconX, IconSearch, IconFileText, IconChartColumn, IconChartLine, IconChartPie, IconInfo, IconTrash2, IconAlertTriangle } from "./Icons";

export default function PortfolioTab({
  raw,
  apiFecha,
  refs,
  onOpenSuscripcion,
  onOpenRescate,
  onOpenHistorial,
  onFondoClick,
  onVerEvolucion,
  onVerCartera,
}) {
  const { portfolio, deleteSuscripcion } = useAuth();
  const [subTab, setSubTab] = useState("actual");
  const [q, setQ] = useState("");
  const [showInforme, setShowInforme] = useState(false);
  const [filterMoneda, setFilterMoneda] = useState("");
  // Confirmación de borrado: { mensaje, onConfirm } | null. El diálogo es ConfirmDialog, el mismo
  // que usa HistorialModal.
  const [confirm, setConfirm] = useState(null);
  const hasFilters = q || filterMoneda;
  const clearFilters = () => {
    setQ("");
    setFilterMoneda("");
  };

  // Filtros, agrupación y cálculos: lib/portfolio.js (funciones puras, probadas aparte).
  const portfolioFiltered = filtrarCartera(portfolio, { q, moneda: filterMoneda });
  const enriched = enriquecerCartera(portfolioFiltered, raw, apiFecha);

  // Split actual vs histórico (un item por fondo) y totales para las tarjetas KPI.
  const { actual: enrichedActual, historico: enrichedHistorico } = dividirTenencias(enriched);
  const enrichedView = subTab === "actual" ? enrichedActual : enrichedHistorico;

  const { totalARS, totalUSD, vARS, vUSD, rendARS, rendUSD, rendARSpct, rendUSDpct, clsARS, clsUSD } = resumenCartera(enrichedActual);

  const confirmDelete = (item) => {
    const n = item._suscripciones?.length || 1;
    const msg =
      n > 1
        ? `¿Eliminar "${item.fondo_nombre}" del portafolio? Se eliminarán ${n} suscripciones. Esta acción es irreversible.`
        : `¿Eliminar "${item.fondo_nombre}" del portafolio? Esta acción es irreversible.`;
    setConfirm({
      mensaje: msg,
      onConfirm: () => {
        const ids = item._suscripciones?.map((s) => s.id) || [item.id];
        ids.forEach((id) => deleteSuscripcion(id));
      },
    });
  };

  return (
    <>
      {/* KPIs */}
      <div className="kpis">
        <div className="kpi">
          <div className="kpi-bar c"></div>
          <div className="kpi-label">Posiciones</div>
          <div className="kpi-val c">{enrichedActual.length}</div>
          <div className="kpi-sub">fondos en cartera</div>
        </div>
        {totalARS > 0 && (
          <div className="kpi">
            <div className="kpi-bar c"></div>
            <div className="kpi-label">Invertido ARS</div>
            <div className="kpi-val c kpi-val-lg">{fmtMoney(totalARS, "ARS")}</div>
            <div className="kpi-sub">costo de compra</div>
          </div>
        )}
        {rendARS !== 0 && vARS > 0 && (
          <div className="kpi">
            <div className={`kpi-bar ${clsARS}`}></div>
            <div className="kpi-label">Rendimiento ARS</div>
            <div className={`kpi-val ${clsARS} kpi-val-lg`}>
              {rendARS > 0 ? "+" : ""}
              {fmtMoney(rendARS, "ARS")}
            </div>
            <div className="kpi-sub">{rendARSpct !== null ? (rendARSpct > 0 ? "+" : "") + rendARSpct.toFixed(2) + "% sobre costo" : ""}</div>
          </div>
        )}
        {totalUSD > 0 && (
          <div className="kpi">
            <div className="kpi-bar c"></div>
            <div className="kpi-label">Invertido USD</div>
            <div className="kpi-val c kpi-val-lg">{fmtMoney(totalUSD, "USD")}</div>
            <div className="kpi-sub">costo de compra</div>
          </div>
        )}
        {rendUSD !== 0 && vUSD > 0 && (
          <div className="kpi">
            <div className={`kpi-bar ${clsUSD}`}></div>
            <div className="kpi-label">Rendimiento USD</div>
            <div className={`kpi-val ${clsUSD} kpi-val-lg`}>
              {rendUSD > 0 ? "+" : ""}
              {fmtMoney(rendUSD, "USD")}
            </div>
            <div className="kpi-sub">{rendUSDpct !== null ? (rendUSDpct > 0 ? "+" : "") + rendUSDpct.toFixed(2) + "% sobre costo" : ""}</div>
          </div>
        )}
      </div>

      {/* Sub-pestañas (estilos en styles/portfolio.css: .subtabs / .subtab) */}
      <div className="subtabs">
        <button className={`subtab${subTab === "actual" ? " on" : ""}`} onClick={() => setSubTab("actual")}>
          Tenencia Actual {enrichedActual.length > 0 && <span className="subtab-n">({enrichedActual.length})</span>}
        </button>
        <button className={`subtab${subTab === "historico" ? " on" : ""}`} onClick={() => setSubTab("historico")}>
          Tenencia Histórica {enrichedHistorico.length > 0 && <span className="subtab-n">({enrichedHistorico.length})</span>}
        </button>
      </div>

      {/* Filter bar */}
      <div className="filter-bar">
        <div className="search-wrap">
          <span className="search-icon">
            <IconSearch size={14} />
          </span>
          <input type="search" placeholder="Buscar fondo…" autoComplete="off" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        {/* Mismo Select que la barra de filtros principal (components/Select.jsx): flecha de Lucide
            en lugar de la nativa del navegador. */}
        <Select value={filterMoneda} onChange={(e) => setFilterMoneda(e.target.value)} ariaLabel="Moneda">
          <option value="">Todas las monedas</option>
          <option value="ARS">ARS — Pesos</option>
          <option value="USD">USD — Dólar</option>
          <option value="USB">USB — Dólar Billete</option>
        </Select>
        <button className="btn-clear" disabled={!hasFilters} onClick={clearFilters}>
          <IconX size={12} /> Limpiar filtros
        </button>
        <button className="btn-informe-print ml-auto" onClick={() => setShowInforme(true)} disabled={subTab === "historico"}>
          <IconFileText size={13} /> Exportar PDF
        </button>
      </div>

      {/* Table */}
      <div className="table-wrap">
        <div className="tbl-scroll">
          <table id="main-table" className="tbl-portfolio">
            <thead>
              <tr>
                <th className="col-acciones">Acciones</th>
                <th className="col-fondo">Fondo</th>
                <th className="col-moneda">Moneda</th>
                <th className="col-cuotapartes td-imp">
                  Cuota-
                  <br />
                  partes
                </th>
                <th className="col-pond td-imp">
                  P. Suscrip.
                  <br />
                  Pond.
                </th>
                <th className="col-importe td-imp">
                  Importe
                  <br />
                  Suscrip.
                </th>
                <th className="col-vactual td-imp">
                  Valor Actual
                  {apiFecha && <div className="th-date">{fechaCorta(apiFecha)}</div>}
                  {/* La nota chica que aparece en la celda (~ +$ xx ~) es la variación del DÍA en
                      importe, no el acumulado: se aclara acá para que no se confunda con el
                      "Rendimiento Importe" de más a la derecha. */}
                  <div className="th-nota">~ var. diaria ~</div>
                </th>
                <th className="col-rend">
                  Rend.
                  <br />%
                </th>
                <th className="col-rendimp td-imp">
                  Rendimiento
                  <br />
                  Importe
                </th>
                <th className="col-vardia">Var. Diaria %{refs?.fechaAnterior && <div className="th-date">{refs.fechaAnterior}</div>}</th>
                <th className="col-tna">TNA</th>
                <th className="col-tem">TEM</th>
                <th className="col-tea">TEA</th>
                <th className="col-cafci">CAFCI</th>
              </tr>
            </thead>
            <tbody className="fade-up">
              {enrichedView.length === 0 ? (
                <tr>
                  <td colSpan={14}>
                    <div className="empty-favs">
                      {subTab === "actual" ? (
                        <>
                          <div className="empty-icon">
                            <IconChartColumn size={32} strokeWidth={1.5} />
                          </div>
                          <p>
                            No tenés suscripciones activas.
                            <br />
                            <button className="btn-retry mt-14" onClick={() => onOpenSuscripcion()}>
                              + Agregar suscripción
                            </button>
                          </p>
                        </>
                      ) : (
                        <>
                          <div className="empty-icon">
                            <IconFileText size={32} strokeWidth={1.5} />
                          </div>
                          <p>No hay fondos rescatados en tu historial.</p>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                enrichedView.map((item) => {
                  const r = item.match;
                  const cpDisp = parseFloat(item.cuotapartes_disponibles);
                  const cantFmt = cpDisp.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 4 });
                  const precFmt = parseFloat(item.precio_suscripcion ?? item.precio_compra).toLocaleString("es-AR", {
                    minimumFractionDigits: 4,
                    maximumFractionDigits: 6,
                  });
                  return (
                    <tr key={`${item.fondo_nombre}__${item.moneda}`}>
                      <td className="td-mid">
                        <div className="action-grid flush">
                          {/* Fila 1: info + historial */}
                          <button
                            className="btn-port-action btn-info"
                            onClick={() => {
                              const match = raw.find((r) => r.fondo === item.fondo_nombre);
                              if (match) onFondoClick && onFondoClick(match);
                            }}
                            title="Ver detalle del fondo"
                          >
                            <IconInfo size={13} />
                          </button>
                          <button
                            className="btn-port-action btn-hist"
                            onClick={() => onOpenHistorial(item.fondo_nombre, item.moneda)}
                            title="Ver historial"
                          >
                            <IconFileText size={13} />
                          </button>
                          {/* Fila 2: + y − (actual) o + y borrar (historico) */}
                          <button
                            className="btn-port-action btn-susc"
                            onClick={() => onOpenSuscripcion(item.fondo_nombre, item.moneda)}
                            title="Nueva suscripción"
                          >
                            +
                          </button>
                          {subTab === "actual" ? (
                            <button
                              className="btn-port-action btn-resc"
                              onClick={() => onOpenRescate(item.fondo_nombre, item.moneda)}
                              title="Registrar rescate"
                            >
                              −
                            </button>
                          ) : (
                            <button className="btn-port-action btn-del" onClick={() => confirmDelete(item)} title="Eliminar posición">
                              <IconTrash2 size={13} />
                            </button>
                          )}
                          {/* Fila 3: cartera y evolución del fondo. Las dos necesitan el código
                              CAFCI, que viene en la fila de la planilla (`match`): si el fondo no
                              está en la planilla del día no hay serie ni cartera que pedir, así que
                              los botones no se dibujan. */}
                          {r && (
                            <>
                              <button className="btn-port-action btn-cartera" onClick={() => onVerCartera?.(r)} title="Ver composición de cartera">
                                <IconChartPie size={13} />
                              </button>
                              <button className="btn-port-action btn-evo" onClick={() => onVerEvolucion?.(r)} title="Ver evolución del valor">
                                <IconChartLine size={13} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                      <td className="td-fondo td-fondo-narrow">
                        {item.fondo_nombre}
                        {!r && (
                          <span className="c-warn" title="Sin match">
                            {" "}
                            <IconAlertTriangle size={11} />
                          </span>
                        )}
                      </td>
                      <td>
                        <MonBadge m={item.moneda} />
                      </td>
                      <td className="td-imp">
                        <span className="td-mono td-mono-sm">{cantFmt}</span>
                      </td>
                      <td className="td-imp">
                        <span className="td-mono td-mono-sm">{precFmt}</span>
                      </td>
                      <td className="td-imp">
                        <MoneyCell v={item.costoTotal} mon={item.moneda} />
                      </td>
                      <td className="td-imp">
                        <VActualCell v={item.vActual} costo={item.costoTotal} mon={item.moneda} />
                        {/* Variación del DÍA en importe. La clase .nota-celda comparte el estilo con
                            el "~ TNA ~" de la tabla de fondos (.tna-note), pero con nombre propio:
                            esto no es una TNA. Es el importe del % de la columna "Var. Diaria %";
                            el acumulado contra el costo es el "Rendimiento Importe". */}
                        {item.varDiariaImporte !== null && (
                          <div className={`nota-celda ${claseSigno(item.varDiariaImporte)}`}>
                            ~ {moneda(item.varDiariaImporte, item.moneda, { signo: true })} ~
                          </div>
                        )}
                      </td>
                      <td>
                        <PctCell v={item.rendPct} />
                      </td>
                      <td className="td-imp">
                        <MoneyCell v={item.rendImporte} mon={item.moneda} colored />
                      </td>
                      <td>
                        <PctCell v={item.varDiariaPct} />
                      </td>
                      <td>
                        <PctCell v={item.tna} />
                      </td>
                      <td>
                        <PctCell v={item.tem} />
                      </td>
                      <td>
                        <PctCell v={item.tea} />
                      </td>
                      <td>{r ? <CnvCell cafci={r.cafci} idFondo={r.idFondo} /> : "—"}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
      {confirm && <ConfirmDialog mensaje={confirm.mensaje} onConfirm={confirm.onConfirm} onClose={() => setConfirm(null)} />}
      {showInforme && <InformeModal enriched={enriched} apiFecha={apiFecha} onClose={() => setShowInforme(false)} />}
    </>
  );
}
