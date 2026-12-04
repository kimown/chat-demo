import { useEffect, useRef } from 'react'
import { Button, Space } from 'antd'
import { Sender } from '@ant-design/x'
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

export function Composer({ id }: { id: string | null }) {
  const t = useTranslate()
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
        onPasteFile={(_, files) => attach(Array.from(files))}
        actions={(_, info) =>
          busy ? (
            <info.components.LoadingButton />
          ) : (
            <info.components.SendButton disabled={!ready || importing || voice.status !== 'idle'} />
          )
        }
      />
      <Space wrap size={6} className="ax-tools">
        <Button
          size="small"
          aria-pressed={thinking}
          type={thinking ? 'primary' : 'default'}
          onClick={() => setThinking(!thinking)}
        >
          {t('thinkingSwitch')}
        </Button>
        <Button
          size="small"
          aria-pressed={search}
          type={search ? 'primary' : 'default'}
          onClick={() => setSearch(!search)}
        >
          {t('search')}
        </Button>
        <Button
          size="small"
          disabled={importing}
          onClick={() => ensureApiKey() && input.current?.click()}
        >
          {t('uploadFile')}
        </Button>
        <VoiceButton
          {...voice}
          disabled={!voice.available || importing}
          onClick={() => {
            if (voice.status !== 'idle' || ensureApiKey()) {
              void voice.toggle()
            }
          }}
        />
      </Space>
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
