<template>
  <div class="matrix-mixed-container">
    <table class="matrix-table">
      <thead>
        <tr>
          <th style="width: 120px"></th>
          <th v-for="(col, index) in parsedColumns" :key="index">{{ col.label }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in rows" :key="row">
          <td class="row-label">{{ row }}</td>
          <td v-for="(col, cIndex) in parsedColumns" :key="cIndex" class="cell">
            <template v-if="localValue[row]">
              <a-form-item-rest v-if="col.type === 'number'">
                <a-input-number 
                  v-model:value="localValue[row][col.label]"
                  style="width: 100%" :min="0"
                  @change="updateValue"
                  :status="getNumberStatus(localValue[row][col.label], col.min, col.max)"
                />
              </a-form-item-rest>
              <a-input 
                v-else
                v-model:value="localValue[row][col.label]"
                style="width: 100%"
                @change="updateValue"
              />
            </template>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<script setup>
import { ref, watch, computed, onMounted } from 'vue'

const props = defineProps(['question', 'value'])
const emit = defineEmits(['update:value'])

const rows = computed(() => props.question?.rows || [])
const localValue = ref({})

// 列定义里同时带了显示名、类型和范围，
// 先在这里拆开，后面渲染和校验都用同一份结构。
const parsedColumns = computed(() => {
  const rawCols = props.question?.columns || []
  return rawCols.map(colStr => {
    const parts = colStr ? colStr.split(/[|｜]/) : ['未知列']
    const label = parts[0].trim()
    const type = (parts[1] || 'text').trim().toLowerCase()
    let min, max
    if (type === 'number' && parts[2]) {
      const rangeParts = parts[2].split('-')
      if (rangeParts.length === 2) {
        min = Number(rangeParts[0])
        max = Number(rangeParts[1])
      }
    }
    return { label, type, min, max }
  })
})

const initStructure = () => {
  const cleanState = {}
  rows.value.forEach(row => { cleanState[row] = {} })
  return cleanState
}

onMounted(() => {
  localValue.value = initStructure()
  if (props.value) {
    Object.assign(localValue.value, JSON.parse(JSON.stringify(props.value)))
  }
})

const getNumberStatus = (val, min, max) => {
  if (val === null || val === undefined || val === '') return ''
  if (min !== undefined && val < min) return 'error'
  if (max !== undefined && val > max) return 'error'
  return ''
}

const updateValue = () => {
  emit('update:value', JSON.parse(JSON.stringify(localValue.value)))
}

// 这里特意做一次“新旧值相同就直接返回”。
// 这个组件既会接收父级回填，也会把内部修改再 emit 回去，
// 不拦一下的话很容易在双向同步时反复覆盖自己。
watch(() => props.value, (newVal) => {
  if (!newVal || Object.keys(newVal).length === 0) {
    localValue.value = initStructure()
    return
  }
  
  if (JSON.stringify(newVal) === JSON.stringify(localValue.value)) {
    return
  }

  localValue.value = JSON.parse(JSON.stringify(newVal))
}, { deep: true })
</script>

<style scoped>
.matrix-mixed-container { overflow-x: auto; margin-top: 10px; }
.matrix-table { width: 100%; border-collapse: collapse; font-size: 13px; }
.matrix-table th, .matrix-table td { border: 1px solid #eee; padding: 8px; text-align: center; }
.matrix-table th { background: #fafafa; font-weight: bold; color: #666; }
.row-label { background: #fafafa; font-weight: bold; text-align: left !important; color: #333; }
</style>
