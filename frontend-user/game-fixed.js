const API_BASE_URL = 'http://localhost:5001';
let sessionId = '';
let gameState = null;
let gameTimer = null;
let isMoving = false; // Flag to prevent concurrent moves
let moveQueue = []; // Queue for pending moves
let processingMove = false; // Flag to indicate if we're processing a move
let scoreSaved = false; // 标记当前游戏是否已保存分数

let canvas = null;
let ctx = null;
const cellSize = 30;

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
        
        console.log('Starting game initialization...');
        scoreSaved = false; // 重置保存标记
        startNewGame();
        setupKeyboard();
    } catch (error) {
        console.error('Error during initialization:', error);
        showModal('错误', '游戏初始化失败: ' + error.message, 'error');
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
    console.log('startNewGame() called');
    
    if (gameTimer) {
        clearInterval(gameTimer);
        gameTimer = null;
    }

    // Reset moving flag and clear queue
    isMoving = false;
    moveQueue = [];
    processingMove = false;
    scoreSaved = false; // 重置保存标记

    // Hide game over message
    const gameOverEl = document.getElementById('game-over');
    if (gameOverEl) {
        gameOverEl.style.setProperty('display', 'none', 'important');
        console.log('Game over message hidden');
    }

    try {
        console.log('Fetching from:', `${API_BASE_URL}/api/game/start`);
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
        console.log('Raw API response:', JSON.stringify(data, null, 2));
        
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
            console.warn('Invalid board, creating default');
            gameState.board = Array(20).fill(null).map(() => Array(10).fill(0));
        }
        
        // Normalize currentPiece - ensure it's a 4x4 array
        if (!Array.isArray(gameState.currentPiece)) {
            console.warn('Invalid currentPiece, creating default');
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
            console.warn('Invalid currentPosition, using default');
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
        // Only set to true if explicitly true, otherwise false
        const isGameOverValue = gameState.isGameOver;
        console.log('Raw isGameOver value:', isGameOverValue, typeof isGameOverValue);
        
        // Only treat as true if explicitly true or 1
        if (isGameOverValue === true || isGameOverValue === 1 || isGameOverValue === 'true' || isGameOverValue === '1') {
            gameState.isGameOver = true;
            console.log('Set isGameOver to TRUE (explicitly true)');
        } else {
            // Everything else is false
            gameState.isGameOver = false;
            console.log('Set isGameOver to FALSE');
        }
        
        console.log('Final gameState:', {
            score: gameState.score,
            lines: gameState.lines,
            level: gameState.level,
            isGameOver: gameState.isGameOver,
            currentPosition: gameState.currentPosition,
            currentPiece: gameState.currentPiece
        });
        
        updateUI();
        
        // Draw after a short delay
        setTimeout(() => {
            drawGame();
        }, 50);

        // Start game timer only if NOT game over
        // Double check: only show game over if explicitly true
        if (gameState.isGameOver !== true) {
            console.log('Starting game timer - game is active, isGameOver:', gameState.isGameOver);
            // Start with a delay to ensure everything is initialized
            setTimeout(() => {
                if (gameState && gameState.isGameOver !== true && !gameTimer) {
                    // Calculate fall speed based on level (faster as level increases)
                    const baseSpeed = 1000; // 1 second base
                    const levelSpeed = Math.max(100, baseSpeed - (gameState.level - 1) * 100); // Faster as level increases
                    
                    gameTimer = setInterval(async () => {
                        if (gameState && gameState.isGameOver !== true && sessionId) {
                            console.log('Auto-moving piece down');
                            try {
                                await moveDown();
                            } catch (error) {
                                console.error('Error in auto-move:', error);
                                // If session is invalid, stop the timer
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
                                console.log('Game over detected in timer');
                                showGameOver();
                            }
                        }
                    }, levelSpeed);
                }
            }, 500);
        } else {
            console.warn('Game started in game over state! isGameOver:', gameState.isGameOver);
            showGameOver();
        }
    } catch (error) {
        console.error('Error starting game:', error);
        console.error('Error stack:', error.stack);
        showModal('错误', '无法连接到服务器: ' + error.message, 'error');
    }
}

