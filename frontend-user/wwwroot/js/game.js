window.drawGame = (board, currentPiece, currentPosition) => {
    try {
        const canvas = document.querySelector('canvas');
        if (!canvas) {
            console.warn('Canvas not found');
            return;
        }
        
        const ctx = canvas.getContext('2d');
        if (!ctx) {
            console.warn('Cannot get canvas context');
            return;
        }
        
        const cellSize = 30;
        
        // Clear canvas
        ctx.clearRect(0, 0, 300, 600);
        
        // Draw board
        if (board && Array.isArray(board)) {
            for (let i = 0; i < board.length; i++) {
                if (board[i] && Array.isArray(board[i])) {
                    for (let j = 0; j < board[i].length; j++) {
                        if (board[i][j] === 1) {
                            ctx.fillStyle = '#333';
                            ctx.fillRect(j * cellSize, i * cellSize, cellSize - 1, cellSize - 1);
                        }
                    }
                }
            }
        }
        
        // Draw current piece
        if (currentPiece && Array.isArray(currentPiece) && currentPiece.length > 0 &&
            currentPosition && Array.isArray(currentPosition) && 
            currentPosition.length >= 2 &&
            typeof currentPosition[0] === 'number' && 
            typeof currentPosition[1] === 'number' &&
            !isNaN(currentPosition[0]) && !isNaN(currentPosition[1])) {
            ctx.fillStyle = '#ff6b6b';
            for (let i = 0; i < currentPiece.length; i++) {
                if (currentPiece[i] && Array.isArray(currentPiece[i])) {
                    for (let j = 0; j < currentPiece[i].length; j++) {
                        if (currentPiece[i][j] === 1) {
                            const x = (currentPosition[1] + j) * cellSize;
                            const y = (currentPosition[0] + i) * cellSize;
                            if (x >= 0 && y >= 0 && x < 300 && y < 600) {
                                ctx.fillRect(x, y, cellSize - 1, cellSize - 1);
                            }
                        }
                    }
                }
            }
        }
    } catch (error) {
        console.error('Error in drawGame:', error);
    }
};

window.setupKeyboard = (dotNetRef) => {
    document.addEventListener('keydown', function(e) {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === ' ') {
            e.preventDefault();
            dotNetRef.invokeMethodAsync('HandleKey', e.key);
        }
    });
};
