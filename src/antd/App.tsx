import { Suspense, lazy, useEffect, useState } from 'react'
import { MenuOutlined, PlusOutlined } from '@ant-design/icons'
import type { Locale as AntdLocale } from 'antd/es/locale/index.js'
import antdEnUS from 'antd/es/locale/en_US.js'
import antdZhCN from 'antd/es/locale/zh_CN.js'
import { App as AntApp, Button, ConfigProvider, Drawer, Flex, Spin, Typography, theme } from 'antd'
import { useTranslate } from '../i18n/index.js'
import { useTheme } from '../app/theme.js'
import { useIsMobile, useMobileViewport } from '../app/viewport.js'
import {
  bindChatPersistence,
  initChat,
  newChat,
  retrySaveSessions,
  selectSession,
  useChatStore,
} from '../services/chat/store.js'
import { useSettings, setSiderCollapsed } from '../services/settings.js'
import { onUploadNotice } from '../services/attachments.js'
import { stopReadAloud } from '../services/speech/readAloud.js'
import { closeSearchPanel } from '../components/search/searchPanelState.js'
import { SearchPanel } from '../components/search/SearchPanel.js'
import { SettingsDialog } from '../components/settings/SettingsDialog.js'
import { Toast } from '../components/base/Toast.js'
import { showToast } from '../components/base/toastState.js'
import { Sidebar } from './Sidebar.js'
import { Messages as LazyMessages } from './Messages.js'
import { Composer } from './Composer.js'
import { useStyle } from './styles.js'
import './antd.css'

// 消息列表与输入区首次绘制后按需加载，缩短首屏
const LazyComposer = lazy(async () => ({ default: (await import('./Composer.js')).Composer }))

// antd 的 locale 文件是 CJS，NodeNext 下默认导入拿到的是整个 module 对象
const localeOf = (mod: unknown) => (mod as { default: AntdLocale }).default
const zhLocale = localeOf(antdZhCN)
const enLocale = localeOf(antdEnUS)

const Loading = () => (
  <Flex flex={1} align="center" justify="center">
    <Spin />
  </Flex>
)

/** 新对话页：问候语居中，输入框在其下方；消息出现后由会话页接管 */
const Home = ({ id }: { id: string | null }) => {
  const t = useTranslate()
  const { styles } = useStyle()
  return (
    <div className={styles.center}>
      <div className={styles.home}>
        <div className={styles.greeting}>{t('welcomeMessageChat250808')}</div>
        <Suspense fallback={null}>
          <LazyComposer key={id ?? 'new'} id={id} />
        </Suspense>
      </div>
    </div>
  )
}

export const App = () => {
  const t = useTranslate()
  const { styles } = useStyle()
  const mobile = useIsMobile()
  const frame = useMobileViewport(mobile)
  const appDark = useTheme() === 'dark'
  const locale = useSettings((s) => s.locale)
  const siderCollapsed = useSettings((s) => s.siderCollapsed) && !mobile
  const [drawer, setDrawer] = useState(false)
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
  const error = !ready ? initError : activeId !== null && (sessionLoadErrors[activeId] ?? false)
  const loading = !ready || (activeId !== null && !session)
  const saveError = Object.values(sessionSaveErrors).some(Boolean)
  const title = session ? session.title || t('untitledChat') : t('newChat')

  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])
  useEffect(() => {
    void initChat()
  }, [])
  useEffect(bindChatPersistence, [])
  useEffect(() => onUploadNotice(showToast), [])
  useEffect(() => {
    closeSearchPanel()
    stopReadAloud()
  }, [activeId])
  useEffect(() => {
    if (!mobile) {
      setDrawer(false)
    }
  }, [mobile])

  const toggleSider = () => (mobile ? setDrawer(true) : setSiderCollapsed(!siderCollapsed))
  const zh = locale === 'zh-CN'

  return (
    <ConfigProvider
      locale={zh ? zhLocale : enLocale}
      theme={{
        algorithm: appDark ? theme.darkAlgorithm : theme.defaultAlgorithm,
        token: { colorPrimary: '#4864d9', borderRadius: 10, fontFamily: 'var(--dsw-font-family)' },
      }}
    >
      <AntApp />
      <div className={styles.layout} ref={frame}>
        {!mobile && !siderCollapsed && (
          <aside className={styles.side}>
            <Sidebar close={() => {}} />
          </aside>
        )}
        <Drawer
          placement="left"
          open={mobile && drawer}
          width={288}
          closable={false}
          onClose={() => setDrawer(false)}
          styles={{ body: { padding: 0 } }}
        >
          <Sidebar close={() => setDrawer(false)} />
        </Drawer>
        <main className={styles.main}>
          <header className={styles.header}>
            <Button
              type="text"
              shape="circle"
              icon={<MenuOutlined />}
              aria-label={t(
                siderCollapsed || mobile ? 'expandSiderbarButton' : 'collapseSiderbarButton'
              )}
              onClick={toggleSider}
            />
            <strong>{title}</strong>
            <div style={{ flex: 1 }} />
            {mobile ? (
              <Button
                type="text"
                shape="circle"
                icon={<PlusOutlined />}
                aria-label={t('newChat')}
                onClick={newChat}
              />
            ) : null}
          </header>
          {saveError ? (
            <div className={styles.saveError} role="alert">
              <Flex align="center" gap="small" wrap="wrap">
                <Typography.Text type="danger">{t('sessionSaveFailed')}</Typography.Text>
                <Button size="small" onClick={retrySaveSessions}>
                  {t('retry')}
                </Button>
              </Flex>
            </div>
          ) : null}
          {loading ? (
            <div className={styles.center} role="status" aria-live="polite">
              {error ? (
                <>
                  <Typography.Text type="danger">
                    {t(!ready ? 'sessionListLoadFailed' : 'sessionLoadFailed')}
                  </Typography.Text>
                  <Button
                    onClick={() => (!ready ? void initChat() : activeId && selectSession(activeId))}
                  >
                    {t('retry')}
                  </Button>
                </>
              ) : (
                <Spin />
              )}
            </div>
          ) : session ? (
            <div className={styles.main} key={session.id}>
              <Suspense fallback={<Loading />}>
                <LazyMessages session={session} busy={Object.hasOwn(streaming, session.id)} />
              </Suspense>
              <footer className={styles.footer}>
                <Suspense fallback={null}>
                  <Composer key={session.id} id={session.id} />
                </Suspense>
                <small className={styles.caveat}>{t('contentCaveat')}</small>
              </footer>
            </div>
          ) : (
            <Home id={activeId} />
          )}
        </main>
        <SearchPanel />
      </div>
      <SettingsDialog />
      <Toast />
    </ConfigProvider>
  )
}
