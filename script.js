document.addEventListener("DOMContentLoaded", () => {
    // Елементи DOM
    const btnPlay = document.getElementById('btnPlay');
    const workArea = document.getElementById('workArea');
    const animArea = document.getElementById('animArea');
    const originalContent = document.getElementById('originalContent');
    const btnAction = document.getElementById('btnAction');
    const btnClose = document.getElementById('btnClose');
    const square = document.getElementById('animSquare');
    const msgLog = document.getElementById('msgLog');
    const resultsTable = document.getElementById('resultsTable');
    const resultsBody = document.getElementById('resultsBody');

    // Змінні анімації
    let animationId = null;
    let eventCounter = 0;

    // Координати та рух
    let posX = 0;
    let posY = 0;
    let stepSize = 0;
    let direction = 0;

    // Сховище для LocalStorage (Спосіб 2)
    let localLogAccumulator = [];

    // --- ОБРОБНИКИ ПОДІЙ ---

    btnPlay.addEventListener('click', () => {
        workArea.style.display = 'block';
        originalContent.style.visibility = 'hidden';
        // Прибрано height='0', щоб уникнути зникнення меж контейнера
        resetAnimation();
    });

    btnClose.addEventListener('click', () => {
        stopAnimation();

        // 1. Спосіб 2: Відправляємо акумульовані дані (Task 2.c)
        sendBatchToServer(localLogAccumulator).then(() => {
            // Після того як відправили, завантажуємо звіт з сервера
            loadResultsFromServer();
        });

        workArea.style.display = 'none';
        originalContent.style.visibility = 'visible';
        // Прибрано відновлення height/overflow, оскільки ми їх не змінювали
    });

    btnAction.addEventListener('click', () => {
        const state = btnAction.innerText;
        if (state === 'Start') {
            startAnimation();
            btnAction.innerText = 'Stop';
            logEvent("Start button clicked");
        } else if (state === 'Stop') {
            stopAnimation();
            btnAction.innerText = 'Start';
            logEvent("Stop button clicked");
        } else if (state === 'Reload') {
            resetAnimation();
            btnAction.innerText = 'Start';
            logEvent("Reload button clicked");
        }
    });

    // --- ЛОГІКА АНІМАЦІЇ (Варіант 3) ---

    function resetAnimation() {
        // Очищаємо сервер (сесію) перед новим запуском
        fetch('server.php', {
            method: 'POST',
            body: JSON.stringify({ action: 'clear' })
        }).catch(err => console.log('Clear error:', err));

        // Чекаємо, поки браузер оновить layout, щоб отримати правильні розміри
        setTimeout(() => {
            const areaW = animArea.clientWidth || 300; // Фолбек, якщо розмір ще 0
            const areaH = animArea.clientHeight || 300;

            posX = (areaW / 2) - 5;
            posY = (areaH / 2) - 5;

            square.style.left = posX + 'px';
            square.style.top = posY + 'px';
            square.style.display = 'block';
        }, 10);

        stepSize = 0;
        direction = 0;
        eventCounter = 0;
        localLogAccumulator = [];
        localStorage.removeItem('animEvents_v3');
        btnAction.innerText = 'Start';
    }

    function startAnimation() {
        if (!animationId) {
            animationId = setInterval(moveSquare, 50);
        }
    }

    function stopAnimation() {
        if (animationId) {
            clearInterval(animationId);
            animationId = null;
        }
    }

    function moveSquare() {
        stepSize += 1;
        switch (direction) {
            case 0: posX += stepSize; break; // Right
            case 1: posY += stepSize; break; // Down
            case 2: posX -= stepSize; break; // Left
            case 3: posY -= stepSize; break; // Up
        }
        direction = (direction + 1) % 4;

        square.style.left = posX + 'px';
        square.style.top = posY + 'px';

        logEvent(`Moved: dir=${direction}, step=${stepSize}`);

        // Перевірка меж ПІСЛЯ логування
        checkBoundaries();
    }

    function checkBoundaries() {
        const maxW = animArea.clientWidth;
        const maxH = animArea.clientHeight;
        const sqSize = 10;
        let touched = false;

        // Перевірка на дотик
        if (posX <= 0 || posX + sqSize >= maxW || posY <= 0 || posY + sqSize >= maxH) {
            touched = true;
        }

        // Перевірка на виліт (Task: зупиняє анімацію)
        // Використовуємо трохи більший запас, щоб точно зловити виліт
        if (posX + sqSize < 0 || posX > maxW || posY + sqSize < 0 || posY > maxH) {
            stopAnimation();
            logEvent("EVENT: Square flew out");
            btnAction.innerText = 'Reload';
            return;
        }

        // Дотик (Task 82: стоп зникає, reload з'являється)
        if (touched) {
            logEvent("EVENT: Square touched wall");
            stopAnimation();
            btnAction.innerText = 'Reload';
        }
    }

    // --- ЛОГУВАННЯ ДАНИХ ---

    function logEvent(message) {
        eventCounter++;
        const now = new Date();
        const offsetMs = now.getTimezoneOffset() * 60000;
        // Виправляємо синтаксис (була пропущена крапка з комою і дужка)
        const localISOTime = new Date(now.getTime() - offsetMs).toISOString().slice(0, -1);

        const eventData = {
            id: eventCounter,
            // ВИПРАВЛЕНО: Використовуємо правильну змінну localISOTime
            clientTime: localISOTime,
            msg: message
        };

        // Візуалізація
        msgLog.innerText = `Log #${eventCounter}: ${message}`;

        // Спосіб 1: Негайне відправлення на сервер
        sendImmediateToServer(eventData);

        // Спосіб 2: Акумуляція в LocalStorage
        localLogAccumulator.push(eventData);
        localStorage.setItem('animEvents_v3', JSON.stringify(localLogAccumulator));
    }

    // AJAX для способу 1
    function sendImmediateToServer(data) {
        fetch('server.php', {
            method: 'POST',
            body: JSON.stringify({
                action: 'save_immediate',
                data: data
            })
        }).catch(err => console.error("Server Error:", err));
    }

    // AJAX для способу 2 (в кінці)
    async function sendBatchToServer(allData) {
        return fetch('server.php', {
            method: 'POST',
            body: JSON.stringify({
                action: 'save_batch',
                data: allData
            })
        });
    }

    // --- ОТРИМАННЯ ЗВІТУ І ПОБУДОВА ТАБЛИЦІ ---

    function loadResultsFromServer() {
        fetch('server.php', {
            method: 'POST',
            body: JSON.stringify({ action: 'get_all' })
        })
            .then(response => {
                if (!response.ok) {
                    throw new Error('Network response was not ok');
                }
                return response.json();
            })
            .then(data => {
                const immediate = data.immediate || [];
                const batch = data.batch || [];
                renderTable(immediate, batch);
            })
            .catch(err => {
                console.error("Error loading report:", err);
                resultsBody.innerHTML = `<tr><td colspan="2" style="color:red;">Error loading data: ${err.message}</td></tr>`;
            });
    }

    function renderTable(immediateLogs, batchLogs) {
        resultsTable.style.display = 'table';
        resultsBody.innerHTML = '';

        const maxLen = Math.max(immediateLogs.length, batchLogs.length);

        if (maxLen === 0) {
            resultsBody.innerHTML = '<tr><td colspan="2">No events recorded yet.</td></tr>';
            return;
        }

        for (let i = 0; i < maxLen; i++) {
            const row = document.createElement('tr');

            // Колонка 1: Спосіб 1
            const td1 = document.createElement('td');
            if (immediateLogs[i]) {
                const log = immediateLogs[i];
                const clientTimeStr = formatTime(log.clientTime);
                const serverTimeStr = formatTime(log.serverTime);

                td1.innerHTML = `<b>#${log.id}</b>: ${log.msg}<br>
                                 <small style="color: gray;">Client: ${clientTimeStr}</small><br>
                                 <small style="color: blue;">Server: ${serverTimeStr}</small>`;
            } else {
                td1.innerHTML = '-';
            }

            // Колонка 2: Спосіб 2
            const td2 = document.createElement('td');
            if (batchLogs[i]) {
                const log = batchLogs[i];
                const localTimeStr = formatTime(log.clientTime);

                td2.innerHTML = `<b>#${log.id}</b>: ${log.msg}<br>
                                 <small style="color: gray;">Local: ${localTimeStr}</small>`;
            } else {
                td2.innerHTML = '-';
            }

            row.appendChild(td1);
            row.appendChild(td2);
            resultsBody.appendChild(row);
        }
    }

    // ВИПРАВЛЕНА ФУНКЦІЯ ЧАСУ (з перевіркою на undefined)
    function formatTime(timeStr) {
        if (!timeStr) return 'N/A';

        try {
            if (timeStr.includes('T')) {
                return timeStr.split('T')[1].replace('Z', '');
            }
            if (timeStr.includes(' ')) {
                return timeStr.split(' ')[1];
            }
        } catch (e) {
            return timeStr;
        }
        return timeStr;
    }
});