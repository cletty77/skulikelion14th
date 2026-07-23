const BOARD_SIZE = 15;
const EMPTY = null;
const BLACK = "black";
const WHITE = "white";
const DIRECTIONS = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
];

const boardElement = document.getElementById("board");
const statusElement = document.getElementById("status");
const resetButton = document.getElementById("resetButton");

let board = [];
let currentTurn = BLACK;
let gameOver = false;

function createBoard() {
  boardElement.innerHTML = "";
  boardElement.style.setProperty("--board-size", `${BOARD_SIZE}`);

  for (let row = 0; row < BOARD_SIZE; row += 1) {
    for (let col = 0; col < BOARD_SIZE; col += 1) {
      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = "cell";
      cell.dataset.row = row;
      cell.dataset.col = col;
      cell.setAttribute("role", "gridcell");
      cell.setAttribute("aria-label", `${row + 1}행 ${col + 1}열`);
      cell.addEventListener("click", () => handleCellClick(row, col));
      boardElement.appendChild(cell);
    }
  }
}

function handleCellClick(row, col) {
  if (gameOver) {
    setMessage("게임이 끝났습니다. 다시 시작을 눌러주세요.");
    return;
  }

  if (board[row][col] !== EMPTY) {
    setMessage("이미 돌이 놓인 자리입니다.");
    return;
  }

  if (currentTurn === BLACK) {
    const forbidden = isForbiddenMove(row, col);
    if (forbidden.blocked) {
      setMessage(`흑은 ${forbidden.reason} 위치에 둘 수 없습니다.`);
      return;
    }
  }

  placeStone(row, col, currentTurn);

  const winningCells = checkWin(row, col, currentTurn);
  if (winningCells.length === 5) {
    gameOver = true;
    markWinningCells(winningCells);
    setMessage(`${currentTurn === BLACK ? "흑" : "백"} 승리입니다.`);
    return;
  }

  currentTurn = currentTurn === BLACK ? WHITE : BLACK;
  setMessage(`${currentTurn === BLACK ? "흑" : "백"} 차례입니다.`);
}

function placeStone(row, col, color) {
  board[row][col] = color;
  const cell = getCell(row, col);
  cell.classList.add(color);
  cell.setAttribute("aria-label", `${row + 1}행 ${col + 1}열 ${color === BLACK ? "흑돌" : "백돌"}`);
}

function removeStone(row, col) {
  board[row][col] = EMPTY;
  const cell = getCell(row, col);
  if (cell) {
    cell.classList.remove(BLACK, WHITE, "win");
    cell.setAttribute("aria-label", `${row + 1}행 ${col + 1}열`);
  }
}

function checkWin(row, col, color) {
  for (const direction of DIRECTIONS) {
    const cells = collectContinuousCells(row, col, direction, color);
    if (cells.length === 5) {
      return cells;
    }
  }
  return [];
}

function isForbiddenMove(row, col) {
  board[row][col] = BLACK;

  let result = { blocked: false, reason: "" };
  if (isOverline(row, col, BLACK)) {
    result = { blocked: true, reason: "장목 금수" };
  } else {
    const openThrees = countOpenThrees(row, col);
    const openFours = countOpenFours(row, col);

    if (openThrees >= 2) {
      result = { blocked: true, reason: "3-3 금수" };
    } else if (openFours >= 2) {
      result = { blocked: true, reason: "4-4 금수" };
    }
  }

  board[row][col] = EMPTY;
  return result;
}

function isOverline(row, col, color) {
  return DIRECTIONS.some((direction) => countContinuous(row, col, direction, color) >= 6);
}

function countOpenThrees(row, col) {
  return DIRECTIONS.reduce((total, direction) => {
    return total + (createsOpenThree(row, col, direction) ? 1 : 0);
  }, 0);
}

function countOpenFours(row, col) {
  return DIRECTIONS.reduce((total, direction) => {
    return total + (isOpenFour(row, col, direction, BLACK) ? 1 : 0);
  }, 0);
}

function getLine(row, col, direction, radius = 5) {
  const [dr, dc] = direction;
  const points = [];
  let text = "";

  for (let offset = -radius; offset <= radius; offset += 1) {
    const r = row + dr * offset;
    const c = col + dc * offset;
    points.push({ row: r, col: c, offset });

    if (!isInside(r, c)) {
      text += "#";
    } else if (board[r][c] === BLACK) {
      text += "B";
    } else if (board[r][c] === WHITE) {
      text += "W";
    } else {
      text += ".";
    }
  }

  return { text, points };
}

function createsOpenThree(row, col, direction) {
  if (isOpenFour(row, col, direction, BLACK)) {
    return false;
  }

  const candidates = getEmptyPointsOnDirection(row, col, direction, 4);
  return candidates.some((point) => {
    board[point.row][point.col] = BLACK;
    const createsFour = !isOverline(point.row, point.col, BLACK)
      && checkDirectionalExactFive(point.row, point.col, direction, BLACK).length === 0
      && isOpenFour(point.row, point.col, direction, BLACK);
    board[point.row][point.col] = EMPTY;
    return createsFour;
  });
}

