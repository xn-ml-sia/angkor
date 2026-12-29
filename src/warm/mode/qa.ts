export interface WarmQaState {
  ready: boolean;
  text: string;
  pieceCount: number;
  islandCount: number;
  demo: boolean;
  demoTime: number;
  evening: boolean;
  quality: string;
  events: string[];
}

export interface WarmQaHook {
  readonly ready: boolean;
  getState: () => WarmQaState;
}

declare global {
  interface Window {
    __ANGKOR_WARM__?: WarmQaHook;
  }
}

export function exposeWarmQa(getState: () => WarmQaState): void {
  const hook: WarmQaHook = {
    get ready() {
      return getState().ready;
    },
    getState: () => {
      const state = getState();
      return {
        ...state,
        events: [...state.events],
      };
    },
  };
  window.__ANGKOR_WARM__ = hook;
}
