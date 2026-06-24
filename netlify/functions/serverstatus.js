// =========================
// FILE: netlify/functions/serverstatus.js
// Queries public MTA/Game-Monitor APIs for server status
// =========================

const https = require("https");
const http = require("http");

// Helper: HTTP/HTTPS GET with timeout
function fetchUrl(urlStr, timeoutMs = 6000) {
  return new Promise((resolve, reject) => {
    const url = new URL(urlStr);
    const lib = url.protocol === "https:" ? https : http;

    const req = lib.get(
      {
        host: url.hostname,
        port: url.port || (url.protocol === "https:" ? 443 : 80),
        path: url.pathname + url.search,
        timeout: timeoutMs,
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; TURPBot/1.0)",
        },
      },
      (res) => {
        let data = "";
        res.on("data", (c) => (data += c));
        res.on("end", () => resolve({ status: res.statusCode, body: data }));
      }
    );

    req.on("error", reject);
    req.on("timeout", () => { req.destroy(); reject(new Error("timeout")); });
  });
}

// --- Strategy 1: Game-Monitor API ---
async function tryGameMonitor(ip, port) {
  const url = `https://api.game-monitor.com/gtamta/server/${ip}:${port}`;
  const res = await fetchUrl(url);
  const json = JSON.parse(res.body);

  // Game-Monitor returns { players, maxplayers, online, ... }
  if (json && typeof json.players !== "undefined") {
    return {
      online: json.online === true || json.online === 1,
      players: parseInt(json.players) || 0,
      maxPlayers: parseInt(json.maxplayers) || 100,
    };
  }
  throw new Error("Invalid response");
}

// --- Strategy 2: MTA Server List (ASE) ---
async function tryMTAMasterServer(ip, port) {
  // MTA exposes ASE on gameport+123
  const asePort = parseInt(port) + 123;
  const url = `http://master.mtasa.com/ase/mtasa/${ip}:${asePort}/`;
  const res = await fetchUrl(url);

  // Parse player count from XML-like response
  const playersMatch   = res.body.match(/<players>(\d+)<\/players>/);
  const maxMatch       = res.body.match(/<maxplayers>(\d+)<\/maxplayers>/);

  if (playersMatch) {
    return {
      online: true,
      players: parseInt(playersMatch[1]) || 0,
      maxPlayers: maxMatch ? parseInt(maxMatch[1]) : 100,
    };
  }
  throw new Error("No player data");
}

// --- Strategy 3: Direct HTTP status (may work if port 22005 is open) ---
async function tryDirectHTTP(ip, httpPort) {
  const url = `http://${ip}:${httpPort}/status`;
  const res = await fetchUrl(url);

  const playersMatch  = res.body.match(/<players>(\d+)<\/players>/);
  const maxMatch      = res.body.match(/<playercount>(\d+)<\/playercount>/);

  if (playersMatch) {
    return {
      online: true,
      players: parseInt(playersMatch[1]) || 0,
      maxPlayers: maxMatch ? parseInt(maxMatch[1]) : 100,
    };
  }
  throw new Error("No player data");
}

exports.handler = async function () {
  const IP        = "5.39.63.207";
  const GAME_PORT = "8907";
  const HTTP_PORT = 22005;

  const ok = (data) => ({
    statusCode: 200,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
    },
    body: JSON.stringify(data),
  });

  // Try each strategy in order, fall through on failure
  const strategies = [
    () => tryGameMonitor(IP, GAME_PORT),
    () => tryDirectHTTP(IP, HTTP_PORT),
    () => tryMTAMasterServer(IP, GAME_PORT),
  ];

  for (const strategy of strategies) {
    try {
      const result = await strategy();
      return ok(result);
    } catch (_) {
      // try next
    }
  }

  // All failed
  return ok({ online: false, players: 0, maxPlayers: 100 });
};
