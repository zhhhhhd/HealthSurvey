<template>
  <a-modal
    :open="visible"
    title="问卷预览 (模拟真实填写)"
    width="800px"
    @cancel="handleClose"
    :footer="null"
  >
    <div class="preview-container">
      <div class="form-header">
        <h1>{{ surveyData.title }}</h1>
        <p class="sub-title">预览模式</p>
      </div>

      <div class="form-content">
        <div v-for="item in surveyData.elements" :key="item.id">
          <div class="question-block" v-if="checkVisible(item)">
            
            <div v-if="item.type === 'html'" v-html="item.content" class="html-content"></div>

            <div v-else class="question-item">
              <div class="q-title" v-if="!item.hideTitle">
                <span v-if="item.required" style="color: red">* </span>
                {{ item.title }}
              </div>

              <a-input v-if="['text', 'name', 'phone', 'id-card'].includes(item.type)" placeholder="请输入..." disabled />

              <a-date-picker v-if="['date', 'dob'].includes(item.type)" style="width: 100%" placeholder="选择日期" disabled />

              <a-input-number v-if="item.type === 'number'" style="width: 100px" disabled />

              <a-radio-group v-if="['radio', 'gender'].includes(item.type)" disabled>
                <a-space direction="vertical">
                  <a-radio v-for="opt in item.options" :key="opt" :value="opt">{{ opt }}</a-radio>
                </a-space>
              </a-radio-group>

              <a-checkbox-group v-if="item.type === 'checkbox'" disabled>
                <a-space direction="vertical">
                  <a-checkbox v-for="opt in item.options" :key="opt" :value="opt">{{ opt }}</a-checkbox>
                </a-space>
              </a-checkbox-group>

              <div v-if="item.type === 'id-validator'" class="mock-box">
                <Search :size="14" style="vertical-align:-2px;margin-right:4px" /> ID核验组件 (预览模式不连接数据库)
              </div>

              <div v-if="item.type === 'dietary-recall'" class="mock-box">
                <Soup :size="14" style="vertical-align:-2px;margin-right:4px" /> 3天24小时膳食调查表 (预览占位)
              </div>

              <div v-if="item.type === 'dietary-recall-nutrition'" class="mock-box">
                <Soup :size="14" style="vertical-align:-2px;margin-right:4px" /> 营养联动 24 小时膳食调查表 (预览占位)
              </div>

              <div v-if="item.type.startsWith('matrix-')" class="matrix-preview">
                <table>
                  <thead>
                    <tr>
                      <th></th>
                      <th v-for="col in (item.columns || item.options)" :key="col">{{ col }}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="row in item.rows" :key="row">
                      <td class="row-header">{{ row }}</td>
                      <td v-for="col in (item.columns || item.options)" :key="col" class="cell">
                        <input type="radio" disabled v-if="item.type === 'matrix-radio'" />
                        <input type="checkbox" disabled v-if="item.type === 'matrix-checkbox'" />
                        <input type="text" disabled v-if="item.type === 'matrix-text'" style="width: 50px" />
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
    </div>
  </a-modal>
</template>

<script setup>
const props = defineProps(['visible', 'surveyData'])
import { Search, Soup } from 'lucide-vue-next'
const emit = defineEmits(['update:visible'])

const handleClose = () => {
  emit('update:visible', false)
}

// 预览的重点是看布局和题型，不在这里完整模拟正式录入逻辑。
const checkVisible = (item) => {
  return true 
}
</script>

<style scoped>
.preview-container { padding: 20px; background: #fff; max-height: 60vh; overflow-y: auto; }
.form-header { text-align: center; margin-bottom: 20px; border-bottom: 1px solid #eee; }
.q-title { font-weight: bold; margin-bottom: 8px; font-size: 15px; }
.html-content { background: #f9f9f9; padding: 10px; border-radius: 4px; }
.mock-box { border: 1px dashed #ccc; padding: 10px; background: #fafafa; color: #999; text-align: center; }

/* 矩阵样式 */
.matrix-preview { overflow-x: auto; }
.matrix-preview table { width: 100%; border-collapse: collapse; }
.matrix-preview th, .matrix-preview td { border: 1px solid #eee; padding: 8px; text-align: center; font-size: 12px; }
.matrix-preview th { background: #fafafa; }
.row-header { text-align: left; background: #fafafa; font-weight: bold; }
</style>
