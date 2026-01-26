const API_BASE_URL = 'http://localhost:5001';
let sessionId = '';
let gameState = null;
let gameTimer = null;

let canvas = null;
let ctx = null;
const cellSize = 30;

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
        }
    });
}

async function startNewGame() {
    if (gameTimer) {
        clearInterval(gameTimer);
        gameTimer = null;
    }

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
            gameTimer = setInterval(() => {
                if (gameState && gameState.isGameOver !== true && gameState.isGameOver !== 'true' && gameState.isGameOver !== 1) {
                    moveDown();
                } else {
                    if (gameTimer) {
                        clearInterval(gameTimer);
                        gameTimer = null;
                    }
                    if (gameState && (gameState.isGameOver === true || gameState.isGameOver === 'true' || gameState.isGameOver === 1)) {
                        console.log('Game over detected in timer');
                        showGameOver();
                    }
                }
            }, 1000);
        }
    } catch (error) {
        console.error('Error starting game:', error);
        alert('无法连接到服务器: ' + error.message);
    }
}

async function moveLeft() {
    await movePiece('left');
}

async function moveRight() {
    await movePiece('right');
}

async function moveDown() {
    await movePiece('down');
}

async function rotate() {
    if (!sessionId || !gameState || gameState.isGameOver) return;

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
    }
}

async function drop() {
    if (!sessionId || !gameState || gameState.isGameOver) return;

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
    }
}

async function movePiece(direction) {
    if (!sessionId || !gameState || gameState.isGameOver) return;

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
