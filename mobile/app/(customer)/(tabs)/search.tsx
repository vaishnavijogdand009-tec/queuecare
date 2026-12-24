import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Screen } from '../../../components/Screen';
import { ProviderCard } from '../../../components/cards';
import { EmptyState, ErrorState, Loading } from '../../../components/states';
import { NeuButton, NeuChip, NeuInput } from '../../../components/neu';
import { api, errorMessage } from '../../../lib/api';
import { CATEGORIES } from '../../../lib/config';
import { space } from '../../../lib/theme';
import type { Provider } from '../../../lib/types';

export default function Search() {
  const params = useLocalSearchParams<{ category?: string }>();
  const [q, setQ] = useState('');
  const [area, setArea] = useState('');
  const [category, setCategory] = useState<string | undefined>(params.category);
  const [items, setItems] = useState<Provider[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  useEffect(() => {
    setCategory(params.category);
  }, [params.category]);

  const run = useCallback(
    async (pageNum: number) => {
      const id = ++requestId.current;
      if (pageNum === 1) setLoading(true);
      else setLoadingMore(true);
      try {
        const res = await api.getPage<Provider>('/providers/search', { q: q.trim(), area: area.trim(), category, page: pageNum, limit: 15 });
        if (id !== requestId.current) return; // a newer search replaced this one
        setItems((prev) => (pageNum === 1 ? res.data : [...prev, ...res.data]));
        setPage(pageNum);
        setHasMore(res.meta.hasMore);
        setError(null);
      } catch (e) {
        if (id === requestId.current) setError(errorMessage(e));
      } finally {
        if (id === requestId.current) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [q, area, category]
  );

  // Debounce typing so every keystroke does not hit the server.
  useEffect(() => {
    const t = setTimeout(() => run(1), 350);
    return () => clearTimeout(t);
  }, [run]);

  return (
    <Screen title="Search" refreshing={false} onRefresh={() => run(1)}>
      <NeuInput icon="search-outline" placeholder="Provider or service name" value={q} onChangeText={setQ} returnKeyType="search" />
      <NeuInput icon="location-outline" placeholder="Area, city or postal code" value={area} onChangeText={setArea} returnKeyType="search" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingVertical: space.sm, paddingHorizontal: 4 }} style={{ marginBottom: space.md, marginHorizontal: -4 }}>
        <NeuChip label="All" selected={!category} onPress={() => setCategory(undefined)} />
        {CATEGORIES.map((c) => (
          <NeuChip key={c.key} label={c.label} selected={category === c.key} onPress={() => setCategory(category === c.key ? undefined : c.key)} />
        ))}
      </ScrollView>

      {loading ? (
        <Loading label="Searching" />
      ) : error ? (
        <ErrorState message={error} onRetry={() => run(1)} />
      ) : items.length === 0 ? (
        <EmptyState icon="search-outline" title="No providers found" message="Try a different name, area or category." />
      ) : (
        <View>
          {items.map((p) => (
            <ProviderCard key={p.id} provider={p} />
          ))}
          {hasMore ? <NeuButton title="Load more" loading={loadingMore} onPress={() => run(page + 1)} /> : null}
        </View>
      )}
    </Screen>
  );
}
