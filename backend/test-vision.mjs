import { test } from "node:test";
import assert from "node:assert/strict";
import { labels, foods, interpretPredictions } from "../food-vision-core.mjs";
test("vision suggestion mapping uses predicted labels and handles uncertain images",()=>{
    assert.equal(new Set(labels).size,labels.length);
    const pizza=foods.find(f=>f[0]==="Pizza")[1];
    const biryani=foods.find(f=>f[0]==="Biryani")[1];
    const result=interpretPredictions([{label:pizza,score:.8},{label:biryani,score:.12}]);
    assert.equal(result.suggestions[0].name,"Pizza");assert.equal(result.suggestions[0].category,"Cooked meal");
    assert.equal(result.confident,true);
    assert.equal(interpretPredictions([{label:pizza,score:.08}]).unknown,true);
    assert.equal(interpretPredictions([{label:foods.find(f=>f[0]==="Unknown")[1],score:.8}]).unknown,true);
});
