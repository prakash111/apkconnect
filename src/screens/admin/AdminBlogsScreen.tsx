import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import {
  Card,
  Input,
  Label,
  Button,
  Banner,
  SectionTitle,
  EmptyState,
  LoadingOverlay,
} from '../../components/UI';
import * as adminApi from '../../api/admin';
import { BlogInput, AutoBlogSettings } from '../../api/admin';
import { colors, radius, spacing } from '../../theme/theme';

const EMPTY_BLOG: BlogInput = {
  title: '',
  slug: '',
  excerpt: '',
  content: '',
  category: 'Tutorials',
  tags: 'APK,Android',
  read_time: '5 min read',
  image_url: '',
};

const DEFAULT_SETTINGS: AutoBlogSettings = {
  auto_blog_enabled: '1',
  auto_blog_frequency_per_day: '2',
  auto_blog_interval_hours: '12',
  auto_blog_num_per_run: '1',
  auto_blog_categories:
    'Tutorials, Reverse Engineering, Security & Signing, Smali Editing, Android Development, AI Tools',
  auto_blog_model: 'gemini-3.8-flash-low',
  auto_blog_prompt_focus:
    'APK decompiling, Smali bytecode modification, AndroidManifest.xml tuning, APK/AAB signing, Keystore management, and APKTool Studio online suite',
  auto_blog_total_generated: 0,
  auto_blog_last_run: '',
  auto_blog_next_run: '',
  auto_blog_log: [],
};

const CATEGORIES = [
  'Tutorials',
  'Reverse Engineering',
  'Security & Signing',
  'Smali Editing',
  'Android Development',
  'AI Tools',
  'Performance',
  'AAB Conversion',
];

const MODELS = [
  { id: 'gemini-3.8-flash-low', label: 'Gemini 3.8 Flash (Low)', desc: 'Ultra Fast & High Quality' },
  { id: 'gemini-3.8-flash-medium', label: 'Gemini 3.8 Flash (Med)', desc: 'Balanced Quality' },
  { id: 'gemini-3.7-flash-high', label: 'Gemini 3.7 Flash (High)', desc: 'Deep Reasoning' },
  { id: 'gemini-3.6-flash-low', label: 'Gemini 3.6 Flash (Low)', desc: 'Fast Inference' },
  { id: 'claude-sonnet-4-6', label: 'Claude Sonnet 4.6', desc: 'Anthropic Engine' },
];

const FREQUENCIES = [
  { freq: '1', interval: '24', label: '1 / day (24h)' },
  { freq: '2', interval: '12', label: '2 / day (12h) - Rec.' },
  { freq: '3', interval: '8', label: '3 / day (8h)' },
  { freq: '4', interval: '6', label: '4 / day (6h)' },
  { freq: '6', interval: '4', label: '6 / day (4h)' },
  { freq: '12', interval: '2', label: '12 / day (2h)' },
];

const NUM_PER_RUN = ['1', '2', '3'];

