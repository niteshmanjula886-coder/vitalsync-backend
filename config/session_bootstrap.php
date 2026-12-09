<?php

if (!function_exists("sendVitalSyncCorsHeaders")) {
    /**
     * Emits CORS headers compatible with credentialed browser requests (cookies/PHPSESSID)
     * across localhost, LAN IP, and HTTPS tunnel origins.
     */
    function sendVitalSyncCorsHeaders(string $methods = "GET, POST, PUT, DELETE, OPTIONS"): void {
        if (headers_sent()) {
            return;
        }
        $origin = trim((string)($_SERVER["HTTP_ORIGIN"] ?? ""));
        if ($origin !== "") {
            header("Access-Control-Allow-Origin: " . $origin);
            header("Vary: Origin");
            header("Access-Control-Allow-Credentials: true");
        } else {
            header("Access-Control-Allow-Origin: *");
        }
        header("Access-Control-Allow-Methods: " . $methods);
        header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With, X-Tunnel-Skip-Anti-Abuse");
    }
}

if (!function_exists("initPersistentVitalSyncSession")) {
    /**
     * Configures a persistent PHP session (default 7 days = 604800s) with writable save_path,
     * SameSite cookie policy, and sliding expiration refresh on active requests.
     */
    function initPersistentVitalSyncSession(int $ttlSeconds = 604800, bool $closeImmediately = true): void {
        $isHttps = (!empty($_SERVER["HTTPS"]) && strtolower((string)$_SERVER["HTTPS"]) !== "off")
            || (strtolower((string)($_SERVER["HTTP_X_FORWARDED_PROTO"] ?? "")) === "https");
        $originHost = !empty($_SERVER["HTTP_ORIGIN"]) ? (string)(parse_url($_SERVER["HTTP_ORIGIN"], PHP_URL_HOST) ?? "") : "";
        $serverHost = (string)($_SERVER["HTTP_HOST"] ?? "");
        $serverHostOnly = explode(":", $serverHost)[0];
        $isCrossOrigin = ($originHost !== "" && $serverHostOnly !== "" && strcasecmp($originHost, $serverHostOnly) !== 0);

        $sameSite = ($isHttps && $isCrossOrigin) ? "None" : "Lax";
        $secure = ($sameSite === "None") ? true : $isHttps;

        $startedNow = false;
        if (session_status() === PHP_SESSION_NONE && !headers_sent()) {
            $currentSavePath = (string)session_save_path();
            $cleanPath = trim(preg_replace('/^\d+;/', '', $currentSavePath) ?? $currentSavePath);
            if ($cleanPath === "" || !@is_dir($cleanPath) || !@is_writable($cleanPath)) {
                $fallbackDir = dirname(__DIR__) . DIRECTORY_SEPARATOR . "storage" . DIRECTORY_SEPARATOR . "sessions";
                if (!@is_dir($fallbackDir)) {
                    @mkdir($fallbackDir, 0775, true);
                }
                if (@is_dir($fallbackDir) && @is_writable($fallbackDir)) {
                    @session_save_path($fallbackDir);
                }
            }

            @ini_set("session.gc_maxlifetime", (string)$ttlSeconds);
            @ini_set("session.cookie_lifetime", (string)$ttlSeconds);
            @ini_set("session.use_strict_mode", "1");

            @session_set_cookie_params([
                "lifetime" => $ttlSeconds,
                "path" => "/",
                "secure" => $secure,
                "httponly" => true,
                "samesite" => $sameSite
            ]);

            @session_start();
            $startedNow = true;
        }

        if (session_status() === PHP_SESSION_ACTIVE) {
            $_SESSION["last_active"] = time();
            $sid = session_id();
            if (!$startedNow && $sid !== "" && !headers_sent()) {
                @setcookie(session_name(), $sid, [
                    "expires" => time() + $ttlSeconds,
                    "path" => "/",
                    "secure" => $secure,
                    "httponly" => true,
                    "samesite" => $sameSite
                ]);
            }
            if ($closeImmediately) {
                @session_write_close();
            }
        }
    }
}
