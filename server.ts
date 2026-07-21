import { createServer } from "http";
import { networkInterfaces } from "os";
import { parse } from "url";
import next from "next";
import { initSocketServer } from "./src/lib/socket/handlers";

const dev = process.env.NODE_ENV !== "production";
const hostname = process.env.HOSTNAME || "0.0.0.0";
const port = parseInt(process.env.PORT || "3006", 10);

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

function lanAddresses(): string[] {
  const nets = networkInterfaces();
  const out: string[] = [];
  for (const list of Object.values(nets)) {
    if (!list) continue;
    for (const net of list) {
      if (net.family === "IPv4" && !net.internal) out.push(net.address);
    }
  }
  return out;
}

app.prepare().then(() => {
  const server = createServer(async (req, res) => {
    try {
      const parsedUrl = parse(req.url!, true);
      await handle(req, res, parsedUrl);
    } catch (err) {
      console.error("Error handling request:", err);
      res.statusCode = 500;
      res.end("Internal Server Error");
    }
  });

  initSocketServer(server);

  server.listen(port, hostname, () => {
    console.log(`> Spin uygulaması hazır:`);
    console.log(`  Yerel:   http://localhost:${port}`);
    for (const ip of lanAddresses()) {
      console.log(`  Ağ/mobil: http://${ip}:${port}`);
    }
  });
});
