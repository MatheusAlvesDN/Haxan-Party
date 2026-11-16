// Vibração física (feedback háptico) no mobile/navegador.
export const triggerVibration = (pattern: number | number[]) => {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(pattern);
    } catch {
      /* sem suporte */
    }
  }
};
