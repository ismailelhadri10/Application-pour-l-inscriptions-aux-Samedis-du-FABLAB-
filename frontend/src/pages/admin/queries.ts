import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { api, messageErreur } from '../../api/client';
import type { Atelier, Etudiant, GroupeGestion, Historique, Inscription, Statistiques } from '../../api/types';

const get = async <T,>(url: string) => (await api.get<T>(url)).data;

export const useStats = () => useQuery({ queryKey: ['admin', 'stats'], queryFn: () => get<Statistiques>('/api/admin/stats') });
export const useAteliers = () => useQuery({ queryKey: ['admin', 'ateliers'], queryFn: () => get<Atelier[]>('/api/admin/ateliers') });
export const useGroupes = () => useQuery({ queryKey: ['admin', 'groupes'], queryFn: () => get<GroupeGestion[]>('/api/admin/groupes') });
export const useEtudiants = () => useQuery({ queryKey: ['admin', 'etudiants'], queryFn: () => get<Etudiant[]>('/api/admin/etudiants') });
export const useHistorique = () => useQuery({ queryKey: ['admin', 'historique'], queryFn: () => get<Historique[]>('/api/admin/historique') });
export const useInscriptions = (statut: string) => useQuery({
  queryKey: ['admin', 'inscriptions', statut],
  queryFn: () => get<Inscription[]>(`/api/admin/inscriptions${statut ? `?statut=${statut}` : ''}`),
});

/**
 * Mutation générique de l'espace responsable : toast avec le message renvoyé
 * (succès ou erreur française de la base), puis rafraîchissement de tous les écrans admin.
 */
export function useAdminAction<V>(action: (v: V) => Promise<{ message: string }>, onDone?: () => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: action,
    onSuccess: (r) => {
      toast.success(r.message);
      queryClient.invalidateQueries({ queryKey: ['admin'] });
      onDone?.();
    },
    onError: (err) => toast.error(messageErreur(err)),
  });
}

export const post = async (url: string, body?: unknown) => (await api.post<{ message: string }>(url, body)).data;
export const put = async (url: string, body: unknown) => (await api.put<{ message: string }>(url, body)).data;
export const del = async (url: string) => (await api.delete<{ message: string }>(url)).data;
