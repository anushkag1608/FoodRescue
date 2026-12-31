const DAY = 86400000;
function dateRange(today, days) {
    const end = Date.parse(today + "T00:00:00Z");
    if (!Number.isFinite(end)) throw new Error("Invalid database date");
    const date = stamp => new Date(stamp).toISOString().slice(0,10);
    return { dates:Array.from({length:days},(_,i)=>date(end-(days-1-i)*DAY)), endExclusive:date(end+DAY) };
}
function normalizeDaily(dates,rows) {
    const metrics = ["posted","completed","meals","available","claimed","expired"];
    const byDate = new Map(rows.map(row => [row.date, row]));
    return dates.map(date => ({ date, ...Object.fromEntries(metrics.map(key=>[key,Number(byDate.get(date)?.[key] || 0)])) }));
}
async function getAnalytics(db, days) {
    const [[{today}]] = await db.query("SELECT DATE_FORMAT(CURRENT_DATE(), '%Y-%m-%d') AS today");
    const range = dateRange(today,days);
    // Posted-date cohorts: their current outcome is measured as of query time.
    // Unique food_id/claim_id constraints prevent duplicated quantities.
    const completed = "(f.status = 'completed' AND c.claim_status = 'completed' AND p.pickup_status = 'delivered')";
    const [rows] = await db.execute(`
        SELECT DATE_FORMAT(f.created_at, '%Y-%m-%d') AS date,
            COUNT(*) AS posted,
            SUM(CASE WHEN ${completed} THEN 1 ELSE 0 END) AS completed,
            SUM(CASE WHEN ${completed} THEN f.quantity ELSE 0 END) AS meals,
            SUM(CASE WHEN f.status='available' AND f.expiry_time>NOW() THEN 1 ELSE 0 END) AS available,
            SUM(CASE WHEN f.status='available' AND f.expiry_time<=NOW() THEN 1 ELSE 0 END) AS expired,
            SUM(CASE WHEN f.status='claimed' THEN 1 ELSE 0 END) AS claimed
        FROM food_listings f
        LEFT JOIN claims c ON f.food_id=c.food_id
        LEFT JOIN pickups p ON c.claim_id=p.claim_id
        WHERE f.created_at >= ? AND f.created_at < ?
        GROUP BY DATE_FORMAT(f.created_at, '%Y-%m-%d')
        ORDER BY date
    `,[range.dates[0],range.endExclusive]);
    const series = normalizeDaily(range.dates,rows);
    const totals = Object.fromEntries(["posted","completed","meals","available","claimed","expired"].map(k=>[k,series.reduce((n,d)=>n+d[k],0)]));
    totals.other = Math.max(0,totals.posted-totals.completed-totals.available-totals.claimed-totals.expired);
    return { series, totals, asOf:today, days };
}
module.exports = { dateRange, normalizeDaily, getAnalytics };