async function moveLeft() {
    console.log('moveLeft() called');
    if (!sessionId || !gameState) {
        console.warn('Cannot move left: sessionId or gameState is null');
        return;
    }
    if (gameState.isGameOver === true) {
        console.warn('Cannot move left: game is over');
        return;
    }
    // Limit queue size to prevent too many pending moves
    if (moveQueue.length >= 3) {
        console.log('Move queue full, ignoring left');
        return;
    }
    // Add to queue instead of executing immediately
    moveQueue.push('left');
    processMoveQueue();
}

async function moveRight() {
    console.log('moveRight() called');
    if (!sessionId || !gameState) {
        console.warn('Cannot move right: sessionId or gameState is null');
        return;
    }
    if (gameState.isGameOver === true) {
        console.warn('Cannot move right: game is over');
        return;
    }
    // Limit queue size to prevent too many pending moves
    if (moveQueue.length >= 3) {
        console.log('Move queue full, ignoring right');
        return;
    }
    // Add to queue instead of executing immediately
    moveQueue.push('right');
    processMoveQueue();
}

async function moveDown() {
    await movePiece('down');
}

async function rotate() {
    if (!sessionId || !gameState || gameState.isGameOver === true) {
        console.log('Rotate blocked - game over or invalid state');
        return;
    }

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
            // Normalize the response
            normalizeGameState(newState);
            gameState = newState;
            updateUI();
            drawGame();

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
    if (!sessionId || !gameState || gameState.isGameOver === true) {
        console.log('Drop blocked - game over or invalid state');
        return;
    }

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
            normalizeGameState(newState);
            gameState = newState;
            updateUI();
            drawGame();

            if (gameState.isGameOver === true) {
                if (gameTimer) {
                    clearInterval(gameTimer);
                    gameTimer = null;
                }
                showGameOver();
            }
            // Note: Timer will continue automatically, no need to restart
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
        // Get current state before move to verify
        const beforePos = gameState ? [...(gameState.currentPosition || [])] : null;
        console.log(`Processing ${direction} move, before position:`, beforePos);
        
        await movePiece(direction);
        
        // Verify position changed correctly
        if (gameState && gameState.currentPosition) {
            const afterPos = gameState.currentPosition;
            console.log(`After ${direction} move, position:`, afterPos);
            
            // If position didn't change and we're not at boundary, log warning
            if (beforePos && afterPos && beforePos[0] === afterPos[0] && beforePos[1] === afterPos[1]) {
                console.log(`Position unchanged after ${direction} move - likely blocked by boundary`);
            }
        }
        
        // Small delay between moves to prevent too rapid requests
        if (moveQueue.length > 0) {
            await new Promise(resolve => setTimeout(resolve, 100)); // Increased delay
        }
    }
    
    processingMove = false;
}

