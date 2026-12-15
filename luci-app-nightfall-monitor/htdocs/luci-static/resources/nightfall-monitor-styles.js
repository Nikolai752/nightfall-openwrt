'use strict';
'require baseclass';

const XCSS = `
.nfm .nfm-click { cursor: pointer; }
.nfm .nfm-click:hover td { background: var(--nfm-card2); }
.nfm-lst { display: grid; gap: 7px; }
.nfm-li { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; gap: 4px 14px; align-items: baseline; font-size: 13px; }
.nfm-li .nm { min-width: 0; overflow-wrap: anywhere; }
.nfm-li .nm small { color: var(--nfm-dim); margin-left: 6px; }
.nfm-li .v { font-variant-numeric: tabular-nums; text-align: right; white-space: nowrap; }
.nfm-li .bar { grid-column: 1 / -1; }
.nfm-two { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 18px; }
.nfm-two h4 { margin: 0 0 8px; font-size: 12px; font-weight: 600; color: var(--nfm-dim); text-transform: none; border: 0; padding: 0; }
.nfm-jr { display: grid; grid-template-columns: 22px 130px minmax(0, 1fr) auto; gap: 10px; align-items: baseline; padding: 7px 0; font-size: 13px; border-bottom: 1px solid color-mix(in srgb, var(--nfm-border) 60%, transparent); }
.nfm-jr:last-child { border-bottom: 0; }
.nfm-jr time { color: var(--nfm-dim); font-size: 12px; white-space: nowrap; font-variant-numeric: tabular-nums; }
.nfm-jr b { font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; }
.nfm-jr.outage .ic { color: #e5484d; } .nfm-jr.boot .ic { color: #3b82f6; }
.nfm-svc { display: grid; grid-template-columns: 12px minmax(0, 1fr) auto; gap: 6px 12px; align-items: center; padding: 10px 0; border-bottom: 1px solid color-mix(in srgb, var(--nfm-border) 60%, transparent); }
.nfm-svc:last-child { border-bottom: 0; }
.nfm-svc .st { width: 10px; height: 10px; border-radius: 50%; background: #9aa0a6; }
.nfm-svc.run .st { background: #13a10e; } .nfm-svc.bad .st { background: #e5484d; box-shadow: 0 0 0 3px color-mix(in srgb, #e5484d 25%, transparent); }
.nfm-svc .nm { font-weight: 600; font-size: 13.5px; } .nfm-svc .ds { color: var(--nfm-dim); font-size: 12px; }
.nfm-svc .ac { display: flex; gap: 6px; flex-wrap: wrap; justify-content: flex-end; }
.nfm-mini { font: inherit; font-size: 12px; padding: 5px 11px; border-radius: 6px; cursor: pointer; color: var(--nfm-text); background: var(--nfm-card); border: 1px solid var(--nfm-border); }
.nfm-mini:hover:not([disabled]) { background: var(--nfm-card2); } .nfm-mini[disabled] { opacity: .4; cursor: not-allowed; }
.nfm-wd { min-width: min(520px, 86vw); }
.nfm-wd svg { width: 100%; height: 150px; display: block; }
.nfm-wd .ax { fill: var(--nfm-dim); font-size: 8px; }
.nfm-flash { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 10px; }
.nfm-warn { color: #e5484d; font-weight: 600; }
.nfm-app-toolbar { display:flex; flex-wrap:wrap; gap:8px; justify-content:flex-end; margin-bottom:12px; }
.nfm-app-summary { margin:0 0 12px; }
.nfm-app-summary .nfm-tile { min-width:0; }
.nfm-app-summary .nfm-tile small { display:block; margin-top:3px; }
.nfm-app-categories { display:grid; gap:7px; }
.nfm-app-distribution { display:grid; grid-template-columns:minmax(190px,260px) minmax(0,1fr); align-items:start; gap:clamp(18px,3vw,42px); min-height:250px; }
.nfm-app-donut-layout { display:contents; }
.nfm-app-donut { width:clamp(180px,19vw,236px); height:clamp(180px,19vw,236px); justify-self:center; display:grid; place-items:center; border-radius:50%; }
.nfm-app-donut-center { width:66%; height:66%; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:3px; border:1px solid var(--nfm-border); border-radius:50%; background:var(--nfm-card); }
.nfm-app-donut-center b { font-size:clamp(17px,1.5vw,22px); font-variant-numeric:tabular-nums; }
.nfm-app-donut-center small { color:var(--nfm-dim); font-size:11px; }
.nfm-app-legend { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10px 22px; min-width:0; }
.nfm-app-legend-row { display:grid; grid-template-columns:9px minmax(0,1fr) auto auto; gap:8px; align-items:center; min-width:0; font-size:12.5px; }
.nfm-app-legend-row span { min-width:0; overflow-wrap:anywhere; }
.nfm-app-legend-row b, .nfm-app-legend-size { white-space:nowrap; font-variant-numeric:tabular-nums; }
.nfm-app-legend-row b { font-weight:700; }
.nfm-app-legend-size { color:var(--nfm-dim); text-align:right; }
.nfm-app-legend-dot { width:9px; height:9px; border-radius:3px; background:var(--nfm-app-color); }
.nfm-app-legend-more { grid-column:1 / -1; border-top:1px solid var(--nfm-border); padding-top:7px; }
.nfm-app-legend-more > summary { cursor:pointer; display:flex; align-items:center; justify-content:space-between; gap:12px; color:var(--nfm-text); font-size:12px; font-weight:600; list-style:none; }
.nfm-app-legend-more > summary::-webkit-details-marker { display:none; }
.nfm-app-legend-more > summary::after { content:"⌄"; color:var(--nfm-dim); }
.nfm-app-legend-more[open] > summary::after { content:'⌃'; }
.nfm-app-legend-more .nfm-app-legend { margin-top:10px; }
.nfm-app-category { border:1px solid var(--nfm-border); border-radius:var(--nf-radius-in, 9px); background:var(--nfm-card2); overflow:hidden; }
.nfm-app-category > summary { display:grid; grid-template-columns:12px 9px minmax(145px, .8fr) minmax(100px,1.5fr) auto auto; gap:8px 12px; align-items:center; padding:9px 12px; cursor:pointer; list-style:none; font-size:13px; }
.nfm-app-category > summary::-webkit-details-marker { display:none; }
.nfm-app-category > summary::before { content:'›'; color:var(--nfm-dim); font-size:18px; transform:rotate(0); transition:transform .15s; }
.nfm-app-category[open] > summary::before { transform:rotate(90deg); }
.nfm-app-category-icon { width:9px; height:9px; border-radius:3px; background:var(--nfm-app-color); }
.nfm-app-category-name { min-width:0; overflow-wrap:anywhere; }
.nfm-app-category-bar { height:8px; min-width:0; border-radius:999px; overflow:hidden; background:color-mix(in srgb,var(--nfm-dim) 20%,transparent); }
.nfm-app-category-bar > i { display:block; height:100%; max-width:100%; border-radius:inherit; background:var(--nfm-app-color); }
.nfm-app-category > summary b { font-variant-numeric:tabular-nums; white-space:nowrap; }
.nfm-app-category > summary small { color:var(--nfm-dim); font-variant-numeric:tabular-nums; white-space:nowrap; }
.nfm-app-category-items { padding:0 12px 8px 30px; }
.nfm-app-item { display:grid; grid-template-columns:minmax(0,1fr) auto; gap:4px 10px; align-items:center; padding:7px 0; border-top:1px solid color-mix(in srgb,var(--nfm-border) 65%,transparent); font-size:12.5px; }
.nfm-app-item-name { min-width:0; overflow-wrap:anywhere; }
.nfm-app-item-route { grid-column:1; display:flex; flex-wrap:wrap; gap:3px; }
.nfm-app-item-route .nfm-chip { margin:0; }
.nfm-app-item > b { grid-column:2; grid-row:1 / span 2; white-space:nowrap; font-variant-numeric:tabular-nums; }
.nfm-app-top-list .nfm-host { padding:5px 0; }
.nfm-app-top-list .nfm-host small { display:block; margin:3px 0 0; }
.nfm-app-unknown-list .nfm-host { padding:6px 0; }
.nfm-app-unknown-list .nfm-host small { grid-column:1 / -1; margin:0; }
@media (max-width: 760px) {
.nfm-app-distribution { grid-template-columns:minmax(0,1fr); gap:16px; padding:4px 0; }
.nfm-app-donut { width:176px; height:176px; }
.nfm-app-legend { grid-template-columns:minmax(0,1fr); gap:9px; }
.nfm-app-legend-row { grid-template-columns:9px minmax(0,1fr) auto auto; font-size:12px; }
.nfm-app-legend-more { grid-column:1; }
.nfm-app-category > summary { grid-template-columns:12px 9px minmax(0,1fr) auto auto auto; gap:7px 9px; padding:10px; }
.nfm-app-category-bar { grid-column:3 / 6; grid-row:2; }
.nfm-app-category > summary small { grid-column:6; grid-row:2; }
}
@media (max-width: 640px) { .nfm-mini, .nfm-btn, .nfm-act, .nfm-tab { min-height: 40px; } .nfm-app-toolbar { justify-content:stretch; } .nfm-app-toolbar .nfm-sel { flex:1 1 140px; min-width:0; max-width:100%; } .nfm-mini, .nfm-btn, .nfm-act, .nfm-tab { min-height: 40px; } .nfm-jr { grid-template-columns: 22px minmax(0, 1fr) auto; align-items: start; row-gap: 2px; } .nfm-jr .ic { grid-column: 1; grid-row: 1; } .nfm-jr time { grid-column: 2 / -1; grid-row: 1; } .nfm-jr > span:not(.ic) { grid-column: 2; grid-row: 2; min-width: 0; overflow-wrap: anywhere; } .nfm-jr b { grid-column: 3; grid-row: 2; } .nfm-svc { grid-template-columns: 12px minmax(0, 1fr); } .nfm-svc .ac { grid-column: 1 / -1; justify-content: flex-start; } }
/* History layout: keep the monitor's shared Fluent surfaces and theme tokens. */
.nfm-history { display:grid; gap:12px; min-width:0; }
.nfm-history > .nfm-grid { min-width:0; margin:0; gap:12px; }
.nfm-history .nfm-card { min-width:0; }
.nfm-history .nfm-card-title { min-width:0; }
.nfm-history .nfm-card-title > .nfm-history-range-tabs { min-width:0; max-width:100%; }
.nfm-history .nfm-chart { min-width:0; }
.nfm-history .nfm-exp { align-items:stretch; }
.nfm-history .nfm-exp .nfm-btn { flex:0 1 auto; min-width:0; }
.nfm-history .nfm-cmp-t { min-width:0; }
.nfm-history .nfm-note-s { overflow-wrap:anywhere; }
@media (max-width:860px) {
 .nfm-history .nfm-g21 { grid-template-columns:minmax(0,1fr); }
}
@media (max-width:640px) {
 .nfm-history { gap:10px; }
 .nfm-history > .nfm-grid { gap:10px; }
 .nfm-history .nfm-card { padding:13px 12px; }
 .nfm-history .nfm-exp { display:grid; grid-template-columns:minmax(0,1fr); }
 .nfm-history .nfm-exp .nfm-btn { width:100%; justify-content:center; }
 .nfm-history .nfm-card-title > .nfm-history-range-tabs {
   display:flex; flex:1 1 100%; width:100%; max-width:100%; min-width:0; box-sizing:border-box;
 }
 .nfm-history .nfm-card-title > .nfm-history-range-tabs .nfm-tab {
   flex:1 1 0; min-width:0; padding:5px 4px; white-space:nowrap;
 }
 .nfm-history .nfm-cmp-t { grid-template-columns:minmax(0,1.15fr) minmax(0,1fr) minmax(0,1fr) 58px; font-size:11.5px; }
 .nfm-history .nfm-cmp-t > div { padding:7px 4px; }

}

/* Responsive monitor fixes: keep tables and navigation within the viewport. */
.nfm, .nfm-top, .nfm-grid, .nfm-card, .nfm-table { min-width:0; max-width:100%; box-sizing:border-box; }
.nfm .nfm-table { table-layout:fixed; }
.nfm .nfm-table td, .nfm .nfm-table th { min-width:0; overflow-wrap:anywhere; }
.nfm .nfm-ports-table { table-layout:auto; }
@media (max-width:640px) {
  .nfm .nfm-ports-table thead { display:none; }
  .nfm .nfm-ports-table tbody tr { display:block !important; width:100%; padding:9px 2px; border-bottom:1px solid var(--nfm-border); }
  .nfm .nfm-ports-table tbody td, .nfm .nfm-ports-table tbody td:first-child {
    display:flex !important; width:100%; min-width:0; box-sizing:border-box; align-items:flex-start;
    justify-content:flex-start; gap:10px; padding:5px 2px; text-align:left; font-size:12px;
    font-weight:400; border:0; overflow-wrap:anywhere; word-break:normal;
  }
  .nfm .nfm-ports-table tbody td::before { content:attr(data-l); display:block; flex:0 0 92px; width:92px;
    color:var(--nfm-dim); font-size:11px; font-weight:600; white-space:normal; overflow-wrap:anywhere; }
  .nfm .nfm-ports-table tbody td:first-child { font-weight:700; }
  .nfm-top > .nfm-tabs { display:flex !important; flex-wrap:nowrap !important; justify-content:flex-start !important;
    width:100% !important; max-width:100% !important; min-width:0 !important; overflow-x:auto !important;
    overflow-y:hidden !important; -webkit-overflow-scrolling:touch; scrollbar-width:none; }
  .nfm-top > .nfm-tabs::-webkit-scrollbar { display:none; }
  .nfm-top > .nfm-tabs > .nfm-tab.nfm-ti { flex:0 0 38px !important; width:38px !important; min-width:38px !important;
    max-width:38px !important; padding:6px 2px !important; display:inline-flex !important; align-items:center;
    justify-content:center; font-size:0 !important; line-height:0 !important; }
  .nfm-top > .nfm-tabs > .nfm-tab.nfm-ti::before { flex:0 0 16px !important; width:16px !important; height:16px !important; margin:0 !important; }
  html body.nf-app { padding-bottom:calc(124px + env(safe-area-inset-bottom, 0px)) !important; }
  html #view { padding-bottom:28px !important; }
}

/* Live Wi-Fi clients: one readable label/value row per field on phones.
 * Keep this separate from the device-traffic history table. */
.nfm .nfm-clients-table { width:100%; table-layout:fixed; }
.nfm .nfm-clients-table th, .nfm .nfm-clients-table td { min-width:0; overflow-wrap:anywhere; }
@media (max-width:640px) {
  .nfm .nfm-clients-table thead { display:none; }
  .nfm .nfm-clients-table tbody tr { display:grid !important; grid-template-columns:minmax(0,1fr);
    gap:3px; width:100%; min-width:0; padding:11px 5px; border-bottom:1px solid var(--nfm-border); }
  .nfm .nfm-clients-table tbody td, .nfm .nfm-clients-table tbody td:first-child {
    display:grid !important; grid-template-columns:minmax(78px,92px) minmax(0,1fr); align-items:start;
    gap:8px; width:100%; min-width:0; max-width:100%; padding:4px 0; text-align:left;
    font-size:12px; font-weight:400; overflow-wrap:anywhere; white-space:normal; box-sizing:border-box;
  }
  .nfm .nfm-clients-table tbody td:first-child { display:block !important; padding:3px 0 7px;
    font-size:14px; font-weight:700; }
  .nfm .nfm-clients-table tbody td:first-child::before { content:none; }
  .nfm .nfm-clients-table tbody td::before { content:attr(data-l); display:block; min-width:0;
    color:var(--nfm-dim); font-size:11px; line-height:1.35; font-weight:600; text-align:left; }
  .nfm .nfm-clients-table .nfm-chip { display:inline-block; max-width:100%; white-space:normal; overflow-wrap:anywhere; }
}
@media (min-width:641px) {
  .nfm .nfm-clients-table { width:100%; table-layout:fixed; }
  .nfm .nfm-clients-table th:nth-child(1), .nfm .nfm-clients-table td:nth-child(1) { width:28%; }
  .nfm .nfm-clients-table th:nth-child(2), .nfm .nfm-clients-table td:nth-child(2) { width:22%; }
  .nfm .nfm-clients-table th:nth-child(3), .nfm .nfm-clients-table td:nth-child(3) { width:12%; }
  .nfm .nfm-clients-table th:nth-child(4), .nfm .nfm-clients-table td:nth-child(4),
  .nfm .nfm-clients-table th:nth-child(5), .nfm .nfm-clients-table td:nth-child(5) { width:12%; }
  .nfm .nfm-clients-table th:nth-child(6), .nfm .nfm-clients-table td:nth-child(6) { width:14%; }
}


`;

