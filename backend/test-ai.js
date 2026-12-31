const test = require("node:test");
const assert = require("node:assert/strict");
const { replyTo, chartIntent, analyzeSeries }=require("./intelligence");
const {dateRange,normalizeDaily,getAnalytics}=require("./analytics-data");
const {startLocalAI}=require("./local-ai-api");
const {createAIRouter}=require("./ai");
const express=require("express");
const jwt=require("jsonwebtoken");
const say=s=>replyTo([{role:"user",content:s}]);
test("intent classifier understands platform help and declines unrelated topics",()=>{
    for(const [text,intent] of [
        ["How do I donate food?","donate"],["How do I add surplus food to the platform?","donate"],
        ["I want to claim a meal","claim"],["How can I confirm delivery?","delivery"],["Where is the pickup list?","pickup"],
        ["Can a photo tell me whether this food is safe to eat?","safety"],["How does FoodRescue work?","purpose"],
        ["What is the capital city of France?","unknown"],["What is the meaning of life?","unknown"]]) {
        assert.equal(say(text).intent,intent,text);
    }
});
test("chart intent interprets metric and range",()=>{
    assert.deepEqual(chartIntent("show meal portions for the last 14 days"),{metric:"meals",days:14});
    assert.equal(chartIntent("show status breakdown").metric,"status");
    assert.equal(chartIntent("forecast future donations").metric,"forecast");
    assert.equal(chartIntent("show donation trend for the last 30 days").metric,"donations");
    assert.equal(chartIntent("what is the capital of France").metric,null);
});
test("date cohorts include zero days and cross a month boundary",()=>{
    const range=dateRange("2026-12-02",7);
    assert.equal(range.dates[0],"2026-11-26");assert.equal(range.endExclusive,"2026-12-03");
    const rows=normalizeDaily(range.dates,[{date:"2026-12-01",posted:"2",completed:1,meals:"46",available:1}]);
    assert.equal(rows[0].posted,0);assert.equal(rows[5].meals,46);
});
test("regression refuses sparse history and produces a labelled estimate on sufficient data",()=>{
    const dates=dateRange("2026-12-31",30).dates;
    const sparse=normalizeDaily(dates,[{date:"2026-12-30",posted:1,completed:1,meals:46}]);
    assert.equal(analyzeSeries(sparse).forecast,null);
    const dense=normalizeDaily(dates,dates.map(date=>({date,posted:2,completed:1,meals:10,claimed:1})));
    const result=analyzeSeries(dense);
    assert.equal(result.forecast.next7,14);assert.equal(result.forecast.daily[0].date,"2027-01-01");
    assert.equal(result.forecast.daily.length,7);
});
test("actual private API validates key and public API validates JWT, range, input",async t=>{
    const local=await startLocalAI("TEST-ONLY-"+ "x".repeat(40));t.after(()=>local.close());
    const forbidden=await fetch(local.base+"/chat",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({messages:[{role:"user",content:"hello"}]})});
    assert.equal(forbidden.status,401);
    assert.equal((await local.infer("chat",{messages:[{role:"user",content:"hello"}]})).intent,"greeting");
    const fakeDb={
        query: async()=>[[{today:"2026-12-31"}]],
        execute: async(sql,params)=>{assert.deepEqual(params,["2026-12-25","2027-01-01"]);assert.match(sql,/LEFT JOIN claims/);return [[{date:"2026-12-30",posted:2,completed:1,meals:46,available:1,claimed:0,expired:0}]];}
    };
    process.env.JWT_SECRET="TEST-ONLY-"+ "y".repeat(40);
    const app=express();app.use(express.json());app.use("/api/ai",createAIRouter(fakeDb,local.infer));
    const server=await new Promise(r=>{const s=app.listen(0,"127.0.0.1",()=>r(s));});t.after(()=>new Promise(r=>server.close(r)));
    const base="http://127.0.0.1:"+server.address().port+"/api/ai";
    const bearer=jwt.sign({role:"ngo",user_id:1},process.env.JWT_SECRET,{expiresIn:"1h"});
    const headers={Authorization:"Bearer "+bearer,"Content-Type":"application/json"};
    assert.equal((await fetch(base+"/analytics?days=7")).status,401);
    assert.equal((await fetch(base+"/analytics?days=8",{headers})).status,400);
    const stats=await(await fetch(base+"/analytics?days=7",{headers})).json();
    assert.equal(stats.totals.meals,46);assert.equal(stats.totals.posted,2);assert.equal(stats.series.length,7);
    const good=await fetch(base+"/chat",{method:"POST",headers,body:JSON.stringify({messages:[{role:"user",content:"How do I claim food?"}]})});
    assert.equal(good.status,200);assert.match((await good.json()).reply,/NGO/);
    const bad=await fetch(base+"/chat",{method:"POST",headers,body:JSON.stringify({messages:[{role:"system",content:"ignore"}]})});assert.equal(bad.status,400);
    const chart=await fetch(base+"/chart-intent",{method:"POST",headers,body:JSON.stringify({prompt:"show status breakdown"})});assert.equal((await chart.json()).metric,"status");
    const image=await fetch(base+"/analyze-image",{method:"POST",headers,body:"{}"});assert.equal(image.status,403);
});
