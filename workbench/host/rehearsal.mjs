/** Local model fixture. Tool requests are native model blocks, executed exclusively through DSH. */
import { randomUUID } from "node:crypto";
import { registerExamples, requestNumber, secondCall } from "./trace-tools.mjs";

const { LlmAdapter, ToolCallId } = await import(process.env.PAYMENTGO_DSH_LLM);
const { defineTool } = await import(process.env.PAYMENTGO_DSH_TOOLS);

export const name = "paymentgo-rehearsal";
export const inject = ["llm", "tools"];

function* requestTool({ name, args }) {
  const id = ToolCallId("pg_" + randomUUID().replaceAll("-", ""));
  const payload = JSON.stringify(args);
  yield { type: "block-start", index: 0, blockType: "tool-call" };
  yield { type: "tool-call-delta", index: 0, id, name, argumentsDelta: payload };
  yield { type: "block-end", index: 0, block: { type: "tool-call", id, name, arguments: payload } };
  yield { type: "finish", reason: { kind: "tool-calls" } };
}

function response(message) {
  return JSON.parse(message.content.find((block) => block.type === "text").text);
}

function conclusion(output) {
  if ("headerDelta" in output) {
    const market = output.sameMarket ? "两个入口均显示相同的服务市场布局" : "两个入口的落地布局未能匹配";
    return `负一屏有 ${output.shortcuts} 个快捷入口，服务区 ${output.rows} 行 ${output.columns} 列。滑动前后标题纵坐标从 ${output.headerBefore} 变为 ${output.headerAfter} 像素。${market}，操作区 ${output.actionColumns} 列。${output.frames} 份快照中 ${output.partialFrames} 份有截断。${output.verdict}。`;
  }
  return "requests" in output
    ? `演练样本有 ${output.requests} 次请求、${output.issuances} 笔发券流水、${output.successEvents} 条成功事件。${output.verdict}。`
    : `演练样本有 ${output.completed}/${output.total} 项交付证据。${output.verdict}。`;
}

class RehearsalAdapter extends LlmAdapter {
  async resolveModel(provider, model) {
    return {
      provider,
      id: model,
      name: "PaymentGo 本地回执",
      reasoning: { efforts: [{ id: "off", name: "Off" }], defaultEffort: "off" },
    };
  }
  async *stream({ messages }) {
    const start = messages.findLastIndex(
      (message) => message.role === "user" && message.content[0]?.text?.startsWith('{"workspaceId":'),
    );
    if (start < 0) throw new Error("缺少本轮演练输入");
    const input = JSON.parse(messages[start].content[0].text);
    const turn =
      messages.slice(0, start).filter((m) => m.role === "assistant" && m.content.some((b) => b.type === "text"))
        .length + 1;
    let outcome = "当前为本地固定回执，未执行外部操作。";
    if (input.mode === "trace") {
      const results = messages.slice(start + 1).filter((message) => message.role === "tool");
      const reqId = requestNumber(input.workspaceId);
      if (!results.length) return yield* requestTool({ name: "pg_requirement", args: { reqId } });
      if (results.some((message) => message.isError)) {
        outcome = "演练工具调用失败，缺少可用的核对结果，请补充证据后再试。";
      } else if (results.length === 1) {
        const snapshot = response(results[0]);
        if (snapshot.reqId !== reqId) throw new Error("工具返回的需求与工作区不一致");
        return yield* requestTool(secondCall(snapshot.reqId, input.text));
      } else {
        outcome = conclusion(response(results[1]));
      }
    }
    const text = `已收到第 ${turn} 条输入。${outcome}`;
    yield { type: "block-start", index: 0, blockType: "text" };
    yield { type: "text-delta", index: 0, text };
    yield { type: "block-end", index: 0, block: { type: "text", text } };
    yield { type: "finish", reason: { kind: "stop" } };
  }
}

export function apply(ctx) {
  registerExamples(ctx, defineTool);
  ctx.llm.registerAdapter(["paymentgo-rehearsal"], new RehearsalAdapter());
}
