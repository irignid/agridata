import { useEffect, useState } from 'react';
import { loadGeo } from '../data/geo';

/** Loads the district boundaries once. { geo, source, approximate, loading } */
export function useGeo() {
  const [state, setState] = useState({ geo: null, source: null, approximate: false, loading: true });
  useEffect(() => {
    let alive = true;
    loadGeo().then((r) => alive && setState({ ...r, loading: false }));
    return () => { alive = false; };
  }, []);
  return state;
}
