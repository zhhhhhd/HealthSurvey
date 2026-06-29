<template>
  <div class="survey-root">
    <div class="scroll-wrapper" ref="scrollContainer">
      <div class="native-form-container">
        <div class="form-header modern-header">
          <div class="header-left">
            <div class="icon-box"><FileText :size="22" /></div>
            <div class="title-group">
              <h1 class="main-title">{{ surveyTitle }}</h1>
              <span class="sub-title">录入工作台</span>
            </div>
          </div>
          <div class="header-right">
            <div class="stat-card clickable-card" @click="openHistoryModal">
              <div class="stat-main">
                <span class="stat-label">已录入</span>
                <span class="stat-num">{{ dataStore.sessionRecords.length }}</span>
              </div>
              <div class="stat-hint"><ArrowRight :size="12" style="vertical-align:-1px" /> 切换/历史</div>
            </div>
          </div>
        </div>

        <a-alert v-if="editingIndex !== null" type="warning" show-icon closable @close="cancelEdit" style="margin-bottom: 20px;">
          <template #message>正在修改第 {{ editingIndex + 1 }} 份数据</template>
        </a-alert>

        <div class="form-content">
          <div v-for="item in surveyData" :key="item.id">
            <div class="question-block" v-if="checkVisible(item)" :id="'q-' + item.id">
              <div v-if="item.type === 'html'" v-html="item.content" class="html-content"></div>

              <div v-else class="question-item">
                <div class="q-title">
                  <span v-if="item.required" style="color: red">* </span>
                  {{ item.title }}
                  <span v-if="item.id === 'gender' && derivedGender" class="auto-fill-tag">
                    <Bot :size="12" style="vertical-align:-1px" /> 已自动填充
                  </span>
                </div>

                <IdValidator
                  v-if="item.type === 'id-validator'"
                  :value="answers[item.id]"
                  @update:value="val => updateAnswer(item.id, val)"
                  @update:validity="val => isIdValid = val"
                />

                <a-input
                  v-if="['text', 'name', 'phone', 'id-card'].includes(item.type)"
                  v-model:value="answers[item.id]"
                  @change="saveTemp"
                />

                <a-date-picker
                  v-if="['date', 'dob'].includes(item.type)"
                  v-model:value="answers[item.id]"
                  value-format="YYYY-MM-DD"
                  style="width: 100%"
                  @change="saveTemp"
                />

                <a-form-item-rest v-if="item.type === 'number'">
                  <a-input-number
                    v-model:value="answers[item.id]"
                    :precision="item.precision"
                    style="width: 200px"
                    @change="saveTemp"
                    :status="getNumberStatus(answers[item.id], item.min, item.max)"
                  />
                  <span style="margin-left: 10px; color: #999; font-size: 12px;">
                    (范围: {{ item.min }} ~ {{ item.max }})
                  </span>
                </a-form-item-rest>

                <a-radio-group v-if="['radio', 'gender'].includes(item.type)" v-model:value="answers[item.id]" @change="saveTemp">
                  <a-space direction="vertical">
                    <a-radio v-for="opt in item.options" :key="opt" :value="opt">{{ opt }}</a-radio>
                    <a-radio v-if="item.hasOther" value="__other__">
                      {{ item.otherLabel || '其他' }}
                      <a-input
                        v-if="answers[item.id] === '__other__'"
                        v-model:value="answers[item.id + '_other']"
                        placeholder="请注明"
                        size="small"
                        style="width: 200px; margin-left: 10px"
                        @change="saveTemp"
                      />
                    </a-radio>
                  </a-space>
                </a-radio-group>

                <a-checkbox-group v-if="item.type === 'checkbox'" v-model:value="answers[item.id]" @change="saveTemp">
                  <a-space direction="vertical">
                    <a-checkbox v-for="opt in item.options" :key="opt" :value="opt">{{ opt }}</a-checkbox>
                    <a-checkbox v-if="item.hasOther" value="__other__">
                      {{ item.otherLabel || '其他' }}
                      <a-input
                        v-if="answers[item.id] && answers[item.id].includes('__other__')"
                        v-model:value="answers[item.id + '_other']"
                        placeholder="请注明"
                        size="small"
                        style="width: 200px; margin-left: 10px"
                        @change="saveTemp"
                      />
                    </a-checkbox>
                  </a-space>
                </a-checkbox-group>

                <MatrixFFQ
                  v-if="item.type === 'matrix-ffq'"
                  :question="item"
                  :value="answers[item.id]"
                  @update:value="val => updateAnswer(item.id, val)"
                />

                <MatrixMixed
                  v-if="item.type === 'matrix-mixed'"
                  :question="item"
                  :value="answers[item.id]"
                  @update:value="val => updateAnswer(item.id, val)"
                />

                <DietaryRecall
                  v-if="item.type === 'dietary-recall'"
                  :question="item"
                  :value="answers[item.id]"
                  @update:value="val => updateAnswer(item.id, val)"
                />

                <DietaryRecallNutrition
                  v-if="item.type === 'dietary-recall-nutrition'"
                  :question="item"
                  :value="answers[item.id]"
                  @update:value="val => updateAnswer(item.id, val)"
                />

                <div v-if="item.type === 'matrix-radio'" class="matrix-table-wrapper">
                  <table class="matrix-table">
                    <thead>
                      <tr>
                        <th></th>
                        <th v-for="col in item.options" :key="col">{{ col }}</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr v-for="row in item.rows" :key="row">
                        <td class="row-label">{{ row }}</td>
                        <td v-for="col in item.options" :key="col">
                          <input
                            type="radio"
                            :name="item.id + '_' + row"
                            :checked="answers[item.id]?.[row] === col"
                            @change="updateMatrixAnswer(item.id, row, col)"
                          />
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              <a-divider style="margin: 12px 0" />
            </div>
          </div>
        </div>

        <div class="form-footer">
          <a-space size="middle" wrap>
            <a-button v-if="editingIndex !== null" size="large" @click="cancelEdit" style="border-color: #faad14; color: #faad14;">
              <X :size="14" style="vertical-align:-2px;margin-right:2px" /> 取消
            </a-button>

            <a-button type="primary" size="large" @click="submitForm" :loading="submitting">
              <template v-if="editingIndex !== null">
                <Save :size="14" style="vertical-align:-2px;margin-right:4px" /> 保存修改
              </template>
              <template v-else>
                <CheckCircle :size="14" style="vertical-align:-2px;margin-right:4px" /> 提交并录入下一份
              </template>
            </a-button>

            <a-button size="large" @click="handleExportPackage">
              <Download :size="14" style="vertical-align:-2px;margin-right:4px" /> 导出交付包
            </a-button>

            <a-button @click="handleExportMain" size="large">
              <Download :size="14" style="vertical-align:-2px;margin-right:4px" /> 导出主数据
            </a-button>

            <a-button v-if="hasDietary" @click="handleExportDietary" size="large" type="dashed">
              <Salad :size="14" style="vertical-align:-2px;margin-right:4px" /> 导出24H膳食明细
            </a-button>

          </a-space>
        </div>
      </div>
    </div>

    <a-modal v-model:open="historyVisible" title="历史记录" :footer="null">
      <a-list item-layout="horizontal" :data-source="historyListReversed">
        <template #renderItem="{ item }">
          <a-list-item>
            <template #actions>
              <a-button type="link" @click="startEdit(item.originalIndex)">
                <Pencil :size="14" style="vertical-align:-2px;margin-right:2px" /> 修改
              </a-button>
            </template>
            <a-list-item-meta :description="item._entryTime">
              <template #title><strong>#{{ item.originalIndex + 1 }}</strong> ID: {{ getRecordId(item) }}</template>
            </a-list-item-meta>
          </a-list-item>
        </template>
      </a-list>
    </a-modal>

    <SurveyAssistant :current-question-id="focusedQuestionId" :current-question-type="focusedQuestionType" />
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { message, Modal } from 'ant-design-vue'
import { FileText, ArrowRight, Bot, X, Save, CheckCircle, Download, Salad, Pencil } from 'lucide-vue-next'
import IdValidator from './widgets/IdValidator.vue'
import DietaryRecall from './widgets/DietaryRecall.vue'
import DietaryRecallNutrition from './widgets/DietaryRecallNutrition.vue'
import MatrixFFQ from './widgets/MatrixFFQ.vue'
import MatrixMixed from './widgets/MatrixMixed.vue'
import SurveyAssistant from './SurveyAssistant.vue'
import { useDataStore } from '../../stores/useDataStore'
import { validateItem } from '../../utils/validator'

