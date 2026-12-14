export interface LimitCheck {
  ok: boolean;
  allowed: number;
  message: string;
}

/**
 * Regla única para el límite de ejercicios por rutina.
 * Las rutinas existentes conservan sus ejercicios al reducir el máximo;
 * el límite nuevo solo bloquea aumentos o nuevas altas.
 */
export function checkRoutineLimit(max: number, existingCount: number, nextCount: number): LimitCheck {
  const allowed = Math.max(0, max, existingCount);
  if (nextCount > allowed) {
    return {
      ok: false,
      allowed,
      message:
        existingCount > max
          ? `Esta rutina ya tenía ${existingCount} ejercicios antes de reducir el límite a ${max}. Podés conservarlos o quitar, pero no agregar más.`
          : `El máximo configurado es ${max} ejercicios por rutina. No se puede guardar con ${nextCount}.`,
    };
  }
  return { ok: true, allowed, message: '' };
}
