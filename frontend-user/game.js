const API_BASE_URL = 'http://localhost:5001';
let sessionId = '';
let gameState = null;
let gameTimer = null;
let isPaused = false;

let canvas = null;
let ctx = null;
const cellSize = 30;

// 按键防抖
let lastKeyTime = {};
const KEY_DELAY = 80; // 按键最小间隔(ms)
let pendingRequests = new Set(); // 追踪进行中的请求

// Global error handler
window.addEventListener('error', (event) => {
    console.error('Global error:', event.error, event.message, event.filename, event.lineno);
    // Don't show alert for browser extension errors
    if (!event.filename || !event.filename.includes('content.js')) {
        console.error('Application error:', event);
    }
});

window.addEventListener('unhandledrejection', (event) => {
    console.error('Unhandled promise rejection:', event.reason);
});

// Initialize game
window.addEventListener('DOMContentLoaded', () => {
    try {
        canvas = document.getElementById('game-canvas');
        if (!canvas) {
            console.error('Canvas element not found');
            alert('无法找到游戏画布元素');
            return;
        }
        ctx = canvas.getContext('2d');
        if (!ctx) {
            console.error('Cannot get canvas context');
            alert('无法获取画布上下文');
            return;
        }
        
        console.log('Initializing game...');
        startNewGame();
        setupKeyboard();
    } catch (error) {
        console.error('Error during initialization:', error);
        alert('游戏初始化失败: ' + error.message);
    }
});

function setupKeyboard() {
    document.addEventListener('keydown', (e) => {
        const now = Date.now();
        const key = e.key;
        
        // 按键防抖检查
        if (lastKeyTime[key] && (now - lastKeyTime[key]) < KEY_DELAY) {
            e.preventDefault();
            return;
        }
        lastKeyTime[key] = now;
        
        if (key === 'ArrowLeft') {
            e.preventDefault();
            moveLeft();
        } else if (key === 'ArrowRight') {
            e.preventDefault();
            moveRight();
        } else if (key === 'ArrowDown') {
            e.preventDefault();
            moveDown();
        } else if (key === 'ArrowUp') {
            e.preventDefault();
            rotate();
        } else if (key === ' ') {
            e.preventDefault();
            drop();
        } else if (key === 'p' || key === 'P' || key === 'Escape') {
            e.preventDefault();
            togglePause();
        }
    });
}

