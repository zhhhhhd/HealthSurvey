import { defineStore } from 'pinia'
import { ref } from 'vue'
import Papa from 'papaparse'
import { encodeBackupPayload, getBackupFileName } from '../utils/backupCodec'
import { parseFoodCompositionFile, searchFoodCompositionItems } from '../utils/foodComposition'
import { APP_VERSION } from '../constants/appMeta'

const DIETARY_TYPES = ['dietary-recall', 'dietary-recall-nutrition']

export const useDataStore = defineStore('data', () => {
  const idMap = ref(new Map())
  const rawIdListContent = ref('')
  const isIdListLoaded = ref(false)
  const currentFileName = ref('')
  const searchOptions = ref([])
  const sessionRecords = ref([])

  const foodCompositionItems = ref([])
  const foodCompositionMeta = ref({
    fileName: '',
    headers: [],
    nutrientFields: [],
    importedAt: ''
  })
  const isFoodCompositionLoaded = ref(false)

  const loadCsvData = (rawCsvContent, fileName) => {
    const parsed = Papa.parse(rawCsvContent, { header: true, skipEmptyLines: true })
    const headers = parsed.meta.fields || []
    const tempMap = new Map()
    const tempOptions = []

    const keyField = headers.includes('ID') ? 'ID' : (headers.includes('Name') ? 'Name' : headers[0])

    parsed.data.forEach(row => {
      const id = String(row[keyField] || '').trim()
      const name = String(row.Name || '').trim()

      if (!id) return

      const obj = {}
      headers.forEach(header => {
        if (row[header] !== undefined) {
          obj[header] = String(row[header]).trim()
        }
      })

      tempMap.set(id, obj)
      tempOptions.push({
        value: id,
        label: name ? `${id} - ${name}` : id,
        original: obj
      })
    })

    rawIdListContent.value = rawCsvContent
    idMap.value = tempMap
    searchOptions.value = tempOptions
    currentFileName.value = fileName
    isIdListLoaded.value = true
  }

  const getIdListSnapshot = () => {
    if (!isIdListLoaded.value || !rawIdListContent.value) return null
    return {
      fileName: currentFileName.value,
      rawCsvContent: rawIdListContent.value
    }
  }

  const restoreIdListSnapshot = (snapshot) => {
    if (snapshot?.rawCsvContent) {
      loadCsvData(snapshot.rawCsvContent, snapshot.fileName || '名单恢复.csv')
      return
    }

    rawIdListContent.value = ''
    idMap.value = new Map()
    searchOptions.value = []
    currentFileName.value = ''
    isIdListLoaded.value = false
  }

  const checkId = (id) => {
    if (!isIdListLoaded.value) return { exists: false }
    const info = idMap.value.get(id)
    return info ? { exists: true, data: info } : { exists: false }
  }

  const searchIds = (query) => {
    if (!query) return []
    return searchOptions.value
      .filter(opt => opt.value.includes(query) || (opt.original.Name && opt.original.Name.includes(query)))
      .slice(0, 10)
  }

  const addRecord = (record) => {
    const newRecord = { ...record, _entryTime: new Date().toLocaleTimeString() }
    sessionRecords.value.push(newRecord)
  }

  const updateRecord = (index, newData) => {
    if (index < 0 || index >= sessionRecords.value.length) return

    const oldRecord = sessionRecords.value[index]
    sessionRecords.value[index] = {
      ...newData,
      _entryTime: oldRecord._entryTime,
      _updateTime: new Date().toLocaleTimeString()
    }
  }

  const loadFoodCompositionData = (fileData) => {
    const parsed = parseFoodCompositionFile(fileData)

    foodCompositionItems.value = parsed.items
    foodCompositionMeta.value = {
      fileName: parsed.fileName,
      headers: parsed.headers,
      nutrientFields: parsed.nutrientFields,
      importedAt: parsed.importedAt
    }
    isFoodCompositionLoaded.value = true

    return {
      success: true,
      count: parsed.items.length,
      fileName: parsed.fileName
    }
  }

  const clearFoodComposition = () => {
    foodCompositionItems.value = []
    foodCompositionMeta.value = {
      fileName: '',
      headers: [],
      nutrientFields: [],
      importedAt: ''
    }
    isFoodCompositionLoaded.value = false
  }

  const searchFoodComposition = (query, limit) => searchFoodCompositionItems(foodCompositionItems.value, query, limit)

  const getFoodCompositionById = (id) => foodCompositionItems.value.find(item => item.id === id) || null

  const getFoodCompositionSnapshot = () => {
    if (!isFoodCompositionLoaded.value) return null

    return {
      ...JSON.parse(JSON.stringify(foodCompositionMeta.value)),
      items: JSON.parse(JSON.stringify(foodCompositionItems.value))
    }
  }

  const setFoodCompositionSnapshot = (snapshot) => {
    if (!snapshot?.items?.length) {
      clearFoodComposition()
      return
    }

    foodCompositionItems.value = JSON.parse(JSON.stringify(snapshot.items))
    foodCompositionMeta.value = {
      fileName: snapshot.fileName || '',
      headers: snapshot.headers || [],
      nutrientFields: snapshot.nutrientFields || [],
      importedAt: snapshot.importedAt || ''
    }
    isFoodCompositionLoaded.value = true
  }

  const exportMainData = (surveyElements) => {
    if (sessionRecords.value.length === 0) return { success: false, msg: '无数据可导出' }

    try {
      const csvContent = generateMainCSV(surveyElements)
      downloadCSV(csvContent, `主数据_Wide_${Date.now()}.csv`)
      return { success: true }
    } catch (error) {
      return { success: false, msg: error.message }
    }
  }

  const exportDietaryData = (surveyElements) => {
    if (sessionRecords.value.length === 0) return { success: false, msg: '无数据可导出' }

    try {
      const csvContent = generateDietaryCSV(surveyElements)
      if (!csvContent) return { success: false, msg: '未找到有效的膳食记录' }

      downloadCSV(csvContent, `膳食回顾_Long_${Date.now()}.csv`)
      return { success: true }
    } catch (error) {
      return { success: false, msg: error.message }
    }
  }

  const downloadCodebook = (surveyElements) => {
    try {
      const content = generateCodebook(surveyElements)
      downloadCSV(content, `变量说明书_Codebook_${Date.now()}.csv`)
    } catch (error) {
      console.error(error)
    }
  }

  const exportBackupPackage = ({ surveyJson, currentDraft, recorder }) => {
    if (!surveyJson) return { success: false, msg: '缺少问卷结构，无法生成冻存备份' }

    try {
      const payload = createBackupPayload({ surveyJson, currentDraft, recorder })
      const content = encodeBackupPayload(payload)
      downloadTextFile(content, getBackupFileName(payload.meta.surveyTitle))
      return { success: true }
    } catch (error) {
      return { success: false, msg: error.message }
    }
  }

  const createBackupPayload = ({ surveyJson, currentDraft, recorder }) => ({
    meta: {
      app: 'HealthSurvey',
      appVersion: APP_VERSION,
      type: 'hs_backup',
      version: '1.1',
      exportedAt: new Date().toISOString(),
      surveyTitle: surveyJson.title || surveyJson.meta?.title || '未命名问卷'
    },
    survey: {
      json: JSON.parse(JSON.stringify(surveyJson))
    },
    storage: {
      sessionRecords: JSON.parse(JSON.stringify(sessionRecords.value || [])),
      currentDraft: JSON.parse(JSON.stringify(currentDraft || {})),
      recorder: recorder || ''
    },
    idList: getIdListSnapshot(),
    foodComposition: getFoodCompositionSnapshot()
  })

  const buildMainExportFile = (surveyElements, timestamp) => {
    if (sessionRecords.value.length === 0) return { success: false, msg: '无数据可导出' }

    try {
      return {
        success: true,
        label: '主数据',
        file: {
          name: `主数据_Wide_${timestamp}.csv`,
          content: generateMainCSV(surveyElements),
          addBom: true
        }
      }
    } catch (error) {
      return { success: false, msg: error.message }
    }
  }

  const buildDietaryExportFile = (surveyElements, timestamp) => {
    if (sessionRecords.value.length === 0) return { success: false, msg: '无数据可导出' }

    try {
      const csvContent = generateDietaryCSV(surveyElements)
      if (!csvContent) return { success: false, msg: '未找到有效的膳食记录' }

      return {
        success: true,
        label: '膳食明细',
        file: {
          name: `膳食回顾_Long_${timestamp}.csv`,
          content: csvContent,
          addBom: true
        }
      }
    } catch (error) {
      return { success: false, msg: error.message }
    }
  }

  const buildBackupExportFile = ({ surveyJson, currentDraft, recorder }, timestamp) => {
    if (!surveyJson) return { success: false, msg: '缺少问卷结构，无法生成冻存备份' }

    try {
      const payload = createBackupPayload({ surveyJson, currentDraft, recorder })
      return {
        success: true,
        label: '冻存备份',
        file: {
          name: getBackupFileName(payload.meta.surveyTitle, timestamp),
          content: encodeBackupPayload(payload),
          addBom: false
        }
      }
    } catch (error) {
      return { success: false, msg: error.message }
    }
  }

  const saveExportFiles = async (files) => {
    if (typeof window !== 'undefined' && window.electronAPI?.saveFilesToDirectory) {
      const result = await window.electronAPI.saveFilesToDirectory({
        files,
        title: '选择导出保存位置',
        buttonLabel: '导出到此处'
      })

      if (result?.canceled) {
        return { success: false, canceled: true, msg: '已取消导出' }
      }

      if (!result?.success) {
        return { success: false, msg: result?.error || '导出失败' }
      }

      return {
        success: true,
        directoryPath: result.directoryPath,
        savedFiles: result.savedFiles || []
      }
    }

    files.forEach(file => {
      if (file.addBom) {
        downloadCSV(file.content, file.name)
      } else {
        downloadTextFile(file.content, file.name)
      }
    })

    return {
      success: true,
      directoryPath: '系统默认下载目录',
      savedFiles: files.map(file => file.name)
    }
  }

  const exportDeliveryBundle = async ({
    surveyElements,
    surveyJson,
    currentDraft,
    recorder,
    includeMain = false,
    includeDietary = false,
    includeBackup = false
  }) => {
    const timestamp = Date.now()
    const files = []
    const exportedLabels = []

    if (includeMain) {
      const mainFile = buildMainExportFile(surveyElements, timestamp)
      if (!mainFile.success) return mainFile
      files.push(mainFile.file)
      exportedLabels.push(mainFile.label)
    }

    if (includeDietary) {
      const dietaryFile = buildDietaryExportFile(surveyElements, timestamp)
      if (!dietaryFile.success) return dietaryFile
      files.push(dietaryFile.file)
      exportedLabels.push(dietaryFile.label)
    }

    if (includeBackup) {
      const backupFile = buildBackupExportFile({ surveyJson, currentDraft, recorder }, timestamp)
      if (!backupFile.success) return backupFile
      files.push(backupFile.file)
      exportedLabels.push(backupFile.label)
    }

    if (files.length === 0) return { success: false, msg: '没有可导出的内容' }

    const result = await saveExportFiles(files)
    if (!result.success) return result

    return {
      success: true,
      exportedLabels,
      directoryPath: result.directoryPath,
      savedFiles: result.savedFiles
    }
  }

  const generateMainCSV = (elements) => {
    const headers = ['Record_ID', 'Entry_Time', 'Recorder', 'Force_Flag']

    elements.forEach(question => {
      if (question.type === 'html' || DIETARY_TYPES.includes(question.type)) return
      if (question.id === 'Record_ID' || question.type === 'id-validator') return

      if (question.type === 'matrix-radio' || question.type === 'matrix-mixed') {
        const rows = question.rows || []
        const columns = question.type === 'matrix-mixed'
          ? (question.columns || []).map(col => col.split(/[|｜]/)[0].trim())
          : (question.options || [])

        rows.forEach(row => {
          if (question.type === 'matrix-mixed') {
            columns.forEach(column => headers.push(`${question.id}_${row}_${column}`))
          } else {
            headers.push(`${question.id}_${row}`)
          }
        })
      } else if (question.type === 'matrix-ffq') {
        ;(question.rows || []).forEach(rowStr => {
          const food = rowStr.split(/[|｜]/)[0]
          headers.push(`${question.id}_${food}_Freq`, `${question.id}_${food}_Times`, `${question.id}_${food}_Amount`)
        })
      } else {
        headers.push(question.id)
        if (question.hasOther) headers.push(`${question.id}_Other_Text`)
      }
    })

    const finalRows = [headers.join(',')]

    sessionRecords.value.forEach(record => {
      const rowValues = []
      const idVal = record.Record_ID || record.id || 'NONE'

      rowValues.push(formatVal(idVal))
      rowValues.push(formatVal(record._entryTime || ''))
      rowValues.push(formatVal(record.recorder || ''))
      rowValues.push(formatVal(record._force_confirmed || ''))

      elements.forEach(question => {
        if (question.type === 'html' || DIETARY_TYPES.includes(question.type)) return
        if (question.id === 'Record_ID' || question.type === 'id-validator') return

        const value = record[question.id]

        if (question.type === 'matrix-radio') {
          ;(question.rows || []).forEach(row => {
            rowValues.push(formatVal(getOptionIndex(value?.[row], question.options)))
          })
        } else if (question.type === 'matrix-mixed') {
          const rows = question.rows || []
          const columns = (question.columns || []).map(col => col.split(/[|｜]/)[0].trim())
          rows.forEach(row => {
            columns.forEach(column => rowValues.push(formatVal(value?.[row]?.[column])))
          })
        } else if (question.type === 'matrix-ffq') {
          ;(question.rows || []).forEach(rowStr => {
            const food = rowStr.split(/[|｜]/)[0]
            const item = value?.[food] || {}
            rowValues.push(formatVal(getOptionIndex(item.freq, question.options)))
            rowValues.push(formatVal(item.times))
            rowValues.push(formatVal(item.amount))
          })
        } else {
          if (question.options) {
            if (Array.isArray(value)) {
              rowValues.push(formatVal(value.map(v => getOptionIndex(v, question.options)).join(';')))
            } else {
              rowValues.push(formatVal(getOptionIndex(value, question.options)))
            }
          } else {
            rowValues.push(formatVal(value))
          }

          if (question.hasOther) {
            rowValues.push(formatVal(record[`${question.id}_other`]))
          }
        }
      })

      finalRows.push(rowValues.join(','))
    })

    return finalRows.join('\n')
  }

  const generateDietaryCSV = (elements) => {
    const dietaryQuestions = elements.filter(question => DIETARY_TYPES.includes(question.type))
    if (dietaryQuestions.length === 0) return null

    const hasNutritionColumns = dietaryQuestions.some(question => question.type === 'dietary-recall-nutrition')
    const nutrientFields = hasNutritionColumns ? collectNutritionFields(elements) : []
    const headers = ['Record_ID', 'Entry_Time', 'Recorder', 'Question_ID', 'Meal_Seq', 'Time', 'Place', 'Food_Name', 'Ingredient', 'Amount_g']

    if (hasNutritionColumns) {
      headers.push('Match_Status', 'Match_Query', 'Matched_Food_ID', 'Matched_Food_Name', 'Matched_Category')
      nutrientFields.forEach(field => headers.push(`总_${field}`))
    }

    const rows = [headers.join(',')]
    let hasData = false

    sessionRecords.value.forEach(record => {
      dietaryQuestions.forEach(question => {
        const meals = record[question.id]
        if (!Array.isArray(meals) || meals.length === 0) return

        meals.forEach((meal, mealIndex) => {
          if (!Array.isArray(meal.foods)) return

          meal.foods.forEach(food => {
            const hasBaseValue = food.name || food.ingredient || food.amount === 0 || food.amount
            const hasMatchValue = food.match && Object.keys(food.match).length > 0
            if (!hasBaseValue && !hasMatchValue) return

            const isNutritionQuestion = question.type === 'dietary-recall-nutrition'
            const match = isNutritionQuestion ? (food.match || {}) : {}

            const row = [
              formatVal(record.Record_ID || record.id || 'NONE'),
              formatVal(record._entryTime || ''),
              formatVal(record.recorder || ''),
              formatVal(question.id),
              formatVal(mealIndex + 1),
              formatVal(meal.time),
              formatVal(meal.place),
              formatVal(food.name),
              formatVal(food.ingredient),
              formatVal(food.amount ?? 0)
            ]

            if (hasNutritionColumns) {
              row.push(formatVal(isNutritionQuestion ? (match.status || 'unmatched') : ''))
              row.push(formatVal(isNutritionQuestion ? (match.query || '') : ''))
              row.push(formatVal(isNutritionQuestion ? (match.itemId || '') : ''))
              row.push(formatVal(isNutritionQuestion ? (match.foodName || '') : ''))
              row.push(formatVal(isNutritionQuestion ? (match.category || '') : ''))

              nutrientFields.forEach(field => {
                row.push(formatVal(isNutritionQuestion ? match.nutrientsTotal?.[field] : ''))
              })
            }

            rows.push(row.join(','))
            hasData = true
          })
        })
      })
    })

    return hasData ? rows.join('\n') : null
  }

  const collectNutritionFields = (elements) => {
    const nutritionQuestionIds = new Set(
      elements
        .filter(question => question.type === 'dietary-recall-nutrition')
        .map(question => question.id)
    )
    const fields = []
    const seen = new Set()

    sessionRecords.value.forEach(record => {
      Object.entries(record || {}).forEach(([questionId, meals]) => {
        if (!nutritionQuestionIds.has(questionId) || !Array.isArray(meals)) return

        meals.forEach(meal => {
          ;(meal.foods || []).forEach(food => {
            Object.keys(food.match?.nutrientsTotal || {}).forEach(field => {
              if (!seen.has(field)) {
                seen.add(field)
                fields.push(field)
              }
            })
          })
        })
      })
    })

    if (fields.length > 0) return fields
    return foodCompositionMeta.value.nutrientFields || []
  }

  const generateCodebook = (elements) => {
    const headers = ['Variable_Name', 'Question_Label', 'Question_Type', 'Value_Mapping']
    const rows = [headers.join(',')]

    const pushRow = (variableName, label, type, mapping) => {
      rows.push([formatVal(variableName), formatVal(label), formatVal(type), formatVal(mapping)].join(','))
    }

    const formatOptions = (options) => {
      if (!options) return ''
      return options.map((option, index) => `${index + 1}=${option}`).join('; ')
    }

    elements.forEach(question => {
      if (question.type === 'html') return

      if (question.type === 'matrix-radio') {
        ;(question.rows || []).forEach(row => {
          pushRow(`${question.id}_${row}`, `${question.title} - ${row}`, 'Matrix Radio', formatOptions(question.options))
        })
      } else if (question.type === 'matrix-mixed') {
        const rowsList = question.rows || []
        const columns = (question.columns || []).map(col => col.split(/[|｜]/)[0].trim())
        rowsList.forEach(row => {
          columns.forEach(column => pushRow(`${question.id}_${row}_${column}`, `${question.title} - ${row} - ${column}`, 'Matrix Mixed', 'Raw Value'))
        })
      } else if (question.type === 'matrix-ffq') {
        ;(question.rows || []).forEach(rowStr => {
          const food = rowStr.split(/[|｜]/)[0]
          pushRow(`${question.id}_${food}_Freq`, `${question.title} - ${food} - 频率`, 'FFQ Freq', formatOptions(question.options))
          pushRow(`${question.id}_${food}_Times`, `${question.title} - ${food} - 次数`, 'FFQ Times', 'Number')
          pushRow(`${question.id}_${food}_Amount`, `${question.title} - ${food} - 每次量`, 'FFQ Amount', 'Number')
        })
      } else if (question.type === 'dietary-recall') {
        pushRow(question.id, question.title, 'Dietary Recall', 'See Dietary Long Format file')
      } else if (question.type === 'dietary-recall-nutrition') {
        pushRow(question.id, question.title, 'Dietary Recall Nutrition', 'See merged Dietary Long Format file')
      } else {
        pushRow(question.id, question.title, question.type, formatOptions(question.options))
        if (question.hasOther) pushRow(`${question.id}_Other_Text`, `${question.title} - 其他`, 'Text', 'String')
      }
    })

    return rows.join('\n')
  }

  const getOptionIndex = (value, options) => {
    if (value === null || value === undefined || value === '') return ''
    if (!options) return value
    if (value === '__other__') return 'Other'

    const index = options.indexOf(value)
    return index !== -1 ? index + 1 : value
  }

  const formatVal = (value) => {
    if (value === null || value === undefined) return ''
    return `"${String(value).replace(/"/g, '""')}"`
  }

  const downloadCSV = (content, filename) => {
    const blob = new Blob(['\uFEFF' + content], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement('a')
    const url = URL.createObjectURL(blob)
    link.href = url
    link.download = filename
    link.click()
    URL.revokeObjectURL(url)
  }

  const downloadTextFile = (content, filename) => {
    const blob = new Blob([content], { type: 'application/octet-stream' })
    const link = document.createElement('a')
    const url = URL.createObjectURL(blob)
    link.href = url
    link.download = filename
    link.click()
    URL.revokeObjectURL(url)
  }

  const clearSession = () => {
    sessionRecords.value = []
  }

  const setSessionRecords = (list) => {
    sessionRecords.value = Array.isArray(list) ? list : []
  }

  const TEMPLATE_KEY = 'hs_question_templates'
  const readTemplatesFromStorage = () => {
    try {
      const raw = localStorage.getItem(TEMPLATE_KEY)
      if (!raw) return []

      const parsed = JSON.parse(raw)
      return Array.isArray(parsed) ? parsed : []
    } catch (error) {
      console.warn('[HealthSurvey] 模版缓存损坏，已自动重置', error)
      localStorage.removeItem(TEMPLATE_KEY)
      return []
    }
  }

  const myTemplates = ref(readTemplatesFromStorage())

  const persistTemplates = () => {
    try {
      localStorage.setItem(TEMPLATE_KEY, JSON.stringify(myTemplates.value))
    } catch (error) {
      console.error('[HealthSurvey] 保存模版失败', error)
    }
  }

  const isSingletonTemplateQuestion = (question) => (
    question?.type === 'id-validator' ||
    question?.id === 'Record_ID' ||
    question?.id === 'recorder'
  )

  const saveAsTemplate = (question) => {
    if (isSingletonTemplateQuestion(question)) {
      return { success: false, msg: 'ID核验和录入员属于唯一专用题型，不建议保存为模板' }
    }

    const template = JSON.parse(JSON.stringify(question))
    template._templateId = `tpl_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`
    template._savedAt = new Date().toISOString()
    myTemplates.value.push(template)
    persistTemplates()
    return { success: true }
  }

  const deleteTemplate = (templateId) => {
    myTemplates.value = myTemplates.value.filter(template => template._templateId !== templateId)
    persistTemplates()
  }

  const getTemplateClone = (templateId) => {
    const template = myTemplates.value.find(item => item._templateId === templateId)
    if (!template) return null

    const clone = JSON.parse(JSON.stringify(template))
    delete clone._templateId
    delete clone._savedAt

    if (clone.type === 'id-validator' || clone.id === 'Record_ID') {
      clone.id = 'Record_ID'
      clone.type = 'id-validator'
      return clone
    }

    if (clone.id === 'recorder') {
      clone.id = 'recorder'
      clone.type = 'text'
      clone.required = true
      clone.title = clone.title || '录入员姓名'
      return clone
    }

    clone.id = `${clone.type}_${Math.random().toString(36).substr(2, 6)}`
    return clone
  }

  return {
    idMap,
    rawIdListContent,
    isIdListLoaded,
    currentFileName,
    searchOptions,
    loadCsvData,
    getIdListSnapshot,
    restoreIdListSnapshot,
    checkId,
    searchIds,

    foodCompositionItems,
    foodCompositionMeta,
    isFoodCompositionLoaded,
    loadFoodCompositionData,
    clearFoodComposition,
    searchFoodComposition,
    getFoodCompositionById,
    getFoodCompositionSnapshot,
    setFoodCompositionSnapshot,

    sessionRecords,
    addRecord,
    updateRecord,
    exportMainData,
    exportDietaryData,
    exportBackupPackage,
    exportDeliveryBundle,
    downloadCodebook,
    clearSession,
    setSessionRecords,

    myTemplates,
    saveAsTemplate,
    deleteTemplate,
    getTemplateClone
  }
})