const CSS = `
.nfm { --nfm-card: var(--nf-card, var(--background-color-medium, var(--nfm-fb-card, #fff))); --nfm-card2: var(--nf-card-alt, var(--background-color-low, var(--nfm-fb-card2, #f4f4f4)));
  --nfm-border: var(--nf-stroke, var(--nfm-fb-border, rgba(128,128,128,.22))); --nfm-text: var(--text-color-highest, var(--nfm-fb-text, inherit)); --nfm-dim: var(--text-color-medium, var(--nfm-fb-dim, #666));
  --nfm-accent: var(--nf-accent, var(--primary-color-high, #0067c0)); --nfm-r: var(--nf-radius, 8px);
  --c-cpu: var(--nf-accent, #0078d4); --c-mem: #7a5cc7; --c-temp: #e8710a; --c-fan: #0f9d8a; --c-flash: #00a0b0; --c-down: var(--nf-accent, #0078d4); --c-up: #13a10e;
  --g1:#00a3b5; --g2:#7a5cc7; --g3:#d6479b; --g4:#e8a30a; --g5:#0f8ee9; --g6:#2fa64a; --g7:#7d8aa0; --gx:#9aa5b4;
  color: var(--nfm-text); }
:root[data-darkmode="true"] .nfm, .nfm.nfm-dark { --c-cpu:var(--nf-accent, #4cc2ff); --c-mem:#b39bff; --c-temp:#ffa94d; --c-fan:#42cbb5; --c-flash:#4fd8e6; --c-down:var(--nf-accent, #4cc2ff); --c-up:#6ccb5f;
  --g1:#3dd0e0; --g2:#b39bff; --g3:#ff7fbf; --g4:#ffc552; --g5:#5cb7ff; --g6:#6ccb5f; --g7:#9aa7bf; --gx:#7d8798; }
.nfm.nfm-dark { --nfm-fb-card:#24262d; --nfm-fb-card2:#1b1d23; --nfm-fb-text:#e4e6ea; --nfm-fb-dim:#969da8; --nfm-fb-border:rgba(255,255,255,.14); }
.nfm *, .nfm *::before, .nfm *::after { box-sizing: border-box; }
.nfm .c-cpu { --c: var(--c-cpu); } .nfm .c-mem { --c: var(--c-mem); } .nfm .c-temp { --c: var(--c-temp); } .nfm .c-fan { --c: var(--c-fan); }
.nfm .c-base { --c: var(--nfm-dim); }
.nfm .nfm-line.c-base { stroke-dasharray: 5 4; stroke-width: 1.4; opacity: .75; }
.nfm .c-flash { --c: var(--c-flash); } .nfm .c-down { --c: var(--c-down); } .nfm .c-up { --c: var(--c-up); }
.nfm .g1 { --c: var(--g1); } .nfm .g2 { --c: var(--g2); } .nfm .g3 { --c: var(--g3); } .nfm .g4 { --c: var(--g4); }
.nfm .g5 { --c: var(--g5); } .nfm .g6 { --c: var(--g6); } .nfm .g7 { --c: var(--g7); } .nfm .gx { --c: var(--gx); }
.nfm .nfm-line { stroke: var(--c); } .nfm .nfm-stop { stop-color: var(--c); } .nfm .nfm-spark-a { fill: var(--c); opacity: .18; }
.nfm .nfm-ring-fg { stroke: var(--c); transition: stroke-dasharray .6s ease; } .nfm .nfm-ring-fg.warn { stroke: #f7a21b; } .nfm .nfm-ring-fg.hot { stroke: #e5484d; }
.nfm-bar-fill, .nfm-dot, .nfm-seg { background: var(--c); }

.nfm-top { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; margin: 2px 0 14px; }
.nfm-top h2 { margin: 0; padding: 0; border: 0; font-size: 20px; font-weight: 600; line-height: 1.2; }
.nfm-top .nfm-sub { color: var(--nfm-dim); font-size: 12px; margin-top: 2px; }
.nfm-top .nfm-spacer { flex: 1 1 auto; }
.nfm-pill { display: inline-flex; align-items: center; gap: 7px; padding: 4px 11px; border-radius: 999px; font-size: 12px;
  background: color-mix(in srgb, #13a10e 14%, transparent); color: var(--nfm-text); border: 1px solid color-mix(in srgb, #13a10e 30%, transparent); }
.nfm-pill::before { content: ''; width: 7px; height: 7px; border-radius: 50%; background: #13a10e; animation: nfm-pulse 2s infinite; }
.nfm-rowlink { cursor: pointer; }
.nfm-rowlink:hover td, .nfm-rowlink:focus-visible td { background: color-mix(in srgb, var(--nfm-accent, #4aa3ff) 8%, transparent); }
.nfm-dc { min-width: min(420px, 80vw); }
.nfm-dc-bars { display: flex; align-items: flex-end; gap: 3px; height: 64px; }
.nfm-dc-bars i { flex: 1; min-width: 6px; border-radius: 3px 3px 0 0; background: color-mix(in srgb, var(--nfm-accent, #4aa3ff) 70%, transparent); }
.nfm-mode { display: inline-flex; align-items: center; padding: 4px 11px; border-radius: 999px; font-size: 12px; border: 1px solid color-mix(in srgb, #4aa3ff 40%, transparent); background: color-mix(in srgb, #4aa3ff 14%, transparent); color: var(--nfm-text); cursor: help; }
.nfm-mode.lite { border-color: color-mix(in srgb, #f7a21b 45%, transparent); background: color-mix(in srgb, #f7a21b 16%, transparent); }
.nfm-mode[hidden] { display: none; }
.nfm-pill.paused { background: color-mix(in srgb, #f7a21b 16%, transparent); border-color: color-mix(in srgb, #f7a21b 40%, transparent); }
.nfm-pill.paused::before { background: #f7a21b; animation: none; }
@keyframes nfm-pulse { 50% { opacity: .35; } }
.nfm-btn { font: inherit; font-size: 13px; padding: 6px 14px; border-radius: 6px; cursor: pointer; color: var(--nfm-text);
  background: var(--nfm-card); border: 1px solid var(--nfm-border); border-bottom-color: var(--nf-stroke-strong, var(--nfm-border)); }
.nfm-btn:hover { background: var(--nfm-card2); }
.nfm-ti::before { content:''; display:inline-block; width:14px; height:14px; margin-right:6px; vertical-align:-2px; background:currentColor; -webkit-mask:var(--ic) center/contain no-repeat; mask:var(--ic) center/contain no-repeat; opacity:.85; }
.nfm-ti[data-ic='overview'] { --ic: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Crect x='3' y='3' width='7' height='9' rx='1'/%3E%3Crect x='14' y='3' width='7' height='5' rx='1'/%3E%3Crect x='14' y='12' width='7' height='9' rx='1'/%3E%3Crect x='3' y='16' width='7' height='5' rx='1'/%3E%3C/svg%3E"); }
.nfm-ti[data-ic='net'] { --ic: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Crect x='9' y='2.5' width='6' height='6' rx='1.5'/%3E%3Crect x='2.5' y='15.5' width='6' height='6' rx='1.5'/%3E%3Crect x='15.5' y='15.5' width='6' height='6' rx='1.5'/%3E%3Cpath d='M12 8.5v3M5.5 15.5v-4h13v4M18.5 15.5v-4'/%3E%3C/svg%3E"); }
.nfm-ti[data-ic='procs'] { --ic: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Crect x='6' y='6' width='12' height='12' rx='2'/%3E%3Cpath d='M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4'/%3E%3C/svg%3E"); }
.nfm-ti[data-ic='svcs'] { --ic: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M12 2v10'/%3E%3Cpath d='M18.4 6.6a9 9 0 1 1-12.8 0'/%3E%3C/svg%3E"); }
.nfm-ti[data-ic='hist'] { --ic: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M3 12a9 9 0 1 0 3-6.7L3 8'/%3E%3Cpath d='M3 3v5h5M12 7v5l3 2'/%3E%3C/svg%3E"); }
.nfm-ti[data-ic='wifi'] { --ic: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M2 9a14 14 0 0 1 20 0'/%3E%3Cpath d='M12 19.5h.01'/%3E%3C/svg%3E"); }
.nfm-ti[data-ic='devs'] { --ic: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Crect x='3' y='5' width='18' height='11' rx='2'/%3E%3Cpath d='M8 20h8M12 16v4'/%3E%3C/svg%3E"); }
.nfm-ti[data-ic='apps'] { --ic: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M3 3v18h18'/%3E%3Cpath d='M8 16V9M13 16V5M18 16v-4'/%3E%3C/svg%3E"); }
.nfm-ti[data-ic='diag'] { --ic: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M3 12h4l2-6 4 12 2-6h6'/%3E%3C/svg%3E"); }
.nfm-ti[data-ic='sec'] { --ic: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M12 3l8 3v6c0 4.5-3.2 7.7-8 9-4.8-1.3-8-4.5-8-9V6z'/%3E%3Cpath d='M9 12l2 2 4-4'/%3E%3C/svg%3E"); }
.nfm-ti[data-ic='log'] { --ic: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01'/%3E%3C/svg%3E"); }
.nfm-ti[data-ic='tg'] { --ic: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill='black' d='M21.55 3.15 18.3 20.3c-.25 1.2-.95 1.5-1.95.95l-5.4-3.98-2.6 2.5c-.28.28-.52.52-1.06.52l.38-5.5 10-9.03c.44-.38-.1-.6-.68-.22L4.63 12.9l-5.2-1.63c-1.13-.35-1.15-1.13.24-1.68L20 2.1c.92-.34 1.73.22 1.55 1.05z' transform='translate(2 0) scale(.9 1)'/%3E%3C/svg%3E"); }
.nfm-ti[data-ic='settings'] { --ic: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z'/%3E%3Cpath d='m19.4 15 .1.1 1.1.9-1.5 2.6-1.4-.6a8 8 0 0 1-1.5.9l-.2 1.5h-3l-.2-1.5a8 8 0 0 1-1.5-.9l-1.4.6-1.5-2.6 1.1-.9a7 7 0 0 1 0-1.8l-1.1-.9 1.5-2.6 1.4.6a8 8 0 0 1 1.5-.9l.2-1.5h3l.2 1.5a8 8 0 0 1 1.5.9l1.4-.6 1.5 2.6-1.1.9a7 7 0 0 1 0 1.7z'/%3E%3C/svg%3E"); }
.nfm-hint.sec-ok { border-color: color-mix(in srgb, #2fb36a 45%, transparent); }
.nfm-hint.sec-warn { border-color: color-mix(in srgb, #f7a21b 55%, transparent); }
.nfm-hint.sec-bad { border-color: color-mix(in srgb, #ef4444 60%, transparent); background: color-mix(in srgb, #ef4444 10%, transparent); }
@media (max-width: 420px) { .nfm-ti::before { margin-right:4px; width:13px; height:13px; } }
.nfm-wq-b { display: inline-block; padding: 2px 9px; border-radius: 999px; font-size: 12px; font-weight: 600; background: color-mix(in srgb, var(--c) 18%, transparent); color: var(--c); }
.nfm-wq-b.ok { --c: #3fb950; } .nfm-wq-b.mid { --c: #e0a800; } .nfm-wq-b.bad { --c: #e5534b; }
.nfm-diag-row { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
.nfm-diag-in { flex: 1 1 180px; min-width: 0; height: 34px; padding: 0 10px; border-radius: 10px; border: 1px solid var(--nfm-border); background: transparent; color: inherit; font: inherit; }
.nfm-diag-chips { display: flex; gap: 6px; flex-wrap: wrap; margin: 8px 0; }
.nfm-diag-chips .nfm-tab { font-size: 11.5px; padding: 3px 9px; }
.nfm-diag-out { display: block; width: 100%; min-width: 0; max-width: 100%; box-sizing: border-box; margin: 0; padding: 10px 12px; border-radius: 10px; background: color-mix(in srgb, var(--nfm-border) 38%, transparent); font: 12px/1.5 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; white-space: pre-wrap; overflow-wrap: anywhere; word-break: break-word; height: 320px; max-height: 320px; overflow-x: hidden; overflow-y: auto; }
.nfm-diag.busy .nfm-diag-out { opacity: .6; }
.nfm-mon-h { display: flex; align-items: center; gap: 8px; margin-bottom: 10px; flex-wrap: wrap; }
.nfm-mon-t { text-transform: capitalize; min-width: 8em; text-align: center; }
.nfm-mon-lim { width: 72px; height: 28px; padding: 0 6px; border-radius: 8px; border: 1px solid var(--nfm-border); background: transparent; color: inherit; text-align: center; }
.nfm-mon-sum { display: grid; grid-template-columns: repeat(auto-fit, minmax(110px, 1fr)); gap: 8px; margin-bottom: 10px; }
.nfm-mon-sum > div { padding: 8px 10px; border-radius: 10px; background: color-mix(in srgb, var(--nfm-border) 40%, transparent); display: flex; flex-direction: column; gap: 2px; }
.nfm-mon-sum span { font-size: 11.5px; opacity: .65; } .nfm-mon-sum b { font-size: 15px; font-variant-numeric: tabular-nums; }
.nfm-mon-bar { height: 8px; border-radius: 8px; background: color-mix(in srgb, var(--nfm-border) 60%, transparent); overflow: hidden; margin: 4px 0; }
.nfm-mon-bar i { display: block; height: 100%; border-radius: 8px; background: var(--nfm-accent); transition: width .6s ease; }
.nfm-mon-bar[data-lvl="mid"] i { background: #e0a800; } .nfm-mon-bar[data-lvl="bad"] i { background: #d13438; }
.nfm-mon-grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 4px; margin-top: 8px; }
.nfm-mon-w { font-size: 11px; opacity: .6; text-align: center; }
.nfm-mon-d { min-height: 44px; border-radius: 8px; padding: 4px 5px; display: flex; flex-direction: column; justify-content: space-between; background: color-mix(in srgb, var(--nfm-border) 45%, transparent); font-size: 10.5px; overflow: hidden; }
.nfm-mon-d b { font-size: 11px; font-weight: 600; opacity: .75; } .nfm-mon-d i { font-style: normal; font-variant-numeric: tabular-nums; white-space: nowrap; }
.nfm-mon-d.has { background: color-mix(in srgb, var(--nfm-accent) var(--hv), color-mix(in srgb, var(--nfm-border) 45%, transparent)); }.nfm-mon-d.today { outline: 2px solid var(--nfm-accent); outline-offset: -2px; }
@media (max-width: 600px) { .nfm-mon-d { min-height: 38px; padding: 3px; font-size: 9.5px; } }
.nfm-wk { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
.nfm-wk-t { display: flex; flex-direction: column; gap: 3px; padding: 12px 14px; border-radius: 10px; background: var(--nfm-card2); min-width: 0; }
.nfm-wk-t b { font-size: 20px; line-height: 1.2; overflow-wrap: anywhere; }
.nfm-wk-l { font-size: 11.5px; opacity: .7; text-transform: uppercase; letter-spacing: .04em; }
@media (max-width: 640px) { .nfm-wk { grid-template-columns: 1fr; } }
.nfm-dsk { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; padding: 10px 0; border-bottom: 1px solid var(--nfm-border); }
.nfm-dsk:last-child { border-bottom: 0; } .nfm-dsk-i { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.nfm-cmp-t { display: grid; grid-template-columns: minmax(120px, 1.2fr) 1fr 1fr 90px; gap: 0; font-size: 13px; }
.nfm-cmp-t > div { padding: 9px 10px; border-bottom: 1px solid var(--nfm-border); min-width: 0; overflow-wrap: anywhere; }
.nfm-cmp-t .h { color: var(--nfm-dim); font-size: 12px; padding-top: 2px; }
.nfm-cmp-t .h small { display: block; opacity: .8; }
.nfm-cmp-t .n { text-align: right; font-variant-numeric: tabular-nums; }
.nfm-cmp-t .sec { grid-column: 1 / -1; font-weight: 600; font-size: 12px; color: var(--nfm-dim); padding: 14px 10px 4px; border-bottom: 1px solid var(--nfm-border); text-transform: none; }
.nfm-cmp-t .sec:nth-child(4n+2), .nfm-cmp-t .sec:nth-child(4n+3), .nfm-cmp-t .sec:nth-child(4n+4) { display: none; }
.nfm-cmp-t .up { color: #d7a13b; } .nfm-cmp-t .dn { color: #4ec9a0; } .nfm-cmp-t .eq { color: var(--nfm-dim); }
.nfm-exp { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
@media (max-width: 640px) { .nfm-cmp-t { grid-template-columns: 1.2fr 1fr 1fr 64px; font-size: 12px; } .nfm-cmp-t > div { padding: 7px 4px; } }
.nfm-mon-d.has { cursor: pointer; } .nfm-mon-d.has:hover, .nfm-mon-d.has:focus-visible { outline: 2px solid var(--nfm-accent, #0a84ff); outline-offset: -2px; }
.nfm-dr .nfm-table td:first-child { max-width: 320px; }
.nfm-dv-i { display: inline-flex; vertical-align: -3px; margin-right: 6px; color: var(--nfm-dim); }
.nfm-dv-i svg { width: 16px; height: 16px; }
.nfm-dv-i.priv { color: color-mix(in srgb, var(--nfm-dim) 65%, #e0a800); }
.nfm-chip.priv { background: color-mix(in srgb, #e0a800 18%, transparent); color: #b88400; }
.nfm-wh-g { display: grid; grid-template-columns: minmax(150px, 1.8fr) repeat(var(--n, 24), minmax(0, 1fr)); gap: 3px; align-items: center; }
.nfm-wh-n { font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; cursor: pointer; padding-right: 6px; }
.nfm-wh-n:hover { text-decoration: underline; }
.nfm-wh-h { font-size: 10.5px; opacity: .65; text-align: center; white-space: nowrap; overflow: visible; }
.nfm-wh-c { height: 18px; border-radius: 3px; background: color-mix(in srgb, var(--nfm-border) 70%, transparent); }
.nfm-wh-c.q0 { background: #3fb950; } .nfm-wh-c.q1 { background: #8fbf3f; } .nfm-wh-c.q2 { background: #e0a800; } .nfm-wh-c.q3 { background: #e5534b; }
.nfm-wh-leg { display: flex; flex-wrap: wrap; gap: 4px 14px; margin-top: 10px; font-size: 12px; color: var(--nfm-dim); }
.nfm-wh-leg i { display: inline-block; width: 10px; height: 10px; border-radius: 3px; margin-right: 5px; vertical-align: -1px; }
@media (max-width: 600px) { .nfm-wh-g { grid-template-columns: minmax(84px, 1.4fr) repeat(var(--n, 24), minmax(0, 1fr)); gap: 2px; } .nfm-wh-c { height: 16px; border-radius: 2px; } }
.nfm-air-r { margin-bottom: 16px; }
.nfm-air-r h4 { margin: 0 0 8px; font-size: 13px; display: flex; flex-wrap: wrap; gap: 4px 10px; align-items: baseline; }
.nfm-air-r h4 small { color: var(--nfm-dim); font-weight: 400; }
.nfm-air-bars { display: flex; align-items: flex-end; gap: 4px; height: 96px; overflow-x: auto; padding-bottom: 2px; }
.nfm-air-b { flex: 1 0 22px; max-width: 54px; height: 100%; display: flex; flex-direction: column; justify-content: flex-end; align-items: stretch; font-size: 11px; text-align: center; position: relative; }
.nfm-air-b i { display: block; border-radius: 4px 4px 0 0; min-height: 3px; height: var(--h, 3%); background: var(--c, #3fb950); }
.nfm-air-b.l0 { --c: #3fb950; } .nfm-air-b.l1 { --c: #8fbf3f; } .nfm-air-b.l2 { --c: #e0a800; } .nfm-air-b.l3 { --c: #e5534b; }
.nfm-air-b.own i { outline: 2px solid var(--nfm-accent, #0a84ff); outline-offset: 1px; }
.nfm-air-x { display: flex; gap: 4px; margin-top: 4px; }
.nfm-air-x span { flex: 1 0 22px; max-width: 54px; text-align: center; font-size: 11px; color: var(--nfm-dim); }
.nfm-air-x span.own { color: var(--nfm-accent, #0a84ff); font-weight: 700; }
.nfm-air-x span.best { color: #3fb950; font-weight: 700; }
.nfm-air-v { margin: 10px 0 6px; font-size: 13px; line-height: 1.45; }
.nfm-air-v b { font-weight: 600; }
.nfm-heat-grid { display: grid; grid-template-columns: 26px repeat(24, 1fr); gap: 3px; align-items: center; }
.nfm-heat-h, .nfm-heat-d { font-size: 10.5px; opacity: .65; text-align: center; }
.nfm-heat-d.today { opacity: 1; font-weight: 700; }
.nfm-heat-c { aspect-ratio: 1; min-height: 10px; border-radius: 3px; background: color-mix(in srgb, var(--nfm-border) 70%, transparent); }
.nfm-heat-c[style] { background: color-mix(in srgb, var(--nfm-accent, #6aa7ff) var(--hv), color-mix(in srgb, var(--nfm-border) 70%, transparent)); }
@media (max-width: 600px) { .nfm-heat-grid { gap: 2px; grid-template-columns: 22px repeat(24, 1fr); } .nfm-heat-c { border-radius: 2px; } }
.nfm-tabs { display: inline-flex; padding: 3px; gap: 2px; border-radius: 8px; background: var(--nfm-card2); border: 1px solid var(--nfm-border); }
.nfm-tab { font: inherit; font-size: 13px; border: 0; background: transparent; color: var(--nfm-text); padding: 5px 16px; border-radius: 6px; cursor: pointer; }
.nfm-tab:hover { background: color-mix(in srgb, var(--nfm-card) 70%, transparent); }
.nfm-tab.on { background: var(--nfm-card); box-shadow: 0 1px 2px rgba(0,0,0,.14); font-weight: 600; position: relative; }
.nfm-tab.on::after { content: ''; position: absolute; left: 50%; bottom: 1px; width: 16px; height: 3px; margin-left: -8px; border-radius: 3px; background: var(--nfm-accent); }

.nfm-grid { display: grid; gap: 12px; margin-bottom: 12px; }
.nfm-g4 { grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); }
.nfm-g21 { grid-template-columns: minmax(0, 2fr) minmax(260px, 1fr); }
.nfm-g3 { grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); }
@media (max-width: 860px) { .nfm-g21 { grid-template-columns: 1fr; } }
.nfm-card { background: var(--nfm-card); border: 1px solid var(--nfm-border); border-radius: var(--nfm-r); padding: 16px 18px; min-width: 0;
  box-shadow: 0 1px 2px rgba(0,0,0,.04); }
.nfm-card { position: relative; overflow: hidden; transition: transform .25s ease, box-shadow .25s ease, border-color .25s ease; }
.nfm-card::after { content: ''; position: absolute; inset: 0 0 auto 0; height: 90px; pointer-events: none; background: linear-gradient(180deg, color-mix(in srgb, var(--nfm-accent) 9%, transparent), transparent); }
.nfm-card > * { position: relative; z-index: 1; }
.nfm-card:hover { transform: translateY(-2px); border-color: color-mix(in srgb, var(--nfm-accent) 38%, var(--nfm-border)); box-shadow: 0 10px 28px -12px color-mix(in srgb, var(--nfm-accent) 45%, transparent); }
@media (hover: none), (prefers-reduced-motion: reduce) { .nfm-card:hover { transform: none; } }
.nfm-card-title { margin: 0 0 12px; padding: 0 0 0 10px; border: 0; font-size: 14px; font-weight: 600; line-height: 1.3; display: flex; align-items: center; gap: 8px; position: relative; }
.nfm-card-title::before { content: ''; position: absolute; left: 0; top: 2px; bottom: 2px; width: 3px; border-radius: 3px; background: var(--nfm-accent); }
.nfm-card-title .nfm-spacer { flex: 1; }
.nfm-card-title { flex-wrap: wrap; row-gap: 8px; }
.nfm-card-title > button, .nfm-card-title > select, .nfm-card-title > .cbi-button { flex: none; white-space: nowrap; max-width: 100%; }
.nfm-legend { display: inline-flex; flex-wrap: wrap; gap: 4px 14px; font-weight: 400; font-size: 12px; color: var(--nfm-dim); }
.nfm-leg { display: inline-flex; align-items: center; gap: 6px; }
.nfm-dot { width: 10px; height: 10px; border-radius: 3px; display: inline-block; flex: none; }

.nfm-metric { display: flex; align-items: center; gap: 14px; padding: 14px 16px; }
.nfm-metric-info { min-width: 0; line-height: 1.35; }
.nfm-k { font-size: 11px; letter-spacing: .06em; text-transform: uppercase; color: var(--nfm-dim); }
.nfm-v { font-size: 15px; font-weight: 600; margin: 2px 0; }
.nfm-s { font-size: 12px; color: var(--nfm-dim); }
.nfm-ring { position: relative; width: 74px; height: 74px; flex: none; }
.nfm-ring svg { width: 100%; height: 100%; display: block; }
.nfm-ring-bg { stroke: var(--nfm-card2); }
.nfm-ring-label { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font-size: 16px; font-weight: 600; }

.nfm-chart { --h: 220px; display: grid; grid-template-columns: auto minmax(0, 1fr) auto; grid-template-rows: var(--h) auto; column-gap: 8px; }
.nfm-chart:not(.has-right) { grid-template-columns: auto minmax(0, 1fr) 0; }
.nfm-plotw { position: relative; min-width: 0; touch-action: pan-y; cursor: crosshair; }
.nfm-plot { width: 100%; height: 100%; display: block; overflow: visible; border-left: 1px solid var(--nfm-border); border-bottom: 1px solid var(--nfm-border); }
.nfm-xh { stroke: var(--nfm-dim); stroke-width: 1; stroke-dasharray: 3 3; }
.nfm-pt { position: absolute; width: 10px; height: 10px; margin: -5px 0 0 -5px; border-radius: 50%; background: var(--c); border: 2px solid var(--nfm-card); box-sizing: border-box; pointer-events: none; }
.nfm-tip { position: absolute; top: 6px; z-index: 5; pointer-events: none; padding: 7px 10px; border-radius: 8px; font-size: 12px; line-height: 1.5; white-space: nowrap;
  background: var(--nfm-card); color: var(--nfm-text); border: 1px solid var(--nfm-border); box-shadow: 0 6px 20px rgba(0,0,0,.22); transform: translateX(12px); }
.nfm-tip.left { transform: translateX(calc(-100% - 12px)); }
.nfm-tip-t { color: var(--nfm-dim); font-size: 11.5px; margin-bottom: 2px; }
.nfm-tip-r { display: flex; align-items: center; gap: 6px; }
.nfm-tip-r b { font-weight: 600; margin-left: auto; padding-left: 10px; font-variant-numeric: tabular-nums; }
.nfm-grid line { stroke: var(--nfm-border); stroke-dasharray: 3 4; opacity: .7; }
.nfm-yl, .nfm-yr { display: flex; flex-direction: column; justify-content: space-between; font-size: 11px; color: var(--nfm-dim); line-height: 1; padding: 0; margin-top: -5px; margin-bottom: -5px; }
.nfm-yl { text-align: right; } .nfm-yr { text-align: left; }
.nfm-xl { display: flex; justify-content: space-between; font-size: 11px; color: var(--nfm-dim); padding-top: 6px; }
.nfm-spark { width: 100%; height: 34px; display: block; margin-top: 8px; }

.nfm-core { margin-bottom: 14px; }
.nfm-core-h { display: flex; justify-content: space-between; font-size: 12.5px; margin-bottom: 6px; }
.nfm-core-h b { font-weight: 600; }
.nfm-bar { height: 7px; border-radius: 99px; background: var(--nfm-card2); overflow: hidden; }
.nfm-bar-fill { height: 100%; border-radius: 99px; width: 0; transition: width .5s ease; }
.nfm-tiles { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 4px; }
.nfm-tile { background: var(--nfm-card2); border-radius: 6px; padding: 8px 10px; font-size: 11.5px; color: var(--nfm-dim); }
.nfm-tile b { display: block; margin-top: 4px; font-size: 14px; color: var(--nfm-text); font-weight: 600; }

.nfm-stack { display: flex; height: 34px; border-radius: 6px; overflow: hidden; background: var(--nfm-card2); gap: 2px; }
.nfm-seg { height: 100%; min-width: 0; transition: flex-basis .5s ease; }
.nfm-seg.hatch { background: repeating-linear-gradient(135deg, var(--nfm-border) 0 4px, transparent 4px 8px); }
.nfm-seg.free { background: transparent; }
.nfm-legend-lg { margin-top: 12px; gap: 6px 18px; font-size: 12.5px; }
.nfm-note { font-size: 11.5px; color: var(--nfm-dim); margin-left: auto; font-weight: 400; }

.nfm-table { width: 100%; border-collapse: collapse; font-size: 13px; }
.nfm-table th { text-align: left; font-weight: 600; font-size: 12px; color: var(--nfm-dim); padding: 6px 10px; border-bottom: 1px solid var(--nfm-border); white-space: nowrap; }
.nfm-table th.sort { cursor: pointer; user-select: none; } .nfm-table th.sort:hover { color: var(--nfm-text); }
.nfm-table td { padding: 8px 10px; border-bottom: 1px solid color-mix(in srgb, var(--nfm-border) 60%, transparent); vertical-align: middle; }
.nfm-table tr:last-child td { border-bottom: 0; }
.nfm-table tbody tr:hover td { background: transparent; }
/* The main monitor navigation is a single contained row. Tabs share the available width. */
.nfm-top { min-width: 0; }
.nfm-top .nfm-tabs {
  display: flex; flex: 0 0 100%; order: 5; box-sizing: border-box;
  width: 100%; max-width: 100%; min-width: 0; overflow: hidden;
  padding: 3px; gap: 2px; scrollbar-width: none;
}
.nfm-top .nfm-tabs .nfm-tab {
  display: flex; flex: 1 1 0; min-width: 0; max-width: 100%;
  align-items: center; justify-content: center; gap: 4px;
  padding: 5px 3px; font-size: clamp(10px, .75vw, 11px);
  line-height: 1.2; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.nfm-top .nfm-tabs .nfm-ti::before {
  flex: 0 0 13px; width: 13px; height: 13px; margin-right: 0;
}
@media (max-width: 1100px) {
  /* Compact navigation: show all destinations as evenly sized icon tabs.
     Full labels remain available through title and aria-label. */
  .nfm-top > .nfm-tabs {
    display: flex !important;
    flex: 0 0 100% !important;
    width: 100% !important;
    max-width: 100% !important;
    min-width: 0 !important;
    overflow: hidden !important;
    box-sizing: border-box;
  }
  .nfm-top > .nfm-tabs > .nfm-tab.nfm-ti {
    display: flex !important;
    flex: 1 1 0 !important;
    width: auto !important;
    min-width: 0 !important;
    max-width: none !important;
    justify-content: center;
    align-items: center;
    gap: 0 !important;
    padding-left: 0 !important;
    padding-right: 0 !important;
    font-size: 0 !important;
    line-height: 0 !important;
    text-indent: 0 !important;
    white-space: nowrap;
    overflow: hidden;
  }
  .nfm-top > .nfm-tabs > .nfm-tab.nfm-ti::before {
    display: block !important;
    flex: 0 0 16px !important;
    width: 16px !important;
    height: 16px !important;
    margin: 0 !important;
  }
}
@media (max-width: 640px) {
  .nfm-top .nfm-tabs { gap: 1px; padding: 2px; }
  .nfm-top .nfm-tabs .nfm-tab { min-height: 40px; padding: 6px 1px; }
  .nfm-card-title { flex-wrap: wrap; row-gap: 8px; }
  .nfm-card-title > .nfm-spacer { flex: 0 0 100%; height: 0; margin: 0; }
  .nfm-card-title > .nfm-note-s, .nfm-card-title > .nfm-legend { flex: 1 0 100%; }
}
.nfm-cfg-layout { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:14px; align-items:start; }
.nfm .nfm-cfg-g { border:1px solid var(--nfm-border); border-radius:var(--nfm-r); background:var(--nfm-card2); padding:0; min-width:0; overflow:hidden; align-self:start; }
.nfm .nfm-cfg-head { display:flex; align-items:center; gap:10px; min-height:52px; margin:0; padding:9px 14px; list-style:none; cursor:pointer; color:var(--nfm-text); font-size:13px; font-weight:700; background:transparent; border-bottom:1px solid transparent; }
.nfm .nfm-cfg-head::-webkit-details-marker { display:none; }
.nfm .nfm-cfg-g[open] > .nfm-cfg-head { border-bottom-color:var(--nfm-border); }
html #view .nfm-card.nfm-cfg-settings-card:focus-within { border-color:var(--nfm-border); }
.nfm-cfg-icon { display:grid; place-items:center; flex:0 0 32px; width:32px; height:32px; border-radius:10px; color:var(--blue,#1688f8); background:color-mix(in srgb,var(--blue,#1688f8) 14%,var(--nfm-card)); }
.nfm-cfg-icon svg { display:block; width:17px; height:17px; fill:none; stroke:currentColor; stroke-width:1.8; stroke-linecap:round; stroke-linejoin:round; }
.nfm-cfg-heading { min-width:0; flex:1; }
.nfm-cfg-chevron { color:var(--nfm-dim); font-size:17px; transition:transform .18s ease; flex:none; }
.nfm-cfg-g:not([open]) .nfm-cfg-chevron { transform:rotate(-90deg); }
.nfm-cfg-body { padding:13px 14px 15px; min-width:0; }
.nfm-cfg-g .nfm-cfg { grid-template-columns:minmax(0,1fr); gap:10px; align-content:start; }
.nfm .nfm-cfg-telegram { margin-top:14px; padding:14px; }
.nfm-tg-grid { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:14px; align-items:start; }
.nfm .nfm-tg-grid .nfm-cfg-g { background:var(--nfm-card); }
.nfm .nfm-tg-grid .nfm-cfg-body { box-sizing:border-box; }
.nfm-cfg-i.nfm-cfg-toggle { display:flex; flex-direction:row; align-items:center; justify-content:space-between; gap:12px; min-height:38px; width:100%; min-width:0; box-sizing:border-box; color:var(--nfm-text); line-height:1.35; }
.nfm-cfg-toggle .nfm-cfg-f { display:flex; flex:0 0 44px; width:44px; min-width:44px; justify-content:flex-end; align-items:center; margin-left:auto; }
.nfm-cfg-i.nfm-cfg-toggle > .nfm-cfg-f > input.nfm-toggle[type="checkbox"] { appearance:none !important; -webkit-appearance:none !important; display:block !important; position:relative; flex:0 0 40px; width:40px !important; min-width:40px !important; max-width:40px; height:23px !important; min-height:23px; padding:0 !important; margin:0 !important; border:1px solid var(--nfm-border) !important; border-radius:99px !important; background:var(--nfm-card2) !important; box-shadow:none !important; cursor:pointer; }
.nfm-cfg-i.nfm-cfg-toggle > .nfm-cfg-f > input.nfm-toggle[type="checkbox"]::before { content:''; position:absolute; top:2px; left:2px; width:17px; height:17px; border:0; border-radius:50%; background:var(--nfm-dim); transform:none; transition:transform .18s ease,background .18s ease; }
.nfm-cfg-i.nfm-cfg-toggle > .nfm-cfg-f > input.nfm-toggle[type="checkbox"]:checked { background:var(--blue,#1688f8) !important; border-color:var(--blue,#1688f8) !important; }
.nfm-cfg-i.nfm-cfg-toggle > .nfm-cfg-f > input.nfm-toggle[type="checkbox"]:checked::before { transform:translateX(17px); background:#fff; }
.nfm-cfg-i.nfm-cfg-toggle > .nfm-cfg-f > input.nfm-toggle[type="checkbox"]:focus-visible { outline:2px solid var(--blue,#1688f8); outline-offset:2px; }
.nfm-cfg-actions { position:sticky; bottom:8px; z-index:4; display:flex; flex-wrap:wrap; align-items:center; gap:8px; margin:14px -2px 0; padding:10px; border:1px solid var(--nfm-border); border-radius:var(--nfm-r); background:var(--nfm-card); box-shadow:0 8px 24px rgba(30,70,120,.12); backdrop-filter:blur(16px); }
.nfm-cfg-actions .nfm-act { min-height:36px; white-space:normal; }
.nfm-cfg-actions .nfm-act:first-child { background:var(--blue,#1688f8); color:#fff; border-color:transparent; }
.nfm-cfg-help { margin-top:10px; color:var(--nfm-dim); font-size:12px; }
.nfm-cfg-help summary { cursor:pointer; color:var(--nfm-text); font-weight:600; padding:6px 0; }
.nfm-cfg-help > div { padding:8px 0 2px; line-height:1.55; }
@media (max-width:900px) { .nfm-cfg-layout { grid-template-columns:repeat(2,minmax(0,1fr)); } .nfm-tg-grid { grid-template-columns:repeat(2,minmax(0,1fr)); } }
@media (max-width:680px) { .nfm-cfg-layout,.nfm-tg-grid { grid-template-columns:minmax(0,1fr); } .nfm .nfm-cfg-head { min-height:48px; padding:8px 11px; } .nfm .nfm-cfg-body { padding:11px; } .nfm-cfg-actions { position:static; } .nfm-cfg-actions .nfm-act { flex:1 1 100%; } }
.nfm-table .r { text-align: right; font-variant-numeric: tabular-nums; }
.nfm-chip { display: inline-block; font-size: 11px; padding: 1px 8px; border-radius: 99px; background: var(--nfm-card2); border: 1px solid var(--nfm-border); color: var(--nfm-dim); margin-left: 6px; }
.nfm-rate { display: flex; align-items: baseline; gap: 6px; }
.nfm-rate b { font-size: 26px; font-weight: 600; line-height: 1.1; font-variant-numeric: tabular-nums; }
.nfm-rate span { color: var(--nfm-dim); font-size: 13px; }
.nfm-sel { font: inherit; font-size: 13px; padding: 4px 10px; border-radius: 6px; background: var(--nfm-card); color: var(--nfm-text); border: 1px solid var(--nfm-border); height: auto; }
.nfm-host { display: grid; grid-template-columns: minmax(0, 1fr) fit-content(65%); gap: 4px 10px; align-items: center; margin-bottom: 11px; font-size: 13px; }
.nfm-host > * { min-width: 0; }
.nfm-host > b { overflow-wrap: anywhere; }
.nfm-host small { color: var(--nfm-dim); font-size: 11.5px; margin-left: 6px; }
.nfm-host .nfm-bar { grid-column: 1 / -1; height: 5px; }
.nfm-empty { color: var(--nfm-dim); font-size: 13px; padding: 8px 0; }
.nfm-search { font: inherit; font-size: 13px; padding: 5px 10px; border-radius: 6px; background: var(--nfm-card); color: var(--nfm-text); border: 1px solid var(--nfm-border); width: 200px; height: auto; }
.nfm-verdict { display: flex; align-items: center; gap: 12px; margin: 0 0 12px; padding: 12px 16px; border-radius: 12px; border: 1px solid color-mix(in srgb, var(--nfm-vd, #3ddc84) 45%, transparent); background: color-mix(in srgb, var(--nfm-vd, #3ddc84) 12%, transparent); }
.nfm-verdict.ok { --nfm-vd: #3ddc84; } .nfm-verdict.warn { --nfm-vd: #f5a623; } .nfm-verdict.bad { --nfm-vd: #ff5d5d; }
.nfm-vd { width: 12px; height: 12px; border-radius: 50%; background: var(--nfm-vd); box-shadow: 0 0 10px var(--nfm-vd); flex: none; }
.nfm-vd-t { display: flex; flex-direction: column; min-width: 0; } .nfm-vd-t b { font-size: 16px; } .nfm-vd-t small { color: var(--nfm-dim, #8d97a6); font-size: 12px; }
.nfm-linkish { margin-left: auto; background: none; border: 0; color: var(--nfm-dim, #8d97a6); cursor: pointer; font: inherit; font-size: 12px; }
.nfm-more { position: relative; } .nfm-more > summary { list-style: none; } .nfm-more > summary::-webkit-details-marker { display: none; }
.nfm-more-list { position: absolute; z-index: 20; left: 0; top: calc(100% + 6px); min-width: 240px; padding: 6px; display: flex; flex-direction: column; gap: 4px; border-radius: 10px; background: var(--nfm-card, #1b1f27); border: 1px solid var(--nfm-border, #ffffff22); box-shadow: 0 10px 30px #0006; }
.nfm-more-list .nfm-act { width: 100%; justify-content: flex-start; }
.nfm-netline { display: flex; flex-wrap: wrap; gap: 10px 28px; align-items: center; }
.nfm-netline > div { display: flex; flex-direction: column; } .nfm-netline small { color: var(--nfm-dim, #8d97a6); font-size: 12px; } .nfm-netline b { font-size: 20px; font-weight: 600; } .nfm-u { font-size: 13px; font-weight: 400; color: var(--nfm-dim, #8d97a6); }
.nfm-netgo { margin-left: auto; }
.nfm-actions { display: flex; flex-wrap: wrap; gap: 8px; margin: 0 0 12px; }
.nfm-act { display: inline-flex; align-items: center; gap: 8px; font: inherit; font-size: 13px; padding: 7px 14px; border-radius: 6px; cursor: pointer; color: var(--nfm-text);
  background: var(--nfm-card); border: 1px solid var(--nfm-border); border-bottom-color: var(--nf-stroke-strong, var(--nfm-border)); }
.nfm-act:hover { background: var(--nfm-card2); }
.nfm-act svg { width: 16px; height: 16px; stroke: currentColor; fill: none; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.nfm-act.danger { color: var(--error-color-high, #c42b1c); }
.nfm-sig { display: inline-flex; align-items: flex-end; gap: 2px; height: 14px; vertical-align: middle; margin-right: 8px; }
.nfm-sig i { width: 3px; border-radius: 1px; background: var(--nfm-border); }
.nfm-sig i:nth-child(1) { height: 4px; } .nfm-sig i:nth-child(2) { height: 7px; } .nfm-sig i:nth-child(3) { height: 10px; } .nfm-sig i:nth-child(4) { height: 14px; }
.nfm-sig i.on { background: var(--c-up); }
.nfm-sig.weak i.on { background: #e8a30a; }
.nfm-note-s { color: var(--nfm-dim); font-size: 12px; }
.nfm [hidden] { display: none !important; }
.nfm-alerts { display: grid; gap: 8px; margin: 0 0 12px; }
.nfm-alert { padding: 10px 14px; border-radius: var(--nfm-r); font-size: 13px; line-height: 1.4;
  border: 1px solid color-mix(in srgb, #f7a21b 45%, transparent); background: color-mix(in srgb, #f7a21b 13%, var(--nfm-card)); }
.nfm-alert.crit { border-color: color-mix(in srgb, #e5484d 50%, transparent); background: color-mix(in srgb, #e5484d 13%, var(--nfm-card)); }
.nfm-alert b { font-weight: 600; } .nfm-alert small { display: block; color: var(--nfm-dim); font-size: 12px; }
.nfm-hint { padding: 9px 14px; border-radius: 6px; background: var(--nfm-card2); border: 1px solid var(--nfm-border); color: var(--nfm-dim); font-size: 12.5px; margin: 0 0 12px; line-height: 1.45; }
.nfm-hint code { font-size: 12px; }
.nfm-bar-sm { height: 4px; margin-top: 6px; }
.nfm-evlist { max-height: 360px; overflow: auto; }
.nfm-ev-i { display: grid; grid-template-columns: 8px 118px minmax(0, 1fr); gap: 10px; align-items: baseline; padding: 7px 0; font-size: 13px;
  border-bottom: 1px solid color-mix(in srgb, var(--nfm-border) 60%, transparent); }
.nfm-pin { border: 0; background: none; cursor: pointer; color: var(--nfm-dim); font-size: 14px; padding: 0 6px; }
.nfm-pin.on { color: #f7a21b; }
.nfm-ev-i.nt { grid-template-columns: 8px minmax(0, 1fr); }
.nfm-ev-i:last-child { border-bottom: 0; }
.nfm-ev-i i { width: 8px; height: 8px; border-radius: 50%; background: var(--nfm-dim); }
.nfm-ev-i.warn i { background: #f7a21b; } .nfm-ev-i.crit i { background: #e5484d; } .nfm-ev-i.ok i { background: #13a10e; }
.nfm-ev-i time { color: var(--nfm-dim); font-size: 12px; font-variant-numeric: tabular-nums; white-space: nowrap; }
.nfm-rlog { max-height: min(620px, 68vh); padding: 2px 4px 4px 2px; }
.nfm-rlog-item { border-bottom: 1px solid color-mix(in srgb, var(--nfm-border) 58%, transparent); }
.nfm-rlog-item:last-child { border-bottom: 0; }
.nfm-rlog-item > summary { list-style: none; cursor: pointer; border: 0; border-radius: 6px; padding: 8px 8px; }
.nfm-rlog-item > summary::-webkit-details-marker { display: none; }
.nfm-rlog-item > summary::marker { content: ''; }
.nfm-rlog-item > summary:hover { background: color-mix(in srgb, var(--nfm-card2) 74%, transparent); }
.nfm-rlog .nfm-ev-i { grid-template-columns: 8px 118px minmax(0, 1fr); align-items: center; gap: 10px; }
.nfm-rlog .nfm-ev-i.crit { background: color-mix(in srgb, #e5484d 13%, var(--nfm-card)); box-shadow: inset 2px 0 #e5484d; }
.nfm-rlog .nfm-ev-i.warn { background: color-mix(in srgb, #e8a30a 9%, var(--nfm-card)); box-shadow: inset 2px 0 color-mix(in srgb, #e8a30a 72%, transparent); }
.nfm-rlog .nfm-ev-i.notice { background: color-mix(in srgb, #4b9bea 5%, transparent); }
.nfm-log-line { display: flex; align-items: center; gap: 8px; min-width: 0; flex-wrap: wrap; }
.nfm-log-service { flex: 0 0 auto; font-weight: 650; color: var(--nfm-text); }
.nfm-log-level { flex: 0 0 auto; display: inline-flex; align-items: center; border-radius: 999px; padding: 2px 7px; font-size: 10px; line-height: 1.35; font-weight: 750; letter-spacing: .035em; color: var(--nfm-dim); background: color-mix(in srgb, var(--nfm-dim) 12%, transparent); }
.nfm-log-level.crit { color: #ff777b; background: color-mix(in srgb, #e5484d 18%, transparent); }
.nfm-log-level.warn { color: #ffc44d; background: color-mix(in srgb, #e8a30a 18%, transparent); }
.nfm-log-level.notice, .nfm-log-level.info { color: #72baff; background: color-mix(in srgb, #398be5 16%, transparent); }
.nfm-log-level.debug { color: var(--nfm-dim); background: color-mix(in srgb, var(--nfm-dim) 10%, transparent); }
.nfm-log-text { min-width: 0; overflow-wrap: anywhere; }
.nfm-log-summary, .nfm-log-tools { display: flex; align-items: center; flex-wrap: wrap; gap: 7px; margin: 8px 0; }
.nfm-log-summary { color: var(--nfm-dim); font-size: 11px; }
.nfm-log-diagnostics { margin:10px 0 12px; padding:10px; border:1px solid var(--nfm-border); border-radius:9px; background:color-mix(in srgb,var(--nfm-card2) 55%,transparent); }
.nfm-log-diagnostics-head { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:6px 12px; margin-bottom:8px; font-size:12px; }
.nfm-log-diagnostics-head span, .nfm-log-diagnostic small { color:var(--nfm-dim); font-size:11px; font-weight:400; }
.nfm-log-diagnostic-list { display:grid; grid-template-columns:repeat(auto-fit,minmax(180px,1fr)); gap:7px; }
.nfm-log-diagnostic { display:grid; grid-template-columns:minmax(0,1fr) auto; gap:3px 8px; align-items:center; padding:8px 10px; border:1px solid var(--nfm-border); border-radius:7px; text-align:left; color:var(--nfm-text); background:var(--nfm-card); cursor:pointer; }
.nfm-log-diagnostic:hover, .nfm-log-diagnostic.on { border-color:var(--nfm-accent); background:var(--nfm-card2); }
.nfm-log-diagnostic b { font-size:13px; font-variant-numeric:tabular-nums; }
.nfm-log-diagnostic small { grid-column:1/-1; }
.nfm-log-diagnostic.crit b { color:#ff777b; } .nfm-log-diagnostic.warn b { color:#ffc44d; }
.nfm-log-diagnostics-empty { color:var(--nfm-dim); font-size:11px; }
.nfm-log-repeat { flex:0 0 auto; padding:2px 7px; border:1px solid var(--nfm-border); border-radius:999px; color:var(--nfm-text); background:var(--nfm-card2); font-size:10px; font-weight:700; }
.nfm-log-occurrences { display:grid; gap:5px; margin:0 0 8px; }
.nfm-log-occurrences > div { display:grid; grid-template-columns:150px 110px minmax(0,1fr); gap:8px; padding:5px 7px; border-radius:5px; background:color-mix(in srgb,var(--nfm-card) 75%,transparent); font-size:11px; }
.nfm-log-occurrences time, .nfm-log-occurrences > div > span:nth-child(2) { color:var(--nfm-dim); }
@media (max-width:720px) { .nfm-log-occurrences > div { grid-template-columns:1fr; gap:2px; } .nfm-log-diagnostic-list { grid-template-columns:1fr 1fr; } }
@media (max-width:420px) { .nfm-log-diagnostic-list { grid-template-columns:1fr; } }

.nfm-log-count { display: inline-flex; align-items: center; gap: 5px; padding: 4px 8px; border: 1px solid var(--nfm-border); border-radius: 999px; background: var(--nfm-card2); }
.nfm-log-count b { color: var(--nfm-text); font-variant-numeric: tabular-nums; }
.nfm-log-count.crit b { color: #ff777b; } .nfm-log-count.warn b { color: #ffc44d; } .nfm-log-count.info b { color: #72baff; }
.nfm-log-tab-count { display: inline-block; min-width: 18px; margin-left: 5px; padding: 1px 5px; border-radius: 999px; background: color-mix(in srgb, var(--nfm-dim) 14%, transparent); font-size: 10px; font-variant-numeric: tabular-nums; }
.nfm-log-tools { margin: 8px 0 10px; }
.nfm-log-tools .nfm-btn { min-height: 30px; }
.nfm-log-status { margin-left: auto; color: var(--nfm-dim); font-size: 11px; }
.nfm-log-detail { margin: 0 8px 9px 136px; padding: 10px 12px; border: 1px solid var(--nfm-border); border-radius: 7px; background: var(--nfm-card2); }
.nfm-log-detail-head { display: flex; align-items: flex-start; justify-content: space-between; flex-wrap: wrap; gap: 8px; margin-bottom: 8px; }
.nfm-log-detail-meta { display: flex; flex-wrap: wrap; gap: 8px 16px; color: var(--nfm-dim); font-size: 11px; }
.nfm-log-detail-meta b { color: var(--nfm-text); font-weight: 600; }
.nfm-log-full { margin: 0; padding: 8px 10px; border-radius: 5px; background: color-mix(in srgb, var(--nfm-card) 85%, transparent); color: var(--nfm-text); font: 12px/1.5 ui-monospace, SFMono-Regular, Consolas, monospace; white-space: pre-wrap; overflow-wrap: anywhere; }
.nfm-log-more { display: flex; justify-content: center; padding: 8px 0 2px; }
@media (max-width: 720px) {
  .nfm-rlog .nfm-ev-i { grid-template-columns: 7px 88px minmax(0, 1fr); gap: 6px; padding: 8px 5px; }
  .nfm-rlog .nfm-ev-i time { font-size: 10px; }
  .nfm-log-detail { margin-left: 8px; }
  .nfm-log-status { width: 100%; margin-left: 0; }
}
.nfm-tiles.t4 { grid-template-columns: 1fr 1fr; }
.nfm-cfg { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 12px 18px; }
.nfm-cfg-i { display: flex; flex-direction: column; gap: 4px; min-width:0; font-size: 12.5px; color: var(--nfm-dim); }
.nfm-cfg-f { display: flex; align-items: center; gap: 8px; width:100%; min-width:0; }
.nfm-cfg-f > .nfm-in { flex:1 1 0; min-width:0; box-sizing:border-box; }
.nfm-cfg-f em { font-style: normal; min-width: 22px; }
.nfm-in { font: inherit; font-size: 13px; padding: 5px 10px; border-radius: 6px; background: var(--nfm-card); color: var(--nfm-text); border: 1px solid var(--nfm-border); width: 100%; height: auto; }
.nfm-diag { width: 100%; height: 320px; font: 12px/1.45 ui-monospace, Consolas, monospace; padding: 10px; border-radius: 6px; background: var(--nfm-card2); color: var(--nfm-text); border: 1px solid var(--nfm-border); resize: vertical; }
.nfm-diag-panel { display: flex; flex-direction: column; gap: 8px; height: auto !important; min-height: 0; min-width: 0; max-width: 100%; box-sizing: border-box; overflow: visible; }
`;

