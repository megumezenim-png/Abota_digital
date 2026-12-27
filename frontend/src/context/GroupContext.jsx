import { createContext, useContext, useEffect, useState } from 'react';
import api from '../api/client';
import { API } from '../constants/endpoints';
import { useAuth } from './AuthContext';

const GroupContext = createContext(null);
const STORAGE_KEY = 'abota_selected_group';

export function GroupProvider({ children }) {
  const { user } = useAuth();
  const [groups, setGroups] = useState([]);
  const [selectedGroup, setSelectedGroup] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadGroups = () => {
    setLoading(true);
    setError(null);
    api
      .get(API.groups.list)
      .then((res) => {
        const list = res.data || [];
        setGroups(list);
        const savedId = localStorage.getItem(STORAGE_KEY);
        const preferred = list.find((g) => String(g.id) === savedId) || list[0] || null;
        setSelectedGroup(preferred);
      })
      .catch((e) => {
        setGroups([]);
        setSelectedGroup(null);
        setError(e.response?.data?.message || 'Erro ao carregar grupos.');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (user) loadGroups();
    else {
      setGroups([]);
      setSelectedGroup(null);
      setLoading(false);
    }
  }, [user]);

  const selectGroup = (group) => {
    setSelectedGroup(group);
    if (group) localStorage.setItem(STORAGE_KEY, String(group.id));
    else localStorage.removeItem(STORAGE_KEY);
  };

  return (
    <GroupContext.Provider value={{ groups, selectedGroup, selectGroup, loading, error, reload: loadGroups }}>
      {children}
    </GroupContext.Provider>
  );
}

export function useGroup() {
  return useContext(GroupContext);
}