function isOpenFour(row, col, direction, color) {
  const winningMoves = getDirectionalWinningMoves(row, col, direction, color);
  return winningMoves.length >= 2;
}

function getDirectionalWinningMoves(row, col, direction, color) {
  const moves = [];
  const candidates = getEmptyPointsOnDirection(row, col, direction, 5);

  for (const point of candidates) {
    board[point.row][point.col] = color;
    const exactFive = checkDirectionalExactFive(point.row, point.col, direction, color);
    const overline = color === BLACK && isOverline(point.row, point.col, color);
    board[point.row][point.col] = EMPTY;

    if (exactFive.length === 5 && !overline) {
      moves.push(point);
    }
  }

  return uniquePoints(moves);
}

function checkDirectionalExactFive(row, col, direction, color) {
  const cells = collectContinuousCells(row, col, direction, color);
  return cells.length === 5 ? cells : [];
}

function collectContinuousCells(row, col, direction, color) {
  const [dr, dc] = direction;
  const cells = [{ row, col }];

  for (const sign of [-1, 1]) {
    let r = row + dr * sign;
    let c = col + dc * sign;
    while (isInside(r, c) && board[r][c] === color) {
      if (sign === -1) {
        cells.unshift({ row: r, col: c });
      } else {
        cells.push({ row: r, col: c });
      }
      r += dr * sign;
      c += dc * sign;
    }
  }

  return cells;
}

function countContinuous(row, col, direction, color) {
  return collectContinuousCells(row, col, direction, color).length;
}

function getEmptyPointsOnDirection(row, col, direction, radius) {
  const [dr, dc] = direction;
  const points = [];

  for (let offset = -radius; offset <= radius; offset += 1) {
    const r = row + dr * offset;
    const c = col + dc * offset;
    if (isInside(r, c) && board[r][c] === EMPTY) {
      points.push({ row: r, col: c });
    }
  }

  return uniquePoints(points);
}

function uniquePoints(points) {
  const seen = new Set();
  return points.filter((point) => {
    const key = `${point.row},${point.col}`;
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
}

function markWinningCells(cells) {
  cells.forEach(({ row, col }) => getCell(row, col).classList.add("win"));
}

function resetGame() {
  board = Array.from({ length: BOARD_SIZE }, () => Array(BOARD_SIZE).fill(EMPTY));
  currentTurn = BLACK;
  gameOver = false;

  document.querySelectorAll(".cell").forEach((cell) => {
    cell.classList.remove(BLACK, WHITE, "win");
  });

  setMessage("흑 차례입니다.");
}

function setMessage(text) {
  statusElement.textContent = text;
}

function getCell(row, col) {
  return boardElement.querySelector(`[data-row="${row}"][data-col="${col}"]`);
}

function isInside(row, col) {
  return row >= 0 && row < BOARD_SIZE && col >= 0 && col < BOARD_SIZE;
}

function runOmokRuleChecks() {
  const results = [];
  const record = (name, passed) => results.push({ name, passed });

  resetGame();
  record("흑 선공", currentTurn === BLACK);

  resetGame();
  board[7][3] = BLACK;
  board[7][4] = BLACK;
  board[7][5] = BLACK;
  board[7][6] = BLACK;
  board[7][7] = BLACK;
  record("가로 정확히 5목", checkWin(7, 7, BLACK).length === 5);

  resetGame();
  board[2][4] = BLACK;
  board[3][4] = BLACK;
  board[4][4] = BLACK;
  board[5][4] = BLACK;
  board[6][4] = BLACK;
  record("세로 정확히 5목", checkWin(6, 4, BLACK).length === 5);

  resetGame();
  board[4][4] = BLACK;
  board[5][5] = BLACK;
  board[6][6] = BLACK;
  board[7][7] = BLACK;
  board[8][8] = BLACK;
  record("대각선 정확히 5목", checkWin(8, 8, BLACK).length === 5);

  resetGame();
  board[7][2] = BLACK;
  board[7][3] = BLACK;
  board[7][4] = BLACK;
  board[7][5] = BLACK;
  board[7][6] = BLACK;
  record("흑 장목 금수", isForbiddenMove(7, 7).reason === "장목 금수");

  resetGame();
  board[7][6] = BLACK;
  board[7][8] = BLACK;
  board[6][7] = BLACK;
  board[8][7] = BLACK;
  record("흑 3-3 금수", isForbiddenMove(7, 7).reason === "3-3 금수");

  resetGame();
  board[7][5] = BLACK;
  board[7][6] = BLACK;
  board[7][8] = BLACK;
  board[5][7] = BLACK;
  board[6][7] = BLACK;
  board[8][7] = BLACK;
  record("흑 4-4 금수", isForbiddenMove(7, 7).reason === "4-4 금수");

  resetGame();
  return results;
}

resetButton.addEventListener("click", resetGame);
createBoard();
resetGame();

window.omokDebug = {
  get board() {
    return board;
  },
  resetGame,
  checkWin,
  isForbiddenMove,
  isOverline,
  countOpenThrees,
  countOpenFours,
  getLine,
  runOmokRuleChecks,
};
