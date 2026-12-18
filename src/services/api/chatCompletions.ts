import type { CreateMessageRequest, MessageStreamEvent, StopReason } from './types.js'

/** Convert internal messages to DeepSeek-compatible Chat Completions. */
export function chatRequest(body: CreateMessageRequest, model: string) {
  const messages: { role: 'system' | 'user' | 'assistant'; content: string }[] = []
  // The latest reminder describes the current request, not a conversation turn.
  const reminder = body.messages.filter((message) => message.role === 'latest_reminder').at(-1)?.content
  const system = [body.system, reminder].filter(Boolean).join('\n')
  if (system) messages.push({ role: 'system', content: system })
  for (const message of body.messages) {
    if (message.role === 'latest_reminder') continue
    const content = typeof message.content === 'string'
      ? message.content
      : message.content.map((block) => block.type === 'text' ? block.text : '').filter(Boolean).join('\n')
    if (content) messages.push({ role: message.role, content })
  }
  // DeepSeek supports thinking as a Chat Completions extension. Legacy server
  // tools, safety_check and title do not have a standard equivalent.
  // Completed reasoning is intentionally not replayed for ordinary text chat.
  return { model: model || body.model, messages, thinking: body.thinking, stream: true }
}

type Chunk = {
  id?: string
  model?: string
  error?: { message?: string }
  choices?: { index?: number; delta?: { content?: string | null; reasoning_content?: string | null }; finish_reason?: string | null }[]
}

/** Normalize Chat Completions SSE into the existing UI event contract. */
export async function* chatEvents(
  events: AsyncIterable<{ data: string }>,
  streamError: (message: string) => Error,
  interrupted: () => Error
): AsyncGenerator<MessageStreamEvent> {
  let started = false
  let index = -1
  let active: 'thinking' | 'text' | undefined
  let stop: StopReason = 'end_turn'
  for await (const { data } of events) {
    if (data === '[DONE]') {
      if (!started) throw interrupted()
      if (active) yield { type: 'content_block_stop', index }
      yield { type: 'message_delta', delta: { stop_reason: stop, stop_sequence: null } }
      yield { type: 'message_stop' }
      return
    }
    let chunk: Chunk
    try {
      chunk = JSON.parse(data) as Chunk
    } catch {
      continue
    }
    if (!chunk || typeof chunk !== 'object') continue
    if (chunk.error) throw streamError(chunk.error.message || 'Chat completion failed')
    const choice = chunk.choices?.find((item) => (item.index ?? 0) === 0)
    if (!choice) continue
    if (!started) {
      started = true
      yield { type: 'message_start', message: { id: chunk.id || crypto.randomUUID(), model: chunk.model || '' } }
    }
    const parts = [
      ['thinking', choice.delta?.reasoning_content],
      ['text', choice.delta?.content],
    ] as const
    for (const [kind, value] of parts) {
      if (typeof value !== 'string' || !value) continue
      if (active !== kind) {
        if (active) yield { type: 'content_block_stop', index }
        active = kind
        index++
        yield { type: 'content_block_start', index, content_block: kind === 'thinking'
          ? { type: 'thinking', thinking: '', signature: '' }
          : { type: 'text', text: '' } }
      }
      yield { type: 'content_block_delta', index, delta: kind === 'thinking'
        ? { type: 'thinking_delta', thinking: value }
        : { type: 'text_delta', text: value } }
    }
    if (choice.finish_reason === 'length') stop = 'max_tokens'
    else if (choice.finish_reason === 'content_filter') stop = 'refusal'
    else if (choice.finish_reason === 'tool_calls') stop = 'tool_use'
  }
  throw interrupted()
}
