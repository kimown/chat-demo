import { Bubble } from '@ant-design/x'
import { getVisibleMessages, buildMessageVersions } from '../services/chat/branches.js'
import { selectMessageVersion } from '../services/chat/store.js'
import type { Session } from '../services/chat/types.js'
import { AssistantMessage } from '../components/messages/AssistantMessage.js'
import { UserMessage } from '../components/messages/UserMessage.js'
import { closeSearchPanel } from '../components/search/searchPanelState.js'

export function Messages({ session, busy }: { session: Session; busy: boolean }) {
  const messages = getVisibleMessages(session)
  const versions = buildMessageVersions(session, new Map())
  const last = messages.at(-1)
  const retryId =
    !busy &&
    last?.role === 'assistant' &&
    last.status === 'error' &&
    last.error?.kind === 'upload' &&
    last.error.retryable
      ? last.id
      : null
  const select = (id: string) => {
    if (!busy) {
      closeSearchPanel()
      selectMessageVersion(session.id, id)
    }
  }
  return (
    <Bubble.List
      className="ax-messages"
      items={messages.map((message, i) => {
        const props = {
          sessionId: session.id,
          busy,
          versions: versions.get(message.id) ?? { ids: [], index: -1 },
          onSelectVersion: select,
        }
        return {
          key: message.id,
          variant: 'borderless',
          styles: { content: { width: '100%', padding: 0 } },
          content:
            message.role === 'user' ? (
              <UserMessage
                {...props}
                message={message}
                retryUploadId={retryId}
                isFirst={i === 0}
                isLast={i >= messages.length - 2}
              />
            ) : (
              <AssistantMessage
                {...props}
                message={message}
                isLast={message === last}
                streaming={busy && message === last}
              />
            ),
        }
      })}
    />
  )
}
