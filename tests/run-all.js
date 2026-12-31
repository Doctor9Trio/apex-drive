// Runs every check at the same time, each in its own process, and says at the end which ones failed.
// Run: node tests/run-all.js          everything, about two minutes
//      node tests/run-all.js quick    only the short ones, a few seconds
//      node tests/run-all.js work     only the checks whose name contains "work"
const { spawn } = require("child_process"), os = require("os"), path = require("path"), want = process.argv[2] || "";
globalThis.window = globalThis; require("../src/vehicles/garage.js");
const JOBS = [["rules"], ["temper"], ["squares"], ["autopilot"], ["bikaner"], ["nav", "pune"], ["nav", "bikaner"], ...["map", "s0", "n0", "s1", "n1", "o0", "o1", "b0", "b1", "turns"].map(p => ["chakan", p]),
  ...["pune", "bikaner"].flatMap(m => [0, 3, 6].map(first => ["work", m, 3, first])), ...["pune", "bikaner"].flatMap(m => Garage.order.map(id => ["cars", id, m]))];
const list = JOBS.filter(j => !want || (want === "quick" ? /^(rules|temper|squares|bikaner)$/.test(j[0]) : j.join(" ").includes(want))), failed = [], t0 = Date.now(); let next = 0, busy = 0, done = 0;
const go = () => { while (busy < Math.max(1, Math.min(16, os.cpus().length - 4)) && next < list.length) { const [name, ...args] = list[next++], say = [name, ...args].join(" "), t = Date.now(); let out = ""; busy++;
    const p = spawn(process.execPath, [path.join(__dirname, "check-" + name + ".js"), ...args.map(String)]); for (const s of [p.stdout, p.stderr]) s.on("data", d => out += d);
    p.on("close", code => { busy--; done++; console.log(`${code ? "FAILED" : "ok    "} ${String(done).padStart(2)}/${list.length}  ${say.padEnd(22)} ${((Date.now() - t) / 1000).toFixed(0)} s`); if (code) failed.push([say, out]); go(); }); }
  if (!busy) { for (const [say, out] of failed) console.log("\n===== " + say + "\n" + out.trim().split("\n").slice(-25).join("\n")); console.log(`\n${list.length - failed.length} of ${list.length} checks passed in ${((Date.now() - t0) / 1000).toFixed(0)} s`); process.exitCode = failed.length || !list.length ? 1 : 0; } };
go();
