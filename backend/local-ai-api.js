// Private, key-authenticated model API. Only the Express backend can reach it.
// Runs inside the same deployment on a loopback-only ephemeral port.
const express = require("express");
const { randomBytes, createHash, timingSafeEqual } = require("node:crypto");
const { replyTo, chartIntent, analyzeSeries } = require("./intelligence");
const digest = value => createHash("sha256").update(value).digest();
async function startLocalAI(key = process.env.FOODRESCUE_AI_KEY || randomBytes(32).toString("hex")) {
    if (key.length < 32) throw new Error("FOODRESCUE_AI_KEY must have at least 32 characters");
    const app = express();
    app.disable("x-powered-by");
    app.use((req,res,next) => {
        if (!timingSafeEqual(digest(req.get("x-api-key") || ""),digest(key))) return res.status(401).json({message:"Invalid model API key"});
        next();
    });
    app.use(express.json({limit:"128kb"}));
    app.post("/chat",(req,res) => res.json(replyTo(req.body.messages)));
    app.post("/chart-intent",(req,res) => res.json(chartIntent(req.body.prompt)));
    app.post("/insights",(req,res) => res.json(analyzeSeries(req.body.series)));
    const server = await new Promise((resolve,reject) => {
        const s = app.listen(0,"127.0.0.1",()=>resolve(s));
        s.once("error",reject);
    });
    const base = `http://127.0.0.1:${server.address().port}`;
    return {
        base, server,
        async infer(operation, input) {
            if (!["chat","chart-intent","insights"].includes(operation)) throw new Error("Unknown model operation");
            const response = await fetch(base + "/" + operation, {
                method:"POST", headers:{"Content-Type":"application/json","x-api-key":key},
                body:JSON.stringify(input), signal:AbortSignal.timeout(5000)
            });
            if (!response.ok) throw new Error("Local model API failed");
            return response.json();
        },
        close: () => new Promise(resolve=>server.close(resolve))
    };
}
module.exports = { startLocalAI };
