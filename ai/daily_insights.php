<?php

require_once __DIR__ . "/../config/auth_middleware.php";
require_once __DIR__ . "/ai_service.php";

$userId = resolveUserIdOrDie($conn, true);
$method = $_SERVER["REQUEST_METHOD"];
$today = date("Y-m-d");

$forceRefresh = isset($_GET["refresh"]) && ($_GET["refresh"] === "1" || $_GET["refresh"] === "true");

/**
 * Validates that an insight summary string strictly matches live verified biometrics & telemetry.
 * Prevents stale cached rows or LLM hallucinations (e.g., citing unrecorded SpO2 or wrong BPM/steps/ml).
 */
function isDailyInsightSummaryConsistent(
    string $summaryText,
    ?int $hr,
    ?int $spo2Val,
    ?string $bpVal,
    int $steps,
    int $stepGoal,
    int $water,
    int $targetWater,
    int $sleepMins
): bool {
    $lower = strtolower($summaryText);
    if ($lower === "") return false;

    if (stripos($summaryText, "adequate") !== false ||
        stripos($summaryText, "bluetooth") !== false ||
        stripos($summaryText, "smartwatch") !== false ||
        stripos($summaryText, "wearable") !== false) {
        return false;
    }

    // Check Heart Rate consistency
    if ($hr === null) {
        if (preg_match('/\b\d{2,3}\s*bpm\b/i', $summaryText)) return false;
        if (stripos($summaryText, "heart rate") !== false && stripos($summaryText, "log vitals") === false) return false;
    } elseif (preg_match('/(\d{2,3})\s*bpm\b/i', $summaryText, $mHr)) {
        if ((int)$mHr[1] !== $hr) return false;
    }

    // Check SpO2 consistency (ignore guidance prompt "record Heart Rate, SpO2, or Blood Pressure")
    if ($spo2Val === null) {
        if (preg_match('/(?:spo2|oxygen)[^.]{0,35}?\d{2,3}\s*%/i', $summaryText)) return false;
        if (preg_match('/\b(?:spo2\s+is|oxygen\s+saturation\s+is)\b/i', $summaryText)) return false;
    } elseif (preg_match('/(?:spo2|oxygen)[^.]{0,35}?(\d{2,3})\s*%/i', $summaryText, $mSp)) {
        if ((int)$mSp[1] !== $spo2Val) return false;
    }

    // Check Blood Pressure consistency
    if ($bpVal === null) {
        if (preg_match('/\b\d{2,3}\s*\/\s*\d{2,3}\s*mmhg\b/i', $summaryText)) return false;
    } else {
        $bpNumeric = trim(str_ireplace("mmhg", "", $bpVal));
        if (preg_match('/\b(\d{2,3}\s*\/\s*\d{2,3})\s*mmhg\b/i', $summaryText, $mBp)) {
            if (str_replace(" ", "", $mBp[1]) !== str_replace(" ", "", $bpNumeric)) return false;
        }
    }

    // Check Steps consistency if summary states "X of Y daily step" or "X / Y steps"
    if (preg_match('/([\d,]+)\s*(?:of|\/)\s*([\d,]+)\s*(?:daily\s+)?step/i', $summaryText, $mSteps)) {
        $citedSteps = (int)str_replace(",", "", $mSteps[1]);
        $citedGoal = (int)str_replace(",", "", $mSteps[2]);
        if ($citedSteps !== $steps || $citedGoal !== $stepGoal) return false;
    }

    // Check Hydration consistency if summary states "X / Y ml"
    if (preg_match('/([\d,]+)\s*\/\s*([\d,]+)\s*ml\b/i', $summaryText, $mHyd)) {
        $citedWater = (int)str_replace(",", "", $mHyd[1]);
        $citedTarget = (int)str_replace(",", "", $mHyd[2]);
        if ($citedWater !== $water || $citedTarget !== $targetWater) return false;
    }

    // Check Sleep consistency
    if ($sleepMins > 0 && $sleepMins < 420 && stripos($summaryText, "optimal") !== false && stripos($summaryText, "sleep") !== false) {
        if (preg_match('/sleep[^.]{0,40}optimal/i', $summaryText)) return false;
    }
    if ($sleepMins >= 420 && $sleepMins <= 540 && preg_match('/sleep[^.]{0,40}(insufficient|poor)/i', $summaryText)) {
        return false;
    }

    return true;
}

// 1. Always read live verified Patient Context first so cache & insight stay synchronized with active telemetry
$healthCtx = fetchUserHealthContext($conn, $userId);

$rawHr = $healthCtx["hr_current"] ?? null;
$hr = is_numeric($rawHr) && (int)$rawHr > 0 ? (int)$rawHr : null;

