/* ---------- styles: taken from the Freelance Cameraman Queue artifact ---------- */
/* VOICE everyday team tool, friendly, tidy, a little sparkle
   IDEA the crew booking sheet pinned in the production office, with a sticker star on every locked shoot
   COLOUR lilac-to-aqua page wash; PER #0245ED, YIN #FF7E00; #8b41f2 #41FFA7 #73f5db #d5afe0 for decoration; navy ink
   TYPE Mitr for titles and numbers + IBM Plex Sans Thai for text */
const CSS = `:host{display:block;overflow:auto;color-scheme:light;
--ink:#1d1a3a;--mute:#5c5878;--line:#ddd0ec;--card:#ffffff;
--per:#0245ED;--yin:#FF7E00;--pu:#8b41f2;--mi:#41FFA7;--aq:#73f5db;--li:#d5afe0;
--perT:color-mix(in srgb,#0245ED 9%,#fff);--yinT:color-mix(in srgb,#FF7E00 13%,#fff);
--puT:color-mix(in srgb,#8b41f2 14%,#fff);--miT:color-mix(in srgb,#41FFA7 30%,#fff);--aqT:color-mix(in srgb,#73f5db 40%,#fff);--liT:color-mix(in srgb,#d5afe0 45%,#fff);
--warn:#c8173f;--ok:#0a7a4c}
*{box-sizing:border-box;min-width:0}
.app{background:linear-gradient(180deg,#f4eafb 0%,#eef4ff 45%,#e7fbf6 100%);color:var(--ink);font:14px/1.45 "IBM Plex Sans Thai",system-ui,sans-serif;overflow-x:clip;min-height:100%;position:relative}
h1,h2,h3,.num,.tab{font-family:Mitr,"IBM Plex Sans Thai",sans-serif;font-weight:500}
.band{padding:clamp(14px,2.2vw,26px) max(2.5vw,12px)}
.wrap{max-width:1480px;margin:0 auto}
.top{position:relative;overflow:hidden;background:linear-gradient(115deg,#8b41f2 0%,#5b3df0 45%,#0245ED 100%);color:#fff}
.top svg.sky{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.top .wrap{position:relative;display:flex;flex-wrap:wrap;gap:10px 24px;align-items:end;justify-content:space-between}
h1{font-size:clamp(24px,3.4vw,36px);line-height:1.1;margin:0;text-wrap:balance}
.sub{margin:4px 0 0;color:#e6ddff}
.sync{font-size:13px;color:var(--ink);display:flex;gap:8px;align-items:center;background:rgb(255 255 255/.85);padding:5px 12px;border-radius:999px}
.sync i{width:9px;height:9px;border-radius:50%;background:#8b90a8}
.sync.ok i{background:#16b36e}.sync.bad i{background:var(--warn)}
.tabs{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px;position:relative}
.tab{border:0;font-size:16px;padding:6px 18px;border-radius:999px;background:rgb(255 255 255/.18);color:#fff;cursor:pointer;min-height:40px;box-shadow:inset 0 0 0 1px rgb(255 255 255/.35)}
.tab:hover{background:rgb(255 255 255/.3)}
.tab[aria-selected=true]{background:var(--mi);color:var(--ink);box-shadow:none}
.tab.fl{margin-left:auto;display:inline-flex;gap:6px;align-items:center}
.tab.fl svg{width:15px;height:15px;fill:currentColor}
:focus-visible{outline:3px solid var(--pu);outline-offset:2px}
.ctl .wrap{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.chip{border:1.5px solid var(--line);background:#fff;color:var(--ink);border-radius:999px;padding:4px 14px;min-height:36px;font:inherit;cursor:pointer}
.chip[aria-pressed=true]{background:var(--pu);border-color:var(--pu);color:#fff}
.chip[data-f=per][aria-pressed=true]{background:var(--per);border-color:var(--per)}
.chip[data-f=yin][aria-pressed=true]{background:var(--yin);border-color:var(--yin);color:#fff}
input,select{font:inherit;color:var(--ink);background:#fff;border:1.5px solid var(--line);border-radius:9px;padding:6px 10px;min-height:38px}
#q{flex:1 1 200px;max-width:320px}
.add{margin-left:auto;border:0;background:var(--pu);color:#fff;border-radius:11px;padding:8px 18px;font:500 15px Mitr,sans-serif;cursor:pointer;min-height:38px}
.month{margin:0 0 20px}
.month h2{font-size:16px;margin:0 0 6px;display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.month h2 .mn{background:var(--pu);color:#fff;border-radius:999px;padding:2px 14px}
.month h2 small{font:400 13px "IBM Plex Sans Thai",sans-serif;color:var(--mute)}
.scroll{overflow-x:auto;border:1.5px solid var(--line);border-radius:12px;background:#fff}
table.bk{border-collapse:collapse;width:100%;min-width:860px;font-size:13px}
.bk th,.bk td{padding:4px 4px;border-bottom:1px solid color-mix(in srgb,var(--line) 70%,#fff);text-align:center;vertical-align:middle}
.bk tr:last-child td{border-bottom:0}
.bk thead th{font-size:12px;font-weight:600;color:#fff;background:var(--pu);white-space:nowrap;padding:5px 4px;line-height:1.3}
.bk thead th.c{background:var(--mi);color:var(--ink)}
.bk thead th.a{background:var(--aq);color:var(--ink)}
.bk tr.per td:first-child{box-shadow:inset 5px 0 var(--per)}
.bk tr.yin td:first-child{box-shadow:inset 5px 0 var(--yin)}
.bk tr.etc td:first-child{box-shadow:inset 5px 0 var(--pu)}
.bk tr.per{background:var(--perT)}.bk tr.yin{background:var(--yinT)}.bk tr.etc{background:var(--puT)}
td.date{text-align:left;white-space:nowrap;width:5.6em;font-variant-numeric:tabular-nums;padding-left:10px!important;line-height:1.25}
td.date small{display:block;color:var(--mute);font-size:11.5px}
td.det{text-align:left}
.det button{all:unset;cursor:pointer;display:block;width:100%;line-height:1.35}
.pg{display:inline-block;font:500 11px Mitr,sans-serif;border-radius:5px;padding:0 6px;margin-right:5px;vertical-align:1px}
.pg.per{background:var(--per);color:#fff}.pg.yin{background:var(--yin);color:#fff}.pg.etc{background:var(--pu);color:#fff}
td.s{width:5.9em}
.bk select{font-size:12.5px;min-height:28px;padding:2px 2px 2px 5px;width:5.7em;border-radius:7px;background:rgb(255 255 255/.85)}
.bk select.set{border-color:#2fd99a;background:var(--miT)}
.bk td.a select.set{border-color:#b98bc9;background:var(--liT)}
.bk select.xtra:not(.set){border-style:dashed;opacity:.75}
.who{font-size:12.5px;white-space:nowrap}
.off{color:var(--line);font-size:15px}
td.pax{white-space:nowrap;width:5.6em}
.stars{display:inline-flex;gap:1px;vertical-align:middle}
.stars svg{width:13px;height:13px;fill:none;stroke:#c4b6d8;stroke-width:2}
.stars svg.on{fill:var(--pu);stroke:var(--pu)}
.stars svg.on.ex{fill:var(--mi);stroke:#13b874}
td.ok{width:7em}
.okb{display:inline-flex;align-items:center;gap:4px;border:1.5px solid var(--pu);border-radius:999px;padding:2px 9px 2px 5px;background:#fff;cursor:pointer;font:500 12px Mitr,sans-serif;color:var(--pu);min-height:28px;white-space:nowrap}
.okb:disabled{cursor:default}
.okb svg{width:15px;height:15px;fill:none;stroke:currentColor;stroke-width:1.8}
.okb.ok{background:var(--mi);border-color:#13b874;color:#064a2e}
.okb.ok svg{fill:#064a2e;stroke:#064a2e}
.okb.x{background:#ffd3dc;border-color:#f08aa0;color:var(--warn)}
.okb.x svg{fill:var(--warn);stroke:var(--warn)}
td.rm{width:9.5em}
td.rm input{font-size:12.5px;min-height:28px;padding:2px 6px;width:100%;border-radius:7px;background:rgb(255 255 255/.85)}
tr.x td{color:var(--mute)}
tr.x .t,tr.x .who{text-decoration:line-through}
.tag{font:500 11px Mitr,sans-serif;border-radius:5px;padding:0 6px;background:var(--pu);color:#fff;margin-left:4px;white-space:nowrap}
.tag.c{background:#e0244d;color:#fff}
tr.next td.date{background:var(--mi)}
.empty{padding:30px;text-align:center;color:var(--mute);border:1.5px dashed var(--line);border-radius:14px;background:#fff}
.card{border:1.5px solid var(--line);border-radius:16px;padding:14px 16px;background:#fff}
.card h2{font-size:17px;margin:0 0 10px;display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.card h2 svg{width:16px;height:16px;fill:var(--pu)}
.statsg{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,2fr);gap:16px;align-items:start}
.figs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
.fig1{border-radius:11px;padding:8px 10px;background:var(--pu);color:#fff}
.fig1:nth-child(2){background:var(--per)}.fig1:nth-child(3){background:var(--yin);color:#fff}.fig1:nth-child(4){background:var(--mi);color:var(--ink)}
.fig1 .num{font-size:22px;line-height:1.1}
.fig1 span{font-size:12px;opacity:.85}
.ppl{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.ppl b{font-weight:500;font-size:12px;color:var(--mute);margin-right:2px}
.ppl .br{flex-basis:100%;height:0}
.pc{font-size:13px;border-radius:999px;padding:1px 10px;background:var(--aqT);border:1px solid var(--line);white-space:nowrap}
.pc.a{background:var(--liT)}
.pc em{font-style:normal;font-family:Mitr,sans-serif;margin-left:4px}
.pc.z{opacity:.5}
.dtop{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:10px}
.dir{width:100%;border-collapse:collapse;font-size:14px}
.dir th{font-size:12px;color:#fff;font-weight:600;text-align:left;padding:5px 8px;background:var(--pu);white-space:nowrap}
.dir td{padding:5px 8px;border-bottom:1px solid color-mix(in srgb,var(--line) 70%,#fff);vertical-align:middle}
.dir tr:nth-child(even) td{background:#faf6fd}
.dir tr:last-child td{border-bottom:0}
.dir td.nm{white-space:nowrap;font-weight:500}
.role{display:inline-block;font-size:12px;border-radius:6px;padding:0 8px;white-space:nowrap}
.role.cam{background:var(--aq)}.role.ast{background:var(--li)}.role.mu{background:#ffc7e3}.role.van{background:color-mix(in srgb,#FF7E00 35%,#fff)}
.dir .em,.em{color:var(--mute)}
.dir input,.dir select{font-size:14px;min-height:34px;padding:4px 8px;width:100%}
.acts2{white-space:nowrap;text-align:right}
.mini{border:1px solid var(--line);background:#fff;color:var(--ink);border-radius:8px;padding:3px 10px;font:inherit;font-size:12.5px;cursor:pointer;min-height:30px;white-space:nowrap}
.mini.pri{background:var(--pu);border-color:var(--pu);color:#fff}
.mini.del{color:var(--warn)}
td.jc{width:7.4em}
td.jc input{font:600 12px Mitr,sans-serif;min-height:26px;padding:1px 8px;width:100%;border-radius:999px;text-align:center;border:1.5px dashed #f26b8a;background:transparent;color:#f26b8a}
td.jc input.on{background:#f26b8a;color:#fff;border:1.5px solid #f26b8a}
td.jc input::placeholder{color:#f26b8a;opacity:.7}
.jcb{display:inline-block;background:#f26b8a;color:#fff;font:600 11.5px Mitr,sans-serif;border-radius:999px;padding:1px 9px;margin-left:5px;white-space:nowrap}
.app.ro #addBtn{display:none}
.rwarn{background:#fff1d6;border-radius:10px;padding:8px 12px;font-size:13px}
.rh{margin:4px 0 0;font:600 16px Mitr,sans-serif}
.wht{display:grid;gap:6px}
.wrow{display:grid;grid-template-columns:4.5em minmax(0,1fr) auto auto;gap:8px;align-items:center;border:1.5px solid var(--line);border-radius:12px;padding:8px 10px;background:#fff}
.wrow .em{font-size:12.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rbs{display:flex;gap:6px;align-items:center}
label.up{display:inline-flex;align-items:center;cursor:pointer}
.pbox{width:min(640px,100%)}
.row3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.sp2{grid-column:span 2}
.pbox textarea{font:inherit;font-size:16px;border:1.5px solid var(--line);border-radius:10px;padding:8px 10px;resize:vertical;width:100%;background:#fff;color:var(--ink)}
.idrow{display:flex;gap:12px;align-items:center;flex-wrap:wrap}
.idprev{width:200px;min-height:60px;border:1.5px dashed var(--line);border-radius:10px;display:grid;place-items:center;overflow:hidden;font-size:13px;padding:4px}
.idprev img{width:100%;display:block;border-radius:6px}
td.idc{white-space:nowrap;font-size:12px}
.ok1{display:inline-block;font-size:10.5px;background:var(--aqT);border-radius:5px;padding:0 5px;margin-left:4px}
@media(max-width:600px){.row3{grid-template-columns:minmax(0,1fr)}.sp2{grid-column:auto}.wrow{grid-template-columns:minmax(0,1fr) auto}}
.mini.pr{display:inline-flex;align-items:center;gap:4px;background:var(--aqT);border-color:#3fcfb6}
.mini.pr svg,.rbtn svg{width:15px;height:15px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.rbox{width:min(780px,100%)}
.rfile{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;background:var(--liT);border-radius:12px;padding:10px 12px}
.rfile b{font-weight:600}.rfile .em{color:var(--mute);font-size:13px}
.rlist{display:grid;gap:6px;max-height:52vh;overflow:auto;padding-right:2px}
.ritem{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:4px 12px;align-items:center;border:1.5px solid var(--line);border-radius:12px;padding:8px 10px;background:#fff}
.ritem.per{border-left:5px solid var(--per)}.ritem.yin{border-left:5px solid var(--yin)}.ritem.etc{border-left:5px solid var(--pu)}
.ritem .dt{font:500 13px Mitr,sans-serif;white-space:nowrap}
.ritem .b2{grid-column:2/4;font-size:12.5px;color:var(--mute)}
.ritem .in{font-size:11px;background:var(--mi);border-radius:5px;padding:0 6px;margin-left:4px}
.rbtn{display:inline-flex;align-items:center;gap:5px;border:0;background:var(--pu);color:#fff;border-radius:9px;padding:6px 12px;font:500 13px Mitr,sans-serif;cursor:pointer;min-height:34px}
.rbtn:disabled{opacity:.45;cursor:default}
.chk{display:flex;gap:8px;align-items:center;font-size:13px;color:var(--ink)}
.chk input{min-height:auto;width:18px;height:18px}
.note{font-size:12.5px;color:var(--mute);margin:8px 0 0}
.foot{font-size:13px;color:var(--mute)}
[hidden]{display:none!important}
.dlg{position:fixed;inset:0;background:rgb(20 10 40/.45);display:none;place-items:center;padding:16px;z-index:9}
.dlg.on{display:grid}
.box{background:#fff;border-radius:16px;padding:20px;width:min(520px,100%);max-height:calc(100% - 20px);overflow:auto;display:grid;gap:12px;border-top:6px solid var(--pu)}
.box h2{margin:0;font-size:22px}
.row2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
label{display:grid;gap:4px;font-size:13px;color:var(--mute)}
.acts{display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between;margin-top:4px}
.btn{border:1.5px solid var(--line);background:#fff;color:var(--ink);border-radius:11px;padding:7px 16px;font:inherit;cursor:pointer;min-height:40px}
.btn.pri{background:var(--pu);border-color:var(--pu);color:#fff}
.btn.del{color:var(--warn)}
.toast{position:fixed;left:50%;bottom:18px;transform:translateX(-50%);background:var(--ink);color:#fff;border-radius:12px;padding:9px 14px;display:none;gap:12px;align-items:center;z-index:10;max-width:calc(100% - 32px)}
.toast.on{display:flex}
.toast button{all:unset;cursor:pointer;font-weight:600;color:var(--mi)}
.lock{max-width:560px;margin:40px auto;text-align:center;display:grid;gap:10px;justify-items:center}
.lock svg{width:44px;height:44px;fill:var(--pu)}
.lock h2{margin:0;font-size:22px}
.lock p{margin:0;color:var(--mute)}
.io{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:12px;padding-top:12px;border-top:1px dashed var(--line)}
@media(max-width:900px){.statsg{grid-template-columns:minmax(0,1fr)}}
@media(max-width:700px){.figs{grid-template-columns:repeat(2,minmax(0,1fr))}.add{margin-left:0}.tab.fl{margin-left:0}.row2{grid-template-columns:minmax(0,1fr)}
 .dir thead{display:none}.dir tr{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:2px 8px;padding:8px 4px;border-bottom:1px solid var(--line)}.dir td{border:0;padding:2px 4px;background:none!important}.dir td.nm,.dir td.acts2{grid-column:1/-1}.dir td.acts2{text-align:left}}
@media(prefers-reduced-motion:no-preference){.top svg.sky>svg{animation:tw 3.2s ease-in-out infinite alternate}.top svg.sky>svg:nth-child(3n){animation-delay:1.1s}.top svg.sky>svg:nth-child(3n+1){animation-delay:2s}@keyframes tw{from{opacity:.35}to{opacity:1}}}
`;
