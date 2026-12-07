<?php

header("Cache-Control: no-store, no-cache, must-revalidate, max-age=0");
require_once __DIR__ . "/../config/auth_middleware.php";

$userId = resolveUserIdOrDie($conn, true);
$today = (!empty($_GET["date"]) && preg_match('/^\d{4}-\d{2}-\d{2}$/', trim((string)$_GET["date"])))
    ? trim((string)$_GET["date"])
    : date("Y-m-d");

// Get goals safely across activity_goals and user_health_goals
$goalRow = null;
$goalStmt = $conn->prepare("SELECT daily_calorie_goal, daily_active_minutes_goal FROM activity_goals WHERE user_id = ? LIMIT 1");
if ($goalStmt) {
    $goalStmt->bind_param("i", $userId);
    $goalStmt->execute();
    $goalRow = $goalStmt->get_result()->fetch_assoc();
    $goalStmt->close();
}

$calorieGoal = ($goalRow && (int)($goalRow["daily_calorie_goal"] ?? 0) > 0) ? (int)$goalRow["daily_calorie_goal"] : 500;
$activeMinGoal = ($goalRow && (int)($goalRow["daily_active_minutes_goal"] ?? 0) > 0) ? (int)$goalRow["daily_active_minutes_goal"] : 45;

// Single source of truth for today's steps, distance, calories, and active minutes
$stepSnapshot = resolveDailyStepsSnapshot($conn, $userId, $today);
$stepGoal = $stepSnapshot["goal"];
$steps = $stepSnapshot["steps"];
$distance = $stepSnapshot["distance_km"];
$calories = $stepSnapshot["calories_kcal"];
$activeMinutes = $stepSnapshot["active_minutes"];
$sessionCount = $stepSnapshot["sessions_count"];

$conn->close();

respondJson(200, [
    "success" => true,
    "date" => $today,
    "summary" => [
        "steps" => [
            "current" => $steps,
            "goal" => $stepGoal,
            "progress_percent" => $stepSnapshot["progress_percent"]
        ],
        "distance_km" => $distance,
        "calories_burned_kcal" => [
            "current" => $calories,
            "goal" => $calorieGoal,
            "progress_percent" => min(100, (int)(($calories / $calorieGoal) * 100))
        ],
        "active_minutes" => [
            "current" => $activeMinutes,
            "goal" => $activeMinGoal,
            "progress_percent" => min(100, (int)(($activeMinutes / $activeMinGoal) * 100))
        ],
        "sessions_count" => $sessionCount
    ]
]);

