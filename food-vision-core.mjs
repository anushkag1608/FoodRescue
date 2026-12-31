// Candidate labels for zero-shot CLIP classification. The model ranks these
// from the actual photo pixels; this list is not a set of hard-coded predictions.
export const foods = [
    ["Biryani", "Indian biryani rice with spices", "Cooked meal"],
    ["Fried Rice", "fried rice with vegetables", "Cooked meal"],
    ["Steamed Rice", "plain steamed white rice", "Cooked meal"],
    ["Pulao", "Indian vegetable pulao rice", "Cooked meal"],
    ["Dosa", "Indian thin crispy dosa crepe", "Cooked meal"],
    ["Idli", "white round Indian steamed idli cakes", "Cooked meal"],
    ["Vada", "Indian medu vada fried lentil rings", "Snacks"],
    ["Upma", "Indian savory semolina upma", "Cooked meal"],
    ["Poha", "Indian yellow flattened rice poha", "Cooked meal"],
    ["Pongal", "Indian ven pongal rice and lentil dish", "Cooked meal"],
    ["Roti or Chapati", "Indian round chapati flatbread", "Cooked meal"],
    ["Naan", "Indian naan bread", "Cooked meal"],
    ["Paratha", "layered Indian paratha flatbread", "Cooked meal"],
    ["Dal", "Indian lentil dal curry", "Cooked meal"],
    ["Paneer Curry", "Indian paneer cheese curry", "Cooked meal"],
    ["Vegetable Curry", "mixed Indian vegetable curry", "Cooked meal"],
    ["Chicken Curry", "chicken curry", "Cooked meal"],
    ["Chole", "Indian chickpea curry chana masala", "Cooked meal"],
    ["Rajma", "Indian kidney bean curry rajma", "Cooked meal"],
    ["Sambar", "South Indian sambar lentil stew", "Cooked meal"],
    ["Thali", "Indian thali meal platter with multiple dishes", "Cooked meal"],
    ["Puri", "Indian puffed deep fried puri bread", "Cooked meal"],
    ["Samosa", "triangular fried Indian samosa", "Snacks"],
    ["Pakora", "Indian vegetable pakora fritters", "Snacks"],
    ["Sandwich", "sandwich with sliced bread", "Cooked meal"],
    ["Pizza", "pizza", "Cooked meal"],
    ["Pasta", "cooked pasta", "Cooked meal"],
    ["Noodles", "cooked noodles", "Cooked meal"],
    ["Soup", "bowl of soup", "Cooked meal"],
    ["Salad", "fresh vegetable salad", "Fruits & vegetables"],
    ["Mixed Fruit", "mixed fresh fruit", "Fruits & vegetables"],
    ["Banana", "bananas", "Fruits & vegetables"],
    ["Apple", "apples", "Fruits & vegetables"],
    ["Orange", "oranges", "Fruits & vegetables"],
    ["Vegetables", "uncooked fresh mixed vegetables", "Fruits & vegetables"],
    ["Bread", "loaf or slices of bread", "Bakery"],
    ["Croissant", "croissant pastry", "Bakery"],
    ["Cake", "cake", "Bakery"],
    ["Cookies", "cookies or biscuits", "Bakery"],
    ["Yogurt", "plain yogurt or curd", "Dairy"],
    ["Milk", "glass of milk", "Dairy"],
    ["Cheese", "pieces of cheese", "Dairy"],
    ["Ice Cream", "ice cream", "Dairy"],
    ["Chips", "potato chips", "Snacks"],
    ["Gulab Jamun", "Indian gulab jamun syrup dessert", "Snacks"],
    ["Tea", "cup of tea", "Beverages"],
    ["Coffee", "cup of coffee", "Beverages"],
    ["Juice", "glass of fruit juice", "Beverages"],
    ["Water", "glass or bottle of water", "Beverages"],
    ["Unknown", "an object or scene that is not food or drink", "Other"],
    ["Unknown", "a person, animal, building, document or electronic device", "Other"],
    ["Unknown", "an empty plate or empty table without food", "Other"]
];
export const labels = foods.map(x=>x[1]);
export function interpretPredictions(raw) {
    const ranked = raw.filter(p=>typeof p.label==="string" && Number.isFinite(p.score))
        .map(p=>({entry:foods.find(f=>f[1]===p.label),score:p.score}))
        .filter(p=>p.entry).sort((a,b)=>b.score-a.score);
    const top=ranked[0];
    if (!top || top.entry[0]==="Unknown" || top.score<0.12) return { unknown:true, suggestions:[] };
    const suggestions=ranked.filter(p=>p.entry[0]!=="Unknown").slice(0,3).map(p=>({name:p.entry[0],category:p.entry[2],score:p.score}));
    return {unknown:false, suggestions, confident:top.score>=0.32 && (top.score-(ranked[1]?.score||0))>=0.12};
}
