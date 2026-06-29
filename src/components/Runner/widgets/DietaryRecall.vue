<template>
  <div class="dietary-recall-container">
    <div v-for="(meal, mIndex) in localValue" :key="mIndex" class="meal-block">
      <div class="meal-header">
        <span class="meal-seq">第 {{ mIndex + 1 }} 餐</span>
        <a-space>
          <a-auto-complete
            v-model:value="meal.time"
            :options="computedTimeOptions"
            placeholder="时间 (如 08:00)"
            style="width: 140px"
            :filter-option="false"
            @change="triggerUpdate"
          />
          <a-auto-complete
            v-model:value="meal.place"
            :options="computedPlaceOptions"
            placeholder="地点 (如 家)"
            style="width: 140px"
            :filter-option="false"
            @change="triggerUpdate"
          />
          <a-button type="text" danger @click="removeMeal(mIndex)" v-if="localValue.length > 1">🗑️ 删除</a-button>
        </a-space>
      </div>

      <table class="food-table">
        <thead>
          <tr>
            <th width="30%">食物名称</th>
            <th width="30%">原料名称</th>
            <th width="20%">进食量 (g/ml)</th>
            <th width="10%">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(food, fIndex) in meal.foods" :key="fIndex">
            <td><a-input v-model:value="food.name" placeholder="食物名" @change="triggerUpdate" /></td>
            <td><a-input v-model:value="food.ingredient" placeholder="原料" @change="triggerUpdate" /></td>
            <td>
              <a-form-item-rest>
                <a-input-number 
                  v-model:value="food.amount" 
                  :min="0"
                  style="width: 100%" 
                  placeholder="数字" 
                  :status="getNumberStatus(food.amount)"
                  @change="triggerUpdate"
                />
              </a-form-item-rest>
            </td>
            <td style="text-align: center;">
              <a-button type="text" size="small" danger @click="removeFood(mIndex, fIndex)" v-if="meal.foods.length > 1">-</a-button>
              <a-button type="link" size="small" @click="addFood(mIndex)">+</a-button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <a-button type="dashed" block @click="addMeal" style="margin-top: 10px">
      + 添加新的餐次 (如加餐/夜宵)
    </a-button>
  </div>
</template>

<script setup>
import { ref, watch, computed, onMounted } from 'vue'

const props = defineProps(['value', 'question'])
const emit = defineEmits(['update:value'])

// 进食量范围交给题目配置控制，这样不同项目可以共用组件、只改阈值。
const computedRange = computed(() => {
  const min = (props.question && props.question.min !== undefined && props.question.min !== null) ? Number(props.question.min) : 0
  const max = (props.question && props.question.max !== undefined && props.question.max !== null) ? Number(props.question.max) : 2000
  return { min, max }
})

const parseOptions = (arr, defaultList) => {
  const source = (arr && arr.length > 0) ? arr : defaultList
  return source.map(opt => {
    const parts = opt.split(/[|｜]/)
    return { value: parts[0].trim(), label: parts.length > 1 ? `${parts[1]} (${parts[0]})` : parts[0] }
  })
}

const computedTimeOptions = computed(() => parseOptions(props.question?.timeOptions, ['07:00|早餐', '12:00|午餐', '18:00|晚餐']))
const computedPlaceOptions = computed(() => parseOptions(props.question?.placeOptions, ['家', '食堂', '餐馆']))


const defaultStructure = () => [{ time: '', place: '', foods: [{ name: '', ingredient: '', amount: null }] }]
const localValue = ref(props.value ? JSON.parse(JSON.stringify(props.value)) : defaultStructure())

const getNumberStatus = (val) => {
  if (val === null || val === undefined || val === '') return ''
  if (val < computedRange.value.min || val > computedRange.value.max) return 'error'
  return ''
}

const addMeal = () => {
  localValue.value.push({ time: '', place: '', foods: [{ name: '', ingredient: '', amount: null }] })
  triggerUpdate()
}
const removeMeal = (i) => {
  localValue.value.splice(i, 1)
  triggerUpdate()
}
const addFood = (mi) => {
  localValue.value[mi].foods.push({ name: '', ingredient: '', amount: null })
  triggerUpdate()
}
const removeFood = (mi, fi) => {
  localValue.value[mi].foods.splice(fi, 1)
  triggerUpdate()
}

const triggerUpdate = () => {
  emit('update:value', JSON.parse(JSON.stringify(localValue.value)))
}

watch(() => props.value, (newVal) => {
  if (!newVal || newVal.length === 0) {
    localValue.value = defaultStructure()
    return
  }
  if (JSON.stringify(newVal) === JSON.stringify(localValue.value)) {
    return
  }
  localValue.value = JSON.parse(JSON.stringify(newVal))
}, { deep: true, immediate: true })

</script>

<style scoped>
.dietary-recall-container { background: #fafafa; padding: 15px; border-radius: 8px; border: 1px solid #eee; }
.meal-block { background: white; border: 1px solid #e8e8e8; margin-bottom: 15px; padding: 10px; border-radius: 4px; }
.meal-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; padding-bottom: 10px; border-bottom: 1px dashed #eee; }
.meal-seq { font-weight: bold; color: #1890ff; }
.food-table { width: 100%; border-collapse: collapse; }
.food-table th { text-align: left; color: #999; font-size: 12px; padding: 5px; }
.food-table td { padding: 5px; }
</style>
