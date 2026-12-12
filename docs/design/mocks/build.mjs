import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dir = dirname(fileURLToPath(import.meta.url));
mkdirSync(dir, { recursive: true });

const css = `
*{box-sizing:border-box;margin:0;padding:0}
:root{
  color-scheme:dark;
  --background:oklch(.168 .004 265);
  --foreground:oklch(.965 .002 265);
  --card:oklch(.207 .005 265);
  --muted-foreground:oklch(.705 .006 265);
  --primary:oklch(.74 .12 266);
  --radius:10px;
  --mono:"Geist Mono",ui-monospace,SFMono-Regular,Menlo,monospace;
  --ink:var(--foreground);
  --ink-2:var(--muted-foreground);
  --ink-3:color-mix(in oklab,var(--muted-foreground) 70%,var(--background));
  --rule:color-mix(in oklab,var(--foreground) 9%,transparent);
  --rule-2:color-mix(in oklab,var(--foreground) 16%,transparent);
  --well:color-mix(in oklab,var(--foreground) 3.5%,transparent);
  --well-2:color-mix(in oklab,var(--foreground) 7%,transparent);
  --panel:color-mix(in oklab,var(--card) 74%,var(--background));
  --ultra:oklch(.74 .12 266);
  --ultra-soft:color-mix(in oklab,var(--ultra) 13%,transparent);
  --ochre:oklch(.81 .12 78);
  --ochre-soft:color-mix(in oklab,var(--ochre) 12%,transparent);
  --ochre-line:color-mix(in oklab,var(--ochre) 36%,transparent);
  --verd:oklch(.77 .09 172);
  --madder:oklch(.71 .16 27);
  --madder-line:color-mix(in oklab,var(--madder) 34%,transparent);
  --r:var(--radius);
}
body{background:var(--background);color:var(--ink);font-family:"Geist",ui-sans-serif,system-ui,sans-serif;-webkit-font-smoothing:antialiased;font-feature-settings:"cv11";letter-spacing:-0.006em;padding:22px 12px 40px}
.sprite{position:absolute;width:0;height:0;overflow:hidden}
.stage{max-width:712px;margin:0 auto}
.ico{width:14px;height:14px;fill:none;stroke:currentColor;stroke-width:1.75;stroke-linecap:round;stroke-linejoin:round;flex:none;display:block}
.ico.sm{width:12px;height:12px}
.mono{font-family:var(--mono);font-variant-numeric:tabular-nums;letter-spacing:-0.01em}
.led{width:6px;height:6px;border-radius:50%;flex:none;background:var(--ink-3)}
.led.ochre{background:var(--ochre);box-shadow:0 0 0 3px var(--ochre-soft)}
.led.verd{background:var(--verd);box-shadow:0 0 0 3px color-mix(in oklab,var(--verd) 14%,transparent)}
.kbd{font-family:var(--mono);font-size:9px;opacity:.66;border:1px solid currentColor;border-radius:3px;padding:0 3px;line-height:13px}
.cap{display:flex;align-items:center;gap:10px;font-size:10.5px;font-weight:500;color:var(--ink-3);margin-bottom:10px}
.cap::after{content:"";flex:1;height:1px;background:var(--rule)}
.cap b{color:var(--ink-2);font-weight:550}
/* frame */
.frame{display:grid;grid-template-columns:1fr 288px;gap:10px;height:880px}
.thread{display:flex;flex-direction:column;min-width:0;position:relative}
.thread-head{display:flex;align-items:center;gap:8px;height:44px;padding:0 6px;flex:none}
.th-title{font-size:13px;font-weight:550;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.th-time{font-size:10.5px;color:var(--ink-3);margin-left:auto;flex:none}
.scroll{flex:1;min-height:0;overflow:hidden;display:flex;flex-direction:column;gap:14px;padding:4px 6px 0}
.bubble{align-self:flex-end;max-width:88%;background:var(--well-2);border:1px solid var(--rule);border-radius:var(--r) var(--r) 4px var(--r);padding:8px 11px;font-size:12.5px;line-height:1.55;color:var(--ink)}
.prose{font-size:12.5px;line-height:1.66;color:color-mix(in oklab,var(--ink) 88%,transparent);max-width:68ch}
/* marker */
.marker{display:flex;align-items:center;gap:8px;height:30px;padding:0 2px;border-top:1px solid var(--rule);border-bottom:1px solid var(--rule);font-size:10.5px;color:var(--ink-3)}
.marker .ico{color:var(--ink-3)}
.mk-t{color:var(--ink-2);font-weight:500}
.mk-m{font-size:9.5px}
.mk-time{margin-left:auto;font-size:9.5px;color:var(--ink-3)}
/* ledger */
.ledger-head{display:flex;align-items:center;gap:8px;height:24px;color:var(--ink-2)}
.ledger-title{font-size:11.5px;font-weight:500}
.ledger-meta{font-size:10.5px;color:var(--ink-3)}
.ledger-meta::before{content:"";display:inline-block;width:1px;height:9px;background:var(--rule-2);margin-right:8px;vertical-align:-1px}
.ledger-chev{margin-left:auto;color:var(--ink-3)}
.ledger-body{position:relative;padding-left:16px;margin-top:1px}
.ledger-body::before{content:"";position:absolute;left:3.5px;top:2px;bottom:6px;width:1px;background:var(--rule-2)}
.row{position:relative;display:flex;align-items:center;gap:8px;height:28px;padding:0 6px 0 4px;margin-left:-4px;border-radius:5px}
.node{position:absolute;left:-16.5px;top:10px;width:8px;height:8px;border-radius:50%;background:var(--background);border:1px solid var(--ink-3);box-sizing:border-box}
.node.run{background:var(--verd);border-color:var(--verd);box-shadow:0 0 0 3px color-mix(in oklab,var(--verd) 14%,transparent)}
.node.write{background:var(--ink-2);border-color:var(--ink-2)}
.node.wait{background:var(--background);border-color:var(--ochre);box-shadow:0 0 0 3px var(--ochre-soft)}
.verb{font-size:11.5px;font-weight:520;color:var(--ink-2);width:52px;flex:none}
.obj{font-size:10.5px;color:var(--ink-3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.out{font-family:var(--mono);font-size:9.5px;color:var(--ink-3);margin-left:auto;flex:none}
.queued{font-size:10.5px;color:var(--ochre);margin-left:auto;flex:none}
/* approval */
.approval{margin:6px 0 4px;border:1px solid var(--ochre-line);border-radius:var(--r);background:color-mix(in oklab,var(--ochre) 5%,var(--background));overflow:hidden;box-shadow:inset 2px 0 0 var(--ochre)}
.ap-head{display:flex;align-items:center;gap:7px;padding:9px 11px 7px}
.ap-kicker{font-size:11.5px;font-weight:550;color:var(--ochre)}
.chip{font-size:9.5px;color:var(--ink-3);border:1px solid var(--rule-2);border-radius:4px;padding:1px 5px}
.ap-time{font-size:10px;color:var(--ink-3);margin-left:auto}
.ap-intent{font-size:12.5px;line-height:1.5;color:var(--ink);padding:0 11px}
.rens{margin:9px 11px 0;border:1px solid var(--rule);border-radius:6px;background:color-mix(in oklab,var(--foreground) 4%,transparent);padding:5px 9px}
.ren{display:flex;align-items:center;gap:6px;font-family:var(--mono);font-size:10px;line-height:1.9;color:var(--ink-3);white-space:nowrap}
.ren .ar{color:var(--ink-3)}
.ren .to{color:var(--ink)}
.ren-more{display:flex;align-items:center;justify-content:space-between;padding:5px 0 0;border-top:1px solid var(--rule);margin-top:4px;font-size:10px;color:var(--ink-3)}
.ap-foot{display:flex;align-items:center;gap:8px;padding:9px 11px 10px}
.ap-scope{display:flex;align-items:center;gap:5px;font-size:10px;color:var(--ink-3);min-width:0}
.ap-actions{margin-left:auto;display:flex;align-items:center;gap:6px;flex:none}
.btn{height:26px;border-radius:6px;font-family:inherit;font-size:11.5px;font-weight:520;display:inline-flex;align-items:center;gap:6px;padding:0 10px;border:1px solid transparent;letter-spacing:-0.005em}
.btn.ghost{background:none;color:var(--ink-2);border-color:var(--rule-2)}
.btn.solid{background:var(--ultra);color:var(--background)}
.btn.danger{background:var(--madder);color:var(--background)}
/* dock */
.dock{border-top:1px solid var(--rule);background:color-mix(in oklab,var(--background) 86%,transparent)}
.dock.spec{border:1px solid var(--rule);border-radius:var(--r);background:var(--panel)}
.dock-live{display:flex;align-items:center;gap:8px;height:31px;padding:0 11px;border-bottom:1px solid var(--rule);background:color-mix(in oklab,var(--verd) 5%,transparent)}
.dock-live.wait{background:color-mix(in oklab,var(--ochre) 5%,transparent)}
.live-verb{font-size:11.5px;font-weight:550;color:var(--verd)}
.live-verb.wait{color:var(--ochre)}
.live-step{font-size:10.5px;color:var(--ink-3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.live-jump{margin-left:auto;background:none;border:0;font-family:inherit;font-size:11px;font-weight:520;color:var(--ink-3);flex:none}
.dock-field{padding:12px 12px 6px;min-height:52px;display:flex;flex-direction:column;gap:9px;justify-content:space-between}
.ph{font-size:12.5px;color:var(--ink-3)}
.hints{display:flex;align-items:center;gap:12px;font-size:10px;color:var(--ink-3)}
.hints b{font-family:var(--mono);font-size:9.5px;font-weight:500;border:1px solid var(--rule-2);border-radius:3px;padding:0 3px;color:var(--ink-3);margin-right:3px}
.dock-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;height:40px;padding:0 8px 4px}
.foot-l,.foot-r{display:flex;align-items:center;gap:5px;min-width:0}
.icon-btn{display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border:0;background:none;color:var(--ink-3);border-radius:5px}
.vr{width:1px;height:11px;background:var(--rule-2);flex:none}
.readout-btn{display:inline-flex;align-items:center;gap:4px;height:24px;padding:0 6px;border:0;background:none;border-radius:5px;font-family:inherit;font-size:11.5px;color:var(--ink-2);white-space:nowrap}
.readout-btn .ico{color:var(--ink-3)}
.access{display:inline-flex;align-items:center;gap:5px;font-size:11px;font-weight:500;color:var(--ochre);white-space:nowrap}
.access.verd{color:var(--verd)}
.send{width:28px;height:28px;border-radius:50%;border:0;background:var(--ultra);color:var(--background);display:inline-flex;align-items:center;justify-content:center;flex:none}
.scope-chip{display:flex;align-items:center;gap:7px;margin:9px 10px 0;padding:6px 8px;border:1px solid color-mix(in oklab,var(--ultra) 30%,transparent);border-radius:6px;background:var(--ultra-soft);font-size:10.5px;color:var(--ink-2)}
.scope-chip .ico{color:var(--ultra)}
.scope-chip .u{margin-left:auto;font-size:10px;font-weight:520;color:var(--ultra)}
/* rail */
.rail{display:flex;flex-direction:column;border:1px solid var(--rule);border-radius:var(--r);background:var(--panel);overflow:hidden}
.rail-head{display:flex;align-items:center;gap:8px;height:38px;padding:0 7px 0 12px;border-bottom:1px solid var(--rule);flex:none}
.rail-mode{font-size:10.5px;font-weight:550;color:var(--ink-3);letter-spacing:.02em}
.rail-actions{margin-left:auto;display:flex;align-items:center;gap:6px}
.rail-actions .kbd{color:var(--ink-3);opacity:1;border-color:var(--rule-2)}
.pb{width:22px;height:22px;display:flex;align-items:center;justify-content:center;border:0;background:none;color:var(--ink-3);border-radius:5px}
.rail-body{flex:1;min-height:0;overflow:hidden;display:flex;flex-direction:column}
.sec{padding:10px 10px 11px;border-top:1px solid var(--rule)}
.sec:first-child{border-top:0}
.sec-head{display:flex;align-items:center;gap:7px;margin-bottom:7px;padding:0 2px}
.sec-head h4{font-size:11.5px;font-weight:550;color:var(--ink-2)}
.sec-head .count{margin-left:auto;font-size:10.5px;color:var(--ink-3)}
.dis{display:flex;align-items:center;gap:8px;width:100%;height:34px;padding:0 6px;border:0;background:none;font-family:inherit;text-align:left;border-radius:5px;color:var(--ink-2)}
.dis .ico{color:var(--ink-3)}
.dis .lbl{font-size:11.5px;font-weight:500}
.dis .val{margin-left:auto;font-family:var(--mono);font-size:9.5px;color:var(--ink-3);display:inline-flex;align-items:center;gap:5px}
.dis .chev{color:var(--ink-3)}
.dis.open .chev{transform:rotate(90deg)}
.dis-body{padding:2px 6px 10px}
.plan{list-style:none;display:flex;flex-direction:column}
.plan li{display:flex;align-items:flex-start;gap:8px;padding:5px 6px;border-radius:5px;font-size:11.5px;line-height:1.35;color:var(--ink-2)}
.plan li.on{background:var(--well-2);color:var(--ink);box-shadow:inset 2px 0 0 var(--ultra);border-radius:0 5px 5px 0}
.plan .dot{width:13px;flex:none;display:flex;justify-content:center;margin-top:1px;color:var(--ink-3)}
.plan li.done{color:var(--ink-3)}
.plan li.done .dot{color:var(--verd)}
.plan li.on .dot{color:var(--ultra)}
.attn-row{display:flex;align-items:center;gap:8px;width:100%;padding:7px 8px;border:1px solid var(--ochre-line);border-radius:6px;background:var(--ochre-soft);text-align:left;font-family:inherit}
.attn-t{font-size:11.5px;font-weight:520;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.attn-s{font-family:var(--mono);font-size:9.5px;color:var(--ink-3);margin-top:2px;display:block}
.attn-go{margin-left:auto;font-size:10.5px;font-weight:520;color:var(--ochre);flex:none}
.mrow{display:flex;flex-direction:column;gap:2px;padding:7px 8px;border-radius:5px}
.mrow + .mrow{margin-top:2px}
.mrow.on{background:var(--well-2);box-shadow:inset 2px 0 0 var(--ultra);border-radius:0 5px 5px 0}
.mrow .top{display:flex;align-items:baseline;gap:6px}
.mrow .nm{font-size:11.5px;font-weight:520;color:var(--ink-2)}
.mrow.on .nm{color:var(--ink)}
.mrow .cx{font-family:var(--mono);font-size:9px;color:var(--ink-3)}
.mrow .pick{margin-left:auto;color:var(--ultra)}
.mrow .ds{font-size:10px;color:var(--ink-3);line-height:1.4}
.trow{display:grid;grid-template-columns:14px 1fr 22px;align-items:center;column-gap:8px;padding:6px;border-radius:5px}
.trow .ico{color:var(--ink-3)}
.tt{display:flex;flex-direction:column;gap:1px;min-width:0}
.tl{font-size:11.5px;color:var(--ink-2)}
.td{font-size:9.5px;color:var(--ink-3)}
.sw{width:22px;height:12px;border-radius:9px;background:var(--ultra);position:relative;flex:none;justify-self:end}
.sw::after{content:"";position:absolute;top:2px;right:2px;width:8px;height:8px;border-radius:50%;background:var(--background)}
.sw.off{background:var(--rule-2)}
.sw.off::after{left:2px;right:auto}
.seg{display:grid;grid-template-columns:repeat(3,1fr);gap:2px;padding:2px;background:var(--well-2);border-radius:7px;margin:0 2px}
.seg span{height:23px;border-radius:5px;font-size:10px;color:var(--ink-3);display:inline-flex;align-items:center;justify-content:center}
.seg span.on{background:var(--panel);color:var(--ochre);box-shadow:inset 0 0 0 1px var(--rule-2),0 1px 2px rgba(0,0,0,.18)}
.seg-note{font-size:10.5px;color:var(--ink-3);line-height:1.45;margin:7px 2px 0}
.frow{display:flex;align-items:center;gap:7px;padding:5px 6px;font-size:11.5px;color:var(--ink-2)}
.frow .ico{color:var(--ink-3)}
.frow .path{font-family:var(--mono);font-size:9.5px;color:var(--ink-3);margin-left:auto}
.frow .x{color:var(--ink-3);font-size:11px;margin-left:5px}
.addlink{display:inline-flex;align-items:center;gap:5px;font-size:10.5px;color:var(--ink-2);padding:6px}
.budget-top{display:flex;align-items:baseline}
.budget-pct{font-family:var(--mono);font-size:13px;font-weight:500;color:var(--ink)}
.budget-of{font-size:10px;color:var(--ink-3);margin-left:auto}
.cost-bar{height:3px;border-radius:2px;background:var(--rule);margin:7px 0 8px;overflow:hidden}
.cost-bar i{display:block;height:100%;min-width:3px;background:var(--verd)}
.budget-sub{display:flex;justify-content:space-between;font-family:var(--mono);font-size:9.5px;color:var(--ink-3)}
/* shell */
.shell{display:grid;grid-template-columns:220px 1fr 44px;gap:8px;height:880px}
.side{display:flex;flex-direction:column;border:1px solid var(--rule);border-radius:var(--r);background:var(--panel);overflow:hidden;min-width:0}
.side-top{display:flex;gap:6px;padding:8px 8px 6px}
.newbtn{flex:1;height:30px;display:inline-flex;align-items:center;justify-content:center;gap:6px;border:1px solid var(--rule-2);border-radius:6px;background:none;font-family:inherit;font-size:11.5px;font-weight:520;color:var(--ink-2)}
.newbtn .ico{color:var(--ink-3)}
.side-ic{width:30px;height:30px;display:flex;align-items:center;justify-content:center;border:1px solid var(--rule-2);border-radius:6px;background:none;color:var(--ink-3)}
.searchrow{display:flex;align-items:center;gap:7px;margin:0 8px 6px;padding:0 7px;height:28px;border-radius:6px;background:var(--well);font-size:11px;color:var(--ink-3)}
.searchrow .ico{color:var(--ink-3)}
.searchrow .kbd{margin-left:auto}
.side-body{flex:1;min-height:0;overflow:hidden;padding:2px 8px 8px}
.sgroup{font-size:9.5px;font-weight:550;color:var(--ink-3);padding:10px 6px 4px}
.srow{display:flex;align-items:center;gap:7px;height:30px;padding:0 6px;border-radius:5px;font-size:11.5px;color:var(--ink-2)}
.srow .t{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.srow .time{margin-left:auto;font-family:var(--mono);font-size:8.5px;color:var(--ink-3);flex:none}
.srow.on{background:var(--well-2);color:var(--ink);box-shadow:inset 2px 0 0 var(--ultra)}
.srow.wait .time{color:var(--ochre)}
.side-foot{display:flex;align-items:center;gap:6px;border-top:1px solid var(--rule);padding:7px 10px;font-size:9.5px;color:var(--ink-3)}
.pill{position:absolute;top:8px;right:8px;display:flex;align-items:center;gap:6px;height:32px;padding:0 8px 0 9px;border:1px solid var(--rule);border-radius:999px;background:color-mix(in oklab,var(--card) 40%,transparent);backdrop-filter:blur(16px);z-index:5}
.pill .pl{font-size:10.5px;font-weight:520;color:var(--ink-2)}
.pill .ico{color:var(--ink-3)}
.pill .vline{width:1px;height:11px;background:var(--rule-2)}
.dots{display:flex;gap:4px}
.dots i{width:7px;height:7px;border-radius:50%;opacity:.55}
.dots i:nth-child(1){background:#e05a54}
.dots i:nth-child(2){background:#e0b24a}
.dots i:nth-child(3){background:#57b25a}
/* strip + peek */
.strip{display:flex;flex-direction:column;align-items:center;gap:3px;padding:6px 0;border:1px solid var(--rule);border-radius:var(--r);background:var(--panel);height:100%;position:relative;z-index:3}
.sb{position:relative;width:30px;height:30px;display:flex;align-items:center;justify-content:center;border:0;background:none;color:var(--ink-3);border-radius:6px}
.sb.on{background:var(--well-2);color:var(--ink)}
.sb .n{position:absolute;top:1px;right:0;min-width:12px;height:12px;border-radius:6px;background:var(--ochre);color:#161616;font-family:var(--mono);font-size:8px;display:flex;align-items:center;justify-content:center;padding:0 2px}
.strip-sep{width:16px;height:1px;background:var(--rule);margin:3px 0}
.peek-scrim{position:absolute;inset:0;background:color-mix(in oklab,var(--background) 58%,transparent);z-index:2;border-radius:var(--r)}
.peek{position:absolute;right:52px;top:78px;width:308px;border:1px solid var(--rule-2);border-radius:10px;background:color-mix(in oklab,var(--card) 94%,var(--background));box-shadow:0 24px 60px rgba(0,0,0,.5);overflow:hidden;z-index:4}
.peek-head{display:flex;align-items:center;gap:7px;padding:10px 10px 8px 11px;border-bottom:1px solid var(--rule)}
.peek-head h4{font-size:11.5px;font-weight:550;color:var(--ink-2)}
.peek-head .count{margin-left:auto;font-family:var(--mono);font-size:9.5px;color:var(--ink-3)}
.peek-x{width:20px;height:20px;display:flex;align-items:center;justify-content:center;border:0;background:none;color:var(--ink-3);border-radius:4px}
.peek-body{padding:8px 10px 4px}
.peek-foot{display:flex;align-items:center;justify-content:space-between;padding:8px 11px;border-top:1px solid var(--rule);font-size:10px;color:var(--ink-3)}
/* sequence */
.steps{display:flex;flex-direction:column;gap:26px;max-width:700px;margin:0 auto}
.step{display:grid;grid-template-columns:138px 1fr;gap:18px;align-items:start}
.step-cap .num{font-size:9.5px;color:var(--ink-3);display:block;margin-bottom:4px}
.step-cap b{display:block;font-size:12px;color:var(--ink);font-weight:550}
.step-cap span{display:block;font-size:10.5px;color:var(--ink-3);line-height:1.45;margin-top:4px}
.mini{border:1px solid var(--rule);border-radius:var(--r);background:var(--panel);overflow:hidden}
.mini-head{display:flex;align-items:center;gap:6px;padding:7px 10px;border-bottom:1px solid var(--rule);font-size:10px;color:var(--ink-3)}
.mini-body{padding:10px;display:flex;flex-direction:column;gap:9px}
/* board */
.board{display:grid;grid-template-columns:340px 1fr;gap:18px;align-items:start}
.ro-cap{font-size:9.5px;color:var(--ink-3);margin:0 2px 4px}
.ro{display:flex;align-items:center;justify-content:space-between;gap:6px;border:1px solid var(--rule);border-radius:7px;background:var(--panel);padding:4px 7px;margin-bottom:10px}
.rl{display:flex;align-items:center;gap:4px;min-width:0}
/* index */
.ix{max-width:720px;margin:0 auto}
.ix h1{font-family:ui-serif,Georgia,serif;font-weight:500;font-size:30px;letter-spacing:-.015em;margin-bottom:6px}
.ix p{color:var(--ink-2);font-size:12.5px;line-height:1.6;margin-bottom:22px;max-width:58ch}
.ix a{display:flex;align-items:center;gap:12px;padding:14px 4px;border-top:1px solid var(--rule);color:var(--ink);text-decoration:none}
.ix a:last-of-type{border-bottom:1px solid var(--rule)}
.ix a .n{font-family:var(--mono);font-size:10px;color:var(--ink-3);width:20px;flex:none}
.ix a .t{font-size:13px;font-weight:520}
.ix a .d{font-size:10.5px;color:var(--ink-3);margin-top:2px}
.ix a .ar{margin-left:auto;color:var(--ink-3)}
.ix a:hover .t{color:var(--ultra)}
`;

