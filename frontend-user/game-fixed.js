const API_BASE_URL = 'http://localhost:5001';
let sessionId = '';
let gameState = null;
let gameTimer = null;
let isMoving = false; // Flag to prevent concurrent moves
let moveQueue = []; // Queue for pending moves
let processingMove = false; // Flag to indicate if we're processing a move
let scoreSaved = false; // 标记当前游戏是否已保存分数
let isPaused = false; // 暂停状态

let canvas = null;
let ctx = null;
const cellSize = 30;

// 缓存渐变对象以提升性能
let cachedGradients = {
    block: null,
    piece: null
};

// 优化：使用requestAnimationFrame进行渲染
let pendingRender = false;

// 调试模式开关 - 生产环境设为false
const DEBUG_MODE = false;

function debugLog(...args) {
    if (DEBUG_MODE) {
        console.log(...args);
    }
}

// Initialize game
window.addEventListener('DOMContentLoaded', () => {
    try {
        canvas = document.getElementById('game-canvas');
        if (!canvas) {
            console.error('Canvas element not found');
            return;
        }
        ctx = canvas.getContext('2d');
        if (!ctx) {
            console.error('Cannot get canvas context');
            return;
        }
        
        // 初始化缓存渐变
        initCachedGradients();
        
        debugLog('Starting game initialization...');
        scoreSaved = false; // 重置保存标记
        startNewGame();
        setupKeyboard();
    } catch (error) {
        console.error('Error during initialization:', error);
        showModal('错误', '游戏初始化失败: ' + error.message, 'error');
    }
});

// 初始化缓存的渐变对象
function initCachedGradients() {
    if (!ctx) return;
    
    // 已放置方块的渐变
    cachedGradients.block = ctx.createLinearGradient(0, 0, cellSize, cellSize);
    cachedGradients.block.addColorStop(0, '#3a3a5a');
    cachedGradients.block.addColorStop(0.5, '#2a2a4a');
    cachedGradients.block.addColorStop(1, '#1a1a3a');
    
    // 当前方块的渐变
    cachedGradients.piece = ctx.createLinearGradient(0, 0, cellSize, cellSize);
    cachedGradients.piece.addColorStop(0, '#00ffff');
    cachedGradients.piece.addColorStop(0.5, '#00cccc');
    cachedGradients.piece.addColorStop(1, '#0099aa');
}

// 请求渲染 - 使用requestAnimationFrame优化
function requestRender() {
    if (pendingRender) return;
    pendingRender = true;
    requestAnimationFrame(() => {
        pendingRender = false;
        drawGame();
    });
}

function setupKeyboard() {
    document.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowLeft') {
            e.preventDefault();
            moveLeft();
        } else if (e.key === 'ArrowRight') {
            e.preventDefault();
            moveRight();
        } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            moveDown();
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            rotate();
        } else if (e.key === ' ') {
            e.preventDefault();
            drop();
        } else if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
            e.preventDefault();
            togglePause();
        }
    });
}

