<?php
header("Content-Type: application/json");

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
  http_response_code(405);
  echo json_encode(["ok" => false]);
  exit;
}

$data = json_decode(file_get_contents("php://input"), true);
$token = is_array($data) && isset($data["token"]) ? $data["token"] : "";
if ($token === "") {
  http_response_code(400);
  echo json_encode(["ok" => false]);
  exit;
}

$payload = http_build_query([
  "secret" => "6LfzND8uAAAAAMrC6XCSNtEH-Wzk7wuyxeQnQ8MP",
  "response" => $token,
  "remoteip" => $_SERVER["REMOTE_ADDR"] ?? ""
]);

$context = stream_context_create([
  "http" => [
    "method" => "POST",
    "header" => "Content-Type: application/x-www-form-urlencoded\r\n",
    "content" => $payload,
    "timeout" => 10
  ]
]);

$result = file_get_contents("https://www.google.com/recaptcha/api/siteverify", false, $context);
$decoded = json_decode($result, true);

if (!empty($decoded["success"])) {
  echo json_encode(["ok" => true]);
  exit;
}

http_response_code(400);
echo json_encode(["ok" => false]);
