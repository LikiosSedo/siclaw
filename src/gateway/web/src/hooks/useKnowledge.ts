import { useState, useCallback } from 'react';

export interface KnowledgeDoc {
  id: string;
  name: string;
  filePath: string;
  sizeBytes: number;
  chunkCount: number;
  uploadedBy?: string | null;
  createdAt?: string;
  updatedAt?: string;
  content?: string;
}

export function useKnowledge(
  sendRpc: <T = unknown>(method: string, params?: Record<string, unknown>) => Promise<T>,
) {
  const [docs, setDocs] = useState<KnowledgeDoc[]>([]);
  const [loading, setLoading] = useState(true);

  const loadDocs = useCallback(async () => {
    try {
      const result = await sendRpc<{ docs: KnowledgeDoc[] }>('kb.list');
      setDocs(result.docs ?? []);
    } catch (err) {
      console.error('[useKnowledge] Failed to load:', err);
    } finally {
      setLoading(false);
    }
  }, [sendRpc]);

  const getDoc = useCallback(async (id: string) => {
    return sendRpc<KnowledgeDoc>('kb.get', { id });
  }, [sendRpc]);

  return { docs, loading, loadDocs, getDoc };
}