$rawSpo2 = $healthCtx["spo2_numeric"] ?? ($healthCtx["spo2"] ?? null);
$spo2Val = null;
if (is_numeric($rawSpo2) && (int)$rawSpo2 > 0) {
    $spo2Val = (int)$rawSpo2;
} elseif (is_string($rawSpo2) && $rawSpo2 !== "NOT_RECORDED" && preg_match('/(\d+)/', $rawSpo2, $mSpo2)) {
    $spo2Val = (int)$mSpo2[1];
}

$rawBp = $healthCtx["blood_pressure"] ?? null;
$bpVal = (is_string($rawBp) && $rawBp !== "NOT_RECORDED" && preg_match('/\d+\/\d+/', $rawBp)) ? trim($rawBp) : null;

$steps = max(0, (int)($healthCtx["steps_current"] ?? 0));
$stepGoal = max(1, (int)($healthCtx["steps_target"] ?? 8000));
$sleep = ($healthCtx["last_sleep_hours"] ?? "NOT_RECORDED") !== "NOT_RECORDED" ? $healthCtx["last_sleep_hours"] : null;
$water = max(0, (int)($healthCtx["water_current_ml"] ?? 0));
$targetWater = max(1, (int)($healthCtx["water_target_ml"] ?? 2500));
$goal = $healthCtx["primary_goal"] ?: "General Wellness";

$sleepMins = 0;
if ($sleep !== null && preg_match('/(\d+)\s*h\s*(?:(\d+)\s*m)?/i', $sleep, $ms)) {
    $sleepMins = ((int)$ms[1] * 60) + (isset($ms[2]) ? (int)$ms[2] : 0);
}

$computedScore = max(0, min(100, (int)round(
    min(35.0, ($steps / (float)$stepGoal) * 35.0) +
    min(35.0, ($water / (float)$targetWater) * 35.0) +
    min(30.0, ($sleepMins / 480.0) * 30.0)
)));

// 2. Check cached insight ONLY when score, timestamps, and live metric values still match 100%
if ($method === "GET" && !$forceRefresh) {
    $stmt = $conn->prepare(
        "SELECT id, category, title, summary, actionable_advice, wellness_score, is_read, model_used, created_at 
         FROM ai_daily_insights 
         WHERE user_id = ? AND insight_date = ? 
         ORDER BY id DESC LIMIT 1"
    );
    if ($stmt) {
        $stmt->bind_param("is", $userId, $today);
        $stmt->execute();
        $cached = $stmt->get_result()->fetch_assoc();
        $stmt->close();

        if ($cached && (int)$cached["wellness_score"] === $computedScore) {
            $cacheConsistent = isDailyInsightSummaryConsistent(
                (string)$cached["summary"],
                $hr,
                $spo2Val,
                $bpVal,
                $steps,
                $stepGoal,
                $water,
                $targetWater,
                $sleepMins
            );

            // Check if any vital, hydration, step, sleep, or goal row changed after this cached row was saved
            $cacheFresh = $cacheConsistent;
            if ($cacheFresh && !empty($cached["created_at"])) {
                $cacheTs = (string)$cached["created_at"];
                $latStmt = $conn->prepare(
                    "SELECT GREATEST(
                        COALESCE((SELECT MAX(logged_at) FROM vitals_logs WHERE user_id = ? AND DATE(logged_at) = ?), '1970-01-01'),
                        COALESCE((SELECT MAX(recorded_at) FROM vitals_readings WHERE user_id = ? AND DATE(recorded_at) = ?), '1970-01-01'),
                        COALESCE((SELECT MAX(created_at) FROM hydration_logs WHERE user_id = ? AND (log_date = ? OR logged_date = ? OR date_string = ? OR DATE(created_at) = ?)), '1970-01-01'),
                        COALESCE((SELECT MAX(updated_at) FROM activity_goals WHERE user_id = ?), '1970-01-01'),
                        COALESCE((SELECT MAX(updated_at) FROM hydration_goals WHERE user_id = ?), '1970-01-01'),
                        COALESCE((SELECT MAX(updated_at) FROM user_health_goals WHERE user_id = ?), '1970-01-01')
                    ) AS latest_change"
                );
                if ($latStmt) {
                    $latStmt->bind_param(
                        "isisissssiii",
                        $userId, $today,
                        $userId, $today,
                        $userId, $today, $today, $today, $today,
                        $userId,
                        $userId,
                        $userId
                    );
                    $latStmt->execute();
                    $latRes = $latStmt->get_result()->fetch_assoc();
                    $latStmt->close();
                    if ($latRes && !empty($latRes["latest_change"]) && strtotime((string)$latRes["latest_change"]) > strtotime($cacheTs)) {
                        $cacheFresh = false;
                    }
                }
            }

            if ($cacheFresh) {
                $conn->close();
                respondJson(200, [
                    "success" => true,
                    "cached" => true,
                    "insight" => [
                        "id" => (int)$cached["id"],
                        "date" => $today,
                        "category" => $cached["category"],
                        "title" => $cached["title"],
                        "summary" => $cached["summary"],
                        "actionableAdvice" => $cached["actionable_advice"],
                        "wellnessScore" => (int)$cached["wellness_score"],
                        "modelUsed" => $cached["model_used"]
                    ]
                ]);
            }
        }
    }
}