const symbols = `<svg class="sprite" aria-hidden="true"><defs>
<symbol id="i-chev-down" viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></symbol>
<symbol id="i-chev-right" viewBox="0 0 24 24"><path d="M9 18l6-6-6-6"/></symbol>
<symbol id="i-arrow-up" viewBox="0 0 24 24"><path d="M12 19V5M5 12l7-7 7 7"/></symbol>
<symbol id="i-arrow-right" viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></symbol>
<symbol id="i-plus" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></symbol>
<symbol id="i-x" viewBox="0 0 24 24"><path d="M18 6L6 18M6 6l12 12"/></symbol>
<symbol id="i-paperclip" viewBox="0 0 24 24"><path d="M21.4 11.05l-9.19 9.19a6 6 0 01-8.49-8.49l9.19-9.19a4 4 0 015.66 5.66l-9.2 9.19a2 2 0 01-2.83-2.83l8.49-8.49"/></symbol>
<symbol id="i-folder" viewBox="0 0 24 24"><path d="M4 20h16a2 2 0 002-2V8a2 2 0 00-2-2h-7.93a2 2 0 01-1.66-.9l-.82-1.2A2 2 0 009.93 3H4a2 2 0 00-2 2v13c0 1.1.9 2 2 2z"/></symbol>
<symbol id="i-file" viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8zM14 2v6h6M16 13H8M16 17H8M10 9H8"/></symbol>
<symbol id="i-search" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></symbol>
<symbol id="i-panel-right" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M15 3v18"/></symbol>
<symbol id="i-panel-left" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18"/></symbol>
<symbol id="i-message" viewBox="0 0 24 24"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/></symbol>
<symbol id="i-route" viewBox="0 0 24 24"><circle cx="6" cy="19" r="3"/><circle cx="18" cy="5" r="3"/><path d="M9 19h5a3 3 0 000-6H9a3 3 0 010-6h5"/></symbol>
<symbol id="i-wrench" viewBox="0 0 24 24"><path d="M14.7 6.3a4 4 0 00-5.4 5.4L3 18v3h3l6.3-6.3a4 4 0 005.4-5.4l-2.3 2.3-2-2 2.3-2.3z"/></symbol>
<symbol id="i-shield" viewBox="0 0 24 24"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></symbol>
<symbol id="i-layers" viewBox="0 0 24 24"><path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/></symbol>
<symbol id="i-activity" viewBox="0 0 24 24"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></symbol>
<symbol id="i-check" viewBox="0 0 24 24"><path d="M20 6L9 17l-5-5"/></symbol>
<symbol id="i-circle" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/></symbol>
<symbol id="i-cpu" viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/></symbol>
<symbol id="i-book" viewBox="0 0 24 24"><path d="M4 19.5A2.5 2.5 0 016.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z"/></symbol>
<symbol id="i-globe" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 010 20 15.3 15.3 0 010-20"/></symbol>
</defs></svg>`;

