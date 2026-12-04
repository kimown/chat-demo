import { useEffect, useRef } from 'react'
import { SearchOutlined, ThunderboltFilled, UploadOutlined } from '@ant-design/icons'
import { Sender } from '@ant-design/x'
import { Button, Flex, Tooltip } from 'antd'
import { useTranslate } from '../i18n/index.js'
import { setThinking, setSearch, useSettings } from '../services/settings.js'
import {
  EMPTY_DRAFT,
  addDraftFiles,
  getDraft,
  prepareDraftMessage,
  removeDraftAttachment,
  retryDraftAttachment,
  setDraftText,
  useDrafts,
} from '../services/chat/drafts.js'
import { sendMessage, stopReply, useChatStore } from '../services/chat/store.js'
import { ACCEPT, useUploads } from '../services/attachments.js'
import { ensureApiKey } from '../components/settings/settingsDialogState.js'
import { showToast } from '../components/base/toastState.js'
import { DraftAttachments } from '../components/chatInput/DraftAttachments.js'
import { useVoiceInput } from '../components/chatInput/useVoiceInput.js'
import { VoiceButton } from '../components/chatInput/VoiceButton.js'
import { useFileDrop, DragMask } from '../components/chatInput/DragMask.js'
import { stopReadAloud } from '../services/speech/readAloud.js'
import { useStyle } from './styles.js'

/**
 * 输入区：附件预览 + Sender（圆角描边卡片，底部一行工具开关与发送按钮）。
 * 参考 UI 中工具行在输入框内部，这里用 Sender footer 实现。
 */
export function Composer({ id }: { id: string | null }) {
  const t = useTranslate()
  const { styles } = useStyle()
  const input = useRef<HTMLInputElement>(null)
  const draft = useDrafts((s) => s.drafts.get(id) ?? EMPTY_DRAFT)
  const ready = useUploads((s) => !!prepareDraftMessage(draft, s.tasks))
  const busy = useChatStore((s) => id !== null && Object.hasOwn(s.streaming, id))
  const importing = useChatStore((s) => s.importingHistory)
  const { thinking, search, apiKey } = useSettings()
  const voice = useVoiceInput((text) => setDraftText(id, getDraft(id).text + text))
  const cancelVoice = voice.cancel
  useEffect(
    () =>
      useChatStore.subscribe((s) => {
        if (s.importingHistory) {
          cancelVoice()
        }
      }),
    [cancelVoice]
  )
  const attach = (files: File[]) => {
    if (importing || !files.length || !ensureApiKey()) {
      return
    }
    const error = addDraftFiles(id, files, apiKey ?? '')
    if (error) {
      showToast(error)
    }
  }
  const dragging = useFileDrop(attach)
  const send = () => {
    if (
      ready &&
      !busy &&
      !importing &&
      voice.status === 'idle' &&
      ensureApiKey() &&
      sendMessage(id)
    ) {
      stopReadAloud()
    }
  }
  return (
    <div className="ax-composer">
      <DraftAttachments
        items={draft.attachments}
        onRemove={(key) => !importing && removeDraftAttachment(id, key)}
        onRetry={(key) =>
          !importing && ensureApiKey() && retryDraftAttachment(id, key, apiKey ?? '')
        }
      />
      <Sender
        value={draft.text}
        onChange={(text) => setDraftText(id, text)}
        onSubmit={send}
        disabled={importing}
        loading={busy}
        onCancel={() => id && stopReply(id)}
        placeholder={t('chatInputPlaceholderChat')}
        autoSize={{ minRows: 2, maxRows: 8 }}
        onPasteFile={(_, files) => attach(Array.from(files))}
        actions={(_, info) =>
          busy ? (
            <info.components.LoadingButton />
          ) : (
            <info.components.SendButton disabled={!ready} />
          )
        }
        footer={() => (
          <Flex justify="space-between" align="center" gap="small">
            <Flex gap={2} align="center" wrap="wrap">
              <Tooltip title={t('thinkingSwitch')}>
                <Button
                  size="small"
                  type="text"
                  aria-pressed={thinking}
                  className={thinking ? 'ax-tool-active' : undefined}
                  icon={<ThunderboltFilled />}
                  onClick={() => setThinking(!thinking)}
                >
                  {t('thinkingSwitch')}
                </Button>
              </Tooltip>
              <Tooltip title={t('search')}>
                <Button
                  size="small"
                  type="text"
                  aria-pressed={search}
                  className={search ? 'ax-tool-active' : undefined}
                  icon={<SearchOutlined />}
                  onClick={() => setSearch(!search)}
                >
                  {t('search')}
                </Button>
              </Tooltip>
              <Tooltip title={t('uploadFile')}>
                <Button
                  size="small"
                  type="text"
                  icon={<UploadOutlined />}
                  aria-label={t('uploadFile')}
                  disabled={importing}
                  onClick={() => ensureApiKey() && input.current?.click()}
                />
              </Tooltip>
              <VoiceButton
                {...voice}
                disabled={!voice.available || importing}
                onClick={() => {
                  if (voice.status !== 'idle' || ensureApiKey()) {
                    void voice.toggle()
                  }
                }}
              />
            </Flex>
            <span className={styles.keyboard}>Enter 发送 · Shift+Enter 换行</span>
          </Flex>
        )}
      />
      <input
        ref={input}
        type="file"
        hidden
        multiple
        accept={ACCEPT}
        onChange={(e) => {
          attach(Array.from(e.target.files ?? []))
          e.target.value = ''
        }}
      />
      {dragging && <DragMask />}
    </div>
  )
}
