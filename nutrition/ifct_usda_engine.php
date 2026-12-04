<?php

/**
 * Shared IFCT-First + USDA Nutrition Classification, Query Normalization,
 * Candidate Ranking, and Portion Macro Scaling Engine.
 */

function vs_nutrition_aliases(): array {
    return [
        "idly" => "idli",
        "idlys" => "idli",
        "idlis" => "idli",
        "chapathi" => "chapati",
        "chapathis" => "chapati",
        "chappati" => "chapati",
        "chappathi" => "chapati",
        "chappatis" => "chapati",
        "chapatis" => "chapati",
        "rotti" => "roti",
        "rotis" => "roti",
        "phulkas" => "phulka",
        "fulka" => "phulka",
        "dosai" => "dosa",
        "thosai" => "dosa",
        "dosas" => "dosa",
        "sambhar" => "sambar",
        "sambaar" => "sambar",
        "daal" => "dal",
        "dhal" => "dal",
        "dahl" => "dal",
        "biriyani" => "biryani",
        "briyani" => "biryani",
        "panner" => "paneer",
        "panir" => "paneer",
        "parotta" => "paratha",
        "parota" => "paratha",
        "parathas" => "paratha",
        "dahi" => "curd",
        "thayir" => "curd",
        "yoghurt" => "yogurt",
        "uppuma" => "upma",
        "aval" => "poha",
        "avalakki" => "poha",
        "vadai" => "vada",
        "vadas" => "vada",
        "medhu" => "medu",
        "chhole" => "chole",
        "anda" => "egg",
        "eggs" => "egg",
        "whites" => "white",
        "chawal" => "rice",
        "chaval" => "rice",
        "sadam" => "rice",
        "badam" => "almonds",
        "almond" => "almonds",
        "bananas" => "banana",
        "apples" => "apple",
        "soya" => "soy",
        "chaas" => "buttermilk",
        "katori" => "bowl",
        "gms" => "g",
        "gram" => "g",
        "grams" => "g"
    ];
}

function normalizeNutritionTextPhp(string $raw): string {
    $cleaned = strtolower($raw);
    $cleaned = preg_replace('/[^a-z0-9.\s]/', ' ', $cleaned);
    $cleaned = preg_replace('/\s+/', ' ', trim((string)$cleaned));
    if ($cleaned === "") {
        return "";
    }
    $aliases = vs_nutrition_aliases();
    $tokens = explode(' ', $cleaned);
    $mapped = [];
    foreach ($tokens as $tok) {
        if ($tok === '') continue;
        $mapped[] = $aliases[$tok] ?? $tok;
    }
    return implode(' ', $mapped);
}

function splitFoodItemsIfctUsda(string $text): array {
    $normalized = preg_replace('/\s+(?:and|\&|\+)\s+/i', ',', $text);
    $normalized = str_replace(["\r\n", "\n", "\r", "+"], ',', (string)$normalized);
    $parts = explode(',', $normalized);
    $items = [];
    foreach ($parts as $p) {
        $trimmed = trim($p);
        if ($trimmed !== '') {
            $items[] = $trimmed;
        }
    }
    return !empty($items) ? $items : [trim($text)];
}

function extractQuantityUnitFoodIfctUsda(string $rawItem): array {
    $token = preg_replace('/\s+/', ' ', trim($rawItem));
    $qty = 1.0;
    $unit = '';
    $food = $token;

    $unitRegex = 'g|gm|gms|gram|grams|kg|kilo|kilos|kilogram|kilograms|ml|milliliters?|l|liters?|scoops?|cups?|bowls?|katoris?|pieces?|pcs?|slices?|pack|packets?|plates?|servings?';

    if (preg_match('/^\s*(\d+(?:\.\d+)?)\s*(?:(' . $unitRegex . ')\s+(?:of\s+)?(.+)|(.+))$/i', $token, $m)) {
        $qty = (float)$m[1];
        if (!empty($m[2]) && trim((string)$m[3]) !== '') {
            $unit = strtolower((string)$m[2]);
            $food = trim((string)$m[3]);
        } elseif (!empty($m[4]) && trim((string)$m[4]) !== '') {
            $food = trim((string)$m[4]);
        }
    } elseif (preg_match('/^(.*?)\s+(\d+(?:\.\d+)?)\s*(' . $unitRegex . ')?$/i', $token, $m) && trim((string)$m[1]) !== '') {
        $qty = (float)$m[2];
        $unit = strtolower((string)($m[3] ?? ''));
        $food = trim((string)$m[1]);
    }

    if (!is_finite($qty) || $qty <= 0.0) {
        $qty = 1.0;
    }
    $qty = min(5000.0, max(0.05, $qty));

    return [
        "qty" => $qty,
        "unit" => $unit,
        "food_raw" => $food,
        "food_norm" => normalizeNutritionTextPhp($food)
    ];
}