async function movePiece(direction) {
    if (!sessionId || !gameState || gameState.isGameOver === true) {
        console.log('Move blocked - game over or invalid state, direction:', direction);
        return;
    }

    // Store current state for verification
    const currentPos = gameState.currentPosition ? [...gameState.currentPosition] : null;
    const expectedDirection = direction;

    try {
        console.log('Sending move request:', direction, 'sessionId:', sessionId, 'current position:', currentPos);
        const response = await fetch(`${API_BASE_URL}/api/game/${sessionId}/move`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ direction: expectedDirection }) // Ensure direction is correct
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.error('Move failed:', response.status, errorText);
            
            // Handle session not found (404) - restart game
            if (response.status === 404) {
                console.warn('Session not found, restarting game...');
                if (gameTimer) {
                    clearInterval(gameTimer);
                    gameTimer = null;
                }
                // Clear queue
                moveQueue = [];
                processingMove = false;
                // Restart the game
                await startNewGame();
                return;
            }
            
            return;
        }

        const newState = await response.json();
        if (newState) {
            console.log('Move response received:', direction, 'new position:', newState.currentPosition, 'raw state:', JSON.stringify(newState.currentPosition));
            
            // Verify direction matches BEFORE normalization
            if (newState.currentPosition && currentPos) {
                const newPos = newState.currentPosition;
                const posChanged = newPos[0] !== currentPos[0] || newPos[1] !== currentPos[1];
                
                // Verify direction is correct
                if (direction === 'left' && posChanged && newPos[1] > currentPos[1]) {
                    console.error('ERROR: Left move resulted in right movement!', {
                        before: currentPos,
                        after: newPos,
                        direction: direction
                    });
                } else if (direction === 'right' && posChanged && newPos[1] < currentPos[1]) {
                    console.error('ERROR: Right move resulted in left movement!', {
                        before: currentPos,
                        after: newPos,
                        direction: direction
                    });
                }
            }
            
            // Normalize BEFORE updating gameState
            normalizeGameState(newState);
            
            console.log('After normalization, position:', newState.currentPosition);
            
            // Update game state atomically
            gameState = newState;
            updateUI();
            drawGame();

            if (gameState.isGameOver === true) {
                if (gameTimer) {
                    clearInterval(gameTimer);
                    gameTimer = null;
                }
                // Clear queue
                moveQueue = [];
                processingMove = false;
                showGameOver();
            }
            // Note: Timer will continue automatically, no need to restart
        } else {
            console.warn('Move response is null');
        }
    } catch (error) {
        console.error('Error moving:', error);
        console.error('Error details:', error.message, error.stack);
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
        console.warn('Invalid currentPosition, using default [0, 3]');
        state.currentPosition = [0, 3];
    } else {
        const y = Number(state.currentPosition[0]);
        const x = Number(state.currentPosition[1]);
        
        // Only use default if value is truly invalid (NaN or null)
        if (isNaN(y) || y === null || y === undefined) {
            console.warn('Invalid Y position, using 0');
            state.currentPosition[0] = 0;
        } else {
            state.currentPosition[0] = y;
        }
        
        if (isNaN(x) || x === null || x === undefined) {
            console.warn('Invalid X position, using 3');
            state.currentPosition[1] = 3;
        } else {
            state.currentPosition[1] = x;
        }
    }
    
    // Normalize isGameOver - only true if explicitly true
    const isGameOverValue = state.isGameOver;
    if (isGameOverValue === true || isGameOverValue === 1 || isGameOverValue === 'true' || isGameOverValue === '1') {
        state.isGameOver = true;
    } else {
        // Everything else (false, 0, null, undefined, '', etc.) is false
        state.isGameOver = false;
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
        
        if (scoreEl) scoreEl.textContent = gameState.score || 0;
        if (linesEl) linesEl.textContent = gameState.lines || 0;
    } catch (error) {
        console.error('Error updating UI:', error);
    }
}

