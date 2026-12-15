/** Wrap the browser client and the single-file PaymentGo HTML in DSH's client module format. */
import { readFile, writeFile, mkdir } from "node:fs/promises";
import manifest from "./package.json" with { type: "json" };

const root = new URL("../", import.meta.url);
const html = await readFile(new URL("dist-3b1b-light/index.html", root), "utf8");
const source = await readFile(new URL("./src/client.js", import.meta.url), "utf8");
const body = source.replace("__PAYMENTGO_HTML__", JSON.stringify(html));
const output = `window.__ModuleLoader__.load({id:${JSON.stringify(manifest.name)}, factory(require) {
const module = {exports: {}};
${body}
return module.exports
}})
`;
await mkdir(new URL("./lib/", import.meta.url), { recursive: true });
await writeFile(new URL("./lib/client.js", import.meta.url), output);
console.log(`built ${new URL("./lib/client.js", import.meta.url).pathname} ${Buffer.byteLength(output)} bytes`);
