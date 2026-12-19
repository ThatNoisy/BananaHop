export type JumpAction = 'monkey' | 'pig' | 'smart';

export interface InputCallbacks {
  onPause: () => void;
  onMute: () => void;
  onFullscreen: () => void;
}

export class InputManager {
  private readonly pressed = new Set<JumpAction>();
  private readonly released = new Set<JumpAction>();
  private readonly held = new Set<JumpAction>();
  private readonly callbacks: InputCallbacks;
  private readonly padPressed = new Array<boolean>(16).fill(false);
  private readonly pointerActions = new Map<number, JumpAction>();
  private enabled = true;

  constructor(callbacks: InputCallbacks) {
    this.callbacks = callbacks;
    window.addEventListener('keydown', this.onKeyDown, { passive: false });
    window.addEventListener('keyup', this.onKeyUp, { passive: false });
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('visibilitychange', this.onVisibility);
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) this.clear();
  }

  private onKeyDown = (event: KeyboardEvent): void => {
    if (eventTargetIsTyping(event.target)) return;
    const code = event.code;
    let action: JumpAction | null = null;
    if (code === 'KeyA' || code === 'ArrowLeft') action = 'monkey';
    else if (code === 'KeyD' || code === 'ArrowRight' || code === 'ArrowDown') action = 'pig';
    else if (code === 'Space' || code === 'KeyW' || code === 'ArrowUp') action = 'smart';

    if (action) {
      event.preventDefault();
      if (!event.repeat) this.press(action);
      return;
    }

    if (code === 'KeyP' || code === 'Escape') {
      event.preventDefault();
      if (!event.repeat) this.callbacks.onPause();
    } else if (code === 'KeyM') {
      if (!event.repeat) this.callbacks.onMute();
    } else if (code === 'KeyF' || code === 'F11') {
      event.preventDefault();
      if (!event.repeat) this.callbacks.onFullscreen();
    }
  };

  private onKeyUp = (event: KeyboardEvent): void => {
    const code = event.code;
    if (code === 'KeyA' || code === 'ArrowLeft') this.release('monkey');
    else if (code === 'KeyD' || code === 'ArrowRight' || code === 'ArrowDown') this.release('pig');
    else if (code === 'Space' || code === 'KeyW' || code === 'ArrowUp') this.release('smart');
  };

  private onBlur = (): void => {
    this.clear();
  };

  private onVisibility = (): void => {
    if (document.hidden) this.clear();
  };

  press(action: JumpAction): void {
    if (!this.enabled) return;
    if (!this.held.has(action)) this.pressed.add(action);
    this.held.add(action);
  }

  release(action: JumpAction): void {
    if (this.held.has(action)) this.released.add(action);
    this.held.delete(action);
  }

  clear(): void {
    for (const action of this.held) this.released.add(action);
    this.held.clear();
  }

  consume(): { pressed: Set<JumpAction>; released: Set<JumpAction> } {
    const result = { pressed: new Set(this.pressed), released: new Set(this.released) };
    this.pressed.clear();
    this.released.clear();
    return result;
  }

  bindHold(element: HTMLElement, action: JumpAction): void {
    element.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      event.preventDefault();
      event.stopPropagation();
      element.setPointerCapture(event.pointerId);
      this.pointerActions.set(event.pointerId, action);
      this.press(action);
    });
    const end = (event: PointerEvent): void => {
      event.preventDefault();
      const held = this.pointerActions.get(event.pointerId);
      if (!held) return;
      this.pointerActions.delete(event.pointerId);
      this.release(held);
    };
    element.addEventListener('pointerup', end);
    element.addEventListener('pointercancel', end);
    element.addEventListener('lostpointercapture', end);
    // Safari's gesture recognizer can still scroll without touch-action.
    element.addEventListener('touchstart', (event) => event.preventDefault(), { passive: false });
  }

  pollGamepad(): void {
    if (!this.enabled || !navigator.getGamepads) return;
    const pads = navigator.getGamepads();
    let pad: Gamepad | null = null;
    for (const candidate of pads) {
      if (candidate?.connected) {
        pad = candidate;
        break;
      }
    }
    if (!pad) return;

    const a = pad.buttons[0]?.pressed ?? false;
    const b = pad.buttons[1]?.pressed ?? false;
    const x = pad.buttons[2]?.pressed ?? false;
    const start = pad.buttons[9]?.pressed ?? false;

    this.padEdge(0, a, 'smart');
    this.padEdge(1, b, 'pig');
    this.padEdge(2, x, 'monkey');

    if (start && !this.padPressed[9]) this.callbacks.onPause();
    this.padPressed[9] = start;
  }

  private padEdge(index: number, down: boolean, action: JumpAction): void {
    const wasDown = this.padPressed[index];
    if (down && !wasDown) this.press(action);
    else if (!down && wasDown) this.release(action);
    this.padPressed[index] = down;
  }

}

function eventTargetIsTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName.toLowerCase();
  return tag === 'input' || tag === 'textarea' || tag === 'select' || target.isContentEditable;
}