function drawGame() {
    if (!gameState || !ctx || !canvas) {
        console.warn('Cannot draw: missing required objects');
        return;
    }

    try {
        // Clear canvas
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Draw board with modern gradient colors
        if (Array.isArray(gameState.board)) {
            for (let i = 0; i < gameState.board.length && i < 20; i++) {
                const row = gameState.board[i];
                if (Array.isArray(row)) {
                    for (let j = 0; j < row.length && j < 10; j++) {
                        if (row[j] === 1) {
                            // Modern gradient for placed blocks
                            const gradient = ctx.createLinearGradient(
                                j * cellSize, i * cellSize,
                                (j + 1) * cellSize, (i + 1) * cellSize
                            );
                            gradient.addColorStop(0, '#3a3a5a');
                            gradient.addColorStop(0.5, '#2a2a4a');
                            gradient.addColorStop(1, '#1a1a3a');
                            ctx.fillStyle = gradient;
                            ctx.fillRect(j * cellSize, i * cellSize, cellSize - 1, cellSize - 1);
                            
                            // Subtle highlight
                            ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
                            ctx.fillRect(j * cellSize, i * cellSize, cellSize - 1, 2);
                            ctx.fillRect(j * cellSize, i * cellSize, 2, cellSize - 1);
                        }
                    }
                }
            }
        }

        // Draw current piece - with extra safety
        if (Array.isArray(gameState.currentPiece) &&
            Array.isArray(gameState.currentPosition) &&
            gameState.currentPosition.length >= 2) {
            
            const posY = Number(gameState.currentPosition[0]);
            const posX = Number(gameState.currentPosition[1]);
            
            if (isNaN(posY) || isNaN(posX)) {
                console.warn('Invalid position values:', posY, posX);
                return;
            }
            
            // Modern gradient for current piece
            for (let i = 0; i < gameState.currentPiece.length && i < 4; i++) {
                const pieceRow = gameState.currentPiece[i];
                if (!Array.isArray(pieceRow)) {
                    continue;
                }
                for (let j = 0; j < pieceRow.length && j < 4; j++) {
                    if (pieceRow[j] === 1) {
                        const x = (posX + j) * cellSize;
                        const y = (posY + i) * cellSize;
                        if (x >= 0 && y >= 0 && x < canvas.width && y < canvas.height) {
                            // Create gradient for each block
                            const gradient = ctx.createLinearGradient(
                                x, y,
                                x + cellSize, y + cellSize
                            );
                            gradient.addColorStop(0, '#00ffff');
                            gradient.addColorStop(0.5, '#00cccc');
                            gradient.addColorStop(1, '#0099aa');
                            ctx.fillStyle = gradient;
                            ctx.fillRect(x, y, cellSize - 1, cellSize - 1);
                            
                            // Modern highlight effect
                            ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
                            ctx.fillRect(x, y, cellSize - 1, 3);
                            ctx.fillRect(x, y, 3, cellSize - 1);
                            
                            // Subtle glow
                            ctx.shadowColor = '#00ffff';
                            ctx.shadowBlur = 5;
                            ctx.fillStyle = 'rgba(0, 255, 255, 0.2)';
                            ctx.fillRect(x + 1, y + 1, cellSize - 3, cellSize - 3);
                            ctx.shadowBlur = 0;
                        }
                    }
                }
            }
        }
    } catch (error) {
        console.error('Error drawing game:', error);
        console.error('Error details:', {
            hasGameState: !!gameState,
            hasCtx: !!ctx,
            hasCanvas: !!canvas,
            currentPiece: gameState?.currentPiece,
            currentPosition: gameState?.currentPosition
        });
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
    // 如果已经保存过，不再重复保存
    if (scoreSaved || !sessionId || !gameState) {
        return;
    }
    
    // 只有当游戏真正结束时才保存
    if (gameState.isGameOver !== true) {
        return;
    }
    
    // 如果分数为0，不保存
    if (!gameState.score || gameState.score === 0) {
        console.log('Score is 0, skipping auto-save');
        return;
    }
    
    try {
        console.log('Auto-saving score:', {
            playerName: 'Player1',
            points: gameState.score,
            lines: gameState.lines,
            level: gameState.level
        });
        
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
            const result = await response.json();
            console.log('Score auto-saved successfully:', result);
            
        } else {
            const errorText = await response.text();
            console.error('Auto-save score failed:', response.status, errorText);
        }
    } catch (error) {
        console.error('Error auto-saving score:', error);
    }
}

function showGameOver() {
    console.log('showGameOver() called');
    try {
        const gameOverEl = document.getElementById('game-over');
        if (gameOverEl) {
            gameOverEl.style.setProperty('display', 'block', 'important');
            console.log('Game over message displayed');
        } else {
            console.error('Game over element not found');
        }
        
        // 自动保存分数
        autoSaveScore();
    } catch (error) {
        console.error('Error showing game over:', error);
    }
}

// Global error handlers
window.addEventListener('error', (event) => {
    console.error('Global error:', {
        message: event.message,
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno,
        error: event.error
    });
});

window.addEventListener('unhandledrejection', (event) => {
    console.error('Unhandled promise rejection:', event.reason);
});
