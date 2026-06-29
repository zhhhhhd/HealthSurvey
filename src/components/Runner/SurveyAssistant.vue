<template>
  <div class="assistant-wrapper">
    <!-- 悬浮触发按钮 -->
    <button class="assistant-trigger" :class="{ expanded: isOpen }" @click="togglePanel">
      <BotMessageSquare :size="20" class="trigger-icon" :class="{ 'animate-bounce': (hasSteps || activeReminder) && !isOpen }" />
    </button>

    <!-- 助手面板 -->
    <transition name="slide">
      <div v-if="isOpen" class="assistant-panel">
        <div class="panel-header">
          <div class="header-title">
            <BotMessageSquare :size="16" /> 录入助手
          </div>
          <button class="close-btn" @click="isOpen = false"><X :size="16" /></button>
        </div>

        <!-- 实时提醒区域（始终显示，基于当前题目） -->
        <div v-if="activeReminder" class="reminder-area">
          <div class="reminder-badge">
            <AlertCircle :size="13" style="vertical-align:-2px;margin-right:4px" />
            提醒: {{ activeReminder.targetLabel }}
          </div>
          <div class="reminder-text">{{ activeReminder.text }}</div>
        </div>

        <!-- 未导入文档状态 -->
        <div v-if="!hasSteps" class="empty-state">
          <FileQuestion :size="32" class="empty-icon" />
          <p>导入指示文档后，助手将引导您完成录入操作</p>
          <a-button type="primary" size="small" @click="importGuide">
            <Upload :size="14" style="vertical-align:-2px;margin-right:4px" /> 导入指示文档
          </a-button>
          <p class="format-hint">支持 .md / .txt 格式</p>
        </div>

        <!-- 已导入，显示步骤 -->
        <div v-else class="steps-container">
          <div class="doc-info">
            <FileText :size="13" style="vertical-align:-2px" />
            <span class="doc-name">{{ docName }}</span>
            <button class="reload-btn" @click="importGuide" title="重新导入">
              <RefreshCw :size="12" />
            </button>
          </div>

          <div class="steps-list" ref="stepsListRef">
            <div
              v-for="(step, idx) in steps"
              :key="idx"
              class="step-item"
              :class="{
                active: idx === currentStepIndex,
                completed: idx < currentStepIndex,
                matched: step._matched
              }"
              @click="goToStep(idx)"
              :ref="el => { if (idx === currentStepIndex) activeStepEl = el }"
            >
              <div class="step-marker">
                <CheckCircle v-if="idx < currentStepIndex" :size="14" class="icon-done" />
                <Circle v-else-if="idx === currentStepIndex" :size="14" class="icon-current" />
                <Circle v-else :size="14" class="icon-pending" />
              </div>
              <div class="step-content">
                <div v-if="step.heading" class="step-heading">{{ step.heading }}</div>
                <div class="step-text">{{ step.text }}</div>
                <div v-if="step.targetId || step.targetType" class="step-target-tag">
                  <span v-if="step.targetId" class="target-id">@{{ step.targetId }}</span>
                  <span v-if="step.targetType" class="target-type">{{ step.targetType }}</span>
                </div>
              </div>
            </div>
          </div>

          <div class="step-nav">
            <a-button size="small" :disabled="currentStepIndex <= 0" @click="prevStep">
              <ChevronLeft :size="14" /> 上一步
            </a-button>
            <span class="step-counter">{{ currentStepIndex + 1 }} / {{ steps.length }}</span>
            <a-button size="small" :disabled="currentStepIndex >= steps.length - 1" @click="nextStep">
              下一步 <ChevronRight :size="14" />
            </a-button>
          </div>
        </div>
      </div>
    </transition>
  </div>
</template>

<script setup>
import { ref, computed, watch, nextTick } from 'vue'
import { message } from 'ant-design-vue'
import {
  BotMessageSquare, X, FileQuestion, Upload, FileText, RefreshCw,
  CheckCircle, Circle, ChevronLeft, ChevronRight, AlertCircle
} from 'lucide-vue-next'

const props = defineProps({
  currentQuestionId: { type: String, default: '' },
  currentQuestionType: { type: String, default: '' }
})

const isOpen = ref(false)
const docName = ref('')
const steps = ref([])
const currentStepIndex = ref(0)
const stepsListRef = ref(null)
const activeStepEl = ref(null)