const head = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Art · redesign</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Geist:wght@300..700&family=Geist+Mono:wght@400..700&display=swap" rel="stylesheet">
<style>${css}</style></head><body>${symbols}<div class="stage">`;

const page = (body) => head + body + `</div></body></html>`;

const lead = '<button class="icon-btn"><svg class="ico"><use href="#i-paperclip"/></svg></button><span class="vr"></span>';
const modelBtn = (m) => '<button class="readout-btn">' + m + '</button>';
const toolsBtn = (n) => '<span class="vr"></span><button class="readout-btn"><svg class="ico sm"><use href="#i-wrench"/></svg>' + n + (n === 1 ? " tool" : " tools") + '</button>';
const acc = (t, l) => '<span class="access ' + t + '"><span class="led ' + t + '"></span>' + l + '</span>';
const sendBtn = '<button class="send">' + '<svg class="ico" style="width:15px;height:15px"><use href="#i-arrow-up"/></svg></button>';

const dock = (o) => {
  let s = '<div class="dock ' + (o.cls || "") + '">';
  if (o.live) s += '<div class="dock-live ' + (o.tone || "") + '">' + o.live + '</div>';
  if (o.chip) s += '<div class="scope-chip">' + o.chip + '</div>';
  s += '<div class="dock-field">' + (o.field || ('<span class="ph">' + o.ph + '</span>'));
  if (o.hints) s += '<div class="hints"><span><b>/</b>commands</span><span><b>@</b>stash</span><span><b>#</b>journal</span></div>';
  s += '</div><div class="dock-foot"><div class="foot-l">' + o.left + '</div><div class="foot-r">' + o.right + '</div></div></div>';
  return s;
};

const dis = (icon, label, val, open, body) =>
  '<button class="dis ' + (open ? "open" : "") + '"><svg class="ico sm"><use href="#i-' + icon + '"/></svg><span class="lbl">' + label + '</span><span class="val">' + (val || "") + '</span><svg class="ico sm chev"><use href="#i-chev-right"/></svg></button>' +
  (open && body ? '<div class="dis-body">' + body + '</div>' : "");

/* ---------- shared fragments ---------- */
const modelRows = [["Monet", "Fast and light. Quick questions, drafting.", false], ["Voltaire", "Composed. Structured writing and synthesis.", true], ["Chopin", "Deliberate. Hard reasoning, polished prose.", false]]
  .map((m) => '<div class="mrow ' + (m[2] ? "on" : "") + '"><div class="top"><span class="nm">' + m[0] + '</span><span class="cx">1M</span>' + (m[2] ? '<svg class="ico sm pick"><use href="#i-check"/></svg>' : "") + '</div><span class="ds">' + m[1] + '</span></div>')
  .join("");

const toolRows = [["folder", "Files", "read &amp; write folders", 1], ["route", "Plan", "multi-step work", 1], ["book", "Ask user", "choices, not forms", 1], ["globe", "Web search", "live results", 1], ["paperclip", "Fetch URL", "read a page", 1], ["layers", "YouTube", "transcripts", 0]]
  .map((t) => '<div class="trow"><svg class="ico sm"><use href="#i-' + t[0] + '"/></svg><span class="tt"><span class="tl">' + t[1] + '</span><span class="td">' + t[2] + '</span></span><span class="sw ' + (t[3] ? "" : "off") + '"></span></div>')
  .join("");

const toolRowsShort = [["folder", "Files", ""], ["route", "Plan", ""], ["book", "Ask user", ""], ["globe", "Web search", ""], ["paperclip", "Fetch URL", ""], ["layers", "YouTube", ""]]
  .map((t) => '<div class="trow"><svg class="ico sm"><use href="#i-' + t[0] + '"/></svg><span class="tt"><span class="tl">' + t[1] + '</span></span><span class="sw"></span></div>')
  .join("");

const markScope = (extra) => '<div class="marker"><svg class="ico sm"><use href="#i-folder"/></svg><span class="mk-t">analysis/ added to scope</span><span class="mk-m mono">3 files · writes ask first</span>' + (extra || '<span class="mk-time mono">12:31</span>') + '</div>';

const stripFull = '<aside class="strip"><button class="sb"><svg class="ico"><use href="#i-panel-right"/></svg></button><span class="strip-sep"></span><button class="sb"><svg class="ico"><use href="#i-shield"/></svg></button><button class="sb"><svg class="ico"><use href="#i-route"/></svg></button><button class="sb"><svg class="ico"><use href="#i-wrench"/></svg></button><button class="sb"><svg class="ico"><use href="#i-layers"/></svg></button><button class="sb"><svg class="ico"><use href="#i-activity"/></svg></button></aside>';

/* ---------- 01 one surface ---------- */
const p1Thread = `
<section class="thread">
  <header class="thread-head"><span class="th-title">BGC deposits and the sales export</span><span class="th-time mono">2m ago</span></header>
  <div class="scroll">
    <div class="bubble">What's a typical deposit for a 1BR in BGC these days?</div>
    <p class="prose">Two months is standard for a 12-month lease; anything above that is usually furnished or short-term. The deposit is refundable, the advance rent is just the first months paid up front — on a ₱32k unit that's ₱64k plus the first month.</p>
    <p class="prose">Ask whether it's held in escrow, and get "normal wear" written down before you sign anything.</p>
    <div class="bubble">Good. Tidy my analysis folder — rename the exports by date.</div>
    ${markScope()}
    <p class="prose">Here's what's in there before I rename anything.</p>
    <section>
      <div class="ledger-head"><span class="led ochre"></span><span class="ledger-title">Working for 22s</span><span class="ledger-meta mono">step 2 of 4</span><span class="ledger-meta mono">3 files</span><svg class="ico ledger-chev"><use href="#i-chev-down"/></svg></div>
      <div class="ledger-body">
        <div class="row"><span class="node"></span><span class="verb">List</span><span class="obj mono">analysis/</span><span class="out">3 files</span></div>
        <div class="row"><span class="node wait"></span><span class="verb">Rename</span><span class="obj mono">sales_march.csv → 2026-03-04-sales.csv</span><span class="queued">waiting</span></div>
        <div class="approval">
          <div class="ap-head"><span class="led ochre"></span><span class="ap-kicker">Needs your approval</span><span class="chip mono">Rename</span><span class="ap-time mono">12:31</span></div>
          <p class="ap-intent">Rename all three exports so they start with their date.</p>
          <div class="rens">
            <div class="ren"><span>sales_march.csv</span><span class="ar">→</span><span class="to">2026-03-04-sales.csv</span></div>
            <div class="ren"><span>sales_apr.csv</span><span class="ar">→</span><span class="to">2026-04-02-sales.csv</span></div>
            <div class="ren"><span>sales_may.csv</span><span class="ar">→</span><span class="to">2026-05-06-sales.csv</span></div>
            <div class="ren-more"><span>Names only. Contents untouched.</span><span>Show full request</span></div>
          </div>
          <div class="ap-foot"><span class="ap-scope mono"><svg class="ico sm"><use href="#i-folder"/></svg>~/Documents/analysis</span><div class="ap-actions"><button class="btn ghost">Reject</button><button class="btn solid">Approve <span class="kbd">⌘⏎</span></button></div></div>
        </div>
      </div>
    </section>
  </div>
  ${dock({ live: '<span class="led ochre"></span><span class="live-verb wait">Waiting for approval</span><span class="live-step mono">move_path · 3 files</span><button class="live-jump">Review</button>', ph: 'Ask, or give the agent a task…', left: lead + modelBtn("Voltaire") + toolsBtn(6), right: acc("ochre", "Ask to write") + sendBtn })}
