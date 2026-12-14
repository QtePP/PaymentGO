import { parseArgs } from "node:util";
import { createInterface } from "node:readline";
import { resolve } from "node:path";
import { openTeam } from "./coordinator.mjs";
import { Rejection, requireFixture } from "./registry.mjs";

const { values } = parseArgs({
  options: {
    state: { type: "string" },
    as: { type: "string" },
    ticks: { type: "string" },
    batch: { type: "string" },
    dsh: { type: "boolean" },
  },
});
const print = (item) => process.stdout.write(JSON.stringify(item) + "\n");

async function main() {
  requireFixture(values.state && values.as, "NEED_STATE_AND_ACTOR");
  requireFixture(!values.dsh || values.as === "service", "SERVICE_ONLY");
  const timed = values.ticks !== undefined;
  if (timed)
    requireFixture(
      values.as === "service" &&
        /^\d{1,4}$/.test(values.ticks) &&
        Number(values.ticks) > 0 &&
        Number(values.ticks) <= 1440 &&
        /^[A-Za-z0-9_-]{1,40}$/.test(values.batch || ""),
      "BAD_TICKS",
    );
  const driver = values.dsh ? await (await import("../host/sdk.mjs")).createDshDriver() : null;
  let team;
  try {
    team = openTeam(resolve(values.state), values.as, driver);
    if (timed) {
      for (let i = 0; i < Number(values.ticks); i++) {
        const clock = await team.request({
          op: "advance",
          requestId: "tick-" + values.batch + "-" + i,
          minutes: 1,
        });
        const work = await team.request({ op: "work" });
        const dispatch = await team.request({ op: "flush" });
        print({ ok: true, result: { ...clock, ...work, ...dispatch } });
      }
      return;
    }
    const lines = createInterface({ input: process.stdin, crlfDelay: Infinity });
    for await (const line of lines) {
      try {
        requireFixture(line.length <= 8192, "RECORD_TOO_LARGE");
        let command;
        try {
          command = JSON.parse(line);
        } catch (error) {
          if (error instanceof SyntaxError) throw new Rejection("BAD_JSON");
          throw error;
        }
        const result = await team.request(command);
        print({ ok: true, result });
      } catch (error) {
        if (error instanceof Rejection) {
          print({ ok: false, code: error.message });
        } else throw error;
      }
    }
  } finally {
    try {
      team?.close();
    } finally {
      await driver?.close();
    }
  }
}

try {
  await main();
} catch (error) {
  print({
    ok: false,
    code: error instanceof Rejection ? error.message : "PROCESS_STOPPED",
    reason: error.code || error.name,
  });
  process.exitCode = 1;
}
