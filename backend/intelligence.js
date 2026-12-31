// Small supervised text classifier: TF-IDF vectors + nearest labelled example.
// No hosted AI account, prompt uploads, API costs or fabricated donation records.
const knowledge = [
  { id: "donate", questions: [
    "how do i donate food", "how to add surplus food to the platform", "post surplus food", "add a new donation", "restaurant share leftovers",
    "how to list meals", "i have extra food to give away", "create food listing", "where to submit surplus"
  ], reply: "Log in as a restaurant. Open Post Surplus Food, enter the food name, meal quantity, future expiry date, pickup location and description, then select Post Surplus Food. You can see its status under My Food Listings." },
  { id: "claim", questions: [
    "how can ngo claim food", "i want to claim a meal", "claim meal", "find available food", "how do i reserve food", "ngo get donation",
    "how to claim a listing", "take surplus meals", "where can charities request food"
  ], reply: "Log in as an NGO and open Available Food. Review a listing and choose Claim Food. Its status becomes claimed, and you can track it in My Claims. A volunteer can then accept the pickup." },
  { id: "pickup", questions: [
    "how to volunteer", "where is the pickup list", "pickup list", "volunteer pickup listings", "accept pickup", "what does volunteer do", "collect food", "available pickups",
    "how do i pick up a donation", "how to help with collection", "where to see deliveries assigned to me"
  ], reply: "Log in as a volunteer. Choose a listing under Available Pickups and accept it. Track accepted pickups under My Pickups. Mark collection only after it has actually occurred. Follow your organization's procedures and coordinate through a trusted adult if you are under 18." },
  { id: "delivery", questions: [
    "how to confirm delivery", "mark food delivered", "complete pickup", "when does donation complete",
    "finished delivery", "how do i update delivery status", "collected food now what"
  ], reply: "After an accepted pickup has been collected, its status can be updated to picked up. Confirm Delivery is available after that. Only confirm an actual completed delivery. FoodRescue then records the completed donation and updates impact statistics." },
  { id: "status", questions: [
    "what does available claimed completed mean", "track my donation", "what is food status", "listing status",
    "food claimed but not delivered", "where are my donations", "my claims status"
  ], reply: "Available means a listing has not been claimed. Claimed means an NGO has reserved it. Completed means the delivery has been confirmed. Restaurants can use My Food Listings, NGOs My Claims, and volunteers My Pickups to track progress." },
  { id: "expiry", questions: [
    "what if food expires", "expiry time", "available until meaning", "food expired listing",
    "why food is not available", "can i post yesterday", "expiration date format"
  ], reply: "Available Until specifies the deadline entered by the restaurant. It must be in the future when posting. Expired available listings should not appear for new claims. A timestamp is not proof of safety; follow official food handling and donation procedures." },
  { id: "image", questions: [
    "how to identify food photo", "image recognition", "ai scan food", "upload photo", "camera picture",
    "what is food category", "food recognition not working", "analyze food image", "detect food from picture"
  ], reply: "On the restaurant dashboard, choose a food photo or use the camera, then select Identify Food with AI. A local vision model ranks possible food names and suggests a category. Confirm the result or type the correct details yourself. It cannot determine ingredients, allergens, freshness or whether food is safe." },
  { id: "analytics", questions: [
    "how many meals saved", "where are impact statistics", "make a chart", "view impact analytics", "show donation graph",
    "what is the forecast", "how to see statistics", "how many deliveries completed", "what is donation trend"
  ], reply: "Open AI Analytics from any dashboard to see aggregate meal portions, donations, statuses and trends. Select a time range and chart type, or ask for a chart in plain language. The data comes from actual database records; forecasts are estimates and only shown with enough history." },
  { id: "login", questions: [
    "how to login", "sign in", "invalid password", "register account", "create an account", "forgot password",
    "cannot log in", "wrong role", "which dashboard can i use"
  ], reply: "Use the login page with the email, password and role associated with your account. If you are new, use Create Account and select your role. If your password is not accepted, check that you are using the correct account. The current prototype does not include automated password reset." },
  { id: "purpose", questions: [
    "what is foodrescue", "why food rescue", "what does this platform do", "purpose of project",
    "how does foodrescue work", "what is the project about", "reduce food waste", "who can use foodrescue"
  ], reply: "FoodRescue helps restaurants list surplus food, NGOs claim it and volunteers record collection and delivery. The project aims to reduce food waste and make redistribution easier." },
  { id: "safety", questions: [
    "is food safe to eat", "food safety check", "is this fresh", "how to tell if spoiled",
    "can ai check allergies", "can i eat expired food", "is leftover food safe", "food poisoning", "allergen"
  ], reply: "FoodRescue and its AI cannot certify that food is safe, fresh or allergen-free. Do not rely on a photo or expiry entry to decide safety. Follow your organization's documented food-handling procedures and applicable official food safety guidance." },
  { id: "privacy", questions: [
    "is my image uploaded", "where do photos go", "what happens to my photograph", "privacy of image",
    "do you store my photo", "is it safe to share password", "what about my personal data"
  ], reply: "Image classification runs in your browser; the selected photo is not sent to the FoodRescue backend or a hosted AI model. Chat text is processed by the project's own backend. Never share passwords, contact information or other private information in the chat." },
  { id: "greeting", questions: ["hello", "hi", "hey", "good morning", "help me", "what can you do", "help", "thanks", "thank you"],
    reply: "Hello! I can explain how to post food, claim donations, confirm pickups and deliveries, use photo recognition or read your impact charts. What would you like to know?" }
];
const stop = new Set("a an the to i me my we our you your it is are be of on in for do does did can could would should how what where when why please about and or also with this that there have has want platform meaning list tell know need show".split(" "));
const aliases = { add:"post", donating:"donate", donated:"donate", donations:"donation", posting:"post", registering:"register", registration:"register", ngo:"ngo", ngos:"ngo", claiming:"claim", claimed:"claim", claims:"claim", volunteering:"volunteer", volunteers:"volunteer", picked:"pickup", pickups:"pickup", deliveries:"delivery", delivered:"delivery", collecting:"collect", collected:"collect", expired:"expiry", expires:"expiry", expiration:"expiry", photos:"photo", pictures:"picture", analytics:"analytics", graphs:"graph", charts:"chart", meals:"meal", listings:"listing", statistics:"statistic", stats:"statistic", images:"image", logging:"login" };
function tokenize(text) {
  const words = String(text).toLowerCase().match(/[a-z0-9]+/g) || [];
  const terms = words.filter(w => !stop.has(w)).map(w => aliases[w] || w);
  return [...terms, ...terms.slice(1).map((w, i) => terms[i] + "_" + w)];
}
function train(examples) {
  const docs = examples.flatMap(example => example.questions.map(question => ({ id: example.id, terms: tokenize(question) })));
  const counts = new Map();
  for (const {terms} of docs) for (const term of new Set(terms)) counts.set(term, (counts.get(term) || 0) + 1);
  const idf = new Map([...counts].map(([term,n]) => [term, 1 + Math.log((1 + docs.length) / (1 + n))]));
  function vector(terms) {
    const values = new Map();
    for (const term of terms) if (idf.has(term)) values.set(term, (values.get(term) || 0) + idf.get(term));
    const norm = Math.hypot(...values.values()) || 1;
    return new Map([...values].map(([term,v]) => [term, v / norm]));
  }
  const samples = docs.map(d => ({ id:d.id, vec:vector(d.terms) }));
  return (question) => {
    const terms = tokenize(question);
    const q = vector(terms);
    const coverage = terms.filter(t => !t.includes("_") && idf.has(t)).length / Math.max(1, terms.filter(t => !t.includes("_")).length);
    const scores = new Map();
    for (const sample of samples) {
      let s = 0;
      for (const [term,v] of q) s += v * (sample.vec.get(term) || 0);
      scores.set(sample.id, Math.max(scores.get(sample.id) || 0, s));
    }
    const ranked = [...scores].sort((a,b) => b[1]-a[1]);
    const [id, score] = ranked[0] || ["unknown",0];
    if (score < 0.28 || coverage < 0.35) return {id:"unknown", score};
    if (ranked[1] && ranked[1][1] > 0.40 && score - ranked[1][1] < 0.04) return {id:"unknown", score};
    return {id, score};
  };
}
const classify = train(knowledge);
const chartIntents = [
  {id:"meals",questions:["meals redistributed", "show meals saved over time", "food portions per day", "plot meal quantities", "amount of food rescued"]},
  {id:"donations",questions:["compare donations posted and completed", "show donation trend", "listings per day", "bar chart donations", "how many donations each day"]},
  {id:"status",questions:["show donation status breakdown", "available claimed completed expired", "pie chart status", "distribution by status", "how many claimed versus available"]},
  {id:"forecast",questions:["predict future donations", "forecast number of listings next week", "project future trends", "estimate expected donations", "forecast"]},
];
const chartClassifier = train(chartIntents);
function replyTo(messages) {
  const last = messages.at(-1).content;
  let result = classify(last);
  // Resolve short follow-up references only; do not repeat old answers for arbitrary input.
  if (result.id === "unknown" && /^(and|then|what about|now what)\b/i.test(last) && last.length < 65) {
    const prior = messages.slice(0,-1).reverse().find(m => m.role === "user");
    if (prior) result = classify(prior.content + " " + last);
  }
  const reply = knowledge.find(k => k.id === result.id)?.reply || "I’m not sure how to answer that. I specialize in FoodRescue: donations, NGO claims, volunteer pickups, delivery status, food photo recognition and impact analytics. Try asking about one of those topics.";
  return { reply, intent:result.id, model:"FoodRescue TF-IDF intent classifier" };
}
function chartIntent(prompt) {
  const result = chartClassifier(prompt);
  const days = /\b(?:90|three months)\b/i.test(prompt) ? 90 : /\b(?:14|two weeks|fortnight)\b/i.test(prompt) ? 14 : /\b(?:7|one week|last week|past week)\b/i.test(prompt) ? 7 : /\b(?:30|month)\b/i.test(prompt) ? 30 : null;
  return { metric:result.id === "unknown" ? null : result.id, days };
}
function analyzeSeries(series) {
  const sum = key => series.reduce((n,d) => n + d[key],0);
  const posted = sum("posted"), completed = sum("completed"), meals = sum("meals");
  const insights = [];
  if (posted === 0) insights.push("No donations were posted in this period. Try a longer range or post a new donation.");
  else {
    insights.push(`${completed} of ${posted} donations posted in this period have been delivered (${Math.round(completed/posted*100)}%). Those completed listings represent ${meals} meal portions.`);
    const busiest = series.reduce((a,b) => b.posted > a.posted ? b : a, series[0]);
    insights.push(`The busiest posting date was ${busiest.date}, with ${busiest.posted} donation${busiest.posted===1?"":"s"}.`);
    const pending = sum("available") + sum("claimed");
    if (pending) insights.push(`${pending} listing${pending===1?" is":"s are"} still available or claimed. Outcomes may change.`);
    const expired = sum("expired");
    if (expired) insights.push(`${expired} unclaimed listing${expired===1?" has":"s have"} expired. Earlier posting or coordination could help reduce missed opportunities.`);
  }
  // A simple least-squares regression on complete daily counts. Avoid forecasting from sparse demo data.
  const completeDays = series.slice(0,-1);
  let forecast = null;
  if (completeDays.length >= 14 && completeDays.filter(x=>x.posted>0).length >= 7 && completeDays.reduce((n,d)=>n+d.posted,0)>=14) {
    const n = completeDays.length, mx = (n-1)/2, my = completeDays.reduce((s,d)=>s+d.posted,0)/n;
    const slope = completeDays.reduce((s,d,i)=>s+(i-mx)*(d.posted-my),0)/completeDays.reduce((s,d,i)=>s+(i-mx)**2,0);
    const next = Array.from({length:7},(_,i)=>Math.max(0,my+slope*(n+1+i-mx)));
    forecast = { method:"Linear regression on complete daily posting counts", next7:Math.round(next.reduce((a,b)=>a+b,0)), daily:next.map((value,i)=>({date:new Date(Date.parse(series.at(-1).date+"T00:00:00Z")+(i+1)*86400000).toISOString().slice(0,10),posted:Math.round(value*10)/10})), activeDays:completeDays.filter(d=>d.posted>0).length };
    insights.push(`Illustrative forecast: approximately ${forecast.next7} donations in the next seven days if the fitted trend continues. Not a guarantee.`);
  }
  return { insights, forecast };
}
module.exports = { replyTo, chartIntent, analyzeSeries, classify, train };
