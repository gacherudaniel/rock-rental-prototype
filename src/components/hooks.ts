import * as React from 'react';
import { useStore, type State, type Actions } from '@/mock/store';
import type { Data } from '@/mock/selectors';
import type { Role } from '@/domain/types';

export const AppKind = React.createContext<'web' | 'mobile'>('web');
/** Whole store, typed for selectors. Data is small, so re-rendering on any change is fine for a prototype. */
export function useD(): State & Actions & Data { return useStore() as State & Actions & Data; }
export function useMe(): { userId: string; role: Role } {
  const kind = React.useContext(AppKind);
  const s = useStore();
  if (kind === 'mobile' && s.mobileSession) return s.mobileSession;
  return { userId: s.session.userId, role: s.session.role };
}
