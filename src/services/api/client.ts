import { useSettings } from '../settings.js'
import { translate, type TranslationMessage } from '../../i18n/index.js'
import { chatRequest, chatEvents } from './chatCompletions.js'
import { readServerSentEvents } from './sse.js'
import type {
  ApiErrorBody,
  CreateMessageRequest,
  FileObject,
  FilePurpose,
  MessageStreamEvent,
} from './types.js'

/** 构建期 API 地址，默认 https://api.deepseek.com；本地开发支持开发服务器代理 */
export const getApiBaseUrl = (baseUrl = useSettings.getState().baseUrl) => {
  const origin = baseUrl || __API_ORIGIN__
  return origin.endsWith('/v1') ? origin : `${origin}/v1`
}

export type ApiErrorKind =
  /** 非 2xx 响应 */
  | 'http'
  /** 流中返回的错误帧（如等待生成超时），随后连接关闭 */
  | 'stream'
  /** 请求没有到达服务端（断网、跨域被拦截等） */
  | 'network'
  /** 流在 message_stop 之前结束 */
  | 'interrupted'
  /** 响应不符合协议（如非 SSE 响应） */
  | 'protocol'

export class ApiError extends Error {
  readonly localMessage?: TranslationMessage

  constructor(
    readonly kind: ApiErrorKind,
    message: string | TranslationMessage,
    readonly status?: number
  ) {
    super(typeof message === 'string' ? message : translate(message.key, message.params))
    this.name = 'ApiError'
    this.localMessage = typeof message === 'string' ? undefined : message
  }
}

const isErrorBody = (value: unknown): value is ApiErrorBody =>
  typeof value === 'object' &&
  value !== null &&
  'error' in value &&
  typeof (value as ApiErrorBody).error?.message === 'string'

const readErrorResponse = async (
  response: Response,
  kind: 'http' | 'protocol' = 'http',
  fallback = response.statusText
): Promise<ApiError> => {
  const text = await response.text().catch(() => '')
  let message = text || fallback
  try {
    const body: unknown = JSON.parse(text)
    if (isErrorBody(body)) {
      message = body.error.message
    }
  } catch {
    // 非 JSON 响应体直接展示原文
  }
  return new ApiError(kind, message, response.status)
}

export const request = async (url: string, init: RequestInit): Promise<Response> => {
  let response: Response
  try {
    response = await fetch(url, init)
  } catch (error) {
    if (init.signal?.aborted) {
      throw error
    }
    throw new ApiError('network', error instanceof Error ? error.message : String(error))
  }
  if (!response.ok) {
    throw await readErrorResponse(response)
  }
  return response
}

/** 用 GET /models 校验 API Key（不产生费用） */
export const verifyApiKey = async (
  apiKey: string,
  baseUrl: string,
  signal?: AbortSignal
): Promise<void> => {
  await request(`${getApiBaseUrl(baseUrl)}/models`, {
    method: 'GET',
    headers: { Authorization: `Bearer ${apiKey}` },
    signal,
  })
}

/** Standard text chat does not support the legacy file upload contract. */
export const uploadFile = async (
  _apiKey: string,
  _file: File,
  _purpose: FilePurpose | null,
  _signal?: AbortSignal
): Promise<FileObject> => {
  throw new ApiError('protocol', 'Attachments are not supported by text chat')
}

export const deleteFile = async (_apiKey: string, _fileId: string): Promise<void> => {
  throw new ApiError('protocol', 'Attachments are not supported by text chat')
}

const hasFile = (body: CreateMessageRequest) =>
  body.messages.some(
    (message) =>
      typeof message.content !== 'string' &&
      message.content.some((block) => block.type === 'image' || block.type === 'document')
  )

/** POST /v1/chat/completions; normalize SSE for the existing UI. */
export async function* streamMessage(
  apiKey: string,
  body: CreateMessageRequest,
  signal: AbortSignal
): AsyncGenerator<MessageStreamEvent> {
  if (hasFile(body)) throw new ApiError('protocol', 'Attachments are not supported by text chat')
  const response = await request(`${getApiBaseUrl()}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
    },
    body: JSON.stringify(chatRequest(body, __CHAT_MODEL__)),
    signal,
  })
  const contentType = response.headers.get('Content-Type') ?? ''
  if (!response.body || !contentType.includes('text/event-stream')) {
    throw await readErrorResponse(response, 'protocol', '')
  }
  yield* chatEvents(
    readServerSentEvents(response.body, signal),
    (message) => new ApiError('stream', message),
    () => new ApiError('interrupted', '')
  )
}
