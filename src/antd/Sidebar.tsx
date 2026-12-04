import { useState } from 'react'
import { Button, Input, Modal } from 'antd'
import { Conversations } from '@ant-design/x'
import { useTranslate } from '../i18n/index.js'
import { groupSessions } from '../services/chat/sessionGroups.js'
import {
  newChat,
  removeSession,
  renameSession,
  selectSession,
  useChatStore,
} from '../services/chat/store.js'
import { openSettings } from '../components/settings/settingsDialogState.js'
import { showToast } from '../components/base/toastState.js'

export function Sidebar({ close }: { close: () => void }) {
  const t = useTranslate()
  const sessions = useChatStore((s) => s.sessions)
  const activeId = useChatStore((s) => s.activeId)
  const [edit, setEdit] = useState<{ id: string; title: string; deleting: boolean } | null>(null)
  const [pending, setPending] = useState(false)
  const items = groupSessions(sessions, Date.now(), t).flatMap((group) =>
    group.sessions.map((s) => ({
      key: s.id,
      label: s.title || t('untitledChat'),
      group: group.label,
    }))
  )
  return (
    <nav className="ax-nav">
      <strong className="ax-brand">DeepSeek</strong>
      <Button
        type="primary"
        block
        onClick={() => {
          newChat()
          close()
        }}
      >
        ＋ {t('newChat')}
      </Button>
      <Conversations
        items={items}
        groupable
        activeKey={activeId ?? ''}
        onActiveChange={(id) => {
          selectSession(id)
          close()
        }}
        menu={(item) => ({
          items: [
            { key: 'rename', label: t('sessionItemMenuRenameOption') },
            { key: 'delete', label: t('delete'), danger: true },
          ],
          onClick: ({ key }) =>
            setEdit({
              id: item.key,
              title: sessions.find((s) => s.id === item.key)?.title ?? '',
              deleting: key === 'delete',
            }),
        })}
      />
      <Button
        block
        onClick={() => {
          close()
          openSettings('general')
        }}
      >
        {t('settings')}
      </Button>
      <Modal
        open={!!edit}
        title={t(edit?.deleting ? 'deleteSessionModalContentTitle' : 'sessionItemMenuRenameOption')}
        okText={t(edit?.deleting ? 'delete' : 'confirm')}
        cancelText={t('cancel')}
        confirmLoading={pending}
        okButtonProps={{ danger: edit?.deleting, disabled: !edit?.deleting && !edit?.title.trim() }}
        onCancel={() => !pending && setEdit(null)}
        onOk={async () => {
          if (!edit || pending) {
            return
          }
          if (edit.deleting) {
            setPending(true)
            try {
              if (!(await removeSession(edit.id))) {
                showToast(t('sessionDeleteFailed'))
              }
            } finally {
              setPending(false)
            }
          } else {
            renameSession(edit.id, edit.title.trim())
          }
          setEdit(null)
        }}
      >
        {edit?.deleting
          ? t('deleteSessionWithFilesDescription')
          : edit && (
              <Input
                aria-label={t('sessionItemMenuRenameOption')}
                value={edit.title}
                onChange={(e) => setEdit({ ...edit, title: e.target.value })}
              />
            )}
      </Modal>
    </nav>
  )
}
