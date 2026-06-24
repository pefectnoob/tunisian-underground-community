/* =========================
FILE: app.js
========================= */

async function loadPlayers() {

  try {

    // Calls our Netlify serverless function (same domain = no CORS issues)
    const response = await fetch("/.netlify/functions/serverstatus");

    const data = await response.json();

    if (data.online) {

      // Updates the "Players Online" stat card
      const onlineEl = document.getElementById("onlinePlayers");
      if (onlineEl) onlineEl.innerText = data.players;

      // Updates the live status text in the hero
      const statusEl = document.getElementById("liveStatusText");
      if (statusEl) statusEl.innerText = `Server Online — ${data.players}/${data.maxPlayers} Players`;

    } else {

      const onlineEl = document.getElementById("onlinePlayers");
      if (onlineEl) onlineEl.innerText = "0";

      const statusEl = document.getElementById("liveStatusText");
      if (statusEl) {
        statusEl.innerText = "Server Offline";
        statusEl.style.color = "#ef4444";
      }

    }

  } catch (err) {

    const onlineEl = document.getElementById("onlinePlayers");
    if (onlineEl) onlineEl.innerText = "—";

  }

}

// Run immediately, then every 10 seconds
loadPlayers();
setInterval(loadPlayers, 10000);