async function startNewGame() {
    debugLog('startNewGame() called');
    
    if (gameTimer) {
        clearInterval(gameTimer);
        gameTimer = null;
    }

    // Reset moving flag and clear queue
    isMoving = false;
    moveQueue = [];
    processingMove = false;
    scoreSaved = false; // 重置保存标记
    isPaused = false; // 重置暂停状态
    updatePauseButton();

    // Hide game over message
    const gameOverEl = document.getElementById('game-over');
    if (gameOverEl) {
        gameOverEl.style.setProperty('display', 'none', 'important');
    }

    try {
        const response = await fetch(`${API_BASE_URL}/api/game/start`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            }
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.error('Failed to start game:', response.status, errorText);
            showModal('错误', '无法启动游戏，请检查后端服务是否正常运行', 'error');
            return;
        }

        const data = await response.json();
        
        if (!data || !data.sessionId || !data.gameState) {
            console.error('Invalid response data:', data);
            showModal('错误', '服务器返回了无效的数据', 'error');
            return;
        }

        sessionId = data.sessionId;
        gameState = data.gameState;
        
        // Validate gameState
        if (!gameState) {
            console.error('gameState is null');
            showModal('错误', '游戏状态初始化失败', 'error');
            return;
        }
        
        // Normalize board
        if (!Array.isArray(gameState.board)) {
            gameState.board = Array(20).fill(null).map(() => Array(10).fill(0));
        }
        
        // Normalize currentPiece - ensure it's a 4x4 array
        if (!Array.isArray(gameState.currentPiece)) {
            gameState.currentPiece = [[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0]];
        } else {
            // Ensure all rows are arrays
            const normalizedPiece = [];
            for (let i = 0; i < 4; i++) {
                if (i < gameState.currentPiece.length && Array.isArray(gameState.currentPiece[i])) {
                    normalizedPiece[i] = [...gameState.currentPiece[i]].slice(0, 4);
                    while (normalizedPiece[i].length < 4) {
                        normalizedPiece[i].push(0);
                    }
                } else {
                    normalizedPiece[i] = [0, 0, 0, 0];
                }
            }
            gameState.currentPiece = normalizedPiece;
        }
        
        // Normalize currentPosition
        if (!Array.isArray(gameState.currentPosition) || gameState.currentPosition.length < 2) {
            gameState.currentPosition = [0, 3];
        } else {
            // Ensure it has exactly 2 numbers
            gameState.currentPosition = [
                Number(gameState.currentPosition[0]) || 0,
                Number(gameState.currentPosition[1]) || 3
            ];
        }
        
        // Normalize other fields
        gameState.score = Number(gameState.score) || 0;
        gameState.lines = Number(gameState.lines) || 0;
        gameState.level = Number(gameState.level) || 1;
        
        // Handle isGameOver - be very explicit
        const isGameOverValue = gameState.isGameOver;
        if (isGameOverValue === true || isGameOverValue === 1 || isGameOverValue === 'true' || isGameOverValue === '1') {
            gameState.isGameOver = true;
        } else {
            gameState.isGameOver = false;
        }
        
        updateUI();
        requestRender();

        // Start game timer only if NOT game over
        if (gameState.isGameOver !== true) {
            // Start with a delay to ensure everything is initialized
            setTimeout(() => {
                if (gameState && gameState.isGameOver !== true && !gameTimer) {
                    // Calculate fall speed based on level (faster as level increases)
                    const baseSpeed = 800; // 0.8 second base - 更流畅的初始速度
                    const levelSpeed = Math.max(80, baseSpeed - (gameState.level - 1) * 80);
                    
                    gameTimer = setInterval(async () => {
                        // 暂停时跳过
                        if (isPaused) return;
                        
                        if (gameState && gameState.isGameOver !== true && sessionId) {
                            try {
                                await moveDown();
                            } catch (error) {
                                console.error('Error in auto-move:', error);
                                if (gameTimer) {
                                    clearInterval(gameTimer);
                                    gameTimer = null;
                                }
                            }
                        } else {
                            if (gameTimer) {
                                clearInterval(gameTimer);
                                gameTimer = null;
                            }
                            if (gameState && gameState.isGameOver === true) {
                                showGameOver();
                            }
                        }
                    }, levelSpeed);
                }
            }, 200);
        } else {
            showGameOver();
        }
    } catch (error) {
        console.error('Error starting game:', error);
        showModal('错误', '无法连接到服务器: ' + error.message, 'error');
    }
}

async function moveLeft() {
    if (isPaused) return;
    if (!sessionId || !gameState || gameState.isGameOver === true) return;
    
    // Limit queue size to prevent too many pending moves
    if (moveQueue.length >= 2) return;
    
    // 乐观更新 - 立即在前端显示移动效果
    if (gameState.currentPosition) {
        // 使用碰撞检测来验证是否可以左移
        const canMove = canMoveToPosition(gameState.currentPosition[0], gameState.currentPosition[1] - 1);
        if (canMove) {
            gameState.currentPosition[1]--;
            requestRender();
        }
    }
    
    moveQueue.push('left');
    processMoveQueue();
}

