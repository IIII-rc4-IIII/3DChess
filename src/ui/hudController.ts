import type {
  CapturedSummary,
  GameStatus,
  MovePair,
  PieceColor,
  PieceType,
  PromotionPiece,
} from '../game/chessEngine';

const BLACK_GLYPHS: Record<PieceType, string> = {
  q: '♛',
  r: '♜',
  b: '♝',
  n: '♞',
  p: '♟',
  k: '♚',
};

const WHITE_GLYPHS: Record<PieceType, string> = {
  q: '♕',
  r: '♖',
  b: '♗',
  n: '♘',
  p: '♙',
  k: '♔',
};

export interface HudCallbacks {
  onUndo: () => void;
  onToggleAutoFlip: () => void;
  onCycleView: () => void;
  onToggleSound: () => void;
  onNewGameConfirmed: () => void;
}

export class HudController {
  private turnSwatch: HTMLElement;
  private statusHeadline: HTMLElement;
  private statusDetail: HTMLElement;
  private statusBadge: HTMLElement;
  private capturedByWhiteEl: HTMLElement;
  private capturedByBlackEl: HTMLElement;
  private whiteAdvEl: HTMLElement;
  private blackAdvEl: HTMLElement;

  private btnUndo: HTMLButtonElement;
  private btnAutoFlip: HTMLButtonElement;
  private btnView: HTMLButtonElement;
  private btnViewLabel: HTMLElement;
  private btnMoves: HTMLButtonElement;
  private btnSound: HTMLButtonElement;
  private btnSoundLabel: HTMLElement;
  private iconSoundOn: SVGElement;
  private iconSoundOff: SVGElement;
  private btnNew: HTMLButtonElement;

  private promotionDialog: HTMLDialogElement;
  private newGameDialog: HTMLDialogElement;
  private gameOverDialog: HTMLDialogElement;
  private gameOverTitle: HTMLElement;
  private gameOverDetail: HTMLElement;
  private movesDrawer: HTMLDialogElement;
  private btnCloseMoves: HTMLButtonElement;
  private movesEmptyEl: HTMLElement;
  private movesListEl: HTMLOListElement;
  private movesListContainer: HTMLElement;

  private callbacks: HudCallbacks;
  private promotionResolver: ((piece: PromotionPiece | null) => void) | null = null;
  private hasMovesInGame = false;

  constructor(callbacks: HudCallbacks) {
    this.callbacks = callbacks;

    this.turnSwatch = this.el('turn-swatch');
    this.statusHeadline = this.el('status-headline');
    this.statusDetail = this.el('status-detail');
    this.statusBadge = this.el('status-badge');
    this.capturedByWhiteEl = this.el('captured-by-white');
    this.capturedByBlackEl = this.el('captured-by-black');
    this.whiteAdvEl = this.el('white-adv');
    this.blackAdvEl = this.el('black-adv');

    this.btnUndo = this.el<HTMLButtonElement>('btn-undo');
    this.btnAutoFlip = this.el<HTMLButtonElement>('btn-autoflip');
    this.btnView = this.el<HTMLButtonElement>('btn-view');
    this.btnViewLabel = this.el('btn-view-label');
    this.btnMoves = this.el<HTMLButtonElement>('btn-moves');
    this.btnSound = this.el<HTMLButtonElement>('btn-sound');
    this.btnSoundLabel = this.el('btn-sound-label');
    this.iconSoundOn = this.el<SVGElement>('icon-sound-on');
    this.iconSoundOff = this.el<SVGElement>('icon-sound-off');
    this.btnNew = this.el<HTMLButtonElement>('btn-new');

    this.promotionDialog = this.el<HTMLDialogElement>('promotion-dialog');
    this.newGameDialog = this.el<HTMLDialogElement>('new-game-dialog');
    this.gameOverDialog = this.el<HTMLDialogElement>('gameover-dialog');
    this.gameOverTitle = this.el('gameover-title');
    this.gameOverDetail = this.el('gameover-detail');
    this.movesDrawer = this.el<HTMLDialogElement>('moves-drawer');
    this.btnCloseMoves = this.el<HTMLButtonElement>('btn-close-moves');
    this.movesEmptyEl = this.el('moves-empty');
    this.movesListEl = this.el<HTMLOListElement>('moves-list');
    this.movesListContainer = this.el('moves-list-container');

    this.installLightDismissFallback();
    this.bindControls();
  }

