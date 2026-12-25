import { useEffect, useState } from 'react';
import { pronunciationEngine } from '../services/pronunciation';

export function useActiveAudio(): string | null {
  const [activeId, setActiveId] = useState<string | null>(pronunciationEngine.getActiveId());

  useEffect(() => {
    return pronunciationEngine.subscribe(setActiveId);
  }, []);

  return activeId;
}
