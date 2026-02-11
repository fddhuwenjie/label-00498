// 游戏状态管理
let gameState = {
    board: null,
    currentPiece: null,
    currentPosition: null,
    isPaused: false,
    isGameOver: false
};

// 按键状态追踪，防止重复触发
let keyStates = {};
let lastKeyTime = {};
const KEY_REPEAT_DELAY = 80; // 按键重复延迟(ms)

// 颜色配置
const COLORS = {
    board: '#333',
    piece: '#ff6b6b',
    ghost: 'rgba(255, 107, 107, 0.3)',
    grid: '#1a1a1a'
};

window.drawGame = (board, currentPiece, currentPosition) => {
    try {
        const canvas = document.querySelector('canvas');
        if (!canvas) return;
        
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        
        const cellSize = 30;
        
        // 更新本地状态
        gameState.board = board;
        gameState.currentPiece = currentPiece;
        gameState.currentPosition = currentPosition;
        
        // 清空画布
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, 300, 600);
        
        // 绘制网格线
        ctx.strokeStyle = COLORS.grid;
        ctx.lineWidth = 0.5;
        for (let i = 0; i <= 20; i++) {
            ctx.beginPath();
            ctx.moveTo(0, i * cellSize);
            ctx.lineTo(300, i * cellSize);
            ctx.stroke();
        }
        for (let j = 0; j <= 10; j++) {
            ctx.beginPath();
            ctx.moveTo(j * cellSize, 0);
            ctx.lineTo(j * cellSize, 600);
            ctx.stroke();
        }
        
        // 绘制已固定的方块
        if (board && Array.isArray(board)) {
            for (let i = 0; i < board.length; i++) {
                if (board[i] && Array.isArray(board[i])) {
                    for (let j = 0; j < board[i].length; j++) {
                        if (board[i][j] === 1) {
                            drawBlock(ctx, j, i, COLORS.board, cellSize);
                        }
                    }
                }
            }
        }
        
        // 绘制幽灵方块（预览落点）
        if (currentPiece && currentPosition && !gameState.isPaused) {
            const ghostY = calculateGhostPosition(board, currentPiece, currentPosition);
            if (ghostY !== currentPosition[0]) {
                drawPiece(ctx, currentPiece, [ghostY, currentPosition[1]], COLORS.ghost, cellSize);
            }
        }
        
        // 绘制当前方块
        if (currentPiece && Array.isArray(currentPiece) && currentPiece.length > 0 &&
            currentPosition && Array.isArray(currentPosition) && 
            currentPosition.length >= 2 &&
            typeof currentPosition[0] === 'number' && 
            typeof currentPosition[1] === 'number' &&
            !isNaN(currentPosition[0]) && !isNaN(currentPosition[1])) {
            drawPiece(ctx, currentPiece, currentPosition, COLORS.piece, cellSize);
        }
        
        // 如果暂停，显示暂停覆盖层
        if (gameState.isPaused) {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
            ctx.fillRect(0, 0, 300, 600);
            ctx.fillStyle = '#fff';
            ctx.font = 'bold 36px Arial';
            ctx.textAlign = 'center';
            ctx.fillText('暂停', 150, 290);
            ctx.font = '18px Arial';
            ctx.fillText('按 P 或 ESC 继续', 150, 330);
        }
    } catch (error) {
        console.error('Error in drawGame:', error);
    }
};

function drawBlock(ctx, x, y, color, cellSize) {
    const padding = 1;
    ctx.fillStyle = color;
    ctx.fillRect(
        x * cellSize + padding, 
        y * cellSize + padding, 
        cellSize - padding * 2, 
        cellSize - padding * 2
    );
    
    // 添加高光效果
    ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.fillRect(
        x * cellSize + padding, 
        y * cellSize + padding, 
        cellSize - padding * 2, 
        3
    );
}

function drawPiece(ctx, piece, position, color, cellSize) {
    for (let i = 0; i < piece.length; i++) {
        if (piece[i] && Array.isArray(piece[i])) {
            for (let j = 0; j < piece[i].length; j++) {
                if (piece[i][j] === 1) {
                    const x = position[1] + j;
                    const y = position[0] + i;
                    if (x >= 0 && y >= 0 && x < 10 && y < 20) {
                        drawBlock(ctx, x, y, color, cellSize);
                    }
                }
            }
        }
    }
}

function calculateGhostPosition(board, piece, position) {
    if (!board || !piece || !position) return position[0];
    
    let ghostY = position[0];
    while (ghostY < 20) {
        if (!canPlace(board, piece, [ghostY + 1, position[1]])) {
            break;
        }
        ghostY++;
    }
    return ghostY;
}

function canPlace(board, piece, position) {
    if (!board || !piece || !position) return false;
    
    for (let i = 0; i < piece.length; i++) {
        if (!piece[i]) continue;
        for (let j = 0; j < piece[i].length; j++) {
            if (piece[i][j] === 1) {
                const newY = position[0] + i;
                const newX = position[1] + j;
                
                if (newY >= 20 || newX < 0 || newX >= 10) {
                    return false;
                }
                if (newY >= 0 && board[newY] && board[newY][newX] === 1) {
                    return false;
                }
            }
        }
    }
    return true;
}

window.setupKeyboard = (dotNetRef) => {
    // 移除旧的事件监听器
    document.removeEventListener('keydown', handleKeyDown);
    document.removeEventListener('keyup', handleKeyUp);
    
    // 存储引用
    window.dotNetRef = dotNetRef;
    
    // 添加新的事件监听器
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('keyup', handleKeyUp);
};

function handleKeyDown(e) {
    const key = e.key;
    const validKeys = ['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', ' ', 'p', 'P', 'Escape'];
    
    if (!validKeys.includes(key)) return;
    
    e.preventDefault();
    
    // 暂停/继续切换
    if (key === 'p' || key === 'P' || key === 'Escape') {
        if (window.dotNetRef) {
            window.dotNetRef.invokeMethodAsync('TogglePause');
        }
        return;
    }
    
    // 如果暂停中，不处理其他按键
    if (gameState.isPaused) return;
    
    const now = Date.now();
    
    // 检查按键重复延迟
    if (keyStates[key] && lastKeyTime[key] && (now - lastKeyTime[key]) < KEY_REPEAT_DELAY) {
        return;
    }
    
    keyStates[key] = true;
    lastKeyTime[key] = now;
    
    if (window.dotNetRef) {
        window.dotNetRef.invokeMethodAsync('HandleKey', key);
    }
}

function handleKeyUp(e) {
    keyStates[e.key] = false;
}

window.setGamePaused = (isPaused) => {
    gameState.isPaused = isPaused;
    // 重新绘制以显示暂停状态
    if (gameState.board && gameState.currentPiece && gameState.currentPosition) {
        window.drawGame(gameState.board, gameState.currentPiece, gameState.currentPosition);
    }
};

window.setGameOver = (isOver) => {
    gameState.isGameOver = isOver;
};