  private el<T extends Element = HTMLElement>(id: string): T {
    const node = document.getElementById(id);
    if (!node) throw new Error(`Missing HUD element #${id}`);
    return node as unknown as T;
  }

  /**
   * Progressive-enhancement light-dismiss fallback for browsers without native dialog `closedby`.
   */
  private installLightDismissFallback(): void {
    if ('closedBy' in HTMLDialogElement.prototype) return;

    const isOutside = (e: PointerEvent, dialog: HTMLDialogElement): boolean => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };

    const dialogs = document.querySelectorAll<HTMLDialogElement>('dialog[closedby="any"]');
    for (const dialog of dialogs) {
      let pressedOutside = false;
      dialog.addEventListener('pointerdown', (e) => {
        pressedOutside = isOutside(e, dialog);
      });
      dialog.addEventListener('pointerup', (e) => {
        if (pressedOutside && isOutside(e, dialog)) {
          dialog.close();
        }
      });
    }
  }

  private bindControls(): void {
    this.btnUndo.addEventListener('click', () => this.callbacks.onUndo());
    this.btnAutoFlip.addEventListener('click', () => this.callbacks.onToggleAutoFlip());
    this.btnView.addEventListener('click', () => this.callbacks.onCycleView());
    this.btnSound.addEventListener('click', () => this.callbacks.onToggleSound());

    this.btnNew.addEventListener('click', () => {
      if (!this.hasMovesInGame) {
        this.callbacks.onNewGameConfirmed();
        return;
      }
      this.newGameDialog.showModal();
    });

    this.newGameDialog.addEventListener('close', () => {
      const choice = this.newGameDialog.returnValue;
      this.newGameDialog.returnValue = '';
      if (choice === 'confirm') {
        this.callbacks.onNewGameConfirmed();
      }
    });

    this.gameOverDialog.addEventListener('close', () => {
      const choice = this.gameOverDialog.returnValue;
      this.gameOverDialog.returnValue = '';
      if (choice === 'new') {
        this.callbacks.onNewGameConfirmed();
      }
    });

    this.promotionDialog.addEventListener('close', () => {
      const val = this.promotionDialog.returnValue;
      this.promotionDialog.returnValue = '';
      const resolver = this.promotionResolver;
      this.promotionResolver = null;
      if (!resolver) return;
      if (val === 'q' || val === 'r' || val === 'b' || val === 'n') {
        resolver(val);
      } else {
        resolver(null);
      }
    });

    // Move History drawer open/close
    this.btnMoves.addEventListener('click', () => {
      this.movesDrawer.showModal();
      this.btnMoves.setAttribute('aria-expanded', 'true');
      this.movesListContainer.scrollTop = this.movesListContainer.scrollHeight;
    });

    this.btnCloseMoves.addEventListener('click', () => {
      this.movesDrawer.close();
    });

    this.movesDrawer.addEventListener('close', () => {
      this.movesDrawer.returnValue = '';
      this.btnMoves.setAttribute('aria-expanded', 'false');
    });
  }

  public updateGameState(
    status: GameStatus,
    captured: CapturedSummary,
    movePairs: MovePair[],
    canUndo: boolean,
  ): void {
    this.hasMovesInGame = movePairs.length > 0;

    // Turn swatch & text
    this.turnSwatch.classList.toggle('is-white', status.turn === 'w');
    this.turnSwatch.classList.toggle('is-black', status.turn === 'b');
    this.statusHeadline.textContent = status.headline;
    this.statusDetail.textContent = status.detail;

    if (status.isGameOver) {
      this.statusBadge.hidden = false;
      this.statusBadge.textContent = status.state === 'checkmate' ? 'MATE' : 'DRAW';
      this.statusBadge.classList.add('is-gameover');
    } else if (status.state === 'check') {
      this.statusBadge.hidden = false;
      this.statusBadge.textContent = 'CHECK';
      this.statusBadge.classList.remove('is-gameover');
    } else {
      this.statusBadge.hidden = true;
    }

    // Captured pieces (White captures Black pieces -> show Black glyphs, and vice versa)
    this.capturedByWhiteEl.textContent =
      captured.capturedByWhite.length > 0
        ? captured.capturedByWhite.map((p) => BLACK_GLYPHS[p]).join('')
        : '—';
    this.capturedByBlackEl.textContent =
      captured.capturedByBlack.length > 0
        ? captured.capturedByBlack.map((p) => WHITE_GLYPHS[p]).join('')
        : '—';

    if (captured.whiteAdvantage > 0) {
      this.whiteAdvEl.hidden = false;
      this.whiteAdvEl.textContent = `+${captured.whiteAdvantage}`;
    } else {
      this.whiteAdvEl.hidden = true;
    }

    if (captured.blackAdvantage > 0) {
      this.blackAdvEl.hidden = false;
      this.blackAdvEl.textContent = `+${captured.blackAdvantage}`;
    } else {
      this.blackAdvEl.hidden = true;
    }

    // Undo button
    this.btnUndo.disabled = !canUndo;

    // Move history drawer rows
    this.renderMoveHistory(movePairs);
  }

  public updateSelectionHint(hintText: string | null, fallbackDetail: string): void {
    this.statusDetail.textContent = hintText ?? fallbackDetail;
  }

  public setAutoFlipState(enabled: boolean): void {
    this.btnAutoFlip.classList.toggle('is-active', enabled);
    this.btnAutoFlip.setAttribute('aria-pressed', String(enabled));
  }

  public setSoundState(muted: boolean): void {
    this.btnSound.classList.toggle('is-active', !muted);
    this.btnSound.setAttribute('aria-pressed', String(!muted));
    this.iconSoundOn.toggleAttribute('hidden', muted);
    this.iconSoundOff.toggleAttribute('hidden', !muted);
    this.btnSoundLabel.textContent = muted ? 'Muted' : 'Sound';
  }

  public setViewLabel(label: string): void {
    this.btnViewLabel.textContent = label;
  }

  public promptPromotion(color: PieceColor): Promise<PromotionPiece | null> {
    const glyphs = color === 'w' ? WHITE_GLYPHS : BLACK_GLYPHS;
    const glyphSpans = this.promotionDialog.querySelectorAll<HTMLElement>('.promo-glyph');
    for (const span of glyphSpans) {
      const piece = span.dataset.piece as PromotionPiece | undefined;
      if (piece) span.textContent = glyphs[piece];
    }

    return new Promise((resolve) => {
      this.promotionResolver = resolve;
      this.promotionDialog.showModal();
    });
  }

  public showGameOver(status: GameStatus): void {
    this.gameOverTitle.textContent = status.headline;
    this.gameOverDetail.textContent = status.detail;
    if (!this.gameOverDialog.open) {
      this.gameOverDialog.showModal();
    }
  }

  private renderMoveHistory(movePairs: MovePair[]): void {
    this.movesListEl.innerHTML = '';
    this.movesEmptyEl.hidden = movePairs.length > 0;

    for (const pair of movePairs) {
      const li = document.createElement('li');
      li.className = 'move-row';

      const num = document.createElement('span');
      num.className = 'move-num';
      num.textContent = `${pair.moveNumber}.`;

      const white = document.createElement('span');
      white.className = 'move-san';
      white.textContent = pair.white ?? '';

      const black = document.createElement('span');
      black.className = 'move-san';
      black.textContent = pair.black ?? '';

      li.append(num, white, black);
      this.movesListEl.appendChild(li);
    }

    this.movesListContainer.scrollTop = this.movesListContainer.scrollHeight;
  }
}
