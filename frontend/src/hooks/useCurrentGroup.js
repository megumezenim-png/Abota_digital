import { useGroup } from '../context/GroupContext';

// Obtém o grupo atualmente selecionado (via GroupContext)
export function useCurrentGroup() {
  const { selectedGroup, loading, error } = useGroup();
  return { group: selectedGroup, loading, error };
}

// Formata um número como moeda FCFA
export function formatFCFA(value) {
  return `${Number(value || 0).toLocaleString('pt-PT', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })} FCFA`;
}


