import { Conversations, XProvider } from '@ant-design/x'
import { Alert, Button, Drawer, Modal, Spin, theme } from 'antd'
import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { setupTheme, useTheme } from '../app/theme.js'
import { useIsMobile, useMobileViewport } from '../app/viewport.js'
import { Toast } from '../components/base/Toast.js'
import { showToast } from '../components/base/toastState.js'
import { MessageList } from '../components/messages/MessageList.js'
import { SearchPanel } from '../components/search/SearchPanel.js'
import { closeSearchPanel } from '../components/search/searchPanelState.js'
import { SettingsDialog } from '../components/settings/SettingsDialog.js'
import { openSettings } from '../components/settings/settingsDialogState.js'
import { useTranslate } from '../i18n/index.js'
import { onUploadNotice } from '../services/attachments.js'
import { groupSessions } from '../services/chat/sessionGroups.js'
import {
  bindChatPersistence,
  initChat,
  newChat,
  removeSession,
  retrySaveSessions,
  selectSession,
  useChatStore,
} from '../services/chat/store.js'
import { ensureKatex } from '../services/markdown/katex.js'
import { useSettings } from '../services/settings.js'
import { stopReadAloud } from '../services/speech/readAloud.js'
import { Composer } from './Composer.js'
import '../app/theme.css'
import '../app/global.css'
import './styles.css'

function App() {
  const t = useTranslate()
  const locale = useSettings((state) => state.locale)
  const dark = useTheme() === 'dark'
  const mobile = useIsMobile()
  const frame = useMobileViewport(mobile)
  const [drawer, setDrawer] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const state = useChatStore()
  const id = state.activeId
  const session = id ? state.sessionCache[id] : undefined
  const loading = !state.ready || (!!id && !session)
  const failed = state.initError || (!!id && state.sessionLoadErrors[id])
  const streaming = !!id && Object.hasOwn(state.streaming, id)
  useEffect(() => {
    void initChat()
  }, [])
  useEffect(bindChatPersistence, [])
  useEffect(() => onUploadNotice(showToast), [])
  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])
  useEffect(() => {
    closeSearchPanel()
    stopReadAloud()
  }, [id])

  const navigation = (
    <nav className="ax-nav">
      <strong className="ax-brand">
        <span aria-hidden="true">✦</span> DeepSeek
      </strong>
      <Conversations
        className="ax-conversations"
        creation={{
          onClick: () => {
            newChat()
            setDrawer(false)
          },
        }}
        styles={{ item: { padding: '0 8px' } }}
        activeKey={id ?? ''}
        groupable
        items={groupSessions(state.sessions, Date.now(), t).flatMap((group) =>
          group.sessions.map((item) => ({
            key: item.id,
            label: item.title || t('untitledChat'),
            group: group.label,
          }))
        )}
        onActiveChange={(key) => {
          selectSession(key)
          setDrawer(false)
        }}
        menu={(item) => ({
          items: [
            {
              key: 'delete',
              label: t('delete'),
              danger: true,
              onClick: () => setDeleteId(item.key),
            },
          ],
        })}
      />
      <footer className="ax-side-footer">
        <Button
          type="text"
          onClick={() => {
            setDrawer(false)
            openSettings('general')
          }}
        >
          {t('settings')}
        </Button>
      </footer>
    </nav>
  )
  const composer = (
    <Composer key={id} id={id} streaming={streaming} disabled={state.importingHistory} />
  )
  return (
    <XProvider
      locale={{ locale, Conversations: { create: t('newChat') } }}
      theme={{
        algorithm: dark ? theme.darkAlgorithm : theme.defaultAlgorithm,
        token: { colorPrimary: '#4865d9', borderRadius: 12 },
      }}
    >
      <div className="ax-frame" ref={frame}>
        {mobile ? (
          <Drawer
            title={t('appName')}
            placement="left"
            size={280}
            open={drawer}
            onClose={() => setDrawer(false)}
          >
            {navigation}
          </Drawer>
        ) : (
          navigation
        )}
        <main className="ax-main">
          <header>
            {mobile && (
              <Button aria-label={t('expandSiderbarButton')} onClick={() => setDrawer(true)}>
                ☰
              </Button>
            )}
            <strong>{session?.title || t('untitledChat')}</strong>
          </header>
          {Object.values(state.sessionSaveErrors).some(Boolean) && (
            <Alert
              type="warning"
              title={t('sessionSaveFailed')}
              action={<Button onClick={retrySaveSessions}>{t('retry')}</Button>}
            />
          )}
          {loading ? (
            <div className="ax-center">
              {failed ? (
                <Alert
                  type="error"
                  title={t(state.initError ? 'sessionListLoadFailed' : 'sessionLoadFailed')}
                  action={
                    <Button onClick={() => (id ? selectSession(id) : void initChat())}>
                      {t('retry')}
                    </Button>
                  }
                />
              ) : (
                <Spin />
              )}
            </div>
          ) : session ? (
            <>
              <div className="ax-chat-list" data-streaming={streaming}>
                <MessageList session={session} streaming={streaming} footer={null} />
              </div>
              {composer}
            </>
          ) : (
            <section className="ax-start-page">
              <h1>{t('welcomeMessageChat250808')}</h1>
              {composer}
            </section>
          )}
        </main>
        <SearchPanel />
      </div>
      <Modal
        open={deleteId !== null}
        title={t('deleteSessionModalContentTitle')}
        okText={t('delete')}
        cancelText={t('cancel')}
        okButtonProps={{ danger: true }}
        onCancel={() => setDeleteId(null)}
        onOk={async () => {
          if (deleteId && !(await removeSession(deleteId))) {
            showToast(t('sessionDeleteFailed'))
          }
          setDeleteId(null)
        }}
      >
        {t('deleteSessionWithFilesDescription')}
      </Modal>
      <SettingsDialog />
      <Toast />
    </XProvider>
  )
}

setupTheme()
ensureKatex()
createRoot(document.getElementById('root') as HTMLElement).render(<App />)