const props = defineProps(['surveyJson'])
const dataStore = useDataStore()

const surveyTitle = ref('问卷录入')
const surveyData = ref([])
const answers = ref({})
const submitting = ref(false)
const scrollContainer = ref(null)
const isIdValid = ref(false)
const hasIdQuestion = ref(false)
const historyVisible = ref(false)
const editingIndex = ref(null)
const focusedQuestionId = ref('')
const focusedQuestionType = ref('')
const derivedGender = ref(false)
let autoSaveTimer = null

const deepClone = (value) => JSON.parse(JSON.stringify(value))

const getSurveySnapshot = () => {
  if (!props.surveyJson) return null
  const snapshot = deepClone(props.surveyJson)
  delete snapshot._recoveryDraft
  return snapshot
}

const buildPersistencePayload = () => ({
  sessionRecords: deepClone(dataStore.sessionRecords || []),
  currentDraft: deepClone(answers.value),
  recorder: answers.value.recorder || localStorage.getItem('last_recorder_name') || '',
  surveyJson: getSurveySnapshot(),
  idList: dataStore.getIdListSnapshot(),
  foodComposition: dataStore.getFoodCompositionSnapshot()
})

onMounted(() => {
  if (!props.surveyJson) return

  surveyTitle.value = props.surveyJson.title || '问卷录入'
  const elements = deepClone(props.surveyJson.elements || [])

  elements.forEach(item => {
    if (item.type === 'id-validator' && item.id !== 'Record_ID') {
      item.id = 'Record_ID'
    }
  })

  surveyData.value = elements
  hasIdQuestion.value = surveyData.value.some(item => item.type === 'id-validator')

  const recorderField = surveyData.value.find(question => question.id === 'recorder')
  if (recorderField) {
    const lastRecorder = localStorage.getItem('last_recorder_name')
    if (lastRecorder) answers.value.recorder = lastRecorder
  }

  if (props.surveyJson._recoveryDraft) {
    answers.value = props.surveyJson._recoveryDraft
    message.success('已自动回填上次意外退出的草稿')

    if (answers.value.recorder) {
      localStorage.setItem('last_recorder_name', answers.value.recorder)
    }
  }

  if (scrollContainer.value) {
    scrollContainer.value.addEventListener('keydown', handleEnterKeyNavigation)
    scrollContainer.value.addEventListener('focusin', handleFocusIn)
  }

  startAutoSave()
})