const hasSteps = computed(() => steps.value.length > 0)

const togglePanel = () => { isOpen.value = !isOpen.value }

// 助手文档是现场培训材料的轻量替代方案，
// 直接读 md/txt，方便项目组自己维护。
const importGuide = async () => {
  try {
    const result = await window.electronAPI.readFile([
      { name: 'Guide Files', extensions: ['md', 'txt'] }
    ])
    if (!result.canceled) {
      const fileName = result.path.split(/[/\\]/).pop()
      docName.value = fileName
      steps.value = parseDocument(result.content)
      currentStepIndex.value = 0
      message.success(`已导入指示文档：${fileName}（共 ${steps.value.length} 步）`)
    }
  } catch (err) {
    message.error('读取文件失败: ' + err.message)
  }
}

// 文档里的表述不一定严格写字段 id，所以这里准备一层类型别名做匹配。
const TYPE_LABELS = {
  'id-validator': ['ID核验', 'id-validator', 'Record_ID', '编号'],
  'text': ['文本', 'text', '文本输入'],
  'number': ['数字', 'number', '数值', '数字输入'],
  'date': ['日期', 'date', '日期选择'],
  'dob': ['出生日期', 'dob', '生日'],
  'radio': ['单选', 'radio', '单选题'],
  'checkbox': ['多选', 'checkbox', '多选题'],
  'gender': ['性别', 'gender'],
  'name': ['姓名', 'name'],
  'phone': ['手机', 'phone', '电话', '手机号'],
  'id-card': ['身份证', 'id-card', '身份证号'],
  'recorder': ['录入员', 'recorder'],
  'matrix-radio': ['矩阵单选', 'matrix-radio'],
  'matrix-mixed': ['混合矩阵', 'matrix-mixed', '体检数据'],
  'matrix-ffq': ['FFQ', 'matrix-ffq', '食物频率', '膳食频率'],
  'dietary-recall': ['膳食回顾', 'dietary-recall', '24h膳食', '24小时膳食'],
  'dietary-recall-nutrition': ['营养联动膳食', 'dietary-recall-nutrition', '营养膳食', '食物成分表'],
  'html': ['说明', 'html', '段落']
}

// 导入文档后先拆成“步骤”结构，
// 这样当前聚焦题目变化时才能定位到对应提示。
const parseDocument = (content) => {
  const lines = content.split('\n')
  const result = []
  let currentHeading = ''

  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (!line) continue

    // 标题更多是给录入员分组看，不单独算一步。
    const headingMatch = line.match(/^#{1,3}\s+(.+)/)
    if (headingMatch) {
      currentHeading = headingMatch[1]
      continue
    }

    // 列表项最适合做操作步骤，优先按这个规则拆。
    const listMatch = line.match(/^[-*]\s+(.+)/) || line.match(/^\d+[.)]\s*(.+)/)
    if (listMatch) {
      const text = listMatch[1]
      const parsed = parseStepText(text)
      result.push({
        heading: currentHeading,
        text: parsed.cleanText,
        keywords: parsed.keywords,
        targetId: parsed.targetId,
        targetType: parsed.targetType,
        _matched: false
      })
      currentHeading = ''
      continue
    }

    // 有些现场说明不会老老实实写成列表，这里顺手兜住普通段落。
    if (line.length > 5) {
      const parsed = parseStepText(line)
      result.push({
        heading: currentHeading,
        text: parsed.cleanText,
        keywords: parsed.keywords,
        targetId: parsed.targetId,
        targetType: parsed.targetType,
        _matched: false
      })
      currentHeading = ''
    }
  }

  return result
}

