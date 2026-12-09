require("dotenv").config();
const express = require("express");
const path = require("path");

const app = express();
app.use(express.json({ limit: "20mb" }));          // photos can be large
app.use(express.static(path.join(__dirname, "public"))); // only public/ is exposed

const MODEL = "gemini-4-hydrogen"; // update if AI Studio shows a newer free Flash model
const API_URL =
  `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;

async function callGemini(body) {
  const res = await fetch(API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": process.env.GEMINI_API_KEY,
    },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(JSON.stringify(data));
  return data.candidates[0].content.parts[0].text;
}

// ---------- CHATBOT ----------
app.post("/api/chat", async (req, res) => {
  try {
    const contents = req.body.messages.map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));

    const reply = await callGemini({
      systemInstruction: {
        parts: [{
          text: `You are the FoodRescue assistant. FoodRescue connects restaurants
(who post surplus food), NGOs (who claim it) and volunteers (who pick it up and
confirm collection). Answer questions about how the platform works, food safety
basics for donation, and how to use each dashboard. Keep answers short and friendly.
If you don't know something, say so.`,
        }],
      },
      contents,
    });
    res.json({ reply });
  } catch (err) {
    console.error("Chat error:", err.message);
    res.status(500).json({ reply: "Sorry, I couldn't answer that right now." });
  }
});

// ---------- IMAGE RECOGNITION ----------
const CATEGORIES = ["Cooked meal", "Bakery", "Fruits & vegetables",
                    "Dairy", "Snacks", "Beverages", "Other"];

app.post("/api/analyze-image", async (req, res) => {
  try {
    const text = await callGemini({
      contents: [{
        parts: [
          { inline_data: { mime_type: req.body.mediaType, data: req.body.image } },
          { text: `Identify the food in this photo. Reply with JSON like:
{"name": "Vegetable Biryani", "category": "Cooked meal"}
category must be exactly one of: ${CATEGORIES.join(", ")}.` },
        ],
      }],
      generationConfig: { responseMimeType: "application/json" },
    });

    const result = JSON.parse(text);
    if (!CATEGORIES.includes(result.category)) result.category = "Other";
    res.json(result);
  } catch (err) {
    console.error("Image error:", err.message);
    res.status(500).json({ name: "", category: "Other" });
  }
});

app.listen(3000, () => console.log("Running on http://localhost:3000"));