function getIfctUsdaCatalogPhp(): array {
    return [
        // IFCT Entries (Indian Food Composition Tables & Local Foods - Prioritized First)
        [
            "id" => "f10",
            "name" => "Idli (Steamed Rice Cake)",
            "aliases" => ["idli", "steamed idli", "plain idli"],
            "source" => "IFCT",
            "category" => "VEG",
            "default_g" => 60.0,
            "serving_label" => "1 piece (60g)",
            "piece_g" => 60.0,
            "cal_100" => 145.0, "p_100" => 4.8, "c_100" => 29.5, "f_100" => 0.7,
            "feedback" => "Fermented steamed rice and lentil cakes from IFCT offering light, easily digestible carbohydrates."
        ],
        [
            "id" => "ifct_idli_sambar",
            "name" => "Idli with Sambar",
            "aliases" => ["idli sambar", "idli with sambar", "idli chutney"],
            "source" => "IFCT",
            "category" => "VEG",
            "default_g" => 120.0,
            "serving_label" => "2 pieces + sambar (120g)",
            "piece_g" => 60.0,
            "cal_100" => 150.0, "p_100" => 5.4, "c_100" => 30.0, "f_100" => 1.0,
            "feedback" => "Classic South Indian fermented breakfast combining steamed idli carbs with lentil amino acids."
        ],
        [
            "id" => "f2",
            "name" => "Chapati / Roti (Whole Wheat Flatbread)",
            "aliases" => ["chapati", "roti", "phulka", "wheat roti", "whole wheat chapati"],
            "source" => "IFCT",
            "category" => "VEG",
            "default_g" => 35.0,
            "serving_label" => "1 piece (35g)",
            "piece_g" => 35.0,
            "cal_100" => 280.0, "p_100" => 9.3, "c_100" => 53.3, "f_100" => 4.0,
            "feedback" => "Whole wheat Indian flatbread delivering sustained complex carbs and dietary fiber."
        ],
        [
            "id" => "ifct_paratha",
            "name" => "Aloo Paratha / Wheat Paratha",
            "aliases" => ["paratha", "aloo paratha", "plain paratha", "gobi paratha"],
            "source" => "IFCT",
            "category" => "VEG",
            "default_g" => 80.0,
            "serving_label" => "1 piece (80g)",
            "piece_g" => 80.0,
            "cal_100" => 310.0, "p_100" => 6.8, "c_100" => 45.0, "f_100" => 11.5,
            "feedback" => "Dense whole-wheat flatbread providing high energy; pair with curd or paneer for balanced protein."
        ],
        [
            "id" => "f9",
            "name" => "Masala Dosa",
            "aliases" => ["masala dosa", "dosa", "rava dosa"],
            "source" => "IFCT",
            "category" => "VEG",
            "default_g" => 150.0,
            "serving_label" => "1 dosa (150g)",
            "piece_g" => 150.0,
            "cal_100" => 213.0, "p_100" => 4.0, "c_100" => 32.0, "f_100" => 7.3,
            "feedback" => "Fermented rice-lentil crepe delivering clean pre/post-workout energy."
        ],
        [
            "id" => "ifct_plain_dosa",
            "name" => "Plain Dosa",
            "aliases" => ["plain dosa", "sada dosa"],
            "source" => "IFCT",
            "category" => "VEG",
            "default_g" => 90.0,
            "serving_label" => "1 piece (90g)",
            "piece_g" => 90.0,
            "cal_100" => 150.0, "p_100" => 3.9, "c_100" => 25.5, "f_100" => 3.9,
            "feedback" => "Light fermented rice-urad dal crepe low in fat and easy on digestion."
        ],
        [
            "id" => "ifct_upma",
            "name" => "Rava Upma",
            "aliases" => ["upma", "rava upma", "suji upma"],
            "source" => "IFCT",
            "category" => "VEG",
            "default_g" => 150.0,
            "serving_label" => "1 bowl (150g)",
            "bowl_g" => 150.0, "cup_g" => 150.0,
            "cal_100" => 132.0, "p_100" => 3.2, "c_100" => 21.5, "f_100" => 3.6,
            "feedback" => "Semolina breakfast providing steady carbohydrate energy; pair with eggs or curd for higher protein."
        ],
        [
            "id" => "ifct_poha",
            "name" => "Poha (Flattened Rice)",
            "aliases" => ["poha", "kanda poha", "vegetable poha"],
            "source" => "IFCT",
            "category" => "VEG",
            "default_g" => 150.0,
            "serving_label" => "1 bowl (150g)",
            "bowl_g" => 150.0, "cup_g" => 140.0,
            "cal_100" => 145.0, "p_100" => 3.0, "c_100" => 26.5, "f_100" => 2.8,
            "feedback" => "Iron-rich flattened rice meal offering quick digestibility for morning energy."
        ],
        [
            "id" => "ifct_pongal",
            "name" => "Ven Pongal",
            "aliases" => ["pongal", "ven pongal", "khara pongal"],
            "source" => "IFCT",
            "category" => "VEG",
            "default_g" => 180.0,
            "serving_label" => "1 bowl (180g)",
            "bowl_g" => 180.0,
            "cal_100" => 165.0, "p_100" => 4.2, "c_100" => 22.0, "f_100" => 6.5,
            "feedback" => "Rice and moong lentil preparation rich in warm comfort energy."
        ],
        [
            "id" => "ifct_vada",
            "name" => "Medu Vada",
            "aliases" => ["vada", "medu vada"],
            "source" => "IFCT",
            "category" => "VEG",
            "default_g" => 45.0,
            "serving_label" => "1 piece (45g)",
            "piece_g" => 45.0,
            "cal_100" => 295.0, "p_100" => 8.5, "c_100" => 31.0, "f_100" => 15.0,
            "feedback" => "Crispy black-gram lentil fritter; calorie-dense so enjoy in moderation."
        ],
        [
            "id" => "f11",
            "name" => "Moong Dal Chilla (Lentil Pancake)",
            "aliases" => ["chilla", "cheela", "moong dal chilla", "pesarattu"],
            "source" => "IFCT",
            "category" => "VEG",
            "default_g" => 80.0,
            "serving_label" => "1 piece (80g)",
            "piece_g" => 80.0,
            "cal_100" => 162.5, "p_100" => 10.0, "c_100" => 22.5, "f_100" => 3.75,
            "feedback" => "High-protein savory lentil crepe ideal for clean muscle recovery."
        ],
        [
            "id" => "f1",
            "name" => "Paneer / Cottage Cheese",
            "aliases" => ["paneer", "paneer tikka", "grilled paneer", "cottage cheese", "palak paneer", "paneer bhurji"],
            "source" => "IFCT",
            "category" => "VEG",
            "default_g" => 100.0,
            "serving_label" => "100g",
            "piece_g" => 25.0, "bowl_g" => 150.0,
            "cal_100" => 265.0, "p_100" => 18.0, "c_100" => 3.0, "f_100" => 20.0,
            "feedback" => "Rich in slow-digesting casein dairy protein and calcium for sustained amino acid delivery."
        ],
        [
            "id" => "f5",
            "name" => "Dal Tadka (Cooked Yellow Lentils)",
            "aliases" => ["dal", "dal tadka", "dal fry", "yellow dal", "toor dal", "moong dal", "lentils"],
            "source" => "IFCT",
            "category" => "VEG",
            "default_g" => 150.0,
            "serving_label" => "1 bowl (150g)",
            "bowl_g" => 150.0, "cup_g" => 180.0,
            "cal_100" => 105.0, "p_100" => 6.0, "c_100" => 16.0, "f_100" => 2.3,
            "feedback" => "Plant protein and soluble fiber staple supporting gut health and glycogen replenishment."
        ],
        [
            "id" => "ifct_sambar",
            "name" => "Sambar (South Indian Lentil Stew)",
            "aliases" => ["sambar"],
            "source" => "IFCT",
            "category" => "VEG",
            "default_g" => 150.0,
            "serving_label" => "1 bowl (150g)",
            "bowl_g" => 150.0, "cup_g" => 180.0,
            "cal_100" => 68.0, "p_100" => 3.2, "c_100" => 10.5, "f_100" => 1.5,
            "feedback" => "Vegetable-lentil broth rich in micronutrients with modest calories."
        ],
        [
            "id" => "f12",
            "name" => "Chana Masala (Chickpea Curry)",
            "aliases" => ["chana masala", "chana", "chole", "chickpea curry", "sundal"],
            "source" => "IFCT",
            "category" => "VEG",
            "default_g" => 150.0,
            "serving_label" => "1 bowl (150g)",
            "bowl_g" => 150.0,
            "cal_100" => 140.0, "p_100" => 6.0, "c_100" => 21.3, "f_100" => 3.3,
            "feedback" => "Fiber-packed chickpeas offering steady carbohydrate release and plant protein."
        ],
        [
            "id" => "ifct_rajma",
            "name" => "Rajma Masala (Kidney Bean Curry)",
            "aliases" => ["rajma", "rajma masala", "kidney bean curry"],
            "source" => "IFCT",
            "category" => "VEG",
            "default_g" => 160.0,
            "serving_label" => "1 bowl (160g)",
            "bowl_g" => 160.0,
            "cal_100" => 135.0, "p_100" => 6.5, "c_100" => 20.0, "f_100" => 3.0,
            "feedback" => "Complete legume fiber and protein bowl supporting sustained satiety."
        ],
        [
            "id" => "ifct_curd",
            "name" => "Curd / Dahi (Fresh Plain Yogurt)",
            "aliases" => ["curd", "plain curd", "homemade curd"],
            "source" => "IFCT",
            "category" => "VEG",
            "default_g" => 150.0,
            "serving_label" => "1 cup (150g)",
            "cup_g" => 150.0, "bowl_g" => 150.0,
            "cal_100" => 60.0, "p_100" => 3.5, "c_100" => 4.7, "f_100" => 3.2,
            "feedback" => "Probiotic dairy supporting gut microbiome health and cooling digestion."
        ],
        [
            "id" => "ifct_buttermilk",
            "name" => "Buttermilk / Chaas",
            "aliases" => ["buttermilk", "mor", "neer mor"],
            "source" => "IFCT",
            "category" => "VEG",
            "default_g" => 200.0,
            "serving_label" => "1 glass (200ml)",
            "cup_g" => 200.0, "is_ml" => true,
            "cal_100" => 22.0, "p_100" => 1.1, "c_100" => 2.2, "f_100" => 0.9,
            "feedback" => "Light hydrating probiotic drink ideal alongside warm meals."
        ],
        [
            "id" => "f6",
            "name" => "Steamed Basmati Rice",
            "aliases" => ["rice", "cooked rice", "white rice", "steamed rice", "basmati rice", "brown rice"],
            "source" => "IFCT",
            "category" => "VEG",
            "default_g" => 150.0,
            "serving_label" => "1 bowl (150g)",
            "bowl_g" => 150.0, "cup_g" => 160.0, "plate_g" => 250.0,
            "cal_100" => 130.0, "p_100" => 2.7, "c_100" => 28.7, "f_100" => 0.3,
            "feedback" => "Clean, easily digested starch supporting muscle glycogen replenishment."
        ],
        [
            "id" => "ifct_biryani",
            "name" => "Chicken Biryani",
            "aliases" => ["biryani", "chicken biryani", "mutton biryani", "egg biryani", "veg biryani"],
            "source" => "IFCT",
            "category" => "NON_VEG",
            "default_g" => 280.0,
            "serving_label" => "1 plate (280g)",
            "plate_g" => 280.0, "bowl_g" => 220.0,
            "cal_100" => 178.0, "p_100" => 8.6, "c_100" => 20.7, "f_100" => 6.4,
            "feedback" => "Spiced rice and protein dish providing substantial energy; pair with raita for balance."
        ],
        [
            "id" => "f3",
            "name" => "Chicken Breast Curry (Home Cooked)",
            "aliases" => ["chicken curry", "chicken gravy", "butter chicken", "chicken masala", "chicken korma", "chicken breast curry"],
            "source" => "IFCT",
            "category" => "NON_VEG",
            "default_g" => 150.0,
            "serving_label" => "1 bowl (150g)",
            "bowl_g" => 200.0,
            "cal_100" => 146.7, "p_100" => 18.7, "c_100" => 2.7, "f_100" => 6.7,
            "feedback" => "High-protein home-style chicken preparation supporting muscle rebuilding."
        ],
        [
            "id" => "ifct_mutton",
            "name" => "Mutton Curry / Gravy",
            "aliases" => ["mutton", "mutton curry", "mutton gravy", "lamb curry", "goat curry"],
            "source" => "IFCT",
            "category" => "NON_VEG",
            "default_g" => 200.0,
            "serving_label" => "1 bowl (200g)",
            "bowl_g" => 200.0,
            "cal_100" => 180.0, "p_100" => 12.5, "c_100" => 4.0, "f_100" => 12.5,
            "feedback" => "Rich in complete protein, iron, and zinc alongside hearty fats."
        ],
        [
            "id" => "f4",
            "name" => "Egg Bhurji (Scrambled Eggs with Spices)",
            "aliases" => ["egg bhurji", "scrambled egg"],
            "source" => "IFCT",
            "category" => "EGG",
            "default_g" => 100.0,
            "serving_label" => "2 eggs (100g)",
            "bowl_g" => 100.0,
            "cal_100" => 170.0, "p_100" => 13.0, "c_100" => 2.5, "f_100" => 12.0,
            "feedback" => "Spiced scrambled eggs rich in bioavailable protein and micronutrients."
        ],
        [
            "id" => "ifct_ragi",
            "name" => "Ragi Mudde / Ragi Malt",
            "aliases" => ["ragi", "ragi mudde", "ragi malt", "finger millet", "nachni"],
            "source" => "IFCT",
            "category" => "VEG",
            "default_g" => 150.0,
            "serving_label" => "1 serving (150g)",
            "bowl_g" => 150.0,
            "cal_100" => 118.0, "p_100" => 2.6, "c_100" => 25.0, "f_100" => 0.6,
            "feedback" => "Calcium-rich finger millet carbohydrate offering sustained glycemic control."
        ],
        [
            "id" => "ifct_chai",
            "name" => "Milk Tea / Filter Coffee",
            "aliases" => ["chai", "tea", "milk tea", "coffee", "filter coffee", "milk coffee", "cappuccino", "latte"],
            "source" => "IFCT",
            "category" => "VEG",
            "default_g" => 180.0,
            "serving_label" => "1 cup (180ml)",
            "cup_g" => 180.0, "is_ml" => true,
            "cal_100" => 42.0, "p_100" => 1.4, "c_100" => 5.0, "f_100" => 1.7,
            "feedback" => "Light caffeine pick-me-up with moderate milk carbohydrates."
        ],

        // USDA Fallback Entries (Standard / Global Foods & Supplements)
        [
            "id" => "usda_chicken_breast",
            "name" => "Chicken Breast (Grilled / Boiled)",
            "aliases" => ["chicken breast", "chicken fillet", "grilled chicken", "boiled chicken", "chicken", "chicken tikka"],
            "source" => "USDA",
            "category" => "NON_VEG",
            "default_g" => 150.0,
            "serving_label" => "150g serving",
            "piece_g" => 150.0,
            "cal_100" => 165.0, "p_100" => 31.0, "c_100" => 0.0, "f_100" => 3.6,
            "feedback" => "Ultra-lean poultry protein (31g per 100g) from USDA ideal for lean muscle synthesis."
        ],
        [
            "id" => "usda_boiled_egg",
            "name" => "Whole Egg (Boiled)",
            "aliases" => ["egg", "boiled egg", "whole egg", "egg boiled"],
            "source" => "USDA",
            "category" => "EGG",
            "default_g" => 50.0,
            "serving_label" => "1 egg (50g)",
            "piece_g" => 50.0,
            "cal_100" => 155.0, "p_100" => 12.6, "c_100" => 1.2, "f_100" => 10.6,
            "feedback" => "Complete protein source rich in leucine and choline."
        ],
        [
            "id" => "usda_egg_white",
            "name" => "Egg White (Boiled / Cooked)",
            "aliases" => ["egg white", "boiled egg white"],
            "source" => "USDA",
            "category" => "EGG",
            "default_g" => 33.0,
            "serving_label" => "1 white (33g)",
            "piece_g" => 33.0,
            "cal_100" => 52.0, "p_100" => 11.0, "c_100" => 0.7, "f_100" => 0.2,
            "feedback" => "Pure albumin protein with virtually zero fat."
        ],
        [
            "id" => "f8",
            "name" => "Whey Protein Scoop in Water",
            "aliases" => ["whey", "whey protein", "protein shake", "protein powder"],
            "source" => "USDA",
            "category" => "VEG",
            "default_g" => 30.0,
            "serving_label" => "1 scoop (30g)",
            "scoop_g" => 30.0,
            "cal_100" => 400.0, "p_100" => 80.0, "c_100" => 10.0, "f_100" => 5.0,
            "feedback" => "Fast-digesting whey protein with high leucine content for post-workout recovery."
        ],
        [
            "id" => "f7",
            "name" => "Greek Yogurt (Hung Curd)",
            "aliases" => ["greek yogurt", "hung curd"],
            "source" => "USDA",
            "category" => "VEG",
            "default_g" => 100.0,
            "serving_label" => "100g (1 cup)",
            "cup_g" => 150.0, "bowl_g" => 150.0,
            "cal_100" => 95.0, "p_100" => 10.0, "c_100" => 4.5, "f_100" => 4.0,
            "feedback" => "Concentrated yogurt protein supporting satiety and gut health."
        ],
        [
            "id" => "usda_oats",
            "name" => "Rolled Oats / Oatmeal",
            "aliases" => ["oats", "oatmeal", "rolled oats", "quaker oats"],
            "source" => "USDA",
            "category" => "VEGAN",
            "default_g" => 40.0,
            "serving_label" => "1 serving (40g dry)",
            "cup_g" => 80.0, "bowl_g" => 50.0,
            "cal_100" => 389.0, "p_100" => 13.7, "c_100" => 66.3, "f_100" => 6.9,
            "feedback" => "High-fiber complex carbohydrate with beta-glucan for steady energy."
        ],
        [
            "id" => "usda_bread",
            "name" => "Whole Wheat Bread / Toast",
            "aliases" => ["bread", "toast", "brown bread", "white bread", "wheat bread"],
            "source" => "USDA",
            "category" => "VEG",
            "default_g" => 28.0,
            "serving_label" => "1 slice (28g)",
            "piece_g" => 28.0,
            "cal_100" => 265.0, "p_100" => 9.0, "c_100" => 49.0, "f_100" => 3.2,
            "feedback" => "Quick carbohydrate slice convenient for pre-workout fuel."
        ],
        [
            "id" => "usda_banana",
            "name" => "Banana (Fresh)",
            "aliases" => ["banana", "kela"],
            "source" => "USDA",
            "category" => "VEGAN",
            "default_g" => 118.0,
            "serving_label" => "1 medium (118g)",
            "piece_g" => 118.0,
            "cal_100" => 89.0, "p_100" => 1.1, "c_100" => 22.8, "f_100" => 0.3,
            "feedback" => "Potassium-rich fruit providing clean carbohydrate fuel."
        ],
        [
            "id" => "usda_apple",
            "name" => "Apple (Fresh)",
            "aliases" => ["apple"],
            "source" => "USDA",
            "category" => "VEGAN",
            "default_g" => 180.0,
            "serving_label" => "1 medium (180g)",
            "piece_g" => 180.0,
            "cal_100" => 52.0, "p_100" => 0.3, "c_100" => 13.8, "f_100" => 0.2,
            "feedback" => "Hydrating pectin-rich fruit for light micronutrient snacking."
        ],
        [
            "id" => "usda_fish",
            "name" => "Grilled Fish / Salmon Fillet",
            "aliases" => ["fish", "salmon", "tuna", "grilled fish", "pomfret", "rohu", "tilapia"],
            "source" => "USDA",
            "category" => "NON_VEG",
            "default_g" => 150.0,
            "serving_label" => "150g fillet",
            "piece_g" => 150.0,
            "cal_100" => 160.0, "p_100" => 20.0, "c_100" => 0.0, "f_100" => 8.5,
            "feedback" => "Quality marine protein rich in omega-3 fatty acids for recovery."
        ],
        [
            "id" => "usda_milk",
            "name" => "Milk (Whole / Toned)",
            "aliases" => ["milk", "cow milk", "toned milk", "skim milk", "skimmed milk"],
            "source" => "USDA",
            "category" => "VEG",
            "default_g" => 200.0,
            "serving_label" => "1 cup (200ml)",
            "cup_g" => 200.0, "is_ml" => true,
            "cal_100" => 65.0, "p_100" => 3.3, "c_100" => 4.8, "f_100" => 3.6,
            "feedback" => "Wholesome dairy beverage providing calcium and whey/casein protein."
        ],
        [
            "id" => "usda_almonds",
            "name" => "Almonds / Mixed Nuts",
            "aliases" => ["almonds", "walnuts", "peanuts", "nuts", "peanut butter"],
            "source" => "USDA",
            "category" => "VEGAN",
            "default_g" => 28.0,
            "serving_label" => "28g serving",
            "cal_100" => 579.0, "p_100" => 21.2, "c_100" => 21.6, "f_100" => 49.9,
            "feedback" => "Calorie-dense healthy monounsaturated fats and vitamin E."
        ],
        [
            "id" => "usda_chips",
            "name" => "Potato Chips / Snack Crisps",
            "aliases" => ["chips", "potato chips", "crisps", "wafers", "namkeen", "fries", "french fries", "lays"],
            "source" => "USDA",
            "category" => "VEGAN",
            "default_g" => 30.0,
            "serving_label" => "30g pack",
            "cal_100" => 536.0, "p_100" => 6.0, "c_100" => 53.0, "f_100" => 35.0,
            "feedback" => "High in fats and sodium with low protein; keep portion sizes moderate."
        ],
        [
            "id" => "usda_black_coffee",
            "name" => "Black Coffee / Espresso",
            "aliases" => ["black coffee", "espresso", "americano"],
            "source" => "USDA",
            "category" => "VEGAN",
            "default_g" => 200.0,
            "serving_label" => "1 cup (200ml)",
            "cup_g" => 200.0, "is_ml" => true,
            "cal_100" => 2.0, "p_100" => 0.1, "c_100" => 0.0, "f_100" => 0.0,
            "feedback" => "Virtually zero-calorie caffeine focus boost."
        ],
        [
            "id" => "usda_creatine",
            "name" => "Creatine Monohydrate",
            "aliases" => ["creatine", "creatine monohydrate"],
            "source" => "USDA",
            "category" => "VEGAN",
            "default_g" => 5.0,
            "serving_label" => "1 scoop (5g)",
            "scoop_g" => 5.0,
            "cal_100" => 0.0, "p_100" => 0.0, "c_100" => 0.0, "f_100" => 0.0,
            "feedback" => "Zero-calorie strength and ATP regeneration supplement."
        ],
        [
            "id" => "usda_hydration",
            "name" => "Water / Green Tea / Electrolytes",
            "aliases" => ["water", "green tea", "herbal tea", "lemon water", "bcaa", "electrolytes", "pre workout"],
            "source" => "USDA",
            "category" => "VEGAN",
            "default_g" => 250.0,
            "serving_label" => "1 glass (250ml)",
            "cup_g" => 250.0, "is_ml" => true,
            "cal_100" => 1.0, "p_100" => 0.0, "c_100" => 0.2, "f_100" => 0.0,
            "feedback" => "Clean hydration supporting cellular recovery and electrolyte balance."
        ]
    ];
}

