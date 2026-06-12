const express = require("express");
const http = require("http");
const { WebSocketServer } = require("ws");
const path = require("path");

const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ server });

app.use(express.static(path.join(__dirname, "public")));
app.get("/", (req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));

const clients = new Map(); // ws -> userId

wss.on("connection", (ws) => {
  ws.on("message", (data) => {
    try {
      const msg = JSON.parse(data.toString());
      if (msg.type === "register") { clients.set(ws, msg.userId); return; }

      // Broadcast to recipients
      const recipients = msg.recipients || [];
      clients.forEach((userId, client) => {
        if (client !== ws && client.readyState === 1) {
          if (recipients.includes("all") || recipients.includes(userId)) {
            client.send(JSON.stringify(msg));
          }
        }
      });
      // Actions go to monitor always
      if (msg.type === "action") {
        clients.forEach((userId, client) => {
          if (client !== ws && client.readyState === 1 && userId === "monitor") {
            client.send(JSON.stringify(msg));
          }
        });
      }
      // Confirm goes back to sender
      if (msg.type === "confirm") {
        clients.forEach((userId, client) => {
          if (client !== ws && client.readyState === 1 && userId === msg.targetUser) {
            client.send(JSON.stringify(msg));
          }
        });
      }
    } catch(e) {}
  });
  ws.on("close", () => clients.delete(ws));
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`STAGECALL v2 running on port ${PORT}`));
