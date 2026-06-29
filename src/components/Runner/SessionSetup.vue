<template>
  <div class="setup-container">
    <a-card title="调查准备 (Runner Setup)" style="width: 680px; margin: 0 auto; box-shadow: 0 4px 12px rgba(0,0,0,0.1);">
      <div class="step-section">
        <h3>1. 导入受访者名单 (CSV)</h3>
        <p class="desc">用于身份核验、自动补全与后续回放恢复</p>

        <div class="action-area">
          <a-button type="primary" ghost @click="importCsv">
            <FolderOpen :size="14" style="vertical-align:-2px;margin-right:4px" /> 选择 CSV 名单表
          </a-button>

          <a-alert
            v-if="dataStore.isIdListLoaded"
            :message="`已加载: ${dataStore.currentFileName} (共 ${dataStore.idMap.size} 人)`"
            type="success"
            show-icon
            style="margin-top: 10px"
          />
        </div>
      </div>

      <a-divider />

      <div class="step-section">
        <h3>2. 导入问卷文件 (.json)</h3>
        <p class="desc">由设计端导出的问卷结构文件</p>

        <div class="action-area">
          <a-button type="primary" ghost @click="importSurveyJson">
            <FileJson :size="14" style="vertical-align:-2px;margin-right:4px" /> 选择问卷文件
          </a-button>

          <a-alert
            v-if="surveyLoaded"
            :message="`已就绪: ${surveyTitle}`"
            type="success"
            show-icon
            style="margin-top: 10px"
          />
        </div>
      </div>

      <details class="emergency-box">
        <summary>紧急恢复（仅异常情况使用）</summary>
        <div class="emergency-content">
          <p class="desc">仅在需要回放冻存备份时使用，正常录入无需操作。</p>

          <a-button type="default" @click="importBackupPackage">
            <FolderOpen :size="14" style="vertical-align:-2px;margin-right:4px" /> 导入冻存备份 (.hsbak)
          </a-button>

          <a-alert
            v-if="backupLoaded"
            :message="backupMessage"
            type="info"
            show-icon
            style="margin-top: 10px"
          />
        </div>
      </details>

      <div class="footer-action">
        <a-button type="primary" size="large" :disabled="!canStart" @click="startSurvey" block>
          <Rocket :size="14" style="vertical-align:-2px;margin-right:4px" /> 开始调查
        </a-button>
      </div>
    </a-card>
  </div>
</template>

<script setup>
import { computed, ref, onMounted } from 'vue'
import { Modal, message } from 'ant-design-vue'
import { FolderOpen, FileJson, Rocket } from 'lucide-vue-next'
import { useDataStore } from '../../stores/useDataStore'
import { decodeBackupPayload } from '../../utils/backupCodec'

const emit = defineEmits(['start-session'])

const dataStore = useDataStore()
const surveyLoaded = ref(false)
const surveyTitle = ref('')
const surveyJsonContent = ref(null)
const recoveredDraft = ref(null)
const backupLoaded = ref(false)
const backupMessage = ref('')
const foodCompositionError = ref('')

const surveyNeedsFoodComposition = computed(() =>
  !!surveyJsonContent.value?.elements?.some(item => item.type === 'dietary-recall-nutrition')
)

const extractFileName = (filePath) => filePath.split(/[/\\]/).pop()

const applyRestoredState = (payload, source = 'restore') => {
  const storage = payload?.storage || payload || {}
  const surveyJson = payload?.survey?.json || storage.surveyJson || null

  dataStore.setSessionRecords(storage.sessionRecords || [])

  if (storage.recorder) {
    localStorage.setItem('last_recorder_name', storage.recorder)
  }

  recoveredDraft.value = storage.currentDraft || null

  if (payload?.idList || storage.idList) {
    dataStore.restoreIdListSnapshot(payload.idList || storage.idList)
  }

  if (payload?.foodComposition || storage.foodComposition) {
    dataStore.setFoodCompositionSnapshot(payload.foodComposition || storage.foodComposition)
    foodCompositionError.value = ''
  }

  if (surveyJson) {
    surveyJsonContent.value = JSON.parse(JSON.stringify(surveyJson))
    surveyTitle.value = surveyJson.title || surveyJson.meta?.title || '未命名问卷'
    surveyLoaded.value = true
  }

  const recordCount = storage.sessionRecords?.length || 0
  const draftText = recoveredDraft.value ? '，含 1 份草稿' : ''
  const surveyText = surveyJson ? '，问卷已自动恢复' : '，请加载对应问卷'

  backupLoaded.value = source === 'backup'
  backupMessage.value = `已恢复 ${recordCount} 条记录${draftText}${surveyText}`
}