// 3. Build deterministic telemetry-grounded summary directly from verified MySQL state
$hasAnyVital = ($hr !== null || $spo2Val !== null || $bpVal !== null);

$telemetryLines = [
    "- Primary Goal: $goal",
    "- Daily Steps: " . number_format($steps) . " / " . number_format($stepGoal) . " steps",
    "- Hydration: " . number_format($water) . " / " . number_format($targetWater) . " ml",
    "- Sleep: " . ($sleep !== null ? $sleep : "Not logged yet")
];
if ($hr !== null) $telemetryLines[] = "- Heart Rate: $hr BPM";
if ($spo2Val !== null) $telemetryLines[] = "- SpO2: $spo2Val%";
if ($bpVal !== null) $telemetryLines[] = "- Blood Pressure: $bpVal";
if (!$hasAnyVital) {
    $telemetryLines[] = "- Manual Vitals: No readings logged today (strictly omit HR, SpO2, BP values; gently suggest tapping '+ Log Vital').";
}
$telemetryBlock = implode("\n", $telemetryLines);

$insightPrompt = <<<EOT
You are VitalSync's Jr. Doctor AI. Generate a concise 2-3 sentence daily wellness insight for a user with ONLY these verified metrics:
$telemetryBlock

Rules:
- NEVER invent or estimate unmeasured biometric values (if HR, SpO2, or BP is absent above, strictly omit them).
- Use the EXACT numbers above for steps, hydration ml, HR BPM, SpO2 %, and BP.
- Classify sleep strictly as <6.0h Poor, 6.0-7.0h Fair, 7.0-8.5h Optimal, >8.5h Deep / Restorative. Never use "Adequate".
- Respond in strict JSON with keys:
{
  "title": "Short catchy title (under 6 words)",
  "summary": "2-3 concise sentences citing today's real stats",
  "actionable_advice": "1 specific recommendation for the next 6 hours",
  "wellness_score": $computedScore
}
EOT;

$messages = [
    ["role" => "user", "content" => $insightPrompt]
];

$aiRes = callAiChat($messages, "You are a clinical AI that outputs ONLY strict valid JSON with no markdown wrapping.");

// Build objective deterministic summary strictly matching active dashboard telemetry
$summaryClauses = [];
if ($hr !== null) {
    if ($hr < 60) $summaryClauses[] = "Resting heart rate is low/athletic at {$hr} BPM.";
    elseif ($hr <= 100) $summaryClauses[] = "Resting heart rate of {$hr} BPM is in the normal recovery range.";
    else $summaryClauses[] = "Heart rate is elevated at {$hr} BPM, suggesting strain or fatigue.";
}
if ($spo2Val !== null) {
    $summaryClauses[] = ($spo2Val >= 95) ? "SpO2 is normal at {$spo2Val}%." : "SpO2 is sub-optimal at {$spo2Val}%.";
}
if ($bpVal !== null) {
    $summaryClauses[] = "Blood pressure is recorded at {$bpVal}.";
}

$stepsPctRaw = ($steps / (float)$stepGoal) * 100.0;
$stepsFmt = number_format($steps);
$stepGoalFmt = number_format($stepGoal);
if ($stepsPctRaw < 50.0) {
    $summaryClauses[] = "You have completed {$stepsFmt} of your {$stepGoalFmt} daily step goal. A 20-minute brisk walk will help you close the gap.";
} elseif ($stepsPctRaw < 100.0) {
    $remStepsFmt = number_format(max(0, $stepGoal - $steps));
    $summaryClauses[] = "Good progress! You have {$stepsFmt} / {$stepGoalFmt} steps ({$remStepsFmt} steps remaining to hit your target).";
} else {
    $excessStepsFmt = number_format(max(0, $steps - $stepGoal));
    $summaryClauses[] = "Target unlocked! You reached {$stepsFmt} / {$stepGoalFmt} steps today (+{$excessStepsFmt} above target).";
}

if ($sleepMins > 0) {
    $sleepHrs = $sleepMins / 60.0;
    if ($sleepHrs < 6.0) $summaryClauses[] = "Sleep quality is Poor at {$sleep}.";
    elseif ($sleepHrs < 7.0) $summaryClauses[] = "Sleep quality is Fair at {$sleep}.";
    elseif ($sleepHrs <= 8.5) $summaryClauses[] = "Sleep quality is Optimal at {$sleep}.";
    else $summaryClauses[] = "Sleep quality is Deep / Restorative at {$sleep}.";
}

