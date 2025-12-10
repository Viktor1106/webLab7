<?php
date_default_timezone_set('Europe/Kiev');
// server.php
session_start();

// Встановлюємо заголовки для прийому JSON
header('Content-Type: application/json');

// Отримуємо вхідні дані
$input = json_decode(file_get_contents('php://input'), true);

if (!$input) {
    echo json_encode(['status' => 'error', 'message' => 'No data received']);
    exit;
}

$action = $input['action'] ?? '';

// Ініціалізуємо масиви в сесії, якщо їх ще немає
if (!isset($_SESSION['immediate_logs'])) {
    $_SESSION['immediate_logs'] = [];
}
if (!isset($_SESSION['batch_logs'])) {
    $_SESSION['batch_logs'] = [];
}

// --- ЛОГІКА ---

// 1. Очищення (при натисканні Reload/Start new)
if ($action === 'clear') {
    $_SESSION['immediate_logs'] = [];
    $_SESSION['batch_logs'] = [];
    echo json_encode(['status' => 'cleared']);
    exit;
}

// 2. Спосіб 1: Негайне збереження події (Task 2.b) 
if ($action === 'save_immediate') {
    $eventData = $input['data'];
    
    // Фіксуємо ТОЧНИЙ час сервера з мілісекундами
    $now = new DateTime();
    $serverTime = $now->format('Y-m-d H:i:s.v'); // .v для мілісекунд
    
    // Додаємо серверний час до об'єкта
    $eventData['serverTime'] = $serverTime;
    
    // Зберігаємо в сесії
    $_SESSION['immediate_logs'][] = $eventData;
    
    echo json_encode(['status' => 'saved', 'serverTime' => $serverTime]);
    exit;
}

// 3. Спосіб 2: Збереження акумульованих даних (Task 2.c) [cite: 14]
if ($action === 'save_batch') {
    // Тут ми отримуємо масив даних з LocalStorage
    $batchData = $input['data'];
    
    // Зберігаємо "як є" (можна також додати час отримання пакету)
    $_SESSION['batch_logs'] = $batchData;
    
    echo json_encode(['status' => 'batch_saved']);
    exit;
}

// 4. Отримання всіх даних для звіту (Task 2.d) [cite: 16]
if ($action === 'get_all') {
    echo json_encode([
        'immediate' => $_SESSION['immediate_logs'],
        'batch' => $_SESSION['batch_logs'] // Це те, що прийшло з LocalStorage в кінці
    ]);
    exit;
}
?>