const telegram = `.nfm-tg-page{--tg-cyan:#19bfff;--tg-blue:#087cf0;--tg-green:#20cf83;min-width:0;display:block;font-family:inherit;font-size:13px;line-height:1.45}
.nfm-tg-page :where(button,input,select,textarea){font-family:inherit}
.nfm-tg-page .nfm-card{min-width:0;padding:17px 18px;border:1px solid color-mix(in srgb,var(--nfm-accent) 18%,var(--nfm-border));border-radius:16px;background:linear-gradient(145deg,color-mix(in srgb,var(--nfm-card) 96%,#10294a),var(--nfm-card) 72%);box-shadow:0 10px 28px rgba(0,0,0,.10);overflow:hidden}
.nfm-tg-page .nfm-card::after{height:54px;opacity:.35;pointer-events:none}
.nfm-tg-page .nfm-card:hover{transform:none;box-shadow:0 10px 28px rgba(0,0,0,.12)}
.nfm-tg-page .nfm-card-title{display:flex;align-items:center;gap:10px;min-height:24px;margin:0 0 14px;font-size:15px;font-weight:750;letter-spacing:-.01em}
.nfm-tg-page .nfm-card-title .nf-ci{display:block;width:20px!important;height:20px!important;flex:0 0 20px;margin:0!important;vertical-align:0}
.nfm-tg-page .nfm-tg-note,.nfm-tg-page .nfm-note-s,.nfm-tg-page .nfm-tg-mode-copy small,.nfm-tg-page .nfm-tg-output-detail,.nfm-tg-page .nfm-tg-output-help,.nfm-tg-page .nfm-tg-disclosure-hint{font-size:11px;line-height:1.45}
.nfm-tg-page .nfm-tg-output-state,.nfm-tg-page .nfm-tg-output-count{font-size:10px}
.nfm-tg-hero{display:flex;align-items:center;justify-content:space-between;gap:18px;flex-wrap:wrap;padding:16px 20px;margin:0 0 14px;border:1px solid color-mix(in srgb,var(--tg-cyan) 36%,var(--nfm-border));border-radius:20px;background:radial-gradient(ellipse at 45% -70%,color-mix(in srgb,var(--tg-cyan) 20%,transparent),transparent 65%),linear-gradient(110deg,color-mix(in srgb,#087cf0 13%,var(--nfm-card)),color-mix(in srgb,var(--nfm-card) 96%,#10294a) 62%);box-shadow:0 10px 34px rgba(0,90,190,.12)}
.nfm-tg-brand{display:flex;align-items:center;gap:16px;min-width:0}
.nfm-tg-logo{width:54px;height:54px;display:grid;place-items:center;flex:0 0 54px;border-radius:17px;background:linear-gradient(145deg,#23c5ff,#0877ed);color:white;font-size:29px;font-weight:800;box-shadow:0 7px 22px #168fd244}
.nfm-tg-logo svg{width:29px;height:29px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.nfm-tg-brand h2{margin:0 0 4px;font-size:22px;letter-spacing:-.025em}
.nfm-tg-brand .nfm-sub{font-size:12px;opacity:.75}
.nfm-tg-master{display:flex;align-items:center;gap:14px;padding:9px 14px;border:1px solid var(--nfm-border);border-radius:999px;background:color-mix(in srgb,var(--nfm-card) 88%,transparent);font-size:12px;font-weight:650}
.nfm-tg-hero-route{display:flex;align-items:center;gap:11px;flex:1 1 260px;min-width:220px;max-width:440px;padding:10px 14px;border:1px solid color-mix(in srgb,var(--tg-green) 34%,var(--nfm-border));border-radius:15px;background:color-mix(in srgb,var(--tg-green) 7%,var(--nfm-card));box-shadow:inset 0 1px rgba(255,255,255,.08)}
.nfm-tg-hero-route-mark{display:grid;place-items:center;width:36px;height:36px;flex:0 0 36px;border-radius:12px;background:color-mix(in srgb,var(--tg-green) 16%,var(--nfm-card));color:var(--tg-green);font-size:19px;font-weight:850}
.nfm-tg-hero-route-copy{display:grid;gap:2px;min-width:0}
.nfm-tg-hero-route-copy>small:first-child{font-size:8px;line-height:1.2;font-weight:850;letter-spacing:.11em;color:var(--nfm-dim)}
.nfm-tg-hero-route-copy>b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:14px;line-height:1.3;font-weight:800}
.nfm-tg-hero-route-copy>small:last-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:10px;color:var(--nfm-dim)}
.nfm-tg-hero-route.is-pending{border-color:var(--nfm-border);background:color-mix(in srgb,var(--nfm-card2) 72%,transparent)}
.nfm-tg-hero-route.is-pending .nfm-tg-hero-route-mark{background:color-mix(in srgb,var(--tg-cyan) 13%,var(--nfm-card));color:var(--tg-cyan)}
.nfm-tg-hero-route.is-active{border-color:color-mix(in srgb,var(--tg-green) 46%,var(--nfm-border));background:linear-gradient(100deg,color-mix(in srgb,var(--tg-green) 11%,var(--nfm-card)),var(--nfm-card) 82%)}
.nfm-tg-hero-route.is-active .nfm-tg-hero-route-mark{background:color-mix(in srgb,var(--tg-green) 17%,var(--nfm-card));color:var(--tg-green)}
.nfm-tg-hero-route.is-blocked{border-color:color-mix(in srgb,#e05252 54%,var(--nfm-border));background:color-mix(in srgb,#e05252 8%,var(--nfm-card))}
.nfm-tg-hero-route.is-blocked .nfm-tg-hero-route-mark{background:color-mix(in srgb,#e05252 16%,var(--nfm-card));color:#e05252}
.nfm-tg-hero-route.is-system{border-color:color-mix(in srgb,var(--tg-cyan) 30%,var(--nfm-border));background:color-mix(in srgb,var(--tg-cyan) 6%,var(--nfm-card))}
.nfm-tg-hero-route.is-system .nfm-tg-hero-route-mark{background:color-mix(in srgb,var(--tg-cyan) 14%,var(--nfm-card));color:var(--tg-cyan)}
.nfm-tg-main-grid{display:grid;grid-template-columns:minmax(340px,.78fr) minmax(0,1.22fr);align-items:start;gap:14px;margin-bottom:14px}
.nfm-tg-left-column{display:grid;gap:14px;min-width:0}
.nfm-tg-status-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));align-items:stretch;gap:14px;margin-bottom:14px}
.nfm-tg-options-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;margin:0}
.nfm-tg-footer-stack{display:grid;gap:12px;min-width:0}
.nfm-tg-page .nfm-card-title:before{content:"";width:4px;height:19px;flex:0 0 4px;border-radius:4px;background:linear-gradient(180deg,var(--tg-cyan),var(--tg-blue));box-shadow:0 0 12px color-mix(in srgb,var(--tg-cyan) 45%,transparent)}
.nfm-tg-connection-body{display:grid;gap:10px}
.nfm-tg-connection-tools{padding-top:2px}
.nfm-tg-page .nfm-cfg{margin-bottom:9px}
.nfm-tg-page .nfm-cfg label,.nfm-tg-page .nfm-lbl{font-size:11px;font-weight:600}
.nfm-tg-page input:not([type=checkbox]):not([type=radio]),.nfm-tg-page select{min-height:37px;border-radius:10px}
.nfm-tg-help{padding:10px 12px;border:1px solid var(--nfm-border);border-radius:11px;background:color-mix(in srgb,var(--nfm-card2) 68%,transparent);font-size:11px}
.nfm-tg-help summary{cursor:pointer;font-weight:700;color:var(--nfm-text)}
.nfm-tg-help>div{padding-top:8px;color:var(--nfm-dim);line-height:1.5}
.nfm-tg-connect-actions{display:flex;gap:8px;flex-wrap:wrap}
.nfm-tg-connect-actions .nfm-act,.nfm-tg-route-actions .nfm-act{min-height:38px;padding:8px 12px;font-size:11px;border-radius:9px}
.nfm-tg-test-button:not(:disabled),.nfm-tg-page .nfm-act-primary{border-color:color-mix(in srgb,var(--tg-blue) 72%,var(--nfm-border));background:linear-gradient(135deg,#087cf0,#075ac8);color:#fff;font-weight:750;box-shadow:0 5px 16px #087cf033}
.nfm-tg-test-button:disabled{opacity:.4;cursor:not-allowed}
.nfm-tg-mode-list{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px}
.nfm-tg-mode-choice{position:relative;display:flex;flex-direction:column;align-items:flex-start;gap:9px;min-width:0;min-height:100px;padding:13px;border:1px solid var(--nfm-border);border-radius:13px;background:linear-gradient(145deg,color-mix(in srgb,var(--nfm-card2) 76%,transparent),var(--nfm-card));cursor:pointer;transition:border-color .16s ease,background .16s ease,box-shadow .16s ease}
.nfm-tg-mode-icon{position:absolute;right:13px;top:12px;width:23px;height:23px;display:grid;place-items:center;color:var(--tg-cyan)}
.nfm-tg-mode-icon svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.nfm-tg-mode-choice:hover{border-color:var(--tg-cyan);box-shadow:0 5px 18px color-mix(in srgb,var(--tg-cyan) 10%,transparent)}
.nfm-tg-mode-choice:has(input:checked){border-color:var(--tg-cyan);background:linear-gradient(145deg,color-mix(in srgb,var(--tg-blue) 18%,var(--nfm-card)),var(--nfm-card));box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--tg-cyan) 58%,transparent),0 7px 22px color-mix(in srgb,var(--tg-blue) 13%,transparent)}
.nfm-tg-mode-choice input{margin:0;width:17px;height:17px;accent-color:var(--tg-blue)}
.nfm-tg-mode-copy{display:flex;flex-direction:column;gap:4px;min-width:0}
.nfm-tg-mode-copy b{font-size:13px;font-weight:750}
.nfm-tg-mode-copy small{font-size:10px;line-height:1.4;color:var(--nfm-dim)}
.nfm-tg-mode-pane{margin-top:12px;padding:13px;border:1px solid color-mix(in srgb,var(--tg-cyan) 14%,var(--nfm-border));border-radius:14px;background:color-mix(in srgb,var(--nfm-card2) 62%,transparent)}
.nfm-tg-vpn-pane{display:grid;gap:10px}
.nfm-tg-output-heading{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:2px;font-size:13px}
.nfm-tg-output-count{padding:4px 9px;border-radius:999px;background:color-mix(in srgb,var(--tg-blue) 13%,var(--nfm-card));font-size:10px;font-weight:750;color:var(--nfm-text)}
.nfm-tg-output-list{display:grid;grid-template-columns:1fr;gap:7px;max-height:min(65vh,560px);overflow-y:auto;overflow-x:hidden;padding:2px 3px 2px 2px;scrollbar-gutter:auto}
.nfm-tg-output-choice{display:flex;align-items:center;gap:11px;width:100%;min-width:0;min-height:54px;padding:10px 13px;border:1px solid var(--nfm-border);border-radius:13px;background:color-mix(in srgb,var(--nfm-card) 94%,transparent);color:var(--nfm-text);font:inherit;font-size:12px;line-height:1.3;text-align:left;cursor:pointer!important;pointer-events:auto;touch-action:manipulation;transition:border-color .16s ease,background .16s ease,box-shadow .16s ease,transform .16s ease}
.nfm-tg-output-choice:hover{border-color:var(--tg-cyan);background:color-mix(in srgb,var(--tg-blue) 8%,var(--nfm-card));transform:translateY(-1px)}
.nfm-tg-output-choice:focus-visible{outline:2px solid var(--tg-cyan);outline-offset:2px}
.nfm-tg-output-choice.selected{border-color:var(--tg-cyan);background:linear-gradient(100deg,color-mix(in srgb,var(--tg-blue) 17%,var(--nfm-card)),var(--nfm-card));box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--tg-cyan) 48%,transparent)}
.nfm-tg-output-choice.is-active{border-color:color-mix(in srgb,var(--tg-green) 45%,var(--nfm-border));border-left:3px solid var(--tg-green);background:linear-gradient(100deg,color-mix(in srgb,var(--tg-green) 10%,var(--nfm-card)),var(--nfm-card) 72%)}
.nfm-tg-output-radio{width:18px;height:18px;flex:0 0 18px;border:1.7px solid var(--nfm-dim);border-radius:50%;display:grid;place-items:center}
.nfm-tg-output-choice.selected .nfm-tg-output-radio{border-color:var(--tg-cyan)}
.nfm-tg-output-choice.selected .nfm-tg-output-radio:after{content:"";width:8px;height:8px;border-radius:50%;background:var(--tg-cyan);box-shadow:0 0 9px var(--tg-cyan)}
.nfm-tg-output-copy{display:flex;flex-direction:column;gap:3px;min-width:0;flex:1}
.nfm-tg-output-name{min-width:0;overflow-wrap:anywhere;font-size:12px;font-weight:750}
.nfm-tg-output-detail{color:var(--nfm-dim);font-size:10px;overflow-wrap:anywhere}
.nfm-tg-output-state{flex:0 0 auto;max-width:130px;padding:5px 9px;border-radius:999px;background:color-mix(in srgb,var(--nfm-card2) 85%,transparent);text-align:center;font-size:9px;line-height:1.2;letter-spacing:.025em;font-weight:800;color:var(--nfm-dim)}
.nfm-tg-output-state.is-active{color:var(--tg-green);background:color-mix(in srgb,var(--tg-green) 13%,var(--nfm-card))}
.nfm-tg-output-state.is-verified{color:var(--tg-cyan);background:color-mix(in srgb,var(--tg-cyan) 12%,var(--nfm-card))}
.nfm-tg-output-state.is-found{color:#d9a64c}
.nfm-tg-output-state.is-unavailable{color:#df8550}
.nfm-tg-output-selection{padding:10px 12px;border:1px solid var(--nfm-border);border-radius:10px;background:color-mix(in srgb,var(--nfm-card2) 72%,transparent);font-size:11px;line-height:1.45;overflow-wrap:anywhere}
.nfm-tg-output-help{font-size:10px;line-height:1.45;color:var(--nfm-dim)}
.nfm-tg-route-actions{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:13px}
.nfm-tg-route-actions .nfm-act-primary{margin-left:auto}
.nfm-tg-mode-description{margin-top:10px;font-size:10px}
.nfm-tg-route-state{margin-top:10px;padding:10px 12px;border:1px solid var(--nfm-border);border-radius:10px;background:color-mix(in srgb,var(--nfm-card2) 65%,transparent);font-size:11px}
.nfm-tg-page .nfm-tg-info-row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 0;border-bottom:1px solid var(--nfm-border);font-size:11px}
.nfm-tg-page .nfm-tg-info-row:last-of-type{border-bottom:0}
.nfm-tg-page .nfm-tg-note{margin-top:9px;padding:10px 11px;font-size:10px;line-height:1.45;border-radius:10px;background:color-mix(in srgb,var(--nfm-card2) 68%,transparent)}
.nfm-tg-page .nfm-tg-state{margin-top:9px;padding:10px 11px;font-size:11px;border:1px solid var(--nfm-border);border-radius:10px;background:color-mix(in srgb,var(--nfm-card2) 55%,transparent)}
.nfm-tg-page .nfm-tg-state.is-good{border-color:color-mix(in srgb,var(--tg-green) 55%,var(--nfm-border));background:color-mix(in srgb,var(--tg-green) 8%,var(--nfm-card))}
.nfm-tg-page .nfm-tg-state.is-bad{border-color:color-mix(in srgb,#e05252 55%,var(--nfm-border));background:color-mix(in srgb,#e05252 8%,var(--nfm-card))}
.nfm-tg-disclosure{min-width:0;border:1px solid var(--nfm-border);border-radius:14px;background:linear-gradient(145deg,color-mix(in srgb,var(--nfm-card) 95%,#10294a),var(--nfm-card));padding:0 15px;overflow:hidden}
.nfm-tg-disclosure>summary{display:flex;align-items:center;gap:10px;min-height:54px;cursor:pointer;list-style:none;font-weight:750;font-size:13px}
.nfm-tg-disclosure>summary::-webkit-details-marker{display:none}
.nfm-tg-disclosure>summary:after{content:"+";margin-left:auto;color:var(--tg-cyan);font-size:20px}
.nfm-tg-disclosure[open]>summary:after{content:"−"}
.nfm-tg-disclosure-icon{display:grid;place-items:center;width:30px;height:30px;flex:0 0 30px;border-radius:9px;background:color-mix(in srgb,var(--tg-blue) 16%,var(--nfm-card2));color:var(--tg-cyan)}
.nfm-tg-disclosure-icon svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.nfm-tg-disclosure-hint{margin-left:auto;color:var(--nfm-dim);font-size:10px;font-weight:400}
.nfm-tg-disclosure[open] .nfm-tg-disclosure-hint{display:none}
.nfm-tg-disclosure .nfm-cfg-g{border:0;padding:0 0 12px;background:transparent;box-shadow:none}
.nfm-tg-disclosure .nfm-cfg-head{display:none}
.nfm-tg-disclosure .nfm-cfg-body{padding:0}
.nfm-tg-advanced{margin:0;border:1px solid var(--nfm-border);border-radius:14px;overflow:hidden}
.nfm-tg-advanced .nfm-cfg-head{min-height:52px;padding:0 16px 0 0}
.nfm-tg-advanced .nfm-cfg-body{padding:12px 16px}
.nfm-tg-save-row{display:flex;align-items:center;gap:16px;flex-wrap:wrap}
.nfm-tg-save-row>div:first-child{flex:1;min-width:220px}
.nfm-tg-save-row>div:first-child b{font-size:13px}
.nfm-tg-save-row .nfm-note-s{font-size:10px}
.nfm-tg-save-row .nfm-act{min-height:42px;padding:9px 18px;border-radius:10px}
.nfm-tg-save-row .nfm-act-primary{background:linear-gradient(135deg,#087cf0,#075ac8);color:#fff;min-height:40px;padding:8px 16px;font-size:12px;line-height:1.2;box-sizing:border-box}
.nfm-tg-status-grid .nfm-card{height:100%}
.nfm-tg-page .nfm-grid{margin-bottom:0}
@media(max-width:1100px){.nfm-tg-main-grid{grid-template-columns:minmax(290px,.78fr) minmax(0,1.22fr)}.nfm-tg-status-grid{gap:10px}}
@media(max-width:820px){.nfm-tg-main-grid{grid-template-columns:1fr}.nfm-tg-left-column{grid-template-columns:1fr 1fr;align-items:start}.nfm-tg-status-grid{grid-template-columns:1fr 1fr}.nfm-tg-status-grid .nfm-card:last-child{grid-column:1/-1}}
@media(max-width:600px){.nfm-tg-left-column,.nfm-tg-status-grid{grid-template-columns:1fr}.nfm-tg-status-grid .nfm-card:last-child{grid-column:auto}.nfm-tg-mode-list{grid-template-columns:1fr}.nfm-tg-mode-choice{min-height:0;flex-direction:row;align-items:center}.nfm-tg-output-choice{min-height:54px}.nfm-tg-output-state{max-width:104px;font-size:8px}.nfm-tg-hero{padding:13px 15px}.nfm-tg-brand{gap:11px}.nfm-tg-logo{width:46px;height:46px;flex-basis:46px}.nfm-tg-brand h2{font-size:18px}.nfm-tg-hero-route{flex-basis:100%;max-width:none;order:3}.nfm-tg-master{width:100%;justify-content:space-between}.nfm-tg-connect-actions .nfm-act{flex:1 1 100%}.nfm-tg-route-actions .nfm-act{flex:1 1 100%}.nfm-tg-route-actions .nfm-act-primary{margin-left:0}}
@media(prefers-reduced-motion:reduce){.nfm-tg-page *{transition:none!important;animation:none!important}}
.nfm-tg-manage-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-items:stretch;gap:14px}
.nfm-tg-manage-grid .nfm-card{height:100%}
.nfm-tg-opts,.nfm-tg-access{display:grid;gap:10px}
.nfm-tg-page .nfm-tg-opt{display:flex;align-items:center;gap:12px;width:100%;min-height:62px;padding:11px 13px;border:1px solid var(--nfm-border);border-radius:13px;background:color-mix(in srgb,var(--nfm-card2) 55%,transparent);box-sizing:border-box;cursor:pointer;transition:border-color .16s ease,background .16s ease}
.nfm-tg-page label.nfm-tg-opt:hover{border-color:var(--tg-cyan)}
.nfm-tg-page label.nfm-tg-opt:has(input:checked){border-color:color-mix(in srgb,var(--tg-cyan) 45%,var(--nfm-border));background:linear-gradient(100deg,color-mix(in srgb,var(--tg-blue) 11%,var(--nfm-card)),var(--nfm-card) 85%)}
.nfm-tg-access-head{cursor:default;min-height:0}
.nfm-tg-opt-icon{display:grid;place-items:center;width:34px;height:34px;flex:0 0 34px;border-radius:10px;background:color-mix(in srgb,var(--tg-blue) 16%,var(--nfm-card2));color:var(--tg-cyan)}
.nfm-tg-opt-icon svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.nfm-tg-opt-copy{display:flex;flex-direction:column;gap:3px;min-width:0;flex:1}
.nfm-tg-opt-copy b{font-size:12.5px;font-weight:750}
.nfm-tg-opt-copy small{font-size:10.5px;line-height:1.4;color:var(--nfm-dim)}
.nfm-tg-cmds-title{margin-top:4px;font-size:11px;font-weight:750;color:var(--nfm-dim);letter-spacing:.03em}
.nfm-tg-cmds{display:flex;flex-wrap:wrap;gap:6px}
.nfm-tg-cmd{display:inline-flex;align-items:center;gap:6px;padding:5px 9px;border:1px solid var(--nfm-border);border-radius:999px;background:color-mix(in srgb,var(--nfm-card2) 60%,transparent)}
.nfm-tg-cmd code{font-size:11px;font-weight:700;color:var(--tg-cyan);background:none;padding:0}
.nfm-tg-cmd small{font-size:10px;color:var(--nfm-dim)}
.nfm-tg-calls{display:grid;gap:6px;margin-top:12px}
.nfm-tg-calls-head{display:flex;justify-content:space-between;align-items:baseline;gap:8px;flex-wrap:wrap}
.nfm-tg-calls-head b{font-size:12px}.nfm-tg-calls-head small{font-size:10px;color:var(--nfm-dim)}
.nfm-tg-call{display:grid;grid-template-columns:minmax(96px,34%) 1fr auto;align-items:center;gap:8px;font-size:11px}
.nfm-tg-call-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:650}
.nfm-tg-call-bar{display:flex;height:8px;border-radius:999px;overflow:hidden;background:color-mix(in srgb,var(--nfm-dim) 18%,transparent)}
.nfm-tg-call-bar i{display:block;height:100%}
.nfm-tg-call-n{font-variant-numeric:tabular-nums;color:var(--nfm-dim)}.nfm-tg-call-n.is-bad{color:#e05252}
.nfm-tg-chips[hidden]{display:none}
.nfm-tg-main-grid{align-items:stretch}
.nfm-tg-left-column{display:flex;flex-direction:column;gap:14px}
.nfm-tg-left-column>.nfm-card:last-child{flex:1 1 auto}
.nfm-tg-status-grid{grid-template-columns:repeat(auto-fit,minmax(260px,1fr))}
.nfm-tg-output-list{overflow-x:hidden}
@media(max-width:600px){.nfm-tg-status-grid{grid-template-columns:1fr}.nfm-tg-page .nfm-card-title{flex-wrap:wrap}.nfm-tg-page .nfm-card-title .nfm-tg-range{margin-left:auto}.nfm-tg-page .nfm-card-title .nfm-tg-range .nfm-act{padding:4px 8px}}
@media(max-width:820px){.nfm-tg-status-grid .nfm-card:last-child{grid-column:auto}}
.nfm-tg-chips{display:flex;flex-wrap:wrap;gap:6px}
.nfm-tg-chip{padding:4px 10px;border-radius:999px;border:1px solid color-mix(in srgb,var(--tg-cyan) 40%,var(--nfm-border));background:color-mix(in srgb,var(--tg-blue) 12%,var(--nfm-card));font-size:11px;font-weight:700;font-variant-numeric:tabular-nums}
.nfm-tg-chip.is-bad{border-color:#e05252;color:#e05252}
.nfm-tg-access .nfm-tg-state{margin-top:0}
.nfm-tg-save-row .nfm-tg-state:empty{display:none}
@media(max-width:820px){.nfm-tg-manage-grid{grid-template-columns:1fr}}
.nfm-tg-parts{margin-top:14px}.nfm-tg-parts-bar{display:flex;gap:2px;height:14px;border-radius:7px;overflow:hidden;margin:8px 0}.nfm-tg-parts-bar i{display:block;min-width:3px}.nfm-tg-parts-list{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:11px}.nfm-tg-parts-list span{display:inline-flex;align-items:center;gap:5px}.nfm-tg-parts-list span i{width:9px;height:9px;border-radius:3px;flex:none}
.nfm-tg-health-actions{display:flex;gap:8px;margin-top:12px}.nfm-tg-health-actions .nfm-act{min-height:38px;padding:8px 12px;font-size:11px;border-radius:9px}
.nfm-tg-page .nfm-card-title .nfm-tg-range{display:flex;gap:6px;margin:0 0 0 auto;flex:0 0 auto}.nfm-tg-range{display:flex;gap:6px;margin-top:10px}.nfm-tg-range .nfm-act{min-height:30px;padding:5px 10px;font-size:10px;border-radius:8px;opacity:.72}.nfm-tg-range .nfm-act.is-active{opacity:1;border-color:var(--tg-blue);color:var(--tg-blue);background:color-mix(in srgb,var(--tg-blue) 13%,transparent)}
.nfm-tg-schedule{margin-top:8px;font-variant-numeric:tabular-nums}
.nfm-tg-health-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:stretch;gap:14px;margin-bottom:14px}
.nfm-tg-health-grid .nfm-card{height:100%}
.nfm-tg-health-top{display:flex;align-items:center;gap:16px;margin-bottom:14px}
.nfm-tg-ring-wrap{flex:0 0 92px;color:var(--nfm-text)}
.nfm-tg-ring{display:block;width:92px;height:92px}
.nfm-tg-tiles{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;flex:1;min-width:0}
.nfm-tg-tiles-4{grid-template-columns:repeat(4,minmax(0,1fr));margin-bottom:12px}
.nfm-tg-tiles-2{grid-template-columns:repeat(2,minmax(0,1fr));margin-bottom:10px}
.nfm-tg-tile{display:grid;gap:3px;min-width:0;padding:9px 11px;border:1px solid var(--nfm-border);border-radius:11px;background:color-mix(in srgb,var(--nfm-card2) 62%,transparent)}
.nfm-tg-tile small{font-size:10px;color:var(--nfm-dim);line-height:1.25}
.nfm-tg-tile b{font-size:15px;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.nfm-tg-tile.is-ok b,.nfm-tg-tile.is-active b{color:var(--tg-green)}
.nfm-tg-tile.is-bad b{color:#e05252}\n.nfm-tg-tile.is-degraded b{color:#d9a64c}
.nfm-tg-tile.is-off b,.nfm-tg-tile.is-pending b{color:var(--nfm-dim)}
.nfm-tg-bars{display:block;width:100%;height:46px;color:var(--nfm-text)}
.nfm-tg-axis{display:flex;justify-content:space-between;margin-top:3px;font-size:9px;color:var(--nfm-dim)}
.nfm-tg-legend{display:flex;flex-wrap:wrap;align-items:center;gap:5px 8px;margin-top:8px;font-size:10px;color:var(--nfm-dim)}
.nfm-tg-legend i{display:inline-block;width:9px;height:9px;border-radius:3px;margin-left:6px}
.nfm-tg-legend i:first-child{margin-left:0}
.nfm-tg-legend .g{background:var(--tg-green)}.nfm-tg-legend .y{background:#d9a64c}.nfm-tg-legend .r{background:#e05252}.nfm-tg-legend .n{background:var(--nfm-dim);opacity:.35}
.nfm-tg-line{display:block;width:100%;height:auto;color:var(--nfm-text)}
.nfm-tg-chart-empty{padding:18px 12px;border:1px dashed var(--nfm-border);border-radius:11px;text-align:center;font-size:11px;color:var(--nfm-dim)}
.nfm-tg-history{display:grid;gap:8px}
.nfm-tg-health-history-body{min-width:0}
.nfm-tg-history-head{display:flex;align-items:baseline;justify-content:space-between;gap:8px;flex-wrap:wrap}
.nfm-tg-history-head>b{font-size:12px;font-weight:750}
.nfm-tg-history-head>small,.nfm-tg-history-foot{font-size:10px;color:var(--nfm-dim)}
.nfm-tg-event-list{display:grid;gap:5px;max-height:190px;overflow-y:auto;overscroll-behavior:contain;padding-right:5px;scrollbar-width:thin;scrollbar-color:var(--nfm-dim) transparent}
.nfm-tg-event-list::-webkit-scrollbar{width:6px}
.nfm-tg-event-list::-webkit-scrollbar-track{background:transparent}
.nfm-tg-event-list::-webkit-scrollbar-thumb{background:color-mix(in srgb,var(--nfm-dim) 55%,transparent);border-radius:6px}
.nfm-tg-event-list::-webkit-scrollbar-thumb:hover{background:var(--nfm-dim)}
.nfm-tg-event-row{display:grid;grid-template-columns:94px minmax(125px,1fr) minmax(60px,.5fr) minmax(0,1.5fr);gap:8px;align-items:center;padding:7px 8px;border-radius:9px;background:color-mix(in srgb,var(--nfm-card) 76%,transparent);font-size:11px;min-width:0}
.nfm-tg-event-row time{font-variant-numeric:tabular-nums;color:var(--nfm-dim)}
.nfm-tg-event-status{font-weight:700;color:#e05252}
.nfm-tg-event-row.is-recovered .nfm-tg-event-status{color:var(--tg-green)}
.nfm-tg-event-row>b{font-size:11px;font-variant-numeric:tabular-nums;white-space:nowrap}
.nfm-tg-event-row>small{font-size:10px;color:var(--nfm-dim);overflow-wrap:anywhere}
.nfm-tg-history-foot{padding-top:2px}
@media(max-width:720px){.nfm-tg-event-row{grid-template-columns:minmax(76px,auto) minmax(0,1fr) auto}.nfm-tg-event-row>small{grid-column:2/-1}}
.nfm-tg-vpn-pane{container-type:inline-size}
.nfm-tg-vpn-split{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;align-items:start}
@container (min-width:500px){.nfm-tg-vpn-split{grid-template-columns:minmax(0,1fr) minmax(0,1.05fr)}}
.nfm-tg-detail{display:grid;gap:2px;min-width:0;padding:13px 14px;border:1px solid color-mix(in srgb,var(--tg-cyan) 24%,var(--nfm-border));border-radius:14px;background:linear-gradient(145deg,color-mix(in srgb,var(--tg-blue) 9%,var(--nfm-card)),var(--nfm-card))}
.nfm-tg-detail-head{display:flex;flex-direction:column;gap:6px;margin-bottom:6px}
.nfm-tg-detail-head>b{font-size:14px;overflow-wrap:anywhere}
.nfm-tg-detail-state{align-self:flex-start;padding:3px 9px;border-radius:999px;font-size:10px;font-weight:800;background:color-mix(in srgb,var(--nfm-card2) 85%,transparent);color:var(--nfm-dim)}
.nfm-tg-detail-state.is-active{color:var(--tg-green);background:color-mix(in srgb,var(--tg-green) 13%,var(--nfm-card))}
.nfm-tg-detail-state.is-verified{color:var(--tg-cyan);background:color-mix(in srgb,var(--tg-cyan) 12%,var(--nfm-card))}
.nfm-tg-detail-state.is-found{color:#d9a64c}.nfm-tg-detail-state.is-unavailable{color:#df8550}
.nfm-tg-detail-chart{margin-top:10px;padding:11px;border:1px solid var(--nfm-border);border-radius:12px;background:color-mix(in srgb,var(--nfm-card) 90%,transparent)}
.nfm-tg-detail-chart-title{display:flex;align-items:baseline;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:9px}
.nfm-tg-detail-chart-title small{font-size:10px;color:var(--nfm-dim)}
@media(max-width:820px){.nfm-tg-health-grid{grid-template-columns:1fr}}
@media(max-width:600px){.nfm-tg-tiles-4{grid-template-columns:repeat(2,minmax(0,1fr))}.nfm-tg-health-top{flex-direction:column;align-items:stretch}.nfm-tg-ring-wrap{align-self:center}}
/* Match the resource monitor's shared Fluent card, button and accent system. */
.nfm-tg-page{--tg-cyan:var(--nfm-accent);--tg-blue:var(--nfm-accent);--tg-green:var(--c-up);font-size:13px;line-height:1.45}
.nfm-tg-page .nfm-card{padding:16px 18px;border:1px solid var(--nfm-border);border-radius:var(--nfm-r);background:var(--nfm-card);box-shadow:none}
.nfm-tg-page .nfm-card::after{height:90px;opacity:1;background:linear-gradient(180deg,color-mix(in srgb,var(--nfm-accent) 9%,transparent),transparent)}
.nfm-tg-page .nfm-card:hover{transform:translateY(-2px);border-color:color-mix(in srgb,var(--nfm-accent) 38%,var(--nfm-border));box-shadow:0 10px 28px -12px color-mix(in srgb,var(--nfm-accent) 45%,transparent)}
.nfm-tg-page .nfm-card-title{min-height:0;margin:0 0 12px;padding:0 0 0 10px;gap:8px;font-size:14px;font-weight:600;line-height:1.3;letter-spacing:0}
.nfm-tg-page .nfm-card-title::before{content:"";position:absolute;left:0;top:2px;bottom:2px;width:3px;height:auto;border-radius:3px;background:var(--nfm-accent);box-shadow:none}
.nfm-tg-page .nfm-card-title .nf-ci{width:16px!important;height:16px!important;flex:0 0 16px;margin:0!important}
.nfm-tg-page .nfm-tg-note,.nfm-tg-page .nfm-note-s{font-size:11px;line-height:1.45}
.nfm-tg-hero{gap:14px;padding:16px 18px;margin:0 0 12px;border:1px solid var(--nfm-border);border-radius:var(--nfm-r);background:var(--nfm-card);box-shadow:none}
.nfm-tg-logo{width:42px;height:42px;flex-basis:42px;border-radius:var(--nf-radius-in,6px);background:var(--nfm-accent);box-shadow:none;font-size:24px}
.nfm-tg-logo svg{width:24px;height:24px}
.nfm-tg-brand h2{font-size:18px;letter-spacing:0}
.nfm-tg-master{padding:7px 11px;border-radius:var(--nf-radius-in,6px);background:var(--nfm-card2);font-size:12px}
.nfm-tg-hero-route{gap:9px;padding:9px 11px;border-radius:var(--nfm-r);background:var(--nfm-card2);box-shadow:none}
.nfm-tg-hero-route-mark{width:30px;height:30px;flex-basis:30px;border-radius:var(--nf-radius-in,6px);font-size:16px}
.nfm-tg-hero-route.is-active{background:color-mix(in srgb,var(--c-up) 8%,var(--nfm-card));box-shadow:none}
.nfm-tg-hero-route.is-blocked{background:color-mix(in srgb,#e05252 8%,var(--nfm-card))}
.nfm-tg-page .nfm-tg-hero-route.is-degraded{border-color:color-mix(in srgb,#d9a64c 52%,var(--nfm-border));background:color-mix(in srgb,#d9a64c 9%,var(--nfm-card))}
.nfm-tg-page .nfm-tg-hero-route.is-degraded .nfm-tg-hero-route-mark{color:#d9a64c}
.nfm-tg-main-grid,.nfm-tg-left-column,.nfm-tg-status-grid,.nfm-tg-health-grid{gap:12px}
.nfm-tg-main-grid,.nfm-tg-status-grid{margin-bottom:12px}
.nfm-tg-mode-choice{min-height:88px;padding:11px;border-radius:var(--nfm-r);background:var(--nfm-card)}
.nfm-tg-mode-choice:has(input:checked){background:color-mix(in srgb,var(--nfm-accent) 8%,var(--nfm-card));box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--nfm-accent) 45%,transparent)}
.nfm-tg-mode-choice:hover{box-shadow:0 4px 14px color-mix(in srgb,var(--nfm-accent) 12%,transparent)}
.nfm-tg-mode-pane{padding:12px;border:1px solid var(--nfm-border);border-radius:var(--nfm-r);background:var(--nfm-card2)}
.nfm-tg-output-count,.nfm-tg-output-selection,.nfm-tg-route-state,.nfm-tg-page .nfm-tg-state{border-radius:var(--nf-radius-in,6px);background:var(--nfm-card2)}
.nfm-tg-output-count{padding:4px 8px}
.nfm-tg-output-list{gap:6px;max-height:330px;container-type:inline-size}
.nfm-tg-output-choice{min-height:48px;padding:8px 10px;border-radius:var(--nf-radius-in,6px);background:var(--nfm-card);flex-wrap:wrap}
.nfm-tg-output-choice:hover{transform:none;background:var(--nfm-card2);box-shadow:none}
.nfm-tg-output-choice.selected{background:color-mix(in srgb,var(--nfm-accent) 8%,var(--nfm-card));box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--nfm-accent) 38%,transparent)}
.nfm-tg-output-choice.is-active{background:color-mix(in srgb,var(--c-up) 7%,var(--nfm-card))}
.nfm-tg-output-state{flex:0 1 auto;min-width:0;max-width:calc(100% - 29px);margin-left:29px;padding:4px 7px;border-radius:var(--nf-radius-in,6px);font-size:9px;letter-spacing:0;white-space:normal;overflow-wrap:anywhere;text-align:left;line-height:1.3}
.nfm-tg-detail-state{max-width:150px;padding:4px 7px;border-radius:var(--nf-radius-in,6px);font-size:9px;letter-spacing:0}
@container (max-width:420px){.nfm-tg-output-choice{flex-wrap:wrap}.nfm-tg-output-state{flex:0 1 auto;min-width:0;max-width:calc(100% - 29px);margin-left:29px;white-space:normal;overflow-wrap:anywhere;text-align:left;line-height:1.3}}
.nfm-tg-output-state.is-verified,.nfm-tg-detail-state.is-verified{color:var(--nfm-accent);background:color-mix(in srgb,var(--nfm-accent) 10%,var(--nfm-card))}
.nfm-tg-output-state.is-active,.nfm-tg-detail-state.is-active{color:var(--c-up);background:color-mix(in srgb,var(--c-up) 10%,var(--nfm-card))}
.nfm-tg-route-actions{gap:7px;margin-top:12px}
.nfm-tg-connect-actions .nfm-act,.nfm-tg-route-actions .nfm-act,.nfm-tg-health-actions .nfm-act{min-height:36px;padding:6px 12px;border-radius:6px;font-size:12px}
.nfm-tg-page .nfm-act-primary,.nfm-tg-test-button:not(:disabled),.nfm-tg-save-row .nfm-act-primary{min-height:36px;padding:6px 14px;border:1px solid color-mix(in srgb,var(--nfm-accent) 72%,var(--nfm-border));border-radius:6px;background:var(--nfm-accent);color:#fff;font-size:12px;font-weight:600;line-height:1.3;box-shadow:none}
.nfm-tg-page .nfm-act-primary:hover:not(:disabled),.nfm-tg-test-button:hover:not(:disabled),.nfm-tg-save-row .nfm-act-primary:hover:not(:disabled){filter:brightness(1.06)}
.nfm-tg-page .nfm-tg-note,.nfm-tg-page .nfm-tg-help,.nfm-tg-page .nfm-tg-tile,.nfm-tg-page .nfm-tg-detail-chart{border-radius:var(--nf-radius-in,6px);background:var(--nfm-card2)}
.nfm-tg-page .nfm-tg-state.is-good{border-color:color-mix(in srgb,var(--c-up) 45%,var(--nfm-border));background:color-mix(in srgb,var(--c-up) 7%,var(--nfm-card))}
.nfm-tg-disclosure,.nfm-tg-advanced{border-radius:var(--nfm-r);background:var(--nfm-card)}
.nfm-tg-detail{border-color:var(--nfm-border);border-radius:var(--nfm-r);background:var(--nfm-card)}
.nfm-tg-tile{border:0;padding:8px 10px}
.nfm-tg-manage-grid{gap:12px}
.nfm-tg-page .nfm-tg-opt{min-height:54px;padding:9px 11px;border-radius:var(--nfm-r);background:var(--nfm-card2)}
.nfm-tg-page label.nfm-tg-opt:has(input:checked){background:color-mix(in srgb,var(--nfm-accent) 7%,var(--nfm-card))}
.nfm-tg-opt-icon{border-radius:var(--nf-radius-in,6px);background:color-mix(in srgb,var(--nfm-accent) 12%,var(--nfm-card2))}
.nfm-tg-cmd{border-radius:var(--nf-radius-in,6px);background:var(--nfm-card2)}
.nfm-tg-cmd code{color:var(--nfm-accent)}
.nfm-tg-chip{border-color:color-mix(in srgb,var(--nfm-accent) 38%,var(--nfm-border));border-radius:var(--nf-radius-in,6px);background:color-mix(in srgb,var(--nfm-accent) 8%,var(--nfm-card))}
@media(max-width:600px){.nfm-tg-hero{padding:13px 14px}.nfm-tg-logo{width:38px;height:38px;flex-basis:38px}.nfm-tg-output-choice{min-height:48px}.nfm-tg-route-actions .nfm-act{flex:1 1 calc(50% - 7px)}.nfm-tg-route-actions .nfm-act-primary{flex:1 1 100%;margin-left:0}}
/* Telegram tab: distinct live summaries, responsive route path, and content-sized output list. */
.nfm-tg-output-list{max-height:max(440px,min(72vh,560px));overflow-y:auto;overflow-x:hidden;scrollbar-gutter:auto;padding-right:2px}
.nfm-tg-route-flow{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr) auto minmax(0,1fr);align-items:center;gap:8px;margin-top:11px}
.nfm-tg-route-flow-step{display:grid;gap:3px;min-width:0;padding:10px 12px;border:1px solid var(--nfm-border);border-radius:var(--nfm-r);background:var(--nfm-card2)}
.nfm-tg-route-flow-step small{font-size:9px;letter-spacing:.06em;font-weight:750;color:var(--nfm-dim)}
.nfm-tg-route-flow-step b{font-size:11px;line-height:1.35;overflow-wrap:anywhere}
.nfm-tg-route-flow-arrow{font-size:18px;font-weight:750;color:var(--nfm-accent)}
.nfm-tg-integration-body{display:flex;flex-direction:column;gap:11px;min-width:0;min-height:0;height:auto}
.nfm-tg-integration-manager{display:flex;align-items:center;justify-content:space-between;gap:10px;min-width:0;padding:10px 12px;border:1px solid var(--nfm-border);border-radius:var(--nfm-r);background:var(--nfm-card2)}
.nfm-tg-integration-manager>div{display:grid;gap:4px;min-width:0;flex:1}
.nfm-tg-integration-manager small{font-size:9px;letter-spacing:.06em;font-weight:750;color:var(--nfm-dim)}
.nfm-tg-integration-manager b{font-size:12px;line-height:1.35;overflow-wrap:anywhere;word-break:break-word}
.nfm-tg-integration-status{flex:0 0 auto;padding:6px 10px;border-radius:999px;font-size:9px;font-weight:800;letter-spacing:.03em;background:color-mix(in srgb,var(--nfm-dim) 15%,transparent);color:var(--nfm-dim)}
.nfm-tg-integration-status:before{content:'';display:inline-block;width:7px;height:7px;margin-right:6px;border-radius:50%;background:currentColor;vertical-align:1px}
.nfm-tg-integration-status.is-good{color:var(--c-up);background:color-mix(in srgb,var(--c-up) 14%,transparent)}
.nfm-tg-integration-status.is-bad{color:var(--c-down);background:color-mix(in srgb,var(--c-down) 14%,transparent)}
.nfm-tg-integration-visual{display:grid;grid-template-columns:minmax(74px,100px) minmax(0,1fr);align-items:center;gap:9px;min-width:0;min-height:0;flex:1;padding:10px;border-radius:var(--nfm-r);background:color-mix(in srgb,var(--nfm-card2) 72%,transparent)}
.nfm-tg-integration-ring-wrap{display:grid;place-items:center;min-width:0}
.nfm-tg-integration-ring{display:grid;place-items:center;width:min(100%,94px);aspect-ratio:1;border-radius:50%;background:conic-gradient(var(--nfm-accent) 0 100%,color-mix(in srgb,var(--nfm-border) 28%,transparent) 100%);color:var(--nfm-text);position:relative}
.nfm-tg-integration-ring:not(.has-outputs){background:color-mix(in srgb,var(--nfm-border) 45%,transparent)}
.nfm-tg-integration-ring:before{content:'';position:absolute;inset:8px;border-radius:50%;background:var(--nfm-card2)}
.nfm-tg-integration-ring-center{position:relative;z-index:1;display:grid;justify-items:center;gap:0;text-align:center}
.nfm-tg-integration-ring-center b{font-size:27px;line-height:1.05;font-weight:800}
.nfm-tg-integration-ring-center small{font-size:8px;line-height:1.2;font-weight:750;letter-spacing:.04em;color:var(--nfm-dim)}
.nfm-tg-integration-stats{display:grid;gap:8px;min-width:0}
.nfm-tg-integration-stat{display:grid;grid-template-columns:8px minmax(0,1fr) auto;align-items:center;gap:8px;min-width:0;padding:10px;border-radius:var(--nfm-r);background:var(--nfm-card)}
.nfm-tg-integration-stat>i{width:8px;height:8px;border-radius:50%;background:var(--nfm-accent)}
.nfm-tg-integration-stat.is-api>i{background:var(--tg-green)}
.nfm-tg-integration-stat>div{display:grid;gap:3px;min-width:0}
.nfm-tg-integration-stat b{font-size:11px;line-height:1.25;overflow-wrap:anywhere;word-break:break-word}
.nfm-tg-integration-stat small{font-size:9px;line-height:1.3;color:var(--nfm-dim);overflow-wrap:anywhere;word-break:break-word}
.nfm-tg-integration-stat>b{font-size:12px;color:var(--nfm-accent);white-space:nowrap}
.nfm-tg-integration-stat.is-api>b{color:var(--tg-green)}
.nfm-tg-integration-body>.nfm-tg-note{min-width:0;max-width:100%;overflow-wrap:anywhere;word-break:break-word;box-sizing:border-box}
@media(max-width:460px){.nfm-tg-integration-visual{grid-template-columns:68px minmax(0,1fr);gap:7px;padding:8px}.nfm-tg-integration-ring{width:66px}.nfm-tg-integration-ring-center b{font-size:21px}.nfm-tg-integration-stat{grid-template-columns:7px minmax(0,1fr) auto;gap:6px;padding:8px}.nfm-tg-integration-stat b{font-size:10px}.nfm-tg-integration-stat small{font-size:8px}}
.nfm-tg-api-address{display:grid;gap:8px}
.nfm-tg-api-calls{min-width:0;margin-top:5px}
.nfm-tg-api-calls .nfm-tg-calls{margin-top:0}
.nfm-tg-api-calls .nfm-tg-calls-head small{white-space:normal}
.nfm-tg-route-status-body{display:grid;gap:8px}
.nfm-tg-route-status-body>.nfm-tg-state{font-weight:700}
.nfm-tg-page .nfm-tg-access-head{border-color:color-mix(in srgb,var(--nfm-accent) 24%,var(--nfm-border));background:color-mix(in srgb,var(--nfm-accent) 5%,var(--nfm-card2))}
.nfm-tg-page .nfm-tg-access .nfm-tg-state{padding:12px 14px;border-left:3px solid var(--nfm-accent);background:var(--nfm-card2);border-radius:var(--nfm-r)}
.nfm-tg-page .nfm-tg-access .nfm-tg-state.is-good{border-left-color:var(--c-up)}
.nfm-tg-page .nfm-tg-access .nfm-tg-state.is-bad{border-left-color:var(--c-down)}
.nfm-tg-hero-route-copy{min-width:0}
.nfm-tg-hero-route-copy b,.nfm-tg-hero-route-copy small{overflow-wrap:anywhere}
@media(max-width:600px){.nfm-tg-route-flow{grid-template-columns:1fr}.nfm-tg-route-flow-arrow{justify-self:center;transform:rotate(90deg)}.nfm-tg-integration-body{grid-template-rows:auto auto auto;min-height:0}.nfm-tg-integration-visual{grid-template-columns:90px minmax(0,1fr);gap:9px;padding:9px}.nfm-tg-integration-ring{width:90px}.nfm-tg-integration-stat{grid-template-columns:8px minmax(0,1fr) auto;gap:7px;padding:9px}.nfm-tg-integration-stat b{font-size:10px}.nfm-tg-integration-stat small{font-size:9px}}
/* Route status must stay fully visible in narrow output lists. */
.nfm-tg-route-health{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;margin-top:11px}
.nfm-tg-route-health-item{display:flex;align-items:center;gap:10px;min-width:0;min-height:64px;padding:10px 12px;border:1px solid var(--nfm-border);border-radius:var(--nfm-r);background:var(--nfm-card2);color:var(--nfm-text)}
.nfm-tg-route-health-dot{position:relative;width:10px;height:10px;flex:0 0 10px;border-radius:50%;background:var(--nfm-dim)}
.nfm-tg-route-health-copy{display:grid;gap:2px;min-width:0}
.nfm-tg-route-health-copy small{font-size:9px;font-weight:750;letter-spacing:.06em;color:var(--nfm-dim)}
.nfm-tg-route-health-copy b{font-size:12px;line-height:1.3;overflow-wrap:anywhere}
.nfm-tg-route-health-copy em{font-size:10px;line-height:1.35;font-style:normal;color:var(--nfm-dim);overflow-wrap:anywhere}
.nfm-tg-route-health-item.is-ok{border-color:color-mix(in srgb,var(--c-up) 35%,var(--nfm-border))}
.nfm-tg-route-health-item.is-ok .nfm-tg-route-health-dot{background:var(--c-up);box-shadow:0 0 12px color-mix(in srgb,var(--c-up) 60%,transparent)}
.nfm-tg-route-health-item.is-bad{border-color:color-mix(in srgb,var(--c-down) 35%,var(--nfm-border))}
.nfm-tg-route-health-item.is-bad .nfm-tg-route-health-dot{background:var(--c-down)}
.nfm-tg-route-health-item.is-warn .nfm-tg-route-health-dot{background:#e1aa45}
.nfm-tg-route-health-item.is-pending .nfm-tg-route-health-dot{background:var(--nfm-accent)}
.nfm-tg-hero-bot.is-active{border-color:color-mix(in srgb,var(--c-up) 48%,var(--nfm-border));box-shadow:0 0 0 1px color-mix(in srgb,var(--c-up) 8%,transparent),0 5px 18px color-mix(in srgb,var(--c-up) 9%,transparent)}
.nfm-tg-hero-bot.is-active .nfm-tg-hero-route-mark{position:relative;animation:nfmTgOnlineGlow 2.4s ease-in-out infinite}
.nfm-tg-hero-bot.is-active .nfm-tg-hero-route-copy b:after{content:"";display:inline-block;width:7px;height:7px;margin:0 0 1px 7px;border-radius:50%;background:var(--c-up);box-shadow:0 0 9px color-mix(in srgb,var(--c-up) 65%,transparent)}
@keyframes nfmTgOnlineGlow{50%{box-shadow:0 0 0 5px color-mix(in srgb,var(--c-up) 13%,transparent)}}
@media(max-width:600px){.nfm-tg-route-health{grid-template-columns:1fr}}
@media(prefers-reduced-motion:reduce){.nfm-tg-hero-bot.is-active .nfm-tg-hero-route-mark{animation:none}}
.nfm-tg-output-choice{display:grid!important;grid-template-columns:18px minmax(0,1fr);grid-template-areas:"radio copy" ". state";align-items:center;column-gap:11px;row-gap:5px}
.nfm-tg-output-radio{grid-area:radio}
.nfm-tg-output-copy{grid-area:copy;min-width:0}
.nfm-tg-output-state{grid-area:state;justify-self:start;display:block;min-width:0;max-width:100%;margin:0;white-space:normal;overflow-wrap:anywhere;text-align:left;line-height:1.3}
/* Compact bot and access cards match the approved layout while preserving live inputs. */
.nfm-tg-page .nfm-tg-manage-grid>.nfm-card{align-self:stretch}
.nfm-tg-page .nfm-tg-opts-compact{gap:7px}
.nfm-tg-page .nfm-tg-opt{min-height:44px;padding:8px 12px;gap:10px;border-radius:10px;background:color-mix(in srgb,var(--nfm-card2) 72%,transparent)}
.nfm-tg-page .nfm-tg-opt-icon{display:none}
.nfm-tg-page .nfm-tg-opt-copy{gap:1px}
.nfm-tg-page .nfm-tg-opt-copy b{font-size:12px}
.nfm-tg-page .nfm-tg-opt-copy small{font-size:10px;line-height:1.25}
.nfm-tg-page .nfm-tg-cmds-title{margin:3px 0 0;font-size:10px}
.nfm-tg-page .nfm-tg-cmds-compact{gap:5px 10px;padding:2px 0}
.nfm-tg-page .nfm-tg-cmds-compact .nfm-tg-cmd{padding:0;border:0;border-radius:0;background:none}
.nfm-tg-page .nfm-tg-cmds-compact .nfm-tg-cmd code{font-size:11px}
.nfm-tg-page .nfm-tg-access-compact{gap:8px}
.nfm-tg-page .nfm-tg-access-mode{display:grid;gap:2px;padding:10px 13px;border:1px solid var(--nfm-border);border-radius:11px;background:var(--nfm-card2)}
.nfm-tg-page .nfm-tg-access-mode b{font-size:12px}
.nfm-tg-page .nfm-tg-access-mode small{font-size:10px;color:var(--nfm-dim)}
.nfm-tg-page .nfm-tg-access-status-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.nfm-tg-page .nfm-tg-access-status{display:grid;align-content:center;gap:5px;min-width:0;min-height:66px;padding:11px 14px;border:1px solid var(--nfm-border);border-radius:11px;background:var(--nfm-card2)}
.nfm-tg-page .nfm-tg-access-status small{font-size:9px;letter-spacing:.05em;color:var(--nfm-dim)}
.nfm-tg-page .nfm-tg-access-status b{font-size:12px;overflow-wrap:anywhere}
.nfm-tg-page .nfm-tg-access-status.is-good{border-color:color-mix(in srgb,var(--c-up) 48%,var(--nfm-border));background:color-mix(in srgb,var(--c-up) 10%,var(--nfm-card2))}
.nfm-tg-page .nfm-tg-access-status.is-good b{color:var(--c-up)}
.nfm-tg-page .nfm-tg-access-status.is-warn{border-color:color-mix(in srgb,#e1aa45 48%,var(--nfm-border))}
.nfm-tg-page .nfm-tg-access-status.is-warn b{color:#e1aa45}
.nfm-tg-page .nfm-tg-access-hint{font-size:10px;line-height:1.4;color:var(--nfm-dim)}
.nfm-tg-page .nfm-tg-access-hint.is-good{color:var(--c-up)}
.nfm-tg-page .nfm-tg-access-hint.is-warn,.nfm-tg-page .nfm-tg-access-hint.is-bad{color:var(--c-down)}
.nfm-tg-page .nfm-tg-access-input-label{margin-bottom:4px;font-size:9px;color:var(--nfm-dim)}
.nfm-tg-page .nfm-tg-access-input .nfm-cfg label{display:none}
.nfm-tg-page .nfm-tg-access-input .nfm-cfg{margin:0}
.nfm-tg-page .nfm-tg-access-input input{width:100%;min-height:34px}
@media(max-width:600px){.nfm-tg-page .nfm-tg-access-status-grid{gap:6px}.nfm-tg-page .nfm-tg-access-status{padding:9px;min-height:60px}.nfm-tg-page .nfm-tg-opts-compact .nfm-tg-opt{min-height:42px}}

`;
const dashboard = CSS + XCSS;

return baseclass.extend({
	dashboard, telegram
});