$hydPctRaw = ($water / (float)$targetWater) * 100.0;
$remWater = max(0, $targetWater - $water);
$waterFmt = number_format($water);
$targetWaterFmt = number_format($targetWater);
$remWaterFmt = number_format($remWater);
if ($hydPctRaw < 40.0) {
    $summaryClauses[] = "Water intake is critically low ({$waterFmt} / {$targetWaterFmt} ml).";
} elseif ($hydPctRaw < 75.0) {
    $summaryClauses[] = "Hydration is at {$waterFmt} / {$targetWaterFmt} ml ({$remWaterFmt} ml remaining to reach your daily goal).";
} elseif ($hydPctRaw < 100.0) {
    $summaryClauses[] = "You're close to your hydration target ({$waterFmt} / {$targetWaterFmt} ml) with {$remWaterFmt} ml remaining.";
} else {
    $summaryClauses[] = "Daily hydration goal achieved ({$waterFmt} / {$targetWaterFmt} ml)!";
}

if ($hr === null && $spo2Val === null && $bpVal === null) {
    $summaryClauses[] = "Click '+ Log Vital' to record today's Heart Rate, SpO2, or Blood Pressure.";
} elseif ($spo2Val === null || $bpVal === null || $hr === null) {
    $missing = [];
    if ($hr === null) $missing[] = "Heart Rate";
    if ($spo2Val === null) $missing[] = "SpO2";
    if ($bpVal === null) $missing[] = "Blood Pressure";
    $summaryClauses[] = implode(" & ", $missing) . " not logged yet today.";
}

$title = ($computedScore >= 80) ? "Strong Daily Momentum" : (!$hasAnyVital ? "Activity & Hydration Summary" : "Vitals & Recovery Overview");
$summary = implode(" ", $summaryClauses);
$advice = !$hasAnyVital
    ? "Click '+ Log Vital' on Home to record Heart Rate, SpO2, or Blood Pressure for complete insights."
    : (($hydPctRaw < 40.0) ? "Drink 1–2 glasses immediately to restore fluid balance." : (($hydPctRaw < 75.0) ? "Keep a water bottle nearby to sip consistently." : "Keep steady movement and hydration going through the evening."));
$wellnessScore = $computedScore;
$modelUsed = "vitalsync:clinical-engine";

if ($aiRes !== null && !empty($aiRes["text"])) {
    $raw = trim($aiRes["text"]);
    $raw = preg_replace('/^```(?:json)?/i', '', $raw);
    $raw = preg_replace('/```$/', '', $raw);
    $raw = trim($raw);

    $fallbackSummaryCopy = $summary;
    $parsed = json_decode($raw, true);
    if (is_array($parsed) && !empty($parsed["title"])) {
        $candidateTitle = trim((string)$parsed["title"]);
        $candidateSummary = !empty($parsed["summary"]) ? trim((string)$parsed["summary"]) : $fallbackSummaryCopy;
        if (isDailyInsightSummaryConsistent($candidateSummary, $hr, $spo2Val, $bpVal, $steps, $stepGoal, $water, $targetWater, $sleepMins)) {
            $title = $candidateTitle;
            $summary = $candidateSummary;
            if (!empty($parsed["actionable_advice"])) $advice = trim((string)$parsed["actionable_advice"]);
            $modelUsed = $aiRes["model"] ?? $modelUsed;
        }
    }
}

// 4. Cache into ai_daily_insights (Upsert with verified live snapshot)
$category = "DAILY_OVERVIEW";
$insStmt = $conn->prepare(
    "INSERT INTO ai_daily_insights 
        (user_id, insight_date, category, title, summary, actionable_advice, wellness_score, model_used)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE 
        title = VALUES(title),
        summary = VALUES(summary),
        actionable_advice = VALUES(actionable_advice),
        wellness_score = VALUES(wellness_score),
        model_used = VALUES(model_used),
        created_at = CURRENT_TIMESTAMP"
);
if ($insStmt) {
    $insStmt->bind_param("isssssis", $userId, $today, $category, $title, $summary, $advice, $wellnessScore, $modelUsed);
    $insStmt->execute();
    $insightId = $insStmt->insert_id ?: 1;
    $insStmt->close();
} else {
    $insightId = 1;
}
$conn->close();

respondJson(200, [
    "success" => true,
    "cached" => false,
    "insight" => [
        "id" => (int)$insightId,
        "date" => $today,
        "category" => $category,
        "title" => $title,
        "summary" => $summary,
        "actionableAdvice" => $advice,
        "wellnessScore" => $wellnessScore,
        "modelUsed" => $modelUsed
    ]
]);