// 支持显式标记，也支持模糊关键词；
// 文档写法不统一时，录入助手才不至于完全失效。
const parseStepText = (text) => {
  let targetId = ''
  let targetType = ''
  let cleanText = text

  // @id 用来做精确匹配，优先级最高。
  const idMatch = text.match(/@id:\s*([A-Za-z_][A-Za-z0-9_]*)/)
  if (idMatch) {
    targetId = idMatch[1]
    cleanText = cleanText.replace(idMatch[0], '').trim()
  }

  // @type 更适合绑定一类题，而不是某个具体字段。
  const typeMatch = text.match(/@type:\s*([A-Za-z_-]+)/)
  if (typeMatch) {
    targetType = typeMatch[1]
    cleanText = cleanText.replace(typeMatch[0], '').trim()
  }

  const keywords = extractKeywords(cleanText)

  // 老文档里经常用【字段名】这种写法，这里兼容一下。
  if (!targetId) {
    const bracketMatch = cleanText.match(/[【\[](.*?)[】\]]/)
    if (bracketMatch) {
      targetId = bracketMatch[1]
    }
  }

  // 没写显式标记时，尽量从自然语言里猜一个题型。
  if (!targetType) {
    for (const [type, labels] of Object.entries(TYPE_LABELS)) {
      if (labels.some(label => cleanText.includes(label))) {
        targetType = type
        break
      }
    }
  }

  return { cleanText, keywords, targetId, targetType }
}

// 关键词只做弱匹配，避免把文档写法卡得太死。
const extractKeywords = (text) => {
  const bracketWords = (text.match(/[【\[](.*?)[】\]]/g) || []).map(w => w.replace(/[【】\[\]]/g, ''))
  const idWords = (text.match(/\b[A-Za-z_][A-Za-z0-9_]*\b/g) || []).filter(w => w.length > 2)
  return [...new Set([...bracketWords, ...idWords])]
}

// 当前题目变化时，优先给出最贴近的提示，录入员不用自己翻整份文档。
const activeReminder = computed(() => {
  if (!props.currentQuestionId && !props.currentQuestionType) return null
  if (!hasSteps.value) return null

  // 先找精确绑定的字段。
  if (props.currentQuestionId) {
    const byId = steps.value.find(s =>
      s.targetId && s.targetId.toLowerCase() === props.currentQuestionId.toLowerCase()
    )
    if (byId) {
      return { text: byId.text, targetLabel: `@${byId.targetId}` }
    }

    // 没有显式标记时，再退回关键词匹配。
    const byKeyword = steps.value.find(s =>
      s.keywords.some(k =>
        k.toLowerCase() === props.currentQuestionId.toLowerCase() ||
        props.currentQuestionId.toLowerCase().includes(k.toLowerCase())
      )
    )
    if (byKeyword) {
      return { text: byKeyword.text, targetLabel: props.currentQuestionId }
    }
  }

  // 同一类题经常复用同一条提醒，类型匹配放在最后兜底。
  if (props.currentQuestionType) {
    const byType = steps.value.find(s =>
      s.targetType && s.targetType === props.currentQuestionType
    )
    if (byType) {
      const typeLabel = TYPE_LABELS[props.currentQuestionType]?.[0] || props.currentQuestionType
      return { text: byType.text, targetLabel: typeLabel }
    }
  }

  return null
})

// 当前焦点变了就顺手高亮对应步骤，避免助手面板和录入位置脱节。
watch([() => props.currentQuestionId, () => props.currentQuestionType], ([newId, newType]) => {
  if ((!newId && !newType) || !hasSteps.value) return

  steps.value.forEach(s => s._matched = false)

  let matchIdx = -1

  if (newId) {
    matchIdx = steps.value.findIndex(s =>
      (s.targetId && s.targetId.toLowerCase() === newId.toLowerCase()) ||
      s.keywords.some(k => k.toLowerCase() === newId.toLowerCase() || newId.toLowerCase().includes(k.toLowerCase()))
    )
  }

  if (matchIdx === -1 && newType) {
    matchIdx = steps.value.findIndex(s => s.targetType === newType)
  }

  if (matchIdx !== -1) {
    steps.value[matchIdx]._matched = true
    currentStepIndex.value = matchIdx
    scrollToActive()
  }
})

const goToStep = (idx) => {
  currentStepIndex.value = idx
}

const prevStep = () => {
  if (currentStepIndex.value > 0) currentStepIndex.value--
  scrollToActive()
}

const nextStep = () => {
  if (currentStepIndex.value < steps.value.length - 1) currentStepIndex.value++
  scrollToActive()
}

const scrollToActive = () => {
  nextTick(() => {
    if (activeStepEl.value) {
      activeStepEl.value.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    }
  })
}
</script>

<style scoped>
.assistant-wrapper {
  position: fixed;
  right: 20px;
  bottom: 50px;
  z-index: 1000;
}