onUnmounted(() => {
  if (autoSaveTimer) clearInterval(autoSaveTimer)

  if (scrollContainer.value) {
    scrollContainer.value.removeEventListener('keydown', handleEnterKeyNavigation)
    scrollContainer.value.removeEventListener('focusin', handleFocusIn)
  }
})

const handleEnterKeyNavigation = (event) => {
  if (event.key !== 'Enter') return
  if (event.target.tagName === 'TEXTAREA') return

  event.preventDefault()

  const container = scrollContainer.value
  if (!container) return

  const selector = 'input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
  const focusableElements = Array.from(container.querySelectorAll(selector))
    .filter(element => element.offsetParent !== null)

  const index = focusableElements.indexOf(event.target)
  if (index > -1 && index < focusableElements.length - 1) {
    focusableElements[index + 1].focus()
    if (focusableElements[index + 1].select) {
      focusableElements[index + 1].select()
    }
  }
}

const handleFocusIn = (event) => {
  const questionBlock = event.target.closest('.question-block')
  if (!questionBlock) return

  const questionId = questionBlock.id?.replace('q-', '') || ''
  if (!questionId || questionId === focusedQuestionId.value) return

  focusedQuestionId.value = questionId
  const item = surveyData.value.find(question => question.id === questionId)
  focusedQuestionType.value = item?.type || ''
}

const updateAnswer = (id, value) => {
  answers.value[id] = value
}

