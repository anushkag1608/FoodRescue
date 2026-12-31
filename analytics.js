(function(){
    "use strict";
    const byId=id=>document.getElementById(id);
    const token=sessionStorage.getItem("foodRescueToken");
    let user;
    try{user=JSON.parse(sessionStorage.getItem("foodRescueUser"));}catch{}
    const pages={restaurant:"restaurant.html",ngo:"ngo.html",volunteer:"volunteer.html"};
    if(!token || !pages[user?.role]){location.replace("login.html");return;}
    byId("backDashboard").href=pages[user.role];
    function logout(){sessionStorage.removeItem("foodRescueToken");sessionStorage.removeItem("foodRescueUser");localStorage.removeItem("foodRescueUser");location.replace("login.html");}
    byId("analyticsLogout").addEventListener("click",e=>{e.preventDefault();logout();});
    const period=byId("chartPeriod"), metric=byId("chartMetric"), status=byId("analyticsStatus"), canvas=byId("impactChart"), ctx=canvas.getContext("2d");
    const COLORS={posted:"#a5c4a3",completed:"#24613b",meals:"#24613b",forecast:"#b8914e",claimed:"#d7aa59",expired:"#a97969",available:"#9bbf9b",other:"#8a9993"};
    let data, requestId=0, chartBusy=false;
    const count = n=>Number(n).toLocaleString("en-IN",{maximumFractionDigits:1});
    const request=async(path, options={})=>{
        const response=await fetch(window.FOODRESCUE_API_BASE+"/ai"+path,{...options,
            headers:{"Authorization":"Bearer "+token,"Content-Type":"application/json"},
            cache:"no-store",signal:AbortSignal.timeout(25000)});
        const body=await response.json();
        if(response.status===401){logout();throw Error("Your session expired.");}
        if(!response.ok)throw Error(body.message || "Unable to load data");
        return body;
    };
    function setSummary(d){
        byId("totalMeals").textContent=count(d.totals.meals);
        byId("totalPosted").textContent=count(d.totals.posted);
        byId("totalComplete").textContent=count(d.totals.completed);
        byId("totalRate").textContent=d.totals.posted?Math.round(d.totals.completed/d.totals.posted*100)+"%":"—";
        const list=byId("insightList");list.replaceChildren();
        d.insights.forEach(insight=>{const li=document.createElement("li");li.textContent=insight;list.append(li);});
        byId("forecastNote").textContent=d.forecast
            ? `Model estimate: ${count(d.forecast.next7)} donations over the next seven days. ${d.forecast.method}; excludes the current incomplete day.`
            : "Forecast not shown: at least 14 complete days, 7 active posting days and 14 posted donations are required. Select a longer period when more records exist.";
    }
    function legend(items){
        const el=byId("chartLegend");el.replaceChildren();
        for(const [label,color] of items){const item=document.createElement("span");const swatch=document.createElement("i");swatch.className="legend-swatch";swatch.style.backgroundColor=color;item.append(swatch,document.createTextNode(label));el.append(item);}
    }
    function table(headers,rows){
        const table=document.createElement("table"),head=document.createElement("thead"),tr=document.createElement("tr");
        headers.forEach(h=>{const th=document.createElement("th");th.scope="col";th.textContent=h;tr.append(th);});head.append(tr);table.append(head);
        const body=document.createElement("tbody");rows.forEach(row=>{const r=document.createElement("tr");row.forEach(value=>{const td=document.createElement("td");td.textContent=value;r.append(td);});body.append(r);});table.append(body);
        byId("tableWrap").replaceChildren(table);
    }
    function drawSeries(rows,fields){
        canvas.hidden=false;byId("statusBars").hidden=true;byId("chartEmpty").hidden=true;
        const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(devicePixelRatio||1,2);
        if(w<100)return;
        canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.scale(dpr,dpr);
        ctx.font="11px Arial";ctx.fillStyle="#59705e";ctx.textBaseline="middle";
        const left=50,right=12,top=12,bottom=32,pw=w-left-right,ph=h-top-bottom;
        const max=Math.max(1,...rows.flatMap(row=>fields.map(f=>row[f.key]||0)));
        const power=10**Math.floor(Math.log10(max)),step=Math.max(1,Math.ceil(max/4/power*10)/10*power),ceiling=Math.ceil(max/step)*step;
        for(let y=0;y<=ceiling+step/10;y+=step){
            const py=top+ph*(1-y/ceiling);
            ctx.strokeStyle="#dfebe0";ctx.beginPath();ctx.moveTo(left,py);ctx.lineTo(w-right,py);ctx.stroke();
            ctx.textAlign="right";ctx.fillStyle="#59705e";ctx.fillText(count(y),left-7,py);
        }
        const slot=pw/rows.length,barW=Math.max(1,Math.min(24,(slot-2)/fields.length));
        rows.forEach((row,i)=>{
            const center=left+(i+.5)*slot;
            fields.forEach((f,j)=>{
                const value=row[f.key]||0;if(!value)return;
                const bh=value/ceiling*ph;
                ctx.fillStyle=f.color;ctx.fillRect(center+(j-fields.length/2)*barW,top+ph-bh,Math.max(1,barW-1),bh);
            });
            const interval=Math.max(1,Math.ceil(rows.length/Math.max(2,Math.floor(pw/67))));
            if(i%interval===0 || (rows.length-1===i && (i-1)%interval>interval/2)){
                ctx.fillStyle="#59705e";ctx.textAlign="center";ctx.fillText(row.date.slice(5),center,top+ph+17);
            }
        });
    }
    function drawStatus(){
        canvas.hidden=true;byId("chartEmpty").hidden=true;
        const holder=byId("statusBars");holder.hidden=false;holder.replaceChildren();
        const states=[["Completed","completed"],["Claimed","claimed"],["Available","available"],["Expired","expired"],["Other","other"]];
        legend([]);const max=Math.max(1,...states.map(([,k])=>data.totals[k]));
        states.forEach(([label,key])=>{
            const row=document.createElement("div");row.className="status-bar-row";
            const caption=document.createElement("span");caption.textContent=label;
            const track=document.createElement("div");track.className="status-bar-track";
            const fill=document.createElement("div");fill.className="status-bar-fill";fill.style.width=(data.totals[key]/max*100)+"%";fill.style.background=COLORS[key];track.append(fill);
            const number=document.createElement("strong");number.textContent=count(data.totals[key]);
            row.append(caption,track,number);holder.append(row);
        });
        table(["Current status","Donations"],states.map(([label,k])=>[label,count(data.totals[k])]));
    }
    function renderChart(){
        if(!data)return;
        const type=metric.value;
        const headings={
            donations:["Donation activity","Donations posted and already completed, grouped by posting date."],
            meals:["Meal portions redistributed","Meal portions from completed listings, grouped by donation posting date."],
            status:["Current donation status","Current outcomes of donations posted in the selected period."],
            forecast:["Donation forecast","Daily posted donations and model estimates for the next 7 days."],
        };
        byId("chartTitle").textContent=headings[type][0];byId("chartSubtitle").textContent=headings[type][1];
        canvas.setAttribute("aria-label",headings[type][0]+". Exact values in the chart data table.");
        if(type==="status"){drawStatus();return;}
        if(type==="forecast" && !data.forecast){
            canvas.hidden=true;byId("statusBars").hidden=true;byId("chartEmpty").hidden=false;
            byId("chartEmpty").textContent="Not enough completed historical days to generate a responsible forecast.";
            legend([]);table(["Date","Posted"],data.series.map(r=>[r.date,count(r.posted)]));return;
        }
        let rows=data.series,fields;
        if(type==="meals"){fields=[{key:"meals",label:"Meals redistributed",color:COLORS.meals}];}
        else if(type==="forecast"){
            rows=[...data.series,...data.forecast.daily.map(r=>({date:r.date,forecast:r.posted}))];
            fields=[{key:"posted",label:"Recorded donations",color:COLORS.posted},{key:"forecast",label:"Estimated donations",color:COLORS.forecast}];
        } else {fields=[{key:"posted",label:"Posted",color:COLORS.posted},{key:"completed",label:"Completed",color:COLORS.completed}];}
        legend(fields.map(f=>[f.label,f.color]));drawSeries(rows,fields);
        table(["Posting date",...fields.map(f=>f.label)],rows.map(row=>[row.date,...fields.map(f=>row[f.key]===undefined?"—":count(row[f.key]))]));
    }
    async function load(){
        const id=++requestId;
        data=null;
        status.textContent="Loading analytics from the FoodRescue database…";
        ["totalMeals","totalPosted","totalComplete","totalRate"].forEach(k=>byId(k).textContent="—");
        canvas.hidden=true;byId("statusBars").hidden=true;byId("chartEmpty").hidden=false;byId("chartEmpty").textContent="Loading…";legend([]);byId("tableWrap").replaceChildren();
        byId("insightList").replaceChildren();byId("forecastNote").textContent="";
        try{
            const result=await request("/analytics?days="+period.value);
            if(id!==requestId)return;
            if(!result.success || !Array.isArray(result.series))throw Error("Invalid analytics response");
            data=result;setSummary(result);renderChart();status.textContent=`Database records · ${result.series[0].date} to ${result.asOf} · updated now`;
        }catch(error){
            if(id!==requestId)return;
            status.textContent=error.message;
            byId("chartEmpty").textContent="Analytics unavailable. Try refreshing.";
            byId("forecastNote").textContent="No estimates are generated without database records.";
        }
    }
    const prompt=byId("chartPrompt"),promptForm=byId("chartPromptForm"),promptStatus=byId("promptStatus");
    promptForm.addEventListener("submit",async e=>{
        e.preventDefault();if(chartBusy)return;
        chartBusy=true;const submit=promptForm.querySelector("button");submit.disabled=true;promptStatus.textContent="Interpreting your chart request…";
        try{
            const result=await request("/chart-intent",{method:"POST",body:JSON.stringify({prompt:prompt.value.trim()})});
            if(!result.metric){promptStatus.textContent="I couldn't identify the chart. Try meals, donations, status or forecast.";return;}
            metric.value=result.metric;
            const nextPeriod=result.days?String(result.days):period.value;
            if(nextPeriod!==period.value || !data){period.value=nextPeriod;await load();}else renderChart();
            promptStatus.textContent=data?`Selected ${metric.selectedOptions[0].textContent.toLowerCase()} for ${period.value} days.`:"Chart selected, but data could not load.";
        }catch(error){promptStatus.textContent=error.message;}
        finally{chartBusy=false;submit.disabled=false;}
    });
    document.querySelectorAll("[data-prompt]").forEach(b=>b.addEventListener("click",()=>{if(!chartBusy){prompt.value=b.dataset.prompt;promptForm.requestSubmit();}}));
    period.addEventListener("change",()=>{promptStatus.textContent="";load();});metric.addEventListener("change",()=>{promptStatus.textContent="";renderChart();});byId("refreshAnalytics").addEventListener("click",load);
    new ResizeObserver(()=>{if(data && !canvas.hidden)renderChart();}).observe(byId("chartArea"));
    load();
})();
