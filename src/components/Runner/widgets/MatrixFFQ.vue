<template>
  <div class="matrix-ffq-container">
    <table class="ffq-table">
      <thead>
        <tr>
          <th style="width: 25%">食物名称</th>
          <th style="width: 25%">食用频率</th>
          <th style="width: 15%">次数</th>
          <th style="width: 25%">平均每次食用量</th>
          <th style="width: 10%">单位</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(row, index) in rows" :key="index" :class="{ disabled: isRowDisabled(row.name) }">
          <td class="food-name">{{ row.name }}</td>
          <td>
            <a-select v-model:value="answers[row.name].freq" style="width: 100%" placeholder="请选择" @change="handleFreqChange(row.name)">
              <a-select-option v-for="opt in freqOptions" :key="opt" :value="opt">{{ opt }}</a-select-option>
            </a-select>
          </td>
          <td>
            <a-input-number 
              v-model:value="answers[row.name].times" 
              :min="0" 
              :disabled="isRowDisabled(row.name)" 
              style="width: 100%" 
              @change="triggerUpdate"
            />
          </td>
          <td>
            <a-form-item-rest>
              <a-input-number 
                v-model:value="answers[row.name].amount" 
                :min="0"
                :disabled="isRowDisabled(row.name)"
                style="width: 100%" 
                :status="getNumberStatus(answers[row.name].amount)"
                @change="triggerUpdate"
              />
            </a-form-item-rest>
          </td>
          <td class="unit-text">{{ row.unit || 'g' }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<script setup>
import { ref, watch, computed, onMounted } from 'vue'

const props = defineProps(['question', 'value'])
const emit = defineEmits(['update:value'])

const rows = ref([]) 
const freqOptions = ref(['每天', '每周', '每月', '每年', '从不'])
const answers = ref({})

// 量表范围跟题目配置走，不写死在组件里，方便不同项目复用同一题型。
const computedRange = computed(() => {
  const min = (props.question && props.question.min !== undefined && props.question.min !== null) ? Number(props.question.min) : 0
  const max = (props.question && props.question.max !== undefined && props.question.max !== null) ? Number(props.question.max) : 1000
  return { min, max }
})

const initStructure = () => {
  const obj = {}
  rows.value.forEach(r => { obj[r.name] = { freq: undefined, times: null, amount: null } })
  return obj
}

onMounted(() => {
  const rawRows = props.question.rows || []
  rows.value = rawRows.map(r => {
    const parts = r.split(/[|｜:|：]/)
    return { name: parts[0], unit: parts[1] || 'g' }
  })
  if (props.question.options?.length) freqOptions.value = props.question.options

  answers.value = initStructure()
  if (props.value) {
    Object.assign(answers.value, JSON.parse(JSON.stringify(props.value)))
  }
})

const isRowDisabled = (foodName) => {
  const f = answers.value[foodName]?.freq
  return f === '从不' || f === '不吃/极少' || !f
}

const handleFreqChange = (foodName) => {
  const f = answers.value[foodName].freq
  
  // 频率一旦改成“不吃”，次数和食用量如果还保留旧值，
  // 后面的导出和校验都会误判，所以这里顺手归零。
  if (f === '从不' || f === '不吃/极少') {
    answers.value[foodName].times = 0
    answers.value[foodName].amount = 0
  }
  
  triggerUpdate()
}

// 输入框本身不强行卡死 max，先允许录入，再用状态提示暴露异常值，
// 这样现场录入时不至于因为一次误填直接断操作流。
const getNumberStatus = (val) => {
  if (val === null || val === undefined || val === '') return ''
  if (val < computedRange.value.min || val > computedRange.value.max) return 'error'
  return ''
}

const triggerUpdate = () => {
  emit('update:value', JSON.parse(JSON.stringify(answers.value)))
}

watch(() => props.value, (newVal) => {
  if (!newVal || Object.keys(newVal).length === 0) {
    answers.value = initStructure()
    return
  }
  if (JSON.stringify(newVal) === JSON.stringify(answers.value)) {
    return
  }
  answers.value = JSON.parse(JSON.stringify(newVal))
}, { deep: true })

</script>

<style scoped>
.matrix-ffq-container { overflow-x: auto; }
.ffq-table { width: 100%; border-collapse: collapse; font-size: 13px; }
.ffq-table th { background: #fafafa; padding: 8px; border: 1px solid #eee; font-weight: bold; color: #666; }
.ffq-table td { padding: 5px; border: 1px solid #eee; text-align: center; }
.food-name { font-weight: bold; text-align: left !important; padding-left: 10px !important; background: #fdfdfd; }
.unit-text { color: #999; }
.disabled .food-name { color: #ccc; }
</style>