async function startNewGame() {
    if (gameTimer) {
        clearInterval(gameTimer);
        gameTimer = null;
    }
    
    isPaused = false;
    updatePauseButton();

    // Hide game over message - use important to override any CSS
    try {
        const gameOverEl = document.getElementById('game-over');
        if (gameOverEl) {
            gameOverEl.style.setProperty('display', 'none', 'important');
            console.log('Game over message hidden');
        }
    } catch (e) {
        console.warn('Could not hide game over message:', e);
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
            alert('无法启动游戏，请检查后端服务是否正常运行');
            return;
        }

        const data = await response.json();
        console.log('Game start response:', data);
        
        if (!data || !data.sessionId || !data.gameState) {
            console.error('Invalid response data:', data);
            alert('服务器返回了无效的数据');
            return;
        }

        sessionId = data.sessionId;
        gameState = data.gameState;
        
        // Validate and normalize game state
        if (!gameState) {
            console.error('gameState is null');
            alert('游戏状态初始化失败');
            return;
        }
        
        // Ensure all required fields exist
        if (!gameState.board || !Array.isArray(gameState.board)) {
            console.warn('Invalid board data, initializing default:', gameState.board);
            gameState.board = Array(20).fill(null).map(() => Array(10).fill(0));
        }
        
        if (!gameState.currentPiece || !Array.isArray(gameState.currentPiece)) {
            console.warn('Invalid currentPiece data, initializing default:', gameState.currentPiece);
            gameState.currentPiece = [[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0]];
        } else {
            // Ensure all rows are arrays
            for (let i = 0; i < gameState.currentPiece.length; i++) {
                if (!Array.isArray(gameState.currentPiece[i])) {
                    console.warn(`currentPiece[${i}] is not an array, fixing`);
                    gameState.currentPiece[i] = [0,0,0,0];
                }
            }
        }
        
        if (!gameState.currentPosition || !Array.isArray(gameState.currentPosition) || gameState.currentPosition.length < 2) {
            console.warn('Invalid currentPosition data, initializing default:', gameState.currentPosition);
            gameState.currentPosition = [0, 3];
        }
        
        // Ensure numeric values
        gameState.score = Number(gameState.score) || 0;
        gameState.lines = Number(gameState.lines) || 0;
        gameState.level = Number(gameState.level) || 1;
        // Explicitly check for boolean false, not just truthy/falsy
        // Handle string "false" or number 0 as false
        if (gameState.isGameOver === false || 
            gameState.isGameOver === 'false' || 
            gameState.isGameOver === 0 || 
            gameState.isGameOver === null || 
            gameState.isGameOver === undefined) {
            gameState.isGameOver = false;
        } else {
            gameState.isGameOver = true;
        }
        
        // Debug: Log the actual value
        console.log('isGameOver value:', gameState.isGameOver, typeof gameState.isGameOver, 'Original:', data.gameState.isGameOver);
        
        console.log('Game state initialized:', {
            score: gameState.score,
            lines: gameState.lines,
            level: gameState.level,
            isGameOver: gameState.isGameOver,
            hasBoard: !!gameState.board,
            hasPiece: !!gameState.currentPiece,
            hasPosition: !!gameState.currentPosition
        });
        
        updateUI();
        
        // Wait a bit before drawing to ensure DOM is ready
        setTimeout(() => {
            drawGame();
        }, 100);

        // Double check isGameOver before showing game over
        console.log('Final check - isGameOver:', gameState.isGameOver, 'Type:', typeof gameState.isGameOver);
        
        if (gameState.isGameOver === true || gameState.isGameOver === 'true' || gameState.isGameOver === 1) {
            console.warn('Game started in game over state! Value:', gameState.isGameOver);
            showGameOver();
        } else {
            console.log('Starting game timer - game is NOT over');
            startGameLoop();
        }
    } catch (error) {
        console.error('Error starting game:', error);
        alert('无法连接到服务器: ' + error.message);
    }
}
window.startNewGame = startNewGame;

function startGameLoop() {
    if (gameTimer) {
        clearInterval(gameTimer);
        gameTimer = null;
    }
    
    gameTimer = setInterval(async () => {
        // 暂停时直接返回，不做任何操作
        if (isPaused) {
            return;
        }
        
        // 游戏结束时停止定时器
        if (!gameState || gameState.isGameOver === true || gameState.isGameOver === 'true' || gameState.isGameOver === 1) {
            if (gameTimer) {
                clearInterval(gameTimer);
                gameTimer = null;
            }
            if (gameState && (gameState.isGameOver === true || gameState.isGameOver === 'true' || gameState.isGameOver === 1)) {
                console.log('Game over detected in timer');
                showGameOver();
            }
            return;
        }
        
        // 正常下落
        await movePiece('down');
    }, 1000);
}

async function moveLeft() {
    if (isPaused) return;
    await movePiece('left');
}
window.moveLeft = moveLeft;

async function moveRight() {
    if (isPaused) return;
    await movePiece('right');
}
window.moveRight = moveRight;

async function moveDown() {
    if (isPaused) return;
    await movePiece('down');
}
window.moveDown = moveDown;

async function rotate() {
    if (!sessionId || !gameState || gameState.isGameOver || isPaused) return;
    
    if (pendingRequests.has('rotate')) return;
    pendingRequests.add('rotate');

    try {
        const response = await fetch(`${API_BASE_URL}/api/game/${sessionId}/rotate`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            }
        });

        if (!response.ok) {
            console.error('Rotate failed:', response.status);
            return;
        }

        const newState = await response.json();
        if (newState) {
            // Validate new state
            if (!newState.currentPosition || !Array.isArray(newState.currentPosition) || newState.currentPosition.length < 2) {
                console.warn('Invalid position in response, using default');
                newState.currentPosition = newState.currentPosition || [0, 3];
            }
            if (!newState.currentPiece || !Array.isArray(newState.currentPiece)) {
                console.warn('Invalid piece in response, using default');
                newState.currentPiece = newState.currentPiece || [[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0]];
            }
            
            gameState = newState;
            updateUI();
            drawGame();

            if (gameState.isGameOver) {
                if (gameTimer) {
                    clearInterval(gameTimer);
                    gameTimer = null;
                }
                showGameOver();
            }
        }
    } catch (error) {
        console.error('Error rotating:', error);
    } finally {
        pendingRequests.delete('rotate');
    }
}
window.rotate = rotate;

