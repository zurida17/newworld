// ==================== КОНФИГУРАЦИЯ ====================
const CONFIG = {
    CANVAS_WIDTH: 1200,
    CANVAS_HEIGHT: 800,
    HEX_SIZE: 30,
    GRID_WIDTH: 15,
    GRID_HEIGHT: 10,
    RESOURCES: {
        food: 100,
        gold: 50,
        stone: 50,
        population: 10
    }
};

// ==================== ГЛОБАЛЬНЫЕ ПЕРЕМЕННЫЕ ====================
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
canvas.width = CONFIG.CANVAS_WIDTH;
canvas.height = CONFIG.CANVAS_HEIGHT;

let gameState = {
    playerId: generateId(),
    playerNumber: 0,
    isMyTurn: false,
    gameCode: null,
    opponent: null,
    map: [],
    selectedHex: null,
    selectedUnit: null,
    currentTurn: 1,
    turnPlayer: 1,
    buildings: {
        townhall: { x: 5, y: 5, owner: 0, hp: 100 },
        farm: { x: 4, y: 5, owner: 0, hp: 50 },
        barracks: { x: 6, y: 5, owner: 0, hp: 50 }
    },
    units: [],
    resources: { ...CONFIG.RESOURCES },
    opponent_resources: { ...CONFIG.RESOURCES },
    moveHistory: []
};

// Синхронизация через localStorage вместо WebRTC

// ==================== УТИЛИТЫ ====================
function generateId() {
    return Math.random().toString(36).substr(2, 9);
}