</section>`;

const p1Rail = `
<aside class="rail">
  <div class="rail-head"><span class="rail-mode">Session</span><div class="rail-actions"><span class="kbd">⌘.</span><button class="pb"><svg class="ico"><use href="#i-panel-right"/></svg></button></div></div>
  <div class="rail-body">
    <div class="sec">
      <div class="sec-head"><span class="led ochre"></span><h4>Needs you</h4><span class="count mono">1</span></div>
      <button class="attn-row"><svg class="ico" style="color:var(--ochre)"><use href="#i-shield"/></svg><span style="min-width:0"><span class="attn-t">Rename 3 exports</span><span class="attn-s">waiting 12s</span></span><span class="attn-go">Review</span></button>
    </div>
    <div class="sec">
      <div class="sec-head"><h4>Plan</h4><span class="count mono">1 of 4</span></div>
      <ol class="plan">
        <li class="done"><span class="dot"><svg class="ico sm"><use href="#i-check"/></svg></span><span>Read analysis/ — 3 exports</span></li>
        <li class="on"><span class="dot"><svg class="ico sm"><use href="#i-circle"/></svg></span><span>Rename each export by date</span></li>
        <li><span class="dot"><svg class="ico sm"><use href="#i-circle"/></svg></span><span>Verify names and contents</span></li>
        <li><span class="dot"><svg class="ico sm"><use href="#i-circle"/></svg></span><span>Report what changed</span></li>
      </ol>
    </div>
    <div class="sec">
      ${dis("cpu", "Model", "Voltaire · 1M")}
      ${dis("book", "Persona", "Reflective")}
      ${dis("wrench", "Tools", "6 on", true, toolRowsShort + '<div class="addlink" style="padding-left:6px"><svg class="ico sm"><use href="#i-plus"/></svg>2 more · YouTube, Sheets</div>')}
      ${dis("folder", "Folders", "analysis/", true, '<div class="frow"><svg class="ico sm"><use href="#i-folder"/></svg>analysis<span class="path">~/Documents/analysis</span><span class="x">×</span></div><div class="addlink"><svg class="ico sm"><use href="#i-plus"/></svg>Add folder</div>')}
      ${dis("shield", "Access", '<span class="led ochre"></span>Ask to write')}
      ${dis("layers", "Sources", "4")}
      ${dis("activity", "Budget", "2.3%")}
    </div>
  </div>
