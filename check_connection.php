<?php
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With, X-Tunnel-Skip-Anti-Abuse");
header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
header("Content-Type: application/json; charset=utf-8");

if (($_SERVER["REQUEST_METHOD"] ?? "") === "OPTIONS") {
    http_response_code(200);
    exit();
}

$serverIp = $_SERVER["SERVER_ADDR"] ?? gethostbyname(gethostname());
$dbOnline = false;
$dbError = null;

$mysqli = mysqli_init();
if ($mysqli) {
    $mysqli->options(MYSQLI_OPT_CONNECT_TIMEOUT, 2);
    try {
        if (@$mysqli->real_connect("localhost", "root", "", "vitalsync") || @$mysqli->real_connect("localhost", "root", "", "vitalsync_db")) {
            $res = @$mysqli->query("SELECT 1");
            if ($res) {
                $dbOnline = true;
                $res->free();
            }
            $mysqli->close();
        } else {
            $dbError = $mysqli->connect_error ?: "Unable to connect to MySQL on localhost:3306";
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
