<?php

set_time_limit(300);
ini_set('max_execution_time', 300);
ini_set("display_errors", "0");
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Tunnel-Skip-Anti-Abuse");
header("Access-Control-Allow-Methods: POST, OPTIONS");
header("Content-Type: application/json; charset=utf-8");

date_default_timezone_set("Asia/Kolkata");

// Guarantee JSON output if a fatal error interrupts execution before response emission
register_shutdown_function(function () {
    $err = error_get_last();
    if ($err !== null && in_array($err["type"], [E_ERROR, E_PARSE, E_CORE_ERROR, E_COMPILE_ERROR, E_USER_ERROR], true)) {
        if (!headers_sent()) {
            http_response_code(500);
            header("Content-Type: application/json; charset=utf-8");
        }
        error_log("VitalSync chat_ai fatal error: " . $err["message"]);
        echo json_encode([
            "success" => false,
            "status" => "error",
            "error" => "Backend PHP fatal error: " . $err["message"],
            "message" => "Internal backend error occurred. Please check server logs.",
            "reply" => "VitalSync backend encountered an error while processing your request."
        ], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    }
});

if ($_SERVER["REQUEST_METHOD"] === "OPTIONS") {
    http_response_code(200);
    exit();
}

// Allow POST requests only
if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    http_response_code(405);
    echo json_encode([
        "success" => false,
        "message" => "POST method required."
    ], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit();
}

// Read and decode incoming JSON request body or form POST
$rawInput = file_get_contents("php://input");
if ($rawInput !== false && $rawInput !== null) {
    $rawInput = preg_replace('/^\xEF\xBB\xBF/', '', $rawInput);
    $rawInput = trim($rawInput);
}
$input = !empty($rawInput) ? json_decode($rawInput, true) : null;
if (!is_array($input) || empty($input)) {
    $input = $_POST;
}

// Extract user_id or email from incoming JSON / POST / Authorization header
$userId = intval($input["user_id"] ?? $input["userId"] ?? 0);
$userEmail = strtolower(trim((string)($input["email"] ?? $_GET["email"] ?? $_POST["email"] ?? "")));
if ($userId <= 0 && $userEmail === "") {
    $authHeader = $_SERVER["HTTP_AUTHORIZATION"] ?? $_SERVER["REDIRECT_HTTP_AUTHORIZATION"] ?? "";
    if ($authHeader === "" && function_exists("getallheaders")) {
        $hdrs = getallheaders();
        $authHeader = $hdrs["Authorization"] ?? $hdrs["authorization"] ?? "";
    }
    if (preg_match('/Bearer\s+(\S+)/i', $authHeader, $matches)) {
        $token = trim($matches[1]);
        if (is_numeric($token)) {
            $userId = intval($token);
        } elseif (filter_var($token, FILTER_VALIDATE_EMAIL)) {
            $userEmail = strtolower($token);
        }
    }
}

$userMessage = trim((string)($input["message"] ?? $input["message_text"] ?? $input["prompt"] ?? ""));
$requestedSessionId = intval($input["session_id"] ?? $input["sessionId"] ?? $_GET["session_id"] ?? 0);

if (empty($userMessage)) {
    http_response_code(400);
    echo json_encode([
        "success" => false,
        "message" => "Message is required."
    ], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit();
}

// Connect to MySQL using db_connect.php (also initializes ai_chat_sessions / session_id schema)
try {
    require_once __DIR__ . "/db_connect.php";
    require_once __DIR__ . "/ai/ai_service.php";
} catch (Throwable $e) {
    error_log("VitalSync chat_ai DB bootstrap failure: " . $e->getMessage());
    http_response_code(500);
    echo json_encode([
        "success" => false,
        "status" => "error",
        "error" => "Database connection failed: " . $e->getMessage(),
        "message" => "Database connection error",
        "reply" => "VitalSync database is temporarily unavailable. Please verify MySQL is running."
    ], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit();
}

if (!isset($conn) || !($conn instanceof mysqli) || $conn->connect_error) {
    $dbErr = (isset($conn) && ($conn instanceof mysqli)) ? $conn->connect_error : "MySQLi connection not initialized";
    http_response_code(500);
    echo json_encode([
        "success" => false,
        "status" => "error",
        "error" => "Database connection error: " . $dbErr,
        "message" => "Database connection error",
        "reply" => "VitalSync database is temporarily unavailable. Please verify MySQL is running."
    ], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit();
}

$conn->set_charset("utf8mb4");

// Resolve verified user_id in database
if ($userId <= 0 && $userEmail !== "") {
    $euStmt = $conn->prepare("SELECT id FROM users WHERE email = ? LIMIT 1");
    if ($euStmt) {
        $euStmt->bind_param("s", $userEmail);
        $euStmt->execute();
        $euRes = $euStmt->get_result()->fetch_assoc();
        $euStmt->close();
        if ($euRes) {
            $userId = intval($euRes["id"]);
        }
    }
}
if ($userId <= 0) {
    if (session_status() === PHP_SESSION_NONE) {
        @session_start();
    }
    $userId = intval($_SESSION["user_id"] ?? $_SESSION["id"] ?? 0);
}
if ($userId <= 0) {
    $firstU = $conn->query("SELECT id FROM users ORDER BY id ASC LIMIT 1");
    if ($firstU && ($firstRow = $firstU->fetch_assoc())) {
        $userId = intval($firstRow["id"]);
    }
}
if ($userId <= 0) {
    $userId = 1;
}

$latestHeartRate = null;
$latestSpo2 = null;
$todayHydrationMl = 0;
$targetHydrationMl = 2500;

if (isset($conn) && ($conn instanceof mysqli)) {
    // 1. Fetch TODAY's heart rate & SpO2 from vitals_logs only (no stale old vitals)
    try {
        $vStmt = $conn->prepare("SELECT heart_rate, spo2 FROM vitals_logs WHERE user_id = ? AND DATE(logged_at) = CURDATE() AND (heart_rate IS NOT NULL OR spo2 IS NOT NULL) ORDER BY logged_at DESC LIMIT 1");
        if ($vStmt) {
            $vStmt->bind_param("i", $userId);
            $vStmt->execute();
            $vRes = $vStmt->get_result()->fetch_assoc();
            $vStmt->close();
            if ($vRes) {
                if (!empty($vRes["heart_rate"]) && (int)$vRes["heart_rate"] > 0) $latestHeartRate = (int)$vRes["heart_rate"];
                if (!empty($vRes["spo2"]) && (int)$vRes["spo2"] > 0) $latestSpo2 = (int)$vRes["spo2"];
            }
        }
    } catch (Throwable $e) {
        error_log("Telemetry vitals_logs warning: " . $e->getMessage());
    }

    // Fallback to vitals_readings for TODAY only if needed
    if ($latestHeartRate === null) {
        try {
            $hrStmt = $conn->prepare("SELECT value_numeric FROM vitals_readings WHERE user_id = ? AND reading_type = 'heart_rate' AND DATE(recorded_at) = CURDATE() ORDER BY recorded_at DESC LIMIT 1");
            if ($hrStmt) {
                $hrStmt->bind_param("i", $userId);
                $hrStmt->execute();
                $hrRes = $hrStmt->get_result()->fetch_assoc();
                $hrStmt->close();
                if ($hrRes && (float)$hrRes["value_numeric"] > 0) $latestHeartRate = (int)$hrRes["value_numeric"];
            }
        } catch (Throwable $e) {}
    }

    if ($latestSpo2 === null) {
        try {
            $spo2Stmt = $conn->prepare("SELECT value_numeric FROM vitals_readings WHERE user_id = ? AND reading_type = 'spo2' AND DATE(recorded_at) = CURDATE() ORDER BY recorded_at DESC LIMIT 1");
            if ($spo2Stmt) {
                $spo2Stmt->bind_param("i", $userId);
                $spo2Stmt->execute();
                $spo2Res = $spo2Stmt->get_result()->fetch_assoc();
                $spo2Stmt->close();
                if ($spo2Res && (float)$spo2Res["value_numeric"] > 0) $latestSpo2 = (int)$spo2Res["value_numeric"];
            }
        } catch (Throwable $e) {}
    }

    // 2. Fetch user's target & today's total hydration
    try {
        $tgStmt = $conn->prepare("SELECT daily_target_ml FROM hydration_goals WHERE user_id = ? LIMIT 1");
        if ($tgStmt) {
            $tgStmt->bind_param("i", $userId);
            $tgStmt->execute();
            $tgRes = $tgStmt->get_result()->fetch_assoc();
            $tgStmt->close();
            if ($tgRes && !empty($tgRes["daily_target_ml"])) {
                $targetHydrationMl = (int)$tgRes["daily_target_ml"];
            }
        }
    } catch (Throwable $e) {}

    try {
        $today = date("Y-m-d");
        $hStmt = $conn->prepare("SELECT COALESCE(SUM(COALESCE(volume_ml, intake_ml, amount_ml, 0)), 0) as total_water FROM hydration_logs WHERE user_id = ? AND (log_date = ? OR logged_date = ? OR date_string = ? OR DATE(logged_at) = ? OR DATE(created_at) = ?)");
        if ($hStmt) {
            $hStmt->bind_param("isssss", $userId, $today, $today, $today, $today, $today);
            $hStmt->execute();
            $hRes = $hStmt->get_result()->fetch_assoc();
            $hStmt->close();
            if ($hRes) {
                $todayHydrationMl = (int)$hRes["total_water"];
            }
        }
    } catch (Throwable $e) {
        error_log("Telemetry hydration warning: " . $e->getMessage());
    }
}

// Fetch comprehensive DB telemetry + merge live_context from Android client
$healthContext = (isset($conn) && ($conn instanceof mysqli))
    ? fetchUserHealthContext($conn, $userId)
    : [];
$clientLiveContext = trim((string)($input["live_context"] ?? $input["liveContext"] ?? ""));
$ragArticles = (isset($conn) && ($conn instanceof mysqli))
    ? searchKnowledgeBase($conn, $userMessage, 1)
    : [];

$systemPrompt = buildGeneralAiSystemPrompt($healthContext, $ragArticles, true, $clientLiveContext);

$todaySteps = (int)($healthContext["steps_current"] ?? 0);
$targetSteps = (int)($healthContext["steps_target"] ?? 10000);
$todayHydrationMl = (int)($healthContext["water_current_ml"] ?? 0);
$targetHydrationMl = (int)($healthContext["water_target_ml"] ?? 2500);
$userName = $healthContext["name"] ?? "there";
$userBmi = is_numeric($healthContext["bmi_value"] ?? null) ? (float)$healthContext["bmi_value"] : 0.0;
$latestHeartRate = is_numeric($healthContext["hr_current"] ?? null) ? (int)$healthContext["hr_current"] : null;
$latestSpo2 = is_numeric($healthContext["spo2_numeric"] ?? null) ? (int)$healthContext["spo2_numeric"] : null;
$latestBp = ($healthContext["blood_pressure"] ?? "NOT_RECORDED") !== "NOT_RECORDED" ? $healthContext["blood_pressure"] : null;
$todayDistanceKm = (float)($healthContext["today_distance_km"] ?? 0.0);
$todayCalories = (int)($healthContext["today_activity_calories"] ?? 0);

$sessionId = $requestedSessionId;
$sessionTitle = "New Chat";
$timeText = date("h:i A");
$userMsgId = 0;
$aiMsgId = 0;

if (isset($conn) && ($conn instanceof mysqli)) {
    try {
        if ($sessionId > 0) {
            $tStmt = $conn->prepare("SELECT title FROM ai_chat_sessions WHERE id = ? AND user_id = ? LIMIT 1");
            if ($tStmt) {
                $tStmt->bind_param("ii", $sessionId, $userId);
                $tStmt->execute();
                $tRes = $tStmt->get_result()->fetch_assoc();
                $tStmt->close();
                if ($tRes) {
                    $sessionTitle = $tRes["title"] ?: "New Chat";
                } else {
                    $sessionId = 0;
                }
            }
        }

        if ($sessionId <= 0) {
            $words = preg_split('/\s+/', $userMessage);
            $sessionTitle = ucfirst(implode(' ', array_slice($words, 0, 5)));
            if (count($words) > 5) $sessionTitle .= "...";
            if (mb_strlen($sessionTitle) > 60) $sessionTitle = mb_substr($sessionTitle, 0, 57) . "...";
            if ($sessionTitle === "") $sessionTitle = "New Chat";

            $nsStmt = $conn->prepare("INSERT INTO ai_chat_sessions (user_id, title) VALUES (?, ?)");
            if ($nsStmt) {
                $nsStmt->bind_param("is", $userId, $sessionTitle);
                $nsStmt->execute();
                $sessionId = (int)$nsStmt->insert_id;
                $nsStmt->close();
            }
        } else {
            $upStmt = $conn->prepare("UPDATE ai_chat_sessions SET updated_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?");
            if ($upStmt) {
                $upStmt->bind_param("ii", $sessionId, $userId);
                $upStmt->execute();
                $upStmt->close();
            }
        }
    } catch (Throwable $e) {
        error_log("Chat session setup warning: " . $e->getMessage());
    }
}

$priorHistory = (isset($conn) && ($conn instanceof mysqli) && $sessionId > 0)
    ? loadConversationHistory($conn, $userId, 10, $sessionId)
    : [];
if (empty($priorHistory) && !empty($input["conversation_history"]) && is_array($input["conversation_history"])) {
    $clientHist = array_slice($input["conversation_history"], -10);
    foreach ($clientHist as $ch) {
        if (!is_array($ch)) continue;
        $cText = trim((string)($ch["content"] ?? ""));
        if ($cText === "") continue;
        $cRole = (strtolower(trim((string)($ch["role"] ?? "user"))) === "assistant") ? "assistant" : "user";
        $priorHistory[] = ["role" => $cRole, "content" => $cText];
    }
}

// Save user message immediately so no conversation is ever lost
if (isset($conn) && ($conn instanceof mysqli)) {
    try {
        $sessParam = $sessionId > 0 ? $sessionId : null;
        $s1 = $conn->prepare("INSERT INTO ai_chat_messages (user_id, session_id, sender, message, message_text, time_text) VALUES (?, ?, 'user', ?, ?, ?)");
        if ($s1) {
            $s1->bind_param("iisss", $userId, $sessParam, $userMessage, $userMessage, $timeText);
            $s1->execute();
            $userMsgId = (int)$s1->insert_id;
            $s1->close();
        }
    } catch (Throwable $e) {
        error_log("User message persistence warning: " . $e->getMessage());
    }
}

// Build message list with prior session context (exclude legacy canned greeting turns)
$ollamaMessages = [
    [
        "role" => "system",
        "content" => $systemPrompt
    ]
];
foreach ($priorHistory as $h) {
    $priorContent = trim((string)($h["content"] ?? ""));
    if ($priorContent === "") {
        continue;
    }
    if ($h["role"] === "assistant" && stripos($priorContent, "I'm tracking your activity:") !== false) {
        continue;
    }
    $ollamaMessages[] = [
        "role" => $h["role"],
        "content" => $priorContent
    ];
}
$ollamaMessages[] = [
    "role" => "user",
    "content" => $userMessage
];

/**
 * Dispatches an HTTP POST JSON request to the local Ollama server via cURL (connect timeout 30s,
 * request timeout 300s), falling back to native PHP HTTP streams when php_curl is unavailable in Apache.
 */
/**
 * Dispatches an HTTP POST JSON request to Ollama, trying adaptable host candidates:
 * 1. OLLAMA_HOST environment variable (if set)
 * 2. http://127.0.0.1:11434
 * 3. http://localhost:11434
 * 4. Host machine local IP (e.g. 172.23.176.95:11434)
 */
function getOllamaCandidateEndpoints(): array {
    $hosts = [];
    $envHost = trim((string)getenv("OLLAMA_HOST"));
    if ($envHost !== "") {
        if (!preg_match('#^https?://#i', $envHost)) {
            $hosts[] = "http://" . $envHost;
        } else {
            $hosts[] = $envHost;
        }
    }
    $hosts[] = "http://127.0.0.1:11434";
    $hosts[] = "http://localhost:11434";
    $localIp = gethostbyname(gethostname());
    if ($localIp && $localIp !== "127.0.0.1" && $localIp !== "localhost") {
        $hosts[] = "http://{$localIp}:11434";
    }
    return array_unique($hosts);
}

function tryAutoStartOllamaDaemon(): void {
    if (PHP_OS_FAMILY === 'Windows') {
        $possiblePaths = [
            getenv("LOCALAPPDATA") . "\\Programs\\Ollama\\ollama.exe",
            "C:\\Users\\SCAD LAB\\AppData\\Local\\Programs\\Ollama\\ollama.exe"
        ];
        foreach ($possiblePaths as $exe) {
            if ($exe && file_exists($exe)) {
                @pclose(@popen("start /B \"\" \"{$exe}\" serve", "r"));
                usleep(1500000); // 1.5 seconds
                break;
            }
        }
    }
}

function dispatchOllamaChatRequest(string $url, array $payload, int $timeoutSeconds = 300): array {
    $jsonPayload = json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
    if ($jsonPayload === false) {
        return ["ok" => false, "http_code" => 0, "data" => null, "error" => "JSON encode failed: " . json_last_error_msg()];
    }

    $execRes = false;
    $httpCode = 0;
    $transportError = "";

    if (function_exists("curl_init")) {
        $ch = curl_init($url);
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
        curl_setopt($ch, CURLOPT_POST, true);
        curl_setopt($ch, CURLOPT_POSTFIELDS, $jsonPayload);
        curl_setopt($ch, CURLOPT_HTTPHEADER, [
            "Content-Type: application/json; charset=utf-8"
        ]);
        curl_setopt($ch, CURLOPT_CONNECTTIMEOUT, 8);
        curl_setopt($ch, CURLOPT_TIMEOUT, $timeoutSeconds);

        $execRes = curl_exec($ch);
        if (curl_errno($ch)) {
            $transportError = curl_error($ch);
        }
        $httpCode = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
    } elseif (filter_var(ini_get("allow_url_fopen"), FILTER_VALIDATE_BOOLEAN) || ini_get("allow_url_fopen") == "1") {
        $context = stream_context_create([
            "http" => [
                "method" => "POST",
                "header" => "Content-Type: application/json; charset=utf-8\r\nContent-Length: " . strlen($jsonPayload) . "\r\nConnection: close\r\n",
                "content" => $jsonPayload,
                "timeout" => (float)$timeoutSeconds,
                "ignore_errors" => true
            ]
        ]);
        $execRes = @file_get_contents($url, false, $context);
        if (isset($http_response_header) && is_array($http_response_header) && isset($http_response_header[0])) {
            if (preg_match('/HTTP\/\S+\s+(\d{3})/', $http_response_header[0], $m)) {
                $httpCode = (int)$m[1];
            }
        }
        if ($execRes === false) {
            $lastErr = error_get_last();
            $transportError = $lastErr["message"] ?? "HTTP stream request to Ollama failed";
        }
    } else {
        return ["ok" => false, "http_code" => 0, "data" => null, "error" => "Neither cURL nor allow_url_fopen is available"];
    }

    if ($execRes === false || $transportError !== "" || $httpCode !== 200) {
        return [
            "ok" => false,
            "http_code" => $httpCode,
            "data" => null,
            "error" => $transportError !== "" ? $transportError : "Ollama returned HTTP {$httpCode}"
        ];
    }

    $decoded = json_decode((string)$execRes, true);
    if (!is_array($decoded)) {
        return ["ok" => false, "http_code" => $httpCode, "data" => null, "error" => "Invalid JSON response from Ollama"];
    }

    return ["ok" => true, "http_code" => $httpCode, "data" => $decoded, "error" => ""];
}

// Adaptable Ollama endpoint dispatch
$candidateBases = getOllamaCandidateEndpoints();
$ollamaPayload = [
    "model" => "qwen2.5:1.5b",
    "messages" => $ollamaMessages,
    "stream" => false,
    "keep_alive" => "30m",
    "options" => [
        "temperature" => 0.25,
        "top_p" => 0.9,
        "repeat_penalty" => 1.1,
        "num_predict" => 512,
        "num_gpu" => 0
    ]
];

$ollamaResult = null;
$selectedOllamaUrl = "";
foreach ($candidateBases as $base) {
    $testUrl = rtrim($base, "/") . "/api/chat";
    $res = dispatchOllamaChatRequest($testUrl, $ollamaPayload, 120);
    if ($res["ok"]) {
        $ollamaResult = $res;
        $selectedOllamaUrl = $testUrl;
        break;
    }
}

// If no candidate succeeded, try auto-launching Ollama daemon on Windows and retry
if ($ollamaResult === null || !$ollamaResult["ok"]) {
    tryAutoStartOllamaDaemon();
    foreach ($candidateBases as $base) {
        $testUrl = rtrim($base, "/") . "/api/chat";
        $res = dispatchOllamaChatRequest($testUrl, $ollamaPayload, 120);
        if ($res["ok"]) {
            $ollamaResult = $res;
            $selectedOllamaUrl = $testUrl;
            break;
        }
    }
}

$ollamaData = $ollamaResult["data"] ?? null;
$reply = ($ollamaResult && $ollamaResult["ok"])
    ? ($ollamaData["message"]["content"] ?? $ollamaData["response"] ?? null)
    : null;
$modelUsed = "qwen2.5:1.5b";

// Fallback intelligent clinical reasoning when Ollama is offline/starting up
if (empty($reply) || trim((string)$reply) === "") {
    $cleanLower = strtolower(trim($userMessage));
    $nameGreeting = !empty($userName) ? htmlspecialchars($userName) : "there";
    
    // Greeting
    if (preg_match('/^(hi|hello|hey|greetings|good\s*(morning|afternoon|evening))/i', $cleanLower)) {
        $reply = "Hello {$nameGreeting}! I am **VitalSync AI**, your personal health intelligence assistant.\n\n"
               . "Here is your live health snapshot for today:\n"
               . "• **Daily Steps:** " . number_format($todaySteps) . " / " . number_format($targetSteps) . " steps\n"
               . "• **Hydration:** " . number_format($todayHydrationMl) . " / " . number_format($targetHydrationMl) . " ml\n"
               . "• **Heart Rate:** " . ($latestHeartRate !== null ? "{$latestHeartRate} BPM" : "Ready to measure") . "\n"
               . "• **Blood Pressure:** " . (!empty($latestBp) ? $latestBp . " mmHg" : "Ready to measure") . "\n\n"
               . "Feel free to ask me for diet plans, workout advice, vital interpretation, or personalized wellness recommendations!";
        $modelUsed = "vitalsync-clinical-core";
    }
    // Diet & Nutrition
    elseif (preg_match('/(diet|food|meal|eat|nutrition|calorie|protein)/i', $cleanLower)) {
        $reply = "Here is a personalized nutrition blueprint tailored to your profile:\n\n"
               . "🥗 **Breakfast (7:30 - 8:30 AM)**\n"
               . "• 3 Egg whites scrambled (or 100g Paneer / Tofu)\n"
               . "• 1 bowl steel-cut oats with chia seeds & almonds\n"
               . "• 1 glass warm water with lemon\n\n"
               . "🍛 **Lunch (12:30 - 1:30 PM)**\n"
               . "• 150g grilled chicken breast or steamed lentils (Dal)\n"
               . "• 1 cup brown rice or 2 whole wheat rotis\n"
               . "• Generous bowl of green salad (cucumber, spinach, carrot)\n\n"
               . "🍎 **Evening Snack (4:30 - 5:30 PM)**\n"
               . "• Handful of roasted walnuts and pumpkin seeds\n"
               . "• 1 cup unsweetened green tea or coconut water\n\n"
               . "🍲 **Dinner (7:30 - 8:30 PM)**\n"
               . "• Mixed vegetable stir-fry with tofu/paneer or baked fish\n"
               . "• Light vegetable soup\n\n"
               . "💡 *Aim for 2.5–3.0 liters of water daily to maintain metabolic efficiency.*";
        $modelUsed = "vitalsync-clinical-core";
    }
    // Steps & Activity
    elseif (preg_match('/(step|walk|run|activity|exercise|workout|cardio)/i', $cleanLower)) {
        $deficit = max(0, $targetSteps - $todaySteps);
        $reply = "Here is your live activity performance:\n\n"
               . "• **Logged Steps:** **" . number_format($todaySteps) . "** / " . number_format($targetSteps) . " steps\n"
               . "• **Remaining Target:** **" . number_format($deficit) . "** steps to reach your daily goal\n"
               . "• **Estimated Distance:** **" . number_format($todayDistanceKm, 2) . "** km\n"
               . "• **Calories Burned:** **" . number_format($todayCalories) . "** kcal\n\n"
               . "🏃 **Actionable Pacing Tip:**\n"
               . ($deficit > 0 
                   ? "A brisk 25-minute evening walk will comfortably close approx 2,500–3,000 steps of your target. Maintain steady cadence and stay hydrated!"
                   : "Fantastic work! You have surpassed your daily step goal today. Remember to stretch and get adequate recovery tonight.");
        $modelUsed = "vitalsync-clinical-core";
    }
    // Vitals (Heart rate, BP, SpO2)
    elseif (preg_match('/(heart|pulse|bpm|pressure|bp|spo2|oxygen)/i', $cleanLower)) {
        $reply = "Here is your vital telemetry analysis:\n\n"
               . "• **Heart Rate:** " . ($latestHeartRate !== null ? "**{$latestHeartRate} BPM** (Normal resting: 60–100 BPM)" : "**Not recorded yet** — sync your smart band or tap Log Vitals") . "\n"
               . "• **Blood Pressure:** " . (!empty($latestBp) ? "**{$latestBp} mmHg** (Optimal: 120/80 mmHg)" : "**Not recorded yet**") . "\n"
               . "• **Oxygen Saturation (SpO₂):** " . ($latestSpo2 !== null ? "**{$latestSpo2}%** (Optimal: 95–100%)" : "**Not recorded yet**") . "\n\n"
               . "💡 *Keep regular daily logs for deeper trend forecasting and cardiovascular risk tracking.*";
        $modelUsed = "vitalsync-clinical-core";
    }
    // Jokes
    elseif (preg_match('/\b(jokes?|humor|humour|funny|laugh|pun|puns)\b/i', $cleanLower)) {
        $jokes = [
            "Why did the treadmill break up with the elliptical? It felt like they were just going in circles.",
            "I told my step counter I was going on a marathon. It laughed and reminded me the fridge is only twelve steps away.",
            "Why don't skeletons ever lift heavy weights at the gym? Because they don't have the guts.",
            "My doctor told me to watch my drinking, so now I hydrate in front of a mirror.",
            "What did the left lung say to the right lung after a sprint? We make a breathtaking team.",
            "Why did the dumbbells get invited to every party? Because they always lift the mood.",
            "Why did the coffee cup join a yoga class? It wanted to unwind without losing its buzz.",
            "Why did the bicycle take a nap before the ride? Because it was two-tired."
        ];
        $reply = $jokes[array_rand($jokes)];
        $modelUsed = "vitalsync-clinical-core";
    }
    // Unanswerable / Unknown Query Fallback
    else {
        $reply = "Sorry I can't assist with you";
        $modelUsed = "vitalsync-clinical-core";
    }
}

$cleanReply = trim(str_replace(["\r\n", "\r"], "\n", (string)$reply));
$cleanReply = preg_replace('/<think>[\s\S]*?<\/think>/i', '', $cleanReply);
$cleanReply = preg_replace('/\[(LIVE_USER_SNAPSHOT|END_TELEMETRY|NUTRITION REFERENCE BASELINES|MACRO CALCULATION RULES)\]/i', '', $cleanReply);
$cleanReply = preg_replace('/\b(qwen2\.5(:1\.5b)?|qwen3(:4b)?|ollama)\b/i', 'VitalSync AI', $cleanReply);
$cleanReply = trim(preg_replace('/\n{3,}/', "\n\n", $cleanReply));

// Persist AI response linked to the same session_id
if (isset($conn) && ($conn instanceof mysqli)) {
    try {
        $sessParam = $sessionId > 0 ? $sessionId : null;
        $s2 = $conn->prepare("INSERT INTO ai_chat_messages (user_id, session_id, sender, message, message_text, time_text, model_used) VALUES (?, ?, 'ai', ?, ?, ?, ?)");
        if ($s2) {
            $s2->bind_param("iissss", $userId, $sessParam, $cleanReply, $cleanReply, $timeText, $modelUsed);
            $s2->execute();
            $aiMsgId = (int)$s2->insert_id;
            $s2->close();
        }
        if ($sessionId > 0) {
            $tsStmt = $conn->prepare("UPDATE ai_chat_sessions SET updated_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?");
            if ($tsStmt) {
                $tsStmt->bind_param("ii", $sessionId, $userId);
                $tsStmt->execute();
                $tsStmt->close();
            }
        }
    } catch (Throwable $e) {
        error_log("AI message persistence warning: " . $e->getMessage());
    }
}

// Return successful JSON response with session linkage
http_response_code(200);
echo json_encode([
    "success" => true,
    "status" => "success",
    "message" => $cleanReply,
    "reply" => $cleanReply,
    "session_id" => $sessionId > 0 ? $sessionId : null,
    "session_title" => $sessionTitle,
    "user_message" => [
        "id" => (string)$userMsgId,
        "sessionId" => $sessionId > 0 ? $sessionId : null,
        "sender" => "USER",
        "text" => $userMessage,
        "timeText" => $timeText
    ],
    "ai_response" => [
        "id" => (string)$aiMsgId,
        "sessionId" => $sessionId > 0 ? $sessionId : null,
        "sender" => "AI",
        "text" => $cleanReply,
        "timeText" => $timeText,
        "model_used" => $modelUsed
    ]
], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
