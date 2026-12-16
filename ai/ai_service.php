<?php

set_time_limit(300);
ini_set('max_execution_time', 300);
date_default_timezone_set("Asia/Kolkata");

/**
 * VitalSync AI - Local Ollama AI Engine (qwen2.5:1.5b)
 * 
 * 1. TARGET MODEL:
 *    - Model: "qwen2.5:1.5b"
 *    - Target Endpoint: http://127.0.0.1:11434/api/chat
 * 
 * 2. SYSTEM PROMPT REASONING & GROUNDING:
 *    - NLP Tolerance: Infer intent smoothly despite typos or broken grammar without pointing them out
 *    - Hardware Disconnection Check: Alert if metric is missing or "NOT_RECORDED":
 *      "Your [metric] has not been recorded yet. Please connect your compatible smartwatch or health tracker via Settings > Connected Devices to enable live monitoring."
 *    - BMI & Weight Guidance: If BMI between 25.0 and 29.9, clearly state overweight category, no false flattery, suggest 300–400 kcal deficit, daily brisk walking, adequate protein
 *    - Activity Analysis: Compare actual vs target steps, highlight deficit with realistic pacing tips
 *    - Diet Plans: Structured meal breakdown (Breakfast, Lunch, Snack, Dinner)
 *    - Formatting: Clean markdown bullets and bold all metrics and targets (e.g., **26.1 BMI**, **0 / 10,000 steps**)
 * 
 * 3. TELEMETRY INJECTION:
 *    - Passes live vitals from DB: Height, Weight, BMI, Heart Rate, BP, SpO2, Steps/Target, Hydration/Target
 *    - If sensor reading is missing or 0, marks as "NOT_RECORDED"
 * 
 * 4. OLLAMA CHAT API INTEGRATION:
 *    - Structured JSON payload with messages (system prompt, conversation history, user prompt), stream=false, temperature=0.3
 */

if (!defined("OLLAMA_BASE_URL")) {
    define("OLLAMA_BASE_URL", "http://127.0.0.1:11434");
}
define("OLLAMA_MODEL", "qwen2.5:1.5b");
define("OLLAMA_TIMEOUT_SECONDS", 300);

/**
 * Normalizes garbled degree symbols, stiff boilerplate openers, and overly clinical terms
 * across both stored KB/chat text and live SLM responses.
 */
function sanitizeAiResponseText(string $text): string {
    if ($text === "") {
        return "";
    }

    // Fix CP437 mojibake (┬░), Latin-1 double-encoded degree (Â°), and U+FFFD before C/F
    $clean = str_replace(["\xE2\x94\xAC\xE2\x96\x91", "\xC3\x82\xC2\xB0"], "\xC2\xB0", $text);
    $clean = preg_replace('/\xEF\xBF\xBD(?=\s*[CF]\b)/u', "\xC2\xB0", $clean) ?? $clean;

    // Replace overly clinical terms with plain, readable wording
    $clean = preg_replace_callback('/\bdyspnea\b/i', function ($m) {
        return ctype_upper($m[0][0]) ? "Shortness of breath" : "shortness of breath";
    }, $clean) ?? $clean;

    // Strip stiff KB boilerplate opener if present in stored/cached responses
    $clean = preg_replace('/^Here is verified reference information regarding \*\*(.+?)\*\*:\s*/i', "**$1**\n\n", $clean) ?? $clean;

    // Soften ill-suited exercise advice when legacy fever/illness KB messages are rendered
    if (preg_match('/\b(fever|chills|infection|flu|103\s*\xC2\xB0?F|39\.4\s*\xC2\xB0?C)\b/i', $clean)) {
        $clean = str_replace(
            "and daily movement to support optimal physiological recovery!",
            "and prioritize rest to support safe recovery.",
            $clean
        );
    }

    return $clean;
}

/**
 * Returns list of adaptable Ollama host candidates
 */
function getOllamaCandidateUrls(): array {
    $hosts = [];
    $envHost = trim((string)getenv("OLLAMA_HOST"));
    if ($envHost !== "") {
        $hosts[] = preg_match('#^https?://#i', $envHost) ? $envHost : "http://" . $envHost;
    }
    $hosts[] = "http://127.0.0.1:11434";
    $hosts[] = "http://localhost:11434";
    $localIp = gethostbyname(gethostname());
    if ($localIp && $localIp !== "127.0.0.1" && $localIp !== "localhost") {
        $hosts[] = "http://{$localIp}:11434";
    }
    return array_unique($hosts);
}

/**
 * Checks if local or adaptable Ollama daemon is reachable.
 */
function isOllamaReachable(&$resolvedBaseUrl = null) {
    static $cachedReachable = null;
    static $cachedUrl = null;
    if ($cachedReachable !== null) {
        $resolvedBaseUrl = $cachedUrl;
        return $cachedReachable;
    }

    $candidates = getOllamaCandidateUrls();
    foreach ($candidates as $candidate) {
        $target = rtrim($candidate, "/");
        if (function_exists("curl_init")) {
            $ch = curl_init($target . "/");
            curl_setopt_array($ch, [
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_TIMEOUT_MS => 500,
                CURLOPT_CONNECTTIMEOUT_MS => 300,
                CURLOPT_NOBODY => true
            ]);
            curl_exec($ch);
            $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
            curl_close($ch);
            if ($httpCode >= 200 && $httpCode < 400) {
                $cachedReachable = true;
                $cachedUrl = $target;
                $resolvedBaseUrl = $target;
                return true;
            }
            continue;
        }
        $errno = 0;
        $errstr = "";
        $parsed = parse_url($target);
        $host = $parsed["host"] ?? "127.0.0.1";
        $port = (int)($parsed["port"] ?? 11434);
        $sock = @fsockopen($host, $port, $errno, $errstr, 0.3);
        if ($sock) {
            fclose($sock);
            $cachedReachable = true;
            $cachedUrl = $target;
            $resolvedBaseUrl = $target;
            return true;
        }
    }
    $cachedReachable = false;
    return false;
}

/**
 * Calls local Ollama /api/chat with qwen2.5:1.5b.
 * Sends properly structured JSON payload with system prompt, conversation history, and user prompt.
 *
 * @param array $messages Array of ['role' => 'user'|'assistant'|'system', 'content' => string]
 * @param string $systemPrompt Enforces clinical reasoning and telemetry grounding
 * @return array|null Returns ['text' => string, 'model' => string, 'eval_count' => int] or ['error' => string] on failure
 */
function callAiChat(array $messages, $systemPrompt = "") {
    $formattedMessages = [];
    if (!empty($systemPrompt)) {
        $formattedMessages[] = [
            "role" => "system",
            "content" => $systemPrompt
        ];
    }

    foreach ($messages as $m) {
        $formattedMessages[] = [
            "role" => ($m["role"] === "AI" || $m["role"] === "assistant") ? "assistant" : "user",
            "content" => (string)$m["content"]
        ];
    }

    $payload = json_encode([
        "model" => OLLAMA_MODEL,
        "messages" => $formattedMessages,
        "stream" => false,
        "keep_alive" => "30m",
        "options" => [
            "num_gpu" => 0,
            "temperature" => 0.25,
            "top_p" => 0.9,
            "repeat_penalty" => 1.1,
            "num_predict" => 512
        ]
    ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

    $rawResponse = false;
    $httpCode = 0;
    $curlErr = "";

    $resolvedUrl = OLLAMA_BASE_URL;
    if (!isOllamaReachable($resolvedUrl)) {
        error_log("VitalSync AI: Ollama service unreachable at candidate hosts; falling back to clinical engine.");
        return [
            "error" => "Ollama service unavailable at " . OLLAMA_BASE_URL,
            "text" => null
        ];
    }

    if (function_exists("curl_init")) {
        $ch = curl_init(rtrim($resolvedUrl, "/") . "/api/chat");
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_POST => true,
            CURLOPT_POSTFIELDS => $payload,
            CURLOPT_HTTPHEADER => [
                "Content-Type: application/json",
                "Content-Length: " . strlen($payload)
            ],
            CURLOPT_CONNECTTIMEOUT => 15,
            CURLOPT_TIMEOUT => 300
        ]);

        $rawResponse = curl_exec($ch);
        $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $curlErr = curl_error($ch);
        curl_close($ch);
    } else {
        $errno = 0;
        $errstr = "";
        $parsed = parse_url($resolvedUrl);
        $host = $parsed["host"] ?? "127.0.0.1";
        $port = (int)($parsed["port"] ?? 11434);
        $sock = @fsockopen($host, $port, $errno, $errstr, 5);
        if ($sock) {
            fclose($sock);
            $ctx = stream_context_create([
                "http" => [
                    "method" => "POST",
                    "header" => "Content-Type: application/json\r\n",
                    "content" => $payload,
                    "timeout" => 300,
                    "ignore_errors" => true
                ]
            ]);
            $rawResponse = @file_get_contents(rtrim($resolvedUrl, "/") . "/api/chat", false, $ctx);
            if ($rawResponse !== false) {
                $httpCode = 200;
            }
        }
    }

    if (!empty($curlErr)) {
        error_log("Ollama cURL error: " . $curlErr);
        return [
            "error" => "Ollama cURL error: " . $curlErr,
            "text" => null
        ];
    }

    if ($httpCode < 200 || $httpCode >= 300 || empty($rawResponse)) {
        $errDetail = "";
        if (!empty($rawResponse)) {
            $errJson = json_decode($rawResponse, true);
            $errDetail = $errJson["error"] ?? $rawResponse;
        }
        error_log("Ollama HTTP Error ($httpCode): " . $errDetail);
        return [
            "error" => "Ollama HTTP $httpCode: " . ($errDetail ?: "Empty response"),
            "text" => null
        ];
    }

    $decoded = json_decode($rawResponse, true);
    $content = trim($decoded["message"]["content"] ?? "");
    if ($content === "") {
        return null;
    }

    // Strip any internal thinking tags, system block markers, and trailing hanging bullets
    $content = preg_replace('/<think>[\s\S]*?<\/think>/i', '', $content);
    $content = preg_replace('/\[(LIVE_USER_SNAPSHOT|END_TELEMETRY|NUTRITION REFERENCE BASELINES|MACRO CALCULATION RULES|PATIENT REAL-TIME TELEMETRY SNAPSHOT)\]/i', '', $content);
    $content = preg_replace('/(\n\s*[-*•]\s*(\*\*[^*]*\*\*:?)?\s*)$/', '', $content);
    $content = trim($content);

    return [
        "text" => $content,
        "model" => OLLAMA_MODEL,
        "eval_count" => $decoded["eval_count"] ?? 0
    ];
}