function scoreCatalogMatchPhp(string $normQuery, string $candName, array $aliases, string $source, bool $isCustom = false): int {
    if ($normQuery === "") return 1;
    $normName = normalizeNutritionTextPhp($candName);
    $normAliases = [];
    foreach ($aliases as $a) {
        $na = normalizeNutritionTextPhp((string)$a);
        if ($na !== "") $normAliases[] = $na;
    }

    $sourceBonus = $isCustom ? 35 : ($source === "IFCT" ? 90 : 15);

    if ($normName === $normQuery || in_array($normQuery, $normAliases, true)) {
        return 1000 + $sourceBonus;
    }

    if (strpos($normName, $normQuery . " ") === 0) {
        return 780 + $sourceBonus;
    }
    foreach ($normAliases as $na) {
        if (strpos($na, $normQuery . " ") === 0 || (strlen($na) >= 4 && preg_match('/\b' . preg_quote($na, '/') . '\b/', $normQuery))) {
            return 760 + $sourceBonus;
        }
    }

    $qTokens = array_values(array_filter(explode(' ', $normQuery), fn($t) => $t !== ''));
    $candTokens = array_unique(array_merge(
        array_filter(explode(' ', $normName)),
        ...array_map(fn($na) => array_filter(explode(' ', $na)), $normAliases)
    ));

    if (!empty($qTokens)) {
        $allFound = true;
        $overlap = 0;
        foreach ($qTokens as $qt) {
            $found = false;
            foreach ($candTokens as $ct) {
                if ($ct === $qt || (strlen($qt) >= 2 && strpos($ct, $qt) === 0)) {
                    $found = true;
                    break;
                }
            }
            if (!$found) {
                $allFound = false;
            } else {
                $overlap++;
            }
        }
        if ($allFound) {
            return 560 + ($overlap * 20) + $sourceBonus;
        }
        if ($overlap > 0 || strpos($normName, $normQuery) !== false) {
            return 220 + ($overlap * 55) + $sourceBonus;
        }
    }

    return 0;
}

