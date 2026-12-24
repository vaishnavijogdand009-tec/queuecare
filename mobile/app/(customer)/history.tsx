import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'expo-router';
import { Screen } from '../../components/Screen';
import { AppointmentRow, TokenRow } from '../../components/cards';
import { EmptyState, ErrorState, Loading } from '../../components/states';
import { NeuButton } from '../../components/neu';
import { api, errorMessage } from '../../lib/api';
import { href } from '../../lib/nav';
import type { Appointment, HistoryEntry, Page, Token } from '../../lib/types';

export default function History() {
  const router = useRouter();
  const [items, setItems] = useState<HistoryEntry[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (p: number) => {
    if (p === 1) setLoading(true);
    else setMore(true);
    try {
      const res: Page<HistoryEntry> = await api.getPage<HistoryEntry>('/me/history', { page: p, limit: 15 });
      setItems((prev) => (p === 1 ? res.data : [...prev, ...res.data]));
      setPage(p);
      setHasMore(res.meta.hasMore);
      setError(null);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
      setMore(false);
    }
  }, []);

  useEffect(() => {
    load(1);
  }, [load]);

  return (
    <Screen title="History" back refreshing={false} onRefresh={() => load(1)}>
      {loading ? (
        <Loading />
      ) : error ? (
        <ErrorState message={error} onRetry={() => load(1)} />
      ) : items.length === 0 ? (
        <EmptyState icon="time-outline" title="Nothing here yet" message="Your past tokens and appointments will be listed here." />
      ) : (
        <>
          {items.map((e) =>
            e.type === 'token' ? (
              <TokenRow key={`t-${(e.item as Token).id}`} token={e.item as Token} onPress={() => router.push(href(`/(customer)/queue/${(e.item as Token).id}`))} />
            ) : (
              <AppointmentRow key={`a-${(e.item as Appointment).id}`} appointment={e.item as Appointment} />
            )
          )}
          {hasMore ? <NeuButton title="Load more" loading={more} onPress={() => load(page + 1)} /> : null}
        </>
      )}
    </Screen>
  );
}
