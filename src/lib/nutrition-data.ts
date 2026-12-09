export interface IndianFood {
  name: string;
  cat: "veg" | "egg" | "nonveg" | "snack";
  pro: number;
  kcal: number;
  carb: number;
  fat: number;
  tag: string;
  note: string;
}

export const INDIAN_FOODS: IndianFood[] = [
  { name: "Soya Chunks (Dry)", cat: "veg", pro: 52, kcal: 345, carb: 33, fat: 0.5, tag: "Super Protein", note: "Top plant protein. Boil and squeeze water thoroughly." },
  { name: "Paneer (Low Fat)", cat: "veg", pro: 25, kcal: 200, carb: 3, fat: 10, tag: "Low Carb", note: "Rich in slow-digesting casein protein, ideal for dinner." },
  { name: "Paneer (Standard)", cat: "veg", pro: 18, kcal: 265, carb: 4, fat: 20, tag: "Satiating", note: "Great protein source; monitor fats if on strict deficit." },
  { name: "Tofu (Soya Paneer)", cat: "veg", pro: 15, kcal: 120, carb: 2.5, fat: 6, tag: "Lean Veg", note: "Zero cholesterol, lower calorie alternative to paneer." },
  { name: "Moong Dal (Yellow/Green)", cat: "veg", pro: 24, kcal: 347, carb: 60, fat: 1.2, tag: "Gut Friendly", note: "Easy to digest; combine with roti/rice for full amino acid profile." },
  { name: "Sprouts (Moong/Chana)", cat: "veg", pro: 9, kcal: 95, carb: 19, fat: 0.6, tag: "Micronutrients", note: "Enzyme-rich; add lemon and rock salt for a digestive snack." },
  { name: "Roasted Chana (Bengal Gram)", cat: "snack", pro: 19, kcal: 355, carb: 58, fat: 5, tag: "Desk Snack", note: "High satiety and fiber, excellent afternoon energy." },
  { name: "Sattu (Roasted Gram Flour)", cat: "veg", pro: 20, kcal: 380, carb: 64, fat: 5, tag: "Traditional", note: "Natural Indian protein shake. Mix with chilled water, lemon & jeera." },
  { name: "Roasted Makhana (Foxnuts)", cat: "snack", pro: 9.7, kcal: 347, carb: 76, fat: 0.1, tag: "Low Fat", note: "High calcium and magnesium, ideal crunch." },
  { name: "Hung Curd / Greek Yogurt", cat: "veg", pro: 10, kcal: 85, carb: 4, fat: 3, tag: "Probiotic", note: "Strained dahi; supports gut microbiome and muscle recovery." },
  { name: "Whole Eggs (2 large ~100g)", cat: "egg", pro: 13, kcal: 145, carb: 1, fat: 10, tag: "Complete Bio", note: "Perfect amino acid score, rich in choline and Vitamin D3." },
  { name: "Egg Whites (~3 whites)", cat: "egg", pro: 11, kcal: 52, carb: 0.7, fat: 0.2, tag: "Pure Protein", note: "Virtually pure protein and zero fat; best for rapid lean deficit." },
  { name: "Chicken Breast (Boneless)", cat: "nonveg", pro: 31, kcal: 165, carb: 0, fat: 3.6, tag: "Lean Meat", note: "Highest protein density, easily seasoned with tandoori spices." },
  { name: "Rohu / Katla (Freshwater Fish)", cat: "nonveg", pro: 20, kcal: 110, carb: 0, fat: 2.5, tag: "Omega-3", note: "Light and lean freshwater staple; bake, grill or light curry." },
  { name: "Prawns / Shrimp", cat: "nonveg", pro: 24, kcal: 99, carb: 0.2, fat: 0.3, tag: "Ultra Lean", note: "Extremely high protein-to-calorie ratio, cook lightly." }
];

export const KITCHEN_SWAPS = [
  { bad: "Fried Samosa (260 kcal · 3g pro)", good: "Moong Dal Chilla with Mint Chutney (160 kcal · 12g pro)", why: "Saves 100 kcal of trans fats and quadruples protein." },
  { bad: "Aloo Bhujia / Sev (560 kcal · 6g pro)", good: "Roasted Makhana + Peanuts (320 kcal · 14g pro)", why: "Dramatically cuts refined seed oil and boosts calcium." },
  { bad: "Plain White Rice & Aloo Sabzi", good: "Brown Rice + Soya Chunk Bhurji", why: "Adds complete essential amino acids and stabilizes post-meal glucose." },
  { bad: "Packaged Sweet Biscuits with Chai", good: "Sattu Chilled Shake with Lemon & Mint", why: "Zero refined white sugar, provides sustained natural energy." }
];