async function moveRight() {
    if (isPaused) return;
    if (!sessionId || !gameState || gameState.isGameOver === true) return;
    
    // Limit queue size to prevent too many pending moves
    if (moveQueue.length >= 2) return;
    
    // 乐观更新 - 立即在前端显示移动效果
    if (gameState.currentPosition) {
        // 使用碰撞检测来验证是否可以右移
        const canMove = canMoveToPosition(gameState.currentPosition[0], gameState.currentPosition[1] + 1);
        if (canMove) {
            gameState.currentPosition[1]++;
            requestRender();
        }
    }
    
    moveQueue.push('right');
    processMoveQueue();
}

// 简单的前端碰撞检测
function canMoveToPosition(y, x) {
    if (!gameState || !gameState.currentPiece || !gameState.board) return false;
    
    for (let i = 0; i < 4; i++) {
        for (let j = 0; j < 4; j++) {
            if (gameState.currentPiece[i] && gameState.currentPiece[i][j] === 1) {
                const newY = y + i;
                const newX = x + j;
                
                // 边界检测
                if (newX < 0 || newX >= 10 || newY >= 20) return false;
                
                // 碰撞检测
                if (newY >= 0 && gameState.board[newY] && gameState.board[newY][newX] === 1) {
                    return false;
                }
            }
        }
    }
    return true;
}

async function moveDown() {
    if (isPaused) return;
    await movePiece('down');
}

async function rotate() {
    if (isPaused) return;
    if (!sessionId || !gameState || gameState.isGameOver === true) return;

    try {
        const response = await fetch(`${API_BASE_URL}/api/game/${sessionId}/rotate`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            }
        });

        if (!response.ok) return;

        const newState = await response.json();
        if (newState) {
            normalizeGameState(newState);
            gameState = newState;
            updateUI();
            requestRender();

            if (gameState.isGameOver === true) {
                if (gameTimer) {
                    clearInterval(gameTimer);
                    gameTimer = null;
                }
                showGameOver();
            }
        }
    } catch (error) {
        console.error('Error rotating:', error);
    }
}

async function drop() {
    if (isPaused) return;
    if (!sessionId || !gameState || gameState.isGameOver === true) return;

    try {
        const response = await fetch(`${API_BASE_URL}/api/game/${sessionId}/drop`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            }
        });

        if (!response.ok) return;

        const newState = await response.json();
        if (newState) {
            normalizeGameState(newState);
            gameState = newState;
            updateUI();
            requestRender();

            if (gameState.isGameOver === true) {
                if (gameTimer) {
                    clearInterval(gameTimer);
                    gameTimer = null;
                }
                showGameOver();
            }
        }
    } catch (error) {
        console.error('Error dropping:', error);
    }
}

// Process move queue sequentially
async function processMoveQueue() {
    if (processingMove || moveQueue.length === 0) {
        return;
    }
    
    processingMove = true;
    
    while (moveQueue.length > 0) {
        const direction = moveQueue.shift();
        
        await movePiece(direction);
        
        // 减少延迟以提升响应速度
        if (moveQueue.length > 0) {
            await new Promise(resolve => setTimeout(resolve, 30));
        }
    }
    
    processingMove = false;
}