const updateMatrixAnswer = (questionId, row, column) => {
  if (!answers.value[questionId]) answers.value[questionId] = {}
  answers.value[questionId][row] = column
  saveTemp()
}

const getNumberStatus = (value, min, max) => {
  if (value === null || value === undefined || value === '') return ''
  if (min !== undefined && value < min) return 'error'
  if (max !== undefined && value > max) return 'error'
  return ''
}

const hasDietary = computed(() => surveyData.value.some(item => ['dietary-recall', 'dietary-recall-nutrition'].includes(item.type)))
const getDeliveryExportPayload = () => ({
  surveyElements: props.surveyJson?.elements || [],
  surveyJson: getSurveySnapshot(),
  currentDraft: answers.value,
  recorder: answers.value.recorder || localStorage.getItem('last_recorder_name') || ''
})

const handleExportMain = async () => {
  if (!props.surveyJson?.elements) return message.warning('无配置')
  const result = await dataStore.exportDeliveryBundle({
    ...getDeliveryExportPayload(),
    includeMain: true,
    includeBackup: true
  })
  if (result.canceled) return
  if (!result.success) return message.warning(result.msg)
  message.success(`主数据与冻存备份已导出到：${result.directoryPath}`)
}

const handleExportDietary = async () => {
  if (!props.surveyJson?.elements) return message.warning('无配置')
  const result = await dataStore.exportDeliveryBundle({
    ...getDeliveryExportPayload(),
    includeDietary: true,
    includeBackup: true
  })
  if (result.canceled) return
  if (!result.success) return message.warning(result.msg)
  message.success(`膳食明细与冻存备份已导出到：${result.directoryPath}`)
}

const handleExportPackage = async () => {
  if (!props.surveyJson?.elements) return message.warning('无配置')
  const result = await dataStore.exportDeliveryBundle({
    ...getDeliveryExportPayload(),
    includeMain: true,
    includeDietary: hasDietary.value,
    includeBackup: true
  })
  if (result.canceled) return
  if (!result.success) return message.warning(result.msg)
  message.success(`${result.exportedLabels.join('、')} 已导出到：${result.directoryPath}`)
}

const saveTemp = async () => {
  try {
    await window.electronAPI.saveProgress(buildPersistencePayload(), true)
  } catch (error) {
    console.error('自动保存失败:', error)
  }
}

const startAutoSave = () => {
  autoSaveTimer = setInterval(saveTemp, 30000)
}

const checkVisible = (item) => {
  if (!item.visibleRule || !item.visibleRule.rules?.length) return true

  const { matchType, rules } = item.visibleRule
  const results = rules.map(rule => {
    const value = answers.value[rule.questionId]
    if (rule.operator === 'eq') {
      if (Array.isArray(value)) return value.includes(rule.value)
      return value === rule.value
    }
    if (rule.operator === 'neq') {
      if (Array.isArray(value)) return !value.includes(rule.value)
      return value !== rule.value
    }
    if (rule.operator === 'gt') return Number(value) > Number(rule.value)
    if (rule.operator === 'lt') return Number(value) < Number(rule.value)
    return false
  })

  return matchType === 'AND' ? results.every(Boolean) : results.some(Boolean)
}

const openHistoryModal = () => {
  historyVisible.value = true
}

const historyListReversed = computed(() => (dataStore.sessionRecords || []).map((item, index) => ({
  ...item,
  originalIndex: index
})).reverse())

const getRecordId = (record) => {
  if (record.Record_ID) return record.Record_ID
  return record._entryTime || '无ID'
}

const startEdit = (index) => {
  answers.value = deepClone(dataStore.sessionRecords[index])
  editingIndex.value = index
  historyVisible.value = false
  if (hasIdQuestion.value) isIdValid.value = true
}

const cancelEdit = () => {
  editingIndex.value = null
  answers.value = {}
  isIdValid.value = false
}

const scrollToError = (itemId) => {
  const element = document.getElementById(`q-${itemId}`)
  if (element) {
    element.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }
}

