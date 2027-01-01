import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  FileJson,
  FileSpreadsheet,
  FileText,
  KeyRound,
  ListChecks,
  Upload,
  X,
} from 'lucide-react';
import type { MergeSummary, SavedWordRecord, WordEntry } from '../types/vocabulary';
import type { CommunicationPattern } from '../types/phrases';
import type { EmailTemplate } from '../types/emails';
import type { PolishResult } from '../types/polish';
import {
  buildSyncPackage,
  formatExistingWordsJson,
  formatExistingWordsTxt,
  formatMarkdownHandbook,
  formatVocabularyCsv,
  getRichImportTemplateJson,
  importVocabularyData,
  markSyncExported,
  triggerFileDownload,
} from '../services/storage';
import {
  checkServerDeepSeekStatus,
  loadDeepSeekConfig,
  saveDeepSeekConfig,
} from '../services/deepseek';

interface SyncAndSettingsModalProps {
  initialTab: 'sync' | 'deepseek';
  savedWords: SavedWordRecord[];
  dictionaryMap: Map<string, WordEntry>;
  savedPhrases?: CommunicationPattern[];
  savedEmails?: EmailTemplate[];
  savedPolished?: PolishResult[];
  syncReminder?: { remind: boolean; reason: string };
  onClose: () => void;
  onDataImported: () => Promise<void>;
}

