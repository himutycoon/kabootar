import { createContext, useContext, useState, useEffect } from 'react';
import api from '../lib/api';

// Admin-managed launch cities. Posting is open to every city and town in India, so this list no
// longer restricts anything (isRestricted stays false); it's kept for the admin page and the assistant.
const ServiceAreaContext = createContext({ cities: [], cityNames: [], isRestricted: false, loading: true });

export const ServiceAreaProvider = ({ children }) => {
  const [cities, setCities] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/cities').then(({ data }) => setCities(data.cities || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const cityNames = cities.map(c => c.city);

  return (
    <ServiceAreaContext.Provider value={{ cities, cityNames, isRestricted: false, loading }}>
      {children}
    </ServiceAreaContext.Provider>
  );
};

export const useServiceArea = () => useContext(ServiceAreaContext);