async function drop() {
    if (!sessionId || !gameState || gameState.isGameOver || isPaused) return;
    
    if (pendingRequests.has('drop')) return;
    pendingRequests.add('drop');

    try {
        const response = await fetch(`${API_BASE_URL}/api/game/${sessionId}/drop`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            }
        });

        if (!response.ok) {
            console.error('Drop failed:', response.status);
            return;
        }

        const newState = await response.json();
        if (newState) {
            // Validate new state
            if (!newState.currentPosition || !Array.isArray(newState.currentPosition) || newState.currentPosition.length < 2) {
                console.warn('Invalid position in response, using default');
                newState.currentPosition = newState.currentPosition || [0, 3];
            }
            if (!newState.currentPiece || !Array.isArray(newState.currentPiece)) {
                console.warn('Invalid piece in response, using default');
                newState.currentPiece = newState.currentPiece || [[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0]];
            }
            
            gameState = newState;
            updateUI();
            drawGame();

            if (gameState.isGameOver) {
                if (gameTimer) {
                    clearInterval(gameTimer);
                    gameTimer = null;
                }
                showGameOver();
            }
        }
    } catch (error) {
        console.error('Error dropping:', error);
    } finally {
        pendingRequests.delete('drop');
    }
}
window.drop = drop;

async function movePiece(direction) {
    // 首先检查暂停状态
    if (isPaused) {
        console.log('Game is paused, ignoring move');
        return;
    }
    
    if (!sessionId || !gameState || gameState.isGameOver) return;
    
    // 防止同方向重复请求堆积
    const requestKey = `move_${direction}`;
    if (pendingRequests.has(requestKey)) return;
    pendingRequests.add(requestKey);

    try {
        const response = await fetch(`${API_BASE_URL}/api/game/${sessionId}/move`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ direction })
        });

        if (!response.ok) {
            console.error('Move failed:', response.status);
            return;
        }

        const newState = await response.json();
        if (newState) {
            // Validate new state
            if (!newState.currentPosition || !Array.isArray(newState.currentPosition) || newState.currentPosition.length < 2) {
                console.warn('Invalid position in response, using default');
                newState.currentPosition = newState.currentPosition || [0, 3];
            }
            if (!newState.currentPiece || !Array.isArray(newState.currentPiece)) {
                console.warn('Invalid piece in response, using default');
                newState.currentPiece = newState.currentPiece || [[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0]];
            }
            
            gameState = newState;
            updateUI();
            drawGame();

            if (gameState.isGameOver) {
                if (gameTimer) {
                    clearInterval(gameTimer);
                    gameTimer = null;
                }
                showGameOver();
            }
        }
    } catch (error) {
        console.error('Error moving:', error);
    } finally {
        pendingRequests.delete(requestKey);
    }
}

function updateUI() {
    if (!gameState) {
        console.warn('Cannot update UI: gameState is null');
        return;
    }
    
    try {
        const scoreEl = document.getElementById('score');
        const linesEl = document.getElementById('lines');
        const levelEl = document.getElementById('level');
        
        if (scoreEl) scoreEl.textContent = gameState.score || 0;
        if (linesEl) linesEl.textContent = gameState.lines || 0;
        if (levelEl) levelEl.textContent = gameState.level || 1;
    } catch (error) {
        console.error('Error updating UI:', error);
    }
}