export default function AdminBlogsScreen() {
  const [activeTab, setActiveTab] = useState<'ai_generate' | 'auto_schedule' | 'all_blogs'>('ai_generate');
  const [blogs, setBlogs] = useState<any[]>([]);
  const [autoSettings, setAutoSettings] = useState<AutoBlogSettings>(DEFAULT_SETTINGS);

  const [loading, setLoading] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [runningSchedule, setRunningSchedule] = useState(false);
  const [generatingAi, setGeneratingAi] = useState(false);
  const [aiStep, setAiStep] = useState('');
  const [savingBlog, setSavingBlog] = useState(false);

  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  // AI Generation Form state
  const [aiTopic, setAiTopic] = useState('');
  const [aiCategory, setAiCategory] = useState('Tutorials');
  const [aiModel, setAiModel] = useState('gemini-3.8-flash-low');
  const [lastGenerated, setLastGenerated] = useState<any | null>(null);

  // Manual Blog Editor state
  const [editing, setEditing] = useState<BlogInput | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [blogsRes, settingsRes] = await Promise.all([
        adminApi.getAdminBlogs(),
        adminApi.getAdminBlogAutoSettings(),
      ]);

      if (blogsRes.status === 'success') {
        setBlogs(blogsRes.blogs || []);
      } else {
        setError(blogsRes.message || 'Could not load blogs.');
      }

      if (settingsRes.status === 'success' && settingsRes.settings) {
        setAutoSettings(prev => ({ ...prev, ...settingsRes.settings }));
      }
    } catch (e: any) {
      setError(e?.message || 'Failed to load blog data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadAll();
    }, [loadAll]),
  );

  // --- AI Blog Generator Handlers ---
  const handleGenerateAi = async (autoPublish: 0 | 1) => {
    setGeneratingAi(true);
    setError('');
    setMessage('');
    setAiStep(autoPublish === 1 ? 'Generating & Publishing via Anti-Gravity CLI...' : 'Generating article content with Anti-Gravity CLI...');

    try {
      const res = await adminApi.generateBlogWithAi({
        mode: 'manual',
        topic: aiTopic.trim(),
        category: aiCategory,
        model: aiModel,
        auto_publish: autoPublish,
      });

      if (res.status === 'success') {
        setLastGenerated(res.blog);
        if (autoPublish === 1) {
          setMessage(res.message || 'New blog post published via Anti-Gravity AI!');
          Alert.alert('Published!', res.message || 'Blog post published successfully!');
          await loadAll();
        } else {
          setMessage('Article generated! Loaded into editor form below for your review.');
          setEditing({
            title: res.blog.title || '',
            slug: res.blog.slug || '',
            excerpt: res.blog.excerpt || '',
            content: res.blog.content || '',
            category: res.blog.category || aiCategory,
            tags: res.blog.tags || 'APK,Android',
            read_time: res.blog.read_time || '5 min read',
            image_url: res.blog.image_url || '',
          });
        }
      } else {
        setError(res.message || 'Failed to generate blog.');
      }
    } catch (e: any) {
      setError(e?.message || 'Anti-Gravity AI encountered an error.');
    } finally {
      setGeneratingAi(false);
      setAiStep('');
    }
  };

  // --- Auto Schedule Settings Handlers ---
  const handleFreqChange = (freq: string, interval: string) => {
    setAutoSettings(prev => ({
      ...prev,
      auto_blog_frequency_per_day: freq,
      auto_blog_interval_hours: interval,
    }));
  };

  const handleSaveSettings = async () => {
    setSavingSettings(true);
    setError('');
    setMessage('');
    try {
      const res = await adminApi.saveAdminBlogAutoSettings(autoSettings);
      if (res.status === 'success') {
        setMessage(res.message || 'Auto schedule configuration saved.');
        await loadAll();
      } else {
        setError(res.message || 'Failed to save settings.');
      }
    } catch (e: any) {
      setError(e?.message || 'Failed to save settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleRunScheduleNow = () => {
    Alert.alert(
      'Run Auto Schedule Now?',
      'This will immediately invoke Anti-Gravity CLI to generate and publish scheduled blog article(s) into the database.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Run Now',
          style: 'default',
          onPress: async () => {
            setRunningSchedule(true);
            setError('');
            setMessage('');
            try {
              const res = await adminApi.triggerAutoBlogSchedule(true);
              if (res.status === 'success') {
                setMessage(res.message || 'Auto-blog schedule executed successfully!');
                Alert.alert('Schedule Complete', res.message || 'Auto-blog schedule task completed!');
                await loadAll();
              } else {
                setMessage(res.message || 'Auto-blog task finished.');
              }
            } catch (e: any) {
              setError(e?.message || 'Failed to execute auto-schedule task.');
            } finally {
              setRunningSchedule(false);
            }
          },
        },
      ],
    );
  };

  // --- Manual Blog Editor Handlers ---
  const handleSaveBlog = async () => {
    if (!editing?.title || !editing?.content) {
      setError('Title and content are required.');
      return;
    }
    setSavingBlog(true);
    setError('');
    setMessage('');
    try {
      const res = await adminApi.saveAdminBlog(editing);
      if (res.status === 'success') {
        setMessage(res.message || 'Blog saved successfully.');
        setEditing(null);
        await loadAll();
        setActiveTab('all_blogs');
      } else {
        setError(res.message || 'Save failed.');
      }
    } catch (e: any) {
      setError(e?.message || 'Save failed.');
    } finally {
      setSavingBlog(false);
    }
  };

  const handleDeleteBlog = (id: number) => {
    Alert.alert('Delete post', 'Are you sure? This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await adminApi.deleteAdminBlog(id);
            await loadAll();
          } catch (e: any) {
            Alert.alert('Error', e?.message || 'Delete failed.');
          }
        },
      },
    ]);
  };

  // --- RENDER: BLOG EDITOR ---
  if (editing) {
    return (
      <ScrollView style={styles.flex} contentContainerStyle={styles.content}>
        <Card>
          <SectionTitle>{editing.id ? 'Edit Blog Post' : 'Review & Publish Blog Post'}</SectionTitle>
          <Banner type="error" message={error} />
          <Banner type="success" message={message} />

          <Label>Title</Label>
          <Input
            value={editing.title}
            onChangeText={v => setEditing({ ...editing, title: v })}
            placeholder="Post Title"
            style={styles.input}
          />

          <Label>Slug (URL Identifier)</Label>
          <Input
            value={editing.slug || ''}
            onChangeText={v => setEditing({ ...editing, slug: v })}
            placeholder="e.g. how-to-decompile-apk"
            style={styles.input}
          />

          <Label>Excerpt / Summary</Label>
          <Input
            value={editing.excerpt || ''}
            onChangeText={v => setEditing({ ...editing, excerpt: v })}
            multiline
            placeholder="Brief description for SEO and article card..."
            style={[styles.input, { minHeight: 70 }]}
          />

          <Label>Category</Label>
          <Input
            value={editing.category || ''}
            onChangeText={v => setEditing({ ...editing, category: v })}
            placeholder="Tutorials, Reverse Engineering, etc."
            style={styles.input}
          />

          <Label>Tags (comma separated)</Label>
          <Input
            value={editing.tags || ''}
            onChangeText={v => setEditing({ ...editing, tags: v })}
            placeholder="APK, Android, Smali"
            style={styles.input}
          />

          <Label>Read Time</Label>
          <Input
            value={editing.read_time || ''}
            onChangeText={v => setEditing({ ...editing, read_time: v })}
            placeholder="5 min read"
            style={styles.input}
          />

          <Label>Article HTML Content</Label>
          <Input
            value={editing.content}
            onChangeText={v => setEditing({ ...editing, content: v })}
            multiline
            placeholder="Full article content in HTML / Markdown..."
            style={[styles.input, { minHeight: 220 }]}
          />

          <View style={styles.buttonRow}>
            <Button
              title="Save Post"
              onPress={handleSaveBlog}
              loading={savingBlog}
              style={{ flex: 1, marginRight: spacing.xs }}
            />
            <Button
              title="Cancel"
              variant="ghost"
              onPress={() => setEditing(null)}
              style={{ flex: 1, marginLeft: spacing.xs }}
            />
          </View>
        </Card>
      </ScrollView>
    );
  }

  // --- RENDER: MAIN DASHBOARD ---
  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.content}>
      <LoadingOverlay visible={loading && blogs.length === 0} label="Loading AI Blog Studio…" />

      {/* Mode Switcher Navigation */}
      <View style={styles.tabContainer}>
        <Pressable
          style={[styles.tabButton, activeTab === 'ai_generate' && styles.tabButtonActive]}
          onPress={() => setActiveTab('ai_generate')}>
          <Text style={[styles.tabText, activeTab === 'ai_generate' && styles.tabTextActive]}>
            ⚡ AI Generate
          </Text>
        </Pressable>

        <Pressable
          style={[styles.tabButton, activeTab === 'auto_schedule' && styles.tabButtonActive]}
          onPress={() => setActiveTab('auto_schedule')}>
          <Text style={[styles.tabText, activeTab === 'auto_schedule' && styles.tabTextActive]}>
            ⏰ Auto Schedule
          </Text>
        </Pressable>

        <Pressable
          style={[styles.tabButton, activeTab === 'all_blogs' && styles.tabButtonActive]}
          onPress={() => setActiveTab('all_blogs')}>
          <Text style={[styles.tabText, activeTab === 'all_blogs' && styles.tabTextActive]}>
            📚 Published ({blogs.length})
          </Text>
        </Pressable>
      </View>

      {error ? (
        <View style={styles.errorBox}>
          <View style={{ flex: 1 }}>
            <Text style={styles.errorBoxTitle}>⚠️ Issue with Request</Text>
            <Text style={styles.errorBoxText} numberOfLines={error.length > 180 ? 3 : undefined}>
              {error}
            </Text>
          </View>
          <Pressable onPress={() => setError('')} style={styles.errorDismiss}>
            <Text style={styles.errorDismissText}>✕</Text>
          </Pressable>
        </View>
      ) : null}

      {message ? (
        <View style={styles.successBox}>
          <View style={{ flex: 1 }}>
            <Text style={styles.successBoxTitle}>✓ Success</Text>
            <Text style={styles.successBoxText}>{message}</Text>
          </View>
          <Pressable onPress={() => setMessage('')} style={styles.errorDismiss}>
            <Text style={styles.errorDismissText}>✕</Text>
          </Pressable>
        </View>
      ) : null}

      {/* ============================================================== */}
      {/* MODE 1: ON-DEMAND AI GENERATOR */}
      {/* ============================================================== */}
      {activeTab === 'ai_generate' && (
        <Card>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardHeaderTitle}>Mode 1: Anti-Gravity AI Generator</Text>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>⚡ agy CLI</Text>
            </View>
          </View>

          <Text style={styles.subtext}>
            Generate an in-depth, production-ready technical blog post strictly matching the
            APKTool Studio project context. Enter a specific topic, or leave it blank to auto-select
            a trending topic in APK reverse engineering.
          </Text>

          <Label>Article Topic / Keyword (Optional)</Label>
          <Input
            value={aiTopic}
            onChangeText={setAiTopic}
            placeholder="e.g. How to Decompile and Inspect Smali Code in Flutter APKs"
            style={styles.input}
          />

          <Label>Target Category</Label>
          <View style={styles.chipRow}>
            {CATEGORIES.map(cat => {
              const selected = aiCategory === cat;
              return (
                <Pressable
                  key={cat}
                  style={[styles.chip, selected && styles.chipActive]}
                  onPress={() => setAiCategory(cat)}>
                  <Text style={[styles.chipText, selected && styles.chipTextActive]}>{cat}</Text>
                </Pressable>
              );
            })}
          </View>

          <Label>Anti-Gravity Model</Label>
          <View style={styles.modelList}>
            {MODELS.map(m => {
              const selected = aiModel === m.id;
              return (
                <Pressable
                  key={m.id}
                  style={[styles.modelOption, selected && styles.modelOptionActive]}
                  onPress={() => setAiModel(m.id)}>
                  <View style={[styles.radioCircle, selected && styles.radioCircleActive]}>
                    {selected && <View style={styles.radioInner} />}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.modelName, selected && styles.modelNameActive]}>
                      {m.label}
                    </Text>
                    <Text style={styles.modelDesc}>{m.desc}</Text>
                  </View>
                </Pressable>
              );
            })}
          </View>

          {/* AI Generation In-Progress Indicator */}
          {generatingAi && (
            <View style={styles.generatingCard}>
              <ActivityIndicator size="small" color={colors.primary} style={{ marginBottom: 6 }} />
              <Text style={styles.generatingTitle}>{aiStep || 'Anti-Gravity AI is working...'}</Text>
              <Text style={styles.generatingSub}>
                Analyzing project context, drafting HTML article, and crafting SEO metadata...
              </Text>
            </View>
          )}

          {/* Generation Action Buttons */}
          <View style={styles.actionColumn}>
            <Button
              title="Generate & Review in Editor"
              onPress={() => handleGenerateAi(0)}
              loading={generatingAi}
              style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.primary }}
            />
            <Button
              title="⚡ Generate & Publish Instantly"
              onPress={() => handleGenerateAi(1)}
              loading={generatingAi}
              style={{ backgroundColor: colors.success }}
            />
          </View>

          {/* Last Generated Preview */}
          {lastGenerated && (
            <View style={styles.previewBox}>
              <View style={styles.previewHeader}>
                <View style={styles.statusBadgeSuccess}>
                  <Text style={styles.statusBadgeText}>✓ Generated Article</Text>
                </View>
                <Text style={styles.previewReadTime}>{lastGenerated.read_time || '5 min read'}</Text>
              </View>
              <Text style={styles.previewTitle}>{lastGenerated.title}</Text>
              <Text style={styles.previewSlug}>/blog-post.php?slug={lastGenerated.slug}</Text>
              <Text style={styles.previewExcerpt} numberOfLines={3}>
                {lastGenerated.excerpt}
              </Text>
              <Button
                title="Edit in Form"
                variant="secondary"
                small
                onPress={() =>
                  setEditing({
                    id: lastGenerated.id || 0,
                    title: lastGenerated.title,
                    slug: lastGenerated.slug || '',
                    excerpt: lastGenerated.excerpt || '',
                    content: lastGenerated.content || '',
                    category: lastGenerated.category || aiCategory,
                    tags: lastGenerated.tags || 'APK,Android',
                    read_time: lastGenerated.read_time || '5 min read',
                    image_url: lastGenerated.image_url || '',
                  })
                }
              />
            </View>
          )}
        </Card>
      )}

      {/* ============================================================== */}
      {/* MODE 2: AUTO SCHEDULE BLOG ENGINE */}
      {/* ============================================================== */}
      {activeTab === 'auto_schedule' && (
        <Card>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardHeaderTitle}>Mode 2: Auto Schedule Engine</Text>
            <View
              style={[
                styles.statusPill,
                autoSettings.auto_blog_enabled === '1' ? styles.statusPillActive : styles.statusPillPaused,
              ]}>
              <Text
                style={[
                  styles.statusPillText,
                  autoSettings.auto_blog_enabled === '1'
                    ? styles.statusPillTextActive
                    : styles.statusPillTextPaused,
                ]}>
                {autoSettings.auto_blog_enabled === '1' ? '● Running' : '○ Paused'}
              </Text>
            </View>
          </View>

          <Text style={styles.subtext}>
            Automatically schedule Anti-Gravity CLI to generate and publish comprehensive SEO blog
            articles at your selected daily frequency.
          </Text>

          {/* Stat Tiles */}
          <View style={styles.statsGrid}>
            <View style={styles.statTile}>
              <Text style={styles.statLabel}>Frequency</Text>
              <Text style={styles.statValue}>
                {autoSettings.auto_blog_frequency_per_day} / Day
              </Text>
              <Text style={styles.statSub}>Every {autoSettings.auto_blog_interval_hours} hrs</Text>
            </View>

            <View style={styles.statTile}>
              <Text style={styles.statLabel}>Status</Text>
              <Text
                style={[
                  styles.statValue,
                  autoSettings.auto_blog_enabled === '1' ? { color: colors.success } : { color: colors.warning },
                ]}>
                {autoSettings.auto_blog_enabled === '1' ? 'Active' : 'Disabled'}
              </Text>
              <Text style={styles.statSub}>
                {autoSettings.auto_blog_num_per_run} blog(s) per run
              </Text>
            </View>

            <View style={styles.statTile}>
              <Text style={styles.statLabel}>Auto-Published</Text>
              <Text style={[styles.statValue, { color: colors.primary }]}>
                {autoSettings.auto_blog_total_generated || 0}
              </Text>
              <Text style={styles.statSub}>Articles published</Text>
            </View>

            <View style={styles.statTile}>
              <Text style={styles.statLabel}>Next Run</Text>
              <Text style={[styles.statValue, { fontSize: 13 }]} numberOfLines={1}>
                {autoSettings.auto_blog_next_run || 'Pending'}
              </Text>
              <Text style={styles.statSub} numberOfLines={1}>
                Last: {autoSettings.auto_blog_last_run ? autoSettings.auto_blog_last_run.slice(5, 16) : 'Never'}
              </Text>
            </View>
          </View>

          {/* Form Settings */}
          <Label>Scheduler Status</Label>
          <View style={styles.chipRow}>
            <Pressable
              style={[styles.chip, autoSettings.auto_blog_enabled === '1' && styles.chipActive]}
              onPress={() => setAutoSettings({ ...autoSettings, auto_blog_enabled: '1' })}>
              <Text
                style={[
                  styles.chipText,
                  autoSettings.auto_blog_enabled === '1' && styles.chipTextActive,
                ]}>
                Enabled (Active Auto-Posting)
              </Text>
            </Pressable>
            <Pressable
              style={[styles.chip, autoSettings.auto_blog_enabled === '0' && styles.chipDanger]}
              onPress={() => setAutoSettings({ ...autoSettings, auto_blog_enabled: '0' })}>
              <Text
                style={[
                  styles.chipText,
                  autoSettings.auto_blog_enabled === '0' && styles.chipTextActive,
                ]}>
                Disabled (Paused)
              </Text>
            </Pressable>
          </View>

          <Label>Frequency Per Day</Label>
          <View style={styles.chipRow}>
            {FREQUENCIES.map(f => {
              const selected = autoSettings.auto_blog_frequency_per_day === f.freq;
              return (
                <Pressable
                  key={f.freq}
                  style={[styles.chip, selected && styles.chipActive]}
                  onPress={() => handleFreqChange(f.freq, f.interval)}>
                  <Text style={[styles.chipText, selected && styles.chipTextActive]}>{f.label}</Text>
                </Pressable>
              );
            })}
          </View>

          <Label>Articles Per Scheduled Run</Label>
          <View style={styles.chipRow}>
            {NUM_PER_RUN.map(n => {
              const selected = String(autoSettings.auto_blog_num_per_run) === n;
              return (
                <Pressable
                  key={n}
                  style={[styles.chip, selected && styles.chipActive]}
                  onPress={() => setAutoSettings({ ...autoSettings, auto_blog_num_per_run: n })}>
                  <Text style={[styles.chipText, selected && styles.chipTextActive]}>
                    {n} Article{n !== '1' ? 's' : ''}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Label>Model for Auto Posts</Label>
          <View style={styles.chipRow}>
            {MODELS.map(m => {
              const selected = autoSettings.auto_blog_model === m.id;
              return (
                <Pressable
                  key={m.id}
                  style={[styles.chip, selected && styles.chipActive]}
                  onPress={() => setAutoSettings({ ...autoSettings, auto_blog_model: m.id })}>
                  <Text style={[styles.chipText, selected && styles.chipTextActive]}>{m.label}</Text>
                </Pressable>
              );
            })}
          </View>

          <Label>Target Categories (Comma Separated)</Label>
          <Input
            value={autoSettings.auto_blog_categories}
            onChangeText={v => setAutoSettings({ ...autoSettings, auto_blog_categories: v })}
            placeholder="Tutorials, Reverse Engineering, Security & Signing..."
            style={styles.input}
          />

          <Label>Project Context Prompt Focus</Label>
          <Input
            value={autoSettings.auto_blog_prompt_focus}
            onChangeText={v => setAutoSettings({ ...autoSettings, auto_blog_prompt_focus: v })}
            multiline
            placeholder="Topics to focus on..."
            style={[styles.input, { minHeight: 70 }]}
          />

          <View style={styles.actionColumn}>
            <Button
              title="Save Schedule Settings"
              onPress={handleSaveSettings}
              loading={savingSettings}
            />
            <Button
              title="⚡ Run Auto Schedule Task Now"
              onPress={handleRunScheduleNow}
              loading={runningSchedule}
              style={{ backgroundColor: colors.success }}
            />
          </View>

          {/* Cron Info Box */}
          <View style={styles.cronBox}>
            <Text style={styles.cronLabel}>Automated Server Cron Command</Text>
            <Text selectable style={styles.cronCommand}>
              0 */{autoSettings.auto_blog_interval_hours || 12} * * * php /home/zoomnearby-apk/htdocs/apk.zoomnearby.com/auto-blog.php key=apk_studio_auto_blog_2026
            </Text>
            <Text style={styles.cronNote}>
              Tip: The studio also incorporates automated passive scheduling on web visits so posts
              are generated on schedule even if a server cron is pending configuration.
            </Text>
          </View>

          {/* Execution History */}
          {Array.isArray(autoSettings.auto_blog_log) && autoSettings.auto_blog_log.length > 0 && (
            <View style={{ marginTop: spacing.md }}>
              <SectionTitle>Recent Execution Log</SectionTitle>
              {autoSettings.auto_blog_log.slice(0, 5).map((logItem, idx) => (
                <View key={idx} style={styles.logCard}>
                  <View style={styles.logHeader}>
                    <Text style={styles.logTimestamp}>{logItem.timestamp}</Text>
                    <Text style={styles.logBadge}>
                      {logItem.trigger?.toUpperCase()} ({logItem.generated_count || 0})
                    </Text>
                  </View>
                  {Array.isArray(logItem.items) &&
                    logItem.items.map((item, itemIdx) => (
                      <Text key={itemIdx} style={styles.logItemTitle}>
                        • {item.title}
                      </Text>
                    ))}
                </View>
              ))}
            </View>
          )}
        </Card>
      )}

      {/* ============================================================== */}
      {/* MODE 3: ALL PUBLISHED BLOGS */}
      {/* ============================================================== */}
      {activeTab === 'all_blogs' && (
        <View>
          <View style={styles.listTopBar}>
            <Text style={styles.listCount}>{blogs.length} Published Post(s)</Text>
            <Button
              title="+ New Post"
              variant="secondary"
              small
              onPress={() => setEditing(EMPTY_BLOG)}
            />
          </View>

          {blogs.length === 0 ? (
            <Card>
              <EmptyState
                title="No blog posts yet"
                subtitle="Use Mode 1 to generate an article with AI or create one manually."
              />
            </Card>
          ) : (
            blogs.map(item => (
              <View key={String(item.id)} style={styles.blogRow}>
                <View style={styles.blogMain}>
                  <Text style={styles.blogTitle}>{item.title}</Text>
                  <View style={styles.blogMetaRow}>
                    <Text style={styles.blogCategory}>{item.category || 'General'}</Text>
                    <Text style={styles.blogReadTime}>• {item.read_time || '5 min'}</Text>
                  </View>
                  {item.excerpt ? (
                    <Text style={styles.blogExcerpt} numberOfLines={2}>
                      {item.excerpt}
                    </Text>
                  ) : null}
                </View>
                <View style={styles.blogActions}>
                  <Pressable
                    style={styles.blogActionBtn}
                    onPress={() =>
                      setEditing({
                        id: item.id,
                        title: item.title,
                        slug: item.slug || '',
                        excerpt: item.excerpt || '',
                        content: item.content || '',
                        category: item.category || '',
                        tags: item.tags || '',
                        read_time: item.read_time || '',
                        image_url: item.image_url || '',
                      })
                    }>
                    <Text style={styles.editActionText}>Edit</Text>
                  </Pressable>
                  <Pressable
                    style={styles.blogActionBtn}
                    onPress={() => handleDeleteBlog(item.id)}>
                    <Text style={styles.deleteActionText}>Delete</Text>
                  </Pressable>
                </View>
              </View>
            ))
          )}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.md, paddingBottom: 140 },

  // Notification / Alert boxes
  errorBox: {
    backgroundColor: '#3b1219',
    borderColor: '#b91c1c',
    borderWidth: 1,
    borderRadius: radius.sm,
    padding: 12,
    marginBottom: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  errorBoxTitle: {
    color: '#fca5a5',
    fontWeight: '700',
    fontSize: 13,
    marginBottom: 2,
  },
  errorBoxText: {
    color: '#fecaca',
    fontSize: 12,
    lineHeight: 16,
  },
  errorDismiss: {
    padding: 6,
    alignSelf: 'flex-start',
  },
  errorDismissText: {
    color: '#f87171',
    fontWeight: '700',
    fontSize: 14,
  },
  successBox: {
    backgroundColor: '#052e16',
    borderColor: '#15803d',
    borderWidth: 1,
    borderRadius: radius.sm,
    padding: 12,
    marginBottom: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  successBoxTitle: {
    color: '#86efac',
    fontWeight: '700',
    fontSize: 13,
    marginBottom: 2,
  },
  successBoxText: {
    color: '#bbf7d0',
    fontSize: 12,
    lineHeight: 16,
  },

  // Tabs
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    padding: 4,
    marginBottom: spacing.md,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: radius.sm,
  },
  tabButtonActive: {
    backgroundColor: colors.primary,
  },
  tabText: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  tabTextActive: {
    color: '#ffffff',
  },

  // Headers
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: spacing.xs,
  },
  cardHeaderTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
    flex: 1,
    minWidth: 180,
  },
  subtext: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 18,
    marginBottom: spacing.md,
  },
  badge: {
    backgroundColor: '#312e81',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    alignSelf: 'flex-start',
  },
  badgeText: {
    color: '#c7d2fe',
    fontSize: 11,
    fontWeight: '700',
  },

  // Inputs & Chips
  input: {
    color: '#F8FAFC',
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#475569',
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    marginBottom: spacing.xs,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: spacing.sm,
  },
  chip: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.sm,
  },
  chipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipDanger: {
    backgroundColor: colors.danger,
    borderColor: colors.danger,
  },
  chipText: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  chipTextActive: {
    color: '#ffffff',
  },

  // Model Selector
  modelList: {
    gap: 6,
    marginBottom: spacing.md,
  },
  modelOption: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    padding: 10,
    borderRadius: radius.sm,
  },
  modelOptionActive: {
    borderColor: colors.primary,
    backgroundColor: '#1e1e38',
  },
  radioCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: colors.textMuted,
    marginRight: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioCircleActive: {
    borderColor: colors.primary,
  },
  radioInner: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.primary,
  },
  modelName: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
  },
  modelNameActive: {
    color: '#c7d2fe',
  },
  modelDesc: {
    color: colors.textMuted,
    fontSize: 11,
    marginTop: 1,
  },

  // Action column & buttons
  actionColumn: {
    gap: spacing.xs,
    marginTop: spacing.sm,
    marginBottom: spacing.sm,
  },
  buttonRow: {
    flexDirection: 'row',
    marginTop: spacing.md,
  },

  // Generating card
  generatingCard: {
    backgroundColor: '#1e1b4b',
    borderWidth: 1,
    borderColor: '#4338ca',
    borderRadius: radius.md,
    padding: spacing.md,
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  generatingTitle: {
    color: '#c7d2fe',
    fontWeight: '700',
    fontSize: 13,
  },
  generatingSub: {
    color: '#a5b4fc',
    fontSize: 11,
    textAlign: 'center',
    marginTop: 2,
  },

  // Last Generated Article Preview
  previewBox: {
    backgroundColor: '#0f172a',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    marginTop: spacing.md,
  },
  previewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  statusBadgeSuccess: {
    backgroundColor: 'rgba(34, 197, 94, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  statusBadgeText: {
    color: colors.success,
    fontSize: 11,
    fontWeight: '700',
  },
  previewReadTime: {
    color: colors.textMuted,
    fontSize: 11,
  },
  previewTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 2,
  },
  previewSlug: {
    color: colors.primary,
    fontSize: 11,
    fontFamily: 'monospace',
    marginBottom: 6,
  },
  previewExcerpt: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 16,
    marginBottom: spacing.sm,
  },

  // Stats Grid
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: spacing.md,
  },
  statTile: {
    flexBasis: '48%',
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: radius.sm,
    padding: 10,
  },
  statLabel: {
    color: colors.textMuted,
    fontSize: 11,
    marginBottom: 2,
  },
  statValue: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 2,
  },
  statSub: {
    color: colors.textMuted,
    fontSize: 10,
  },

  // Status Pill
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusPillActive: {
    backgroundColor: 'rgba(34, 197, 94, 0.15)',
  },
  statusPillPaused: {
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  statusPillTextActive: {
    color: colors.success,
  },
  statusPillTextPaused: {
    color: colors.warning,
  },

  // Cron Box
  cronBox: {
    backgroundColor: '#0f172a',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    padding: spacing.sm,
    marginTop: spacing.md,
  },
  cronLabel: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 6,
  },
  cronCommand: {
    backgroundColor: '#000000',
    color: '#38bdf8',
    padding: 8,
    borderRadius: 4,
    fontFamily: 'monospace',
    fontSize: 11,
  },
  cronNote: {
    color: colors.textMuted,
    fontSize: 10,
    marginTop: 6,
    lineHeight: 14,
  },

  // Execution History
  logCard: {
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: radius.sm,
    padding: 8,
    marginBottom: 6,
  },
  logHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  logTimestamp: {
    color: colors.textMuted,
    fontSize: 11,
  },
  logBadge: {
    color: colors.primary,
    fontSize: 10,
    fontWeight: '700',
  },
  logItemTitle: {
    color: colors.text,
    fontSize: 11,
    marginTop: 2,
  },

  // Mode 3: Published Blogs
  listTopBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
    paddingHorizontal: 2,
  },
  listCount: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  blogRow: {
    backgroundColor: colors.surface,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  blogMain: {
    marginBottom: spacing.xs,
  },
  blogTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 4,
  },
  blogMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  blogCategory: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: '600',
  },
  blogReadTime: {
    color: colors.textMuted,
    fontSize: 11,
    marginLeft: 4,
  },
  blogExcerpt: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 16,
  },
  blogActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.md,
    marginTop: spacing.xs,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  blogActionBtn: {
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  editActionText: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '600',
  },
  deleteActionText: {
    color: colors.danger,
    fontSize: 12,
    fontWeight: '600',
  },
});
