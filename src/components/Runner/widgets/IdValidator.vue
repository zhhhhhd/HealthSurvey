<template>
  <div class="id-validator-wrapper">
    <a-auto-complete
      v-model:value="localValue"
      :options="filteredOptions"
      style="width: 100%"
      placeholder="输入编号或姓名 (自动检索)"
      size="large"
      @search="handleSearch"
      @select="handleSelect"
      @change="handleChange"
      :status="statusColor"
    >
      <template #option="item">
        <div style="display: flex; justify-content: space-between">
          <span>{{ item.value }}</span>
          <span style="color: #999">{{ item.original.Name }}</span>
        </div>
      </template>
    </a-auto-complete>

    <div class="feedback-area" style="min-height: 40px; margin-top: 8px;">
      
      <a-alert
        v-if="checkResult?.exists"
        type="success"
        show-icon
        style="padding: 5px 10px"
      >
        <template #message>
          <span class="tag">✅ {{ checkResult.data.Name }}</span>
          <span class="tag" style="font-size: 12px; color: #666">
            {{ checkResult.data.Gender }} {{ checkResult.data.Age }}
          </span>
        </template>
      </a-alert>

      <a-alert
        v-else-if="isConfirmed"
        message="🔵 新ID已确认"
        type="info"
        show-icon
        style="padding: 5px 10px"
      />

      <a-alert
        v-else-if="localValue && !checkResult?.exists"
        type="warning"
        show-icon
        style="padding: 5px 10px"
      >
        <template #message>
          <div style="display: flex; align-items: center; justify-content: space-between; width: 100%">
            <span>未找到该ID</span>
            <a-button type="primary" size="small" danger @click="confirmForce">
              确认使用
            </a-button>
          </div>
        </template>
      </a-alert>

    </div>
  </div>
</template>

<script setup>
import { ref, watch, onMounted } from 'vue'
import { useDataStore } from '../../../stores/useDataStore'

const props = defineProps(['value'])
const emit = defineEmits(['update:value', 'update:validity'])

const dataStore = useDataStore()
const localValue = ref('')
const filteredOptions = ref([])
const checkResult = ref(null)
const statusColor = ref('')
const isConfirmed = ref(false)

// 1. 搜索联想
const handleSearch = (val) => {
  filteredOptions.value = dataStore.searchIds(val)
}

// 2. 选中下拉项
const handleSelect = (val) => {
  localValue.value = val
  validate(val)
}

// 3. 自由输入
const handleChange = (val) => {
  localValue.value = val
  emit('update:value', val)
  isConfirmed.value = false 
  validate(val)
}

// 有些项目允许名单外 ID 强制录入，所以这里把“未命中名单”和“不可提交”拆开处理。
const validate = (val) => {
  if (!val) {
    statusColor.value = ''
    checkResult.value = null
    emit('update:validity', false)
    return
  }

  const res = dataStore.checkId(val)
  checkResult.value = res

  if (res.exists) {
    statusColor.value = ''
    emit('update:validity', true) 
  } else {
    // 用户已经明确确认使用时，不再继续用 warning 打断流程。
    if (!isConfirmed.value) {
      statusColor.value = 'warning'
      emit('update:validity', false)
    }
  }
}

// 强制确认只放开当前这一次的有效性，不改名单本身。
const confirmForce = () => {
  isConfirmed.value = true
  statusColor.value = ''
  emit('update:validity', true)
}

// 编辑历史记录时父组件会直接把旧值塞回来，
// 这里要同步做一次校验，界面状态才不会和实际值脱节。
watch(() => props.value, (newVal) => {
  if (newVal !== localValue.value) {
    localValue.value = newVal || ''
    
    if (newVal) {
      validate(newVal)
    } else {
      filteredOptions.value = []
      checkResult.value = null
      isConfirmed.value = false
      statusColor.value = ''
    }
  }
}, { immediate: true }) // immediate: true 确保组件一挂载如果有初值也会校验
</script>

<style scoped>
.id-validator-wrapper { max-width: 600px; }
.tag { margin-right: 8px; font-weight: bold; }
</style>
