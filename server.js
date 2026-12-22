const {matchday}=require("./fixtures");
const http = require("http"), fs = require("fs"), path = require("path");
const dir = path.join(__dirname, "public");
const types = {".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".png":"image/png",".webp":"image/webp",".woff2":"font/woff2"};
const link = process.env.TELEGRAM_LINK || "https://t.me/+0r4fWsEHssNkNDhk";
if (!/^https:\/\/t\.me\//.test(link)) throw new Error("TELEGRAM_LINK must start with https://t.me/");
const raw = (process.env.META_PIXEL_ID || "").trim().replace(/^"(.*)"$/, "$1");
const ids = [...new Set(raw.split(",").map(id=>id.trim()).filter(Boolean))];
if (ids.some(id => !/^\d+$/.test(id))) throw new Error("META_PIXEL_ID must contain numeric IDs separated by commas");
const pixelId = ids.join(",");
const config = "window.LANDING_CONFIG = " + JSON.stringify({telegramLink: link, pixelId, clickEvent: process.env.META_CLICK_EVENT || "Lead"}) + ";";
// Only these files are served
const files = Object.fromEntries(fs.readdirSync(dir).map(f => ["/" + f, fs.readFileSync(path.join(dir, f))]));

http.createServer((req, res) => {
  let p = req.url.split("?")[0];
  if(p==="/api/match"){
    res.writeHead(200,{"Content-Type":"application/json","Cache-Control":"no-store"});
    return matchday().then(match=>res.end(JSON.stringify({match}))).catch(()=>res.end(JSON.stringify({match:null})));
  }
  if (p === "/health") return res.end("ok");
  if (p === "/") p = "/index.html";
  if (!files[p]) { res.writeHead(404, {"Content-Type": "text/plain"}); return res.end("Not found"); }
  const ext = path.extname(p);
  res.writeHead(200, {
    "Content-Type": types[ext] || "application/octet-stream",
    "Cache-Control": ext === ".woff2" || ext === ".png" || ext === ".webp" ? "public, max-age=604800" : "no-cache",
    "X-Content-Type-Options": "nosniff"
  });
  res.end(p === "/config.js" ? config : files[p]);
}).listen(process.env.PORT || 3000, () => console.log("Landing is running"));
