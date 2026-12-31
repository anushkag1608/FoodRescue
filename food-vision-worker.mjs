import { labels, interpretPredictions } from "./food-vision-core.mjs";
let loader;
async function getModel() {
    if (!loader) {
        loader = (async () => {
            // Open-weight model, downloaded anonymously as static assets, not a hosted inference API.
            const { pipeline, env, RawImage } = await import("https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1");
            env.allowLocalModels = false;
            env.useBrowserCache = true;
            env.backends.onnx.wasm.numThreads = 1;
            env.backends.onnx.wasm.wasmPaths = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/";
            const classify = await pipeline("zero-shot-image-classification","Xenova/clip-vit-base-patch32",{
                dtype:"q8",
                device:"wasm",
                revision:"6b7c523703ae26e39be4b03774966f8571c7f523",
                progress_callback:p => {
                    if (p.status==="progress" && p.total>0 && p.file?.endsWith(".onnx")) {
                        self.postMessage({type:"progress",percent:Math.round(p.loaded/p.total*100)});
                    }
                }
            });
            return {classify, RawImage};
        })().catch(err=>{loader=undefined; throw err;});
    }
    return loader;
}
self.onmessage = async ({data}) => {
    const {file,id}=data;
    try {
        const bitmap=await createImageBitmap(file);
        if (bitmap.width*bitmap.height>64_000_000) {bitmap.close();throw Error("Image dimensions too large");}
        const ratio=Math.min(1,768/Math.max(bitmap.width,bitmap.height));
        const canvas=new OffscreenCanvas(Math.max(1,Math.round(bitmap.width*ratio)),Math.max(1,Math.round(bitmap.height*ratio)));
        const ctx=canvas.getContext("2d");
        ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
        bitmap.close();
        const pixels=ctx.getImageData(0,0,canvas.width,canvas.height);
        const {classify,RawImage}=await getModel();
        self.postMessage({type:"classifying",id});
        const raw=await classify(new RawImage(pixels.data,pixels.width,pixels.height,4),labels,{hypothesis_template:"A photo of {}."});
        self.postMessage({type:"result",id,...interpretPredictions(raw)});
    } catch (err) {
        console.error("Vision model error",err.name);
        self.postMessage({type:"error",id});
    }
};