const submitForm = async () => {
  const currentRecorder = answers.value.recorder

  if (hasIdQuestion.value && !isIdValid.value) {
    scrollToError('Record_ID')
    return message.error('请确认受访者编号状态！')
  }

  for (const item of surveyData.value) {
    if (!checkVisible(item) || !item.required) continue

    const value = answers.value[item.id]
    const context = { otherVal: answers.value[item.id + '_other'] }
    const result = validateItem(item, value, context)

    if (!result.valid) {
      scrollToError(item.id)
      return message.error(result.msg)
    }

    if (item.type === 'id-validator') {
      const forceReasons = []
      const idCheckResult = dataStore.checkId(value)
      if (!idCheckResult.exists) forceReasons.push('名单外')

      const isDuplicate = dataStore.sessionRecords.some((record, index) => {
        if (editingIndex.value !== null && index === editingIndex.value) return false
        return record.Record_ID === value
      })

      if (isDuplicate) {
        const confirmMessage = `【⚠️ ID 重复警告】\n\nID: ${value}\n已经在本次录入列表中存在！\n\n是否强制提交？`
        scrollToError(item.id)
        if (!confirm(confirmMessage)) return
        forceReasons.push('重复')
      }

      answers.value._force_confirmed = forceReasons.length > 0 ? forceReasons.join(';') : ''
    }

    if (item.type === 'phone') {
      const isMobile = /^1[3-9]\d{9}$/.test(value)
      const isLandline = /^0\d{2,3}-?\d{7,8}(-\d{1,6})?$/.test(value)
      if (!isMobile && !isLandline) {
        const confirmMessage = `【${item.title}】号码格式疑似错误：${value}\n\n如果不符合常规格式，请确认是否强制提交？`
        scrollToError(item.id)
        if (!confirm(confirmMessage)) return
      }
    }
  }

  submitting.value = true

  try {
    const record = deepClone(answers.value)

    if (editingIndex.value !== null) {
      dataStore.updateRecord(editingIndex.value, record)
      message.success('修改保存成功')
      cancelEdit()
    } else {
      dataStore.addRecord(record)
      message.success('录入成功')

      const nextState = {}
      if (currentRecorder) {
        nextState.recorder = currentRecorder
        localStorage.setItem('last_recorder_name', currentRecorder)
      }

      answers.value = nextState
      isIdValid.value = false
    }

    await window.electronAPI.saveProgress(buildPersistencePayload(), false)

    if (scrollContainer.value) {
      scrollContainer.value.scrollTop = 0
    }
  } catch (error) {
    Modal.error({ title: '错误', content: error.message })
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
.survey-root {
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.scroll-wrapper {
  flex: 1;
  overflow-y: auto;
  background: #f0f2f5;
  padding: 20px;
}

.native-form-container {
  max-width: 980px;
  margin: 0 auto;
  padding: 30px;
  background: white;
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.05);
  min-height: 100%;
  margin-bottom: 40px;
}

.form-header.modern-header { display: flex; justify-content: space-between; margin-bottom: 20px; border-bottom: 1px solid #f0f0f0; padding-bottom: 10px; }
.main-title { font-size: 24px; font-weight: bold; margin: 0; }
.sub-title { color: #999; }
.stat-card { background: #f9f9f9; padding: 5px 15px; border-radius: 6px; text-align: center; cursor: pointer; border: 1px solid #eee; }
.stat-card:hover { border-color: #1890ff; }
.stat-num { font-size: 20px; font-weight: bold; color: #1890ff; display: block; }
.stat-hint { font-size: 10px; color: #999; }
.q-title { font-weight: bold; font-size: 16px; margin-bottom: 10px; color: #333; }
.auto-fill-tag { font-size: 12px; color: #52c41a; font-weight: normal; margin-left: 10px; background: #f6ffed; padding: 2px 5px; border-radius: 4px; border: 1px solid #b7eb8f; }
.html-content { padding: 10px; background: #f9f9f9; border-radius: 4px; color: #666; }
.matrix-table-wrapper { overflow-x: auto; }
.matrix-table { width: 100%; border-collapse: collapse; margin-top: 10px; }
.matrix-table th, .matrix-table td { border: 1px solid #eee; padding: 8px; text-align: center; }
.matrix-table th { background: #fafafa; font-weight: normal; color: #666; }
.row-label { text-align: left !important; font-weight: bold; color: #333; background: #fafafa; }
.form-footer { margin-top: 24px; }
</style>