async function movePiece(direction) {
    if (isPaused) return;
    if (!sessionId || !gameState || gameState.isGameOver === true) {
        return;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/api/game/${sessionId}/move`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ direction })
        });

        if (!response.ok) {
            // Handle session not found (404) - restart game
            if (response.status === 404) {
                if (gameTimer) {
                    clearInterval(gameTimer);
                    gameTimer = null;
                }
                moveQueue = [];
                processingMove = false;
                await startNewGame();
                return;
            }
            return;
        }

        const newState = await response.json();
        if (newState) {
            // Normalize BEFORE updating gameState
            normalizeGameState(newState);
            
            // Update game state atomically
            gameState = newState;
            updateUI();
            requestRender();

            if (gameState.isGameOver === true) {
                if (gameTimer) {
                    clearInterval(gameTimer);
                    gameTimer = null;
                }
                moveQueue = [];
                processingMove = false;
                showGameOver();
            }
        }
    } catch (error) {
        console.error('Error moving:', error);
    }
}

function normalizeGameState(state) {
    if (!state) return;
    
    // Normalize currentPiece
    if (Array.isArray(state.currentPiece)) {
        const normalizedPiece = [];
        for (let i = 0; i < 4; i++) {
            if (i < state.currentPiece.length && Array.isArray(state.currentPiece[i])) {
                normalizedPiece[i] = [...state.currentPiece[i]].slice(0, 4);
                while (normalizedPiece[i].length < 4) {
                    normalizedPiece[i].push(0);
                }
            } else {
                normalizedPiece[i] = [0, 0, 0, 0];
            }
        }
        state.currentPiece = normalizedPiece;
    }
    
    // Normalize currentPosition - preserve actual values, don't reset to default
    if (!Array.isArray(state.currentPosition) || state.currentPosition.length < 2) {
        state.currentPosition = [0, 3];
    } else {
        const y = Number(state.currentPosition[0]);
        const x = Number(state.currentPosition[1]);
        
        state.currentPosition[0] = isNaN(y) ? 0 : y;
        state.currentPosition[1] = isNaN(x) ? 3 : x;
    }
    
    // Normalize isGameOver - only true if explicitly true
    const isGameOverValue = state.isGameOver;
    state.isGameOver = (isGameOverValue === true || isGameOverValue === 1 || isGameOverValue === 'true' || isGameOverValue === '1');
}

function updateUI() {
    if (!gameState) {
        console.warn('Cannot update UI: gameState is null');
        return;
    }
    
    try {
        const scoreEl = document.getElementById('score');
        const linesEl = document.getElementById('lines');
        
        if (scoreEl) scoreEl.textContent = gameState.score || 0;
        if (linesEl) linesEl.textContent = gameState.lines || 0;
    } catch (error) {
        console.error('Error updating UI:', error);
    }
}

function drawGame() {
    if (!gameState || !ctx || !canvas) return;

    try {
        // Clear canvas
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        // 重置阴影（提升性能）
        ctx.shadowBlur = 0;

        // Draw board with cached gradient colors
        if (Array.isArray(gameState.board)) {
            const blockGradient = cachedGradients.block || '#2a2a4a';
            
            for (let i = 0; i < 20; i++) {
                const row = gameState.board[i];
                if (!Array.isArray(row)) continue;
                
                for (let j = 0; j < 10; j++) {
                    if (row[j] === 1) {
                        const x = j * cellSize;
                        const y = i * cellSize;
                        
                        // 使用缓存的渐变或纯色
                        ctx.fillStyle = blockGradient;
                        ctx.fillRect(x, y, cellSize - 1, cellSize - 1);
                        
                        // 简化的高光效果
                        ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
                        ctx.fillRect(x, y, cellSize - 1, 2);
                        ctx.fillRect(x, y, 2, cellSize - 1);
                    }
                }
            }
        }

        // Draw current piece
        if (Array.isArray(gameState.currentPiece) &&
            Array.isArray(gameState.currentPosition) &&
            gameState.currentPosition.length >= 2) {
            
            const posY = gameState.currentPosition[0];
            const posX = gameState.currentPosition[1];
            
            if (isNaN(posY) || isNaN(posX)) return;
            
            const pieceGradient = cachedGradients.piece || '#00cccc';
            
            for (let i = 0; i < 4; i++) {
                const pieceRow = gameState.currentPiece[i];
                if (!Array.isArray(pieceRow)) continue;
                
                for (let j = 0; j < 4; j++) {
                    if (pieceRow[j] === 1) {
                        const x = (posX + j) * cellSize;
                        const y = (posY + i) * cellSize;
                        
                        if (x >= 0 && y >= 0 && x < canvas.width && y < canvas.height) {
                            // 使用缓存的渐变或纯色
                            ctx.fillStyle = pieceGradient;
                            ctx.fillRect(x, y, cellSize - 1, cellSize - 1);
                            
                            // 简化的高光效果
                            ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
                            ctx.fillRect(x, y, cellSize - 1, 3);
                            ctx.fillRect(x, y, 3, cellSize - 1);
                        }
                    }
                }
            }
        }
    } catch (error) {
        console.error('Error drawing game:', error);
    }
}

// 显示自定义弹窗
function showModal(title, message, type = 'info') {
    const modal = document.getElementById('custom-modal');
    const modalTitle = document.getElementById('modal-title');
    const modalMessage = document.getElementById('modal-message');
    const modalIcon = document.getElementById('modal-icon');
    const modalConfirm = document.getElementById('modal-confirm');
    const modalContent = modal?.querySelector('.modal-content');
    
    if (!modal || !modalTitle || !modalMessage) {
        // 如果弹窗元素不存在，使用alert作为后备
        alert(title + ': ' + message);
        return;
    }
    
    // 设置内容
    modalTitle.textContent = title;
    modalMessage.textContent = message;
    
    // 设置图标和类型
    if (modalContent) {
        modalContent.className = 'modal-content ' + type;
    }
    switch(type) {
        case 'success':
            modalIcon.textContent = '✅';
            break;
        case 'error':
            modalIcon.textContent = '❌';
            break;
        case 'warning':
            modalIcon.textContent = '⚠️';
            break;
        default:
            modalIcon.textContent = 'ℹ️';
    }
    
    // 显示弹窗
    modal.style.display = 'flex';
    
    // 确认按钮点击事件
    const handleConfirm = () => {
        modal.style.display = 'none';
        modalConfirm.removeEventListener('click', handleConfirm);
    };
    
    modalConfirm.addEventListener('click', handleConfirm);
    
    // 点击遮罩层关闭
    const overlay = modal.querySelector('.modal-overlay');
    const handleOverlayClick = (e) => {
        if (e.target === overlay) {
            modal.style.display = 'none';
            overlay.removeEventListener('click', handleOverlayClick);
        }
    };
    if (overlay) {
        overlay.addEventListener('click', handleOverlayClick);
    }
    
    // ESC键关闭
    const handleEsc = (e) => {
        if (e.key === 'Escape') {
            modal.style.display = 'none';
            document.removeEventListener('keydown', handleEsc);
        }
    };
    document.addEventListener('keydown', handleEsc);
}

async function autoSaveScore() {
    if (scoreSaved || !sessionId || !gameState) return;
    if (gameState.isGameOver !== true) return;
    if (!gameState.score || gameState.score === 0) return;
    
    try {
        const response = await fetch(`${API_BASE_URL}/api/score`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                playerName: 'Player1',
                points: gameState.score,
                lines: gameState.lines,
                level: gameState.level
            })
        });

        if (response.ok) {
            scoreSaved = true;
        }
    } catch (error) {
        console.error('Error auto-saving score:', error);
    }
}

function showGameOver() {
    try {
        const gameOverEl = document.getElementById('game-over');
        if (gameOverEl) {
            gameOverEl.style.setProperty('display', 'block', 'important');
        }
        autoSaveScore();
    } catch (error) {
        console.error('Error showing game over:', error);
    }
}

// Global error handlers
window.addEventListener('error', (event) => {
    if (DEBUG_MODE) {
        console.error('Global error:', event.message);
    }
});

window.addEventListener('unhandledrejection', (event) => {
    if (DEBUG_MODE) {
        console.error('Unhandled promise rejection:', event.reason);
    }
});

// 暂停/继续切换
function togglePause() {
    if (!gameState || gameState.isGameOver === true) return;
    
    isPaused = !isPaused;
    updatePauseButton();
    
    if (isPaused) {
        drawPauseOverlay();
    } else {
        requestRender();
    }
}

// 更新暂停按钮状态
function updatePauseButton() {
    const pauseBtn = document.getElementById('pause-btn');
    if (pauseBtn) {
        const icon = pauseBtn.querySelector('.btn-icon');
        const text = pauseBtn.querySelector('.btn-text');
        
        if (isPaused) {
            if (icon) icon.textContent = '▶';
            if (text) text.textContent = '继续';
        } else {
            if (icon) icon.textContent = '⏸';
            if (text) text.textContent = '暂停';
        }
    }
}

// 绘制暂停遮罩
function drawPauseOverlay() {
    if (!ctx || !canvas) return;
    
    // 先绘制当前游戏状态
    drawGame();
    
    // 绘制半透明遮罩
    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // 绘制暂停文字
    ctx.fillStyle = '#ffd700';
    ctx.font = 'bold 36px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('暂停', canvas.width / 2, canvas.height / 2 - 20);
    
    ctx.fillStyle = '#ffffff';
    ctx.font = '16px Arial';
    ctx.fillText('按 P 或 ESC 继续', canvas.width / 2, canvas.height / 2 + 25);
}
