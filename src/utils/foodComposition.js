import Papa from 'papaparse'
import * as XLSX from 'xlsx'

const NAME_FIELD = '食物名称'
const CATEGORY_FIELD = '分类'
const EXCLUDED_EXPORT_FIELDS = [NAME_FIELD, CATEGORY_FIELD]

const normalizeText = (value) => String(value || '')
  .toLowerCase()
  .replace(/[\s()（）[\]【】,，、/·._-]+/g, '')

const toNumberIfPossible = (value) => {
  if (value === null || value === undefined || value === '') return ''
  if (typeof value === 'number') return Number.isFinite(value) ? value : ''

  const str = String(value).trim()
  if (!str) return ''

  const num = Number(str)
  return Number.isFinite(num) ? num : str
}

const roundValue = (value) => {
  if (!Number.isFinite(value)) return ''
  return Number(value.toFixed(4))
}

const decodeCsvText = (bytes) => {
  const utf8 = new TextDecoder('utf-8').decode(bytes)
  if (!utf8.includes('\uFFFD')) return utf8

  try {
    return new TextDecoder('gbk').decode(bytes)
  } catch (error) {
    return utf8
  }
}

const buildFoodItem = (row, index, nutrientFields) => {
  const name = String(row[NAME_FIELD] || '').trim()
  if (!name) return null

  const category = String(row[CATEGORY_FIELD] || '').trim()
  const nutrientsPer100 = {}

  nutrientFields.forEach(field => {
    nutrientsPer100[field] = toNumberIfPossible(row[field])
  })

  return {
    id: `food_${index + 1}`,
    name,
    category,
    nutrientsPer100,
    searchName: normalizeText(name),
    searchText: normalizeText(`${name} ${category}`)
  }
}

const normalizeRows = (rows, fileName) => {
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error('食物成分表没有可用数据')
  }

  const headers = Object.keys(rows[0] || {})
  if (!headers.includes(NAME_FIELD)) {
    throw new Error(`食物成分表缺少必需列：${NAME_FIELD}`)
  }

  const nutrientFields = headers.filter(field => !EXCLUDED_EXPORT_FIELDS.includes(field))
  const items = rows
    .map((row, index) => buildFoodItem(row, index, nutrientFields))
    .filter(Boolean)

  if (items.length === 0) {
    throw new Error('食物成分表中没有有效的食物名称数据')
  }

  return {
    fileName,
    importedAt: new Date().toISOString(),
    headers,
    nutrientFields,
    items
  }
}

const parseCsvRows = (bytes) => {
  const text = decodeCsvText(bytes)
  const parsed = Papa.parse(text, { header: true, skipEmptyLines: true })
  return parsed.data
}

const parseXlsxRows = (bytes) => {
  const workbook = XLSX.read(bytes, { type: 'array' })
  const sheetName = workbook.SheetNames[0]
  const sheet = workbook.Sheets[sheetName]
  return XLSX.utils.sheet_to_json(sheet, { defval: '' })
}

export const parseFoodCompositionFile = ({ fileName, base64 }) => {
  if (!fileName || !base64) {
    throw new Error('缺少食物成分表文件内容')
  }

  const bytes = Uint8Array.from(atob(base64), char => char.charCodeAt(0))
  const lowerName = fileName.toLowerCase()

  const rows = lowerName.endsWith('.csv')
    ? parseCsvRows(bytes)
    : parseXlsxRows(bytes)

  return normalizeRows(rows, fileName)
}

const getSearchScore = (item, query) => {
  if (!query) return 999

  if (item.searchName === query) return 0
  if (item.searchName.startsWith(query)) return 1
  if (item.searchName.includes(query)) return 2
  if (item.searchText.includes(query)) return 3

  let matchedChars = 0
  for (const char of query) {
    if (item.searchText.includes(char)) matchedChars++
  }

  return matchedChars > 0 ? 100 - matchedChars : Infinity
}

export const searchFoodCompositionItems = (items, query, limit = 12) => {
  if (!Array.isArray(items) || items.length === 0) return []

  const normalizedQuery = normalizeText(query)
  const ranked = items
    .map(item => ({
      ...item,
      score: normalizedQuery ? getSearchScore(item, normalizedQuery) : 999
    }))
    .filter(item => !normalizedQuery || Number.isFinite(item.score))
    .sort((a, b) => {
      if (a.score !== b.score) return a.score - b.score
      return a.name.length - b.name.length
    })

  return ranked.slice(0, limit)
}

export const calculateNutritionTotals = (nutrientsPer100, amount) => {
  const numericAmount = Number(amount)
  const totals = {}

  Object.entries(nutrientsPer100 || {}).forEach(([field, value]) => {
    if (typeof value === 'number' && Number.isFinite(value) && Number.isFinite(numericAmount)) {
      totals[field] = roundValue(value * numericAmount / 100)
    } else {
      totals[field] = ''
    }
  })

  return totals
}

export const buildNutritionMatch = (item, amount, query) => ({
  status: 'matched',
  query: query || '',
  itemId: item.id,
  foodName: item.name,
  category: item.category,
  matchedAt: new Date().toISOString(),
  nutrientsPer100: JSON.parse(JSON.stringify(item.nutrientsPer100 || {})),
  nutrientsTotal: calculateNutritionTotals(item.nutrientsPer100, amount)
})

export const refreshNutritionMatchTotals = (match, amount) => {
  if (!match || match.status !== 'matched') return match

  return {
    ...match,
    nutrientsTotal: calculateNutritionTotals(match.nutrientsPer100, amount)
  }
}