function scaleCatalogEntryPhp(array $entry, array $parsed): array {
    $qty = max(0.05, (float)($parsed["qty"] ?? 1.0));
    $unit = (string)($parsed["unit"] ?? '');
    $defaultG = max(1.0, (float)($entry["default_g"] ?? 100.0));
    $isMl = !empty($entry["is_ml"]);

    if (in_array($unit, ['kg', 'kilo', 'kilos', 'kilogram', 'kilograms', 'l', 'liter', 'liters'], true)) {
        $weight = $qty * 1000.0;
    } elseif (in_array($unit, ['g', 'gm', 'gms', 'gram', 'grams', 'ml', 'milliliter', 'milliliters'], true)) {
        $weight = $qty;
    } elseif (in_array($unit, ['cup', 'cups'], true)) {
        $weight = $qty * (float)($entry["cup_g"] ?? ($isMl ? 200.0 : 150.0));
    } elseif (in_array($unit, ['bowl', 'bowls', 'katori', 'katoris'], true)) {
        $weight = $qty * (float)($entry["bowl_g"] ?? 150.0);
    } elseif (in_array($unit, ['plate', 'plates'], true)) {
        $weight = $qty * (float)($entry["plate_g"] ?? 280.0);
    } elseif (in_array($unit, ['piece', 'pieces', 'pc', 'pcs', 'slice', 'slices'], true)) {
        $weight = $qty * (float)($entry["piece_g"] ?? $defaultG);
    } elseif (in_array($unit, ['scoop', 'scoops'], true)) {
        $weight = $qty * (float)($entry["scoop_g"] ?? $defaultG);
    } else {
        $weight = $qty * $defaultG;
    }

    $weight = max(1.0, $weight);
    $scale = $weight / 100.0;
    $suffix = $isMl ? "ml" : "g";

    return [
        "matched" => true,
        "name" => $entry["name"] . " (" . (int)round($weight) . $suffix . ")",
        "source" => $entry["source"],
        "weight_g" => round($weight, 1),
        "calories" => (int)round(max(0.0, (float)$entry["cal_100"]) * $scale),
        "protein_g" => round(max(0.0, (float)$entry["p_100"]) * $scale, 1),
        "carbs_g" => round(max(0.0, (float)$entry["c_100"]) * $scale, 1),
        "fats_g" => round(max(0.0, (float)$entry["f_100"]) * $scale, 1),
        "ai_feedback" => $entry["feedback"] . " [" . $entry["source"] . "]"
    ];
}

