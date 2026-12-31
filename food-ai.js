const photo = document.getElementById("foodPhoto");
const camera = document.getElementById("foodCamera");
const button = document.getElementById("analyzeFoodBtn");
const status = document.getElementById("aiStatus");
const preview = document.getElementById("foodPreview");
const results = document.getElementById("foodPredictions");
const nameInput = document.getElementById("foodName");
const category = document.getElementById("category");
const form = document.getElementById("foodForm");
let currentFile, objectURL, worker, generation=0, timeout, busy=false;
function clearPreview() {
    if(objectURL) URL.revokeObjectURL(objectURL);
    objectURL=undefined;
    preview.hidden=true;
    preview.removeAttribute("src");
}
function release() {
    busy=false;
    clearTimeout(timeout);
    button.disabled=false;
    photo.disabled=false;
    camera.disabled=false;
}
function select(file) {
    generation++;
    if(busy){worker?.terminate();worker=undefined;release();}
    clearPreview();results.replaceChildren();currentFile=undefined;
    if (!file) {status.textContent="Select or take a photo to begin.";return;}
    if (!["image/jpeg","image/png","image/webp"].includes(file.type) || file.size>12*1024*1024) {
        status.textContent="Choose a JPG, PNG or WebP photo under 12 MB.";return;
    }
    currentFile=file;
    objectURL=URL.createObjectURL(file);
    preview.src=objectURL;
    preview.hidden=false;
    status.textContent="Photo ready. Select Identify Food with AI.";
}
photo.addEventListener("change",()=>{camera.value="";select(photo.files[0]);});
camera.addEventListener("change",()=>{photo.value="";select(camera.files[0]);});
form.addEventListener("reset",()=>select(undefined));
function apply(suggestion) {
    nameInput.value=suggestion.name;
    category.value=suggestion.category;
    status.textContent="Suggestion applied. Check the name and category before posting.";
}
function showResult(data) {
    results.replaceChildren();
    if(data.unknown || !data.suggestions?.length) {
        status.textContent="The model couldn't confidently identify this food. Please enter the details manually.";return;
    }
    status.textContent=data.confident
        ?"Choose a suggestion to fill in the form."
        :"The model is uncertain. Compare these suggestions or enter details manually.";
    for(const suggestion of data.suggestions) {
        const candidate=document.createElement("button");
        candidate.type="button";
        candidate.className="vision-choice";
        const title=document.createElement("strong");
        title.textContent=suggestion.name;
        const detail=document.createElement("span");
        detail.textContent=`${suggestion.category} · ${Math.round(suggestion.score*100)}% relative match`;
        candidate.append(title,detail);
        candidate.addEventListener("click",()=>apply(suggestion));
        results.append(candidate);
    }
}
function getWorker() {
    if(!worker){
        worker=new Worker(new URL("./food-vision-worker.mjs",import.meta.url),{type:"module"});
        worker.onmessage=({data})=>{
            if(!busy || (data.id!==undefined && data.id!==generation))return;
            if(data.type==="progress")status.textContent=`Downloading the AI model… ${data.percent}% (first use only)`;
            if(data.type==="classifying")status.textContent="Analyzing the food photo…";
            if(data.type==="result"){showResult(data);release();}
            if(data.type==="error"){status.textContent="Image recognition failed. Check your connection, then retry or enter details manually.";release();}
        };
        worker.onerror=()=>{
            status.textContent="The image model could not start. Try a recent Chrome or Edge browser.";
            worker?.terminate();worker=undefined;release();
        };
    }
    return worker;
}
button.addEventListener("click",()=>{
    if(busy)return;
    if(!currentFile){status.textContent="Choose a photo first.";return;}
    if(!sessionStorage.getItem("foodRescueToken")){status.textContent="Log in to use this feature.";return;}
    busy=true;button.disabled=true;photo.disabled=true;camera.disabled=true;results.replaceChildren();
    const id=++generation;
    status.textContent="Preparing the AI model. First use may take a few minutes.";
    try{
        getWorker().postMessage({file:currentFile,id});
        timeout=setTimeout(()=>{
            worker?.terminate();worker=undefined;
            status.textContent="Model loading timed out. Retry on a stable connection or type the food name manually.";
            release();
        },240000);
    }catch{
        status.textContent="Food recognition is unavailable on this browser.";release();
    }
});
window.addEventListener("pagehide",()=>{worker?.terminate();worker=undefined;clearPreview();release();});