function generateGameCode() {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code = '';
    for (let i = 0; i < 8; i++) {
        code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
}

function hexToPixel(q, r) {
    const size = CONFIG.HEX_SIZE;
    const x = size * (3/2 * q);
    const y = size * (Math.sqrt(3)/2 * q + Math.sqrt(3) * r);
    return { x: x + 600, y: y + 400 };
}

function pixelToHex(px, py) {
    const size = CONFIG.HEX_SIZE;
    const x = px - 600;
    const y = py - 400;
    
    const q = (2/3 * x) / size;
    const r = (-1/3 * x + Math.sqrt(3)/3 * y) / size;
    
    return { q: Math.round(q), r: Math.round(r) };
}

function distance(q1, r1, q2, r2) {
    return (Math.abs(q1 - q2) + Math.abs(q1 + q2 - r1 - r2) + Math.abs(r1 - r2)) / 2;
}

// ==================== ИНИЦИАЛИЗАЦИЯ ====================
function initGame() {
    generateMap();
    createUnits();
    gameState.playerNumber = 1;
    gameState.isMyTurn = true;
    gameState.turnPlayer = 1;
    
    canvas.addEventListener('click', handleCanvasClick);
    canvas.addEventListener('mousemove', handleCanvasMouseMove);
    
    gameState.gameCode = generateGameCode();
    updateUI();
    render();
}

function generateMap() {
    gameState.map = [];
    for (let q = -7; q <= 7; q++) {
        for (let r = -5; r <= 5; r++) {
            gameState.map.push({
                q, r,
                type: Math.random() > 0.7 ? 'forest' : 'grass',
                owner: null,
                unit: null
            });
        }
    }
}

function createUnits() {
    gameState.units = [
        { id: generateId(), type: 'soldier', q: 3, r: 5, owner: 0, hp: 50, moves: 5 },
        { id: generateId(), type: 'archer', q: 4, r: 4, owner: 0, hp: 30, moves: 4 },
    ];
}

// ==================== ОБРАБОТЧИКИ СОБЫТИЙ ====================
function handleCanvasClick(e) {
    if (!gameState.isMyTurn) return;
    
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    const hex = pixelToHex(x, y);
    
    // Проверка наличия юнита на гексе
    const unit = gameState.units.find(u => u.q === hex.q && u.r === hex.r);
    
    if (unit && unit.owner === 0) {
        gameState.selectedUnit = unit;
        gameState.selectedHex = hex;
    } else if (gameState.selectedUnit) {
        moveUnit(gameState.selectedUnit, hex);
    }
    
    render();
}

function handleCanvasMouseMove(e) {
    render();
}

function moveUnit(unit, targetHex) {
    const dist = distance(unit.q, unit.r, targetHex.q, targetHex.r);
    
    if (dist > 0 && dist <= unit.moves) {
        unit.q = targetHex.q;
        unit.r = targetHex.r;
        unit.moves -= dist;
        
        // Проверка боевого взаимодействия
        const enemyUnit = gameState.units.find(u => 
            u.q === unit.q && u.r === unit.r && u.owner !== unit.owner
        );
        
        if (enemyUnit) {
            battle(unit, enemyUnit);
        }
        
        // Отправить ход противнику
        if (window.sendGameMessage) {
            window.sendGameMessage({
                type: 'move',
                unitId: unit.id,
                q: unit.q,
                r: unit.r,
                moves: unit.moves
            });
        }
    }
    
    gameState.selectedUnit = null;
}

function battle(attacker, defender) {
    const attackerDamage = Math.floor(Math.random() * 20) + 10;
    const defenderDamage = Math.floor(Math.random() * 15) + 5;
    
    attacker.hp -= defenderDamage;
    defender.hp -= attackerDamage;
    
    if (attacker.hp <= 0) {
        gameState.units = gameState.units.filter(u => u.id !== attacker.id);
    }
    if (defender.hp <= 0) {
        gameState.units = gameState.units.filter(u => u.id !== defender.id);
    }
}

function selectUnit(type) {
    // Выбрать тип юнита для создания
    gameState.selectedUnitType = type;
}

function endTurn() {
    if (!gameState.isMyTurn) return;
    
    gameState.isMyTurn = false;
    gameState.turnPlayer = gameState.turnPlayer === 1 ? 2 : 1;
    gameState.currentTurn++;
    
    // Восстановить ходы юнитов
    gameState.units.forEach(u => {
        if (u.owner === 0) u.moves = 5;
    });
    
    // Генерировать ресурсы
    gameState.resources.food += 10;
    gameState.resources.gold += 5;
    gameState.resources.population = Math.min(gameState.resources.population + 1, 50);
    
    // Отправить информацию противнику
    if (window.sendGameMessage) {
        window.sendGameMessage({
            type: 'endTurn',
            resources: gameState.resources,
            units: gameState.units,
            currentTurn: gameState.currentTurn,
            turnPlayer: gameState.turnPlayer
        });
    }
    
    updateUI();
    render();
}

function saveGame() {
    const saveData = {
        gameState: gameState,
        timestamp: new Date().toISOString()
    };
    localStorage.setItem('hexTacticsSave', JSON.stringify(saveData));
    alert('Игра сохранена!');
}

// ==================== СЕТЕВЫЕ ФУНКЦИИ ====================
function showNetworkModal() {
    document.getElementById('networkModal').classList.add('active');
}

function closeNetworkModal() {
    document.getElementById('networkModal').classList.remove('active');
}

function createNewGame() {
    gameState.gameCode = generateGameCode();
    document.getElementById('networkOptions').style.display = 'none';
    document.getElementById('gameCodeDisplay').style.display = 'block';
    document.getElementById('gameCode').textContent = gameState.gameCode;
    
    gameState.playerNumber = 1;
    gameState.isMyTurn = true;
    
    // Сохранить в localStorage для локального обмена
    localStorage.setItem(`game_${gameState.gameCode}_host`, JSON.stringify({
        playerId: gameState.playerId,
        playerNumber: 1,
        timestamp: Date.now()
    }));
    
    // Проверять подключение второго игрока
    checkForOpponent();
}

function joinExistingGame() {
    document.getElementById('networkOptions').style.display = 'none';
    document.getElementById('gameCodeInput').style.display = 'block';
}

function joinGameByCode() {
    const code = document.getElementById('gameCodeField').value.toUpperCase();
    if (!code) {
        alert('Введите код игры');
        return;
    }
    
    gameState.gameCode = code;
    gameState.playerNumber = 2;
    gameState.isMyTurn = false;
    
    // Проверить что хост существует
    const hostData = localStorage.getItem(`game_${code}_host`);
    if (!hostData) {
        alert('Игра с кодом ' + code + ' не найдена!\nУбедитесь что первый игрок создал игру.');
        return;
    }
    
    // Сохранить себя
    localStorage.setItem(`game_${code}_guest`, JSON.stringify({
        playerId: gameState.playerId,
        playerNumber: 2
    }));
    
    // Подключиться
    closeNetworkModal();
    updateConnectionStatus(true);
    updateUI();
    render();
}

function copyGameCode() {
    const code = gameState.gameCode;
    navigator.clipboard.writeText(code).then(() => {
        alert('Код скопирован: ' + code);
    });
}

function checkForOpponent() {
    const checkInterval = setInterval(() => {
        const guestData = localStorage.getItem(`game_${gameState.gameCode}_guest`);
        if (guestData) {
            const guest = JSON.parse(guestData);
            gameState.opponent = guest.playerId;
            updateConnectionStatus(true);
            closeNetworkModal();
            clearInterval(checkInterval);
            updateUI();
            render();
            alert('Противник подключился! 🎉');
        }
    }, 500);
    
    // Остановить проверку через 5 минут
    setTimeout(() => clearInterval(checkInterval), 5 * 60 * 1000);
}

function initiateWebRTC(isInitiator) {
    // Используем localStorage как простой signaling сервер
    const channelName = `game_${gameState.gameCode}_sync`;
    
    // Стартуем синхронизацию через localStorage
    if (isInitiator) {
        // Хост инициирует синхронизацию
        localStorage.setItem(`${channelName}_host_ready`, JSON.stringify({
            timestamp: Date.now(),
            playerId: gameState.playerId
        }));
    } else {
        // Гость подтверждает готовность
        localStorage.setItem(`${channelName}_guest_ready`, JSON.stringify({
            timestamp: Date.now(),
            playerId: gameState.playerId
        }));
    }
    
    // Проверять статус подключения
    checkConnectionStatus(channelName);
}

function checkConnectionStatus(channelName) {
    const checkInterval = setInterval(() => {
        const hostReady = localStorage.getItem(`${channelName}_host_ready`);
        const guestReady = localStorage.getItem(`${channelName}_guest_ready`);
        
        if (hostReady && guestReady) {
            // Оба игрока готовы
            clearInterval(checkInterval);
            setupLocalDataSync(channelName);
        }
    }, 100);
}

function setupLocalDataSync(channelName) {
    // Устанавливаем синхронизацию через localStorage
    window.addEventListener('storage', (e) => {
        if (e.key && e.key.startsWith(channelName)) {
            try {
                const message = JSON.parse(e.newValue);
                if (message.type === 'move' || message.type === 'endTurn' || message.type === 'connected') {
                    handleGameMessage(message);
                }
            } catch (err) {
                console.log('Invalid message:', err);
            }
        }
    });
    
    // Вспомогательная функция для отправки данных
    window.sendGameMessage = function(message) {
        const timestamp = Date.now() + Math.random();
        localStorage.setItem(`${channelName}_msg_${timestamp}`, JSON.stringify(message));
        
        // Очистить старые сообщения
        setTimeout(() => {
            try {
                localStorage.removeItem(`${channelName}_msg_${timestamp}`);
            } catch (e) {}
        }, 5000);
    };
    
    updateConnectionStatus(true);
    gameState.opponent = true;
}

function handleGameMessage(message) {
    switch (message.type) {
        case 'connected':
            gameState.opponent = message.playerId;
            if (gameState.playerNumber === 0) gameState.playerNumber = 1;
            gameState.isMyTurn = true;
            updateUI();
            break;
        case 'move':
            const unit = gameState.units.find(u => u.id === message.unitId);
            if (unit) {
                unit.q = message.q;
                unit.r = message.r;
                unit.moves = message.moves;
            }
            break;
        case 'endTurn':
            gameState.opponent_resources = message.resources;
            gameState.units = message.units;
            gameState.isMyTurn = true;
            gameState.turnPlayer = message.turnPlayer;
            gameState.currentTurn = message.currentTurn;
            updateUI();
            break;
    }
    render();
}

function updateConnectionStatus(connected) {
    const status = document.getElementById('connectionStatus');
    if (connected) {
        status.textContent = '✅ Подключено';
        status.classList.add('connected');
    } else {
        status.textContent = '❌ Отключено';
        status.classList.remove('connected');
    }
}

// ==================== ОТРИСОВКА ====================
function render() {
    ctx.fillStyle = '#0a0a0a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Отрисовка карты
    gameState.map.forEach(hex => {
        drawHex(hex);
    });
    
    // Отрисовка зданий
    Object.entries(gameState.buildings).forEach(([key, building]) => {
        drawBuilding(building);
    });
    
    // Отрисовка юнитов
    gameState.units.forEach(unit => {
        drawUnit(unit);
    });
    
    // Отрисовка выбранного гекса
    if (gameState.selectedHex) {
        drawSelectedHex(gameState.selectedHex);
    }
    
    // Отрисовка зоны досягаемости
    if (gameState.selectedUnit) {
        drawReachableArea(gameState.selectedUnit);
    }
}

function drawHex(hex) {
    const { x, y } = hexToPixel(hex.q, hex.r);
    const size = CONFIG.HEX_SIZE;
    
    ctx.fillStyle = hex.type === 'forest' ? '#1a3f1a' : '#2a4a2a';
    ctx.strokeStyle = '#444';
    ctx.lineWidth = 1;
    
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
        const angle = (Math.PI / 3) * i;
        const hx = x + size * Math.cos(angle);
        const hy = y + size * Math.sin(angle);
        if (i === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
}

function drawBuilding(building) {
    const { x, y } = hexToPixel(building.x, building.y);
    const size = CONFIG.HEX_SIZE * 0.6;
    
    ctx.fillStyle = building.owner === 0 ? '#4a9f4a' : '#a04a4a';
    ctx.fillRect(x - size/2, y - size/2, size, size);
    
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🏠', x, y);
}

function drawUnit(unit) {
    const { x, y } = hexToPixel(unit.q, unit.r);
    const color = unit.owner === 0 ? '#4af' : '#f44';
    
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, 12, 0, Math.PI * 2);
    ctx.fill();
    
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 10px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const icon = unit.type === 'soldier' ? '⚔️' : '🏹';
    ctx.fillText(icon, x, y);
    
    // HP бар
    ctx.fillStyle = '#444';
    ctx.fillRect(x - 15, y + 15, 30, 3);
    ctx.fillStyle = unit.hp > 50 ? '#4f4' : '#f84';
    ctx.fillRect(x - 15, y + 15, (unit.hp / 50) * 30, 3);
}

function drawSelectedHex(hex) {
    const { x, y } = hexToPixel(hex.q, hex.r);
    const size = CONFIG.HEX_SIZE;
    
    ctx.strokeStyle = '#4af';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
        const angle = (Math.PI / 3) * i;
        const hx = x + size * Math.cos(angle);
        const hy = y + size * Math.sin(angle);
        if (i === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
    }
    ctx.closePath();
    ctx.stroke();
}

function drawReachableArea(unit) {
    const reachable = [];
    for (let dq = -unit.moves; dq <= unit.moves; dq++) {
        for (let dr = Math.max(-unit.moves, -unit.moves - dq); dr <= Math.min(unit.moves, unit.moves - dq); dr++) {
            if (Math.abs(dq) + Math.abs(dr) + Math.abs(-dq - dr) <= 2 * unit.moves) {
                reachable.push({ q: unit.q + dq, r: unit.r + dr });
            }
        }
    }
    
    reachable.forEach(hex => {
        const { x, y } = hexToPixel(hex.q, hex.r);
        ctx.fillStyle = 'rgba(74, 170, 255, 0.2)';
        ctx.beginPath();
        ctx.arc(x, y, 10, 0, Math.PI * 2);
        ctx.fill();
    });
}

// ==================== ОБНОВЛЕНИЕ UI ====================
function updateUI() {
    document.getElementById('foodValue').textContent = gameState.resources.food;
    document.getElementById('goldValue').textContent = gameState.resources.gold;
    document.getElementById('stoneValue').textContent = gameState.resources.stone;
    document.getElementById('populationValue').textContent = gameState.resources.population;
    
    const turnText = gameState.turnPlayer === gameState.playerNumber ? 
        `🎯 Ваш ход (Игрок ${gameState.playerNumber})` : 
        `⏳ Ход противника (Игрок ${gameState.turnPlayer})`;
    document.getElementById('turnIndicator').textContent = turnText;
    
    if (gameState.turnPlayer !== gameState.playerNumber) {
        document.getElementById('turnIndicator').classList.add('enemy-turn');
    } else {
        document.getElementById('turnIndicator').classList.remove('enemy-turn');
    }
    
    document.getElementById('playerInfo').textContent = 
        `Игроки: ${gameState.opponent ? 2 : 1}/2 | Код: ${gameState.gameCode || 'N/A'}`;
    
    // Обновить список юнитов
    const unitsList = document.getElementById('unitsList');
    unitsList.innerHTML = gameState.units.filter(u => u.owner === 0).map(u => `
        <div class="unit-item">
            ${u.type === 'soldier' ? '⚔️' : '🏹'}<br>
            HP: ${u.hp}/50<br>
            Ходов: ${u.moves}
        </div>
    `).join('');
}

// ==================== ИНИЦИАЛИЗАЦИЯ ====================
window.addEventListener('load', () => {
    initGame();
});