/**
 * Streams AI chat chunks in real-time from Ollama /api/chat.
 */
function streamAiChat(array $messages, $systemPrompt, callable $chunkCallback) {
    $formattedMessages = [];
    if (!empty($systemPrompt)) {
        $formattedMessages[] = [
            "role" => "system",
            "content" => $systemPrompt
        ];
    }

    foreach ($messages as $m) {
        $formattedMessages[] = [
            "role" => ($m["role"] === "AI" || $m["role"] === "assistant") ? "assistant" : "user",
            "content" => (string)$m["content"]
        ];
    }

    $payload = json_encode([
        "model" => OLLAMA_MODEL,
        "messages" => $formattedMessages,
        "stream" => true,
        "keep_alive" => "30m",
        "options" => [
            "num_gpu" => 0,
            "temperature" => 0.25,
            "top_p" => 0.9,
            "repeat_penalty" => 1.1,
            "num_predict" => 512
        ]
    ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

    if (!function_exists("curl_init")) {
        return false;
    }

    $resolvedStreamUrl = OLLAMA_BASE_URL;
    if (!isOllamaReachable($resolvedStreamUrl)) {
        error_log("VitalSync AI Stream: Ollama service unreachable; falling back to streamed clinical response.");
        return false;
    }

    $ch = curl_init(rtrim($resolvedStreamUrl, "/") . "/api/chat");
    curl_setopt_array($ch, [
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => $payload,
        CURLOPT_HTTPHEADER => [
            "Content-Type: application/json",
            "Content-Length: " . strlen($payload)
        ],
        CURLOPT_CONNECTTIMEOUT => 30,
        CURLOPT_TIMEOUT => 300,
        CURLOPT_WRITEFUNCTION => function($curlHandle, $data) use ($chunkCallback) {
            $lines = explode("\n", $data);
            foreach ($lines as $line) {
                $line = trim($line);
                if (empty($line)) continue;
                $decoded = json_decode($line, true);
                if ($decoded) {
                    $chunk = $decoded["message"]["content"] ?? "";
                    $isDone = $decoded["done"] ?? false;
                    if (!empty($chunk) || $isDone) {
                        $chunkCallback($chunk, $isDone);
                    }
                }
            }
            return strlen($data);
        }
    ]);

    $res = curl_exec($ch);
    $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    return ($res && $httpCode >= 200 && $httpCode < 300);
}

/**
 * Checks whether the user query relates to health, fitness, nutrition, medicine, or wellness.
 */
/**
 * Identifies fallback/error placeholder messages that must not pollute multi-turn memory.
 */
function isFallbackOrErrorMessage(string $content): bool {
    $low = strtolower(trim($content));
    if ($low === "") {
        return true;
    }
    return $low === "sorry i can't assist with you"
        || $low === "generation stopped."
        || strpos($low, "unable to reach vitalsync ai") === 0;
}

/**
 * Extracts the most recent health/fitness/nutrition/vitals topic from prior conversation turns.
 */
function extractRecentConversationTopic(array $historyMessages): array {
    $topicCatalog = [
        "fever" => [
            "pattern" => '/\b(fever|fevers|temperature|chills|flu|viral|infection|103\s*°?f|39\.4\s*°?c|body temperature elevation|cold|cough|sore throat)\b/i',
            "search_hint" => "fever temperature infection dehydration recovery"
        ],
        "dehydration" => [
            "pattern" => '/\b(dehydrat|electrolyte|electrolytes|ors|coconut water|fluid loss|thirst)\b/i',
            "search_hint" => "dehydration hydration electrolytes ors fluids"
        ],
        "blood_pressure" => [
            "pattern" => '/\b(blood pressure|hypertension|hypotension|systolic|diastolic|mmhg|bp)\b/i',
            "search_hint" => "blood pressure hypertension systolic diastolic"
        ],
        "heart_rate" => [
            "pattern" => '/\b(heart rate|resting heart|bpm|pulse|tachycardia|bradycardia|palpitations)\b/i',
            "search_hint" => "resting heart rate bpm pulse tachycardia"
        ],
        "spo2" => [
            "pattern" => '/\b(spo2|blood oxygen|oxygen saturation|oxygen level)\b/i',
            "search_hint" => "spo2 oxygen saturation respiratory"
        ],
        "sleep" => [
            "pattern" => '/\b(sleep|insomnia|rem|deep sleep|circadian|melatonin|bedtime|sleep quality)\b/i',
            "search_hint" => "sleep architecture circadian insomnia sleep hygiene"
        ],
        "stress_hrv" => [
            "pattern" => '/\b(stress|cortisol|hrv|heart rate variability|burnout|anxiety)\b/i',
            "search_hint" => "stress cortisol hrv breathing recovery"
        ],
        "headache" => [
            "pattern" => '/\b(headache|headaches|migraine|migraines)\b/i',
            "search_hint" => "headache hydration sleep rest stress"
        ],
        "hydration" => [
            "pattern" => '/\b(hydration|water intake|drink water|daily fluid|water goal)\b/i',
            "search_hint" => "hydration water intake electrolytes"
        ],
        "muscle_workout" => [
            "pattern" => '/\b(hypertrophy|muscle|workout|exercise|soreness|cramp|cramps|strength training|gym)\b/i',
            "search_hint" => "hypertrophy muscle workout recovery soreness"
        ],
        "steps_activity" => [
            "pattern" => '/\b(steps|walking|walk|cardio|running|cycling|daily activity|step deficit)\b/i',
            "search_hint" => "steps walking activity cardio"
        ],
        "bmi_weight" => [
            "pattern" => '/\b(bmi|body mass|overweight|weight loss|fat loss|bodyweight)\b/i',
            "search_hint" => "bmi weight calorie deficit protein"
        ],
        "nutrition_diet" => [
            "pattern" => '/\b(protein|diet|meal plan|nutrition|macros|calories|vitamins|omega|magnesium|zinc)\b/i',
            "search_hint" => "protein nutrition micronutrients diet recovery"
        ]
    ];

    for ($i = count($historyMessages) - 1; $i >= 0; $i--) {
        $msg = $historyMessages[$i];
        $content = trim((string)($msg["content"] ?? ""));
        if (isFallbackOrErrorMessage($content)) {
            continue;
        }
        foreach ($topicCatalog as $topicKey => $meta) {
            if (preg_match($meta["pattern"], $content)) {
                return [
                    "topic_key" => $topicKey,
                    "search_hint" => $meta["search_hint"],
                    "source_text" => $content
                ];
            }
        }
    }

    return ["topic_key" => null, "search_hint" => "", "source_text" => ""];
}

/**
 * Determines whether a prompt is a contextual follow-up referring back to a prior conversation turn.
 */
function isFollowUpQuestion(string $query, array $historyMessages = []): bool {
    $trimmed = trim($query);
    if ($trimmed === "" || empty($historyMessages)) {
        return false;
    }

    $low = strtolower($trimmed);

    // Never hijack explicit non-health standalone topics (trivia, code, geography, etc.)
    if (preg_match('/\b(capital of|president of|prime minister|python|javascript|java|kotlin|html|css|sql|code|programming|movie|weather|stock price|cricket|football|world cup|recipe for cake|translate)\b/i', $low)
        && !preg_match('/\b(it|that|this|them|prevent|treat|fever|sleep|heart|water|protein|workout)\b/i', $low)
    ) {
        return false;
    }

    // Explicit pronoun or follow-up intent phrases
    if (preg_match('/\b(it|its|that|this|those|these|them)\b/i', $low)) {
        return true;
    }
    if (preg_match('/\b(prevent|prevention|avoid|treat|treatment|cure|manage|control|lower|reduce|raise|improve|fix|relieve|stop|recover|recovery|remedy|remedies|causes?|reasons?|symptoms?|signs?|risks?|complications?|side effects?|how long|what else|anything else|tell me more|explain more|more details|what should i do|what can i do|next steps?)\b/i', $low)) {
        return true;
    }

    // Short ellipsis follow-ups (<= 6 words) like "and food?", "why?", "precautions?"
    $wordCount = count(preg_split('/\s+/', $low, -1, PREG_SPLIT_NO_EMPTY));
    if ($wordCount <= 6 && preg_match('/\b(why|how|when|precautions?|tips?|diet|food|water|medicine|meds|seriously|serious|dangerous)\b/i', $low)) {
        return true;
    }

    return false;
}

/**
 * Detects if a query references core clinical, wellness, nutrition, or fitness topics.
 */
function isHealthKnowledgeQuery($query) {
    $low = strtolower($query);
    $healthTerms = [
        "protein", "calorie", "diet", "nutrition", "food", "eat", "meal", "carb", "fat",
        "vitamin", "mineral", "supplement", "creatine", "whey", "magnesium", "omega",
        "heart", "rate", "bpm", "pulse", "blood pressure", "hypertension", "bp", "cardio",
        "fever", "temperature", "infection", "sick", "headache", "dehydration", "ors",
        "sleep", "rem", "deep sleep", "insomnia", "circadian", "wake", "bedtime",
        "water", "drink", "hydration", "fluid", "electrolytes",
        "muscle", "workout", "gym", "exercise", "hypertrophy", "training", "reps", "sets",
        "hrv", "cortisol", "stress", "recovery", "soreness", "fatigue", "vitals",
        "health", "medical", "doctor", "symptoms", "pain", "cramp", "bradycardia", "tachycardia"
    ];
    foreach ($healthTerms as $term) {
        if (preg_match('/\b' . preg_quote($term, '/') . '\b/i', $low)) {
            return true;
        }
    }
    return false;
}

/**
 * Searches verified RAG knowledge base.
 */
function searchKnowledgeBase($conn, $query, $limit = 3, array $historyMessages = []) {
    $results = [];
    $effectiveQuery = $query;
    if (!isHealthKnowledgeQuery($query)) {
        if (!isFollowUpQuestion($query, $historyMessages)) {
            return $results;
        }
        $recentTopic = extractRecentConversationTopic($historyMessages);
        if (empty($recentTopic["topic_key"]) || $recentTopic["search_hint"] === "") {
            return $results;
        }
        $effectiveQuery = trim($query . " " . $recentTopic["search_hint"]);
    }

    $cleanQuery = trim(preg_replace('/[^\p{L}\p{N}\s]/u', ' ', $effectiveQuery));
    if (empty($cleanQuery)) {
        return $results;
    }

    $stmt = $conn->prepare(
        "SELECT id, category, topic, content,
                MATCH(keywords, content) AGAINST(? IN NATURAL LANGUAGE MODE) AS score
         FROM ai_knowledge_base
         WHERE MATCH(keywords, content) AGAINST(? IN NATURAL LANGUAGE MODE)
         ORDER BY score DESC LIMIT ?"
    );
    if ($stmt) {
        $stmt->bind_param("ssi", $cleanQuery, $cleanQuery, $limit);
        $stmt->execute();
        $res = $stmt->get_result();
        while ($row = $res->fetch_assoc()) {
            if ($row["score"] >= 0.08) {
                $results[] = [
                    "id" => (int)$row["id"],
                    "category" => $row["category"],
                    "topic" => $row["topic"],
                    "content" => $row["content"]
                ];
            }
        }
        $stmt->close();
    }

    if (count($results) < $limit) {
        $stopWords = ["the", "is", "at", "which", "on", "a", "an", "and", "or", "to", "in", "of", "for", "with", "about", "how", "what", "my", "me", "i", "can", "you", "tell", "give"];
        $rawWords = preg_split('/\s+/', strtolower($cleanQuery));
        $keywords = [];
        foreach ($rawWords as $w) {
            $w = trim($w);
            if (strlen($w) >= 3 && !in_array($w, $stopWords)) {
                $keywords[] = $w;
            }
        }

        if (!empty($keywords)) {
            $existingIds = array_column($results, "id");
            $conditions = [];
            $types = "";
            $params = [];

            foreach (array_slice($keywords, 0, 4) as $kw) {
                $conditions[] = "(keywords REGEXP ? OR topic REGEXP ? OR content REGEXP ?)";
                $types .= "sss";
                $regex = "[[:<:]]" . $kw . "[[:>:]]";
                $params[] = $regex;
                $params[] = $regex;
                $params[] = $regex;
            }

            $sql = "SELECT id, category, topic, content FROM ai_knowledge_base WHERE (" . implode(" OR ", $conditions) . ")";
            if (!empty($existingIds)) {
                $sql .= " AND id NOT IN (" . implode(",", array_map("intval", $existingIds)) . ")";
            }
            $remaining = $limit - count($results);
            $sql .= " LIMIT " . intval($remaining);

            $stmt2 = $conn->prepare($sql);
            if ($stmt2) {
                $stmt2->bind_param($types, ...$params);
                $stmt2->execute();
                $res2 = $stmt2->get_result();
                while ($r = $res2->fetch_assoc()) {
                    $results[] = [
                        "id" => (int)$r["id"],
                        "category" => $r["category"],
                        "topic" => $r["topic"],
                        "content" => $r["content"]
                    ];
                }
                $stmt2->close();
            }
        }
    }

    return $results;
}

/**
 * Detects if user query is inquiring about their personal vitals or health metrics.
 */
function isUserPersonalHealthQuery($query, array $historyMessages = []) {
    $low = strtolower($query);
    if (preg_match('/\b(my|i|today|stats|vitals|readiness|workout|train|score|progress|sleep|steps|water|heart|bpm|pulse|bp|blood pressure|spo2|oxygen|bmi|weight|diet|meal|food|fever|sick)\b/i', $low)) {
        return true;
    }
    if (isFollowUpQuestion($query, $historyMessages)) {
        $recentTopic = extractRecentConversationTopic($historyMessages);
        return !empty($recentTopic["topic_key"]);
    }
    return false;
}

/**
 * Loads recent multi-turn conversation memory (default 10 turns), optionally scoped to a chat session.
 */
function loadConversationHistory($conn, $userId, $limit = 10, $sessionId = null) {
    if ($sessionId !== null && (int)$sessionId > 0) {
        $stmt = $conn->prepare(
            "SELECT sender, COALESCE(NULLIF(message_text, ''), message) AS msg_content 
             FROM ai_chat_messages 
             WHERE user_id = ? AND session_id = ? 
             ORDER BY id DESC LIMIT ?"
        );
        $sId = (int)$sessionId;
        $stmt->bind_param("iii", $userId, $sId, $limit);
    } else {
        $stmt = $conn->prepare(
            "SELECT sender, COALESCE(NULLIF(message_text, ''), message) AS msg_content 
             FROM ai_chat_messages 
             WHERE user_id = ? 
             ORDER BY id DESC LIMIT ?"
        );
        $stmt->bind_param("ii", $userId, $limit);
    }
    if (!$stmt) {
        return [];
    }
    $stmt->execute();
    $res = $stmt->get_result();
    $rows = [];
    while ($r = $res->fetch_assoc()) {
        $content = trim((string)($r["msg_content"] ?? ""));
        if (isFallbackOrErrorMessage($content)) continue;
        $rows[] = [
            "role" => (strcasecmp(trim((string)$r["sender"]), "user") === 0) ? "user" : "assistant",
            "content" => $content
        ];
    }
    $stmt->close();
    return array_reverse($rows);
}

/**
 * Compiles patient telemetry feature store from the database.
 * If sensor readings are missing or 0, marks them explicitly as "NOT_RECORDED" to trigger the hardware warning rule.
 */
function fetchUserHealthContext($conn, $userId) {
    $ctx = [
        "name" => "there",
        "age" => null,
        "gender" => null,
        "height_cm" => "NOT_RECORDED",
        "weight_kg" => "NOT_RECORDED",
        "bmi_value" => "NOT_RECORDED",
        "bmi_category" => "NOT_RECORDED",
        "primary_goal" => "General Wellness",
        "calories_target" => 2200,
        "protein_target_g" => 140,
        "hr_current" => "NOT_RECORDED",
        "hr_recorded_at" => null,
        "hr_resting" => "NOT_RECORDED",
        "blood_pressure" => "NOT_RECORDED",
        "bp_recorded_at" => null,
        "spo2" => "NOT_RECORDED",
        "spo2_numeric" => null,
        "spo2_recorded_at" => null,
        "steps_current" => 0,
        "steps_target" => 10000,
        "today_distance_km" => 0.0,
        "today_activity_calories" => 0,
        "water_current_ml" => 0,
        "water_target_ml" => 2500,
        "recent_activity_zone" => "Resting / Sedentary",
        "last_sleep_hours" => "NOT_RECORDED",
        "last_sleep_score" => null,
        "today_nutrition_summary" => "0 kcal logged",
        "latest_activity_session" => "No reading logged yet"
    ];

    // 1. Profile: Height, Weight, Age, Gender, Goal
    $uStmt = $conn->prepare(
        "SELECT u.name, u.email, u.primary_goal, u.height AS u_height, u.weight AS u_weight, u.age AS u_age, u.gender AS u_gender,
                p.age AS p_age, p.gender AS p_gender, p.height_cm AS p_height, p.weight_kg AS p_weight
         FROM users u
         LEFT JOIN user_profiles p ON u.id = p.user_id
         WHERE u.id = ? LIMIT 1"
    );
    if ($uStmt) {
        $uStmt->bind_param("i", $userId);
        $uStmt->execute();
        $uRes = $uStmt->get_result()->fetch_assoc();
        $uStmt->close();

        if ($uRes) {
            if (!empty($uRes["name"])) {
                $ctx["name"] = explode(" ", trim($uRes["name"]))[0];
            }
            $age = $uRes["p_age"] ?: $uRes["u_age"];
            if ($age && (int)$age > 0) $ctx["age"] = (int)$age;

            $gender = $uRes["p_gender"] ?: $uRes["u_gender"];
            if (!empty($gender)) $ctx["gender"] = trim($gender);

            if (!empty($uRes["primary_goal"])) $ctx["primary_goal"] = trim($uRes["primary_goal"]);

            $heightVal = (float)($uRes["p_height"] ?: $uRes["u_height"] ?: 0);
            $weightVal = (float)($uRes["p_weight"] ?: $uRes["u_weight"] ?: 0);

            if ($heightVal > 0) {
                $ctx["height_cm"] = round($heightVal, 1);
            }
            if ($weightVal > 0) {
                $ctx["weight_kg"] = round($weightVal, 1);
            }

            if ($heightVal > 0 && $weightVal > 0) {
                $hM = $heightVal / 100.0;
                $bmi = round($weightVal / ($hM * $hM), 1);
                $ctx["bmi_value"] = $bmi;
                if ($bmi < 18.5) {
                    $ctx["bmi_category"] = "Underweight";
                } elseif ($bmi < 25.0) {
                    $ctx["bmi_category"] = "Normal weight";
                } elseif ($bmi < 30.0) {
                    $ctx["bmi_category"] = "Overweight";
                } else {
                    $ctx["bmi_category"] = "Obese";
                }
            }
        }
    }

    // 2. Health & Nutrition Targets
    $hgUpdatedAt = null;
    try {
        $gStmt = $conn->prepare("SELECT primary_goal, target_steps, target_water_ml, target_weight_kg, updated_at FROM user_health_goals WHERE user_id = ? LIMIT 1");
        if ($gStmt) {
            $gStmt->bind_param("i", $userId);
            $gStmt->execute();
            $gRes = $gStmt->get_result()->fetch_assoc();
            $gStmt->close();
            if (!empty($gRes["primary_goal"])) $ctx["primary_goal"] = $gRes["primary_goal"];
            if (!empty($gRes["target_steps"]) && (int)$gRes["target_steps"] > 0) {
                $ctx["steps_target"] = (int)$gRes["target_steps"];
                $hgUpdatedAt = $gRes["updated_at"] ?? null;
            }
            if (!empty($gRes["target_water_ml"]) && (int)$gRes["target_water_ml"] > 0) $ctx["water_target_ml"] = (int)$gRes["target_water_ml"];
        }
        $agStmt = $conn->prepare("SELECT daily_step_goal, updated_at FROM activity_goals WHERE user_id = ? LIMIT 1");
        if ($agStmt) {
            $agStmt->bind_param("i", $userId);
            $agStmt->execute();
            $agRes = $agStmt->get_result()->fetch_assoc();
            $agStmt->close();
            if (!empty($agRes["daily_step_goal"]) && (int)$agRes["daily_step_goal"] > 0) {
                if ($hgUpdatedAt === null || empty($agRes["updated_at"]) || strtotime($agRes["updated_at"]) >= strtotime($hgUpdatedAt)) {
                    $ctx["steps_target"] = (int)$agRes["daily_step_goal"];
                }
            }
        }
        $hgStmt = $conn->prepare("SELECT daily_target_ml FROM hydration_goals WHERE user_id = ? LIMIT 1");
        if ($hgStmt) {
            $hgStmt->bind_param("i", $userId);
            $hgStmt->execute();
            $hgRes = $hgStmt->get_result()->fetch_assoc();
            $hgStmt->close();
            if (!empty($hgRes["daily_target_ml"]) && (int)$hgRes["daily_target_ml"] > 0) {
                $ctx["water_target_ml"] = (int)$hgRes["daily_target_ml"];
            }
        }
        $ngStmt = $conn->prepare("SELECT daily_calorie_target, daily_protein_target FROM nutrition_goals WHERE user_id = ? LIMIT 1");
        if ($ngStmt) {
            $ngStmt->bind_param("i", $userId);
            $ngStmt->execute();
            $ngRes = $ngStmt->get_result()->fetch_assoc();
            $ngStmt->close();
            if ($ngRes) {
                if (!empty($ngRes["daily_calorie_target"])) $ctx["calories_target"] = (int)$ngRes["daily_calorie_target"];
                if (!empty($ngRes["daily_protein_target"])) $ctx["protein_target_g"] = (int)round((float)$ngRes["daily_protein_target"]);
            }
        }
    } catch (\Exception $e) {}

    $today = date("Y-m-d");
    $yesterday = date("Y-m-d", strtotime("-1 day"));

    // 3. Today's Live Vitals Only (matches vitals/summary.php & prevents stale historical vitals leaking into daily overview)
    $vStmt = $conn->prepare(
        "SELECT heart_rate, spo2, systolic_bp, diastolic_bp, logged_at 
         FROM vitals_logs 
         WHERE user_id = ? AND DATE(logged_at) = ?
         ORDER BY logged_at DESC, id DESC LIMIT 1"
    );
    if ($vStmt) {
        $vStmt->bind_param("is", $userId, $today);
        $vStmt->execute();
        $vRes = $vStmt->get_result()->fetch_assoc();
        $vStmt->close();

        if ($vRes) {
            $ts = $vRes["logged_at"] ?? null;
            if (!empty($vRes["heart_rate"]) && (int)$vRes["heart_rate"] > 0) {
                $ctx["hr_current"] = (int)$vRes["heart_rate"];
                $ctx["hr_recorded_at"] = $ts;
            }
            if (!empty($vRes["spo2"]) && (int)$vRes["spo2"] > 0) {
                $ctx["spo2_numeric"] = (int)$vRes["spo2"];
                $ctx["spo2"] = (int)$vRes["spo2"] . "%";
                $ctx["spo2_recorded_at"] = $ts;
            }
            if (!empty($vRes["systolic_bp"]) && !empty($vRes["diastolic_bp"]) && (int)$vRes["systolic_bp"] > 0 && (int)$vRes["diastolic_bp"] > 0) {
                $ctx["blood_pressure"] = (int)$vRes["systolic_bp"] . "/" . (int)$vRes["diastolic_bp"] . " mmHg";
                $ctx["bp_recorded_at"] = $ts;
            }
        }
    }

    // Check today's vitals_readings (for metrics logged individually or via Health Connect)
    $vrStmt = $conn->prepare("SELECT value_numeric, recorded_at FROM vitals_readings WHERE user_id = ? AND reading_type = 'heart_rate' AND DATE(recorded_at) = ? ORDER BY recorded_at DESC, id DESC LIMIT 1");
    if ($vrStmt) {
        $vrStmt->bind_param("is", $userId, $today);
        $vrStmt->execute();
        $val = $vrStmt->get_result()->fetch_assoc();
        $vrStmt->close();
        if ($val && (float)$val["value_numeric"] > 0 && ($ctx["hr_current"] === "NOT_RECORDED" || strtotime((string)$val["recorded_at"]) >= strtotime((string)($ctx["hr_recorded_at"] ?? "1970-01-01")))) {
            $ctx["hr_current"] = (int)$val["value_numeric"];
            $ctx["hr_recorded_at"] = $val["recorded_at"] ?? null;
        }
    }

    $vsStmt = $conn->prepare("SELECT value_numeric, recorded_at FROM vitals_readings WHERE user_id = ? AND reading_type = 'spo2' AND DATE(recorded_at) = ? ORDER BY recorded_at DESC, id DESC LIMIT 1");
    if ($vsStmt) {
        $vsStmt->bind_param("is", $userId, $today);
        $vsStmt->execute();
        $val = $vsStmt->get_result()->fetch_assoc();
        $vsStmt->close();
        if ($val && (float)$val["value_numeric"] > 0 && ($ctx["spo2"] === "NOT_RECORDED" || strtotime((string)$val["recorded_at"]) >= strtotime((string)($ctx["spo2_recorded_at"] ?? "1970-01-01")))) {
            $ctx["spo2_numeric"] = (int)$val["value_numeric"];
            $ctx["spo2"] = (int)$val["value_numeric"] . "%";
            $ctx["spo2_recorded_at"] = $val["recorded_at"] ?? null;
        }
    }

    $vbpStmt = $conn->prepare("SELECT value_numeric, value_secondary, recorded_at FROM vitals_readings WHERE user_id = ? AND reading_type = 'blood_pressure' AND DATE(recorded_at) = ? ORDER BY recorded_at DESC, id DESC LIMIT 1");
    if ($vbpStmt) {
        $vbpStmt->bind_param("is", $userId, $today);
        $vbpStmt->execute();
        $val = $vbpStmt->get_result()->fetch_assoc();
        $vbpStmt->close();
        if ($val && (float)$val["value_numeric"] > 0 && (float)$val["value_secondary"] > 0 && ($ctx["blood_pressure"] === "NOT_RECORDED" || strtotime((string)$val["recorded_at"]) >= strtotime((string)($ctx["bp_recorded_at"] ?? "1970-01-01")))) {
            $ctx["blood_pressure"] = (int)$val["value_numeric"] . "/" . (int)$val["value_secondary"] . " mmHg";
            $ctx["bp_recorded_at"] = $val["recorded_at"] ?? null;
        }
    }

    // Resting Heart Rate Baseline (TODAY)
    $rStmt = $conn->prepare("SELECT MIN(heart_rate) as resting_hr FROM vitals_logs WHERE user_id = ? AND DATE(logged_at) = ? AND heart_rate >= 45 AND heart_rate <= 110");
    if ($rStmt) {
        $rStmt->bind_param("is", $userId, $today);
        $rStmt->execute();
        $rRes = $rStmt->get_result()->fetch_assoc();
        $rStmt->close();
        if ($rRes && (int)$rRes["resting_hr"] > 0) {
            $ctx["hr_resting"] = (int)$rRes["resting_hr"] . " bpm";
        } elseif ($ctx["hr_current"] !== "NOT_RECORDED") {
            $ctx["hr_resting"] = $ctx["hr_current"] . " bpm";
        }
    }

    // 4. Daily Steps & Latest Activity / Cycling Session (Single Source of Truth)
    if (function_exists('resolveDailyStepsSnapshot')) {
        $stepSnap = resolveDailyStepsSnapshot($conn, $userId, $today);
        $ctx["steps_current"] = $stepSnap["steps"];
        $ctx["steps_target"] = $stepSnap["goal"];
        $ctx["today_distance_km"] = $stepSnap["distance_km"];
        $ctx["today_activity_calories"] = $stepSnap["calories_kcal"];
    } else {
        $actStmt = $conn->prepare(
            "SELECT COALESCE(SUM(steps), 0) AS total_steps,
                    COALESCE(SUM(distance_km), 0) AS total_dist,
                    COALESCE(SUM(calories_burned), 0) AS total_cal
             FROM activity_sessions 
             WHERE user_id = ? AND DATE(start_time) = ?"
        );
        if ($actStmt) {
            $actStmt->bind_param("is", $userId, $today);
            $actStmt->execute();
            $actRes = $actStmt->get_result()->fetch_assoc();
            $actStmt->close();
            $ctx["steps_current"] = (int)($actRes["total_steps"] ?? 0);
            $ctx["today_distance_km"] = round((float)($actRes["total_dist"] ?? 0), 2);
            $ctx["today_activity_calories"] = (int)($actRes["total_cal"] ?? 0);
        }
    }

    $laStmt = $conn->prepare(
        "SELECT activity_type, duration_seconds, distance_km, calories_burned, start_time
         FROM activity_sessions
         WHERE user_id = ?
         ORDER BY id DESC LIMIT 1"
    );
    if ($laStmt) {
        $laStmt->bind_param("i", $userId);
        $laStmt->execute();
        $laRes = $laStmt->get_result()->fetch_assoc();
        $laStmt->close();
        if ($laRes) {
            $mins = floor((int)$laRes["duration_seconds"] / 60);
            $dist = round((float)$laRes["distance_km"], 2);
            $cal = (int)$laRes["calories_burned"];
            $ctx["latest_activity_session"] = "{$laRes['activity_type']}: {$dist} km, {$mins} min, {$cal} kcal ({$laRes['start_time']})";
        }
    }

    // 5. Exertion Zone
    $hrNum = is_numeric($ctx["hr_current"]) ? (int)$ctx["hr_current"] : 0;
    if ($hrNum > 140) {
        $ctx["recent_activity_zone"] = "Anaerobic / Peak Zone";
    } elseif ($hrNum > 115) {
        $ctx["recent_activity_zone"] = "Aerobic / Cardio Zone";
    } elseif ($hrNum > 95) {
        $ctx["recent_activity_zone"] = "Fat Burn / Active Zone";
    } elseif ($ctx["steps_current"] > 5000) {
        $ctx["recent_activity_zone"] = "Active Recovery";
    } else {
        $ctx["recent_activity_zone"] = "Resting / Sedentary";
    }

    // 6. Today's Hydration (matches vitals/summary.php across all date columns)
    $hStmt = $conn->prepare(
        "SELECT COALESCE(SUM(COALESCE(volume_ml, intake_ml, amount_ml, 0)), 0) AS total_ml
         FROM hydration_logs 
         WHERE user_id = ? AND (log_date = ? OR logged_date = ? OR date_string = ? OR DATE(logged_at) = ? OR DATE(created_at) = ?)"
    );
    if ($hStmt) {
        $hStmt->bind_param("isssss", $userId, $today, $today, $today, $today, $today);
        $hStmt->execute();
        $hRes = $hStmt->get_result()->fetch_assoc();
        $hStmt->close();
        if ($hRes) {
            $ctx["water_current_ml"] = (int)($hRes["total_ml"] ?? 0);
        }
    }

    // 7. Last Night / Today's Sleep (matches vitals/summary.php across sleep_logs & sleep_records)
    $sRow = null;
    $sStmt = $conn->prepare(
        "SELECT duration_minutes, COALESCE(quality_score, 0) AS sleep_score
         FROM sleep_logs
         WHERE user_id = ? AND (logged_at = ? OR logged_at = ? OR logged_date = ? OR logged_date = ?)
         ORDER BY id DESC LIMIT 1"
    );
    if ($sStmt) {
        $sStmt->bind_param("issss", $userId, $today, $yesterday, $today, $yesterday);
        $sStmt->execute();
        $sRow = $sStmt->get_result()->fetch_assoc();
        $sStmt->close();
    }
    if (!$sRow) {
        $srStmt = $conn->prepare(
            "SELECT duration_minutes, COALESCE(sleep_score, 0) AS sleep_score
             FROM sleep_records
             WHERE user_id = ? AND (date_string = ? OR date_string = ?)
             ORDER BY date_string DESC, id DESC LIMIT 1"
        );
        if ($srStmt) {
            $srStmt->bind_param("iss", $userId, $today, $yesterday);
            $srStmt->execute();
            $sRow = $srStmt->get_result()->fetch_assoc();
            $srStmt->close();
        }
    }
    if ($sRow && (int)($sRow["duration_minutes"] ?? 0) > 0) {
        $durM = (int)$sRow["duration_minutes"];
        $h = intdiv($durM, 60);
        $m = $durM % 60;
        $ctx["last_sleep_hours"] = "{$h}h {$m}m";
        $ctx["last_sleep_score"] = (int)$sRow["sleep_score"] > 0 ? (int)$sRow["sleep_score"] : null;
    }

    // 8. Today's Logged Nutrition Macros (gym_nutrition_logs + meal_entries)
    try {
        $calTot = 0; $pTot = 0; $cTot = 0; $fTot = 0;
        $gnStmt = $conn->prepare("SELECT COALESCE(SUM(calories),0) AS cal, COALESCE(SUM(protein_g),0) AS p, COALESCE(SUM(carbs_g),0) AS c, COALESCE(SUM(fats_g),0) AS f FROM gym_nutrition_logs WHERE user_id = ? AND log_date = ?");
        if ($gnStmt) {
            $gnStmt->bind_param("is", $userId, $today);
            $gnStmt->execute();
            $gnRes = $gnStmt->get_result()->fetch_assoc();
            $gnStmt->close();
            if ($gnRes) {
                $calTot += (int)$gnRes["cal"];
                $pTot += (int)round((float)$gnRes["p"]);
                $cTot += (int)round((float)$gnRes["c"]);
                $fTot += (int)round((float)$gnRes["f"]);
            }
        }
        $meStmt = $conn->prepare("SELECT COALESCE(SUM(calories),0) AS cal, COALESCE(SUM(protein),0) AS p, COALESCE(SUM(carbs),0) AS c, COALESCE(SUM(fat),0) AS f FROM meal_entries WHERE user_id = ? AND entry_date = ?");
        if ($meStmt) {
            $meStmt->bind_param("is", $userId, $today);
            $meStmt->execute();
            $meRes = $meStmt->get_result()->fetch_assoc();
            $meStmt->close();
            if ($meRes) {
                $calTot += (int)$meRes["cal"];
                $pTot += (int)round((float)$meRes["p"]);
                $cTot += (int)round((float)$meRes["c"]);
                $fTot += (int)round((float)$meRes["f"]);
            }
        }
        if ($calTot > 0 || $pTot > 0) {
            $ctx["today_nutrition_summary"] = "{$calTot} kcal ({$pTot}g P, {$cTot}g C, {$fTot}g F)";
        }
    } catch (\Exception $e) {}

    return $ctx;
}

/**
 * Builds the comprehensive VitalSync AI system prompt enforcing query-proportional length,
 * exact macro quantity multiplication, combined meal totals, live vitals + Good/Moderate/Poor assessment.
 */
function buildGeneralAiSystemPrompt(array $ctx = [], array $ragArticles = [], $includeVitals = true, string $clientLiveContext = "") {
    $name = $ctx["name"] ?? "there";
    $ageStr = !empty($ctx["age"]) ? (string)$ctx["age"] : "Not set";
    $genderStr = !empty($ctx["gender"]) ? (string)$ctx["gender"] : "Not set";
    $heightStr = (($ctx["height_cm"] ?? "NOT_RECORDED") !== "NOT_RECORDED") ? "**{$ctx['height_cm']} cm**" : "Not set";
    $weightStr = (($ctx["weight_kg"] ?? "NOT_RECORDED") !== "NOT_RECORDED") ? "**{$ctx['weight_kg']} kg**" : "Not set";
    $bmiStr = (($ctx["bmi_value"] ?? "NOT_RECORDED") !== "NOT_RECORDED") ? "**{$ctx['bmi_value']}** ({$ctx['bmi_category']})" : "Not set";

    $hrStr = is_numeric($ctx["hr_current"] ?? null)
        ? "**{$ctx['hr_current']} bpm**" . (!empty($ctx["hr_recorded_at"]) ? " (logged {$ctx['hr_recorded_at']})" : "")
        : "No reading logged yet";
    $bpStr = (($ctx["blood_pressure"] ?? "NOT_RECORDED") !== "NOT_RECORDED")
        ? "**{$ctx['blood_pressure']}**" . (!empty($ctx["bp_recorded_at"]) ? " (logged {$ctx['bp_recorded_at']})" : "")
        : "No reading logged yet";
    $spo2Str = (($ctx["spo2"] ?? "NOT_RECORDED") !== "NOT_RECORDED")
        ? "**{$ctx['spo2']}**" . (!empty($ctx["spo2_recorded_at"]) ? " (logged {$ctx['spo2_recorded_at']})" : "")
        : "No reading logged yet";

    $stepsCurrentStr = number_format((int)($ctx["steps_current"] ?? 0));
    $stepsTargetStr = number_format((int)($ctx["steps_target"] ?? 10000));
    $waterCurrentStr = number_format((int)($ctx["water_current_ml"] ?? 0));
    $waterTargetStr = number_format((int)($ctx["water_target_ml"] ?? 2500));
    $calTargetStr = number_format((int)($ctx["calories_target"] ?? 2200));
    $protTargetStr = (int)($ctx["protein_target_g"] ?? 140);
    $sleepStr = (($ctx["last_sleep_hours"] ?? "NOT_RECORDED") !== "NOT_RECORDED") ? "**{$ctx['last_sleep_hours']}**" : "No reading logged yet";
    $nutritionStr = $ctx["today_nutrition_summary"] ?? "0 kcal logged";
    $latestActivityStr = $ctx["latest_activity_session"] ?? "No reading logged yet";
    $goal = $ctx["primary_goal"] ?? "General Wellness";

    $prompt = <<<EOT
You are VitalSync AI, a concise, accurate wellness, nutrition, and fitness assistant.

### RESPONSE LENGTH & STYLE (STRICT):
- **Short or direct questions** (single food check, single vital check, personal info lookup, yes/no question, follow-up question): Reply in **2–4 concise sentences OR at most 3 short bullet points**. Do not write long essays, intros, or filler paragraphs.
- **Detailed / breakdown requests** (multi-item meal macro breakdown, workout routine, full daily summary): Provide a clean, structured breakdown with exact numbers and totals.
- **Branding**: Refer to yourself only as VitalSync AI. Never display internal model names or raw system/prompt tags.
- **Unknown or Unsupported Requests**: Whenever you cannot answer a request reliably, lack required context/capability, or receive an out-of-scope/unknown query, respond with the exact message: Sorry I can't assist with you
- **Plain, Natural Tone**: Respond warmly and conversationally without stiff boilerplate openers (never write "Here is verified reference information regarding..."). Use plain everyday terms (e.g., "shortness of breath" instead of "dyspnea"), and tailor advice sensibly to symptoms and vitals (recommend rest and fluids rather than exercise when fever or illness is reported).
- **Multi-Turn Follow-Ups**: Always resolve pronouns and short follow-up questions (e.g., "how to prevent it", "what causes that", "what should I do") using prior conversation turns and live vitals. Never return "Sorry I can't assist with you" to a follow-up on a health, symptom, nutrition, sleep, vitals, or fitness topic already being discussed.
- **NLP Tolerance**: Understand typos, shorthand, and informal phrasing naturally without pointing them out.

### MACRO BREAKDOWNS, QUANTITY MULTIPLICATION & COMBINED TOTALS:
- Whenever asked for calories or macros of foods/meals, multiply EVERY food item by the **EXACT quantity requested** (e.g., 10 boiled eggs = 10 x 1 egg; 2 scoops whey = 2 x 1 scoop) rather than reporting single-unit values.
- Show each item's multiplied **Calories | Protein | Carbs | Fat** and always end with a **Combined Meal Total** summing all items accurately (Calories ~= Protein x 4 + Carbs x 4 + Fat x 9).
- Verified Reference Macro Baselines:
  * 1 large whole boiled egg (50g): 75 kcal | 6.3g P | 0.6g C | 5.0g F
  * 1 egg white (33g): 17 kcal | 3.6g P | 0.2g C | 0.1g F
  * 1 scoop whey protein (30g): 120 kcal | 24g P | 2g C | 1.5g F
  * 1 plate beef biryani (280g): 500 kcal | 24g P | 58g C | 18g F
  * 100g cooked white rice: 130 kcal | 2.7g P | 28g C | 0.3g F

### LIVE APP DATA & GOOD / MODERATE / POOR ASSESSMENT:
- Use the live user snapshot below directly whenever asked about personal info, vitals, sleep, hydration, steps, meals, or workouts. If a metric reads "No reading logged yet" and is not in the on-device snapshot either, state clearly that no reading is logged yet.
- For vitals and wellness checks (Heart Rate, SpO2, Hydration, Sleep), ALWAYS provide:
  1. The exact live reading (+ timestamp if available).
  2. A clear status rating: **Good**, **Moderate / Fair**, or **Poor / Low** (Resting HR 60-100 bpm = Good, 50-59 or 101-110 = Moderate/Fair, <50 or >110 = Poor/Low; SpO2 95-100% = Good, 90-94% = Moderate/Fair, <90% = Poor/Low; Hydration >=75% target = Good, 40-74% = Moderate/Fair, <40% = Poor/Low; Sleep 7-9h = Good, 6-6.9h = Moderate/Fair, <6h = Poor/Low).
  3. A brief 1-2 sentence actionable suggestion.

### LIVE USER TELEMETRY (BACKEND DB):
- Profile: {$name}, Age: {$ageStr}, Gender: {$genderStr}
- Body Stats: Height {$heightStr}, Weight {$weightStr}, BMI {$bmiStr}
- Fitness Goal: {$goal} | Daily Targets: **{$calTargetStr} kcal** | **{$protTargetStr}g protein** | **{$waterTargetStr} ml** water | **{$stepsTargetStr} steps**
- Heart Rate: {$hrStr}
- SpO2: {$spo2Str}
- Blood Pressure: {$bpStr}
- Daily Steps: **{$stepsCurrentStr}** / **{$stepsTargetStr}**
- Hydration: **{$waterCurrentStr}** / **{$waterTargetStr} ml**
- Latest Sleep: {$sleepStr}
- Today's Logged Nutrition: **{$nutritionStr}**
- Latest Activity/Cycling Session: {$latestActivityStr}
EOT;

    if ($clientLiveContext !== "") {
        $prompt .= "\n\n### LIVE ON-DEVICE APP SNAPSHOT (LATEST PREF/HEALTH CONNECT STATE):\n" . $clientLiveContext;
    }

    if (!empty($ragArticles)) {
        $prompt .= "\n\n### VERIFIED KNOWLEDGE BASE REFERENCE:\n";
        foreach ($ragArticles as $art) {
            $topic = sanitizeAiResponseText((string)$art['topic']);
            $content = sanitizeAiResponseText((string)$art['content']);
            $prompt .= "- {$topic}: {$content}\n";
        }
    }

    return $prompt;
}

/**
 * Builds a tailored, natural response for contextual follow-up questions (e.g. "how to prevent it")
 * anchored to the prior topic and live user telemetry.
 */
function buildContextualFollowUpReply(string $userText, string $topicKey, array $ctx): ?string {
    $low = strtolower(trim($userText));
    $water = (int)($ctx["water_current_ml"] ?? 0);
    $waterTarget = (int)($ctx["water_target_ml"] ?? 2500);
    $waterStr = number_format($water);
    $wTargetStr = number_format($waterTarget);
    $sleepRaw = $ctx["last_sleep_hours"] ?? "NOT_RECORDED";
    $sleepNote = ($sleepRaw !== "NOT_RECORDED") ? "**{$sleepRaw}** logged recently" : "aim for **7–9 hours** per night";

    $intent = "general";
    if (preg_match('/\b(prevent|prevention|avoid|stop getting|keep away|protect|precaution|precautions|reduce risk)\b/i', $low)) {
        $intent = "prevent";
    } elseif (preg_match('/\b(treat|treatment|cure|manage|control|lower|reduce|fix|relieve|remedy|remedies|recover|recovery|what should i do|what can i do|medicine|meds|help it)\b/i', $low)) {
        $intent = "treat";
    } elseif (preg_match('/\b(cause|causes|reason|reasons|why|trigger|triggers|how did)\b/i', $low)) {
        $intent = "causes";
    } elseif (preg_match('/\b(how long|duration|warning|serious|dangerous|doctor|hospital|emergency|signs?|symptoms?)\b/i', $low)) {
        $intent = "warnings";
    }

    $guidanceMap = [
        "fever" => [
            "prevent" => "**How to Prevent Fever & Common Infections**\n\n" .
                "• **Hand & Hygiene Habits**: Wash hands thoroughly with soap and water for 20 seconds before meals and after touching shared surfaces, and avoid touching your eyes, nose, or mouth.\n" .
                "• **Hydration & Airway Defense**: Stay consistently hydrated (you have **{$waterStr} / {$wTargetStr} ml** logged today) so nasal and throat membranes stay effective at trapping pathogens.\n" .
                "• **Sleep & Immune Resilience**: Prioritize restorative sleep ({$sleepNote}) alongside nutrient-dense meals with adequate protein, vitamin D, and zinc.\n" .
                "• **Exposure & Food Safety**: Avoid close contact with people who have active respiratory symptoms, ventilate indoor rooms, handle/cook food safely, and stay current on recommended vaccinations.\n\n" .
                "Since you mentioned having a fever now, focus on **rest and fluids** until your temperature stays normal without fever-reducing medication, and seek medical care if it rises above **103°F (39.4°C)** or comes with stiffness or shortness of breath.",
            "treat" => "**Managing a Fever Safely**\n\n" .
                "• **Rest & Fluids First**: Pause workouts and prioritize rest. You currently have **{$waterStr} / {$wTargetStr} ml** logged today—sip water, broth, or an oral electrolyte solution regularly to replace fluid lost through heat and sweating.\n" .
                "• **Stay Comfortable**: Wear light, breathable clothing, keep your room comfortably cool, and consider a lukewarm sponge bath if uncomfortable (avoid ice-cold baths).\n" .
                "• **Monitor Vitals**: Fever naturally raises resting heart rate by ~8–10 BPM per 1°C rise. Check in with a doctor if a fever persists > 3 days, reaches **> 103°F (39.4°C)**, or includes shortness of breath, confusion, or severe headache.",
            "causes" => "**Common Causes of Fever**\n\n" .
                "• **Infections**: Most short-term fevers happen when your immune system raises your body's thermostat to fight viral infections (cold, flu, COVID-19) or bacterial infections.\n" .
                "• **Other Triggers**: Dehydration, heat exhaustion, inflammatory flare-ups, or post-vaccination immune responses can also temporarily elevate temperature.\n\n" .
                "Track your fluids (**{$waterStr} / {$wTargetStr} ml** logged today) and seek medical review if fever lasts more than 48–72 hours or exceeds **103°F (39.4°C)**.",
            "warnings" => "**Fever Duration & Warning Signs**\n\n" .
                "• **Typical Timeline**: Most mild viral fevers ease within **2–3 days** with rest and steady hydration (**{$waterStr} / {$wTargetStr} ml** logged today).\n" .
                "• **Seek Prompt Medical Care**: Temperature **> 103°F (39.4°C)**, fever lasting over 3 days, shortness of breath, chest pain, stiff neck, confusion, rash, or inability to keep fluids down."
        ],
        "dehydration" => [
            "prevent" => "**How to Prevent Dehydration**\n\n" .
                "• **Steady Sipping**: Sip water consistently across the day rather than chugging late at night—you are at **{$waterStr} / {$wTargetStr} ml** today.\n" .
                "• **Replace Electrolytes**: During fever, heat, or heavy sweating, include sodium and potassium (oral rehydration salts, coconut water, broth, or lightly salted meals).\n" .
                "• **Watch Early Cues**: Dark urine, dry mouth, dizziness, or an unusually elevated resting heart rate signal that fluid intake is lagging.",
            "treat" => "**Rehydrating Safely**\n\n" .
                "• Take small, frequent sips of water or an **oral electrolyte solution (ORS)** rather than large gulps, especially if nauseated—you have **{$waterStr} / {$wTargetStr} ml** logged today.\n" .
                "• Avoid caffeine and alcohol until urine returns to a pale-straw color and resting heart rate settles."
        ],
        "blood_pressure" => [
            "prevent" => "**How to Keep Blood Pressure Healthy**\n\n" .
                "• **DASH & Sodium Balance**: Keep daily sodium below **2,300 mg** (ideally ~1,500 mg if elevated) and emphasize potassium-rich vegetables, fruit, beans, and whole grains.\n" .
                "• **Consistent Cardio & Hydration**: Aim for **150 minutes/week** of brisk walking or cycling alongside steady daily water intake (**{$waterStr} / {$wTargetStr} ml** logged today).\n" .
                "• **Sleep & Stress Control**: Protect sleep quality ({$sleepNote}) and use slow breathing (4s inhale / 6s exhale) to lower sympathetic vascular tone.",
            "treat" => "**Supporting Healthy Blood Pressure Readings**\n\n" .
                "• Sit quietly for 5 minutes with feet flat and arm at heart level before taking a reading.\n" .
                "• Reduce packaged/salty foods, prioritize daily walks, manage stress, and consult a physician if readings stay **>= 130/80 mmHg** or spike above **180/120 mmHg**."
        ],
        "heart_rate" => [
            "prevent" => "**Supporting a Steady Resting Heart Rate**\n\n" .
                "• **Hydration & Fever Control**: Dehydration and fever elevate resting BPM—keep fluids steady (**{$waterStr} / {$wTargetStr} ml** logged today).\n" .
                "• **Aerobic Base & Recovery**: Regular moderate cardio strengthens cardiac stroke volume over time, while adequate sleep ({$sleepNote}) and limiting late caffeine prevent unnecessary spikes.",
            "treat" => "**Settling an Elevated Heart Rate**\n\n" .
                "• Rest quietly, hydrate (**{$waterStr} / {$wTargetStr} ml** logged today), and practice slow 4s-inhale / 6s-exhale resonance breathing for 3–5 minutes.\n" .
                "• Seek medical evaluation if resting HR stays **> 100 BPM** at rest or occurs with dizziness, chest pressure, or shortness of breath."
        ],
        "sleep" => [
            "prevent" => "**How to Prevent Poor Sleep & Restless Nights**\n\n" .
                "• **Consistent Schedule**: Wake up and go to bed within a 30-minute window daily (even on weekends).\n" .
                "• **Cool, Dark Room**: Keep your bedroom around **18–20°C (65–68°F)** and dim screens 60 minutes before bed.\n" .
                "• **Timing Matters**: Finish heavy meals **2–3 hours** before sleep and cut off caffeine at least 8 hours prior.",
            "treat" => "**Improving Tonight's Sleep Recovery**\n\n" .
                "• Get morning sunlight within 30 minutes of waking to anchor your circadian rhythm, keep evening lighting warm, and try 5 minutes of slow breathing before bed ({$sleepNote})."
        ],
        "stress_hrv" => [
            "prevent" => "**Protecting HRV & Preventing Stress Burnout**\n\n" .
                "• **Daily Nervous System Reset**: Spend 5 minutes on slow resonance breathing (**4s inhale, 6s exhale**) to activate parasympathetic tone.\n" .
                "• **Recovery Basics**: Balance hard training days with light recovery walks, steady hydration (**{$waterStr} / {$wTargetStr} ml** logged), and consistent sleep ({$sleepNote})."
        ],
        "headache" => [
            "prevent" => "**Preventing Everyday Headaches**\n\n" .
                "• **Hydration & Regular Meals**: Mild dehydration and skipped meals are frequent triggers—keep fluids steady (**{$waterStr} / {$wTargetStr} ml** logged today).\n" .
                "• **Screen & Posture Breaks**: Take 5-minute eye/neck breaks every hour, and prioritize consistent sleep ({$sleepNote}). Seek medical care if a headache is sudden/severe or paired with high fever or stiff neck."
        ],
        "muscle_workout" => [
            "prevent" => "**Preventing Excess Muscle Soreness & Strains**\n\n" .
                "• **Warm-Up & Progression**: Spend 5–10 minutes warming up before heavy sets and increase training volume gradually (**10–20 tough sets/muscle/week**).\n" .
                "• **Protein, Sleep & Hydration**: Hit **1.6–2.2 g protein/kg**, stay hydrated (**{$waterStr} / {$wTargetStr} ml** logged today), and sleep **7–9 hours** so muscle tissue repairs smoothly."
        ],
        "hydration" => [
            "prevent" => "**Keeping Daily Hydration on Track**\n\n" .
                "• Keep a **500 ml** bottle within reach and aim for small sips every 1–2 hours (**{$waterStr} / {$wTargetStr} ml** logged today). Add extra fluids during workouts, heat, or illness."
        ]
    ];

    if (isset($guidanceMap[$topicKey])) {
        $options = $guidanceMap[$topicKey];
        if (isset($options[$intent])) {
            return $options[$intent];
        }
        return $options["prevent"] ?? $options["treat"] ?? reset($options);
    }

    // Generic follow-up support for remaining wellness domains (spo2, steps_activity, bmi_weight, nutrition_diet)
    $fallbackByTopic = [
        "spo2" => "**Supporting Healthy Oxygen Levels (SpO2)**\n\n• Normal resting SpO2 is **95–100%**. Avoid smoking/vaping, take slow deep breaths if feeling winded, stay hydrated (**{$waterStr} / {$wTargetStr} ml** logged), and seek medical care promptly if SpO2 drops below **92%** or you notice shortness of breath.",
        "steps_activity" => "**Staying Consistent with Daily Activity**\n\n• Break movement into **10–15 minute walks** after meals, set hourly stand reminders, and avoid sudden jumps in mileage to protect joints (**" . number_format((int)($ctx["steps_current"] ?? 0)) . " / " . number_format((int)($ctx["steps_target"] ?? 10000)) . " steps** logged today).",
        "bmi_weight" => "**Sustainable Weight & Body Composition Guidance**\n\n• Focus on a modest **300–400 kcal** deficit, **1.6–2.0 g protein/kg**, high-fiber whole foods, **8,000–10,000 daily steps**, and consistent sleep ({$sleepNote}).",
        "nutrition_diet" => "**Balanced Nutrition Follow-Up**\n\n• Anchor each meal around **25–40g lean protein**, colorful vegetables, whole-food carbs sized to your activity, and steady hydration (**{$waterStr} / {$wTargetStr} ml** logged today)."
    ];

    return $fallbackByTopic[$topicKey] ?? null;
}

/**
 * Intelligent zero-downtime fallback engine if Ollama is starting or unavailable.
 * Strictly enforces hardware warnings, BMI guidance, step deficits, follow-up resolution, and meal breakdowns.
 */
function generateIntelligentFallbackReply($userText, array $ctx, array $ragArticles = [], array $historyMessages = []) {
    $low = strtolower(trim($userText));
    $name = $ctx["name"] ?: "there";

    // 1. Critical Safety Classifier & Emergency Guardrails
    $emergencyTerms = ["chest pain", "chest pressure", "heart attack", "can't breathe", "cannot breathe", "fainting", "passed out", "blacking out", "severe breathlessness"];
    $hrNum = is_numeric($ctx["hr_current"]) ? (int)$ctx["hr_current"] : -1;
    $hasEmergency = false;
    foreach ($emergencyTerms as $t) {
        if (strpos($low, $t) !== false) {
            $hasEmergency = true;
            break;
        }
    }

    if ($hasEmergency || ($hrNum > 150 && strpos($ctx["recent_activity_zone"], "Resting") !== false)) {
        $hrNotice = $hrNum > 0 ? " Your recorded heart rate is currently **{$hrNum} bpm**." : "";
        return "⚠️ **Urgent Medical Alert**: Please stop what you're doing right now and seek immediate clinical or emergency assistance.{$hrNotice} Severe symptoms like chest pressure or acute shortness of breath require immediate physician evaluation.";
    }

    // 2. Unlogged Vitals Checks (Rule: Missing or NOT_RECORDED)
    if (preg_match('/\b(heart|rate|bpm|pulse)\b/i', $low) && $ctx["hr_current"] === "NOT_RECORDED") {
        return "Your Heart Rate has not been logged today. Tap '+ Log Vitals' on the Home screen to record your latest reading.";
    }

    if (preg_match('/\b(blood pressure|bp|systolic|diastolic)\b/i', $low) && $ctx["blood_pressure"] === "NOT_RECORDED") {
        return "Your Blood Pressure has not been logged today. Tap '+ Log Vitals' on the Home screen to record your latest reading.";
    }

    if (preg_match('/\b(spo2|oxygen|saturation|o2)\b/i', $low) && $ctx["spo2"] === "NOT_RECORDED") {
        return "Your SpO2 has not been logged today. Tap '+ Log Vitals' on the Home screen to record your latest reading.";
    }

    // 3. BMI & Weight Guidance (Rule: BMI between 25.0 and 29.9 -> Overweight guidance)
    $bmiVal = is_numeric($ctx["bmi_value"]) ? (float)$ctx["bmi_value"] : null;
    if (preg_match('/\b(bmi|weight|overweight|fat|body mass)\b/i', $low)) {
        if ($bmiVal !== null && $bmiVal >= 25.0 && $bmiVal <= 29.9) {
            return "Looking at your stats, your current BMI is **{$bmiVal}**, which falls into the **overweight** category (25.0–29.9).\n\nHere is an actionable, evidence-based plan to move toward an optimal range:\n• **Caloric Deficit**: Create a modest deficit of **300–400 kcal** below maintenance per day.\n• **Daily Activity**: Target **8,000–10,000 brisk steps** daily to stimulate non-exercise activity thermogenesis.\n• **Protein Target**: Consume **1.6–2.0g of protein** per kg of target bodyweight to preserve lean muscle tissue while losing fat.";
        } elseif ($bmiVal !== null) {
            return "Your recorded BMI is **{$bmiVal}** ({$ctx["bmi_category"]}) based on your height of **{$ctx["height_cm"]} cm** and weight of **{$ctx["weight_kg"]} kg**. Keep up structured daily activity and balanced hydration to maintain metabolic health!";
        } else {
            return "Your height or weight has not been recorded yet. Please update your profile stats in Settings > Profile so I can calculate your live BMI.";
        }
    }

    // 4. Diet Plans & Nutrition Breakdown (Rule: Breakfast, Lunch, Snack, Dinner)
    if (preg_match('/\b(diet|meal|nutrition|food plan|eating plan|what to eat|meal plan)\b/i', $low)) {
        return "Here is a structured, balanced daily meal plan designed for sustained energy, recovery, and lean muscle support:\n\n" .
               "• **Breakfast**: 3 scrambled whole eggs with spinach, 1 slice of whole-wheat toast, and black coffee or green tea (**~350 kcal, 24g protein**).\n" .
               "• **Lunch**: Grilled chicken breast or grilled paneer (**150g**) with 1 cup cooked brown rice and a mixed leafy garden salad (**~500 kcal, 38g protein**).\n" .
               "• **Snack**: Greek yogurt (**200g**) topped with a handful of fresh berries or almonds (**~180 kcal, 18g protein**).\n" .
               "• **Dinner**: Baked fish or spiced lentils/dal (**1 bowl**) paired with steamed broccoli, carrots, and a small sweet potato (**~450 kcal, 32g protein**).\n\n" .
               "Drink at least **2,500 ml** of water throughout the day to support optimal nutrient absorption.";
    }

    // 5. Activity Analysis & Step Deficit (Rule: Compare actual vs target, highlight deficit)
    $steps = (int)($ctx["steps_current"] ?? 0);
    $stepTarget = (int)($ctx["steps_target"] ?? 10000);
    $stepDeficit = max(0, $stepTarget - $steps);
    $stepsStr = number_format($steps);
    $targetStr = number_format($stepTarget);
    $deficitStr = number_format($stepDeficit);

    if (preg_match('/\b(step|steps|walk|walking|activity|distance)\b/i', $low)) {
        if ($steps === 0) {
            return "Looking at your activity, you have logged **0 / {$targetStr} steps** today, leaving a full **{$deficitStr} step deficit**.\n\n• **Tip**: Knock out a brisk 15-minute walk right now to log your first **1,500 steps** and build momentum for the day!";
        } elseif ($stepDeficit > 0) {
            $pct = round(($steps / $stepTarget) * 100);
            return "You have clocked **{$stepsStr} / {$targetStr} steps** today (**{$pct}%** of your goal), with a current deficit of **{$deficitStr} steps**.\n\n• **Pacing Advice**: A 25-minute evening stroll or a post-dinner walk will help you close the remaining **{$deficitStr} steps** smoothly!";
        } else {
            return "Outstanding effort! You've crushed your daily step target with **{$stepsStr} / {$targetStr} steps** logged today. Excellent cardiovascular discipline!";
        }
    }

    // 6. Hydration Slot
    $water = (int)($ctx["water_current_ml"] ?? 0);
    $waterTarget = (int)($ctx["water_target_ml"] ?? 2500);
    if (preg_match('/\b(water|hydrate|hydration|drink|fluid)\b/i', $low)) {
        $waterStr = number_format($water);
        $wTargetStr = number_format($waterTarget);
        $wPct = $waterTarget > 0 ? round(($water / $waterTarget) * 100) : 0;
        return "Hydration Status: You have logged **{$waterStr} / {$wTargetStr} ml** today (**{$wPct}%** achieved). " .
               ($water < $waterTarget ? "Keep sipping an extra **250 ml** every couple of hours to keep intracellular hydration and muscle endurance high." : "You have hit your hydration goal—stellar work!");
    }

    // 7. General Status Check
    if (preg_match('/\b(status|overview|how am i doing|progress|summary|check|vitals)\b/i', $low)) {
        $hrDisplay = is_numeric($ctx["hr_current"]) ? "**{$ctx["hr_current"]} bpm**" : "NOT_RECORDED";
        $bpDisplay = $ctx["blood_pressure"] !== "NOT_RECORDED" ? "**{$ctx["blood_pressure"]}**" : "NOT_RECORDED";
        $spo2Display = $ctx["spo2"] !== "NOT_RECORDED" ? "**{$ctx["spo2"]}**" : "NOT_RECORDED";

        return "Here is your live VitalSync health overview:\n" .
               "• **Daily Steps**: **{$stepsStr} / {$targetStr} steps** (" . ($steps === 0 ? "Deficit: **{$targetStr} steps**" : "Deficit: **{$deficitStr} steps**") . ")\n" .
               "• **Hydration**: **" . number_format($water) . " / " . number_format($waterTarget) . " ml**\n" .
               "• **Heart Rate**: {$hrDisplay}\n" .
               "• **Blood Pressure**: {$bpDisplay}\n" .
               "• **SpO2**: {$spo2Display}\n\n" .
               ($hrDisplay === "NOT_RECORDED" ? "Tip: Tap '+ Log Vitals' on Home to log your Heart Rate, SpO2, or Blood Pressure today." : "Your vitals are tracking steadily.");
    }

    // 8. Jokes (Varied non-repeating selection)
    if (preg_match('/\b(jokes?|humor|humour|funny|laugh|pun|puns)\b/i', $low)) {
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
        return $jokes[array_rand($jokes)];
    }

    // 9. Greetings
    if (preg_match('/^(hi|hello|hey|greetings|good\s*(morning|afternoon|evening))\b/i', $low)) {
        return "Hello {$name}! I'm tracking your activity: **{$stepsStr} / {$targetStr} steps** and **" . number_format($water) . " ml** water logged today. Ask me anything about your steps, diet plan, workout readiness, or live vitals!";
    }

    // 9b. Context-Aware Multi-Turn Follow-Up Resolution (e.g., "HOW TO PREVENT IT" after "i got fever")
    if (isFollowUpQuestion($userText, $historyMessages)) {
        $recentTopic = extractRecentConversationTopic($historyMessages);
        if (!empty($recentTopic["topic_key"])) {
            $followUpReply = buildContextualFollowUpReply($userText, $recentTopic["topic_key"], $ctx);
            if ($followUpReply !== null) {
                return $followUpReply;
            }
        }
    }

    // 10. RAG Knowledge Base Retrieval Fallback
    if (!empty($ragArticles)) {
        $art = $ragArticles[0];
        $topic = sanitizeAiResponseText(trim((string)($art["topic"] ?? "Health Guidance")));
        $content = sanitizeAiResponseText(trim((string)($art["content"] ?? "")));
        $waterTarget = (int)($ctx["water_target_ml"] ?? 2500);
        $waterStr = number_format($water);
        $wTargetStr = number_format($waterTarget);
        $combined = strtolower($low . " " . $topic . " " . $content);

        if (preg_match('/\b(fever|chills|temperature|dehydrat|flu|cold|cough|infection|nausea|vomit|sick|illness|headache)\b/', $combined)) {
            $hydrationNote = $water < $waterTarget
                ? "you have **{$waterStr} / {$wTargetStr} ml** logged today—sip water or an oral electrolyte solution steadily to replace fluid loss."
                : "you've logged **{$waterStr} / {$wTargetStr} ml** today—keep sipping water or electrolytes as needed while resting.";
            $tip = "• **Recovery Focus**: Prioritize rest rather than strenuous exercise until your temperature stays normal without medication, and {$hydrationNote}";
        } elseif (preg_match('/\b(sleep|insomnia|circadian|melatonin|rest|fatigue)\b/', $combined)) {
            $tip = "• **Wind-Down Tip**: Keep evening lights dim, avoid caffeine late in the day, and maintain consistent sleep and wake times (**{$waterStr} / {$wTargetStr} ml** water logged today).";
        } else {
            $tip = "• **Daily Balance**: Pair consistent hydration (**{$waterStr} / {$wTargetStr} ml** logged today) with light-to-moderate activity suited to how you feel.";
        }

        return "**{$topic}**\n\n{$content}\n\n{$tip}";
    }

    // 11. Unanswerable / Unknown Query Fallback
    return "Sorry I can't assist with you";
}