function drawGame() {
    if (!gameState) {
        console.warn('Cannot draw game: gameState is null');
        return;
    }
    
    if (!ctx) {
        console.warn('Cannot draw game: ctx is null');
        return;
    }
    
    if (!canvas) {
        console.warn('Cannot draw game: canvas is null');
        return;
    }

    try {
        // Clear canvas
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Draw board
        if (gameState.board && Array.isArray(gameState.board)) {
            for (let i = 0; i < gameState.board.length && i < 20; i++) {
                const row = gameState.board[i];
                if (row && Array.isArray(row)) {
                    for (let j = 0; j < row.length && j < 10; j++) {
                        if (row[j] === 1) {
                            ctx.fillStyle = '#333';
                            ctx.fillRect(j * cellSize, i * cellSize, cellSize - 1, cellSize - 1);
                        }
                    }
                }
            }
        }

        // Draw current piece - with extra safety checks
        if (gameState.currentPiece && 
            Array.isArray(gameState.currentPiece) &&
            gameState.currentPosition && 
            Array.isArray(gameState.currentPosition) &&
            gameState.currentPosition.length >= 2) {
            
            const posY = gameState.currentPosition[0];
            const posX = gameState.currentPosition[1];
            
            // Validate position values
            if (typeof posY !== 'number' || isNaN(posY) || 
                typeof posX !== 'number' || isNaN(posX)) {
                console.warn('Invalid position values:', posY, posX);
                return;
            }
            
            ctx.fillStyle = '#ff6b6b';
            
            for (let i = 0; i < gameState.currentPiece.length && i < 4; i++) {
                const pieceRow = gameState.currentPiece[i];
                if (!pieceRow || !Array.isArray(pieceRow)) {
                    continue; // Skip invalid rows
                }
                for (let j = 0; j < pieceRow.length && j < 4; j++) {
                    if (pieceRow[j] === 1) {
                        const x = (posX + j) * cellSize;
                        const y = (posY + i) * cellSize;
                        if (x >= 0 && y >= 0 && x < canvas.width && y < canvas.height) {
                            ctx.fillRect(x, y, cellSize - 1, cellSize - 1);
                        }
                    }
                }
            }
        }
    } catch (error) {
        console.error('Error drawing game:', error);
        console.error('Game state at error:', {
            hasBoard: !!gameState.board,
            hasPiece: !!gameState.currentPiece,
            hasPosition: !!gameState.currentPosition,
            positionValue: gameState.currentPosition
        });
    }
}

function showGameOver() {
    try {
        console.log('showGameOver() called');
        const gameOverEl = document.getElementById('game-over');
        if (gameOverEl) {
            gameOverEl.style.display = 'block';
            gameOverEl.style.setProperty('display', 'block', 'important');
            console.log('Game over message shown');
        } else {
            console.error('Game over element not found');
        }
    } catch (error) {
        console.error('Error showing game over:', error);
    }
}

async function saveScore() {
    if (!sessionId || !gameState) return;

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
            alert('分数已保存！');
        }
    } catch (error) {
        console.error('Error saving score:', error);
    }
}

// 暂停功能 - 挂载到window确保全局可用
window.togglePause = function() {
    console.log('togglePause called, current isPaused:', isPaused);
    
    if (!gameState || gameState.isGameOver) {
        console.log('Cannot pause: no gameState or game is over');
        return;
    }
    
    isPaused = !isPaused;
    console.log('isPaused changed to:', isPaused);
    
    updatePauseButton();
    
    if (isPaused) {
        drawPauseOverlay();
    } else {
        drawGame();
    }
};

// 为了兼容性，也定义为普通函数
function togglePause() {
    window.togglePause();
}

function updatePauseButton() {
    console.log('updatePauseButton called, isPaused:', isPaused);
    const pauseBtn = document.getElementById('pause-btn');
    console.log('pauseBtn found:', !!pauseBtn);
    
    if (pauseBtn) {
        const icon = pauseBtn.querySelector('.btn-icon');
        const text = pauseBtn.querySelector('.btn-text');
        console.log('icon found:', !!icon, 'text found:', !!text);
        
        if (isPaused) {
            if (icon) icon.textContent = '▶';
            if (text) text.textContent = '继续';
            pauseBtn.style.background = 'rgba(0, 255, 255, 0.2)';
            pauseBtn.style.borderColor = 'rgba(0, 255, 255, 0.6)';
        } else {
            if (icon) icon.textContent = '⏸';
            if (text) text.textContent = '暂停';
            pauseBtn.style.background = '';
            pauseBtn.style.borderColor = '';
        }
    }
}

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
