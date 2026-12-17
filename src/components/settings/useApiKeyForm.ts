import { useState } from 'react'
import { ApiError, verifyApiKey } from '../../services/api/client.js'
import { classifyApiError } from '../../services/api/errors.js'
import { setApiCredentials, useSettings } from '../../services/settings.js'
import { useTranslate } from '../../i18n/index.js'

/** 输入 API Key 后先用 GET /models 校验，通过才保存 */
export const useApiKeyForm = (onSaved?: () => void) => {
  const t = useTranslate()
  const savedUrl = useSettings((state) => state.baseUrl || __API_ORIGIN__)
  const [baseUrl, setBaseUrl] = useState(savedUrl)
  const url = baseUrl.trim().replace(/\/+$/, '')
  const validUrl =
    !baseUrl.trim() ||
    (() => {
      try {
        const parsed = new URL(url)
        return (
          /^https?:\/\//i.test(url) && !parsed.username && !parsed.password && !/[?#]/.test(url)
        )
      } catch {
        return false
      }
    })()
  const [value, setValue] = useState('')
  const [verifying, setVerifying] = useState(false)
  const [failure, setFailure] = useState<{ cause: unknown } | null>(null)
  const cause = failure?.cause
  const error =
    failure === null
      ? null
      : classifyApiError(cause) === 'unauthorized'
        ? t('apiKeyInvalid')
        : classifyApiError(cause) === 'network'
          ? t('commonNetworkErrorToast')
          : t('apiKeyVerificationFailed', {
              message:
                cause instanceof ApiError && cause.localMessage
                  ? t(cause.localMessage.key, cause.localMessage.params)
                  : cause instanceof Error
                    ? cause.message
                    : String(cause),
            })

  const submit = async () => {
    const apiKey = value.trim()
    if (!validUrl || !apiKey || verifying) {
      return
    }
    setVerifying(true)
    setFailure(null)
    try {
      await verifyApiKey(apiKey, url)
      setApiCredentials(apiKey, url)
      setBaseUrl(url || __API_ORIGIN__)
      setValue('')
      onSaved?.()
    } catch (e) {
      setFailure({ cause: e })
    } finally {
      setVerifying(false)
    }
  }

  return {
    baseUrl,
    setBaseUrl,
    validUrl,
    urlChanged: baseUrl !== savedUrl,
    value,
    setValue,
    verifying,
    error,
    submit,
  }
}
