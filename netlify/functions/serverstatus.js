// =========================
// FILE: netlify/functions/serverstatus.js
// This runs on Netlify's servers, so it bypasses
// the browser's mixed-content (HTTP vs HTTPS) block.
// =========================

const http = require("http");

exports.handler = async function (event, context) {

  const MTA_HOST = "5.39.63.207";
  const MTA_HTTP_PORT = 22005;

  return new Promise((resolve) => {

    const req = http.get(
      {
        host: MTA_HOST,
        port: MTA_HTTP_PORT,
        path: "/status",
        timeout: 5000,
      },
      (res) => {
        let raw = "";

        res.on("data", (chunk) => (raw += chunk));

        res.on("end", () => {
          try {

            // MTA returns XML — parse player counts from it
            const playersMatch  = raw.match(/<players>(\d+)<\/players>/);
            const maxMatch      = raw.match(/<playercount>(\d+)<\/playercount>/);
            const nameMatch     = raw.match(/<name>(.*?)<\/name>/);

            // Fallback: some builds use different tags
            const players  = playersMatch  ? parseInt(playersMatch[1])  : 0;
            const maxPlayers = maxMatch    ? parseInt(maxMatch[1])      : 100;
            const name     = nameMatch     ? nameMatch[1]               : "Tunisian Underground RP";

            resolve({
              statusCode: 200,
              headers: {
                "Content-Type": "application/json",
                "Access-Control-Allow-Origin": "*",
              },
              body: JSON.stringify({
                online: true,
                players,
                maxPlayers,
                name,
              }),
            });

          } catch (e) {
            resolve({
              statusCode: 200,
              headers: {
                "Content-Type": "application/json",
                "Access-Control-Allow-Origin": "*",
              },
              body: JSON.stringify({ online: false, players: 0, maxPlayers: 100 }),
            });
          }
        });
      }
    );

    req.on("error", () => {
      resolve({
        statusCode: 200,
        headers: {
          "Content-Type": "application/json",
          "Access-Control-Allow-Origin": "*",
        },
        body: JSON.stringify({ online: false, players: 0, maxPlayers: 100 }),
      });
    });

    req.on("timeout", () => {
      req.destroy();
      resolve({
        statusCode: 200,
        headers: {
          "Content-Type": "application/json",
          "Access-Control-Allow-Origin": "*",
        },
        body: JSON.stringify({ online: false, players: 0, maxPlayers: 100 }),
      });
    });

  });

};
