import { memo, useEffect, useMemo } from 'react'
import { CopyOutlined, ReloadOutlined } from '@ant-design/icons'
import { Bubble } from '@ant-design/x'
import { App, Button, Tooltip } from 'antd'
import { buildMessageVersions, getVisibleMessages } from '../services/chat/branches.js'
import { regenerateReply, selectMessageVersion } from '../services/chat/store.js'
import type {
  AssistantMessage as AssistantMessageType,
  Message,
  Session,
  UserMessage as UserMessageType,
} from '../services/chat/types.js'
import { useTranslate } from '../i18n/index.js'
import { copyText } from '../utils/clipboard.js'
import { ScrollToBottomContext } from '../components/messages/scrollContext.js'
import { AssistantMessage } from '../components/messages/AssistantMessage.js'
import { UserMessage } from '../components/messages/UserMessage.js'
import { closeSearchPanel } from '../components/search/searchPanelState.js'
import { useStyle } from './styles.js'

const EMPTY_VERSIONS = { ids: [], index: -1 }

/** 浏览器在没有安全上下文（局域网 HTTP）时不会触发点击自动滚动，这里按当前 DOM 位置补一次 */
const scrollToBottom = () => {
  const list = document.querySelector('.ant-bubble-list') as HTMLElement | null
  requestAnimationFrame(() => {
    if (list) {
      list.scrollTop = list.scrollHeight
    }
  })
}

/** 回答已完整渲染（含异步加载的代码高亮、公式）后滚到底部 */
const useRevealLastAnswer = (enabled: boolean, streaming: boolean, id: string | undefined) => {
  useEffect(() => {
    if (!enabled || streaming || !id) {
      return
    }
    const observer = new MutationObserver(() => scrollToBottom())
    observer.observe(document.body, { childList: true, subtree: true })
    const timer = setTimeout(() => {
      observer.disconnect()
      scrollToBottom()
    }, 400)
    return () => {
      observer.disconnect()
      clearTimeout(timer)
    }
  }, [enabled, streaming, id])
}

/** 回答还在生成：输入区显示「加载中 / 停止」而不是「发送」 */
export const isStreaming = (message: Message | undefined) =>
  message?.role === 'assistant' && (message.status === 'pending' || message.status === 'streaming')

/** 回答下方常驻的一行操作：重新生成、复制正文 */
const AssistantToolbar = memo(function AssistantToolbar({
  sessionId,
  message,
}: {
  sessionId: string
  message: AssistantMessageType
}) {
  const t = useTranslate()
  const { styles } = useStyle()
  const { message: messageApi } = App.useApp()
  const text = message.blocks
    .map((block) => (block.type === 'text' ? block.text : ''))
    .filter(Boolean)
    .join('\n\n')
  return (
    <div className={styles.messageActions}>
      <Tooltip title={t('retry')}>
        <Button
          type="text"
          size="small"
          icon={<ReloadOutlined />}
          aria-label={t('retry')}
          onClick={() => regenerateReply(sessionId, message.id)}
        />
      </Tooltip>
      <Tooltip title={t('copy')}>
        <Button
          type="text"
          size="small"
          icon={<CopyOutlined />}
          aria-label={t('copy')}
          disabled={!text}
          onClick={async () => {
            if (await copyText(text)) {
              messageApi.success(t('copied'))
            } else {
              messageApi.error(t('copyFailed'))
            }
          }}
        />
      </Tooltip>
    </div>
  )
})

type RowContext = {
  session: Session
  busy: boolean
  last: Message | undefined
  retryUploadId: string | null
  versions: ReadonlyMap<string, { ids: string[]; index: number }>
  total: number
}

/** 用户消息：右对齐气泡，复用原生消息组件（编辑、附件、分支版本、复制） */
const UserRow = memo(function UserRow({
  ctx,
  message,
  index,
}: {
  ctx: RowContext
  message: UserMessageType
  index: number
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
      <UserMessage
        sessionId={ctx.session.id}
        message={message}
        retryUploadId={ctx.retryUploadId}
        isFirst={index === 0}
        isLast={index >= ctx.total - 2}
        busy={ctx.busy}
        versions={ctx.versions.get(message.id) ?? EMPTY_VERSIONS}
        onSelectVersion={() => {}}
      />
    </div>
  )
})

/** 助手回答：整宽展示 Markdown、思考过程、工具步骤、分支切换 */
const AssistantRow = memo(function AssistantRow({
  ctx,
  message,
}: {
  ctx: RowContext
  message: AssistantMessageType
}) {
  const { styles } = useStyle()
  const streaming = ctx.busy && message === ctx.last
  return (
    <div className={styles.assistantContent}>
      <AssistantMessage
        sessionId={ctx.session.id}
        message={message}
        isLast={message === ctx.last}
        streaming={streaming}
        busy={ctx.busy}
        versions={ctx.versions.get(message.id) ?? EMPTY_VERSIONS}
        onSelectVersion={(id) => {
          if (!ctx.busy) {
            closeSearchPanel()
            selectMessageVersion(ctx.session.id, id)
          }
        }}
      />
      {isStreaming(message) ? null : (
        <AssistantToolbar sessionId={ctx.session.id} message={message} />
      )}
    </div>
  )
})

/** 消息列表：Bubble.List 只负责布局方向与自动吸底，内容由各自的消息行渲染 */
export const Messages = memo(function Messages({
  session,
  busy,
}: {
  session: Session
  busy: boolean
}) {
  const { styles } = useStyle()
  const messages = getVisibleMessages(session)
  const last = messages.at(-1)
  const versions = useMemo(() => buildMessageVersions(session, new Map()), [session])
  const retryUploadId =
    !busy &&
    last?.role === 'assistant' &&
    last.status === 'error' &&
    last.error?.kind === 'upload' &&
    last.error.retryable
      ? last.id
      : null
  const ctx: RowContext = { session, busy, last, retryUploadId, versions, total: messages.length }
  const lastAssistant = [...messages].reverse().find((message) => message.role === 'assistant')
  useRevealLastAnswer(!!lastAssistant, busy, lastAssistant?.id)
  const roles = {
    user: { placement: 'end' as const, variant: 'borderless' as const },
    assistant: { placement: 'start' as const, variant: 'borderless' as const },
  }
  const row = (content: unknown) => {
    const { message, index } = content as { message: Message; index: number }
    return message.role === 'user' ? (
      <UserRow ctx={ctx} message={message} index={index} />
    ) : (
      <AssistantRow ctx={ctx} message={message} />
    )
  }
  // messageRender 只在运行时由 Bubble 使用，BubbleList 的类型未声明，这里统一在行组件里区分角色
  const items = messages.map((message, index) => ({
    key: message.id,
    role: message.role,
    content: { message, index },
    messageRender: row,
  }))
  return (
    <ScrollToBottomContext.Provider value={() => {}}>
      <Bubble.List className={styles.messages} autoScroll roles={roles} items={items} />
    </ScrollToBottomContext.Provider>
  )
})