</aside>`;

/* ---------- 02 rail board ---------- */
const railFull = `
<aside class="rail" style="height:820px;width:340px">
  <div class="rail-head"><span class="rail-mode">Session</span><div class="rail-actions"><span class="kbd">⌘.</span><button class="pb"><svg class="ico"><use href="#i-panel-right"/></svg></button></div></div>
  <div class="rail-body"><div style="padding:6px">
    ${dis("route", "Plan", "1 of 4 · rename exports")}
    ${dis("cpu", "Model", "Voltaire · 1M", true, modelRows)}
    ${dis("book", "Persona", "Reflective")}
    ${dis("wrench", "Tools", "6 on", true, toolRows)}
    ${dis("folder", "Folders", "analysis/")}
    ${dis("shield", "Access", '<span class="led ochre"></span>Ask to write', true, '<div class="seg"><span>Read only</span><span class="on">Ask to write</span><span>Autonomous</span></div><p class="seg-note">Reads run freely. Every write in analysis/ pauses here for your approval.</p>')}
    ${dis("layers", "Sources", "4")}
    ${dis("activity", "Budget", "2.3%")}
  </div></div>
</aside>`;

const roRow = (left, right) => '<div class="ro"><span class="rl">' + left + '</span><span class="rl">' + right + '</span></div>';

const board = `
<div class="board">
  ${railFull}
  <div>
    <div class="cap"><b>Scope readout</b> · the mode</div>
    <p class="ro-cap">nothing in scope — it can only answer</p>
    ${roRow('<button class="readout-btn">Monet</button>', sendBtn)}
    <p class="ro-cap">tools in scope, read-only</p>
    ${roRow('<button class="readout-btn">Monet</button><span class="vr"></span><button class="readout-btn"><svg class="ico sm"><use href="#i-wrench"/></svg>3 tools</button>', acc("verd", "Read only") + sendBtn)}
    <p class="ro-cap">tools in scope, writes ask first</p>
    ${roRow('<button class="readout-btn">Voltaire</button><span class="vr"></span><button class="readout-btn"><svg class="ico sm"><use href="#i-wrench"/></svg>6 tools</button>', acc("ochre", "Ask to write") + sendBtn)}
    <div class="cap" style="margin-top:18px"><b>Dock</b> · at rest, scope in the readout</div>
    ${dock({ cls: "spec", ph: "Ask, or give the agent a task…", hints: true, left: lead + modelBtn("Voltaire") + toolsBtn(6), right: acc("ochre", "Ask to write") + sendBtn })}
    <div class="cap" style="margin-top:18px"><b>Scope marker</b> · the transcript records access</div>
    <div class="marker" style="border:1px solid var(--rule);border-radius:6px;padding:0 8px">${'<svg class="ico sm"><use href="#i-folder"/></svg><span class="mk-t">analysis/ added to scope</span><span class="mk-m mono">3 files · writes ask first</span><span class="mk-time mono">12:31</span>'}</div>
  </div>
