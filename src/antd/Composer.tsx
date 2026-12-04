import { Sender } from '@ant-design/x'
import { Button, Flex } from 'antd'
import { useRef } from 'react'
import { IconPaperclipOutline16 } from '../components/base/icons.js'
import { showToast } from '../components/base/toastState.js'
import { DraftAttachments } from '../components/chatInput/DraftAttachments.js'
import { ensureApiKey } from '../components/settings/settingsDialogState.js'
import { useTranslate } from '../i18n/index.js'
import { ACCEPT, useUploads } from '../services/attachments.js'
import {
  addDraftFiles,
  EMPTY_DRAFT,
  prepareDraftMessage,
  removeDraftAttachment,
  retryDraftAttachment,
  setDraftText,
  useDrafts,
} from '../services/chat/drafts.js'
import { sendMessage, stopReply } from '../services/chat/store.js'
import { setSearch, setThinking, useSettings } from '../services/settings.js'
import { stopReadAloud } from '../services/speech/readAloud.js'

export function Composer({
  id,
  streaming,
  disabled,
}: {
  id: string | null
  streaming: boolean
  disabled: boolean
}) {
  const t = useTranslate()
  const fileInput = useRef<HTMLInputElement>(null)
  const { thinking, search, apiKey } = useSettings()
  const draft = useDrafts((state) => state.drafts.get(id) ?? EMPTY_DRAFT)
  const ready = useUploads((state) => prepareDraftMessage(draft, state.tasks) !== null)
  function submit() {
    if (ready && !disabled && !streaming && ensureApiKey()) {
      stopReadAloud()
      sendMessage(id)
    }
  }
  return (
    <div className="ax-composer">
      <input
        ref={fileInput}
        type="file"
        multiple
        hidden
        accept={ACCEPT}
        onChange={(event) => {
          const files = Array.from(event.target.files ?? [])
          event.target.value = ''
          if (apiKey && files.length) {
            const error = addDraftFiles(id, files, apiKey)
            if (error) {
              showToast(error)
            }
          }
        }}
      />
      <Sender
        value={draft.text}
        onChange={(value) => setDraftText(id, value)}
        disabled={disabled}
        placeholder={t('chatInputPlaceholderChat')}
        autoSize={{ minRows: 2, maxRows: 7 }}
        onSubmit={submit}
        suffix={false}
        header={
          <DraftAttachments
            items={draft.attachments}
            onRemove={(key) => removeDraftAttachment(id, key)}
            onRetry={(key) => {
              if (ensureApiKey() && apiKey) {
                retryDraftAttachment(id, key, apiKey)
              }
            }}
          />
        }
        loading={streaming}
        footer={(_, { components: { SendButton } }) => (
          <Flex align="center" justify="space-between" wrap gap={4}>
            <Flex gap={4} align="center" wrap>
              <Button
                type="text"
                aria-label={t('uploadFile')}
                icon={<IconPaperclipOutline16 />}
                onClick={() => {
                  if (ensureApiKey()) {
                    fileInput.current?.click()
                  }
                }}
              />
              <Sender.Switch value={thinking} onChange={setThinking}>
                {t('thinkingSwitch')}
              </Sender.Switch>
              <Sender.Switch value={search} onChange={setSearch}>
                {t('search')}
              </Sender.Switch>
            </Flex>
            {streaming && id ? (
              <Button onClick={() => stopReply(id)}>{t('chatInputStopButtonTooltip')}</Button>
            ) : (
              <SendButton disabled={!ready || disabled} aria-label={t('send')} />
            )}
          </Flex>
        )}
      />
      <small>{t('contentCaveat')}</small>
    </div>
  )
}
