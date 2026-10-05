import React, { useCallback, useState } from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Card, Button, Banner, HelperText, SectionTitle } from '../../components/UI';
import * as workflowApi from '../../api/workflow';
import { useProject } from '../../context/ProjectContext';
import { colors, spacing } from '../../theme/theme';

function getLogLineColor(line: string) {
  if (!line) return '#f1f5f9';
  if (/exception|error|fatal|crash|failure|fail|rejected/i.test(line)) return '#f87171';
  if (/warn|warning/i.test(line)) return '#fbbf24';
  if (/HTTP\/\S+\s+2\d\d|\b200\s+OK\b|\bstatus:\s*2\d\d\b|\[SUCCESS\]/i.test(line)) return '#4ade80';
  if (/HTTP\/\S+\s+[45]\d\d|\bstatus:\s*[45]\d\d\b/i.test(line)) return '#f87171';
  if (/HTTP\/\S+\s+3\d\d|\bstatus:\s*3\d\d\b/i.test(line)) return '#38bdf8';
  if (/^NETLOG>|SocketTimeoutException|UnknownHostException|SSLHandshakeException|SSLException|ConnectException|SocketException|\b(GET|POST|PUT|DELETE|PATCH|HEAD)\b/i.test(line)) return '#38bdf8';
  if (/\b(?:https?|wss?):\/\/[^\s]+/i.test(line)) return '#38bdf8';
  if (/^\[D\]|^\[DEBUG\]|debug:/i.test(line)) return '#c084fc';
  if (/^\[I\]|^\[INFO\]|info:/i.test(line)) return '#60a5fa';
  return '#f1f5f9';
}

export default function CloudLoggingScreen() {
  const { state, refreshState } = useProject();
  const [lines, setLines] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [enabling, setEnabling] = useState(false);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      await refreshState();
      const res = await workflowApi.getCloudLogs();
      if (res.status === 'success') setLines(res.lines || []);
    } catch {
      // non-fatal
    } finally {
      setLoading(false);
    }
  }, [refreshState]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const onEnable = async () => {
    setEnabling(true);
    setError('');
    setMessage('');
    try {
      const res = await workflowApi.enableCloudLogging();
      if (res.status === 'success') {
        setMessage(res.message || 'Enabled. Rebuild the APK for this to take effect.');
        await refreshState();
      } else {
        setError(res.message || 'Enable failed.');
      }
    } catch (e: any) {
      setError(e?.message || 'Enable failed.');
    } finally {
      setEnabling(false);
    }
  };

  const onClear = async () => {
    try {
      await workflowApi.clearCloudLogs();
      setLines([]);
    } catch (e: any) {
      setError(e?.message || 'Clear failed.');
    }
  };

  const isEnabled = !!state?.cloud_logging_enabled;

  return (
    <View style={styles.flex}>
      <Card>
        <SectionTitle>Cloud Debug Logging</SectionTitle>
        <Banner type="error" message={error} />
        <Banner type="success" message={message} />

        <View style={[styles.statusBadge, isEnabled ? styles.statusBadgeEnabled : styles.statusBadgeDisabled]}>
          <Text style={styles.statusBadgeDot}>{isEnabled ? '🟢' : '⚪'}</Text>
          <Text style={[styles.statusBadgeText, isEnabled ? styles.statusTextEnabled : styles.statusTextDisabled]}>
            {isEnabled ? 'Cloud Debug Logging is ENABLED' : 'Cloud Debug Logging is NOT ENABLED'}
          </Text>
        </View>

        <HelperText>
          Injects a lightweight logging shim into the project that reports crashes/logs back to
          your server — useful for devices you can't reach over ADB. Rebuild after enabling.
        </HelperText>
        <Button
          title={isEnabled ? 'Re-enable / regenerate token' : 'Enable cloud logging'}
          onPress={onEnable}
          loading={enabling}
        />
      </Card>

      <Card>
        <View style={styles.logHeader}>
          <SectionTitle>Device logs</SectionTitle>
          <Button title="Clear" small variant="ghost" onPress={onClear} />
        </View>
        <ScrollView style={styles.logBox} refreshControl={undefined}>
          {lines.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyLogTitle}>No logs received yet</Text>
              <Text style={styles.emptyLog}>
                {loading
                  ? 'Loading logs from server…'
                  : 'Logs and crash reports will stream here once the rebuilt app is launched on a device.'}
              </Text>
            </View>
          ) : (
            lines.map((line, idx) => (
              <Text key={idx} style={[styles.logLine, { color: getLogLineColor(line) }]}>
                {line}
              </Text>
            ))
          )}
        </ScrollView>
        <Button title="Refresh" small variant="secondary" onPress={load} />
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.bg, padding: spacing.md },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    marginVertical: spacing.xs,
    borderWidth: 1,
  },
  statusBadgeEnabled: {
    backgroundColor: 'rgba(34, 197, 94, 0.15)',
    borderColor: colors.success,
  },
  statusBadgeDisabled: {
    backgroundColor: 'rgba(148, 163, 184, 0.1)',
    borderColor: colors.border,
  },
  statusBadgeDot: { fontSize: 12, marginRight: 8 },
  statusBadgeText: { fontWeight: '700', fontSize: 13 },
  statusTextEnabled: { color: colors.success },
  statusTextDisabled: { color: colors.textMuted },
  logHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.xs },
  logBox: {
    maxHeight: 280,
    backgroundColor: '#070b14',
    borderRadius: 8,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: '#233047',
    marginVertical: spacing.xs,
  },
  logLine: {
    fontFamily: 'monospace',
    fontSize: 11.5,
    lineHeight: 16,
    marginBottom: 2,
  },
  emptyContainer: {
    paddingVertical: 24,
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