</div>`;

/* ---------- 03 app shell ---------- */
const listRows = [["Sales Data Reordering and Analysis", "wait", false], ["Export cleanup and the shortlist", "run", true], ["Lease terms, BGC", "", false], ["Deposit rules for Makati", "wait", false], ["Side Project Planning", "", false]]
  .map((r) => {
    const cls = "srow" + (r[2] ? " on" : "") + (r[1] === "wait" ? " wait" : "");
    const led = r[1] === "" ? '<span class="led" style="opacity:.3"></span>' : '<span class="led ' + (r[1] === "wait" ? "ochre" : "verd") + '"></span>';
    return '<div class="' + cls + '">' + led + '<span class="t">' + r[0] + '</span><span class="time">' + (r[1] === "run" ? "now" : r[1] === "wait" ? "now" : "2h") + '</span></div>';
  })
  .join("");

const shellSide = `
<aside class="side">
  <div class="side-top"><button class="newbtn"><svg class="ico sm"><use href="#i-plus"/></svg>New session</button><button class="side-ic"><svg class="ico"><use href="#i-panel-left"/></svg></button></div>
  <div class="searchrow"><svg class="ico sm"><use href="#i-search"/></svg>Search<span class="kbd">⌘K</span></div>
  <div class="side-body">
    <div class="sgroup">Today</div>
    ${listRows}
    <div class="sgroup">Yesterday</div>
    <div class="srow"><span class="led" style="opacity:.3"></span><span class="t">Rental shortlist, second pass</span><span class="time">1d</span></div>
    <div class="srow"><span class="led" style="opacity:.3"></span><span class="t">Week plan and errands</span><span class="time">1d</span></div>
  </div>
  <div class="side-foot"><span class="led ochre"></span>2 sessions waiting on you</div>
