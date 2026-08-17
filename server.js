const http = require("http");
const WebSocket = require("ws");
const { LiveChat } = require("youtube-chat");

// ==========================================================
// 👉 AAPKA YOUTUBE CHANNEL (Pre-configured):
// ==========================================================
const MY_CHANNEL = "@triplelion456"; 

const server = http.createServer((req, res) => {
  res.writeHead(200, { "Content-Type": "text/plain" });
  res.end("Triple Lion Minecraft Chat Server is Running!");
});

const wss = new WebSocket.Server({ server });
let currentLiveChat = null;

function startAutoLiveTracking() {
  console.log("🔍 Checking Active Live Stream for:", MY_CHANNEL);

  if (currentLiveChat) {
    try { currentLiveChat.stop(); } catch(e) {}
  }

  // Auto detect Live Stream by Handle
  const config = { handle: MY_CHANNEL };

  currentLiveChat = new LiveChat(config);

  currentLiveChat.on("chat", (chatItem) => {
    let text = "";
    if (Array.isArray(chatItem.message)) {
      text = chatItem.message.map(m => m.text || "").join("").trim();
    } else if (typeof chatItem.message === "string") {
      text = chatItem.message.trim();
    }
    const author = (chatItem.author && chatItem.author.name) ? chatItem.author.name : "Viewer";

    console.log(`💬 ${author}: ${text}`);

    // Send to Game
    wss.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(JSON.stringify({ command: text, user: author }));
      }
    });
  });

  currentLiveChat.on("error", (err) => {
    // Agar channel offline hai toh 10 second baad check karega
    setTimeout(startAutoLiveTracking, 10000);
  });

  currentLiveChat.start()
    .then(() => console.log("🟢 Live Stream Mil Gayi! Chat Shuru."))
    .catch((err) => {
      console.log("🟡 Channel abhi Offline hai. 10s me wapas check karenge...");
      setTimeout(startAutoLiveTracking, 10000);
    });
}

// Start Auto Tracking
startAutoLiveTracking();

const PORT = process.env.PORT || 10000;
server.listen(PORT, () => console.log(`Server listening on port ${PORT}`));