function parseAndScaleItemIfctUsda(string $rawToken): array {
    $parsed = extractQuantityUnitFoodIfctUsda($rawToken);
    $normFood = $parsed["food_norm"];
    $catalog = getIfctUsdaCatalogPhp();

    $bestScore = 0;
    $bestEntry = null;
    foreach ($catalog as $entry) {
        $sc = scoreCatalogMatchPhp($normFood, $entry["name"], $entry["aliases"], $entry["source"], false);
        if ($sc > $bestScore) {
            $bestScore = $sc;
            $bestEntry = $entry;
        }
    }

    if ($bestEntry !== null && $bestScore >= 220) {
        return scaleCatalogEntryPhp($bestEntry, $parsed);
    }

    // Unmatched item fallback details
    $unit = $parsed["unit"];
    $qty = $parsed["qty"];
    $parsedGrams = null;
    if (in_array($unit, ['g', 'gm', 'gms', 'gram', 'grams'], true)) {
        $parsedGrams = $qty;
    } elseif (in_array($unit, ['kg', 'kilo', 'kilos', 'kilogram', 'kilograms'], true)) {
        $parsedGrams = $qty * 1000.0;
    }

    return [
        "matched" => false,
        "name" => trim($rawToken),
        "source" => "USDA",
        "qty" => $qty,
        "unit" => $unit,
        "food" => $parsed["food_raw"],
        "parsedGrams" => $parsedGrams,
        "calories" => 0,
        "protein_g" => 0.0,
        "carbs_g" => 0.0,
        "fats_g" => 0.0,
        "ai_feedback" => ""
    ];
}