</aside>`;

const shellThread = `
<section class="thread">
  <div class="pill"><svg class="ico sm"><use href="#i-message"/></svg><span class="pl">Sessions</span><svg class="ico sm"><use href="#i-chev-down"/></svg><span class="vline"></span><span class="dots"><i></i><i></i><i></i></span></div>
  <header class="thread-head"><span class="th-title">Export cleanup and the shortlist</span><span class="th-time mono">running</span></header>
  <div class="scroll">
    <div class="bubble">rename the exports in my analysis folder by date, then tell me what changed</div>
    ${markScope()}
    <p class="prose">Three exports. I'll rename them by date and leave everything inside untouched.</p>
    <section>
      <div class="ledger-head"><span class="led verd"></span><span class="ledger-title">Working for 22s</span><span class="ledger-meta mono">step 2 of 4</span><span class="ledger-meta mono">3 files</span><svg class="ico ledger-chev"><use href="#i-chev-down"/></svg></div>
      <div class="ledger-body">
        <div class="row"><span class="node"></span><span class="verb">List</span><span class="obj mono">analysis/</span><span class="out">3 files</span></div>
        <div class="row"><span class="node run"></span><span class="verb">Rename</span><span class="obj mono">sales_march.csv → 2026-03-04-sales.csv</span></div>
      </div>
    </section>
  </div>
  ${dock({ live: '<span class="led verd"></span><span class="live-verb">Working</span><span class="live-step mono">step 2 of 4 · move_path</span><button class="live-jump">Open rail</button>', ph: "Ask, or give the agent a task…", hints: true, left: lead + modelBtn("Voltaire") + toolsBtn(6), right: acc("ochre", "Ask to write") + sendBtn })}