export const SyncAndSettingsModal: React.FC<SyncAndSettingsModalProps> = ({
  initialTab,
  savedWords,
  dictionaryMap,
  savedPhrases = [],
  savedEmails = [],
  savedPolished = [],
  syncReminder,
  onClose,
  onDataImported,
}) => {
  const [activeTab, setActiveTab] = useState<'sync' | 'deepseek'>(initialTab);
  const [deviceLabel, setDeviceLabel] = useState('公司电脑 / 家里电脑');
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [lexiconOnly, setLexiconOnly] = useState(true);
  const [pasteWordsText, setPasteWordsText] = useState('');
  const [pendingReplace, setPendingReplace] = useState<{ fileName: string; content: string } | null>(
    null
  );
  const [syncMessage, setSyncMessage] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(
    null
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // DeepSeek Config State
  const initialDs = loadDeepSeekConfig();
  const [apiKey, setApiKey] = useState(initialDs.apiKey);
  const [baseUrl, setBaseUrl] = useState(initialDs.baseUrl);
  const [model, setModel] = useState(initialDs.model);
  const [hasServerKey, setHasServerKey] = useState(false);
  const [dsSavedMsg, setDsSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    checkServerDeepSeekStatus().then((res) => {
      setHasServerKey(res.hasServerKey);
    });
  }, []);

  const handleExportJson = async () => {
    const pkg = await buildSyncPackage(deviceLabel);
    const dateStr = new Date().toISOString().slice(0, 10);
    triggerFileDownload(
      `enlearn-sync-${dateStr}.json`,
      JSON.stringify(pkg, null, 2),
      'application/json;charset=utf-8'
    );
    markSyncExported();
    await onDataImported();
    setSyncMessage({
      type: 'success',
      text: `已导出完整同步包（含 ${pkg.savedWords.length} 词收藏、${pkg.customEntries.length} 扩展词条、${pkg.savedPhraseIds?.length || 0} 条句式、${pkg.savedEmailIds?.length || 0} 封邮件与 ${pkg.savedPolishedItems?.length || 0} 条润色收藏），可在另一台电脑一键导入合并。`,
    });
  };

  const handleExportMarkdown = () => {
    const md = formatMarkdownHandbook(savedWords, dictionaryMap, {
      savedPhrases,
      savedEmails,
      savedPolished,
    });
    const dateStr = new Date().toISOString().slice(0, 10);
    triggerFileDownload(`enlearn-handbook-${dateStr}.md`, md, 'text/markdown;charset=utf-8');
    setSyncMessage({
      type: 'success',
      text: `已导出完整 Markdown 实战手册（含 ${savedWords.length} 生词、${savedPhrases.length} 句式、${savedEmails.length} 邮件模板与 ${savedPolished.length} 条 AI 润色记录）。`,
    });
  };

  const handleExportCsv = () => {
    const csv = formatVocabularyCsv(savedWords, dictionaryMap);
    const dateStr = new Date().toISOString().slice(0, 10);
    triggerFileDownload(`enlearn-vocab-${dateStr}.csv`, csv, 'text/csv;charset=utf-8');
    setSyncMessage({
      type: 'success',
      text: `已导出 CSV 表格（可直接用 Excel、Notion 或 Anki 打开）。`,
    });
  };

  const handleExportAllTermsTxt = () => {
    const allEntries = Array.from(dictionaryMap.values());
    const txt = formatExistingWordsTxt(allEntries);
    const dateStr = new Date().toISOString().slice(0, 10);
    triggerFileDownload(`enlearn-existing-words-${dateStr}.txt`, txt, 'text/plain;charset=utf-8');
    setSyncMessage({
      type: 'success',
      text: `已导出全量已有词目清单（共 ${allEntries.length} 词，TXT 纯文本，可直接发给 AI 做增量防重）。`,
    });
  };

  const handleExportAllTermsJson = () => {
    const allEntries = Array.from(dictionaryMap.values());
    const json = formatExistingWordsJson(allEntries);
    const dateStr = new Date().toISOString().slice(0, 10);
    triggerFileDownload(
      `enlearn-existing-words-${dateStr}.json`,
      json,
      'application/json;charset=utf-8'
    );
    setSyncMessage({
      type: 'success',
      text: `已导出全量已有词目防重索引（共 ${allEntries.length} 词，JSON 结构化格式）。`,
    });
  };

  const handleDownloadTemplate = () => {
    const tpl = getRichImportTemplateJson();
    triggerFileDownload('enlearn-vocab-template.json', tpl, 'application/json;charset=utf-8');
    setSyncMessage({
      type: 'info',
      text: '已下载完整词条导入 JSON 模板，请参照 docs/VOCAB_IMPORT_SPEC.md 填写音标、双层释义、常用搭配与至少 3 条场景例句后导入。',
    });
  };

  const applySummaryMessage = (summary: MergeSummary) => {
    const parts: string[] = [
      `新增收藏 ${summary.addedSaved} 词`,
      `合并更新 ${summary.updatedSaved} 词`,
      `新增完整词条 ${summary.addedCustomEntries} 个`,
    ];
    if (summary.addedPhrases && summary.addedPhrases > 0) {
      parts.push(`新增句式收藏 ${summary.addedPhrases} 条`);
    }
    if (summary.addedCustomPhrases && summary.addedCustomPhrases > 0) {
      parts.push(`新增个人句式 ${summary.addedCustomPhrases} 条`);
    }
    if (summary.addedEmails && summary.addedEmails > 0) {
      parts.push(`新增邮件收藏 ${summary.addedEmails} 封`);
    }
    if (summary.addedCustomEmails && summary.addedCustomEmails > 0) {
      parts.push(`新增个人邮件 ${summary.addedCustomEmails} 封`);
    }
    if (summary.addedPolished && summary.addedPolished > 0) {
      parts.push(`新增润色收藏 ${summary.addedPolished} 条`);
    }
    if (summary.updatedWordExclusions) {
      parts.push(`同步停学或恢复记录 ${summary.updatedWordExclusions} 条`);
    }
    if (summary.skippedDuplicates && summary.skippedDuplicates > 0) {
      parts.push(`已跳过重复词条 ${summary.skippedDuplicates} 个`);
    }
    setSyncMessage({
      type: 'success',
      text: `导入成功：${parts.join('，')}（当前生词本共 ${summary.totalSavedAfter} 词）。`,
    });
  };

  const executeFileImport = async (content: string, mode: 'merge' | 'replace') => {
    try {
      const summary = await importVocabularyData(content, mode, dictionaryMap, {
        skipExistingEntries: skipDuplicates,
        autoBookmarkRichEntries: !lexiconOnly,
      });
      await onDataImported();
      setPendingReplace(null);
      applySummaryMessage(summary);
    } catch (err) {
      setPendingReplace(null);
      setSyncMessage({
        type: 'error',
        text: err instanceof Error ? err.message : '导入失败，请检查文件格式。',
      });
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const content = await file.text();
      if (importMode === 'replace') {
        setPendingReplace({ fileName: file.name, content });
        setSyncMessage(null);
        return;
      }
      await executeFileImport(content, 'merge');
    } catch (err) {
      setSyncMessage({
        type: 'error',
        text: err instanceof Error ? err.message : '读取文件失败，请重试。',
      });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handlePasteImport = async () => {
    if (!pasteWordsText.trim()) return;
    try {
      const summary = await importVocabularyData(pasteWordsText, 'merge', dictionaryMap);
      await onDataImported();
      setPasteWordsText('');
      applySummaryMessage(summary);
    } catch (err) {
      setSyncMessage({
        type: 'error',
        text: err instanceof Error ? err.message : '文本导入失败。',
      });
    }
  };

  const handleSaveDeepSeek = (e: React.FormEvent) => {
    e.preventDefault();
    saveDeepSeekConfig({ apiKey, baseUrl, model });
    setDsSavedMsg('DeepSeek 接口配置已保存在当前电脑本地浏览器中。');
    setTimeout(() => setDsSavedMsg(null), 2600);
  };

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-sync-settings-title"
    >
      <div className="modal-dialog">
        <header className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <h2 id="modal-sync-settings-title" className="modal-title">
              跨电脑数据同步与 DeepSeek 配置
            </h2>
          </div>
          <button type="button" className="btn btn-sm btn-ghost" onClick={onClose} aria-label="关闭弹窗">
            <X size={18} />
          </button>
        </header>

        <div style={{ padding: '0.75rem 1.4rem 0', borderBottom: '1px solid var(--border-subtle)' }}>
          <div className="primary-nav" style={{ marginBottom: '0.75rem', width: 'fit-content' }}>
            <button
              type="button"
              id="tab-modal-sync"
              className={`nav-tab ${activeTab === 'sync' ? 'active' : ''}`}
              onClick={() => setActiveTab('sync')}
            >
              <span>家里 / 公司电脑导入导出</span>
            </button>
            <button
              type="button"
              id="tab-modal-deepseek"
              className={`nav-tab ${activeTab === 'deepseek' ? 'active' : ''}`}
              onClick={() => setActiveTab('deepseek')}
            >
              <KeyRound size={14} />
              <span>DeepSeek 接口配置</span>
            </button>
          </div>
        </div>

        {activeTab === 'sync' ? (
          <div className="modal-body">
            {syncReminder?.remind && !syncMessage && (
              <div className="status-banner info">提醒：{syncReminder.reason}</div>
            )}

            {syncMessage && (
              <div className={`status-banner ${syncMessage.type}`}>{syncMessage.text}</div>
            )}

            <div className="form-field">
              <span className="form-label">1. 导出当前电脑生词本与扩展词库</span>
              <p className="form-hint">
                在公司或家里电脑下班/学习完后，一键导出 JSON 同步包，包含所有收藏生词、复习进度、词卡练习历史、听写与表达错题、生活场景与近义辨析记录、沟通句式/邮件模板/AI 润色收藏及 DeepSeek 扩展词卡。
              </p>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', marginTop: '0.25rem' }}>
                <input
                  type="text"
                  id="input-device-label"
                  className="form-input"
                  style={{ flex: 1, fontSize: '0.84rem' }}
                  value={deviceLabel}
                  onChange={(e) => setDeviceLabel(e.target.value)}
                  placeholder="标记来源设备（如：公司 Mac / 家里台式机）"
                />
                <button
                  type="button"
                  id="btn-export-json"
                  className="btn btn-primary"
                  onClick={handleExportJson}
                >
                  <FileJson size={15} />
                  <span>导出 JSON 同步包</span>
                </button>
              </div>

              <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.4rem', flexWrap: 'wrap' }}>
                <button type="button" id="btn-export-md" className="btn btn-sm" onClick={handleExportMarkdown}>
                  <FileText size={14} />
                  <span>导出 Markdown 讲义 (.md)</span>
                </button>
                <button type="button" id="btn-export-csv" className="btn btn-sm" onClick={handleExportCsv}>
                  <FileSpreadsheet size={14} />
                  <span>导出 Excel / Anki 表格 (.csv)</span>
                </button>
              </div>

              <div
                style={{
                  marginTop: '0.65rem',
                  paddingTop: '0.65rem',
                  borderTop: '1px dashed var(--border-subtle)',
                }}
              >
                <span className="form-label" style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                  导出全量已有词目清单（增量防重 · 共 {dictionaryMap.size} 词）：
                </span>
                <div style={{ display: 'flex', gap: '0.45rem', marginTop: '0.35rem', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    id="btn-export-all-terms-txt"
                    className="btn btn-sm"
                    onClick={handleExportAllTermsTxt}
                  >
                    <ListChecks size={14} />
                    <span>已有词目表 (.txt)</span>
                  </button>
                  <button
                    type="button"
                    id="btn-export-all-terms-json"
                    className="btn btn-sm"
                    onClick={handleExportAllTermsJson}
                  >
                    <FileJson size={14} />
                    <span>防重索引 (.json)</span>
                  </button>
                  <button
                    type="button"
                    id="btn-download-import-template"
                    className="btn btn-sm"
                    onClick={handleDownloadTemplate}
                  >
                    <Download size={14} />
                    <span>下载导入模板 (.json)</span>
                  </button>
                </div>
              </div>
            </div>

            <hr style={{ border: 'none', borderTop: '1px solid var(--border-subtle)', margin: 0 }} />

            <div className="form-field">
              <span className="form-label">2. 导入同步包或完整词条包（含例句校验与防重）</span>
              <p className="form-hint">
                导入完整新词条 JSON 数组时会与 CLI 保持一致，严格校验美式音标、双层释义、用法提示（usageNote）、至少 3 条常用搭配（usages）及至少 3 条场景例句（规范见 `docs/VOCAB_IMPORT_SPEC.md`）。专项记录按最近练习日合并，同日保留练习次数较多的一方，停练列表取并集。旧包不含专项数据时保留本机专项进度。双电脑同步包支持「智能增量合并」。
              </p>

              <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', flexWrap: 'wrap', marginTop: '0.25rem' }}>
                <select
                  id="select-import-mode"
                  className="form-input"
                  style={{ fontSize: '0.84rem' }}
                  value={importMode}
                  onChange={(e) => {
                    const next = e.target.value as 'merge' | 'replace';
                    setImportMode(next);
                    if (next === 'merge') setPendingReplace(null);
                  }}
                >
                  <option value="merge">智能增量合并（推荐 · 双端不丢数据）</option>
                  <option value="replace">全量覆盖本机数据</option>
                </select>

                <input
                  ref={fileInputRef}
                  type="file"
                  id="input-import-file"
                  accept=".json,.txt,.csv"
                  style={{ display: 'none' }}
                  onChange={handleFileUpload}
                />
                <button
                  type="button"
                  id="btn-trigger-import-file"
                  className="btn btn-primary"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload size={15} />
                  <span>选择 .json / .txt 文件导入</span>
                </button>
              </div>

              {pendingReplace && (
                <div className="replace-confirm-box" role="alertdialog" aria-label="确认全量覆盖本机数据">
                  <p className="replace-confirm-title">
                    即将使用「{pendingReplace.fileName}」全量覆盖当前浏览器中的所有生词本、个人句式、邮件模板与复习记录！
                  </p>
                  <p className="replace-confirm-desc">
                    覆盖前建议先导出一份当前本机备份；如导入文件格式无效，本机数据不会被清空。
                  </p>
                  <div className="replace-confirm-actions">
                    <button
                      type="button"
                      id="btn-backup-before-replace"
                      className="btn btn-sm"
                      onClick={handleExportJson}
                    >
                      <FileJson size={14} />
                      <span>先导出当前备份</span>
                    </button>
                    <button
                      type="button"
                      id="btn-confirm-replace"
                      className="btn btn-sm btn-danger"
                      onClick={() => executeFileImport(pendingReplace.content, 'replace')}
                    >
                      <span>确认覆盖本机数据</span>
                    </button>
                    <button
                      type="button"
                      id="btn-cancel-replace"
                      className="btn btn-sm btn-ghost"
                      onClick={() => setPendingReplace(null)}
                    >
                      <span>取消</span>
                    </button>
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.32rem', marginTop: '0.35rem' }}>
                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    fontSize: '0.82rem',
                    color: 'var(--text-secondary)',
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    id="chk-skip-duplicates"
                    checked={skipDuplicates}
                    onChange={(e) => setSkipDuplicates(e.target.checked)}
                  />
                  <span>自动跳过已有重复词条（增量防重）</span>
                </label>

                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    fontSize: '0.82rem',
                    color: 'var(--text-secondary)',
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    id="chk-lexicon-only"
                    checked={lexiconOnly}
                    onChange={(e) => setLexiconOnly(e.target.checked)}
                  />
                  <span>导入完整词条包时仅扩充词库（不自动全部加入生词本）</span>
                </label>
              </div>
            </div>

            <div className="form-field">
              <label htmlFor="textarea-batch-paste" className="form-label">
                或者直接粘贴单词列表批量加入生词本（每行或逗号分隔）：
              </label>
              <textarea
                id="textarea-batch-paste"
                className="note-textarea"
                value={pasteWordsText}
                onChange={(e) => setPasteWordsText(e.target.value)}
                placeholder="例如：bandwidth, push back, idempotent, sanity check"
              />
              {pasteWordsText.trim() && (
                <button
                  type="button"
                  id="btn-batch-paste-import"
                  className="btn btn-sm btn-primary"
                  style={{ alignSelf: 'flex-start' }}
                  onClick={handlePasteImport}
                >
                  <Download size={14} />
                  <span>批量导入粘贴词条</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <form className="modal-body" onSubmit={handleSaveDeepSeek}>
            <div className="status-banner info">
              内置日常与专业词库（当前共 {dictionaryMap.size} 词）无需配置 API Key 即可离线秒查。配置 DeepSeek 接口后，可实时解析任意新词、长尾行话并自动缓存到本地。
            </div>

            {hasServerKey && (
              <div className="status-banner success">
                已检测到本地服务端环境变量 `DEEPSEEK_API_KEY`（配置于 `.env.local`），可直接调用 DeepSeek 查词。
              </div>
            )}

            {dsSavedMsg && <div className="status-banner success">{dsSavedMsg}</div>}

            <div className="form-field">
              <label htmlFor="input-deepseek-key" className="form-label">
                DeepSeek API Key（仅存储在当前电脑本地浏览器，不上传第三方）
              </label>
              <input
                id="input-deepseek-key"
                type="password"
                className="form-input"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder={hasServerKey ? '留空则默认使用 .env.local 中的密钥' : 'sk-...'}
              />
            </div>

            <div className="form-field">
              <label htmlFor="input-deepseek-baseurl" className="form-label">
                API Base URL
              </label>
              <input
                id="input-deepseek-baseurl"
                type="url"
                className="form-input"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                placeholder="https://api.deepseek.com"
              />
            </div>

            <div className="form-field">
              <label htmlFor="input-deepseek-model" className="form-label">
                模型名称 (Model)
              </label>
              <input
                id="input-deepseek-model"
                type="text"
                className="form-input"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder="deepseek-chat"
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
              <button type="button" className="btn" onClick={onClose}>
                关闭
              </button>
              <button type="submit" id="btn-save-deepseek-config" className="btn btn-primary">
                保存配置
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