/* 触发按钮 */
.assistant-trigger {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  border: none;
  background: linear-gradient(135deg, #1890ff, #096dd9);
  color: white;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4px 12px rgba(24, 144, 255, 0.4);
  transition: all 0.3s;
}
.assistant-trigger:hover {
  transform: scale(1.1);
  box-shadow: 0 6px 16px rgba(24, 144, 255, 0.5);
}
.assistant-trigger.expanded {
  background: #ff4d4f;
  box-shadow: 0 4px 12px rgba(255, 77, 79, 0.4);
}

@keyframes bounce {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-3px); }
}
.animate-bounce { animation: bounce 1.5s ease-in-out infinite; }

/* 面板 */
.assistant-panel {
  position: absolute;
  bottom: 56px;
  right: 0;
  width: 320px;
  max-height: 480px;
  background: white;
  border-radius: 12px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.15);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  background: linear-gradient(135deg, #1890ff, #096dd9);
  color: white;
}
.header-title {
  font-weight: bold;
  display: flex;
  align-items: center;
  gap: 6px;
}
.close-btn {
  border: none;
  background: transparent;
  color: white;
  cursor: pointer;
  opacity: 0.8;
}
.close-btn:hover { opacity: 1; }

/* 实时提醒区域 */
.reminder-area {
  padding: 10px 16px;
  background: #fffbe6;
  border-bottom: 1px solid #ffe58f;
}
.reminder-badge {
  font-size: 11px;
  font-weight: bold;
  color: #faad14;
  margin-bottom: 4px;
}
.reminder-text {
  font-size: 13px;
  color: #333;
  line-height: 1.5;
}

/* 空状态 */
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 30px 20px;
  text-align: center;
  color: #999;
}
.empty-icon { color: #d9d9d9; margin-bottom: 10px; }
.empty-state p { font-size: 13px; margin-bottom: 15px; }
.format-hint { font-size: 11px; color: #ccc; margin-top: 8px; }

/* 文档信息栏 */
.doc-info {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  background: #f9f9f9;
  border-bottom: 1px solid #f0f0f0;
  font-size: 12px;
  color: #666;
}
.doc-name { flex: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.reload-btn {
  border: none;
  background: transparent;
  cursor: pointer;
  color: #999;
  padding: 2px;
}
.reload-btn:hover { color: #1890ff; }

/* 步骤列表 */
.steps-container { display: flex; flex-direction: column; flex: 1; min-height: 0; }
.steps-list {
  flex: 1;
  overflow-y: auto;
  padding: 10px 12px;
  max-height: 320px;
}

.step-item {
  display: flex;
  gap: 10px;
  padding: 8px 10px;
  border-radius: 8px;
  margin-bottom: 4px;
  cursor: pointer;
  transition: all 0.2s;
  border: 1px solid transparent;
}
.step-item:hover { background: #f5f5f5; }
.step-item.active { background: #e6f7ff; border-color: #91d5ff; }
.step-item.completed { opacity: 0.6; }
.step-item.matched { border-color: #faad14; background: #fffbe6; }

.step-marker { padding-top: 2px; flex-shrink: 0; }
.icon-done { color: #52c41a; }
.icon-current { color: #1890ff; }
.icon-pending { color: #d9d9d9; }

.step-content { flex: 1; min-width: 0; }
.step-heading {
  font-size: 11px;
  font-weight: bold;
  color: #1890ff;
  margin-bottom: 2px;
  text-transform: uppercase;
}
.step-text { font-size: 13px; color: #333; line-height: 1.4; }

/* 步骤绑定标签 */
.step-target-tag {
  margin-top: 3px;
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
}
.target-id {
  font-size: 10px;
  color: #1890ff;
  background: #e6f7ff;
  padding: 1px 5px;
  border-radius: 3px;
  border: 1px solid #91d5ff;
}
.target-type {
  font-size: 10px;
  color: #722ed1;
  background: #f9f0ff;
  padding: 1px 5px;
  border-radius: 3px;
  border: 1px solid #d3adf7;
}

/* 导航栏 */
.step-nav {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 16px;
  border-top: 1px solid #f0f0f0;
  background: #fafafa;
}
.step-counter { font-size: 12px; color: #999; }

/* 滑入动画 */
.slide-enter-active, .slide-leave-active { transition: all 0.25s ease; }
.slide-enter-from, .slide-leave-to { opacity: 0; transform: translateY(10px) scale(0.95); }
</style>
