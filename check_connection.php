<?php
require_once __DIR__ . "/config/session_bootstrap.php";
sendVitalSyncCorsHeaders("GET, POST, OPTIONS");
initPersistentVitalSyncSession(604800);
if (!headers_sent()) {
    header("Content-Type: application/json; charset=utf-8");
}

if (($_SERVER["REQUEST_METHOD"] ?? "") === "OPTIONS") {
    http_response_code(200);
    exit();
}

$serverIp = $_SERVER["SERVER_ADDR"] ?? gethostbyname(gethostname());
$dbOnline = false;
$dbError = null;

$dbHost = getenv("DB_HOST") ?: "127.0.0.1";
$dbUser = getenv("DB_USER") ?: "root";
$dbPass = getenv("DB_PASS") !== false ? getenv("DB_PASS") : "";
$dbName = getenv("DB_NAME") ?: "vitalsync";

$mysqli = mysqli_init();
if ($mysqli) {
    $mysqli->options(MYSQLI_OPT_CONNECT_TIMEOUT, 2);
    try {
        if (@$mysqli->real_connect($dbHost, $dbUser, $dbPass, $dbName) || @$mysqli->real_connect($dbHost, $dbUser, $dbPass, "vitalsync_db")) {
            $res = @$mysqli->query("SELECT 1");
            if ($res) {
                $dbOnline = true;
                $res->free();
            }
            $mysqli->close();
        } else {
            $dbError = $mysqli->connect_error ?: "Unable to connect to MySQL on {$dbHost}:3306";
        }
    } catch (\Throwable $e) {
        $dbError = $e->getMessage();
    }
} else {
    $dbError = "Failed to initialize mysqli extension";
}

if (!$dbOnline) {
    http_response_code(503);
    echo json_encode([
        "success" => false,
        "status" => "database_offline",
        "database" => "offline",
        "message" => "Apache is online, but MySQL database is unreachable. Start or restart MySQL in XAMPP Control Panel.",
        "detail" => $dbError,
        "server_ip" => $serverIp,
        "timestamp" => date("Y-m-d H:i:s")
    ], JSON_UNESCAPED_SLASHES);
    exit();
}

echo json_encode([
    "success" => true,
    "status" => "online",
    "database" => "online",
    "message" => "VitalSync Backend & MySQL are reachable",
    "server_ip" => $serverIp,
    "timestamp" => date("Y-m-d H:i:s")
], JSON_UNESCAPED_SLASHES);