</section>`;

const stripOnRoute = '<aside class="strip"><button class="sb"><svg class="ico"><use href="#i-panel-right"/></svg></button><span class="strip-sep"></span><button class="sb"><svg class="ico"><use href="#i-shield"/></svg></button><button class="sb on"><svg class="ico"><use href="#i-route"/></svg></button><button class="sb"><svg class="ico"><use href="#i-wrench"/></svg></button><button class="sb"><svg class="ico"><use href="#i-layers"/></svg></button><button class="sb"><svg class="ico"><use href="#i-activity"/></svg></button></aside>';

/* ---------- 04 sequence ---------- */
const step = (num, title, desc, body) => '<div class="step"><div class="step-cap"><span class="num mono">' + num + '</span><b>' + title + '</b><span>' + desc + '</span></div><div>' + body + '</div></div>';

const seq1 = '<div class="mini"><div class="mini-head"><svg class="ico sm"><use href="#i-message"/></svg>Deposits in BGC</div><div class="mini-body"><div class="bubble" style="font-size:11.5px">what deposit should I expect for a 1BR?</div><p class="prose" style="font-size:11.5px">Two months is standard. On a ₱32k unit that is ₱64k, refundable, plus the first month up front.</p></div>' +
  dock({ ph: "Ask anything…", left: lead + modelBtn("Monet"), right: acc("verd", "Read only") + sendBtn }) + '</div>';

const seq2 = '<div class="mini"><div class="mini-head"><svg class="ico sm"><use href="#i-folder"/></svg>Dropped a folder on the dock</div>' +
  dock({ chip: '<svg class="ico sm"><use href="#i-folder"/></svg><span><b style="font-weight:520;color:var(--ink)">analysis/</b> added to scope</span><span class="mono" style="font-size:9px">3 files</span><span class="u">Undo</span>', ph: "Ask, or give the agent a task…", left: lead + modelBtn("Monet") + toolsBtn(1), right: acc("ochre", "Ask to write") + sendBtn }) + '</div>';

const seq3 = '<div class="mini"><div class="mini-head"><svg class="ico sm"><use href="#i-route"/></svg>Same thread, one turn later</div><div class="mini-body">' +
  '<div class="marker" style="height:auto;padding:5px 0"><svg class="ico sm"><use href="#i-folder"/></svg><span class="mk-t">analysis/ added to scope</span><span class="mk-time mono">12:31</span></div>' +
  '<p class="prose" style="font-size:11.5px">Renamed three exports by date. Contents untouched.</p>' +
  '<div class="ledger-head"><span class="led verd"></span><span class="ledger-title">Worked for 22s</span><span class="ledger-meta mono">3 renamed</span></div></div>' +
  dock({ ph: "Ask, or give the agent a task…", left: lead + modelBtn("Voltaire") + toolsBtn(6), right: acc("ochre", "Ask to write") + sendBtn }) + '</div>';

/* ---------- 05 peek ---------- */
const peekThread = `
<section class="thread">
  <header class="thread-head"><span class="th-title">Sales Data Reordering and Analysis</span><span class="th-time mono">2m ago</span></header>
  <div class="scroll">
    <div class="bubble">add a due_date column to the sorted file, set it to None on every row</div>
    <p class="prose">Appended due_date as the last column on all 40 rows. Nothing else moved.</p>
    <section>
      <div class="ledger-head"><span class="led verd"></span><span class="ledger-title">Worked for 1m 12s</span><span class="ledger-meta mono">4 steps</span><span class="ledger-meta mono">1 file changed</span><svg class="ico ledger-chev"><use href="#i-chev-down"/></svg></div>
      <div class="ledger-body">
        <div class="row"><span class="node"></span><span class="verb">Read</span><span class="obj mono">sales_sorted.csv</span><span class="out">40 rows</span></div>
        <div class="row"><span class="node write"></span><span class="verb">Write</span><span class="obj mono">sales_sorted.csv</span><span class="out" style="color:var(--verd)">+40 −0</span></div>
        <div class="row"><span class="node"></span><span class="verb">Read</span><span class="obj mono">sales_sorted.csv</span><span class="out">verified</span></div>
      </div>
    </section>
    <p class="prose">One judgement call worth naming: the literal text <span class="mono" style="font-size:11px">None</span> is written, not an empty value.</p>
  </div>
  ${dock({ ph: "Ask, or give the agent a task…", hints: true, left: lead + modelBtn("Voltaire") + toolsBtn(6), right: acc("ochre", "Ask to write") + sendBtn })}
  <div class="peek-scrim"></div>
</section>`;

const peek = `
<div class="peek">
  <div class="peek-head"><svg class="ico sm" style="color:var(--ink-3)"><use href="#i-route"/></svg><h4>Plan</h4><span class="count">2 of 4</span><button class="peek-x"><svg class="ico sm"><use href="#i-x"/></svg></button></div>
  <div class="peek-body">
    <ol class="plan">
      <li class="done"><span class="dot"><svg class="ico sm"><use href="#i-check"/></svg></span><span>Read the file's current shape</span></li>
      <li class="done"><span class="dot"><svg class="ico sm"><use href="#i-check"/></svg></span><span>Append due_date to all 40 rows</span></li>
      <li class="on"><span class="dot"><svg class="ico sm"><use href="#i-circle"/></svg></span><span>Re-read to verify nothing else moved</span></li>
      <li><span class="dot"><svg class="ico sm"><use href="#i-circle"/></svg></span><span>Report the change</span></li>
    </ol>
  </div>
  <div class="peek-foot"><span>Click a section · Esc closes</span><span class="mono">⌘. pin open</span></div>
</div>`;

const index = `
<div class="ix">
  <h1>Art · redesign mocks</h1>
  <p>One surface for asking and acting. The composer is a desk, the rail is the shelf, and chat vs agent is scope rather than a mode.</p>
  <a href="01-one-surface.html"><span class="n">01</span><span><span class="t">One surface — ask, then act</span><span class="d">Merged thread with ledger, approval, and the context rail</span></span><svg class="ico sm ar"><use href="#i-arrow-right"/></svg></a>
  <a href="02-rail-sections.html"><span class="n">02</span><span><span class="t">Rail sections</span><span class="d">Disclosures with model, tools, access; readout states; scope marker</span></span><svg class="ico sm ar"><use href="#i-arrow-right"/></svg></a>
  <a href="03-app-shell.html"><span class="n">03</span><span><span class="t">App shell</span><span class="d">One session list, no Chat/Agent tabs, rail resting as a strip</span></span><svg class="ico sm ar"><use href="#i-arrow-right"/></svg></a>
  <a href="04-sequence.html"><span class="n">04</span><span><span class="t">Ask → add scope → act</span><span class="d">The merge in three beats, same dock</span></span><svg class="ico sm ar"><use href="#i-arrow-right"/></svg></a>
  <a href="05-rail-peek.html"><span class="n">05</span><span><span class="t">Rail peek</span><span class="d">Section opened over the thread with a scrim</span></span><svg class="ico sm ar"><use href="#i-arrow-right"/></svg></a>
</div>`;

const files = {
  "index.html": page(index),
  "01-one-surface.html": page('<div class="frame">' + p1Thread + p1Rail + '</div>'),
  "02-rail-sections.html": page(board),
  "03-app-shell.html": page('<div class="shell">' + shellSide + shellThread + stripOnRoute + '</div>'),
  "04-sequence.html": page('<div class="steps">' + step("01", "Ask", "Nothing in scope. The dock says read-only and nothing can change.", seq1) + step("02", "Add scope", "Drop a folder or turn on a tool. The dock confirms it in place — no dialog.", seq2) + step("03", "It acts", "The transcript records the access. Writes still stop for your approval.", seq3) + '</div>'),
  "05-rail-peek.html": page('<div class="shell" style="grid-template-columns:1fr 44px;position:relative">' + peekThread + stripOnRoute + peek + '</div>'),
};

for (const [name, html] of Object.entries(files)) {
  writeFileSync(join(dir, name), html);
  console.log(name, html.length);
}