function processMultiItemNutritionIfctUsda(string $foodDescription): array {
    $tokens = splitFoodItemsIfctUsda($foodDescription);
    $totalCalories = 0;
    $totalProtein = 0.0;
    $totalCarbs = 0.0;
    $totalFats = 0.0;
    $feedbacks = [];
    $sources = [];
    $allMatched = true;
    $unmatchedTokens = [];

    foreach ($tokens as $token) {
        $item = parseAndScaleItemIfctUsda($token);
        if (!empty($item["matched"])) {
            $totalCalories += (int)$item["calories"];
            $totalProtein += (float)$item["protein_g"];
            $totalCarbs += (float)$item["carbs_g"];
            $totalFats += (float)$item["fats_g"];
            $sources[$item["source"]] = true;
            if (!empty($item["ai_feedback"])) {
                $feedbacks[] = $item["ai_feedback"];
            }
        } else {
            $allMatched = false;
            $unmatchedTokens[] = $token;
            if (!empty($item["parsedGrams"]) && $item["parsedGrams"] > 0) {
                $scale = $item["parsedGrams"] / 100.0;
                $totalCalories += (int)round(120.0 * $scale);
                $totalProtein += round(5.0 * $scale, 1);
                $totalCarbs += round(18.0 * $scale, 1);
                $totalFats += round(3.0 * $scale, 1);
                $sources["USDA"] = true;
            }
        }
    }

    $sourceLabel = (isset($sources["IFCT"]) && isset($sources["USDA"]))
        ? "IFCT + USDA"
        : (isset($sources["IFCT"]) ? "IFCT" : "USDA");

    $feedback = "";
    if (!empty($feedbacks)) {
        $feedback = end($feedbacks);
        if (count($tokens) > 1) {
            $feedback = "Meal logged [{$sourceLabel}]: " . (int)$totalCalories . " kcal, " . round($totalProtein, 1) . "g protein, " . round($totalCarbs, 1) . "g carbs, " . round($totalFats, 1) . "g fats.";
        }
    }

    return [
        "all_matched" => $allMatched,
        "source" => $sourceLabel,
        "tokens" => $tokens,
        "unmatched_tokens" => $unmatchedTokens,
        "calories" => (int)round($totalCalories),
        "protein_g" => round($totalProtein, 1),
        "carbs_g" => round($totalCarbs, 1),
        "fats_g" => round($totalFats, 1),
        "ai_feedback" => $feedback
    ];
}
