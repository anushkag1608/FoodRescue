const express = require("express");
const { rateLimit } = require("express-rate-limit");
const { authenticate, authorize } = require("./middleware");
const { getAnalytics } = require("./analytics-data");

function createAIRouter(db, infer) {
    const router = express.Router();
    router.use(authenticate, authorize("restaurant","ngo","volunteer"));
    router.use(rateLimit({
        windowMs:60000, limit:30,
        keyGenerator: req=>String(req.user.user_id),
        standardHeaders:"draft-8", legacyHeaders:false,
        message:{message:"Too many AI requests. Try again in a minute."}
    }));
    router.post("/chat", async (req,res) => {
        const messages = req.body?.messages;
        if (!Array.isArray(messages) || !messages.length || messages.length>10 ||
            messages.at(-1)?.role!=="user" || messages.some(m=>!m || !["user","assistant"].includes(m.role) ||
                typeof m.content!=="string" || !m.content.trim() || m.content.length>1000)) {
            return res.status(400).json({message:"Invalid chat messages"});
        }
        try {
            res.json(await infer("chat",{messages:messages.map(({role,content})=>({role,content}))}));
        } catch {
            res.status(503).json({message:"The AI assistant is temporarily unavailable."});
        }
    });
    router.get("/analytics", async (req,res) => {
        const days = Number(req.query.days ?? 30);
        if (![7,14,30,90].includes(days)) return res.status(400).json({message:"Choose 7, 14, 30 or 90 days."});
        try {
            const data = await getAnalytics(db,days);
            const analysis = await infer("insights",{series:data.series});
            res.json({success:true,...data,...analysis});
        } catch (err) {
            console.error("Analytics request failed:",err.code || err.name);
            res.status(503).json({message:"Unable to load analytics right now."});
        }
    });
    router.post("/chart-intent", async (req,res) => {
        const prompt = req.body?.prompt;
        if (typeof prompt!=="string" || !prompt.trim() || prompt.length>300) return res.status(400).json({message:"Enter a chart request up to 300 characters."});
        try {
            res.json(await infer("chart-intent",{prompt}));
        } catch {
            res.status(503).json({message:"Unable to interpret your chart request."});
        }
    });
    // Old image endpoint is retired; photos are now analyzed in the user's browser.
    // This prevents unnecessary transfers of photographs and removes the upstream key dependency.
    router.post("/analyze-image", authorize("restaurant"), (req,res)=>res.status(410).json({message:"Refresh the dashboard to use the new private, browser-based photo classifier."}));
    return router;
}
module.exports = { createAIRouter };
