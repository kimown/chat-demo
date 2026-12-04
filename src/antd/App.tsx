import { useEffect, useState } from 'react'
import { Alert, Button, ConfigProvider, Drawer, Layout, Spin, theme } from 'antd'
import { Welcome } from '@ant-design/x'
import { useTranslate } from '../i18n/index.js'
import { useTheme } from '../app/theme.js'
import { useIsMobile, useMobileViewport } from '../app/viewport.js'
import {
  bindChatPersistence,
  initChat,
  retrySaveSessions,
  selectSession,
  useChatStore,
} from '../services/chat/store.js'
import { useSettings } from '../services/settings.js'
import { onUploadNotice } from '../services/attachments.js'
import { stopReadAloud } from '../services/speech/readAloud.js'
import { closeSearchPanel } from '../components/search/searchPanelState.js'
import { Messages } from './Messages.js'
import { SearchPanel } from '../components/search/SearchPanel.js'
import { SettingsDialog } from '../components/settings/SettingsDialog.js'
import { Toast } from '../components/base/Toast.js'
import { showToast } from '../components/base/toastState.js'
import { Sidebar } from './Sidebar.js'
import { Composer } from './Composer.js'

export function App() {
  const t = useTranslate()
  const mobile = useIsMobile()
  const frame = useMobileViewport(mobile)
  const dark = useTheme() === 'dark'
  const locale = useSettings((s) => s.locale)
  const [drawer, setDrawer] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const {
    activeId,
    ready,
    initError,
    sessionCache,
    sessionLoadErrors,
    sessionSaveErrors,
    streaming,
  } = useChatStore()
  const session =
    activeId !== null && Object.hasOwn(sessionCache, activeId) ? sessionCache[activeId] : undefined
  const error = !ready ? initError : activeId !== null && sessionLoadErrors[activeId]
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
  }, [activeId])
  const composer = (
    <Composer key={activeId === null ? 'new' : 'session-' + activeId} id={activeId} />
  )
  return (
    <ConfigProvider
      theme={{
        algorithm: dark ? theme.darkAlgorithm : theme.defaultAlgorithm,
        token: { colorPrimary: '#4864d9', borderRadius: 12 },
      }}
    >
      <div className="ax-frame" ref={frame}>
        {!mobile && !collapsed && (
          <aside className="ax-side">
            <Sidebar close={() => {}} />
          </aside>
        )}
        <Drawer
          placement="left"
          open={mobile && drawer}
          width={280}
          onClose={() => setDrawer(false)}
          styles={{ body: { padding: 0 } }}
        >
          <Sidebar close={() => setDrawer(false)} />
        </Drawer>
        <Layout.Content className="ax-main">
          <header className="ax-header">
            <Button
              type="text"
              aria-label={t(
                !mobile && !collapsed ? 'collapseSiderbarButton' : 'expandSiderbarButton'
              )}
              onClick={() => (mobile ? setDrawer(true) : setCollapsed(!collapsed))}
            >
              ☰
            </Button>
            <strong>{session ? session.title || t('untitledChat') : t('newChat')}</strong>
          </header>
          {Object.values(sessionSaveErrors).some(Boolean) && (
            <Alert
              type="error"
              message={t('sessionSaveFailed')}
              action={<Button onClick={retrySaveSessions}>{t('retry')}</Button>}
            />
          )}
          {!ready || (activeId !== null && !session) ? (
            <div className="ax-center">
              {error ? (
                <Alert
                  type="error"
                  message={t(!ready ? 'sessionListLoadFailed' : 'sessionLoadFailed')}
                  action={
                    <Button
                      onClick={() =>
                        !ready ? void initChat() : activeId && selectSession(activeId)
                      }
                    >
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
              <Messages
                key={session.id}
                session={session}
                busy={Object.hasOwn(streaming, session.id)}
              />
              <footer>
                {composer}
                <small>{t('contentCaveat')}</small>
              </footer>
            </>
          ) : (
            <section className="ax-center">
              <div className="ax-home">
                <Welcome variant="borderless" title={t('welcomeMessageChat250808')} />
                {composer}
              </div>
            </section>
          )}
        </Layout.Content>
        <SearchPanel />
      </div>
      <SettingsDialog />
      <Toast />
    </ConfigProvider>
  )
}
