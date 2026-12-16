<?php

require_once __DIR__ . "/../config/auth_middleware.php";
require_once __DIR__ . "/ifct_usda_engine.php";

$method = $_SERVER["REQUEST_METHOD"];
$userId = ($method === "GET") ? resolveOptionalUserId($conn) : resolveUserIdOrDie($conn, false);

if ($method === "GET") {
    $q = trim($_GET["q"] ?? $_GET["search"] ?? "");
    $category = strtoupper(trim($_GET["category"] ?? ""));
    $parsedQuery = extractQuantityUnitFoodIfctUsda($q);
    $normQuery = $parsedQuery["food_norm"];

    $sql = "SELECT id, code, name, category, serving_size_amount, serving_unit, calories, protein_grams, carbs_grams, fat_grams, is_custom 
            FROM food_items 
            WHERE (user_id IS NULL OR user_id = ?)";
    $types = "i";
    $params = [$userId];

    if ($category !== "" && in_array($category, ["VEG", "NON_VEG", "EGG", "VEGAN"])) {
        $sql .= " AND category = ?";
        $types .= "s";
        $params[] = $category;
    }

    $sql .= " ORDER BY is_custom ASC, id ASC";

    $stmt = $conn->prepare($sql);
    $stmt->bind_param($types, ...$params);
    $stmt->execute();
    $result = $stmt->get_result();

    $catalogByNormName = [];
    foreach (getIfctUsdaCatalogPhp() as $entry) {
        $catalogByNormName[normalizeNutritionTextPhp($entry["name"])] = $entry;
    }

    $mergedByNorm = [];
    while ($r = $result->fetch_assoc()) {
        $name = (string)$r["name"];
        $normName = normalizeNutritionTextPhp($name);
        $isCustom = (bool)$r["is_custom"];
        $matchedCat = $catalogByNormName[$normName] ?? null;
        $source = $isCustom ? "CUSTOM" : ($matchedCat["source"] ?? "IFCT");
        $aliases = $matchedCat["aliases"] ?? [];

        $mergedByNorm[$normName] = [
            "id" => (string)($r["code"] ?: $r["id"]),
            "db_id" => (int)$r["id"],
            "name" => $name,
            "category" => $r["category"],
            "servingSizeAmount" => max(1.0, (float)$r["serving_size_amount"]),
            "serving_size_amount" => max(1.0, (float)$r["serving_size_amount"]),
            "servingUnit" => $r["serving_unit"],
            "serving_unit" => $r["serving_unit"],
            "calories" => max(0, (int)$r["calories"]),
            "proteinGrams" => max(0.0, (float)$r["protein_grams"]),
            "protein_grams" => max(0.0, (float)$r["protein_grams"]),
            "carbsGrams" => max(0.0, (float)$r["carbs_grams"]),
            "carbs_grams" => max(0.0, (float)$r["carbs_grams"]),
            "fatGrams" => max(0.0, (float)$r["fat_grams"]),
            "fat_grams" => max(0.0, (float)$r["fat_grams"]),
            "isCustom" => $isCustom,
            "source" => $source,
            "_aliases" => $aliases
        ];
    }
    $stmt->close();
    $conn->close();

    // Merge built-in IFCT + USDA items not yet stored in food_items
    foreach (getIfctUsdaCatalogPhp() as $entry) {
        if ($category !== "" && in_array($category, ["VEG", "NON_VEG", "EGG", "VEGAN"]) && $entry["category"] !== $category) {
            continue;
        }
        $normName = normalizeNutritionTextPhp($entry["name"]);
        if (!isset($mergedByNorm[$normName])) {
            $scale = max(1.0, (float)$entry["default_g"]) / 100.0;
            $mergedByNorm[$normName] = [
                "id" => $entry["id"],
                "db_id" => 0,
                "name" => $entry["name"],
                "category" => $entry["category"],
                "servingSizeAmount" => (float)$entry["default_g"],
                "serving_size_amount" => (float)$entry["default_g"],
                "servingUnit" => $entry["serving_label"],
                "serving_unit" => $entry["serving_label"],
                "calories" => (int)round((float)$entry["cal_100"] * $scale),
                "proteinGrams" => round((float)$entry["p_100"] * $scale, 1),
                "protein_grams" => round((float)$entry["p_100"] * $scale, 1),
                "carbsGrams" => round((float)$entry["c_100"] * $scale, 1),
                "carbs_grams" => round((float)$entry["c_100"] * $scale, 1),
                "fatGrams" => round((float)$entry["f_100"] * $scale, 1),
                "fat_grams" => round((float)$entry["f_100"] * $scale, 1),
                "isCustom" => false,
                "source" => $entry["source"],
                "_aliases" => $entry["aliases"]
            ];
        }
    }

    $ranked = [];
    foreach ($mergedByNorm as $item) {
        $score = ($normQuery === "")
            ? ($item["isCustom"] ? 100 : ($item["source"] === "IFCT" ? 80 : 60))
            : scoreCatalogMatchPhp($normQuery, $item["name"], $item["_aliases"], $item["source"], (bool)$item["isCustom"]);
        if ($normQuery !== "" && $score <= 0) {
            continue;
        }
        $item["_score"] = $score;
        unset($item["_aliases"]);
        $ranked[] = $item;
    }

    usort($ranked, function ($a, $b) {
        if ($a["_score"] !== $b["_score"]) {
            return $b["_score"] <=> $a["_score"];
        }
        return strlen($a["name"]) <=> strlen($b["name"]);
    });

    $foods = array_map(function ($item) {
        unset($item["_score"]);
        return $item;
    }, $ranked);

    respondJson(200, [
        "success" => true,
        "count" => count($foods),
        "foods" => $foods
    ]);
}

