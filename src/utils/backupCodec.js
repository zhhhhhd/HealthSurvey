const BACKUP_MAGIC = 'HSBAK1'

const bytesToBase64 = (bytes) => {
  let binary = ''
  const chunkSize = 0x8000

  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize)
    binary += String.fromCharCode(...chunk)
  }

  return btoa(binary)
}

const base64ToBytes = (base64) => {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)

  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }

  return bytes
}

export const encodeBackupPayload = (payload) => {
  const json = JSON.stringify(payload)
  const bytes = new TextEncoder().encode(json)
  return `${BACKUP_MAGIC}\n${bytesToBase64(bytes)}`
}

export const decodeBackupPayload = (content) => {
  if (!content || typeof content !== 'string') {
    throw new Error('备份文件为空')
  }

  const normalized = content.replace(/\r\n/g, '\n').trim()
  const [magic, ...rest] = normalized.split('\n')

  if (magic !== BACKUP_MAGIC) {
    throw new Error('不是有效的 HealthSurvey 冻存备份文件')
  }

  const base64 = rest.join('').trim()
  if (!base64) {
    throw new Error('备份文件缺少数据内容')
  }

  const bytes = base64ToBytes(base64)
  const json = new TextDecoder().decode(bytes)
  return JSON.parse(json)
}

export const getBackupFileName = (surveyTitle = '问卷', timestamp = Date.now()) => {
  const safeTitle = String(surveyTitle || '问卷').replace(/[\\/:*?"<>|]+/g, '_')
  return `${safeTitle}_冻存备份_${timestamp}.hsbak`
}
