<?php

date_default_timezone_set("Asia/Kolkata");

require_once __DIR__ . "/session_bootstrap.php";
sendVitalSyncCorsHeaders("GET, POST, PUT, DELETE, OPTIONS");
initPersistentVitalSyncSession(604800);

if (!headers_sent()) {
    header("Content-Type: application/json; charset=utf-8");
}

if (($_SERVER["REQUEST_METHOD"] ?? "") === "OPTIONS") {
    http_response_code(200);
    exit;
}

require_once __DIR__ . "/db.php";

function respondJson($statusCode, $data) {
    http_response_code($statusCode);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function getInputData() {
    static $cachedData = null;
    if ($cachedData !== null) {
        return $cachedData;
    }
    $raw = file_get_contents("php://input");
    if ($raw !== false && $raw !== null) {
        // Strip UTF-8 BOM if present
        $raw = preg_replace('/^\xEF\xBB\xBF/', '', $raw);
        $raw = trim($raw);
    }
    $data = !empty($raw) ? json_decode($raw, true) : null;
    if (!is_array($data)) {
        $data = $_POST;
    }
    $cachedData = is_array($data) ? $data : [];
    return $cachedData;
}

/**
 * Resolves user_id from Authorization header, request body, or query param.
 * Ensures the resolved user actually exists in the database.
 */
function resolveUserIdOrDie($conn, $allowGuestFallback = false) {
    $userId = 0;
    $email = "";

    // 1. Check Authorization Bearer header
    $authHeader = "";
    if (!empty($_SERVER["HTTP_AUTHORIZATION"])) {
        $authHeader = $_SERVER["HTTP_AUTHORIZATION"];
    } elseif (!empty($_SERVER["REDIRECT_HTTP_AUTHORIZATION"])) {
        $authHeader = $_SERVER["REDIRECT_HTTP_AUTHORIZATION"];
    } elseif (function_exists("getallheaders")) {
        $headers = getallheaders();
        $authHeader = $headers["Authorization"] ?? $headers["authorization"] ?? "";
    }
    if (preg_match('/Bearer\s+(\S+)/i', $authHeader, $matches)) {
        $token = trim($matches[1]);
        if (is_numeric($token)) {
            $userId = (int)$token;
        } elseif (filter_var($token, FILTER_VALIDATE_EMAIL)) {
            $email = strtolower($token);
        }
    }

    // 2. Check query params
    if ($userId <= 0 && $email === "") {
        if (isset($_GET["user_id"]) && is_numeric($_GET["user_id"])) {
            $userId = (int)$_GET["user_id"];
        } elseif (isset($_GET["email"]) && filter_var($_GET["email"], FILTER_VALIDATE_EMAIL)) {
            $email = strtolower(trim($_GET["email"]));
        }
    }

    // 3. Check JSON / POST body
    if ($userId <= 0 && $email === "") {
        $data = getInputData();
        if (isset($data["user_id"]) && is_numeric($data["user_id"])) {
            $userId = (int)$data["user_id"];
        } elseif (isset($data["email"]) && filter_var($data["email"], FILTER_VALIDATE_EMAIL)) {
            $email = strtolower(trim($data["email"]));
        }
    }

    // 4. Fallback to persistent PHP session if present
    if ($userId <= 0 && $email === "" && session_status() === PHP_SESSION_ACTIVE) {
        if (!empty($_SESSION["user_id"]) && is_numeric($_SESSION["user_id"])) {
            $userId = (int)$_SESSION["user_id"];
        } elseif (!empty($_SESSION["email"]) && filter_var($_SESSION["email"], FILTER_VALIDATE_EMAIL)) {
            $email = strtolower(trim((string)$_SESSION["email"]));
        }
    }

    // Verify user exists in database
    if ($userId > 0) {
        $stmt = $conn->prepare("SELECT id FROM users WHERE id = ? LIMIT 1");
        $stmt->bind_param("i", $userId);
        $stmt->execute();
        $row = $stmt->get_result()->fetch_assoc();
        $stmt->close();
        if ($row) {
            if (session_status() === PHP_SESSION_ACTIVE && empty($_SESSION["user_id"])) {
                $_SESSION["user_id"] = (int)$row["id"];
            }
            return (int)$row["id"];
        }
    }

    if ($email !== "") {
        $stmt = $conn->prepare("SELECT id FROM users WHERE email = ? LIMIT 1");
        $stmt->bind_param("s", $email);
        $stmt->execute();
        $row = $stmt->get_result()->fetch_assoc();
        $stmt->close();
        if ($row) {
            if (session_status() === PHP_SESSION_ACTIVE) {
                $_SESSION["user_id"] = (int)$row["id"];
                $_SESSION["email"] = $email;
            }
            return (int)$row["id"];
        }
    }

    respondJson(401, [
        "success" => false,
        "message" => "Unauthorized: Please provide a valid user_id, email, or active session"
    ]);
}

function resolveOptionalUserId($conn): int {
    $userId = 0;
    $email = "";
    if (isset($_GET["user_id"]) && is_numeric($_GET["user_id"])) {
        $userId = (int)$_GET["user_id"];
    } elseif (isset($_GET["email"]) && filter_var($_GET["email"], FILTER_VALIDATE_EMAIL)) {
        $email = strtolower(trim($_GET["email"]));
    } elseif (session_status() === PHP_SESSION_ACTIVE) {
        if (!empty($_SESSION["user_id"]) && is_numeric($_SESSION["user_id"])) {
            $userId = (int)$_SESSION["user_id"];
        } elseif (!empty($_SESSION["email"]) && filter_var($_SESSION["email"], FILTER_VALIDATE_EMAIL)) {
            $email = strtolower(trim((string)$_SESSION["email"]));
        }
    }
    if ($userId > 0) {
        $stmt = $conn->prepare("SELECT id FROM users WHERE id = ? LIMIT 1");
        if ($stmt) {
            $stmt->bind_param("i", $userId);
            $stmt->execute();
            $row = $stmt->get_result()->fetch_assoc();
            $stmt->close();
            if ($row) return (int)$row["id"];
        }
    }
    if ($email !== "") {
        $stmt = $conn->prepare("SELECT id FROM users WHERE email = ? LIMIT 1");
        if ($stmt) {
            $stmt->bind_param("s", $email);
            $stmt->execute();
            $row = $stmt->get_result()->fetch_assoc();
            $stmt->close();
            if ($row) return (int)$row["id"];
        }
    }
    return 0;
}

if (!function_exists("evaluateBloodPressure")) {
    /**
     * Evaluates systolic/diastolic blood pressure strictly following AHA/ACC cascading priority rules,
     * checking Hypotension (< 90 / < 60) first before hypertension and optimal bounds.
     */
    function evaluateBloodPressure($systolic, $diastolic) {
        if ($systolic === null || $diastolic === null || (int)$systolic <= 0 || (int)$diastolic <= 0) {
            return [
                "status_title" => "No Data",
                "urgency" => "NORMAL",
                "tier" => "Optimal",
                "badge_color" => "#9E9E9E"
            ];
        }

        $systolic = (int)$systolic;
        $diastolic = (int)$diastolic;

        // 1. Hypotension / Low Blood Pressure (Check first to avoid falling into normal)
        if ($systolic < 90 || $diastolic < 60) {
            return [
                "status_title" => "Low Blood Pressure (Hypotension)",
                "urgency" => ($systolic < 80 || $diastolic < 50) ? "MEDICAL_ATTENTION" : "NEEDS_IMPROVEMENT",
                "tier" => "Alert",
                "badge_color" => "#E53935"
            ];
        }

        // 2. Hypertensive Crisis (Emergency)
        if ($systolic >= 180 || $diastolic >= 120) {
            return [
                "status_title" => "Hypertensive Crisis",
                "urgency" => "MEDICAL_ATTENTION",
                "tier" => "Alert",
                "badge_color" => "#D32F2F"
            ];
        }

        // 3. Stage 2 Hypertension (Sys >= 140 OR Dia >= 90)
        if ($systolic >= 140 || $diastolic >= 90) {
            return [
                "status_title" => "Stage 2 Hypertension",
                "urgency" => "NEEDS_IMPROVEMENT",
                "tier" => "Needs Attention",
                "badge_color" => "#F57C00"
            ];
        }

        // 4. Stage 1 Hypertension (Sys 130-139 OR Dia 80-89)
        if (($systolic >= 130 && $systolic <= 139) || ($diastolic >= 80 && $diastolic <= 89)) {
            return [
                "status_title" => "Stage 1 Hypertension",
                "urgency" => "NEEDS_IMPROVEMENT",
                "tier" => "Needs Attention",
                "badge_color" => "#FFA000"
            ];
        }

        // 5. Elevated Blood Pressure (Sys 120-129 AND Dia < 80)
        if ($systolic >= 120 && $systolic <= 129 && $diastolic < 80) {
            return [
                "status_title" => "Elevated Blood Pressure",
                "urgency" => "NORMAL",
                "tier" => "Needs Attention",
                "badge_color" => "#FFB300"
            ];
        }

        // 6. Optimal / Normal Blood Pressure (Sys 90-119 AND Dia 60-79)
        if ($systolic >= 90 && $systolic <= 119 && $diastolic >= 60 && $diastolic <= 79) {
            return [
                "status_title" => "Optimal Blood Pressure",
                "urgency" => "NORMAL",
                "tier" => "Optimal",
                "badge_color" => "#43A047"
            ];
        }

        return [
            "status_title" => "Normal Blood Pressure",
            "urgency" => "NORMAL",
            "tier" => "Optimal",
            "badge_color" => "#43A047"
        ];
    }
}

if (!function_exists('resolveDailyStepGoal')) {
    /**
     * Single source of truth for daily step goal across vitals summary, activity, and AI insights.
     */
    function resolveDailyStepGoal(mysqli $conn, int $userId): int {
        $agGoal = 0;
        $agUpdated = null;
        $agStmt = $conn->prepare("SELECT daily_step_goal, updated_at FROM activity_goals WHERE user_id = ? LIMIT 1");
        if ($agStmt) {
            $agStmt->bind_param("i", $userId);
            $agStmt->execute();
            $agRow = $agStmt->get_result()->fetch_assoc();
            $agStmt->close();
            if ($agRow && (int)($agRow["daily_step_goal"] ?? 0) > 0) {
                $agGoal = (int)$agRow["daily_step_goal"];
                $agUpdated = $agRow["updated_at"] ?? null;
            }
        }

        $hgGoal = 0;
        $hgUpdated = null;
        $hgStmt = $conn->prepare("SELECT target_steps, updated_at FROM user_health_goals WHERE user_id = ? LIMIT 1");
        if ($hgStmt) {
            $hgStmt->bind_param("i", $userId);
            $hgStmt->execute();
            $hgRow = $hgStmt->get_result()->fetch_assoc();
            $hgStmt->close();
            if ($hgRow && (int)($hgRow["target_steps"] ?? 0) > 0) {
                $hgGoal = (int)$hgRow["target_steps"];
                $hgUpdated = $hgRow["updated_at"] ?? null;
            }
        }

        if ($agGoal > 0 && $hgGoal > 0) {
            return (!empty($hgUpdated) && !empty($agUpdated) && strtotime($hgUpdated) > strtotime($agUpdated))
                ? $hgGoal : $agGoal;
        }
        if ($agGoal > 0) return $agGoal;
        if ($hgGoal > 0) return $hgGoal;
        return 8000;
    }
}

if (!function_exists('resolveDailyStepsSnapshot')) {
    /**
     * Single source of truth for today's step count, distance, calories, active minutes, and goal progress.
     * Mirrors Android's maxOf(...) aggregation across workout_sessions, activity_sessions, steps_logs, and vitals_readings.
     */
    function resolveDailyStepsSnapshot(mysqli $conn, int $userId, ?string $date = null): array {
        $targetDate = ($date !== null && preg_match('/^\d{4}-\d{2}-\d{2}$/', $date)) ? $date : date("Y-m-d");
        $stepGoal = resolveDailyStepGoal($conn, $userId);

        $wsSteps = 0; $wsCal = 0; $wsKm = 0.0; $wsSec = 0; $wsCnt = 0;
        $wsStmt = $conn->prepare(
            "SELECT COALESCE(SUM(steps), 0) AS total_steps,
                    COALESCE(SUM(calories), 0) AS total_cal,
                    COALESCE(SUM(CASE WHEN distance_km > 0 THEN distance_km ELSE distance_meters/1000.0 END), 0.0) AS total_km,
                    COALESCE(SUM(duration_seconds), 0) AS total_sec,
                    COUNT(id) AS cnt
             FROM workout_sessions
             WHERE user_id = ? AND DATE(COALESCE(NULLIF(start_time, ''), date_string, created_at)) = ?"
        );
        if ($wsStmt) {
            $wsStmt->bind_param("is", $userId, $targetDate);
            $wsStmt->execute();
            $wsRow = $wsStmt->get_result()->fetch_assoc();
            $wsStmt->close();
            if ($wsRow) {
                $wsSteps = max(0, (int)($wsRow["total_steps"] ?? 0));
                $wsCal = max(0, (int)($wsRow["total_cal"] ?? 0));
                $wsKm = max(0.0, (float)($wsRow["total_km"] ?? 0.0));
                $wsSec = max(0, (int)($wsRow["total_sec"] ?? 0));
                $wsCnt = max(0, (int)($wsRow["cnt"] ?? 0));
            }
        }

        $asSteps = 0; $asCal = 0; $asKm = 0.0; $asSec = 0; $asCnt = 0;
        $asStmt = $conn->prepare(
            "SELECT COALESCE(SUM(steps), 0) AS total_steps,
                    COALESCE(SUM(calories_burned), 0) AS total_cal,
                    COALESCE(SUM(distance_km), 0.0) AS total_km,
                    COALESCE(SUM(duration_seconds), 0) AS total_sec,
                    COUNT(id) AS cnt
             FROM activity_sessions
             WHERE user_id = ? AND DATE(start_time) = ?"
        );
        if ($asStmt) {
            $asStmt->bind_param("is", $userId, $targetDate);
            $asStmt->execute();
            $asRow = $asStmt->get_result()->fetch_assoc();
            $asStmt->close();
            if ($asRow) {
                $asSteps = max(0, (int)($asRow["total_steps"] ?? 0));
                $asCal = max(0, (int)($asRow["total_cal"] ?? 0));
                $asKm = max(0.0, (float)($asRow["total_km"] ?? 0.0));
                $asSec = max(0, (int)($asRow["total_sec"] ?? 0));
                $asCnt = max(0, (int)($asRow["cnt"] ?? 0));
            }
        }

        $slSteps = 0; $slCal = 0; $slKm = 0.0; $slMins = 0;
        $slStmt = $conn->prepare(
            "SELECT COALESCE(MAX(step_count), 0) AS step_count,
                    COALESCE(MAX(distance_km), 0.0) AS distance_km,
                    COALESCE(MAX(calories_kcal), 0) AS calories_kcal,
                    COALESCE(MAX(active_minutes), 0) AS active_minutes
             FROM steps_logs
             WHERE user_id = ? AND logged_date = ?"
        );
        if ($slStmt) {
            $slStmt->bind_param("is", $userId, $targetDate);
            $slStmt->execute();
            $slRow = $slStmt->get_result()->fetch_assoc();
            $slStmt->close();
            if ($slRow) {
                $slSteps = max(0, (int)($slRow["step_count"] ?? 0));
                $slKm = max(0.0, (float)($slRow["distance_km"] ?? 0.0));
                $slCal = max(0, (int)($slRow["calories_kcal"] ?? 0));
                $slMins = max(0, (int)($slRow["active_minutes"] ?? 0));
            }
        }

        $vrSteps = 0;
        $vrStmt = $conn->prepare(
            "SELECT COALESCE(MAX(value_numeric), 0) AS max_steps
             FROM vitals_readings
             WHERE user_id = ? AND reading_type = 'steps' AND DATE(recorded_at) = ?"
        );
        if ($vrStmt) {
            $vrStmt->bind_param("is", $userId, $targetDate);
            $vrStmt->execute();
            $vrRow = $vrStmt->get_result()->fetch_assoc();
            $vrStmt->close();
            if ($vrRow) {
                $vrSteps = max(0, (int)round((float)($vrRow["max_steps"] ?? 0)));
            }
        }

        $currentSteps = max($wsSteps, $asSteps, $slSteps, $vrSteps);
        $fallbackDistanceKm = ($currentSteps > 0) ? ($currentSteps * 0.00076) : 0.0;
        $fallbackCalories = ($currentSteps > 0) ? (int)floor($currentSteps * 0.04) : 0;
        $fallbackActiveMinutes = ($currentSteps > 0) ? intdiv($currentSteps, 100) : 0;

        $distanceKm = round(max($wsKm, $asKm, $slKm, $fallbackDistanceKm), 2);
        $caloriesBurned = max($wsCal, $asCal, $slCal, $fallbackCalories);
        $sessionSeconds = max($wsSec, $asSec);
        $activeMinutes = max(intdiv($sessionSeconds, 60), $slMins, $fallbackActiveMinutes);
        $sessionsCount = max($wsCnt, $asCnt);
        $progressPercent = ($stepGoal > 0) ? min(100, (int)floor(($currentSteps / (float)$stepGoal) * 100)) : 0;

        return [
            "steps" => $currentSteps,
            "goal" => $stepGoal,
            "distance_km" => $distanceKm,
            "calories_kcal" => $caloriesBurned,
            "active_minutes" => $activeMinutes,
            "sessions_count" => $sessionsCount,
            "progress_percent" => $progressPercent,
            "date" => $targetDate
        ];
    }
}

