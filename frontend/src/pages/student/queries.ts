import { useQuery } from '@tanstack/react-query';
import { api } from '../../api/client';
import type { AtelierAvecGroupes, Inscription } from '../../api/types';

// Clés de cache de l'espace étudiant.
export const qk = {
  ateliers: ['student', 'ateliers-groupes'] as const,
  inscriptions: ['student', 'inscriptions'] as const,
};

export function useAteliersGroupes() {
  return useQuery({
    queryKey: qk.ateliers,
    queryFn: async () => (await api.get<AtelierAvecGroupes[]>('/api/student/ateliers-groupes')).data,
  });
}

export function useMesInscriptions() {
  return useQuery({
    queryKey: qk.inscriptions,
    queryFn: async () => (await api.get<Inscription[]>('/api/student/inscriptions')).data,
  });
}
