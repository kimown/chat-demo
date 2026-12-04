import { useMemo, useState } from 'react'
import { DeleteOutlined, EditOutlined, SettingOutlined } from '@ant-design/icons'
import { Conversations } from '@ant-design/x'
import { App, Button, Input, Modal } from 'antd'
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
import { useStyle } from './styles.js'

/**
 * 会话侧边栏：品牌名 + 开启新对话 + 按时间分组的会话列表（右键重命名 / 删除）+ 底部设置。
 * 移动端放在抽屉里，选中会话或新建后调用 close 收起。
 */
export function Sidebar({ close }: { close: () => void }) {
  const t = useTranslate()
  const { styles } = useStyle()
  const { modal } = App.useApp()
  const sessions = useChatStore((s) => s.sessions)
  const activeId = useChatStore((s) => s.activeId)
  const [renaming, setRenaming] = useState<{ id: string; title: string } | null>(null)
  const items = useMemo(
    () =>
      groupSessions(sessions, Date.now(), t).flatMap((group) =>
        group.sessions.map((session) => ({
          key: session.id,
          label: session.title || t('untitledChat'),
          group: group.label,
        }))
      ),
    [sessions, t]
  )

  const confirmDelete = (id: string) =>
    modal.confirm({
      title: t('deleteSessionModalContentTitle'),
      content: t('deleteSessionWithFilesDescription'),
      okText: t('delete'),
      okButtonProps: { danger: true },
      cancelText: t('cancel'),
      async onOk() {
        if (!(await removeSession(id))) {
          throw new Error(t('sessionDeleteFailed'))
        }
      },
    })

  return (
    <nav className={styles.side}>
      <div className={styles.logo}>
        <span>{t('appName')}</span>
      </div>
      <Button
        className={styles.newChat}
        type="primary"
        shape="round"
        size="large"
        block
        onClick={() => {
          newChat()
          close()
        }}
      >
        + {t('newChat')}
      </Button>
      <Conversations
        className={styles.conversations}
        groupable
        items={items}
        activeKey={activeId ?? ''}
        onActiveChange={(id) => {
          selectSession(id)
          close()
        }}
        menu={(item) => ({
          items: [
            { key: 'rename', label: t('sessionItemMenuRenameOption'), icon: <EditOutlined /> },
            { key: 'delete', label: t('delete'), icon: <DeleteOutlined />, danger: true },
          ],
          onClick: ({ key }) => {
            if (key === 'delete') {
              void confirmDelete(item.key)
            } else {
              setRenaming({ id: item.key, title: String(item.label ?? '') })
            }
          },
        })}
      />
      <div className={styles.sideFooter}>
        <Button
          type="text"
          icon={<SettingOutlined />}
          onClick={() => {
            close()
            openSettings('general')
          }}
        >
          {t('settings')}
        </Button>
      </div>
      <Modal
        open={!!renaming}
        title={t('sessionItemMenuRenameOption')}
        okText={t('confirm')}
        cancelText={t('cancel')}
        okButtonProps={{ disabled: !renaming?.title.trim() }}
        destroyOnHidden
        onCancel={() => setRenaming(null)}
        onOk={() => {
          if (renaming) {
            renameSession(renaming.id, renaming.title.trim())
          }
          setRenaming(null)
        }}
      >
        {renaming && (
          <Input
            autoFocus
            value={renaming.title}
            aria-label={t('sessionItemMenuRenameOption')}
            onChange={(e) => setRenaming({ ...renaming, title: e.target.value })}
            onPressEnter={(e) => {
              if (renaming.title.trim()) {
                renameSession(renaming.id, renaming.title.trim())
                setRenaming(null)
              }
              e.preventDefault()
            }}
          />
        )}
      </Modal>
    </nav>
  )
}
