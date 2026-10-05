import React, { useCallback, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, Pressable } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Button, Banner, HelperText } from '../../components/UI';
import * as adbApi from '../../api/adb';
import { colors, spacing } from '../../theme/theme';

const FILTERS: Array<'all' | 'error' | 'network'> = ['all', 'error', 'network'];

type LogItem = string | { level?: string; text?: string };

function parseLogcatLine(item: LogItem): { text: string; color: string } {
  const rawText = typeof item === 'string' ? item : (item?.text ?? '');
  const level = typeof item === 'string' ? '' : (item?.level ?? '');

  if (level === 'E' || level === 'F' || /exception|error|fatal|crash|fail/i.test(rawText)) {
    return { text: rawText, color: '#f87171' };
  }
  if (level === 'W' || /warn/i.test(rawText)) {
    return { text: rawText, color: '#fbbf24' };
  }
  if (level === 'D' || /debug/i.test(rawText)) {
    return { text: rawText, color: '#c084fc' };
  }
  if (level === 'I' || /^NETLOG>|\b(GET|POST|PUT|DELETE)\b/i.test(rawText)) {
    return { text: rawText, color: '#38bdf8' };
  }
  return { text: rawText, color: '#f1f5f9' };
}

export default function LogcatScreen({ route }: any) {
  const serial: string = route.params?.serial ?? '';
  const [filter, setFilter] = useState<'all' | 'error' | 'network'>('all');
  const [lines, setLines] = useState<LogItem[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!serial) return;
    setLoading(true);
    setError('');
    try {
      const res = await adbApi.readLogcat(serial, filter);
      if (res.status === 'success') setLines(res.lines || []);
      else setError(res.message || 'Could not read logcat.');
    } catch (e: any) {
      setError(e?.message || 'Could not read logcat.');
    } finally {
      setLoading(false);
    }
  }, [serial, filter]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const onClear = async () => {
    try {
      await adbApi.clearLogcat(serial);
      setLines([]);
    } catch (e: any) {
      setError(e?.message || 'Clear failed.');
    }
  };

  if (!serial) {
    return (
      <View style={styles.flex}>
        <HelperText>Open Logcat from a device in the ADB Devices screen.</HelperText>
      </View>
    );
  }

  return (
    <View style={styles.flex}>
      <Banner type="error" message={error} />
      <View style={styles.filterRow}>
        {FILTERS.map(f => (
          <Pressable
            key={f}
            onPress={() => setFilter(f)}
            style={[styles.filterChip, filter === f && styles.filterChipActive]}>
            <Text style={[styles.filterText, filter === f && styles.filterTextActive]}>{f}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.actionsRow}>
        <Button title="Refresh" small onPress={load} loading={loading} />
        <Button title="Clear device log" small variant="ghost" onPress={onClear} />
      </View>
      <ScrollView style={styles.logBox}>
        {lines.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyLogTitle}>No log output yet</Text>
            <Text style={styles.emptyLog}>
              {loading
                ? 'Reading device logcat…'
                : 'Tap Refresh to load device logs or check that the device is running.'}
            </Text>
          </View>
        ) : (
          lines.map((item, idx) => {
            const { text, color } = parseLogcatLine(item);
            return (
              <Text key={idx} style={[styles.logLine, { color }]}>
                {text}
              </Text>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.bg, padding: spacing.md },
  filterRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  filterText: { color: colors.textMuted, fontSize: 12, fontWeight: '600' },
  filterTextActive: { color: '#fff' },
  actionsRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm },
  logBox: {
    flex: 1,
    backgroundColor: '#070b14',
    borderRadius: 8,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: '#233047',
  },
  logLine: {
    fontFamily: 'monospace',
    fontSize: 11.5,
    lineHeight: 16,
    marginBottom: 2,
  },
  emptyContainer: {
    paddingVertical: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyLogTitle: {
    color: '#f1f5f9',
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 4,
  },
  emptyLog: {
    color: '#94a3b8',
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 16,
    paddingHorizontal: 16,
  },
});
