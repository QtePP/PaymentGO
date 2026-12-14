/** Structured, read-only workflow examples for the Windows adapter. No network, devices or user profiles. */
import { parseArgs } from "node:util";
import { pathToFileURL } from "node:url";
import { demoRequests, demoIssues, caseBook, memberById, addIssue } from "./logic/domain.mjs";
import { routeQuestion, stepBrain, startBrain, newBrain } from "./logic/routing.mjs";
import { initPortalDoc, initPortals, portalList, scenario } from "./logic/portals.mjs";
import { initDevice, deviceAction, deviceContext, outcome } from "./logic/device.mjs";
import { freshSpace, ensureSession } from "./logic/workspaces.mjs";

export function control(args) {
  const { positionals, values } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      req: { type: "string" },
      question: { type: "string" },
      portal: { type: "string" },
      case: { type: "string" },
      mode: { type: "string" },
      sample: { type: "string" },
    },
  });
  const [cmd] = positionals;
  if (positionals.length !== 1) throw Error("请使用 list、route、portal、inspect 或 device");
  const db = { reqs: demoRequests(), issues: demoIssues(), next: 250 };
  if (cmd === "list")
    return {
      requests: db.reqs.map(({ id, title, workspaceId, service }) => ({ id, title, workspaceId, service })),
      portals: portalList(initPortals()).map(({ id, title }) => ({ id, title })),
      cases: caseBook.map(({ id, title }) => ({ id, title })),
    };
  const req = db.reqs.find((r) => r.id === values.req);
  if (values.req && !req) throw Error("请选择存在的演练需求");
  if (cmd === "route") {
    if (!values.question?.trim()) throw Error("请填写问题");
    return routeQuestion(db, values.question, req?.id);
  }
  if (!req) throw Error("请用 --req 明确工作区");
  const actor = memberById("lead");
  const context = {
    reqId: req.id,
    workspaceId: req.workspaceId,
    version: req.version,
    revision: req.revision ?? 1,
  };
  if (cmd === "portal") {
    const doc = initPortalDoc(initPortals(), req, values.portal);
    const view = scenario(req, doc.key);
    return {
      ...context,
      portal: doc.key,
      mode: "preview",
      requiresVisibleHandoff: true,
      expectedRows: view.rows.map((item) => item.id),
      actions: ["readStory", "readStatus", "readEvidence"],
    };
  }
  if (cmd === "inspect") {
    const item = caseBook.find((c) => c.id === values.case);
    if (values.case && !item) throw Error("请核对案例编号与版本");
    const space = freshSpace(req, actor);
    const profile = { brain: newBrain() };
    const task = addIssue(db, {
      reqId: req.id,
      title: values.question || item?.title || req.title,
      actor: actor.name,
      steps: item?.steps || req.acceptance,
      caseId: item?.id,
    });
    startBrain(db, task, req, actor.id);
    task.run.sessionId = ensureSession(space, req).id;
    for (let n = 0; n < 15 && task.run.running; n++) stepBrain(db, profile, task, req, actor.id);
    return { ...context, hint: task.hint, run: task.run, accepted: false };
  }
  if (cmd === "device") {
    const state = initDevice(req);
    const step = (name, data) => {
      const tip = deviceAction(req, state, name, data, false);
      if (tip) throw Error(tip);
    };
    step("device.field", { field: "device.mode", value: values.mode || "core" });
    step("device.field", { field: "device.scenario", value: values.sample || "matched" });
    step("device.send", deviceContext(state));
    step("device.finish", { ...deviceContext(state), runId: state.run.id });
    return {
      ...context,
      runId: state.run.id,
      plan: state.run.plan,
      results: state.run.targets.map((t) => ({ phone: t.phone, ...outcome(state.run, t) })),
      accepted: false,
    };
  }
  throw Error("不支持的操作");
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const result = control(process.argv.slice(2));
    console.log(JSON.stringify({ demo: true, result }, null, 2));
    if (result.blocked || result.results?.some((r) => r.tone !== "green")) process.exitCode = 3;
  } catch (error) {
    console.error(JSON.stringify({ demo: true, error: error.message }));
    process.exitCode = 2;
  }
}
