const express = require("express");
const { rateLimit } = require("express-rate-limit");
const { authenticate, authorize } = require("./middleware");

const router = express.Router();

const aiLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
        message: "Too many AI requests. Try again in a minute."
    }
});

router.use(authenticate);
router.use(aiLimiter);

// AI service connection

async function callAI(messages) {

    if (!process.env.AI_API_URL ||
        !process.env.AI_API_KEY ||
        !process.env.AI_MODEL) {

        throw new Error("AI service is not configured");
    }

    const response = await fetch(process.env.AI_API_URL, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${process.env.AI_API_KEY}`
        },
        body: JSON.stringify({
            model: process.env.AI_MODEL,
            messages: messages
        }),
        signal: AbortSignal.timeout(30000)
    });

    if (!response.ok) {
        throw new Error("AI service request failed");
    }

    const data = await response.json();
    const reply = data.choices?.[0]?.message?.content;

    if (typeof reply !== "string") {
        throw new Error("Invalid AI response");
    }

    return reply;
}

// CHATBOT

router.post("/chat", async (req, res) => {

    try {

        const messages = req.body.messages;

        if (!Array.isArray(messages) ||
            messages.length === 0 ||
            messages.length > 10 ||
            messages.some(m =>
                !m ||
                !["user", "assistant"].includes(m.role) ||
                typeof m.content !== "string" ||
                m.content.length > 1000
            )) {

            return res.status(400).json({
                message: "Invalid chat messages"
            });
        }

        const reply = await callAI([
            {
                role: "system",
                content: `You are the FoodRescue AI assistant.
                Explain restaurant donations, NGO claims,
                volunteer dashboards and food waste reduction.
                Keep responses short and friendly.
                Never request personal information.
                Never arrange real-world meetings.
                Never certify that food is safe to consume.
                Do not invent donation records.
                If unsure, say so.`
            },
            ...messages.map(m => ({
                role: m.role,
                content: m.content
            }))
        ]);

        res.json({ reply });

    } catch (error) {

        console.error("AI chat failed");

        res.status(503).json({
            reply: "AI assistant is currently unavailable."
        });
    }
});

// FOOD IMAGE RECOGNITION

const categories = [
    "Cooked meal",
    "Bakery",
    "Fruits & vegetables",
    "Dairy",
    "Snacks",
    "Beverages",
    "Other"
];

router.post(
    "/analyze-image",
    authorize("restaurant"),
    async (req, res) => {

        try {

            const { image, mediaType } = req.body;

            const allowedTypes = [
                "image/jpeg",
                "image/png",
                "image/webp"
            ];

            if (
                typeof image !== "string" ||
                image.length > 4000000 ||
                !/^[A-Za-z0-9+/]+={0,2}$/.test(image) ||
                !allowedTypes.includes(mediaType)
            ) {

                return res.status(400).json({
                    message: "Invalid or oversized image"
                });
            }

            const reply = await callAI([
                {
                    role: "user",
                    content: [
                        {
                            type: "text",
                            text: `Suggest the food name and category.
                            Return only JSON with name and category.
                            Categories: ${categories.join(", ")}.
                            If uncertain, say Unknown.
                            Do not assess food safety or freshness.`
                        },
                        {
                            type: "image_url",
                            image_url: {
                                url: `data:${mediaType};base64,${image}`
                            }
                        }
                    ]
                }
            ]);

            const cleaned = reply
                .replace(/^```json\s*/i, "")
                .replace(/^```\s*/, "")
                .replace(/\s*```$/, "")
                .trim();

            const result = JSON.parse(cleaned);

            res.json({
                name: typeof result.name === "string"
                    ? result.name.slice(0, 150)
                    : "Unknown",

                category: categories.includes(result.category)
                    ? result.category
                    : "Other",

                message: "AI suggestion. Please verify before submitting."
            });

        } catch (error) {

            console.error("AI image analysis failed");

            res.status(503).json({
                message: "Image recognition is currently unavailable."
            });
        }
    }
);

module.exports = router;
