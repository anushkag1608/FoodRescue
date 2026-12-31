
const express = require("express");
const cors = require("cors");
const { rateLimit } = require("express-rate-limit");
require("dotenv").config();

const db = require("./db");
const authRoutes = require("./auth");
const foodRoutes = require("./food");
const claimRoutes = require("./claims");
const pickupRoutes = require("./pickups");
const { createAIRouter } = require("./ai");
const { startLocalAI } = require("./local-ai-api");
const app = express();


// ==========================================
// CORS SECURITY
// ==========================================

const allowedOrigins = [
    "http://127.0.0.1:5500",
    "http://localhost:5500",
    "https://anushkag1608.github.io"
];

app.use(cors({
    origin: allowedOrigins
}));

app.use(express.json());

// ==========================================
// RATE LIMITING
// ==========================================

const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many login attempts. Please try again after 15 minutes."
    }
});

const registerLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 20,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many registration attempts. Please try again later."
    }
});

app.post("/api/auth/login", loginLimiter);
app.post("/api/auth/register", registerLimiter);


// ==========================================
// API ROUTES
// ==========================================

app.use("/api/auth", authRoutes);
app.use("/api/food", foodRoutes);
app.use("/api/claims", claimRoutes);
app.use("/api/pickups", pickupRoutes);


// ==========================================
// HEALTH CHECK
// ==========================================

app.get("/", (req, res) => {
    res.send("FoodRescue Backend is Running!");
});

app.get("/api/health", (req, res) => {
    res.json({
        success: true,
        message: "FoodRescue API is working"
    });
});


// ==========================================
// IMPACT METRICS API
// ==========================================

app.get("/api/impact", async (req, res) => {

    try {

        const [rows] = await db.query(`
            SELECT
                COALESCE(SUM(f.quantity), 0) AS meals_saved,
                COUNT(DISTINCT f.food_id) AS completed_donations,
                COUNT(DISTINCT p.pickup_id) AS successful_deliveries,
                COUNT(DISTINCT f.restaurant_id) AS contributing_restaurants
            FROM food_listings f
            JOIN claims c
                ON f.food_id = c.food_id
            JOIN pickups p
                ON c.claim_id = p.claim_id
            WHERE f.status = 'completed'
                AND c.claim_status = 'completed'
                AND p.pickup_status = 'delivered'
        `);

        const impact = rows[0];

        res.json({
            success: true,
            impact: {
                meals_saved: Number(impact.meals_saved),
                completed_donations: Number(impact.completed_donations),
                successful_deliveries: Number(impact.successful_deliveries),
                contributing_restaurants: Number(impact.contributing_restaurants)
            }
        });

    } catch (error) {

        console.error("Impact API error:", error.message);

        res.status(500).json({
            success: false,
            message: "Unable to load impact metrics"
        });

    }

});


// ==========================================
// START SERVER
// ==========================================

const PORT = process.env.PORT || 5000;

async function startServer() {

    try {

        if (!process.env.JWT_SECRET ||
            process.env.JWT_SECRET.length < 32) {

            throw new Error(
                "JWT_SECRET is missing or too short"
            );

        }

        await db.query("SELECT 1");

        console.log("MySQL connected successfully!");

        const localAI = await startLocalAI();
        app.use("/api/ai", createAIRouter(db, localAI.infer));
        console.log("FoodRescue private model API ready");

        app.listen(PORT, () => {

            console.log(
                `FoodRescue server running on port ${PORT}`
            );

        });

    } catch (error) {

        console.error("Startup failed:", error.message);

        process.exit(1);

    }

}

startServer();
