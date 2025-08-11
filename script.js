document.addEventListener('DOMContentLoaded', () => {
    const boardElement = document.getElementById('game-board');
    const player1PiecesContainer = document.getElementById('player1-pieces');
    const player2PiecesContainer = document.getElementById('player2-pieces');
    const statusMessageElement = document.getElementById('status-message');
    const resetButton = document.getElementById('reset-button');

    const PIECES_PER_PLAYER = { 1: 2, 2: 2, 3: 2 };
    let currentPlayer = 1;
    let selectedPiece = null; // Stores { player, size, sourceIndex (optional) }
    let boardState = [];
    let playerPieces = {};
    let gameOver = false;

    function initializeGame() {
        boardState = Array(9).fill(null).map(() => []);
        playerPieces = {
            1: JSON.parse(JSON.stringify(PIECES_PER_PLAYER)),
            2: JSON.parse(JSON.stringify(PIECES_PER_PLAYER))
        };
        currentPlayer = 1;
        selectedPiece = null;
        gameOver = false;
        render();
    }

    function render() {
        // Render board
        boardElement.innerHTML = '';
        for (let i = 0; i < 9; i++) {
            const cell = document.createElement('div');
            cell.classList.add('cell');
            cell.dataset.index = i;
            const stack = boardState[i];
            if (stack.length > 0) {
                const topPiece = stack[stack.length - 1];
                const pieceElement = createPieceElement(topPiece.player, topPiece.size, i); // Pass index for board pieces
                cell.appendChild(pieceElement);
            }
            boardElement.appendChild(cell);
        }

        // Render player pieces
        renderPiecesForPlayer(1, player1PiecesContainer, 'プレイヤー 1 (青)');
        renderPiecesForPlayer(2, player2PiecesContainer, 'CPU (赤)');
        
        // Update status
        updateStatus();

        // Add fresh event listeners
        addEventListeners();
    }

    function renderPiecesForPlayer(player, container, title) {
        container.innerHTML = `<h2>${title}</h2>`;
        Object.keys(playerPieces[player]).sort((a,b) => a-b).forEach(size => {
            for (let i = 0; i < playerPieces[player][size]; i++) {
                const pieceElement = createPieceElement(player, parseInt(size));
                container.appendChild(pieceElement);
            }
        });
    }

    function createPieceElement(player, size, sourceIndex = null) {
        const piece = document.createElement('div');
        piece.classList.add('piece', `player${player}`, `size-${size}`);
        piece.dataset.player = player;
        piece.dataset.size = size;
        if (sourceIndex !== null) {
            piece.dataset.sourceIndex = sourceIndex; // Mark as board piece
        }
        // Add selected class if this piece matches the selected one
        if (selectedPiece && selectedPiece.player === player && selectedPiece.size === size && selectedPiece.sourceIndex === sourceIndex) {
             piece.classList.add('selected');
        }
        return piece;
    }

    function addEventListeners() {
        resetButton.onclick = initializeGame;
        document.querySelectorAll('#player1-pieces .piece').forEach(p => p.onclick = handleSelectPiece);
        document.querySelectorAll('.cell').forEach(c => c.onclick = handlePlacePiece);
    }

    function handleSelectPiece(event) {
        if (gameOver || currentPlayer !== 1) return;
        event.stopPropagation();
        const pieceElement = event.currentTarget;
        const size = parseInt(pieceElement.dataset.size);
        const sourceIndex = pieceElement.dataset.sourceIndex ? parseInt(pieceElement.dataset.sourceIndex) : null;

        // If selecting a piece from hand
        if (sourceIndex === null) {
            if (selectedPiece && selectedPiece.sourceIndex === null && selectedPiece.size === size) {
                selectedPiece = null; // Deselect
            } else {
                selectedPiece = { player: 1, size: size, sourceIndex: null }; // Select from hand
            }
        } else { // If selecting a piece from board
            const topPieceOnBoard = boardState[sourceIndex][boardState[sourceIndex].length - 1];
            if (topPieceOnBoard.player !== currentPlayer) return; // Cannot move opponent's piece

            if (selectedPiece && selectedPiece.sourceIndex === sourceIndex) {
                selectedPiece = null; // Deselect
            } else {
                selectedPiece = { player: 1, size: size, sourceIndex: sourceIndex }; // Select from board
            }
        }
        render(); // Re-render to show selection
    }

    function handlePlacePiece(event) {
        if (gameOver || currentPlayer !== 1 || !selectedPiece) return;
        event.stopPropagation();
        const targetIndex = parseInt(event.currentTarget.dataset.index);

        // Check if moving from hand or from board
        if (selectedPiece.sourceIndex === null) { // Placing from hand
            if (!isValidMove(selectedPiece, targetIndex)) {
                alert('より大きいコマしか被せられません。');
                return;
            }
            boardState[targetIndex].push({ player: selectedPiece.player, size: selectedPiece.size });
            playerPieces[1][selectedPiece.size]--;
        } else { // Moving from board
            const sourceIndex = selectedPiece.sourceIndex;
            if (!isAdjacent(sourceIndex, targetIndex)) {
                alert('隣接するマスにしか移動できません。');
                return;
            }
            if (!isValidMove(selectedPiece, targetIndex)) {
                alert('より大きいコマしか被せられません。');
                return;
            }
            // Perform move: pop from source, push to target
            const pieceToMove = boardState[sourceIndex].pop();
            boardState[targetIndex].push(pieceToMove);
        }
        selectedPiece = null;

        if (checkWin(1)) {
            gameOver = true;
            render();
        } else {
            currentPlayer = 2;
            render();
            triggerAI();
        }
    }
    
    function isValidMove(piece, targetIndex) {
        const boardStack = boardState[targetIndex];
        const topPieceOnBoard = boardStack.length > 0 ? boardStack[boardStack.length - 1] : null;
        return !topPieceOnBoard || piece.size > topPieceOnBoard.size;
    }

    // Helper function to check if two indices are adjacent (8 directions)
    function isAdjacent(index1, index2) {
        const row1 = Math.floor(index1 / 3);
        const col1 = index1 % 3;
        const row2 = Math.floor(index2 / 3);
        const col2 = index2 % 3;

        const dRow = Math.abs(row1 - row2);
        const dCol = Math.abs(col1 - col2);

        return (dRow <= 1 && dCol <= 1) && (dRow !== 0 || dCol !== 0); // Not the same square
    }

    function triggerAI() {
        setTimeout(() => {
            const move = findBestMove();
            if (move) {
                if (move.sourceIndex === null) { // AI placing from hand
                    boardState[move.index].push({ player: 2, size: move.size });
                    playerPieces[2][move.size]--;
                } else { // AI moving from board
                    const pieceToMove = boardState[move.sourceIndex].pop();
                    boardState[move.index].push(pieceToMove);
                }
                if (checkWin(2)) {
                    gameOver = true;
                } else {
                    currentPlayer = 1;
                }
            } else {
                // No moves for AI, check for draw
                if (getPossibleMoves(1).length === 0) { // If player also has no moves
                    gameOver = true;
                    updateStatus('引き分け！'); // Custom status for draw
                } else {
                    // AI has no moves, but player might. Pass turn.
                    currentPlayer = 1;
                }
            }
            render();
        }, 1000);
    }

    function updateStatus(drawMessage = null) {
        if (drawMessage) {
            statusMessageElement.textContent = drawMessage;
        } else if (gameOver) {
            statusMessageElement.textContent = (currentPlayer === 1 ? 'あなた' : 'CPU') + 'の勝利です！';
        } else {
            statusMessageElement.textContent = currentPlayer === 1 ? 'あなたの番です' : 'CPUが考えています...';
        }
    }

    function checkWin(player) {
        const lines = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
        return lines.some(line => 
            line.every(index => {
                const stack = boardState[index];
                return stack.length > 0 && stack[stack.length - 1].player === player;
            })
        );
    }

    function findBestMove() {
        const possibleMoves = getPossibleMoves(2);
        if (possibleMoves.length === 0) return null;

        let scoredMoves = possibleMoves.map(move => ({ move, score: evaluateMove(move) }));
        scoredMoves.sort((a, b) => b.score - a.score);

        return scoredMoves[0].move;
    }

    function getPossibleMoves(player) {
        const moves = [];
        // Moves from hand
        for (let size = 1; size <= 3; size++) {
            if (playerPieces[player][size] > 0) {
                for (let i = 0; i < 9; i++) {
                    if (isValidMove({ player, size }, i)) {
                        moves.push({ player, size, index: i, sourceIndex: null });
                    }
                }
            }
        }

        // Moves from board
        for (let sourceIndex = 0; sourceIndex < 9; sourceIndex++) {
            const stack = boardState[sourceIndex];
            if (stack.length > 0 && stack[stack.length - 1].player === player) {
                const pieceToMove = stack[stack.length - 1];
                for (let targetIndex = 0; targetIndex < 9; targetIndex++) {
                    if (sourceIndex === targetIndex) continue; // Cannot move to the same square
                    if (!isAdjacent(sourceIndex, targetIndex)) continue; // Must be adjacent
                    if (isValidMove(pieceToMove, targetIndex)) {
                        moves.push({ player, size: pieceToMove.size, index: targetIndex, sourceIndex: sourceIndex });
                    }
                }
            }
        }
        return moves;
    }

    function evaluateMove(move) {
        const { player, index, sourceIndex } = move;
        const opponent = player === 1 ? 2 : 1;
        let score = 0;

        // Simulate the move
        let pieceMoved = null;
        if (sourceIndex === null) { // From hand
            boardState[index].push(move);
        } else { // From board
            pieceMoved = boardState[sourceIndex].pop();
            boardState[index].push(pieceMoved);
        }

        if (checkWin(player)) score += 1000;

        // Undo simulation
        if (sourceIndex === null) {
            boardState[index].pop();
        } else {
            boardState[index].pop();
            boardState[sourceIndex].push(pieceMoved);
        }

        // Check for blocking
        const opponentMoves = getPossibleMoves(opponent);
        for (const opMove of opponentMoves) {
            // Simulate opponent's move
            let opPieceMoved = null;
            if (opMove.sourceIndex === null) {
                boardState[opMove.index].push(opMove);
            } else {
                opPieceMoved = boardState[opMove.sourceIndex].pop();
                boardState[opMove.index].push(opPieceMoved);
            }

            if (checkWin(opponent)) score += 500;

            // Undo opponent's move
            if (opMove.sourceIndex === null) {
                boardState[opMove.index].pop();
            } else {
                boardState[opMove.index].pop();
                boardState[opMove.sourceIndex].push(opPieceMoved);
            }
        }

        const topPiece = boardState[index].length > 0 ? boardState[index][boardState[index].length - 1] : null;
        if (topPiece && topPiece.player === opponent) score += 50 * topPiece.size;

        if (index === 4) score += 5;
        return score + Math.random();
    }

    initializeGame();
});