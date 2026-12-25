import type { SyncConflictFieldDiffDto } from '@crewlink/shared-types';

function deepEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (a === null || b === null || a === undefined || b === undefined) {
    return (a ?? null) === (b ?? null);
  }
  if (typeof a !== typeof b) return false;
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      if (!deepEqual(a[i], b[i])) return false;
    }
    return true;
  }
  if (typeof a === 'object' && typeof b === 'object') {
    const keysA = Object.keys(a as Record<string, unknown>).sort();
    const keysB = Object.keys(b as Record<string, unknown>).sort();
    if (keysA.length !== keysB.length) return false;
    for (let i = 0; i < keysA.length; i++) {
      const k = keysA[i]!;
      if (k !== keysB[i]) return false;
      if (!deepEqual((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k])) {
        return false;
      }
    }
    return true;
  }
  return false;
}

export interface ThreeWayMergeResult<T extends Record<string, unknown>> {
  merged: T;
  hasConflict: boolean;
  conflictingFields: SyncConflictFieldDiffDto[];
  autoMergedFields: string[];
}

/**
 * Performs field-level 3-way merge when client's baseVersion < server's currentVersion:
 * - If a field only changed on client (relative to baseSnapshot), keep client value.
 * - If a field only changed on server (relative to baseSnapshot), keep server value.
 * - If both changed to the exact same value, keep that value (no conflict).
 * - If both changed to different values (or baseSnapshot is missing and server !== client on a mutable field),
 *   record a field conflict so the user can choose which version to keep.
 */
export function threeWayMergeRecord<T extends Record<string, unknown>>(params: {
  fields: readonly (keyof T & string)[];
  baseSnapshot?: Record<string, unknown> | null;
  serverRecord: T;
  clientRecord: T;
}): ThreeWayMergeResult<T> {
  const { fields, baseSnapshot, serverRecord, clientRecord } = params;
  const merged: Record<string, unknown> = { ...serverRecord };
  const conflictingFields: SyncConflictFieldDiffDto[] = [];
  const autoMergedFields: string[] = [];

  for (const field of fields) {
    const serverVal = serverRecord[field];
    const clientVal = clientRecord[field];

    if (deepEqual(serverVal, clientVal)) {
      merged[field] = clientVal;
      continue;
    }

    const hasBaseField = Boolean(baseSnapshot && Object.prototype.hasOwnProperty.call(baseSnapshot, field));
    if (hasBaseField) {
      const baseVal = baseSnapshot![field];
      const serverChanged = !deepEqual(serverVal, baseVal);
      const clientChanged = !deepEqual(clientVal, baseVal);

      if (clientChanged && !serverChanged) {
        merged[field] = clientVal;
        autoMergedFields.push(field);
        continue;
      }
      if (serverChanged && !clientChanged) {
        merged[field] = serverVal;
        autoMergedFields.push(field);
        continue;
      }

      // Both changed to different values -> conflict!
      conflictingFields.push({
        field,
        clientValue: clientVal,
        serverValue: serverVal,
        baseValue: baseVal,
      });
    } else {
      // No baseSnapshot available while versions diverged and values differ -> surface conflict safely
      conflictingFields.push({
        field,
        clientValue: clientVal,
        serverValue: serverVal,
      });
    }
  }

  return {
    merged: merged as T,
    hasConflict: conflictingFields.length > 0,
    conflictingFields,
    autoMergedFields,
  };
}