if ($method === "POST") {
    $data = getInputData();

    $name = trim($data["name"] ?? "");
    $category = strtoupper(trim((string)($data["category"] ?? "VEG")));
    if (!in_array($category, ["VEG", "NON_VEG", "EGG", "VEGAN"])) {
        $category = "VEG";
    }

    $servingAmount = isset($data["servingSizeAmount"]) ? (float)$data["servingSizeAmount"] : (isset($data["serving_size_amount"]) ? (float)$data["serving_size_amount"] : 100.0);
    $servingUnit = trim((string)($data["servingUnit"] ?? $data["serving_unit"] ?? "100g"));
    $calories = isset($data["calories"]) ? (int)$data["calories"] : 0;
    $protein = isset($data["proteinGrams"]) ? (float)$data["proteinGrams"] : (isset($data["protein_grams"]) ? (float)$data["protein_grams"] : 0.0);
    $carbs = isset($data["carbsGrams"]) ? (float)$data["carbsGrams"] : (isset($data["carbs_grams"]) ? (float)$data["carbs_grams"] : 0.0);
    $fat = isset($data["fatGrams"]) ? (float)$data["fatGrams"] : (isset($data["fat_grams"]) ? (float)$data["fat_grams"] : 0.0);

    if ($name === "" || $calories <= 0) {
        respondJson(400, [
            "success" => false,
            "message" => "Food name and valid calorie count are required"
        ]);
    }

    $code = "cf_" . bin2hex(random_bytes(4));

    $stmt = $conn->prepare(
        "INSERT INTO food_items (user_id, code, name, category, serving_size_amount, serving_unit, calories, protein_grams, carbs_grams, fat_grams, is_custom)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)"
    );
    $stmt->bind_param("isssdsiddd", $userId, $code, $name, $category, $servingAmount, $servingUnit, $calories, $protein, $carbs, $fat);

    if ($stmt->execute()) {
        $newId = $stmt->insert_id;
        $stmt->close();
        $conn->close();

        respondJson(201, [
            "success" => true,
            "message" => "Custom food item added successfully",
            "food" => [
                "id" => $code,
                "db_id" => $newId,
                "name" => $name,
                "category" => $category,
                "servingSizeAmount" => $servingAmount,
                "serving_size_amount" => $servingAmount,
                "servingUnit" => $servingUnit,
                "serving_unit" => $servingUnit,
                "calories" => $calories,
                "proteinGrams" => $protein,
                "protein_grams" => $protein,
                "carbsGrams" => $carbs,
                "carbs_grams" => $carbs,
                "fatGrams" => $fat,
                "fat_grams" => $fat,
                "isCustom" => true
            ]
        ]);
    }

    respondJson(500, [
        "success" => false,
        "message" => "Failed to add food item: " . $stmt->error
    ]);
}

respondJson(405, ["success" => false, "message" => "Method not allowed"]);