const ensureBuiltInFoodComposition = async (silent = false) => {
  if (dataStore.isFoodCompositionLoaded) {
    foodCompositionError.value = ''
    return true
  }

  try {
    const result = await window.electronAPI.readBuiltInFoodComposition()
    if (!result?.success) {
      throw new Error(result?.error || '内置食物成分表不可用')
    }

    dataStore.loadFoodCompositionData({
      fileName: result.fileName || extractFileName(result.path || 'food_composition.xlsx'),
      base64: result.base64
    })
    foodCompositionError.value = ''
    if (!silent) {
      message.success('内置食物成分表已加载')
    }
    return true
  } catch (error) {
    foodCompositionError.value = `内置食物成分表加载失败: ${error.message}`
    if (!silent) {
      message.warning(foodCompositionError.value)
    }
    return false
  }
}

const importCsv = async () => {
  try {
    const result = await window.electronAPI.readFile([{ name: 'CSV Files', extensions: ['csv'] }])
    if (result.canceled) return

    const fileName = extractFileName(result.path)
    dataStore.loadCsvData(result.content, fileName)
    message.success(`已导入名单：${fileName}`)
  } catch (error) {
    message.error(`读取 CSV 失败: ${error.message}`)
  }
}

const importSurveyJson = async () => {
  try {
    const result = await window.electronAPI.readFile([{ name: 'JSON Survey', extensions: ['json'] }])
    if (result.canceled) return

    const json = JSON.parse(result.content)
    recoveredDraft.value = null
    backupLoaded.value = false
    backupMessage.value = ''
    surveyJsonContent.value = json
    surveyTitle.value = json.title || json.meta?.title || '未命名问卷'
    surveyLoaded.value = true
    message.success('问卷已加载')
  } catch (error) {
    message.error('问卷文件格式错误 (必须是标准 JSON)')
  }
}

const importBackupPackage = async () => {
  try {
    const result = await window.electronAPI.readFile([
      { name: 'HealthSurvey Backup', extensions: ['hsbak'] }
    ])
    if (result.canceled) return

    const payload = decodeBackupPayload(result.content)
    applyRestoredState(payload, 'backup')
    message.success('冻存备份已导入，可直接开始调查')
  } catch (error) {
    message.error(`冻存备份导入失败: ${error.message}`)
  }
}

const checkCrashData = async () => {
  const response = await window.electronAPI.checkRecoveryData()
  if (!response.found || !response.data) return

  const { timestamp, storage } = response.data
  const recordCount = storage.sessionRecords ? storage.sessionRecords.length : 0
  const hasDraft = !!storage.currentDraft

  Modal.confirm({
    title: '⚠️ 检测到异常退出记录',
    content: `发现上次未正常关闭的数据（${new Date(timestamp).toLocaleString()}）。\n包含 ${recordCount} 份已录入数据${hasDraft ? '，以及 1 份正在进行的草稿' : ''}。\n\n是否恢复？`,
    okText: '立即恢复',
    cancelText: '忽略并删除',
    onOk: () => {
      applyRestoredState(storage, 'crash')
      message.success(`已恢复 ${recordCount} 条历史记录，请继续工作。`)
    },
    onCancel: async () => {
      await window.electronAPI.clearRecoveryData()
      message.info('已清除旧的临时文件')
    }
  })
}

onMounted(async () => {
  await ensureBuiltInFoodComposition(true)
  checkCrashData()
})

const startSurvey = () => {
  if (!surveyJsonContent.value) return

  if (surveyNeedsFoodComposition.value && !dataStore.isFoodCompositionLoaded) {
    ensureBuiltInFoodComposition(true).then(success => {
      if (!success) {
        message.error('当前问卷包含营养联动膳食题，但内置资源加载失败，请更新应用后重试。')
        return
      }

      const payload = JSON.parse(JSON.stringify(surveyJsonContent.value))
      if (recoveredDraft.value) {
        payload._recoveryDraft = JSON.parse(JSON.stringify(recoveredDraft.value))
      }

      emit('start-session', payload)
    })
    return
  }

  const payload = JSON.parse(JSON.stringify(surveyJsonContent.value))
  if (recoveredDraft.value) {
    payload._recoveryDraft = JSON.parse(JSON.stringify(recoveredDraft.value))
  }

  emit('start-session', payload)
}

const canStart = computed(() => surveyLoaded.value)
</script>

<style scoped>
.setup-container {
  padding-top: 40px;
}

.step-section h3 {
  margin-bottom: 5px;
  color: #1f2d3d;
}

.desc {
  color: #888;
  font-size: 13px;
  margin-bottom: 15px;
}

.footer-action {
  margin-top: 20px;
}

.emergency-box {
  margin-top: 18px;
  border: 1px dashed #e5e7eb;
  border-radius: 8px;
  padding: 10px 12px;
  background: #fafafa;
}

.emergency-box summary {
  cursor: pointer;
  color: #8c8c8c;
  font-size: 12px;
  user-select: none;
  list-style: none;
}

.emergency-box summary::-webkit-details-marker {
  display: none;
}

.emergency-content {
  padding-top: 10px;
}
</style>
