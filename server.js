const https = require("https");
const http = require("http");
const WebSocket = require("ws");
const { LiveChat } = require("youtube-chat");

// ==========================================================
// 👉 AAPKA YOUTUBE CHANNEL HANDLE:
// ==========================================================
const CHANNEL_HANDLE = "triplelion456"; 

const server = http.createServer((req, res) => {
  res.writeHead(200, { "Content-Type": "text/plain" });
  res.end("Triple Lion Auto Chat Server is Running!");
});

const wss = new WebSocket.Server({ server });
let currentLiveChat = null;
let currentLiveId = null;

// Function to automatically get active Live Video ID from @handle/live
function fetchLiveVideoId(handle) {
  return new Promise((resolve) => {
    const cleanHandle = handle.replace("@", "");
    const url = `https://www.youtube.com/@${cleanHandle}/live`;

    https.get(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Accept-Language": "en-US,en;q=0.9"
      }
    }, (res) => {
      // Check redirect URL for video ID
      if (res.headers.location && res.headers.location.includes("watch?v=")) {
        const match = res.headers.location.match(/v=([a-zA-Z0-9_-]{11})/);
        if (match) return resolve(match[1]);
      }

      let data = "";
      res.on("data", (chunk) => { data += chunk; });
      res.on("end", () => {
        const match = data.match(/"videoId":"([a-zA-Z0-9_-]{11})"/);
        if (match) {
          resolve(match[1]);
        } else {
          resolve(null);
        }
      });
    }).on("error", () => resolve(null));
  });
}

async function startAutoTracking() {
  console.log(`🔍 [Checking] Finding Active Live Stream for @${CHANNEL_HANDLE}...`);
  
  const liveId = await fetchLiveVideoId(CHANNEL_HANDLE);

  if (!liveId) {
    console.log("🟡 [Offline] Stream abhi shuru nahi hui hai. 10s me dobara check karenge...");
    setTimeout(startAutoTracking, 10000);
    return;
  }

  if (currentLiveId === liveId && currentLiveChat) {
    return; // Already listening to this stream
  }

  console.log(`🎯 [Success] Active Live Stream Mil Gayi! Video ID: ${liveId}`);
  currentLiveId = liveId;

  if (currentLiveChat) {
    try { currentLiveChat.stop(); } catch(e) {}
  }

  currentLiveChat = new LiveChat({ liveId: liveId });

  currentLiveChat.on("chat", (chatItem) => {
    let text = "";
    if (Array.isArray(chatItem.message)) {
      text = chatItem.message.map(m => m.text || "").join("").trim();
    } else if (typeof chatItem.message === "string") {
      text = chatItem.message.trim();
    }
    const author = (chatItem.author && chatItem.author.name) ? chatItem.author.name : "Viewer";

    console.log(`💬 [Chat] ${author}: "${text}"`);

    // Broadcast to connected Game
    wss.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(JSON.stringify({ command: text, user: author }));
        console.log(`🚀 [Sent To Game] ${text} by ${author}`);
      }
    });
  });

  currentLiveChat.on("error", (err) => {
    console.log("⚠️ Chat connection dropped, retrying in 10s...");
    currentLiveChat = null;
    currentLiveId = null;
    setTimeout(startAutoTracking, 10000);
  });

  currentLiveChat.start()
    .then(() => console.log("🟢 [Active] Live Chat Reading START ho chuki hai!"))
    .catch((err) => {
      console.log("⚠️ Start failed, retrying in 10s...");
      currentLiveChat = null;
      currentLiveId = null;
      setTimeout(startAutoTracking, 10000);
    });
}

// Start auto search
startAutoTracking();

const PORT = process.env.PORT || 10000;
server.listen(PORT, () => console.log(`Server listening on port ${PORT}`));
