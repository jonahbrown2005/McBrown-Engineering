import { explain } from "./analysis.mjs";
import http from "node:http";
import { readFile, stat } from "node:fs/promises";
import { createReadStream } from "node:fs";
import { resolve, sep, extname } from "node:path";
import { randomUUID } from "node:crypto";
import { catalog } from "../shared/materials.mjs";
import { evaluate } from "../shared/engine.mjs";
import { validate, bridge, estimates } from "./service.mjs";
try {
  process.loadEnvFile(".env");
} catch (e) {
  if (e.code !== "ENOENT") throw e;
}
const vite = process.argv.includes("--dev")
  ? await (
      await import("vite")
    ).createServer({ server: { middlewareMode: true }, appType: "spa" })
  : null;
const runs = new Map(),
  regions = new Map(),
  root = resolve("dist");
http
  .createServer(async (req, res) => {
    const send = (c, obj) => {
      res.writeHead(c, { "Content-Type": "application/json" });
      res.end(JSON.stringify(obj));
    };
    try {
      if (req.method === "POST" && req.url.startsWith("/api/")) {
        if (req.headers["content-type"] !== "application/json")
          return send(415, { error: "JSON required" });
        let body = "";
        for await (const c of req) {
          body += c;
          if (body.length > 10000)
            return send(413, { error: "Request too large" });
        }
        const p = JSON.parse(body);
        if (req.url === "/api/suppliers") {
          if (!["metals","concrete"].includes(p.mode) || typeof p.zip !== "string" || !/^[0-9]{5}$/.test(p.zip)) throw Error("Invalid supplier search.");
          const m=catalog[p.mode].find(m=>m.id===p.material);
          return send(200,await bridge({action:"suppliers",zip:p.zip,mode:p.mode,material:m?.name}));
        }
        if (req.url === "/api/optimize") {
          validate(p);
          const region = regions.get(p.zip) || (await bridge({ zip: p.zip }));
          regions.set(p.zip, region);
          const est = await estimates(p, region),
            result = evaluate(catalog[p.mode], est.rows, p);
          const run = {
            ...result,
            region,
            project: p,
            est,
            token: randomUUID(),
          };
          if (runs.size >= 128) runs.delete(runs.keys().next().value);
          runs.set(run.token, run);
          return send(200, run);
        }
        if (req.url === "/api/analysis") {
          let run = runs.get(p.token);
          if (run && p.weights) {
            const project = { ...run.project, weights: p.weights };
            validate(project);
            run = {
              ...run,
              project,
              ...evaluate(catalog[project.mode], run.est.rows, project),
            };
          }
          if (!run || !run.eligible.length)
            throw Error(
              "Run the optimization again before generating analysis.",
            );
          return send(200, { text: await explain(run, bridge) });
        }
        return send(404, { error: "Unknown request" });
      }
      if (req.method !== "GET")
        return send(405, { error: "Method unavailable" });
      if (vite) return vite.middlewares(req, res);
      const path = resolve(
        root,
        "." + decodeURIComponent(new URL(req.url, "http://localhost").pathname),
      );
      if (path !== root && !path.startsWith(root + sep))
        return send(404, { error: "Not found" });
      try {
        const file = path === root ? resolve(root, "index.html") : path;
        if(extname(file)===".mp4"){
          const {size}=await stat(file);
          let start=0, end=size-1;
          const header=req.headers.range;
          if(header){
            const match=/^bytes=(\d*)-(\d*)$/.exec(header);
            if(!match || (!match[1] && !match[2])){
              res.writeHead(416,{"Content-Range":"bytes */"+size});return res.end();
            }
            start=match[1]?Number(match[1]):Math.max(0,size-Number(match[2]));
            end=match[1]&&match[2]?Math.min(size-1,Number(match[2])):size-1;
            if(start>end||start>=size){res.writeHead(416,{"Content-Range":"bytes */"+size});return res.end()}
          }
          res.writeHead(header?206:200,{"Content-Type":"video/mp4","Accept-Ranges":"bytes","Content-Length":end-start+1,...(header?{"Content-Range":"bytes "+start+"-"+end+"/"+size}:{})});
          const stream=createReadStream(file,{start,end});res.on("close",()=>stream.destroy());stream.on("error",()=>res.destroy());return stream.pipe(res);
        }
        const data = await readFile(file);
        res.writeHead(200, {
          "Content-Type":
            {
              ".html": "text/html",
              ".js": "text/javascript",
              ".css": "text/css",
              ".svg": "image/svg+xml",
              ".jpg": "image/jpeg",
              ".mp4": "video/mp4",
            }[extname(file)] || "application/octet-stream",
        });
        res.end(data);
      } catch {
        return send(404, { error: "File unavailable" });
      }
    } catch (e) {
      send(400, { error: e.message });
    }
  })
  .listen(Number(process.env.PORT || 8765), "127.0.0.1", () =>
    console.log(
      "McBrown Engineering at http://127.0.0.1:" + (process.env.PORT || 8765),
    ),
  );



